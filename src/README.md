# `src`

Vue 3 + TypeScript frontend application for the Gran Turismo 7 motorsport telemetry dashboard.

## Files

- `App.vue` — Root application shell with the top header bar (telemetry clock, connection pill, PlayStation IP editor, speed unit toggle, debug logging toggle, demo mode toggle) and 3-column cockpit layout.
- `main.ts` — Application entry point that initializes Vue, registers Pinia, loads global styles, and mounts `App.vue`.
- `shims-vue.d.ts` — TypeScript ambient module declaration for `.vue` single-file component imports.
- `style.css` — Global Tailwind CSS entry point and custom cockpit styling.

## Subdirectories

- `assets/` — Bundled image and SVG assets imported by the frontend.
- `components/` — Modular Vue 3 cockpit widgets and panels.
- `composables/` — Reusable Vue Composition API hooks for WebSocket telemetry and debug logging.
- `stores/` — Pinia state management stores.
- `types/` — Shared TypeScript interfaces for telemetry, bridge status, and WebSocket messages.
