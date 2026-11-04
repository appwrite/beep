# Appwrite Beep

`beep_` is an iPhone and Android app for Appwrite Cloud. Sign in with your console account and the usage and budget monitors your team sets up reach you as push notifications. Monitors marked critical ring through silent mode and Do Not Disturb.

<table>
  <tr>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/sign-in-dark.png"><img src="docs/screenshots/sign-in-light.png" alt="Sign in" width="180"></picture></td>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/alerts-dark.png"><img src="docs/screenshots/alerts-light.png" alt="Alerts timeline" width="180"></picture></td>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/alert-dark.png"><img src="docs/screenshots/alert-light.png" alt="Alert detail" width="180"></picture></td>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/settings-dark.png"><img src="docs/screenshots/settings-light.png" alt="Settings" width="180"></picture></td>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/critical-dark.png"><img src="docs/screenshots/critical-light.png" alt="Critical alerts setup" width="180"></picture></td>
  </tr>
  <tr>
    <td align="center">Sign in</td>
    <td align="center">Alerts</td>
    <td align="center">Alert</td>
    <td align="center">Settings</td>
    <td align="center">Critical alerts</td>
  </tr>
</table>

Screenshots follow your GitHub theme. They come from the iOS Simulator in [demo mode](#demo-mode); Android shares these screens.

## What it does

- **Sign in** with the console account: email and password, GitHub or Google, and MFA (authenticator app, email, phone or recovery code). New to Appwrite? The sign-up link opens the console.
- **Alerts**: pick an organization and see what's firing first, then resolved alerts by day. Filter by firing, critical, budget or project.
- **Alert detail**: the reading against its threshold and peak, where it fired, when it started and resolved, **Open in console**, and **Mute this monitor** from a push.
- **Pushes** when an alert fires and resolves. Tapping one opens its alert, even from a cold start, and the resolved push replaces the firing one.
- **Critical alerts** for monitors marked critical: a separate iOS permission or an Android channel that overrides Do Not Disturb, and a test ring. Where critical alerts aren't allowed, they arrive as normal pushes.
- **Settings**, kept on the console account so they apply on every device: mute organizations and projects, and turn resolved pushes off.

<table>
  <tr>
    <td valign="top"><img src="docs/screenshots/critical-push.png" alt="A critical push" width="320"></td>
    <td><img src="docs/screenshots/lock-screen.png" alt="Alerts in Notification Center" width="180"></td>
  </tr>
  <tr>
    <td align="center">A critical push</td>
    <td align="center">Alerts in Notification Center</td>
  </tr>
</table>

## How it fits together

The console sends the pushes; the app registers the device, shows the alerts and keeps the settings.

```mermaid
flowchart LR
  M["Monitor fires"] --> W["Notifications worker"]
  W -->|"APNs or FCM, critical: siren.caf or the critical channel"| P["Phone"]
  P -->|"tap: beep://alerts/#lt;id#gt;"| A["Beep"]
  A -->|"account.createPushTarget"| T[("Push targets")]
  A -->|"account.updatePrefs: beep"| U[("Account prefs")]
  T --> W
  U --> W
```

| Piece    | How                                                                                                                                           |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Server   | `https://cloud.appwrite.io/v1`, project `console`, platform `io.appwrite.beep` (Appwrite Cloud only)                                          |
| Device   | The raw APNs or FCM token from `expo-notifications` `getDevicePushTokenAsync()`, registered as a console push target and removed on sign-out. |
| Pushes   | `title`, `body`, `tag: alert:<alertId>` and `data: { type, status, alertId, monitorId, organizationId, projectId, url, unsubscribeToken }`    |
| Settings | `prefs.beep`: `mutedOrganizationIds`, `mutedProjectIds`, `resolved`, written with `account.updatePrefs` beside the console's own prefs        |
| Alerts   | `GET /v1/organizations/:organizationId/alerts[/:alertId]`, a raw call since the client SDK has no method for it                               |
| Mute     | `POST /v1/console/alerts/unsubscribe` with the push's `unsubscribeToken`                                                                      |

Plan and server work: [appwrite-labs/cloud#7206](https://github.com/appwrite-labs/cloud/issues/7206).

## Run

Expo SDK 58 with Expo Router, TypeScript, `react-native-appwrite` and `expo-notifications`, for iOS and Android, with dev builds (no Expo Go):

```sh
npm install
npm run ios          # builds the dev client and installs it on a simulator
npm run android      # the same on an Android emulator or device
npm start            # Metro for the dev client
```

### Demo mode

Production accepts the app's origin once `_APP_CONSOLE_SCHEMA` includes `appwrite-ios`, `appwrite-android` and `appwrite-callback-console`. Until then, demo mode signs in a sample account and serves sample organizations and alerts (development builds only):

```sh
EXPO_PUBLIC_DEMO=1 npm start
```

The organization alerts route returns budget alerts only until cloud widens it, so development builds also add sample project alerts.

### Staging

Set `EXPO_PUBLIC_CLOUD_ORIGIN` to run against another Cloud environment. Pair it with `GOOGLE_SERVICES_JSON` on Android, set when you build:

```sh
EXPO_PUBLIC_CLOUD_ORIGIN=https://cloud.staging.appwrite.io npm start
```

### Pushes in the simulator

`pushes/` holds firing, resolved and critical payloads in the shape the console sends:

```sh
xcrun simctl push booted io.appwrite.beep pushes/firing.apns
xcrun simctl push booted io.appwrite.beep pushes/resolved.apns
xcrun simctl push booted io.appwrite.beep pushes/critical.apns
```

## Critical alerts

`plugins/critical-alerts.js` adds Apple's `com.apple.developer.usernotifications.critical-alerts` entitlement (`aps-environment` comes from the `expo-notifications` plugin), and `assets/sounds/siren.caf` is the critical sound the server names. Apple grants the entitlement per app on request, and a device or TestFlight build whose provisioning profile lacks it fails to sign. Set the plugin's `enabled` to `false` in `app.json` for those builds until the grant lands. Without it, the app says critical alerts aren't available yet and critical pushes arrive as normal ones.

## Android

Android builds from the same code, signs in the same way (origin `appwrite-android://io.appwrite.beep`, so `_APP_CONSOLE_SCHEMA` needs `appwrite-android` too) and registers its FCM token from `getDevicePushTokenAsync()` as the push target.

- **Firebase**: FCM needs the Firebase project's `google-services.json`. Point `GOOGLE_SERVICES_JSON` at it when building (`app.config.js`); without it the app runs but can't register for pushes.
- **Channels**: the app creates `alerts` (high importance, the default for pushes that name no channel) and `critical` (alarm stream, `critical.wav`, overrides Do Not Disturb once the person allows it in the channel's settings). Android takes a push's sound from its channel, so the server has to send `android.notification.channel_id`: `critical` for critical monitors and `alerts` otherwise. The `tag` (`alert:<alertId>`) makes the resolved push replace the firing one, as on iOS.
- **Critical setup** opens the `critical` channel's settings for the "Override Do Not Disturb" switch; on silent, critical alerts ring at alarm volume without it.

## Checks

```sh
npm run typecheck
npm run lint
npm run doctor
npm run format
```

## Layout

| Path             | What                                                                   |
| ---------------- | ---------------------------------------------------------------------- |
| `src/app`        | Expo Router screens                                                    |
| `src/appwrite`   | The console client, and raw calls for routes the SDK has no method for |
| `src/auth`       | Session: email/password, GitHub/Google OAuth, MFA, sign-out            |
| `src/push`       | Push permission, target registration, tap routing, Android channels    |
| `src/alerts`     | Organizations, alerts data, formatting, the timeline                   |
| `src/settings`   | `prefs.beep`: muted organizations and projects, resolved pushes        |
| `src/critical`   | Critical-alert permission and test ring                                |
| `src/theme`      | Appwrite console colour tokens, fonts, spacing                         |
| `src/components` | Shared UI: wordmark, buttons, fields, grouped lists                    |
| `plugins`        | Config plugins: the Critical Alerts entitlement                        |
| `pushes`         | Simulated push payloads                                                |
| `docs`           | README screenshots                                                     |
