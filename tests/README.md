# `tests`

Automated Node.js (`node:test`) unit test suites for server-side telemetry decryption, parsing, and debug logging.

## Files

- `debugLogger.test.ts` — Verifies `TelemetryDebugLogger` default 600-packet sampling interval, disabled no-op behavior, JSONL file output for live and external demo samples, and stop-on-disable behavior.
- `serverConsole.test.ts` — Verifies standardized server console log formatting (`formatServerLog`) across log levels and optional JSON details.
- `telemetry.test.ts` — Verifies Salsa20 decryption (`A`, `B`, and `~` packets) and binary GT7 packet parsing across Packet `A` and Packet `~` fields.
