# Appwrite Beep

Beep is the Appwrite Cloud companion for iPhone, iPad and Android. Sign in with your console account to see at a glance whether anything is wrong, how each project is doing, and what's new in Appwrite. The usage and budget monitors your team sets up reach your phone as push notifications, and monitors marked critical ring through silent mode and Do Not Disturb. Beep is for reading and triage: everything else stays in the console.

**Status:** not released yet. Android has been tested end to end against staging with real FCM pushes. iOS has its APNs key and builds without Apple's Critical Alerts entitlement until Apple grants it, so critical pushes arrive there as normal ones. Production still needs the app's origins and FCM key. [appwrite-labs/cloud#7206](https://github.com/appwrite-labs/cloud/issues/7206) tracks the plan and the server work.

## Screens

**iPhone**

<table>
  <tr>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/ios-sign-in-dark.png"><img src="docs/screenshots/ios-sign-in-light.png" alt="Sign in on iOS" width="160"></picture></td>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/ios-home-dark.png"><img src="docs/screenshots/ios-home-light.png" alt="Home on iOS" width="160"></picture></td>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/ios-projects-dark.png"><img src="docs/screenshots/ios-projects-light.png" alt="Projects on iOS" width="160"></picture></td>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/ios-project-dark.png"><img src="docs/screenshots/ios-project-light.png" alt="Project on iOS" width="160"></picture></td>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/ios-alerts-dark.png"><img src="docs/screenshots/ios-alerts-light.png" alt="Alerts on iOS" width="160"></picture></td>
  </tr>
  <tr>
    <td align="center">Sign in</td>
    <td align="center">Home</td>
    <td align="center">Projects</td>
    <td align="center">Project</td>
    <td align="center">Alerts</td>
  </tr>
  <tr>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/ios-alert-dark.png"><img src="docs/screenshots/ios-alert-light.png" alt="Alert on iOS" width="160"></picture></td>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/ios-updates-dark.png"><img src="docs/screenshots/ios-updates-light.png" alt="Updates on iOS" width="160"></picture></td>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/ios-update-dark.png"><img src="docs/screenshots/ios-update-light.png" alt="Update on iOS" width="160"></picture></td>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/ios-settings-dark.png"><img src="docs/screenshots/ios-settings-light.png" alt="Settings on iOS" width="160"></picture></td>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/ios-critical-dark.png"><img src="docs/screenshots/ios-critical-light.png" alt="Critical alerts on iOS" width="160"></picture></td>
  </tr>
  <tr>
    <td align="center">Alert</td>
    <td align="center">Updates</td>
    <td align="center">Update</td>
    <td align="center">Settings</td>
    <td align="center">Critical alerts</td>
  </tr>
</table>

**Android**

<table>
  <tr>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/android-sign-in-dark.png"><img src="docs/screenshots/android-sign-in-light.png" alt="Sign in on Android" width="160"></picture></td>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/android-home-dark.png"><img src="docs/screenshots/android-home-light.png" alt="Home on Android" width="160"></picture></td>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/android-projects-dark.png"><img src="docs/screenshots/android-projects-light.png" alt="Projects on Android" width="160"></picture></td>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/android-project-dark.png"><img src="docs/screenshots/android-project-light.png" alt="Project on Android" width="160"></picture></td>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/android-alerts-dark.png"><img src="docs/screenshots/android-alerts-light.png" alt="Alerts on Android" width="160"></picture></td>
  </tr>
  <tr>
    <td align="center">Sign in</td>
    <td align="center">Home</td>
    <td align="center">Projects</td>
    <td align="center">Project</td>
    <td align="center">Alerts</td>
  </tr>
  <tr>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/android-alert-dark.png"><img src="docs/screenshots/android-alert-light.png" alt="Alert on Android" width="160"></picture></td>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/android-updates-dark.png"><img src="docs/screenshots/android-updates-light.png" alt="Updates on Android" width="160"></picture></td>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/android-update-dark.png"><img src="docs/screenshots/android-update-light.png" alt="Update on Android" width="160"></picture></td>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/android-settings-dark.png"><img src="docs/screenshots/android-settings-light.png" alt="Settings on Android" width="160"></picture></td>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/android-critical-dark.png"><img src="docs/screenshots/android-critical-light.png" alt="Critical alerts on Android" width="160"></picture></td>
  </tr>
  <tr>
    <td align="center">Alert</td>
    <td align="center">Updates</td>
    <td align="center">Update</td>
    <td align="center">Settings</td>
    <td align="center">Critical alerts</td>
  </tr>
</table>

**iPad**

<table>
  <tr>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/ipad-home-dark.png"><img src="docs/screenshots/ipad-home-light.png" alt="Home on iPad" width="200"></picture></td>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/ipad-projects-dark.png"><img src="docs/screenshots/ipad-projects-light.png" alt="Projects on iPad" width="200"></picture></td>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/ipad-project-dark.png"><img src="docs/screenshots/ipad-project-light.png" alt="Project on iPad" width="200"></picture></td>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/ipad-alert-dark.png"><img src="docs/screenshots/ipad-alert-light.png" alt="Alert on iPad" width="200"></picture></td>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/ipad-update-dark.png"><img src="docs/screenshots/ipad-update-light.png" alt="Update on iPad" width="200"></picture></td>
  </tr>
  <tr>
    <td align="center">Home</td>
    <td align="center">Projects</td>
    <td align="center">Project</td>
    <td align="center">Alert</td>
    <td align="center">Update</td>
  </tr>
</table>

**iPhone Duo**

<table>
  <tr>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/duo-home-dark.png"><img src="docs/screenshots/duo-home-light.png" alt="Home on iPhone Duo, open" width="200"></picture></td>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/duo-projects-dark.png"><img src="docs/screenshots/duo-projects-light.png" alt="Projects on iPhone Duo, open" width="200"></picture></td>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/duo-project-dark.png"><img src="docs/screenshots/duo-project-light.png" alt="Project on iPhone Duo, open" width="200"></picture></td>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/duo-alert-dark.png"><img src="docs/screenshots/duo-alert-light.png" alt="Alert on iPhone Duo, open" width="200"></picture></td>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/duo-update-dark.png"><img src="docs/screenshots/duo-update-light.png" alt="Update on iPhone Duo, open" width="200"></picture></td>
    <td><img src="docs/screenshots/duo-closed-home-light.png" alt="Home on iPhone Duo, closed" width="140"></td>
  </tr>
  <tr>
    <td align="center">Home</td>
    <td align="center">Projects</td>
    <td align="center">Project</td>
    <td align="center">Alert</td>
    <td align="center">Update</td>
    <td align="center">Home, closed</td>
  </tr>
</table>

**Pushes**

<table>
  <tr>
    <td><img src="docs/screenshots/push-critical.png" alt="A critical push as a banner" width="240"></td>
    <td><img src="docs/screenshots/push-lock-screen.png" alt="Critical and normal pushes on the lock screen" width="240"></td>
  </tr>
  <tr>
    <td align="center">A critical push</td>
    <td align="center">On the lock screen</td>
  </tr>
</table>

Screenshots follow your GitHub theme and use the sample data from [demo mode](#demo-mode).

## What it does

- **Adaptive layouts**: on an iPad or an open foldable, Home becomes a dashboard with a usage chart, firing alerts, project trends and updates side by side. Layouts follow the window width, so they change as a window resizes or a foldable opens.
- **Sign in** with your console account: GitHub or Google, email and password, and MFA by authenticator app, email, phone or recovery code. The sign-up link opens the console.
- **Home**: what's firing, Appwrite Cloud's status, usage this cycle, the top projects, and the latest update. It opens on the last data it had, with its age shown, while it fetches.
- **Projects**: every project with its requests over 24 hours. A project opens to bandwidth, requests, storage, executions and compute over 24 hours, 7 days or 30 days. Hold a chart to read any point, or view it as a table. Below that are its resources and alerts.
- **Alerts**: pick an organization to see what's firing, then resolved alerts by day. Filter by firing, critical, budget or project.
- **Alert detail**: the reading against its threshold and peak, hourly usage around the alert for project alerts, where it fired, when it started and resolved, and **Open in console**. An alert opened from a push also offers **Mute this monitor**.
- **Updates**: the Appwrite changelog in native articles, with new entries marked, and any Cloud incidents from the past week.
- **Pushes** when an alert fires and resolves. Tapping one opens its alert, and the resolved push replaces the firing one.
- **Critical alerts**: a separate permission on iOS and an alarm channel on Android, with a test ring on both. Where critical alerts aren't allowed, they arrive as normal pushes.
- **Settings**, saved on your console account so they apply on every device: mute organizations and projects, and turn resolved pushes off.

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

| Piece         | How                                                                                                                                        |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Server        | `https://cloud.appwrite.io/v1`, project `console`, platform `io.appwrite.beep` (Appwrite Cloud only)                                       |
| Device        | The raw APNs or FCM token from `getDevicePushTokenAsync()`, registered as a console push target and removed on sign-out                    |
| Pushes        | `title`, `body`, `tag: alert:<alertId>` and `data: { type, status, alertId, monitorId, organizationId, projectId, url, unsubscribeToken }` |
| Settings      | `prefs.beep`: `mutedOrganizationIds`, `mutedProjectIds`, `resolved`, written beside the console's own prefs                                |
| Organizations | `GET /v1/organizations`, because Cloud rejects `/v1/teams` on the console project                                                          |
| Alerts        | `GET /v1/organizations/:organizationId/alerts[/:alertId]`, a raw call since the client SDK has no method for it                            |
| Org usage     | `GET /v1/organizations/:organizationId/usage`, which asks each project's region, so Home loads it after the rest                           |
| Project usage | `GET /v1/usage/events` and `/usage/gauges` on `https://<region>.cloud.appwrite.io/v1`, with the project's ID and `X-Appwrite-Mode: admin`  |
| Changelog     | `https://appwrite.io/changelog.json`: the latest 50 entries as Markdown, served by the website                                             |
| Cloud status  | `https://appwrite.online/index.json`, read defensively because it has no documented contract                                               |
| Cache         | TanStack Query, saved to SQLite for 24 hours and cleared on sign-out                                                                       |
| Mute          | `POST /v1/console/alerts/unsubscribe` with the push's `unsubscribeToken`                                                                   |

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
| `GOOGLE_SERVICES_JSON`     | Android build  | Path to the Firebase project's `google-services.json`. Without it the app runs but can't register for pushes |

### Demo mode

Production rejects the app until `_APP_CONSOLE_SCHEMA` includes `appwrite-ios`, `appwrite-android` and `appwrite-callback-console`. Demo mode needs no server:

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

[`release.yml`](.github/workflows/release.yml) builds on [EAS](https://docs.expo.dev/eas/):

- **A `v*` tag** runs the checks and tests, then builds production Android and submits it to the Play internal track. iOS stays out until it has its entitlement and APNs key.
- **Running it by hand** lets you pick the platform and profile. `preview` builds point at staging and install directly on test phones, and `testflight` builds point at staging and go to TestFlight with `npx eas-cli@latest submit -p ios --latest`.

The project is [`@appwrite-labs/appwrite-beep`](https://expo.dev/accounts/appwrite-labs/projects/appwrite-beep) on EAS. The `EXPO_TOKEN` repository secret belongs to its `github-actions` robot, and `GOOGLE_SERVICES_JSON` is an EAS file variable. Store submission still needs a Google Play service account key on EAS.

## Layout

| Path                | What                                                                   |
| ------------------- | ---------------------------------------------------------------------- |
| `src/app`           | Expo Router screens                                                    |
| `src/appwrite`      | The console client, and raw calls for routes the SDK has no method for |
| `src/auth`          | Session: email/password, GitHub/Google OAuth, MFA, sign-out            |
| `src/push`          | Push permission, target registration, tap routing, Android channels    |
| `src/alerts`        | Alerts data, formatting, the timeline                                  |
| `src/organizations` | The organization list, picker and selection                            |
| `src/projects`      | The project list and regions                                           |
| `src/usage`         | Organization and project usage, series and number formats              |
| `src/status`        | Appwrite Cloud's status page                                           |
| `src/updates`       | The changelog feed and which entries are new                           |
| `src/charts`        | The sparkline and the scrubbable chart, on Skia                        |
| `src/query`         | The query cache and its persistence                                    |
| `src/settings`      | `prefs.beep`: muted organizations and projects, resolved pushes        |
| `src/critical`      | Critical-alert permission and test ring                                |
| `src/theme`         | Appwrite console colour tokens, fonts, spacing                         |
| `src/components`    | Shared UI: logo, buttons, fields, grouped lists                        |
| `plugins`           | Config plugins: the Critical Alerts entitlement                        |
| `pushes`            | Simulated push payloads                                                |
| `tests`             | Unit and integration tests                                             |
| `e2e`               | Maestro flows                                                          |
| `docs`              | README screenshots                                                     |
