import type {
  Gt7ExtendedData,
  Gt7Flags,
  Gt7MotionData,
  Gt7PacketType,
  Gt7Telemetry,
  TireData,
} from '../src/types/telemetry.ts'

function parseFlags(mask: number): Gt7Flags {
  return {
    carOnTrack: (mask & (1 << 0)) !== 0,
    paused: (mask & (1 << 1)) !== 0,
    loading: (mask & (1 << 2)) !== 0,
    inGear: (mask & (1 << 3)) !== 0,
    hasTurbo: (mask & (1 << 4)) !== 0,
    revLimitBlink: (mask & (1 << 5)) !== 0,
    handbrake: (mask & (1 << 6)) !== 0,
    lights: (mask & (1 << 7)) !== 0,
    highBeams: (mask & (1 << 8)) !== 0,
    lowBeams: (mask & (1 << 9)) !== 0,
    asmActive: (mask & (1 << 10)) !== 0,
    tcsActive: (mask & (1 << 11)) !== 0,
  }
}

function buildTire(
  tempC: number,
  wheelRps: number,
  radiusM: number,
  suspensionHeightM: number,
  carSpeedKmh: number,
): TireData {
  const speedMps = Math.abs(wheelRps) * radiusM
  const speedKmh = speedMps * 3.6
  const speedMph = speedMps * 2.23693629
  const slipRatio = carSpeedKmh > 5 ? speedKmh / carSpeedKmh : 1
  return {
    tempC,
    radiusM,
    wheelRps,
    speedKmh,
    speedMph,
    slipRatio,
    suspensionHeightM,
  }
}

function readFloatArray(buf: Buffer, offset: number, count: number): number[] {
  const values: number[] = []
  for (let i = 0; i < count; i++) {
    values.push(buf.readFloatLE(offset + i * 4))
  }
  return values
}

