export interface Vec3 {
  x: number
  y: number
  z: number
}

export interface CarRotation {
  pitch: number
  yaw: number
  roll: number
}

export interface RoadPlane {
  x: number
  y: number
  z: number
  distance: number
}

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

/** Extra fields present in GT7 Packet B (316 bytes) and Packet ~ (344 bytes) */
export interface Gt7MotionData {
  wheelRotationRad: number
  steeringFfb: number
  sway: number
  heave: number
  surge: number
}

/** Extra fields present in GT7 Packet ~ (344 bytes) */
export interface Gt7ExtendedData {
  throttleFiltered: number // 0..100
  brakeFiltered: number // 0..100
  unknown0x13e: number
  unknown0x13f: number
  torqueVectors: {
    fl: number
    fr: number
    rl: number
    rr: number
  }
  energyRecovery: number
  unknown0x154: number
}

export type Gt7PacketType = 'A' | 'B' | '~'

export interface Gt7Telemetry {
  timestamp: number
  packetType: Gt7PacketType
  packetLength: number
  packetId: number
  carCode: number
  position: Vec3
  velocity: Vec3
  rotation: CarRotation
  relativeOrientationToNorth: number
  angularVelocity: Vec3
  bodyHeightM: number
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
  rpmFromClutchToGearbox: number
  transmissionTopSpeed: number
  gearRatios: number[]
  fuelLevel: number
  fuelCapacity: number
  fuelPercent: number
  boostRaw: number
  boostBar: number
  oilPressureBar: number
  oilTempC: number
  waterTempC: number
  roadPlane: RoadPlane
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
  flagsMask: number
  flags: Gt7Flags
  unknown0x93: number
  unknownFloats0xd4: number[]
  motion: Gt7MotionData | null
  extended: Gt7ExtendedData | null
}

export type TelemetryLogSource = 'live' | 'demo'

export interface DebugLoggingStatus {
  enabled: boolean
  sampleInterval: number
  receivedCount: number
  recordedCount: number
  logFilePath: string | null
  lastRecordedAt: number | null
}

export interface TelemetryDebugRecord {
  recordedAt: string
  sampleNumber: number
  packetNumber: number
  source: TelemetryLogSource
  telemetry: Gt7Telemetry
}

export interface BridgeStatus {
  connected: boolean
  psIp: string
  sendPort: number
  receivePort: number
  packetsPerSec: number
  lastPacketAt: number | null
  error: string | null
  debugLogging: DebugLoggingStatus
}

export type WsServerMessage =
  { type: 'telemetry'; data: Gt7Telemetry } | { type: 'status'; data: BridgeStatus }

export type WsClientMessage =
  | { type: 'setTarget'; psIp: string }
  | { type: 'setDebugLogging'; enabled: boolean; sampleInterval?: number }
  | { type: 'logTelemetrySample'; data: Gt7Telemetry; source: TelemetryLogSource }
