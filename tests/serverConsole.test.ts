import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { formatServerLog } from '../server/console.ts'

void describe('server console formatting', () => {
  void it('formats log lines with prefix, ISO timestamp, level, and scope', () => {
    const fixedDate = new Date('2027-01-02T12:00:00.000Z')
    const line = formatServerLog('info', 'udp', 'Listening on UDP :33740', undefined, fixedDate)
    assert.equal(line, '[GT7] [2027-01-02T12:00:00.000Z] [INFO] [udp] Listening on UDP :33740')
  })

  void it('appends serialized JSON details when non-empty details are provided', () => {
    const fixedDate = new Date('2027-01-02T12:00:00.000Z')
    const line = formatServerLog(
      'error',
      'debug-logger',
      'Write failed',
      { code: 'ENOSPC' },
      fixedDate,
    )
    assert.equal(
      line,
      '[GT7] [2027-01-02T12:00:00.000Z] [ERROR] [debug-logger] Write failed {"code":"ENOSPC"}',
    )
  })

  void it('omits details JSON when an empty object is passed', () => {
    const fixedDate = new Date('2027-01-02T12:00:00.000Z')
    const line = formatServerLog('debug', 'ws', 'Client connected', {}, fixedDate)
    assert.equal(line, '[GT7] [2027-01-02T12:00:00.000Z] [DEBUG] [ws] Client connected')
  })
})
