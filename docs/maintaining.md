# Maintaining Beep

## Releases

```sh
gh release create 0.2.0 --generate-notes
```

[`release.yml`](../.github/workflows/release.yml) then:

- builds with `eas build --local` on our own runners (iOS on Blacksmith macOS), so Expo bills no cloud builds
- sends iOS to TestFlight and Android to Play's internal track
- attaches a preview APK, `io.appwrite.beep.preview`, which installs beside the Play app (Play re-signs its builds, so it can't update a sideloaded APK)

The Play app offers a new version from its track inside the app (`modules/play-update`). It's optional: declining keeps the app working, and it asks again after three days.

[EAS](https://expo.dev/accounts/appwrite-labs/projects/appwrite-beep) still holds the signing credentials and build numbers.

| Workflow                                              | Use                                                                                                                           |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| [`update.yml`](../.github/workflows/update.yml)       | Over-the-air JavaScript fix: `gh workflow run update.yml -f channel=production -f message='Fix the timeline'`                 |
| [`play.yml`](../.github/workflows/play.yml)           | Move a version to another Play track without rebuilding, or `gh workflow run play.yml -f track=listing` for the store listing |
| [`app-store.yml`](../.github/workflows/app-store.yml) | Send a TestFlight build for App Store review: `gh workflow run app-store.yml -f version=0.13.1 -f notes='Bug fixes'`          |
| [`rollout.yml`](../.github/workflows/rollout.yml)     | Daily: widen a staged Play rollout from 20% to 50% to 100%                                                                    |
| [`testers.yml`](../.github/workflows/testers.yml)     | Count, invite or remove TestFlight testers (roster in App Store Connect)                                                      |

| Secret or variable          | What it does                                                                          |
| --------------------------- | ------------------------------------------------------------------------------------- |
| `EXPO_TOKEN`                | EAS access                                                                            |
| `ASC_API_KEY`               | App Store Connect                                                                     |
| `PLAY_STORE_JSON_KEY`       | Google Play                                                                           |
| `GOOGLE_SERVICES_JSON`      | Firebase `google-services.json` contents, for both Android packages                   |
| `ANALYTICS_*`               | Usage analytics                                                                       |
| `PLAY_RELEASE_STATUS=draft` | Roll Play releases out by hand                                                        |
| `STORE_RELEASE=true`        | Also send every release to the stores: Play as a 20% staged rollout, App Store phased |
| `RELEASE_NOTES`             | "What's New" text on both stores                                                      |

## iOS entitlements

- Committed in `ios-entitlements/`; CI fails when the config no longer produces them. Run `.github/scripts/entitlements.sh` and commit the result.
- EAS can't assign an App Group, iCloud container or Merchant ID. Register a new one under [Identifiers](https://developer.apple.com/account/resources/identifiers/list) and tick it on every bundle ID that lists it before tagging a release, or the iOS build fails to sign.

## Store listings

| What                       | Where                                                              |
| -------------------------- | ------------------------------------------------------------------ |
| Play listing               | `fastlane/metadata/android`, sent with `play.yml -f track=listing` |
| App Store text and support | `fastlane/metadata/ios`, sent with each App Store submission       |
| App Store screenshots      | `fastlane/screenshots` (no lane uploads them yet)                  |
| Store images               | Rendered from [`store.html`](store.html)                           |
| README banner              | Rendered from [`banner.html`](banner.html)                         |
| App Review info            | App Store Connect only (the demo password can't go in the repo)    |

## The `beep` project

Beep's own Appwrite project (Frankfurt) sends product update pushes and the setup test alert. Settings are in `appwrite.config.json`, code in `functions/`.

| Function    | What it does                                                                                    |
| ----------- | ----------------------------------------------------------------------------------------------- |
| `changelog` | Every 10 minutes: pushes new changelog entries to the `changelog` topic once their page is live |
| `session`   | Signs an install in to `beep` as its console user, from a console JWT                           |
| `setup`     | Sends the setup test alert and reports whether APNs or FCM took it                              |

- Deploy: `appwrite push function --function-id changelog --activate`
- Variables (`HEARTBEAT_URL`, `CONSOLE_ENDPOINT`) stay in the console
- Pull after changing anything in the console

## APIs and payloads

| Piece         | How                                                                                                                    |
| ------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Server        | `https://cloud.appwrite.io/v1`, project `console`, platform `io.appwrite.beep`                                         |
| Device        | Raw APNs or FCM token, registered as a console push target, removed on sign-out                                        |
| Pushes        | `tag: alert:<alertId>`, `data: { type, status, alertId, monitorId, organizationId, projectId, url, unsubscribeToken }` |
| Settings      | `prefs.beep`: `mutedOrganizationIds`, `mutedProjectIds`, `resolved`, `snoozes`                                         |
| Organizations | `GET /v1/organizations` (Cloud rejects `/v1/teams` on the console project)                                             |
| Alerts        | `GET /v1/organizations/:organizationId/alerts[/:alertId]`, `PATCH` to acknowledge                                      |
| Mute          | `POST /v1/console/alerts/unsubscribe` with the push's `unsubscribeToken`, `DELETE` to unmute                           |
| Project usage | `GET /v1/usage/events` and `/usage/gauges` on the regional endpoint, with `X-Appwrite-Mode: admin`                     |
| Setup push    | `beep` project's `setup` function, run asynchronously                                                                  |
| Changelog     | `https://appwrite.io/changelog.json`                                                                                   |
| Cloud status  | `https://appwrite.online/index.json`                                                                                   |
| Push buttons  | Defined in `src/push/categories.ts`, handled in `src/push/background.ts`                                               |
| Cache         | TanStack Query persisted to SQLite for 24 hours, cleared on sign-out                                                   |
