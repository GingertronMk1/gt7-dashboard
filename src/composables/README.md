# `src/composables`

Vue 3 Composition API composables for telemetry transport, demo simulation, and debug logging.

## Files

- `useDebugLogging.ts` — Enables/disables debug logging across client and server, emits structured `[GT7 Debug]` console logs, and samples every 600th telemetry input (1 per 10 seconds at 60 Hz), forwarding demo samples to the bridge for file recording.
- `useGt7Telemetry.ts` — Manages the `/ws/telemetry` WebSocket connection with automatic reconnect, PlayStation IP updates, 60 Hz Demo Mode frame generation, and debug transport registration.
