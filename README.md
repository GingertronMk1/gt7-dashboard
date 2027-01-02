# Gran Turismo 7 Telemetry Dashboard

A real-time, servable **Gran Turismo 7** motorsport telemetry dashboard built with **Vue 3**, **TypeScript**, and **Tailwind CSS**, featuring an integrated Node.js UDP-to-WebSocket telemetry bridge configured via `.env`.

## Features

- **Integrated GT7 UDP Telemetry Bridge**: Runs directly inside the Vite dev and preview servers — sends `A` heartbeats to `$GT7_PS_IP:33739`, receives encrypted 60 Hz packets on UDP `:33740`, decrypts them using a pure-TypeScript **Salsa20** implementation (`0xDEADBEAF` nonce derivation), and streams parsed JSON to the browser over `/ws/telemetry`.
- **Motorsport Cockpit UI**:
  - 15-LED **Shift Light Strip** with green → amber → red progression and rev-limiter flash
  - Linear **Tachometer**, oversized **Gear Indicator**, **Suggested Gear** alert, and **KM/H / MPH** speedometer
  - 4-corner **Tire Surface Temperature & Wheel Slip** (`SPIN` / `LOCK`) monitor
  - **Pedal Inputs** (Throttle, Brake, Clutch) with a live rolling 60 Hz telemetry trace
  - **Engine & Fuel Vitals** (Fuel level/%, low-fuel warning, Turbo boost in bar, Oil pressure, Oil temp, Water temp)
  - **Session & Timing** (Race position, Lap counter, Best lap, Last lap, Delta, Car ID)
  - **Live Flag Indicators** (`TCS`, `ASM`, `REV`, `H-BRK`, `LIGHTS`/`HIGH`, `TRACK`/`PAUSED`)
- **Runtime IP Configuration**: Update the PlayStation IP directly in the top bar without restarting the server.
- **Debug Logging & Telemetry Recording**: Toggle **Debug Log** in the header (or set `GT7_DEBUG=1` in `.env`) to enable verbose client/server debug logs and append every 600th telemetry packet (1 per 10 seconds at 60 Hz) as JSONL to `logs/telemetry-debug-<timestamp>.jsonl`.
- **Built-in Demo Mode**: Toggle **Demo Mode** in the header to test the full 60 Hz dashboard without a PlayStation actively running a race.

---

## Prerequisites

