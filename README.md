<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/banner-dark.png">
  <img src="docs/banner-light.png" alt="Beep on an iPhone lock screen, an iPad, an open iPhone Duo and an Android phone, showing firing alerts and usage">
</picture>

# Appwrite Beep

**The Appwrite Cloud companion for every device you carry.** See whether anything is wrong, how each project is doing and what's new in Appwrite, and get pushed when a monitor fires. Critical monitors ring through silent mode and Do Not Disturb.

[![CI](https://github.com/appwrite/beep/actions/workflows/ci.yml/badge.svg)](https://github.com/appwrite/beep/actions/workflows/ci.yml)
[![Expo SDK 58](https://img.shields.io/badge/Expo_SDK-58-19191C?logo=expo&logoColor=white)](https://docs.expo.dev/versions/v58.0.0/)
[![MIT license](https://img.shields.io/badge/license-MIT-FD366E)](LICENSE)

[What it does](#what-it-does) · [Run](#run) · [How it works](#how-it-works) · [Critical alerts](#critical-alerts) · [Tests and CI](#tests-and-ci) · [Releases](#releases)

## What it does

Beep is for reading and triage. Everything else stays in the console.

- **Home**: what's firing, Appwrite Cloud's status, how many alerts fired each day over the last two weeks, the projects that need a look, and the latest update. It opens on the last data it had while it fetches.
- **Projects**: every project with its requests over 24 hours and the change on the day before, with firing projects pinned at the top. A project opens to bandwidth, requests, storage, executions and compute over 24 hours, 7 days or 30 days. Hold a chart to read any point, or view it as a table. Below that are its resources and alerts.
- **Alerts**: pick an organization to see what's firing, what someone has acknowledged, then resolved alerts by day. Filter by firing, critical, budget or project.
- **Alert detail**: the reading against its threshold and peak, hourly usage around the alert for project alerts, where it fired, when it started and resolved, and **Open in console**. **Acknowledge** tells everyone in the organization that you have a firing alert; it keeps firing, but leaves the badge and the counts. An alert opened from a push also offers **Mute this monitor**.
- **Pushes** when an alert fires and resolves. Tapping one opens its alert, and the resolved push replaces the firing one.
- **Quick actions**, without opening anything:
  - **Push buttons:** long-press (iOS) or expand (Android) a firing push for **Acknowledge**, **Snooze 1 hour** and **Mute this monitor**; a resolved one offers Mute. They run in the background, even when the app isn't running, and the push is replaced by a quiet one saying what happened, or why it couldn't. Mute asks to unlock first, and tapping its report opens the alert with **Unmute**.
  - **Long press on an alert or project:** the system context menu over a preview on iOS, a sheet on Android. Alerts offer Acknowledge or its undo, Snooze for 30 minutes to 24 hours (or Resume), Mute project, View project, Open in console and Share link; projects offer Mute project, Open in console and Share link.
  - **App icon shortcuts:** Firing alerts (with the count on iOS), Snooze for 1 hour or Resume notifications, Projects and What's new.
- **Critical alerts**: a separate permission on iOS and an alarm channel on Android, with a test ring on both. Where critical alerts aren't allowed, they arrive as normal pushes.
- **Updates**: the Appwrite changelog in native articles, with new entries marked, and any ongoing Cloud incidents.
- **Adaptive layouts**: on an iPad or an open foldable, Home becomes a dashboard with firing alerts and the alerts chart, project trends and updates side by side. Layouts follow the window width, so they change as a window resizes or a foldable opens.
- **Sign in** with your console account: GitHub or Google, email and password, and MFA by authenticator app, email, phone or recovery code. The sign-up link opens the console.
- **Settings**, saved on your console account so they apply on every device: mute organizations and projects, and turn resolved pushes off.
- **Usage analytics**, sent to Appwrite Analytics so we can see how Beep is used: which screens open (as routes like `/projects/:id`, never an ID or a name), time in the app, sign-ins by method, opened pushes, acknowledged alerts and muted monitors. It needs no account and stores nothing on the device, and **Share usage analytics** in Settings turns it off.

## How it works

The console sends the pushes. The app registers the device, reads alerts and usage, and keeps the settings.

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
<summary>Every piece and the route behind it</summary>

| Piece         | How                                                                                                                                                                                                 |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Server        | `https://cloud.appwrite.io/v1`, project `console`, platform `io.appwrite.beep` (Appwrite Cloud only)                                                                                                |
| Device        | The raw APNs or FCM token from `getDevicePushTokenAsync()`, registered as a console push target and removed on sign-out                                                                             |
| Pushes        | `title`, `body`, `tag: alert:<alertId>` and `data: { type, status, alertId, monitorId, organizationId, projectId, url, unsubscribeToken }`                                                          |
| Settings      | `prefs.beep`: `mutedOrganizationIds`, `mutedProjectIds`, `resolved`, written beside the console's own prefs                                                                                         |
| Organizations | `GET /v1/organizations`, because Cloud rejects `/v1/teams` on the console project                                                                                                                   |
| Alerts        | `GET /v1/organizations/:organizationId/alerts[/:alertId]`, and `PATCH` with `acknowledged`, raw calls since the client SDK has none. Home's chart reads the last 14 days with a `$createdAt` filter |
| Project usage | `GET /v1/usage/events` and `/usage/gauges` on `https://<region>.cloud.appwrite.io/v1`, with the project's ID and `X-Appwrite-Mode: admin`                                                           |
| Changelog     | `https://appwrite.io/changelog.json`: the latest 50 entries as Markdown, served by the website                                                                                                      |
| Cloud status  | `https://appwrite.online/index.json`, read defensively because it has no documented contract                                                                                                        |
| Cache         | TanStack Query, saved to SQLite for 24 hours and cleared on sign-out                                                                                                                                |
| Analytics     | `analytics.createEvent` on the project and property the build names, with no session and a user agent naming the system                                                                             |
| Mute          | `POST /v1/console/alerts/unsubscribe` with the push's `unsubscribeToken`, and `DELETE` on the same route to unmute                                                                                  |
| Push buttons  | Categories `alert_firing` and `alert_resolved`: iOS's service extension sets them from the push's status, Android's presentation delegate adds them; presses run in `src/push/background.ts`        |

</details>

## Run

Beep uses Expo SDK 58 with Expo Router and needs a development build, so Expo Go won't work.

```sh
npm install
npm run ios       # build the dev client and install it on a simulator
npm run android   # the same on an Android emulator or device
npm start         # Metro for the dev client
```

| Variable                   | When           | What it does                                                                                                 |
| -------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------ |
| `EXPO_PUBLIC_DEMO=1`       | Metro          | Signs in a sample account with sample data, in development builds only                                       |
| `EXPO_PUBLIC_CLOUD_ORIGIN` | Metro or build | Points the app at another Cloud environment. Defaults to production                                          |
| `EXPO_PUBLIC_ANALYTICS_*`  | Metro or build | Where usage analytics go: `_ENDPOINT`, `_PROJECT_ID` and `_PROPERTY_ID`. Without all three, none are sent    |
| `GOOGLE_SERVICES_JSON`     | Android build  | Path to the Firebase project's `google-services.json`. Without it the app runs but can't register for pushes |

### Demo mode

Production rejects the app until `_APP_CONSOLE_SCHEMA` includes `appwrite-ios`, `appwrite-android` and `appwrite-callback-console`. Demo mode needs no server, and it's where the banner's sample data comes from:

```sh
EXPO_PUBLIC_DEMO=1 npm start
```

### Staging

```sh
EXPO_PUBLIC_CLOUD_ORIGIN=https://cloud.staging.appwrite.io npm start
```

Two things can catch you out when testing with a real account:

- Development builds add sample project alerts to the real list, so check an alert's name before trusting it.
- In a development build, tapping a push from a cold start opens Home. Use a release build to test that path.

### Simulated pushes on iOS

`pushes/` holds firing, resolved and critical payloads in the shape the console sends:

```sh
xcrun simctl push booted io.appwrite.beep pushes/firing.apns
xcrun simctl push booted io.appwrite.beep pushes/resolved.apns
xcrun simctl push booted io.appwrite.beep pushes/critical.apns
```

## Critical alerts

### iOS

`plugins/critical-alerts.js` adds Apple's `com.apple.developer.usernotifications.critical-alerts` entitlement, and `assets/sounds/siren.caf` is the sound the server names.

Apple grants the entitlement per app on request, and a device or TestFlight build whose provisioning profile lacks it fails to sign. Until the grant lands, the plugin's `enabled` stays `false` in `app.json`. The app says critical alerts aren't available yet, and critical pushes arrive as normal ones. Once Apple grants it, enable the capability on the App ID, set `enabled` to `true`, and regenerate the provisioning profile with `eas credentials`.

### Android

Android takes a push's sound from its channel, so the server names one per push. The app creates both:

| Channel    | Used for                                         | Behaviour                                    |
| ---------- | ------------------------------------------------ | -------------------------------------------- |
| `alerts`   | Everything else, and pushes that name no channel | High importance, default sound               |
| `critical` | Firing alerts from critical monitors             | Max importance, alarm stream, `critical.wav` |

Critical alerts ring at alarm volume on silent with no extra setup. Ringing in Do Not Disturb needs the channel's **Override Do Not Disturb** switch, which only the person can turn on, so the critical alerts screen links straight to it.

## Tests and CI

| What                | Command                                                                       | Covers                                                                                     |
| ------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Format, lint, types | `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm run doctor` | Prettier, ESLint, TypeScript, Expo's dependency checks                                     |
| Unit                | `npm run test:unit`                                                           | Push payloads, prefs, timeline and formatting                                              |
| Integration         | `npm run test:integration`                                                    | The real SDK against a fake server: routes, push registration, sign-in and alert screens   |
| End to end          | `npm run test:e2e:android`, `npm run test:e2e:ios`                            | [Maestro](https://maestro.dev) flows on a device, against a development build in demo mode |

For end-to-end tests, install Maestro, start a simulator or emulator with the development build, and run `EXPO_PUBLIC_DEMO=1 npm start`.

[`ci.yml`](.github/workflows/ci.yml) runs on every pull request and on `main`, except for docs-only changes. Android end-to-end tests run on every one of those, and reuse the last build unless native inputs have changed. iOS runs by hand, or on pull requests with the `e2e-ios` label, because macOS runners cost more and can be short of capacity. The sign-out flow is Android only, because Maestro can't reliably press iOS's glass alert buttons.

## Releases

A release is a version tag such as `0.2.0`. Publish it as a GitHub release (`gh release create 0.2.0 --generate-notes`), or push the tag and [`release.yml`](.github/workflows/release.yml) creates the release. The workflow runs the checks and tests, sets the app version from the tag, and builds on [EAS](https://docs.expo.dev/eas/) against production. iOS goes to TestFlight, Android goes to Google Play's internal testing track, and the Android `preview` APK, which installs directly on test phones, is attached to the release. The APK is a separate app, `io.appwrite.beep.preview` ("Beep Preview"), because Google Play re-signs its builds and can't update an APK sideloaded under the Play package; it installs beside the Play app and updates only by installing a newer APK. Internal testers get the Play release as soon as it uploads; set the `PLAY_RELEASE_STATUS` repository variable to `draft` to roll releases out by hand in the Play Console instead.

Release builds send usage analytics to the project the `ANALYTICS_ENDPOINT`, `ANALYTICS_PROJECT_ID` and `ANALYTICS_PROPERTY_ID` repository variables name. The workflows write them into the build as the `EXPO_PUBLIC_ANALYTICS_*` variables, and a build made without them sends none.

The project is [`@appwrite-labs/appwrite-beep`](https://expo.dev/accounts/appwrite-labs/projects/appwrite-beep) on EAS. The `EXPO_TOKEN` repository secret belongs to its `github-actions` robot, `ASC_API_KEY` is the App Store Connect key that submits to TestFlight, and `GOOGLE_SERVICES_JSON` is an EAS file variable.

[`play.yml`](.github/workflows/play.yml) publishes a released version to another Google Play track, or again to the same one. Run it by hand with the version and a track: `gh workflow run play.yml -f version=0.2.4 -f track=internal`. It builds that tag's app bundle on EAS and uploads it with [fastlane](https://docs.fastlane.tools), using the Google Play service account key in the `PLAY_STORE_JSON_KEY` secret. The store listing lives in `fastlane/metadata/android`, and `-f track=listing` uploads it without a build. Its screenshots and feature graphic are rendered from [`docs/play.html`](docs/play.html).

[`update.yml`](.github/workflows/update.yml) publishes a commit's JavaScript and assets to installed builds with [EAS Update](https://docs.expo.dev/eas-update/introduction/), without a new build: `gh workflow run update.yml -f channel=production -f message='Fix the alert timeline'`. Store and TestFlight builds listen to the `production` channel and the APK to `preview`. An update only reaches builds with the same native code, which Expo checks by fingerprint, so a change to native code or its configuration still needs a release.

[`testers.yml`](.github/workflows/testers.yml) manages who gets the TestFlight builds. Run it by hand to list the testers of every group, or pass emails to invite or remove first: `gh workflow run testers.yml -f invite='ada@appwrite.io grace@appwrite.io'`.

## Layout

<details>
<summary>Where things live</summary>

| Path                | What                                                                    |
| ------------------- | ----------------------------------------------------------------------- |
| `src/app`           | Expo Router screens                                                     |
| `src/analytics`     | Beep's own usage analytics: screens, time in the app and a few actions  |
| `src/appwrite`      | The console client, and raw calls for routes the SDK has no method for  |
| `src/auth`          | Session: email/password, GitHub/Google OAuth, MFA, sign-out             |
| `src/push`          | Push permission, target registration, tap routing, Android channels     |
| `src/alerts`        | Alerts data, formatting, the timeline                                   |
| `src/organizations` | The organization list, picker and selection                             |
| `src/projects`      | The project list and regions                                            |
| `src/usage`         | Project usage, series and number formats                                |
| `src/status`        | Appwrite Cloud's status page                                            |
| `src/updates`       | The changelog feed and which entries are new                            |
| `src/charts`        | The sparkline and the scrubbable chart, on Skia                         |
| `src/query`         | The query cache and its persistence                                     |
| `src/settings`      | `prefs.beep`: muted organizations and projects, resolved pushes         |
| `src/critical`      | Critical-alert permission and test ring                                 |
| `src/theme`         | Appwrite console colour tokens, fonts, spacing                          |
| `src/components`    | Shared UI: logo, buttons, fields, grouped lists                         |
| `plugins`           | Config plugins: the Critical Alerts entitlement                         |
| `pushes`            | Simulated push payloads                                                 |
| `tests`             | Unit and integration tests                                              |
| `e2e`               | Maestro flows                                                           |
| `fastlane`          | Google Play lanes and the store listing                                 |
| `docs`              | The README banner and Google Play images, their sources and screenshots |

</details>
