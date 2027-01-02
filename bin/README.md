# `bin`

Utility shell and Node.js scripts for setting up, running, and testing the GT7 telemetry dashboard.

## Files

- `dev.sh` — Starts the Vite development server and live GT7 telemetry bridge on all network interfaces (`--host`), optionally accepting a PlayStation IP override.
- `serve.sh` — Type-checks, builds the production bundle, and serves it via `vite preview` with the integrated GT7 telemetry bridge.
- `setup.sh` — Switches to the Node.js version pinned in `.nvmrc` (via `nvm` if available) and installs npm dependencies.
- `test-telemetry.mjs` — Runs an offline self-test of Salsa20 decryption and packet parsing (`--self-test`) or sniffs live UDP telemetry packets from a PlayStation on the local network.