export function parseGt7Packet(buf: Buffer): Gt7Telemetry {
  const packetLength = buf.length
  const packetType: Gt7PacketType = packetLength >= 344 ? '~' : packetLength >= 316 ? 'B' : 'A'

  const position = {
    x: buf.readFloatLE(0x04),
    y: buf.readFloatLE(0x08),
    z: buf.readFloatLE(0x0c),
  }
  const velocity = {
    x: buf.readFloatLE(0x10),
    y: buf.readFloatLE(0x14),
    z: buf.readFloatLE(0x18),
  }
  const rotation = {
    pitch: buf.readFloatLE(0x1c),
    yaw: buf.readFloatLE(0x20),
    roll: buf.readFloatLE(0x24),
  }
  const relativeOrientationToNorth = buf.readFloatLE(0x28)
  const angularVelocity = {
    x: buf.readFloatLE(0x2c),
    y: buf.readFloatLE(0x30),
    z: buf.readFloatLE(0x34),
  }
  const bodyHeightM = buf.readFloatLE(0x38)
  const rpm = buf.readFloatLE(0x3c)
  // 0x40..0x43 is the Salsa20 IV (already consumed during decryption)
  const fuelLevel = buf.readFloatLE(0x44)
  const fuelCapacity = buf.readFloatLE(0x48)
  const speedMps = buf.readFloatLE(0x4c)
  const speedKmh = speedMps * 3.6
  const speedMph = speedMps * 2.23693629
  const boostRaw = buf.readFloatLE(0x50)
  const oilPressureBar = buf.readFloatLE(0x54)
  const waterTempC = buf.readFloatLE(0x58)
  const oilTempC = buf.readFloatLE(0x5c)

  const tireTempFL = buf.readFloatLE(0x60)
  const tireTempFR = buf.readFloatLE(0x64)
  const tireTempRL = buf.readFloatLE(0x68)
  const tireTempRR = buf.readFloatLE(0x6c)

  const packetId = buf.readInt32LE(0x70)
  const lapCount = buf.readInt16LE(0x74)
  const totalLaps = buf.readInt16LE(0x76)
  const bestLapMs = buf.readInt32LE(0x78)
  const lastLapMs = buf.readInt32LE(0x7c)
  const dayProgressionMs = buf.readInt32LE(0x80)
  const racePosition = buf.readInt16LE(0x84)
  const totalCars = buf.readInt16LE(0x86)
  const minAlertRpm = buf.readUInt16LE(0x88)
  const maxAlertRpm = buf.readUInt16LE(0x8a)
  const calculatedMaxSpeedKmh = buf.readUInt16LE(0x8c)
  const flagsMask = buf.readUInt16LE(0x8e)

  const gearByte = buf.readUInt8(0x90)
  const gear = gearByte & 0x0f
  const suggestedGear = (gearByte >> 4) & 0x0f

  const throttle = (buf.readUInt8(0x91) / 255) * 100
  const brake = (buf.readUInt8(0x92) / 255) * 100
  const unknown0x93 = buf.readUInt8(0x93)

  const roadPlane = {
    x: buf.readFloatLE(0x94),
    y: buf.readFloatLE(0x98),
    z: buf.readFloatLE(0x9c),
    distance: buf.readFloatLE(0xa0),
  }

  const wheelRpsFL = buf.readFloatLE(0xa4)
  const wheelRpsFR = buf.readFloatLE(0xa8)
  const wheelRpsRL = buf.readFloatLE(0xac)
  const wheelRpsRR = buf.readFloatLE(0xb0)

  const tireRadiusFL = buf.readFloatLE(0xb4)
  const tireRadiusFR = buf.readFloatLE(0xb8)
  const tireRadiusRL = buf.readFloatLE(0xbc)
  const tireRadiusRR = buf.readFloatLE(0xc0)

  const suspFL = buf.readFloatLE(0xc4)
  const suspFR = buf.readFloatLE(0xc8)
  const suspRL = buf.readFloatLE(0xcc)
  const suspRR = buf.readFloatLE(0xd0)

  const unknownFloats0xd4 = readFloatArray(buf, 0xd4, 8)

  const clutch = buf.readFloatLE(0xf4) * 100
  const clutchEngagement = buf.readFloatLE(0xf8) * 100
  const rpmFromClutchToGearbox = buf.readFloatLE(0xfc)
  const transmissionTopSpeed = buf.readFloatLE(0x100)
  const gearRatios = readFloatArray(buf, 0x104, 8)
  const carCode = buf.readInt32LE(0x124)

  const motion: Gt7MotionData | null =
    packetLength >= 316
      ? {
          wheelRotationRad: buf.readFloatLE(0x128),
          steeringFfb: buf.readFloatLE(0x12c),
          sway: buf.readFloatLE(0x130),
          heave: buf.readFloatLE(0x134),
          surge: buf.readFloatLE(0x138),
        }
      : null

  const extended: Gt7ExtendedData | null =
    packetLength >= 344
      ? {
          throttleFiltered: (buf.readUInt8(0x13c) / 255) * 100,
          brakeFiltered: (buf.readUInt8(0x13d) / 255) * 100,
          unknown0x13e: buf.readUInt8(0x13e),
          unknown0x13f: buf.readUInt8(0x13f),
          torqueVectors: {
            fl: buf.readFloatLE(0x140),
            fr: buf.readFloatLE(0x144),
            rl: buf.readFloatLE(0x148),
            rr: buf.readFloatLE(0x14c),
          },
          energyRecovery: buf.readFloatLE(0x150),
          unknown0x154: buf.readFloatLE(0x154),
        }
      : null

  const fuelPercent =
    fuelCapacity > 0 ? Math.min(100, Math.max(0, (fuelLevel / fuelCapacity) * 100)) : 0

  return {
    timestamp: Date.now(),
    packetType,
    packetLength,
    packetId,
    carCode,
    position,
    velocity,
    rotation,
    relativeOrientationToNorth,
    angularVelocity,
    bodyHeightM,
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
    clutch,
    clutchEngagement,
    rpmFromClutchToGearbox,
    transmissionTopSpeed,
    gearRatios,
    fuelLevel,
    fuelCapacity,
    fuelPercent,
    boostRaw,
    boostBar: boostRaw - 1.0,
    oilPressureBar,
    oilTempC,
    waterTempC,
    roadPlane,
    tires: {
      fl: buildTire(tireTempFL, wheelRpsFL, tireRadiusFL, suspFL, speedKmh),
      fr: buildTire(tireTempFR, wheelRpsFR, tireRadiusFR, suspFR, speedKmh),
      rl: buildTire(tireTempRL, wheelRpsRL, tireRadiusRL, suspRL, speedKmh),
      rr: buildTire(tireTempRR, wheelRpsRR, tireRadiusRR, suspRR, speedKmh),
    },
    lapCount,
    totalLaps,
    bestLapMs,
    lastLapMs,
    dayProgressionMs,
    racePosition,
    totalCars,
    calculatedMaxSpeedKmh,
    flagsMask,
    flags: parseFlags(flagsMask),
    unknown0x93,
    unknownFloats0xd4,
    motion,
    extended,
  }
}
