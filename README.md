<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/banner-dark.png">
  <img src="docs/banner-light.png" alt="Beep on an iPhone lock screen, an iPad, an open iPhone Duo and an Android phone, showing firing alerts and usage">
</picture>

# Appwrite Beep

Appwrite Cloud on your phone. See what's firing, how your projects are doing and what's new, and get a push when a monitor fires. Critical alerts ring through silent mode and Do Not Disturb.

[![CI](https://github.com/appwrite/beep/actions/workflows/ci.yml/badge.svg)](https://github.com/appwrite/beep/actions/workflows/ci.yml)
[![Expo SDK 58](https://img.shields.io/badge/Expo_SDK-58-19191C?logo=expo&logoColor=white)](https://docs.expo.dev/versions/v58.0.0/)
[![MIT license](https://img.shields.io/badge/license-MIT-FD366E)](LICENSE)

## Features

Beep is for reading and triage. Anything else opens the console.

- **Setup** on first launch: pick the organizations and projects to watch, what reaches you, notifications, critical alerts, and a test alert that proves they get through. Skip any of it; Home keeps a checklist, and Settings → Check setup sends another test.
- **Home**: firing alerts, Cloud status, alerts per day over two weeks, projects that need a look and the latest changelog entry.
- **Projects**: requests per project, then bandwidth, requests, storage, executions and compute over 24 hours, 7 days or 30 days.
- **Alerts**: firing, acknowledged and resolved alerts per organization, with filters, from usage and budget monitors and from HTTP, DNS, TCP and SMTP checks. Acknowledge an alert for your team, or open it in the console.
- **Pushes** when an alert fires and resolves, with Acknowledge, Snooze and Mute buttons that work without opening the app.
- **Snooze** an organization's pushes while you handle an incident, from Settings, a push or the app icon.
- **Long press** an alert or project for quick actions, or the app icon for shortcuts.
- **Critical alerts**: a separate permission on iOS and an alarm channel on Android.
- **Updates**: the Appwrite changelog and ongoing Cloud incidents. Tap a product update notification to read the entry, or turn these pushes off under Settings → Notifications → Product updates.
- **iPad and foldables** get a dashboard layout that follows the window width.

Sign in with your console account (GitHub, Google or email, with MFA). Settings are saved to the account, so they follow you across devices. Usage analytics go to Appwrite Analytics without IDs or names, and can be turned off in Settings.

## Run

Beep needs a development build; Expo Go won't work.

```sh
npm install
npm run ios       # or: npm run android
npm start         # Metro for the dev client
```

| Variable                   | What it does                                                                          |
| -------------------------- | ------------------------------------------------------------------------------------- |
| `EXPO_PUBLIC_DEMO=1`       | Sample account and data, no server needed. Development builds only                    |
| `EXPO_PUBLIC_CLOUD_ORIGIN` | Another Cloud environment, e.g. `https://cloud.staging.appwrite.io`                   |
| `EXPO_PUBLIC_ANALYTICS_*`  | `_ENDPOINT`, `_PROJECT_ID` and `_PROPERTY_ID` for usage analytics. Off unless all set |
| `GOOGLE_SERVICES_JSON`     | Path to `google-services.json` for Android builds. Without it, no pushes              |

Signing in to a real server needs `appwrite-ios`, `appwrite-android` and `appwrite-callback-console` in its `_APP_CONSOLE_SCHEMA`. With a real account, development builds mix sample alerts into the list, and tapping a push from a cold start opens Home.

Simulate pushes on iOS with the payloads in `pushes/`:

```sh
xcrun simctl push booted io.appwrite.beep pushes/firing.apns   # or resolved, critical, probe
```

## How it works

The console sends the pushes. Beep registers the device as a push target, reads alerts and usage, and keeps its settings in the account's prefs.

```mermaid
flowchart LR
  M["Monitor fires"] --> W["Notifications worker"]
  W -->|"APNs or FCM"| P["Phone"]
  P -->|"tap: beep://alerts/#lt;id#gt;"| A["Beep"]
  A -->|"account.createPushTarget"| T[("Push targets")]
  A -->|"account.updatePrefs: beep"| U[("Account prefs")]
  T --> W
  U --> W
```

<details>
<summary>APIs and payloads</summary>

| Piece         | How                                                                                                                                                                                                                                  |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Server        | `https://cloud.appwrite.io/v1`, project `console`, platform `io.appwrite.beep`                                                                                                                                                       |
| Device        | Raw APNs or FCM token, registered as a console push target and removed on sign-out                                                                                                                                                   |
| Pushes        | `tag: alert:<alertId>`, `data: { type, status, alertId, monitorId, organizationId, projectId, url, unsubscribeToken }`                                                                                                               |
| Settings      | `prefs.beep`: `mutedOrganizationIds`, `mutedProjectIds`, `resolved`, `snoozes`                                                                                                                                                       |
| Organizations | `GET /v1/organizations` (Cloud rejects `/v1/teams` on the console project)                                                                                                                                                           |
| Alerts        | `GET /v1/organizations/:organizationId/alerts[/:alertId]`, `PATCH` to acknowledge                                                                                                                                                    |
| Mute          | `POST /v1/console/alerts/unsubscribe` with the push's `unsubscribeToken`, `DELETE` to unmute                                                                                                                                         |
| Project usage | `GET /v1/usage/events` and `/usage/gauges` on the project's regional endpoint, with `X-Appwrite-Mode: admin`                                                                                                                         |
| Setup push    | Beep's own `beep` project runs its `setup` function asynchronously; it pushes this install's target right away and its status code says whether APNs or FCM took it                                                                  |
| Changelog     | `https://appwrite.io/changelog.json`                                                                                                                                                                                                 |
| Cloud status  | `https://appwrite.online/index.json`                                                                                                                                                                                                 |
| Push buttons  | Categories in `src/push/categories.ts`: alert pushes get theirs from the iOS service extension and Android's presentation delegate, and the notifications Beep posts after a button name theirs; handled in `src/push/background.ts` |
| Cache         | TanStack Query persisted to SQLite for 24 hours, cleared on sign-out                                                                                                                                                                 |

</details>

## The `beep` project

Beep's own Appwrite project (`beep`, Frankfurt) sends product update pushes and the setup test alert. `appwrite.config.json` holds its settings, functions, bucket, topic and analytics property, and `functions/` its code:

| Function    | What it does                                                                                                                                                     |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `changelog` | Every 10 minutes, holds each new changelog entry as a draft and pushes it to the `changelog` topic on a later run once its page is live, and prunes old messages |
| `session`   | Signs an install in to `beep` as its console user, from a console JWT                                                                                            |
| `setup`     | Sends the setup test alert to the install that runs it and reports whether APNs or FCM took it                                                                   |

Deploy a function with `appwrite push function --function-id changelog --activate`; its variables (`HEARTBEAT_URL`, `CONSOLE_ENDPOINT`) stay in the console. Pull after changing anything in the console, so the file keeps matching.

## Critical alerts

**iOS**: `plugins/critical-alerts.js` adds the critical alerts entitlement, which Apple grants per app. Until it's granted, the plugin stays disabled in `app.json` and critical pushes arrive as normal ones. Once granted, enable it on the App ID, set `enabled: true` and regenerate the profile with `eas credentials`.

**Android**: pushes name a channel. `alerts` is high importance with the default sound; `critical` is max importance on the alarm stream. Ringing in Do Not Disturb needs the channel's **Override Do Not Disturb** switch, which the app links to.

## Tests

```sh
npm run format:check && npm run lint && npm run typecheck
npm run test:unit
npm run test:integration    # the real SDK against a fake server
npm run test:e2e:android    # or test:e2e:ios
```

End-to-end tests drive a development build with [Maestro](https://maestro.dev), so start `EXPO_PUBLIC_DEMO=1 npm start` first.

[CI](.github/workflows/ci.yml) runs on pull requests and `main`, with end-to-end flows on both Android and iOS.

## Releases

Publish a GitHub release with a version tag (`gh release create 0.2.0 --generate-notes`). [`release.yml`](.github/workflows/release.yml) builds with `eas build --local` on our own runners (iOS on a Blacksmith macOS runner), so Expo bills no cloud builds; [EAS](https://expo.dev/accounts/appwrite-labs/projects/appwrite-beep) still holds the signing credentials and build numbers. It sends iOS to TestFlight and Android to Play's internal track, and attaches a preview APK to the release. The APK is a separate app, `io.appwrite.beep.preview`, because Play re-signs its builds and can't update a sideloaded APK; it installs beside the Play app.

| Workflow                                           | Use                                                                                                                                              |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| [`update.yml`](.github/workflows/update.yml)       | Ship JavaScript-only fixes over the air: `gh workflow run update.yml -f channel=production -f message='Fix the timeline'`                        |
| [`play.yml`](.github/workflows/play.yml)           | Move a version from internal testing to another Play track without rebuilding it, or `-f track=listing` for the store listing                    |
| [`app-store.yml`](.github/workflows/app-store.yml) | Put a version's TestFlight build on the App Store and send it for review: `gh workflow run app-store.yml -f version=0.13.1 -f notes='Bug fixes'` |
| [`rollout.yml`](.github/workflows/rollout.yml)     | Daily: widen a staged Play production rollout from 20% to 50% to 100%                                                                            |
| [`testers.yml`](.github/workflows/testers.yml)     | List, invite or remove TestFlight testers                                                                                                        |

Secrets: `EXPO_TOKEN`, `ASC_API_KEY`, `PLAY_STORE_JSON_KEY`, and `GOOGLE_SERVICES_JSON` (the Firebase `google-services.json` contents, for both Android packages). Analytics come from the `ANALYTICS_*` repository variables. Set `PLAY_RELEASE_STATUS=draft` to roll Play releases out by hand. Set `STORE_RELEASE=true` to send every release to the stores too: Play production as a 20% staged rollout and the App Store as a phased release that goes out once approved. `RELEASE_NOTES` is the "What's New" text on both stores. Store listings live in `fastlane/metadata`. App Review information (the demo account and reviewer notes) stays in App Store Connect, because the demo password can't go in the repo, and a new version carries it over.

iOS entitlements are committed in `ios-entitlements/`, and CI fails when the app's config no longer produces them: run `.github/scripts/entitlements.sh` and commit the result. EAS turns capabilities on for each bundle ID when it builds, but it can't assign an App Group, iCloud container or Merchant ID. Register a new one under [Identifiers](https://developer.apple.com/account/resources/identifiers/list) and tick it on every bundle ID whose entitlements list it (`io.appwrite.beep`, `io.appwrite.beep.notification-service`, …) before tagging a release, or the iOS build fails to sign.

Store listings live in `fastlane/metadata`: `android` is sent with `play.yml -f track=listing`, and the App Store listing text and support URL in `ios` go out with each App Store submission. The banner is rendered from [`docs/banner.html`](docs/banner.html), and the App Store and Google Play images from [`docs/store.html`](docs/store.html): Google Play's are in `fastlane/metadata/android`, and the App Store's in `fastlane/screenshots`, which no lane uploads yet.

## Font licenses

[Inter 4.1](https://github.com/rsms/inter/releases/tag/v4.1) and Source Code Pro are distributed under the SIL Open Font License 1.1. The [font notices](assets/fonts/licenses.json) are also available offline in Settings → About → Font licenses.
