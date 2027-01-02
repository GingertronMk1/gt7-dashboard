import dgram from 'node:dgram'
import type { IncomingMessage } from 'node:http'
import type { Duplex } from 'node:stream'
import { WebSocketServer, WebSocket } from 'ws'
import type { BridgeStatus, WsClientMessage, WsServerMessage } from '../src/types/telemetry.ts'
import { serverConsole } from './console.ts'
import { TelemetryDebugLogger } from './debugLogger.ts'
import { parseGt7Packet } from './gt7Parser.ts'
import { decryptGt7Packet } from './salsa20.ts'

const SEND_PORT = 33739
const RECEIVE_PORT = 33740
const envHeartbeat = process.env.GT7_HEARTBEAT?.trim()
const HEARTBEAT_CHAR = envHeartbeat !== undefined && envHeartbeat.length > 0 ? envHeartbeat : '~'
const HEARTBEAT_PAYLOAD = Buffer.from(HEARTBEAT_CHAR, 'ascii')
const WS_PATH = '/ws/telemetry'

export class Gt7TelemetryBridge {
  private psIp: string
  private socket: dgram.Socket | null = null
  private wss: WebSocketServer
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null
  private statusTimer: ReturnType<typeof setInterval> | null = null
  private packetsThisSecond = 0
  private packetsPerSec = 0
  private packetCountSinceHeartbeat = 0
  private lastPacketAt: number | null = null
  private lastError: string | null = null
  private started = false
  private debugLogger: TelemetryDebugLogger

  constructor(psIp = '') {
    this.psIp = (process.env.GT7_PS_IP ?? psIp).trim()
    const envDebug = process.env.GT7_DEBUG?.trim().toLowerCase()
    const debugInitiallyEnabled = envDebug === '1' || envDebug === 'true'
    this.debugLogger = new TelemetryDebugLogger({
      enabled: debugInitiallyEnabled,
      onWriteError: (message) => {
        this.lastError = `Debug log write failed: ${message}`
        this.broadcast({ type: 'status', data: this.getStatus() })
      },
    })
    if (!this.psIp) {
      this.lastError = 'GT7_PS_IP is not set. Add it to .env or configure it via the PS5 IP button.'
    }
    this.wss = new WebSocketServer({ noServer: true })

    this.wss.on('connection', (ws) => {
      this.debugLogger.log('ws', 'Client connected', { clients: this.wss.clients.size })
      this.sendToClient(ws, { type: 'status', data: this.getStatus() })

      ws.on('close', () => {
        this.debugLogger.log('ws', 'Client disconnected', { clients: this.wss.clients.size })
      })

      ws.on('message', (raw) => {
        try {
          const text = Buffer.isBuffer(raw)
            ? raw.toString('utf8')
            : Array.isArray(raw)
              ? Buffer.concat(raw).toString('utf8')
              : Buffer.from(raw).toString('utf8')
          const parsed = JSON.parse(text) as Partial<WsClientMessage>
          if (parsed.type === 'setTarget' && typeof parsed.psIp === 'string') {
            const trimmed = parsed.psIp.trim()
            if (/^(\d{1,3}\.){3}\d{1,3}$/.test(trimmed)) {
              this.psIp = trimmed
              this.lastError = null
              serverConsole.info('ws', 'Updated target PlayStation IP', { psIp: trimmed })
              this.sendHeartbeat()
              this.broadcast({ type: 'status', data: this.getStatus() })
            } else {
              serverConsole.warn('ws', 'Ignored invalid target PlayStation IP', { psIp: trimmed })
            }
          } else if (parsed.type === 'setDebugLogging' && typeof parsed.enabled === 'boolean') {
            this.debugLogger.setEnabled(parsed.enabled, parsed.sampleInterval)
            this.broadcast({ type: 'status', data: this.getStatus() })
          } else if (parsed.type === 'logTelemetrySample' && parsed.data) {
            const source = parsed.source === 'live' ? 'live' : 'demo'
            if (this.debugLogger.recordExternalSample(parsed.data, source)) {
              this.broadcast({ type: 'status', data: this.getStatus() })
            }
          }
        } catch (err: unknown) {
          this.debugLogger.log('ws', 'Ignored malformed client message', {
            error: err instanceof Error ? err.message : String(err),
          })
        }
      })
    })
  }

