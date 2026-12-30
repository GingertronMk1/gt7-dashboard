import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { parseGt7Packet } from '../server/gt7Parser.ts'
import {
  decryptGt7Packet,
  GT7_IV_XOR_A,
  GT7_IV_XOR_B,
  GT7_IV_XOR_TILDE,
  GT7_MAGIC,
  salsa20Xor,
} from '../server/salsa20.ts'

const GT7_KEY = Buffer.from('Simulator Interface Packet GT7 ver 0.0', 'ascii').subarray(0, 32)

function encryptSyntheticPacket(plain: Buffer, iv1 = 0x12345678, xorConst = GT7_IV_XOR_A): Buffer {
  const iv2 = (iv1 ^ xorConst) >>> 0
  const nonce = Buffer.allocUnsafe(8)
  nonce.writeUInt32LE(iv2, 0)
  nonce.writeUInt32LE(iv1, 4)

  const encrypted = salsa20Xor(plain, GT7_KEY, nonce)
  encrypted.writeUInt32LE(iv1, 0x40)
  return encrypted
}

void describe('GT7 Salsa20 decryption', () => {
  void it('decrypts a valid 296-byte GT7 Packet A and validates magic header', () => {
    const plain = Buffer.alloc(296)
    plain.writeUInt32LE(GT7_MAGIC, 0x00)
    plain.writeFloatLE(6800, 0x3c)

    const encrypted = encryptSyntheticPacket(plain, 0xabcdef01, GT7_IV_XOR_A)
    const decrypted = decryptGt7Packet(encrypted)

    assert.ok(decrypted !== null)
    assert.equal(decrypted.readUInt32LE(0x00), GT7_MAGIC)
    assert.equal(Math.round(decrypted.readFloatLE(0x3c)), 6800)
  })

  void it('decrypts valid 316-byte Packet B and 344-byte Packet ~ formats', () => {
    const plainB = Buffer.alloc(316)
    plainB.writeUInt32LE(GT7_MAGIC, 0x00)
    plainB.writeFloatLE(0.5, 0x128)
    const decryptedB = decryptGt7Packet(encryptSyntheticPacket(plainB, 0x11223344, GT7_IV_XOR_B))
    assert.ok(decryptedB !== null)
    assert.equal(decryptedB.length, 316)
    assert.ok(Math.abs(decryptedB.readFloatLE(0x128) - 0.5) < 0.0001)

    const plainTilde = Buffer.alloc(344)
    plainTilde.writeUInt32LE(GT7_MAGIC, 0x00)
    plainTilde.writeUInt8(204, 0x13c)
    const decryptedTilde = decryptGt7Packet(
      encryptSyntheticPacket(plainTilde, 0x55667788, GT7_IV_XOR_TILDE),
    )
    assert.ok(decryptedTilde !== null)
    assert.equal(decryptedTilde.length, 344)
    assert.equal(decryptedTilde.readUInt8(0x13c), 204)
  })

  void it('returns null for truncated packets', () => {
    assert.equal(decryptGt7Packet(Buffer.alloc(128)), null)
  })

  void it('returns null when decrypted magic header does not match G7S0', () => {
    const bad = Buffer.alloc(296)
    bad.writeUInt32LE(0x11223344, 0x00)
    const encrypted = encryptSyntheticPacket(bad)
    assert.equal(decryptGt7Packet(encrypted), null)
  })
})

