const GT7_KEY_STRING = 'Simulator Interface Packet GT7 ver 0.0'
const GT7_KEY = Buffer.from(GT7_KEY_STRING, 'ascii').subarray(0, 32)
export const GT7_IV_XOR_A = 0xdeadbeaf
export const GT7_IV_XOR_B = 0xdeadbeef
export const GT7_IV_XOR_TILDE = 0x55fabb4f
export const GT7_MAGIC = 0x47375330 // "0S7G" LE / "G7S0"

function rotl32(v: number, c: number): number {
  return ((v << c) | (v >>> (32 - c))) >>> 0
}

function salsa20Block(input: Uint32Array, output: Uint8Array): void {
  let x0 = input[0]
  let x1 = input[1]
  let x2 = input[2]
  let x3 = input[3]
  let x4 = input[4]
  let x5 = input[5]
  let x6 = input[6]
  let x7 = input[7]
  let x8 = input[8]
  let x9 = input[9]
  let x10 = input[10]
  let x11 = input[11]
  let x12 = input[12]
  let x13 = input[13]
  let x14 = input[14]
  let x15 = input[15]

  for (let i = 0; i < 10; i++) {
    // Column round
    x4 ^= rotl32((x0 + x12) >>> 0, 7)
    x8 ^= rotl32((x4 + x0) >>> 0, 9)
    x12 ^= rotl32((x8 + x4) >>> 0, 13)
    x0 ^= rotl32((x12 + x8) >>> 0, 18)

    x9 ^= rotl32((x5 + x1) >>> 0, 7)
    x13 ^= rotl32((x9 + x5) >>> 0, 9)
    x1 ^= rotl32((x13 + x9) >>> 0, 13)
    x5 ^= rotl32((x1 + x13) >>> 0, 18)

    x14 ^= rotl32((x10 + x6) >>> 0, 7)
    x2 ^= rotl32((x14 + x10) >>> 0, 9)
    x6 ^= rotl32((x2 + x14) >>> 0, 13)
    x10 ^= rotl32((x6 + x2) >>> 0, 18)

    x3 ^= rotl32((x15 + x11) >>> 0, 7)
    x7 ^= rotl32((x3 + x15) >>> 0, 9)
    x11 ^= rotl32((x7 + x3) >>> 0, 13)
    x15 ^= rotl32((x11 + x7) >>> 0, 18)

    // Row round
    x1 ^= rotl32((x0 + x3) >>> 0, 7)
    x2 ^= rotl32((x1 + x0) >>> 0, 9)
    x3 ^= rotl32((x2 + x1) >>> 0, 13)
    x0 ^= rotl32((x3 + x2) >>> 0, 18)

    x6 ^= rotl32((x5 + x4) >>> 0, 7)
    x7 ^= rotl32((x6 + x5) >>> 0, 9)
    x4 ^= rotl32((x7 + x6) >>> 0, 13)
    x5 ^= rotl32((x4 + x7) >>> 0, 18)

    x11 ^= rotl32((x10 + x9) >>> 0, 7)
    x8 ^= rotl32((x11 + x10) >>> 0, 9)
    x9 ^= rotl32((x8 + x11) >>> 0, 13)
    x10 ^= rotl32((x9 + x8) >>> 0, 18)

    x12 ^= rotl32((x15 + x14) >>> 0, 7)
    x13 ^= rotl32((x12 + x15) >>> 0, 9)
    x14 ^= rotl32((x13 + x12) >>> 0, 13)
    x15 ^= rotl32((x14 + x13) >>> 0, 18)
  }

  const words = [
    (x0 + input[0]) >>> 0,
    (x1 + input[1]) >>> 0,
    (x2 + input[2]) >>> 0,
    (x3 + input[3]) >>> 0,
    (x4 + input[4]) >>> 0,
    (x5 + input[5]) >>> 0,
    (x6 + input[6]) >>> 0,
    (x7 + input[7]) >>> 0,
    (x8 + input[8]) >>> 0,
    (x9 + input[9]) >>> 0,
    (x10 + input[10]) >>> 0,
    (x11 + input[11]) >>> 0,
    (x12 + input[12]) >>> 0,
    (x13 + input[13]) >>> 0,
    (x14 + input[14]) >>> 0,
    (x15 + input[15]) >>> 0,
  ]

  for (let i = 0; i < 16; i++) {
    const w = words[i] ?? 0
    output[i * 4] = w & 0xff
    output[i * 4 + 1] = (w >>> 8) & 0xff
    output[i * 4 + 2] = (w >>> 16) & 0xff
    output[i * 4 + 3] = (w >>> 24) & 0xff
  }
}

export function salsa20Xor(data: Uint8Array, key: Uint8Array, nonce: Uint8Array): Buffer {
  if (key.length !== 32) {
    throw new Error('Salsa20 key must be 32 bytes')
  }
  if (nonce.length !== 8) {
    throw new Error('Salsa20 nonce must be 8 bytes')
  }

  const keyView = new DataView(key.buffer, key.byteOffset, key.byteLength)
  const nonceView = new DataView(nonce.buffer, nonce.byteOffset, nonce.byteLength)

  const state = new Uint32Array(16)
  // "expand 32-byte k"
  state[0] = 0x61707865
  state[5] = 0x3320646e
  state[10] = 0x79622d32
  state[15] = 0x6b206574

  // 32-byte key
  state[1] = keyView.getUint32(0, true)
  state[2] = keyView.getUint32(4, true)
  state[3] = keyView.getUint32(8, true)
  state[4] = keyView.getUint32(12, true)
  state[11] = keyView.getUint32(16, true)
  state[12] = keyView.getUint32(20, true)
  state[13] = keyView.getUint32(24, true)
  state[14] = keyView.getUint32(28, true)

  // 8-byte nonce
  state[6] = nonceView.getUint32(0, true)
  state[7] = nonceView.getUint32(4, true)

  // 64-bit block counter
  state[8] = 0
  state[9] = 0

  const result = Buffer.allocUnsafe(data.length)
  const keystream = new Uint8Array(64)

  for (let offset = 0; offset < data.length; offset += 64) {
    salsa20Block(state, keystream)
    const chunkLen = Math.min(64, data.length - offset)
    for (let i = 0; i < chunkLen; i++) {
      result[offset + i] = (data[offset + i] ?? 0) ^ (keystream[i] ?? 0)
    }

    // Increment 64-bit counter
    state[8] = (state[8] + 1) >>> 0
    if (state[8] === 0) {
      state[9] = (state[9] + 1) >>> 0
    }
  }

  return result
}

export function decryptGt7Packet(raw: Buffer): Buffer | null {
  if (raw.length < 296) {
    return null
  }

  const iv1 = raw.readUInt32LE(0x40)
  const xorCandidates =
    raw.length >= 344
      ? [GT7_IV_XOR_TILDE, GT7_IV_XOR_B, GT7_IV_XOR_A]
      : raw.length >= 316
        ? [GT7_IV_XOR_B, GT7_IV_XOR_A, GT7_IV_XOR_TILDE]
        : [GT7_IV_XOR_A, GT7_IV_XOR_B, GT7_IV_XOR_TILDE]

  const nonce = Buffer.allocUnsafe(8)
  nonce.writeUInt32LE(iv1, 4)

  for (const xorConst of xorCandidates) {
    const iv2 = (iv1 ^ xorConst) >>> 0
    nonce.writeUInt32LE(iv2, 0)

    const decrypted = salsa20Xor(raw, GT7_KEY, nonce)
    if (decrypted.readUInt32LE(0x00) === GT7_MAGIC) {
      return decrypted
    }
  }

  return null
}