  public handleUpgrade = (req: IncomingMessage, socket: Duplex, head: Buffer): void => {
    const url = req.url?.split('?')[0]
    if (url !== WS_PATH) {
      return
    }
    this.wss.handleUpgrade(req, socket, head, (ws) => {
      this.wss.emit('connection', ws, req)
    })
  }

  public start(): void {
    if (this.started) return
    this.started = true

    const sock = dgram.createSocket({ type: 'udp4', reuseAddr: true })
    this.socket = sock

    sock.on('error', (err) => {
      this.lastError = err.message
      serverConsole.error('udp', 'UDP socket error', { error: err.message })
      this.broadcast({ type: 'status', data: this.getStatus() })
    })

    sock.on('message', (msg) => {
      const decrypted = decryptGt7Packet(msg)
      if (!decrypted) {
        this.debugLogger.log('udp', 'Dropped undecryptable packet', { bytes: msg.length })
        return
      }

      const telemetry = parseGt7Packet(decrypted)
      this.lastPacketAt = telemetry.timestamp
      this.lastError = null
      this.packetsThisSecond++
      this.packetCountSinceHeartbeat++

      if (this.packetCountSinceHeartbeat >= 100) {
        this.packetCountSinceHeartbeat = 0
        this.sendHeartbeat()
      }

      const recorded = this.debugLogger.handlePacket(telemetry, 'live')
      this.broadcast({ type: 'telemetry', data: telemetry })
      if (recorded) {
        this.broadcast({ type: 'status', data: this.getStatus() })
      }
    })

    sock.bind(RECEIVE_PORT, '0.0.0.0', () => {
      if (this.psIp) {
        serverConsole.info(
          'udp',
          `Listening on UDP :${RECEIVE_PORT}, sending heartbeats to ${this.psIp}:${SEND_PORT}`,
        )
        this.sendHeartbeat()
      } else {
        serverConsole.warn(
          'udp',
          `Listening on UDP :${RECEIVE_PORT}, but GT7_PS_IP is not set in .env`,
        )
      }
    })

    this.heartbeatTimer = setInterval(() => {
      this.sendHeartbeat()
    }, 1000)

    this.statusTimer = setInterval(() => {
      this.packetsPerSec = this.packetsThisSecond
      this.packetsThisSecond = 0
      this.broadcast({ type: 'status', data: this.getStatus() })
    }, 1000)
  }

  public stop(): void {
    if (!this.started) return
    this.started = false

    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer)
      this.heartbeatTimer = null
    }
    if (this.statusTimer) {
      clearInterval(this.statusTimer)
      this.statusTimer = null
    }
    if (this.socket) {
      this.socket.close()
      this.socket = null
    }
    this.debugLogger.log('bridge', 'Stopping GT7 telemetry bridge')
    void this.debugLogger.flush()
    this.wss.close()
  }

  private sendHeartbeat(): void {
    if (!this.socket || !this.psIp) return
    this.socket.send(
      HEARTBEAT_PAYLOAD,
      0,
      HEARTBEAT_PAYLOAD.length,
      SEND_PORT,
      this.psIp,
      (err) => {
        if (err) {
          this.lastError = `Heartbeat to ${this.psIp}:${SEND_PORT} failed: ${err.message}`
          this.debugLogger.log('udp', 'Heartbeat send failed', {
            psIp: this.psIp,
            port: SEND_PORT,
            error: err.message,
          })
        }
      },
    )
  }

  private getStatus(): BridgeStatus {
    const connected = this.lastPacketAt !== null && Date.now() - this.lastPacketAt < 2000
    return {
      connected,
      psIp: this.psIp,
      sendPort: SEND_PORT,
      receivePort: RECEIVE_PORT,
      packetsPerSec: this.packetsPerSec,
      lastPacketAt: this.lastPacketAt,
      error: this.lastError,
      debugLogging: this.debugLogger.getStatus(),
    }
  }

  private sendToClient(client: WebSocket, msg: WsServerMessage): void {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(msg))
    }
  }

  private broadcast(msg: WsServerMessage): void {
    if (this.wss.clients.size === 0) return
    const payload = JSON.stringify(msg)
    for (const client of this.wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload)
      }
    }
  }
}