void describe('GT7 binary telemetry parser', () => {
  void it('parses all Packet A fields including position, velocity, orientation, road plane, and gearbox data', () => {
    const buf = Buffer.alloc(296)
    buf.writeUInt32LE(GT7_MAGIC, 0x00)
    buf.writeFloatLE(10.5, 0x04) // Pos X
    buf.writeFloatLE(2.25, 0x08) // Pos Y
    buf.writeFloatLE(-45.0, 0x0c) // Pos Z
    buf.writeFloatLE(12.0, 0x10) // Vel X
    buf.writeFloatLE(0.5, 0x14) // Vel Y
    buf.writeFloatLE(-48.5, 0x18) // Vel Z
    buf.writeFloatLE(0.02, 0x1c) // Pitch
    buf.writeFloatLE(-0.75, 0x20) // Yaw
    buf.writeFloatLE(0.05, 0x24) // Roll
    buf.writeFloatLE(0.85, 0x28) // Orientation to North
    buf.writeFloatLE(0.1, 0x2c) // AngVel X
    buf.writeFloatLE(0.4, 0x30) // AngVel Y
    buf.writeFloatLE(-0.05, 0x34) // AngVel Z
    buf.writeFloatLE(0.06, 0x38) // Body height
    buf.writeFloatLE(7500, 0x3c) // RPM
    buf.writeFloatLE(45, 0x44) // Fuel level
    buf.writeFloatLE(90, 0x48) // Fuel capacity
    buf.writeFloatLE(50, 0x4c) // 50 m/s = 180 km/h
    buf.writeFloatLE(2.25, 0x50) // +1.25 bar boost
    buf.writeFloatLE(4.5, 0x54) // Oil pressure
    buf.writeFloatLE(91, 0x58) // Water temp
    buf.writeFloatLE(106, 0x5c) // Oil temp
    buf.writeFloatLE(85, 0x60) // FL temp
    buf.writeFloatLE(87, 0x64) // FR temp
    buf.writeFloatLE(81, 0x68) // RL temp
    buf.writeFloatLE(82, 0x6c) // RR temp
    buf.writeInt32LE(42, 0x70) // Packet ID
    buf.writeInt16LE(3, 0x74) // Lap 3
    buf.writeInt16LE(10, 0x76) // Total laps 10
    buf.writeInt32LE(98450, 0x78) // Best lap ms
    buf.writeInt32LE(99120, 0x7c) // Last lap ms
    buf.writeInt16LE(2, 0x84) // Race position
    buf.writeInt16LE(16, 0x86) // Total cars
    buf.writeUInt16LE(7100, 0x88) // Min alert RPM
    buf.writeUInt16LE(8300, 0x8a) // Max alert RPM
    const flagsMask = (1 << 0) | (1 << 4) | (1 << 5) | (1 << 11)
    buf.writeUInt16LE(flagsMask, 0x8e) // onTrack, turbo, revLimit, TCS
    buf.writeUInt8((2 << 4) | 4, 0x90) // Gear 4, suggested 2
    buf.writeUInt8(255, 0x91) // 100% throttle
    buf.writeUInt8(128, 0x92) // ~50% brake
    buf.writeUInt8(7, 0x93) // Unknown byte
    buf.writeFloatLE(0.01, 0x94) // Road plane X
    buf.writeFloatLE(0.99, 0x98) // Road plane Y
    buf.writeFloatLE(0.02, 0x9c) // Road plane Z
    buf.writeFloatLE(-2.2, 0xa0) // Road plane distance
    buf.writeFloatLE(150, 0xa4) // FL wheel RPS
    buf.writeFloatLE(0.33, 0xb4) // FL tire radius (150 * 0.33 = 49.5 m/s)
    buf.writeFloatLE(0.5, 0xf4) // 50% clutch
    buf.writeFloatLE(7420, 0xfc) // RPM after clutch
    buf.writeFloatLE(320, 0x100) // Transmission top speed
    buf.writeFloatLE(3.45, 0x104) // Gear 1 ratio
    buf.writeFloatLE(2.21, 0x108) // Gear 2 ratio
    buf.writeInt32LE(3428, 0x124) // Car code

    const parsed = parseGt7Packet(buf)

    assert.equal(parsed.packetType, 'A')
    assert.equal(parsed.packetLength, 296)
    assert.equal(parsed.packetId, 42)
    assert.equal(parsed.carCode, 3428)
    assert.equal(parsed.position.x, 10.5)
    assert.equal(parsed.position.z, -45.0)
    assert.equal(parsed.velocity.x, 12.0)
    assert.ok(Math.abs(parsed.rotation.yaw - -0.75) < 0.0001)
    assert.ok(Math.abs(parsed.relativeOrientationToNorth - 0.85) < 0.0001)
    assert.ok(Math.abs(parsed.angularVelocity.y - 0.4) < 0.0001)
    assert.equal(Math.round(parsed.rpm), 7500)
    assert.equal(Math.round(parsed.speedKmh), 180)
    assert.ok(Math.abs(parsed.speedMph - 111.847) < 0.1)
    assert.equal(parsed.gear, 4)
    assert.equal(parsed.suggestedGear, 2)
    assert.equal(Math.round(parsed.throttle), 100)
    assert.equal(Math.round(parsed.brake), 50)
    assert.equal(Math.round(parsed.clutch), 50)
    assert.equal(parsed.rpmFromClutchToGearbox, 7420)
    assert.equal(parsed.transmissionTopSpeed, 320)
    assert.equal(parsed.gearRatios.length, 8)
    assert.ok(Math.abs((parsed.gearRatios[0] ?? 0) - 3.45) < 0.001)
    assert.ok(Math.abs((parsed.gearRatios[1] ?? 0) - 2.21) < 0.001)
    assert.equal(Math.round(parsed.fuelPercent), 50)
    assert.ok(Math.abs(parsed.boostRaw - 2.25) < 0.001)
    assert.ok(Math.abs(parsed.boostBar - 1.25) < 0.001)
    assert.ok(Math.abs(parsed.roadPlane.y - 0.99) < 0.001)
    assert.ok(Math.abs(parsed.roadPlane.distance - -2.2) < 0.001)
    assert.equal(parsed.unknown0x93, 7)
    assert.equal(parsed.unknownFloats0xd4.length, 8)
    assert.equal(parsed.tires.fl.tempC, 85)
    assert.ok(Math.abs(parsed.tires.fl.speedKmh - 178.2) < 0.2)
    assert.ok(Math.abs(parsed.tires.fl.speedMph - 110.728) < 0.2)
    assert.equal(parsed.tires.rr.tempC, 82)
    assert.equal(parsed.lapCount, 3)
    assert.equal(parsed.totalLaps, 10)
    assert.equal(parsed.bestLapMs, 98450)
    assert.equal(parsed.lastLapMs, 99120)
    assert.equal(parsed.racePosition, 2)
    assert.equal(parsed.totalCars, 16)
    assert.equal(parsed.flagsMask, flagsMask)
    assert.equal(parsed.flags.carOnTrack, true)
    assert.equal(parsed.flags.hasTurbo, true)
    assert.equal(parsed.flags.revLimitBlink, true)
    assert.equal(parsed.flags.tcsActive, true)
    assert.equal(parsed.flags.paused, false)
    assert.equal(parsed.motion, null)
    assert.equal(parsed.extended, null)
  })

  void it('parses Packet ~ (344-byte) motion and extended telemetry fields', () => {
    const buf = Buffer.alloc(344)
    buf.writeUInt32LE(GT7_MAGIC, 0x00)
    buf.writeFloatLE(0.45, 0x128) // wheelRotationRad
    buf.writeFloatLE(-0.2, 0x12c) // steeringFfb
    buf.writeFloatLE(1.1, 0x130) // sway
    buf.writeFloatLE(0.15, 0x134) // heave
    buf.writeFloatLE(-0.9, 0x138) // surge
    buf.writeUInt8(255, 0x13c) // throttleFiltered (100%)
    buf.writeUInt8(128, 0x13d) // brakeFiltered (~50%)
    buf.writeUInt8(3, 0x13e) // unknown0x13e
    buf.writeUInt8(9, 0x13f) // unknown0x13f
    buf.writeFloatLE(0.25, 0x140) // torqueVectors.fl
    buf.writeFloatLE(0.25, 0x144) // torqueVectors.fr
    buf.writeFloatLE(0.5, 0x148) // torqueVectors.rl
    buf.writeFloatLE(0.5, 0x14c) // torqueVectors.rr
    buf.writeFloatLE(0.75, 0x150) // energyRecovery
    buf.writeFloatLE(1.25, 0x154) // unknown0x154

    const parsed = parseGt7Packet(buf)

    assert.equal(parsed.packetType, '~')
    assert.equal(parsed.packetLength, 344)
    assert.ok(parsed.motion !== null)
    assert.ok(Math.abs(parsed.motion.wheelRotationRad - 0.45) < 0.0001)
    assert.ok(Math.abs(parsed.motion.steeringFfb - -0.2) < 0.0001)
    assert.ok(Math.abs(parsed.motion.sway - 1.1) < 0.0001)
    assert.ok(Math.abs(parsed.motion.heave - 0.15) < 0.0001)
    assert.ok(Math.abs(parsed.motion.surge - -0.9) < 0.0001)

    assert.ok(parsed.extended !== null)
    assert.equal(Math.round(parsed.extended.throttleFiltered), 100)
    assert.equal(Math.round(parsed.extended.brakeFiltered), 50)
    assert.equal(parsed.extended.unknown0x13e, 3)
    assert.equal(parsed.extended.unknown0x13f, 9)
    assert.equal(parsed.extended.torqueVectors.fl, 0.25)
    assert.equal(parsed.extended.torqueVectors.rr, 0.5)
    assert.equal(parsed.extended.energyRecovery, 0.75)
    assert.equal(parsed.extended.unknown0x154, 1.25)
  })
})
