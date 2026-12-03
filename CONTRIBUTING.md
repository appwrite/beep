# Contributing

Bug reports, fixes and ideas are welcome. For anything bigger than a small fix, open an issue first so we can agree on the approach.

## Setup

Beep is an Expo app and needs a development build; Expo Go won't work.

```sh
npm install
EXPO_PUBLIC_DEMO=1 npm run ios   # or: EXPO_PUBLIC_DEMO=1 npm run android
```

The first run builds the app and starts Metro; later, `EXPO_PUBLIC_DEMO=1 npm start` is enough. `EXPO_PUBLIC_DEMO=1` signs in to a sample account with sample data, so you don't need an Appwrite Cloud account or server. See the [README](README.md#run) for the other variables.

## Before you open a pull request

```sh
npm run format:check && npm run lint && npm run typecheck
npm run test:unit
npm run test:integration
```

- Install packages with `npx expo install <package>`, so versions match the Expo SDK.
- Don't edit `ios/` or `android/`: they're generated. Configure native behaviour in `app.json` or a config plugin in `plugins/`.
- If you change a screen, add or update a [Maestro](https://maestro.dev) flow in `e2e/`, and add screenshots to the pull request.
- Write commit messages and pull request titles as [conventional commits](https://www.conventionalcommits.org): `fix(alerts): keep the filter after a refresh`.

## Reporting security issues

Don't open an issue. See [SECURITY.md](SECURITY.md).

By contributing, you agree to the [Code of Conduct](https://github.com/appwrite/.github/blob/main/CODE_OF_CONDUCT.md) and to license your work under the [MIT license](LICENSE).
