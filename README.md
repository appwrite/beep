# Appwrite Beep

`beep_` is an iPhone app that signs in with an Appwrite Cloud console account and delivers usage and budget monitor alerts as push notifications, including critical alerts that ring through silent mode, Do Not Disturb and Sleep. Plan: [appwrite-labs/cloud#7206](https://github.com/appwrite-labs/cloud/issues/7206).

Expo SDK 58 with Expo Router, TypeScript, `react-native-appwrite` and `expo-notifications`. iOS only; Appwrite Cloud only (`https://cloud.appwrite.io/v1`, project `console`).

## Run

Dev builds only (no Expo Go):

```sh
npm install
npm run ios          # builds the dev client and installs it on a simulator
npm start            # Metro for the dev client
```

### Demo mode

Production does not accept the app's origin until `_APP_CONSOLE_SCHEMA` includes `appwrite-ios` and `appwrite-callback-console`. To run the app without a console session, start Metro with demo mode, which signs in a sample account and serves sample organizations and alerts (development builds only):

```sh
EXPO_PUBLIC_DEMO=1 npm start
```

## Checks

```sh
npm run typecheck
npm run lint
npm run doctor
```

## Layout

| Path             | What                                                                   |
| ---------------- | ---------------------------------------------------------------------- |
| `src/app`        | Expo Router screens                                                    |
| `src/appwrite`   | The console client, and raw calls for routes the SDK has no method for |
| `src/auth`       | Session: email/password, GitHub/Google OAuth, MFA, sign-out            |
| `src/theme`      | Appwrite console colour tokens, fonts, spacing                         |
| `src/components` | Shared UI: wordmark, buttons, fields, grouped lists                    |
