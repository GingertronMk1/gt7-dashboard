# `src/components`

Vue 3 single-file components that render the Gran Turismo 7 motorsport dashboard panels.

## Files

- `EngineVitals.vue` — Displays fuel level/percentage, low-fuel alert, turbo boost pressure, oil pressure, oil temperature, and water temperature.
- `MainCluster.vue` — Central instrument cluster with linear tachometer, current gear, suggested gear alert, speedometer (MPH/KM/H), and live car flag badges.
- `PedalInputs.vue` — Displays live throttle, brake, and clutch bars alongside a rolling 60 Hz SVG telemetry trace.
- `ShiftLights.vue` — 15-LED progressive shift light strip (green → amber → red) with rev-limiter blink state.
- `TelemetryClock.vue` — Displays the formatted in-game time of day derived from `dayProgressionMs`.
- `TelemetryJsonPanel.vue` — Development-only collapsible/copyable raw JSON readout of the current telemetry payload.
- `TimingPanel.vue` — Displays race position, lap counter, best lap, last lap, lap delta, and car ID.
- `TireMonitor.vue` — 4-corner tire surface temperature, suspension height delta, and wheel slip (`SPIN`/`LOCK`) monitor.
