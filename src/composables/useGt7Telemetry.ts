import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import type {
  BridgeStatus,
  Gt7Telemetry,
  WsClientMessage,
  WsServerMessage,
} from '../types/telemetry'

export interface PedalSample {
  throttle: number
  brake: number
}

const DEFAULT_TELEMETRY: Gt7Telemetry = {
  timestamp: Date.now(),
  packetId: 0,
  carCode: 0,
  speedMps: 0,
  speedKmh: 0,
  speedMph: 0,
  rpm: 0,
  minAlertRpm: 6800,
  maxAlertRpm: 8200,
  gear: 15,
  suggestedGear: 15,
  throttle: 0,
  brake: 0,
  clutch: 0,
  clutchEngagement: 100,
  fuelLevel: 0,
  fuelCapacity: 100,
  fuelPercent: 0,
  boostBar: 0,
  oilPressureBar: 0,
  oilTempC: 0,
  waterTempC: 0,
  tires: {
    fl: {
      tempC: 25,
      radiusM: 0.33,
      wheelRps: 0,
      speedKmh: 0,
      speedMph: 0,
      slipRatio: 1,
      suspensionHeightM: 0.06,
    },
    fr: {
      tempC: 25,
      radiusM: 0.33,
      wheelRps: 0,
      speedKmh: 0,
      speedMph: 0,
      slipRatio: 1,
      suspensionHeightM: 0.06,
    },
    rl: {
      tempC: 25,
      radiusM: 0.33,
      wheelRps: 0,
      speedKmh: 0,
      speedMph: 0,
      slipRatio: 1,
      suspensionHeightM: 0.06,
    },
    rr: {
      tempC: 25,
      radiusM: 0.33,
      wheelRps: 0,
      speedKmh: 0,
      speedMph: 0,
      slipRatio: 1,
      suspensionHeightM: 0.06,
    },
  },
  lapCount: 0,
  totalLaps: 0,
  bestLapMs: -1,
  lastLapMs: -1,
  dayProgressionMs: 0,
  racePosition: 0,
  totalCars: 0,
  calculatedMaxSpeedKmh: 300,
  bodyHeightM: 0.06,
  flags: {
    carOnTrack: false,
    paused: false,
    loading: false,
    inGear: false,
    hasTurbo: false,
    revLimitBlink: false,
    handbrake: false,
    lights: false,
    highBeams: false,
    lowBeams: false,
    asmActive: false,
    tcsActive: false,
  },
}

const TRACE_LENGTH = 160

