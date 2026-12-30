export interface Gt7Flags {
  carOnTrack: boolean
  paused: boolean
  loading: boolean
  inGear: boolean
  hasTurbo: boolean
  revLimitBlink: boolean
  handbrake: boolean
  lights: boolean
  highBeams: boolean
  lowBeams: boolean
  asmActive: boolean
  tcsActive: boolean
}

export interface TireData {
  tempC: number
  radiusM: number
  wheelRps: number
  speedKmh: number
  speedMph: number
  slipRatio: number
  suspensionHeightM: number
}

export interface Gt7Telemetry {
  timestamp: number
  packetId: number
  carCode: number
  speedMps: number
  speedKmh: number
  speedMph: number
  rpm: number
  minAlertRpm: number
  maxAlertRpm: number
  gear: number // 0 = R, 1..14 = forward, 15 = N
  suggestedGear: number // 1..14 = suggested, 15 = none
  throttle: number // 0..100
  brake: number // 0..100
  clutch: number // 0..100
  clutchEngagement: number // 0..100
  fuelLevel: number
  fuelCapacity: number
  fuelPercent: number
  boostBar: number
  oilPressureBar: number
  oilTempC: number
  waterTempC: number
  tires: {
    fl: TireData
    fr: TireData
    rl: TireData
    rr: TireData
  }
  lapCount: number
  totalLaps: number
  bestLapMs: number
  lastLapMs: number
  dayProgressionMs: number
  racePosition: number
  totalCars: number
  calculatedMaxSpeedKmh: number
  bodyHeightM: number
  flags: Gt7Flags
}

export interface BridgeStatus {
  connected: boolean
  psIp: string
  sendPort: number
  receivePort: number
  packetsPerSec: number
  lastPacketAt: number | null
  error: string | null
}

export type WsServerMessage =
  { type: 'telemetry'; data: Gt7Telemetry } | { type: 'status'; data: BridgeStatus }

export interface WsClientMessage {
  type: 'setTarget'
  psIp: string
}
