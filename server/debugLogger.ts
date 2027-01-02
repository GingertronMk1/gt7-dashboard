import { appendFile, mkdir } from 'node:fs/promises'
import path from 'node:path'
import type {
  DebugLoggingStatus,
  Gt7Telemetry,
  TelemetryDebugRecord,
  TelemetryLogSource,
} from '../src/types/telemetry.ts'
import { serverConsole } from './console.ts'

/** Record every 600th packet (1 sample every 10 seconds at 60 Hz) */
export const DEFAULT_DEBUG_SAMPLE_INTERVAL = 600

export interface TelemetryDebugLoggerOptions {
  enabled?: boolean
  sampleInterval?: number
  logDir?: string
  onWriteError?: (message: string) => void
}

function formatFileTimestamp(date: Date): string {
  return date.toISOString().replaceAll(':', '-').replaceAll('.', '-')
}

function normalizeSampleInterval(value: number | undefined, fallback: number): number {
  if (typeof value === 'number' && Number.isInteger(value) && value > 0) {
    return value
  }
  return fallback
}

export class TelemetryDebugLogger {
  private enabled = false
  private sampleInterval: number
  private readonly logDir: string
  private readonly onWriteError?: (message: string) => void
  private receivedCount = 0
  private recordedCount = 0
  private logFilePath: string | null = null
  private lastRecordedAt: number | null = null
  private writeChain: Promise<void> = Promise.resolve()

  constructor(options: TelemetryDebugLoggerOptions = {}) {
    this.sampleInterval = normalizeSampleInterval(
      options.sampleInterval,
      DEFAULT_DEBUG_SAMPLE_INTERVAL,
    )
    this.logDir = options.logDir ?? path.resolve(process.cwd(), 'logs')
    this.onWriteError = options.onWriteError

    if (options.enabled) {
      this.setEnabled(true)
    }
  }

  public isEnabled(): boolean {
    return this.enabled
  }

  public getStatus(): DebugLoggingStatus {
    return {
      enabled: this.enabled,
      sampleInterval: this.sampleInterval,
      receivedCount: this.receivedCount,
      recordedCount: this.recordedCount,
      logFilePath: this.logFilePath,
      lastRecordedAt: this.lastRecordedAt,
    }
  }

  public setEnabled(enabled: boolean, sampleInterval?: number): DebugLoggingStatus {
    const nextInterval = normalizeSampleInterval(sampleInterval, this.sampleInterval)
    const intervalChanged = nextInterval !== this.sampleInterval
    this.sampleInterval = nextInterval

    if (enabled && (!this.enabled || intervalChanged)) {
      const wasEnabled = this.enabled
      this.enabled = true
      if (!wasEnabled) {
        this.receivedCount = 0
        this.recordedCount = 0
        this.lastRecordedAt = null
        const fileName = `telemetry-debug-${formatFileTimestamp(new Date())}.jsonl`
        this.logFilePath = path.join(this.logDir, fileName)
      }
      serverConsole.info(
        'debug-logger',
        `Debug logging enabled (1/${this.sampleInterval} packets -> ${this.logFilePath ?? 'unconfigured'})`,
      )
    } else if (!enabled && this.enabled) {
      serverConsole.info(
        'debug-logger',
        `Debug logging disabled (recorded ${this.recordedCount} samples from ${this.receivedCount} packets)`,
      )
      this.enabled = false
    }

    return this.getStatus()
  }

  public log(scope: string, message: string, details?: Record<string, unknown>): void {
    if (!this.enabled) return
    serverConsole.debug(scope, message, details)
  }

  public handlePacket(telemetry: Gt7Telemetry, source: TelemetryLogSource = 'live'): boolean {
    if (!this.enabled) return false

    this.receivedCount++
    if (this.receivedCount % this.sampleInterval !== 0) {
      return false
    }

    this.writeSample(telemetry, source, this.receivedCount)
    return true
  }

  public recordExternalSample(
    telemetry: Gt7Telemetry,
    source: TelemetryLogSource = 'demo',
  ): boolean {
    if (!this.enabled) return false

    this.receivedCount += this.sampleInterval
    this.writeSample(telemetry, source, this.receivedCount)
    return true
  }

  public flush(): Promise<void> {
    return this.writeChain
  }

  private writeSample(
    telemetry: Gt7Telemetry,
    source: TelemetryLogSource,
    packetNumber: number,
  ): void {
    const targetPath = this.logFilePath
    if (!targetPath) return

    this.recordedCount++
    const recordedAtMs = Date.now()
    this.lastRecordedAt = recordedAtMs

    const record: TelemetryDebugRecord = {
      recordedAt: new Date(recordedAtMs).toISOString(),
      sampleNumber: this.recordedCount,
      packetNumber,
      source,
      telemetry,
    }

    this.log('telemetry', `Recorded sample #${record.sampleNumber} (packet #${packetNumber})`, {
      source,
      packetId: telemetry.packetId,
      packetType: telemetry.packetType,
      carCode: telemetry.carCode,
      speedKmh: Number(telemetry.speedKmh.toFixed(1)),
      rpm: Math.round(telemetry.rpm),
      gear: telemetry.gear,
      lapCount: telemetry.lapCount,
      logFilePath: targetPath,
    })

    const line = `${JSON.stringify(record)}\n`
    this.writeChain = this.writeChain
      .then(async () => {
        await mkdir(this.logDir, { recursive: true })
        await appendFile(targetPath, line, 'utf8')
      })
      .catch((err: unknown) => {
        const errorMessage = err instanceof Error ? err.message : String(err)
        serverConsole.error('debug-logger', 'Failed to write telemetry sample', {
          error: errorMessage,
          logFilePath: targetPath,
        })
        this.onWriteError?.(errorMessage)
      })
  }
}
