#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
if [[ -s "$NVM_DIR/nvm.sh" ]]; then
  # shellcheck source=/dev/null
  . "$NVM_DIR/nvm.sh"
  nvm use --silent >/dev/null 2>&1 || true
fi

if [[ -f "$ROOT_DIR/.env" ]]; then
  set -a
  # shellcheck source=/dev/null
  . "$ROOT_DIR/.env"
  set +a
fi

if [[ -n "${1:-}" ]]; then
  export GT7_PS_IP="$1"
fi

echo "→ Starting GT7 Telemetry Dashboard (dev mode)"
echo "  PlayStation IP : ${GT7_PS_IP:-<not set in .env>} (heartbeat UDP :33739, listen UDP :33740)"
echo "  Node version   : $(node -v)"
echo ""

exec npm run dev -- --host
