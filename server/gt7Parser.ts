import type { Gt7Flags, Gt7Telemetry, TireData } from '../src/types/telemetry.ts'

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

export function parseGt7Packet(buf: Buffer): Gt7Telemetry {
  const rpm = buf.readFloatLE(0x3c)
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

  const clutch = buf.readFloatLE(0xf4) * 100
  const clutchEngagement = buf.readFloatLE(0xf8) * 100
  const bodyHeightM = buf.readFloatLE(0x38)
  const carCode = buf.readInt32LE(0x124)

  const fuelPercent =
    fuelCapacity > 0 ? Math.min(100, Math.max(0, (fuelLevel / fuelCapacity) * 100)) : 0

  return {
    timestamp: Date.now(),
    packetId,
    carCode,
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
    fuelLevel,
    fuelCapacity,
    fuelPercent,
    boostBar: boostRaw - 1.0,
    oilPressureBar,
    oilTempC,
    waterTempC,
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
    bodyHeightM,
    flags: parseFlags(flagsMask),
  }
}
