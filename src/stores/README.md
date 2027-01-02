# `src/stores`

Pinia stores for reactive dashboard state.

## Files

- `telemetry.ts` — `useTelemetryStore` Pinia store holding the latest `Gt7Telemetry` frame, `BridgeStatus` (including `debugLogging` status), WebSocket connection state, demo mode flag, debug logging toggle state, speed unit (`mph` / `kmh`), and rolling pedal trace history.
