#!/usr/bin/env bash
# Runs the Maestro flows against a development build in demo mode. The build is already on the device.
# Usage: e2e.sh <android|ios> [maestro options]
set -euo pipefail

platform=$1
shift

mkdir -p artifacts
EXPO_PUBLIC_DEMO=1 npx expo start --dev-client --port 8081 --clear > artifacts/metro.log 2>&1 &
metro=$!

# Printed here because artifact uploads can fail when the organization's storage quota is full.
report() {
  status=$?
  kill "$metro" || true
  if [ "$status" -ne 0 ]; then
    echo '::group::Metro log'
    tail -n 80 artifacts/metro.log || true
    echo '::endgroup::'
    if [ "$platform" = android ]; then
      echo '::group::Device log'
      adb logcat -d -t 400 | grep -E 'ReactNativeJS|FATAL|AndroidRuntime' | tail -n 80 || true
      echo '::endgroup::'
    fi
    # What was on screen when each step failed, with where it was, as Maestro recorded it.
    find artifacts/maestro -path '*screen-hierarchy*' -name '*.json' | while read -r screen; do
      echo "::group::Screen at $(basename "$screen" .json)"
      jq -r '.. | .attributes? | select(. != null) | select((.text // "") != "" or (.accessibilityText // "") != "") | "\(.bounds) \(.text // "") \(.accessibilityText // "")"' "$screen" | head -n 80 || true
      echo '::endgroup::'
    done
  fi
  exit "$status"
}
trap report EXIT

for _ in $(seq 1 90); do
  curl -sf http://localhost:8081/status | grep -q running && break
  sleep 2
done

# Build the bundle before the app asks for it, so the first launch isn't racing a cold Metro.
# The URL comes from the manifest because Metro only reuses a bundle for the exact options the app requests.
bundle=$(curl -sf -H "expo-platform: $platform" -H 'accept: application/expo+json,application/json' http://localhost:8081/ | jq -r .launchAsset.url)
curl -sf --max-time 420 -o /dev/null "$bundle"

failed=0
for round in $(seq 1 20); do
  maestro test --debug-output "artifacts/maestro/$round" "$@" e2e/projects.yaml > "artifacts/round-$round.log" 2>&1 || { failed=$((failed + 1)); echo "round $round failed"; }
done
echo "Projects flow: $failed of 20 rounds failed"
[ "$failed" -eq 0 ]
