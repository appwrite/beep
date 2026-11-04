#!/usr/bin/env bash
# Runs the Maestro flows against a development build in demo mode. The build is already on the device.
# Usage: e2e.sh [maestro options]
set -euo pipefail

mkdir -p artifacts
EXPO_PUBLIC_DEMO=1 npx expo start --dev-client --port 8081 --clear > artifacts/metro.log 2>&1 &
metro=$!
trap 'kill "$metro" || true' EXIT

for _ in $(seq 1 90); do
  curl -sf http://localhost:8081/status | grep -q running && break
  sleep 2
done

maestro test --format junit --output artifacts/maestro.xml --debug-output artifacts/maestro "$@" e2e
