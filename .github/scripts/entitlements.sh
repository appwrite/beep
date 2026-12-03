#!/usr/bin/env bash
# Copies every iOS target's entitlements, as prebuild generates them, into ios-entitlements/. CI runs this and fails
# when the folder changes, so a new entitlement shows up in review. Run it after changing one and commit the result.
set -euo pipefail
shopt -s nullglob

npx expo prebuild --platform ios --no-install > /dev/null
rm -rf ios-entitlements
mkdir ios-entitlements
for file in ios/*/*.entitlements; do
  cp "$file" "ios-entitlements/$(basename "$file")"
done
# @bacons/apple-targets writes each extension's entitlements under ios/.targets/<target>/.
for file in ios/.targets/*/generated.entitlements; do
  cp "$file" "ios-entitlements/$(basename "$(dirname "$file")").entitlements"
done
