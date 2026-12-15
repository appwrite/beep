package io.appwrite.beep.notifications

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Build
import android.util.Log
import expo.modules.notifications.notifications.model.Notification
import expo.modules.notifications.notifications.model.NotificationBehaviorRecord
import expo.modules.notifications.notifications.model.triggers.FirebaseNotificationTrigger
import expo.modules.notifications.notifications.presentation.builders.downloadImage
import expo.modules.notifications.service.NotificationsService
import expo.modules.notifications.service.delegates.ExpoPresentationDelegate
import expo.modules.notifications.service.delegates.SharedPreferencesNotificationCategoriesStore
import android.app.Notification as AndroidNotification

/**
 * Builds notifications as expo-notifications does, then gives alerts the icon for their level as the large icon, which
 * Android shows on the right of the standard template, and the buttons of the category for their status and level,
 * which the app registers. The server's data-only pushes name no category, so this is where they get one. Anything
 * that goes wrong keeps expo's notification.
 */
class AlertPresentationDelegate(
    context: Context,
) : ExpoPresentationDelegate(context) {
    override suspend fun createNotification(
        notification: Notification,
        notificationBehavior: NotificationBehaviorRecord?,
    ): AndroidNotification {
        val built = super.createNotification(notification, notificationBehavior)
        val data = notificationData(notification)
        if (data?.get("type") == "changelog") {
            return withCover(built, data["image"]) ?: built
        }
        // What a button did is a quiet report, not an alert, so it keeps the plain template without an urgency icon.
        if (data == null || data["type"] != "alert" || !data["outcome"].isNullOrEmpty()) {
            return built
        }
        return runCatching {
            val builder = AndroidNotification.Builder.recoverBuilder(context, built)
            BitmapFactory.decodeResource(context.resources, iconFor(data))?.let { builder.setLargeIcon(it) }
            if (built.actions.isNullOrEmpty()) {
                addActions(builder, notification, built, categoryFor(data))
            }
            builder.build()
        }.getOrElse {
            Log.w("AlertNotifications", "Showing the alert without its icon and buttons", it)
            built
        }
    }

    /**
     * Shows the article's cover once: as the thumbnail while collapsed and as the full-width picture once expanded,
     * never both. Android 12+ moves the picture between the two itself; older versions get a large icon that the
     * expanded style hides.
     */
    private suspend fun withCover(
        built: AndroidNotification,
        url: String?,
    ): AndroidNotification? {
        val image = url?.let(Uri::parse) ?: return null
        if (image.scheme != "https" || image.host != "appwrite.io" || image.path != "/og/cover.jpg") {
            return null
        }
        val picture = downloadImage(image, connectTimeout = 3000, readTimeout = 4000) ?: return null
        val builder = AndroidNotification.Builder.recoverBuilder(context, built)
        val style = AndroidNotification.BigPictureStyle().bigPicture(picture)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            style.showBigPictureWhenCollapsed(true)
        } else {
            builder.setLargeIcon(picture)
            style.bigLargeIcon(null as Bitmap?)
        }
        return builder.setStyle(style).build()
    }

    /**
     * The alert's fields: a server push carries them as the FCM message's data, read through the trigger's bundle so
     * no Firebase types are needed here, and a notification the app posts itself carries them as its JSON body.
     */
    private fun notificationData(notification: Notification): Map<String, String?>? {
        val request = notification.notificationRequest
        val trigger = request.trigger as? FirebaseNotificationTrigger
        if (trigger != null) {
            val bundle = trigger.toBundle().getBundle("remoteMessage")?.getBundle("data") ?: return null
            return bundle.keySet().associateWith { bundle.getString(it) }
        }
        val body = request.content.body ?: return null
        return body.keys().asSequence().associateWith { body.optString(it, "").ifEmpty { null } }
    }

    /**
     * Mute once it resolves; Acknowledge and Open alert while a critical alert fires, since it rings through silent mode
     * and a lock-screen snooze or mute would quiet the incident; Acknowledge, Snooze and Mute while any other fires.
     */
    private fun categoryFor(data: Map<String, String?>): String =
        when {
            data["status"] == "resolved" -> "alert_resolved"
            data["severity"] == "critical" -> "alert_critical"
            else -> "alert_firing"
        }

    /** The category's buttons, each sending its press to expo-notifications as a response, as expo's own builder does. */
    private fun addActions(
        builder: AndroidNotification.Builder,
        notification: Notification,
        built: AndroidNotification,
        category: String,
    ) {
        val actions = SharedPreferencesNotificationCategoriesStore(context).getNotificationCategory(category)?.actions
        if (actions.isNullOrEmpty()) {
            Log.w("AlertNotifications", "No buttons registered for $category yet")
            return
        }
        for (action in actions) {
            val intent = NotificationsService.createNotificationResponseIntent(context, notification, action)
            val button = AndroidNotification.Action.Builder(built.smallIcon, action.title, intent)
            // Expo passes iOS's unlock option no further, so Mute asks for it here, as it does on iOS: muting stops
            // email too, and a locked phone shouldn't do that for whoever picks it up.
            if (action.identifier in unlocked && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                button.setAuthenticationRequired(true)
            }
            builder.addAction(button.build())
        }
    }

    /** The buttons that need the phone unlocked. */
    private val unlocked = setOf("mute")

    /** Resolved alerts get the check; firing ones their severity, with the console's default for a missing or unknown one. */
    private fun iconFor(data: Map<String, String?>): Int =
        if (data["status"] == "resolved") {
            R.drawable.urgency_resolved
        } else {
            when (data["severity"]) {
                "info" -> R.drawable.urgency_info
                "error" -> R.drawable.urgency_error
                "critical" -> R.drawable.urgency_critical
                else -> R.drawable.urgency_warning
            }
        }
}
