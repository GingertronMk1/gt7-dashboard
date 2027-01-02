import { onBeforeUnmount, onMounted } from 'vue'
import { useTelemetryStore } from '../stores/telemetry'
import type { Gt7Telemetry, WsClientMessage, WsServerMessage } from '../types/telemetry'
import { registerDebugTransport, useDebugLogging } from './useDebugLogging'

export function useGt7Telemetry() {
  const store = useTelemetryStore()
  const { logDebug, recordTelemetryInput, syncDebugStateWithBridge } = useDebugLogging()

  let ws: WebSocket | null = null
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null
  let demoTimer: ReturnType<typeof setInterval> | null = null
  let demoTick = 0
  let destroyed = false

  function sendWsMessage(msg: WsClientMessage): boolean {
    if (ws?.readyState !== WebSocket.OPEN) {
      return false
    }
    ws.send(JSON.stringify(msg))
    return true
  }

  function connectWs() {
    if (destroyed) return
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const url = `${protocol}//${window.location.host}/ws/telemetry`

    logDebug('ws', 'Connecting to telemetry bridge', { url })
    ws = new WebSocket(url)

    ws.onopen = () => {
      store.setWsConnected(true)
      logDebug('ws', 'Connected to telemetry bridge', { url })
      syncDebugStateWithBridge()
    }

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data as string) as WsServerMessage
        if (msg.type === 'status') {
          const prevConnected = store.bridgeStatus.connected
          const prevError = store.bridgeStatus.error
          store.setBridgeStatus(msg.data)
          if (msg.data.connected !== prevConnected || msg.data.error !== prevError) {
            logDebug('bridge', 'Bridge status changed', {
              connected: msg.data.connected,
              psIp: msg.data.psIp,
              packetsPerSec: msg.data.packetsPerSec,
              error: msg.data.error,
              debugLogging: msg.data.debugLogging,
            })
          }
        } else if (!store.demoMode) {
          store.setTelemetry(msg.data)
          recordTelemetryInput(msg.data, 'live')
        }
      } catch (err: unknown) {
        logDebug('ws', 'Ignored malformed telemetry message', {
          error: err instanceof Error ? err.message : String(err),
        })
      }
    }

    ws.onclose = () => {
      store.setWsConnected(false)
      logDebug('ws', 'Disconnected from telemetry bridge', {
        reconnectInMs: destroyed ? null : 1500,
      })
      if (!destroyed) {
        reconnectTimer = setTimeout(connectWs, 1500)
      }
    }

    ws.onerror = () => {
      logDebug('ws', 'WebSocket error encountered; closing socket')
      ws?.close()
    }
  }

  function setTargetIp(psIp: string) {
    const sent = sendWsMessage({ type: 'setTarget', psIp })
    logDebug('ws', 'Requested target PlayStation IP update', { psIp, sent })
  }

  function generateDemoFrame(): Gt7Telemetry {
    demoTick++
    const t = demoTick / 60 // seconds
    const cycle = t % 18 // 18-second simulated lap segment

    let speedKmh: number
    let throttle: number
    let brake: number
    let gear: number
    let suggestedGear = 15

    if (cycle < 11) {
      // Accelerating down a straight through gears 2 -> 6
      const p = cycle / 11
      speedKmh = 85 + 210 * Math.pow(p, 0.78)
      throttle = 100
      brake = 0
      if (speedKmh < 120) gear = 2
      else if (speedKmh < 165) gear = 3
      else if (speedKmh < 210) gear = 4
      else if (speedKmh < 258) gear = 5
      else gear = 6
    } else if (cycle < 14.5) {
      // Heavy braking zone into hairpin
      const p = (cycle - 11) / 3.5
      speedKmh = 295 - 210 * Math.pow(p, 0.85)
      throttle = 0
      brake = p < 0.75 ? 95 : Math.max(0, (1 - p) * 320)
      suggestedGear = 2
      if (speedKmh > 240) gear = 5
      else if (speedKmh > 190) gear = 4
      else if (speedKmh > 140) gear = 3
      else gear = 2
    } else {
      // Corner apex & exit
      const p = (cycle - 14.5) / 3.5
      speedKmh = 85 + 20 * Math.sin(p * Math.PI)
      throttle = p > 0.35 ? Math.min(100, (p - 0.35) * 160) : 15
      brake = p < 0.25 ? (0.25 - p) * 140 : 0
      gear = 2
    }

    const gearTopSpeeds = [0, 75, 125, 170, 218, 265, 315]
    const gearMinSpeeds = [0, 0, 55, 100, 145, 185, 225]
    const top = gearTopSpeeds[gear] ?? 300
    const low = gearMinSpeeds[gear] ?? 0
    const ratio = Math.min(1, Math.max(0, (speedKmh - low) / Math.max(1, top - low)))
    const rpm = 3400 + ratio * 5100 + Math.sin(t * 25) * 35
    const minAlertRpm = 7200
    const maxAlertRpm = 8350
    const speedMps = speedKmh / 3.6
    const speedMph = speedMps * 2.23693629
    const fuelLevel = Math.max(12, 68.4 - t * 0.04)

    const boostBar = throttle > 50 ? 0.4 + (rpm / 8500) * 1.15 : -0.45
    const revLimitBlink = rpm > 8150
    const tcsActive = throttle > 85 && gear === 2
    const flagsMask =
      (1 << 0) |
      (1 << 3) |
      (1 << 4) |
      (revLimitBlink ? 1 << 5 : 0) |
      (1 << 7) |
      (1 << 9) |
      (tcsActive ? 1 << 11 : 0)

    return {
      timestamp: Date.now(),
      packetType: '~',
      packetLength: 344,
      packetId: demoTick,
      carCode: 3428,
      position: {
        x: Math.cos(t * 0.25) * 420,
        y: 12.4 + Math.sin(t * 0.5) * 2.5,
        z: Math.sin(t * 0.25) * 420,
      },
      velocity: {
        x: -Math.sin(t * 0.25) * speedMps,
        y: 0,
        z: Math.cos(t * 0.25) * speedMps,
      },
      rotation: {
        pitch: brake > 40 ? -0.025 : throttle > 80 ? 0.015 : 0,
        yaw: ((t * 0.25) % 2) - 1,
        roll: cycle >= 14.5 ? 0.04 : 0,
      },
      relativeOrientationToNorth: (Math.cos(t * 0.25) + 1) / 2,
      angularVelocity: {
        x: 0,
        y: cycle >= 14.5 ? 0.45 : 0.02,
        z: 0,
      },
      bodyHeightM: 0.058,
      speedMps,
      speedKmh,
      speedMph,
      rpm,
      minAlertRpm,
      maxAlertRpm,
      gear,
      suggestedGear,
      throttle,
      brake,
      clutch: 0,
      clutchEngagement: 100,
      rpmFromClutchToGearbox: rpm,
      transmissionTopSpeed: 318,
      gearRatios: [3.25, 2.38, 1.82, 1.44, 1.18, 0.98, 0, 0],
      fuelLevel,
      fuelCapacity: 100,
      fuelPercent: fuelLevel,
      boostRaw: boostBar + 1.0,
      boostBar,
      oilPressureBar: 2.2 + (rpm / 8500) * 3.8,
      oilTempC: 104 + Math.sin(t * 0.2) * 3,
      waterTempC: 89 + Math.cos(t * 0.15) * 2,
      roadPlane: { x: 0, y: 1, z: 0, distance: -12.4 },
      tires: {
        fl: {
          tempC: 86 + (brake > 40 ? 9 : 0) + Math.sin(t * 0.4) * 3,
          radiusM: 0.33,
          wheelRps: speedMps / 0.33,
          speedKmh,
          speedMph,
          slipRatio: brake > 70 ? 0.88 : 1.0,
          suspensionHeightM:
            0.058 - (brake / 100) * 0.014 + (throttle / 100) * 0.006 + Math.sin(t * 7) * 0.001,
        },
        fr: {
          tempC: 89 + (brake > 40 ? 10 : 0) + Math.cos(t * 0.35) * 3,
          radiusM: 0.33,
          wheelRps: speedMps / 0.33,
          speedKmh,
          speedMph,
          slipRatio: brake > 70 ? 0.89 : 1.0,
          suspensionHeightM:
            0.058 -
            (brake / 100) * 0.014 +
            (throttle / 100) * 0.006 -
            (cycle >= 14.5 ? 0.008 : 0) +
            Math.cos(t * 7) * 0.001,
        },
        rl: {
          tempC: 82 + (throttle > 80 ? 6 : 0) + Math.sin(t * 0.3) * 2,
          radiusM: 0.34,
          wheelRps: speedMps / 0.34,
          speedKmh,
          speedMph,
          slipRatio: throttle > 85 && gear <= 2 ? 1.12 : 1.0,
          suspensionHeightM:
            0.058 + (brake / 100) * 0.01 - (throttle / 100) * 0.009 + Math.sin(t * 6.5) * 0.001,
        },
        rr: {
          tempC: 84 + (throttle > 80 ? 7 : 0) + Math.cos(t * 0.3) * 2,
          radiusM: 0.34,
          wheelRps: speedMps / 0.34,
          speedKmh,
          speedMph,
          slipRatio: throttle > 85 && gear <= 2 ? 1.11 : 1.0,
          suspensionHeightM:
            0.058 +
            (brake / 100) * 0.01 -
            (throttle / 100) * 0.009 -
            (cycle >= 14.5 ? 0.006 : 0) +
            Math.cos(t * 6.5) * 0.001,
        },
      },
      lapCount: 4,
      totalLaps: 10,
      bestLapMs: 102318,
      lastLapMs: 102845,
      dayProgressionMs: 52_400_000,
      racePosition: 2,
      totalCars: 16,
      calculatedMaxSpeedKmh: 318,
      flagsMask,
      flags: {
        carOnTrack: true,
        paused: false,
        loading: false,
        inGear: true,
        hasTurbo: true,
        revLimitBlink,
        handbrake: false,
        lights: true,
        highBeams: false,
        lowBeams: true,
        asmActive: false,
        tcsActive,
      },
      unknown0x93: 0,
      unknownFloats0xd4: [0, 0, 0, 0, 0, 0, 0, 0],
      motion: {
        wheelRotationRad: cycle >= 14.5 ? 0.65 : Math.sin(t * 0.8) * 0.08,
        steeringFfb: cycle >= 14.5 ? 0.42 : 0.05,
        sway: cycle >= 14.5 ? 1.35 : 0.05,
        heave: Math.sin(t * 8) * 0.08,
        surge: brake > 40 ? -1.6 : throttle > 80 ? 0.85 : 0,
      },
      extended: {
        throttleFiltered: tcsActive ? throttle * 0.85 : throttle,
        brakeFiltered: brake,
        unknown0x13e: 0,
        unknown0x13f: 0,
        torqueVectors: { fl: 0, fr: 0, rl: 0, rr: 0 },
        energyRecovery: brake > 40 ? 0.65 : 0,
        unknown0x154: 0,
      },
    }
  }

  function toggleDemoMode() {
    const nextEnabled = !store.demoMode
    store.setDemoMode(nextEnabled)
    logDebug('demo', nextEnabled ? 'Started 60 Hz demo simulation' : 'Stopped demo simulation')
    if (nextEnabled) {
      demoTimer = setInterval(() => {
        const frame = generateDemoFrame()
        store.setTelemetry(frame)
        recordTelemetryInput(frame, 'demo')
      }, 1000 / 60)
    } else if (demoTimer) {
      clearInterval(demoTimer)
      demoTimer = null
      store.resetTelemetry()
    }
  }

  onMounted(() => {
    registerDebugTransport(sendWsMessage)
    connectWs()
  })

  onBeforeUnmount(() => {
    destroyed = true
    registerDebugTransport(null)
    if (reconnectTimer) clearTimeout(reconnectTimer)
    if (demoTimer) clearInterval(demoTimer)
    ws?.close()
  })

  return {
    setTargetIp,
    toggleDemoMode,
  }
}
