import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import type { BridgeStatus, DebugLoggingStatus, Gt7Telemetry } from '../types/telemetry'

export interface PedalSample {
  throttle: number
  brake: number
}

export type SpeedUnit = 'kmh' | 'mph'

export const DEFAULT_TELEMETRY: Gt7Telemetry = {
  timestamp: Date.now(),
  packetType: 'A',
  packetLength: 296,
  packetId: 0,
  carCode: 0,
  position: { x: 0, y: 0, z: 0 },
  velocity: { x: 0, y: 0, z: 0 },
  rotation: { pitch: 0, yaw: 0, roll: 0 },
  relativeOrientationToNorth: 0,
  angularVelocity: { x: 0, y: 0, z: 0 },
  bodyHeightM: 0.06,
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
  rpmFromClutchToGearbox: 0,
  transmissionTopSpeed: 0,
  gearRatios: [0, 0, 0, 0, 0, 0, 0, 0],
  fuelLevel: 0,
  fuelCapacity: 100,
  fuelPercent: 0,
  boostRaw: 1,
  boostBar: 0,
  oilPressureBar: 0,
  oilTempC: 0,
  waterTempC: 0,
  roadPlane: { x: 0, y: 1, z: 0, distance: 0 },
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
  flagsMask: 0,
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
  unknown0x93: 0,
  unknownFloats0xd4: [0, 0, 0, 0, 0, 0, 0, 0],
  motion: null,
  extended: null,
}

const TRACE_LENGTH = 160

function createEmptyPedalHistory(): PedalSample[] {
  return Array.from({ length: TRACE_LENGTH }, () => ({ throttle: 0, brake: 0 }))
}

const DEFAULT_DEBUG_STATUS: DebugLoggingStatus = {
  enabled: false,
  sampleInterval: 600,
  receivedCount: 0,
  recordedCount: 0,
  logFilePath: null,
  lastRecordedAt: null,
}

export const useTelemetryStore = defineStore('telemetry', () => {
  const telemetry = ref<Gt7Telemetry>(structuredClone(DEFAULT_TELEMETRY))
  const bridgeStatus = ref<BridgeStatus>({
    connected: false,
    psIp: '',
    sendPort: 33739,
    receivePort: 33740,
    packetsPerSec: 0,
    lastPacketAt: null,
    error: null,
    debugLogging: { ...DEFAULT_DEBUG_STATUS },
  })
  const wsConnected = ref(false)
  const demoMode = ref(false)
  const debugLoggingEnabled = ref(false)
  const unit = ref<SpeedUnit>('mph')
  const pedalHistory = ref<PedalSample[]>(createEmptyPedalHistory())

  const isLive = computed(() => demoMode.value || bridgeStatus.value.connected)

  function setTelemetry(frame: Gt7Telemetry) {
    telemetry.value = frame
    const next = pedalHistory.value.slice(1)
    next.push({ throttle: frame.throttle, brake: frame.brake })
    pedalHistory.value = next
  }

  function resetTelemetry() {
    telemetry.value = structuredClone(DEFAULT_TELEMETRY)
    pedalHistory.value = createEmptyPedalHistory()
  }

  function setBridgeStatus(status: BridgeStatus) {
    bridgeStatus.value = status
    debugLoggingEnabled.value = status.debugLogging.enabled
  }

  function setWsConnected(connected: boolean) {
    wsConnected.value = connected
  }

  function setDemoMode(enabled: boolean) {
    demoMode.value = enabled
  }

  function setDebugLoggingEnabled(enabled: boolean, sampleInterval?: number) {
    debugLoggingEnabled.value = enabled
    bridgeStatus.value = {
      ...bridgeStatus.value,
      debugLogging: {
        ...bridgeStatus.value.debugLogging,
        enabled,
        sampleInterval: sampleInterval ?? bridgeStatus.value.debugLogging.sampleInterval,
      },
    }
  }

  function toggleUnit() {
    unit.value = unit.value === 'kmh' ? 'mph' : 'kmh'
  }

  return {
    telemetry,
    bridgeStatus,
    wsConnected,
    demoMode,
    debugLoggingEnabled,
    unit,
    pedalHistory,
    isLive,
    setTelemetry,
    resetTelemetry,
    setBridgeStatus,
    setWsConnected,
    setDemoMode,
    setDebugLoggingEnabled,
    toggleUnit,
  }
})
