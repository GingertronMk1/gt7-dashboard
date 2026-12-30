#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

load_nvm() {
  export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
  if [[ -s "$NVM_DIR/nvm.sh" ]]; then
    # shellcheck source=/dev/null
    . "$NVM_DIR/nvm.sh"
    return 0
  fi
  return 1
}

if load_nvm; then
  echo "→ Switching to Node version from .nvmrc..."
  nvm install
  nvm use
else
  echo "⚠ nvm not found; using system Node ($(node -v))"
fi

echo "→ Installing npm dependencies..."
npm install

echo "✓ Setup complete! Run ./bin/dev.sh or ./bin/serve.sh to start the dashboard."
