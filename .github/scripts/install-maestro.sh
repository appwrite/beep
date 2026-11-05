#!/usr/bin/env bash
# The installer downloads from GitHub Releases, which can return a 504, and it exits 0 when that happens.
set -uo pipefail

for attempt in 1 2 3 4 5; do
  curl -fsSL https://get.maestro.mobile.dev | bash
  if "$HOME/.maestro/bin/maestro" --version; then
    echo "$HOME/.maestro/bin" >> "$GITHUB_PATH"
    exit 0
  fi
  echo "Maestro install attempt $attempt failed"
  sleep 30
done

exit 1
