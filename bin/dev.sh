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

PS_IP="${1:-${GT7_PS_IP:-192.168.1.172}}"
export GT7_PS_IP="$PS_IP"

echo "→ Starting GT7 Telemetry Dashboard (dev mode)"
echo "  PlayStation IP : $GT7_PS_IP (heartbeat UDP :33739, listen UDP :33740)"
echo "  Node version   : $(node -v)"
echo ""

exec npm run dev -- --host
