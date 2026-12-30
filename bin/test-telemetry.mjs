#!/usr/bin/env node
/**
 * Diagnostic utility for GT7 UDP telemetry.
 *
 * Usage:
 *   node bin/test-telemetry.mjs --self-test          # Verify Salsa20 cipher & packet parser offline
 *   node bin/test-telemetry.mjs [PS_IP] [SECONDS]    # Send UDP heartbeats & log live packets (reads GT7_PS_IP from .env, 10s default)
 */

import dgram from 'node:dgram'
import { decryptGt7Packet, GT7_MAGIC, salsa20Xor } from '../server/salsa20.ts'
import { parseGt7Packet } from '../server/gt7Parser.ts'

const args = process.argv.slice(2)

if (args.includes('--self-test')) {
  // Build a synthetic 296-byte GT7 Packet A, encrypt it with the GT7 Salsa20 scheme, then decrypt & parse it.
  const plain = Buffer.alloc(296)
  plain.writeUInt32LE(GT7_MAGIC, 0x00)
  plain.writeFloatLE(7450, 0x3c) // RPM
  plain.writeFloatLE(42.5, 0x44) // Fuel
  plain.writeFloatLE(100, 0x48) // Max fuel
  plain.writeFloatLE(65.0, 0x4c) // 65 m/s = 234 km/h
  plain.writeFloatLE(2.15, 0x50) // +1.15 bar boost
  plain.writeFloatLE(92.0, 0x60) // FL tire temp
  plain.writeUInt16LE(7200, 0x88) // Min alert RPM
  plain.writeUInt16LE(8400, 0x8a) // Max alert RPM
  plain.writeUInt16LE((1 << 0) | (1 << 4), 0x8e) // carOnTrack + hasTurbo
  plain.writeUInt8((3 << 4) | 5, 0x90) // Gear 5, suggested 3
  plain.writeUInt8(255, 0x91) // 100% throttle
  plain.writeUInt8(0, 0x92) // 0% brake
  plain.writeInt32LE(3428, 0x124) // Car code

  const iv1 = 0x12345678
  const iv2 = (iv1 ^ 0xdeadbeaf) >>> 0
  const nonce = Buffer.allocUnsafe(8)
  nonce.writeUInt32LE(iv2, 0)
  nonce.writeUInt32LE(iv1, 4)

  const key = Buffer.from('Simulator Interface Packet GT7 ver 0.0', 'ascii').subarray(0, 32)
  const encrypted = salsa20Xor(plain, key, nonce)
  encrypted.writeUInt32LE(iv1, 0x40) // Raw packet stores unencrypted iv1 at 0x40

  const decrypted = decryptGt7Packet(encrypted)
  if (!decrypted) {
    console.error('✗ Self-test failed: decryptGt7Packet returned null')
    process.exit(1)
  }

  const parsed = parseGt7Packet(decrypted)
  if (
    Math.round(parsed.rpm) !== 7450 ||
    Math.round(parsed.speedKmh) !== 234 ||
    parsed.gear !== 5 ||
    parsed.suggestedGear !== 3 ||
    Math.round(parsed.throttle) !== 100 ||
    parsed.carCode !== 3428
  ) {
    console.error('✗ Self-test failed: parsed fields mismatch', parsed)
    process.exit(1)
  }

  console.log('✓ Salsa20 decryption & GT7 packet parser self-test passed!')
  console.log(
    `  Sample decoded: ${Math.round(parsed.speedKmh)} km/h | ${Math.round(parsed.rpm)} RPM | Gear ${parsed.gear} (shift → ${parsed.suggestedGear}) | Boost +${parsed.boostBar.toFixed(2)} bar`,
  )
  process.exit(0)
}

try {
  process.loadEnvFile?.()
} catch {
  // .env file is optional if GT7_PS_IP is passed via CLI or environment
}

const psIp = args[0] || process.env.GT7_PS_IP || ''
if (!psIp) {
  console.error(
    '✗ PlayStation IP not configured. Set GT7_PS_IP in .env or pass it as the first argument.',
  )
  process.exit(1)
}
const durationSec = Number(args[1] || 10)
const SEND_PORT = 33739
const RECEIVE_PORT = 33740

const sock = dgram.createSocket({ type: 'udp4', reuseAddr: true })
let count = 0

sock.on('error', (err) => {
  console.error(`✗ UDP error: ${err.message}`)
  process.exit(1)
})

sock.on('message', (msg) => {
  const decrypted = decryptGt7Packet(msg)
  if (!decrypted) return
  count++
  if (count === 1 || count % 30 === 0) {
    const t = parseGt7Packet(decrypted)
    const gear = t.gear === 0 ? 'R' : t.gear === 15 ? 'N' : String(t.gear)
    console.log(
      `[#${count}] ${Math.round(t.speedKmh)} km/h | ${Math.round(t.rpm)} RPM | Gear ${gear} | Thr ${Math.round(t.throttle)}% | Brk ${Math.round(t.brake)}% | Fuel ${t.fuelPercent.toFixed(1)}%`,
    )
  }
})

sock.bind(RECEIVE_PORT, '0.0.0.0', () => {
  console.log(
    `→ Listening on UDP :${RECEIVE_PORT} for ${durationSec}s (heartbeating ${psIp}:${SEND_PORT})...`,
  )
  const sendBeat = () => sock.send(Buffer.from('A'), 0, 1, SEND_PORT, psIp)
  sendBeat()
  const interval = setInterval(sendBeat, 1000)

  setTimeout(() => {
    clearInterval(interval)
    sock.close()
    console.log(`\nDone. Received ${count} valid GT7 telemetry packets.`)
    process.exit(0)
  }, durationSec * 1000)
})
