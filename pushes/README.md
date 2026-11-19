# Simulated pushes

Payloads in the shape the console's Notifications worker sends over APNs, for `xcrun simctl push`:

```sh
xcrun simctl push booted io.appwrite.beep pushes/firing.apns
xcrun simctl push booted io.appwrite.beep pushes/resolved.apns   # same alert, replaces the firing push
xcrun simctl push booted io.appwrite.beep pushes/critical.apns
xcrun simctl push booted io.appwrite.beep pushes/probe.apns      # an HTTP probe monitor's alert
xcrun simctl push booted io.appwrite.beep pushes/changelog.apns  # opens the APNs article in demo mode
```

Changelog pushes use the article headline and summary. When the entry has cover art, the service extension downloads `data.image` and shows it full width once the notification is expanded; the banner stays text. If the download fails, the headline and summary still appear.

Each alert payload sets `mutable-content: 1` and a `severity`, so the notification service extension (`targets/notification-service`) adds the urgency icon for the alert's level (`resolved` for resolved alerts) as a thumbnail; a development build must include the extension, so rebuild with `npx expo run:ios` after it changes. Change `severity` to `info`, `warning`, `error` or `critical` to see the other icons.

The service extension also puts alert pushes in the `alert` category, so long-pressing one opens the notification content extension (`targets/notification-content`), which shows the icon small beside the title and body instead of the full-width image iOS draws for attachments.

The server sets `apns-collapse-id: alert:<alertId>` so the resolved push replaces the firing one; `simctl push` cannot set APNs headers, so in the simulator both stay in the list.
