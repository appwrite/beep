# Simulated pushes

Payloads in the shape the console's Notifications worker sends over APNs, for `xcrun simctl push`:

```sh
xcrun simctl push booted io.appwrite.beep pushes/firing.apns
xcrun simctl push booted io.appwrite.beep pushes/resolved.apns   # same alert, replaces the firing push
xcrun simctl push booted io.appwrite.beep pushes/critical.apns
```

The server sets `apns-collapse-id: alert:<alertId>` so the resolved push replaces the firing one; `simctl push` cannot set APNs headers, so in the simulator both stay in the list.
