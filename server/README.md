# `server`

Node.js server-side UDP-to-WebSocket telemetry bridge and Vite plugin integration.

## Files

- `console.ts` — Standardized server-side console output utility (`serverConsole`, `writeServerLog`, `formatServerLog`) formatting all `debug`, `info`, `warn`, and `error` logs consistently with `[GT7]`, ISO timestamp, level, scope, and optional JSON details.
- `debugLogger.ts` — `TelemetryDebugLogger` class that manages server-side debug logging and appends every 600th telemetry packet (1 per 10 seconds at 60 Hz) as a JSONL record to `logs/telemetry-debug-<timestamp>.jsonl`.
- `gt7Bridge.ts` — `Gt7TelemetryBridge` class that sends UDP heartbeats to the PlayStation, receives and decrypts 60 Hz GT7 UDP packets, broadcasts telemetry and bridge status over `/ws/telemetry`, and hooks into `TelemetryDebugLogger`.
- `gt7Parser.ts` — Parses decrypted GT7 binary packets (Packet `A` 296 bytes, Packet `B` 316 bytes, and Packet `~` 344 bytes) into typed `Gt7Telemetry` objects.
- `salsa20.ts` — Pure-TypeScript Salsa20 stream cipher and GT7 `0xDEADBEAF`-family nonce derivation used to decrypt incoming UDP telemetry packets.
- `vitePlugin.ts` — Vite plugin (`gt7TelemetryPlugin`) that attaches `Gt7TelemetryBridge` to both the Vite dev server and preview server HTTP upgrade handlers.
