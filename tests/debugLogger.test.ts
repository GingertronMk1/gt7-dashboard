import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { describe, it } from 'node:test'
import { DEFAULT_DEBUG_SAMPLE_INTERVAL, TelemetryDebugLogger } from '../server/debugLogger.ts'
import { parseGt7Packet } from '../server/gt7Parser.ts'
import { GT7_MAGIC } from '../server/salsa20.ts'
import type { Gt7Telemetry, TelemetryDebugRecord } from '../src/types/telemetry.ts'

function createSampleTelemetry(packetId: number): Gt7Telemetry {
  const buf = Buffer.alloc(296)
  buf.writeUInt32LE(GT7_MAGIC, 0x00)
  buf.writeFloatLE(6500, 0x3c) // RPM
  buf.writeFloatLE(40, 0x4c) // 40 m/s
  buf.writeInt32LE(packetId, 0x70)
  buf.writeInt32LE(1234, 0x124)
  return parseGt7Packet(buf)
}

void describe('TelemetryDebugLogger', () => {
  void it('defaults to recording every 600th packet and writes nothing when disabled', async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'gt7-debug-log-'))
    try {
      const logger = new TelemetryDebugLogger({ logDir: tmpDir })
      assert.equal(DEFAULT_DEBUG_SAMPLE_INTERVAL, 600)
      assert.equal(logger.isEnabled(), false)
      assert.equal(logger.getStatus().sampleInterval, 600)

      for (let i = 1; i <= 600; i++) {
        assert.equal(logger.handlePacket(createSampleTelemetry(i), 'live'), false)
      }

      await logger.flush()
      const status = logger.getStatus()
      assert.equal(status.receivedCount, 0)
      assert.equal(status.recordedCount, 0)
      assert.equal(status.logFilePath, null)
    } finally {
      await rm(tmpDir, { recursive: true, force: true })
    }
  })

  void it('records every 600th telemetry packet to a JSONL file when enabled', async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'gt7-debug-log-'))
    try {
      const logger = new TelemetryDebugLogger({ logDir: tmpDir })
      const enabledStatus = logger.setEnabled(true)
      assert.equal(enabledStatus.enabled, true)
      assert.ok(enabledStatus.logFilePath !== null)

      let recordedHits = 0
      for (let i = 1; i <= 1250; i++) {
        if (logger.handlePacket(createSampleTelemetry(i), 'live')) {
          recordedHits++
        }
      }

      assert.equal(recordedHits, 2)
      await logger.flush()

      const status = logger.getStatus()
      assert.equal(status.receivedCount, 1250)
      assert.equal(status.recordedCount, 2)
      assert.ok(status.lastRecordedAt !== null)

      const content = await readFile(enabledStatus.logFilePath, 'utf8')
      const lines = content.trim().split('\n')
      assert.equal(lines.length, 2)

      const first = JSON.parse(lines[0] ?? '') as TelemetryDebugRecord
      const second = JSON.parse(lines[1] ?? '') as TelemetryDebugRecord

      assert.equal(first.sampleNumber, 1)
      assert.equal(first.packetNumber, 600)
      assert.equal(first.source, 'live')
      assert.equal(first.telemetry.packetId, 600)

      assert.equal(second.sampleNumber, 2)
      assert.equal(second.packetNumber, 1200)
      assert.equal(second.source, 'live')
      assert.equal(second.telemetry.packetId, 1200)
    } finally {
      await rm(tmpDir, { recursive: true, force: true })
    }
  })

  void it('records external demo samples and stops recording after disabling', async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'gt7-debug-log-'))
    try {
      const logger = new TelemetryDebugLogger({ logDir: tmpDir, enabled: true })
      const logFilePath = logger.getStatus().logFilePath
      assert.ok(logFilePath !== null)

      assert.equal(logger.recordExternalSample(createSampleTelemetry(600), 'demo'), true)
      logger.setEnabled(false)
      assert.equal(logger.recordExternalSample(createSampleTelemetry(1200), 'demo'), false)

      await logger.flush()

      const content = await readFile(logFilePath, 'utf8')
      const lines = content.trim().split('\n')
      assert.equal(lines.length, 1)

      const record = JSON.parse(lines[0] ?? '') as TelemetryDebugRecord
      assert.equal(record.sampleNumber, 1)
      assert.equal(record.packetNumber, 600)
      assert.equal(record.source, 'demo')
      assert.equal(record.telemetry.packetId, 600)
    } finally {
      await rm(tmpDir, { recursive: true, force: true })
    }
  })
})