export function useGt7Telemetry() {
  const telemetry = ref<Gt7Telemetry>(structuredClone(DEFAULT_TELEMETRY))
  const bridgeStatus = ref<BridgeStatus>({
    connected: false,
    psIp: '',
    sendPort: 33739,
    receivePort: 33740,
    packetsPerSec: 0,
    lastPacketAt: null,
    error: null,
  })
  const wsConnected = ref(false)
  const demoMode = ref(false)
  const pedalHistory = ref<PedalSample[]>(
    Array.from({ length: TRACE_LENGTH }, () => ({ throttle: 0, brake: 0 })),
  )

  let ws: WebSocket | null = null
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null
  let demoTimer: ReturnType<typeof setInterval> | null = null
  let demoTick = 0
  let destroyed = false

  function pushPedalSample(throttle: number, brake: number) {
    const next = pedalHistory.value.slice(1)
    next.push({ throttle, brake })
    pedalHistory.value = next
  }

  function connectWs() {
    if (destroyed) return
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const url = `${protocol}//${window.location.host}/ws/telemetry`

    ws = new WebSocket(url)

    ws.onopen = () => {
      wsConnected.value = true
    }

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data as string) as WsServerMessage
        if (msg.type === 'status') {
          bridgeStatus.value = msg.data
        } else if (!demoMode.value) {
          telemetry.value = msg.data
          pushPedalSample(msg.data.throttle, msg.data.brake)
        }
      } catch {
        // Ignore malformed packets
      }
    }

    ws.onclose = () => {
      wsConnected.value = false
      if (!destroyed) {
        reconnectTimer = setTimeout(connectWs, 1500)
      }
    }

    ws.onerror = () => {
      ws?.close()
    }
  }

  function setTargetIp(psIp: string) {
    if (ws?.readyState === WebSocket.OPEN) {
      const msg: WsClientMessage = { type: 'setTarget', psIp }
      ws.send(JSON.stringify(msg))
    }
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

    return {
      timestamp: Date.now(),
      packetId: demoTick,
      carCode: 3428,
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
      fuelLevel,
      fuelCapacity: 100,
      fuelPercent: fuelLevel,
      boostBar: throttle > 50 ? 0.4 + (rpm / 8500) * 1.15 : -0.45,
      oilPressureBar: 2.2 + (rpm / 8500) * 3.8,
      oilTempC: 104 + Math.sin(t * 0.2) * 3,
      waterTempC: 89 + Math.cos(t * 0.15) * 2,
      tires: {
        fl: {
          tempC: 86 + (brake > 40 ? 9 : 0) + Math.sin(t * 0.4) * 3,
          radiusM: 0.33,
          wheelRps: speedMps / 0.33,
          speedKmh,
          speedMph,
          slipRatio: brake > 70 ? 0.88 : 1.0,
          suspensionHeightM: 0.055,
        },
        fr: {
          tempC: 89 + (brake > 40 ? 10 : 0) + Math.cos(t * 0.35) * 3,
          radiusM: 0.33,
          wheelRps: speedMps / 0.33,
          speedKmh,
          speedMph,
          slipRatio: brake > 70 ? 0.89 : 1.0,
          suspensionHeightM: 0.054,
        },
        rl: {
          tempC: 82 + (throttle > 80 ? 6 : 0) + Math.sin(t * 0.3) * 2,
          radiusM: 0.34,
          wheelRps: speedMps / 0.34,
          speedKmh,
          speedMph,
          slipRatio: throttle > 85 && gear <= 2 ? 1.12 : 1.0,
          suspensionHeightM: 0.062,
        },
        rr: {
          tempC: 84 + (throttle > 80 ? 7 : 0) + Math.cos(t * 0.3) * 2,
          radiusM: 0.34,
          wheelRps: speedMps / 0.34,
          speedKmh,
          speedMph,
          slipRatio: throttle > 85 && gear <= 2 ? 1.11 : 1.0,
          suspensionHeightM: 0.061,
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
      bodyHeightM: 0.058,
      flags: {
        carOnTrack: true,
        paused: false,
        loading: false,
        inGear: true,
        hasTurbo: true,
        revLimitBlink: rpm > 8150,
        handbrake: false,
        lights: true,
        highBeams: false,
        lowBeams: true,
        asmActive: false,
        tcsActive: throttle > 85 && gear === 2,
      },
    }
  }

  function toggleDemoMode() {
    demoMode.value = !demoMode.value
    if (demoMode.value) {
      demoTimer = setInterval(() => {
        const frame = generateDemoFrame()
        telemetry.value = frame
        pushPedalSample(frame.throttle, frame.brake)
      }, 1000 / 60)
    } else if (demoTimer) {
      clearInterval(demoTimer)
      demoTimer = null
      telemetry.value = structuredClone(DEFAULT_TELEMETRY)
    }
  }

  const isLive = computed(() => demoMode.value || bridgeStatus.value.connected)

  onMounted(() => {
    connectWs()
  })

  onBeforeUnmount(() => {
    destroyed = true
    if (reconnectTimer) clearTimeout(reconnectTimer)
    if (demoTimer) clearInterval(demoTimer)
    ws?.close()
  })

  return {
    telemetry,
    bridgeStatus,
    wsConnected,
    demoMode,
    isLive,
    pedalHistory,
    setTargetIp,
    toggleDemoMode,
  }
}