- **Node.js LTS** (`v26.15.1` recorded in `.nvmrc`)
- **[nvm](https://github.com/nvm-sh/nvm)** (optional, recommended for automatic Node version switching)
- A PS4 or PS5 running **Gran Turismo 7** on the same local network

---

## Installation

### 1. Configure `.env`

Copy `.env.example` to `.env` and set your PlayStation's local IP address:

```bash
cp .env.example .env
```

```env
GT7_PS_IP=<your-playstation-ip>
```

### 2. Install Dependencies (recommended)

```bash
./bin/setup.sh
```

This switches to the Node LTS version specified in `.nvmrc` (via `nvm` if available) and installs all npm dependencies.

### Manual Setup

```bash
nvm install
nvm use
npm install
```

---

## Running the Dashboard

### Development Mode (Hot Reload + Live Telemetry Bridge)

```bash
./bin/dev.sh
```

Or override the PlayStation IP for a single run:

```bash
./bin/dev.sh <PS_IP>
```

Or directly via npm:

```bash
npm run dev
```

Open **http://localhost:5173** in your browser (or use the LAN URL printed in the terminal from a phone/tablet on the same Wi-Fi).

### Production Mode (Build + Serve + Live Telemetry Bridge)

```bash
./bin/serve.sh
```

Or override the PlayStation IP for a single run:

```bash
./bin/serve.sh <PS_IP>
```

Or directly via npm:

```bash
npm run serve
```

Open **http://localhost:4173** (or the LAN URL printed in the terminal).

---

## Utility Scripts (`/bin`)

| Script                                          | Description                                                                                                                                              |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `./bin/setup.sh`                                | Switches to the `.nvmrc` Node LTS version and installs dependencies.                                                                                     |
| `./bin/dev.sh [PS_IP]`                          | Starts the Vite dev server + GT7 telemetry bridge on all network interfaces (`--host`). Reads `GT7_PS_IP` from `.env` unless overridden.                 |
| `./bin/serve.sh [PS_IP]`                        | Type-checks, builds the production bundle, and serves it with the live GT7 telemetry bridge (`--host`). Reads `GT7_PS_IP` from `.env` unless overridden. |
| `node bin/test-telemetry.mjs --self-test`       | Runs an offline verification of the Salsa20 decryption and GT7 packet parser against a synthetic packet.                                                 |
| `node bin/test-telemetry.mjs [PS_IP] [SECONDS]` | Sends live UDP heartbeats to the PlayStation and logs decoded telemetry packets in the terminal (reads `GT7_PS_IP` from `.env`, 10s default).            |

---

## Configuration & Networking

- **Target PlayStation IP**:
  - Configured via `GT7_PS_IP` in `.env` (see `.env.example`).
  - Override via the `GT7_PS_IP` environment variable, as the first argument to `./bin/dev.sh` / `./bin/serve.sh`, or live in the dashboard header (**PS5 IP** button).
- **UDP Ports**:
  - Outgoing heartbeat: UDP **`33739`** → PlayStation IP
  - Incoming telemetry: UDP **`33740`** ← PlayStation
  - Ensure your macOS/local firewall allows incoming UDP traffic on port `33740` and that no other GT7 telemetry app (e.g. SimHub) is already bound to port `33740` on the same machine.
- **PlayStation Setup**:
  - Gran Turismo 7 broadcasts telemetry automatically once it receives the UDP heartbeat while on track — no in-game telemetry setting needs to be toggled.

---

## Project Structure

```text
gt7-dashboard/
├── AGENTS.md                  # Project AI rules (directory README policy)
├── .github/
│   ├── dependabot.yml         # Weekly Dependabot updates (npm & GitHub Actions)
│   └── workflows/ci.yml       # GitHub Actions CI (format, lint, test, build & Dependabot auto-merge)
├── bin/
│   ├── dev.sh                 # Start dev server + telemetry bridge
│   ├── serve.sh               # Build & serve production app + telemetry bridge
│   ├── setup.sh               # Switch Node LTS (.nvmrc) & install deps
│   └── test-telemetry.mjs     # Offline self-test & live UDP packet sniffer
├── server/
│   ├── console.ts             # Standardized server-side console output utility
│   ├── debugLogger.ts         # Debug logger & 1-in-600 JSONL telemetry recorder
│   ├── gt7Bridge.ts           # UDP heartbeat/receiver + WebSocket broadcaster
│   ├── gt7Parser.ts           # Binary GT7 Packet A/B/~ parser
│   ├── salsa20.ts             # Pure-TypeScript Salsa20 stream cipher
│   └── vitePlugin.ts          # Vite dev & preview server integration
├── src/
│   ├── components/
│   │   ├── EngineVitals.vue       # Fuel, turbo boost, oil & water vitals
│   │   ├── MainCluster.vue        # RPM bar, gear, suggested gear, speed & flags
│   │   ├── PedalInputs.vue        # Throttle/brake/clutch bars & rolling SVG trace
│   │   ├── ShiftLights.vue        # 15-LED shift light bar
│   │   ├── TelemetryClock.vue     # In-game time-of-day clock
│   │   ├── TelemetryJsonPanel.vue # Dev-only raw telemetry JSON readout
│   │   ├── TimingPanel.vue        # Position, lap count, best/last lap & delta
│   │   └── TireMonitor.vue        # 4-corner tire temps, suspension & wheel slip
│   ├── composables/
│   │   ├── useDebugLogging.ts # Debug logging toggle, console logs & 1/600 sampling
│   │   └── useGt7Telemetry.ts # WebSocket client, auto-reconnect & Demo Mode
│   ├── stores/
│   │   └── telemetry.ts       # Pinia telemetry & bridge status store
│   ├── types/
│   │   └── telemetry.ts       # Shared TypeScript telemetry & status interfaces
│   ├── App.vue
│   ├── main.ts
│   └── style.css
├── tests/
│   ├── debugLogger.test.ts    # Unit tests for 1-in-600 telemetry debug logger
│   ├── serverConsole.test.ts  # Unit tests for standardized server console output
│   └── telemetry.test.ts      # Unit tests for Salsa20 decryption & packet parser
├── .nvmrc                     # Pinned Node LTS version
├── package.json
└── vite.config.ts
```
