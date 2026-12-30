import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { parseGt7Packet } from '../server/gt7Parser.ts'
import { decryptGt7Packet, GT7_MAGIC, salsa20Xor } from '../server/salsa20.ts'

const GT7_KEY = Buffer.from('Simulator Interface Packet GT7 ver 0.0', 'ascii').subarray(0, 32)

function encryptSyntheticPacket(plain: Buffer, iv1 = 0x12345678): Buffer {
  const iv2 = (iv1 ^ 0xdeadbeaf) >>> 0
  const nonce = Buffer.allocUnsafe(8)
  nonce.writeUInt32LE(iv2, 0)
  nonce.writeUInt32LE(iv1, 4)

  const encrypted = salsa20Xor(plain, GT7_KEY, nonce)
  encrypted.writeUInt32LE(iv1, 0x40)
  return encrypted
}

void describe('GT7 Salsa20 decryption', () => {
  void it('decrypts a valid 296-byte GT7 packet and validates magic header', () => {
    const plain = Buffer.alloc(296)
    plain.writeUInt32LE(GT7_MAGIC, 0x00)
    plain.writeFloatLE(6800, 0x3c)

    const encrypted = encryptSyntheticPacket(plain, 0xabcdef01)
    const decrypted = decryptGt7Packet(encrypted)

    assert.ok(decrypted !== null)
    assert.equal(decrypted.readUInt32LE(0x00), GT7_MAGIC)
    assert.equal(Math.round(decrypted.readFloatLE(0x3c)), 6800)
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
  void it('parses speed, RPM, gears, pedals, fuel, boost, tires, timing, and flags', () => {
    const buf = Buffer.alloc(296)
    buf.writeUInt32LE(GT7_MAGIC, 0x00)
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
    buf.writeUInt16LE((1 << 0) | (1 << 4) | (1 << 5) | (1 << 11), 0x8e) // onTrack, turbo, revLimit, TCS
    buf.writeUInt8((2 << 4) | 4, 0x90) // Gear 4, suggested 2
    buf.writeUInt8(255, 0x91) // 100% throttle
    buf.writeUInt8(128, 0x92) // ~50% brake
    buf.writeFloatLE(150, 0xa4) // FL wheel RPS
    buf.writeFloatLE(0.33, 0xb4) // FL tire radius (150 * 0.33 = 49.5 m/s)
    buf.writeFloatLE(0.5, 0xf4) // 50% clutch
    buf.writeInt32LE(3428, 0x124) // Car code

    const parsed = parseGt7Packet(buf)

    assert.equal(parsed.packetId, 42)
    assert.equal(parsed.carCode, 3428)
    assert.equal(Math.round(parsed.rpm), 7500)
    assert.equal(Math.round(parsed.speedKmh), 180)
    assert.ok(Math.abs(parsed.speedMph - 111.847) < 0.1)
    assert.equal(parsed.gear, 4)
    assert.equal(parsed.suggestedGear, 2)
    assert.equal(Math.round(parsed.throttle), 100)
    assert.equal(Math.round(parsed.brake), 50)
    assert.equal(Math.round(parsed.clutch), 50)
    assert.equal(Math.round(parsed.fuelPercent), 50)
    assert.ok(Math.abs(parsed.boostBar - 1.25) < 0.001)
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
    assert.equal(parsed.flags.carOnTrack, true)
    assert.equal(parsed.flags.hasTurbo, true)
    assert.equal(parsed.flags.revLimitBlink, true)
    assert.equal(parsed.flags.tcsActive, true)
    assert.equal(parsed.flags.paused, false)
  })
})
