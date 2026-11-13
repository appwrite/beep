package io.appwrite.beep.notifications

import android.content.Context
import android.graphics.BitmapFactory
import android.os.Bundle
import android.util.Log
import expo.modules.notifications.notifications.model.Notification
import expo.modules.notifications.notifications.model.NotificationBehaviorRecord
import expo.modules.notifications.notifications.model.triggers.FirebaseNotificationTrigger
import expo.modules.notifications.service.delegates.ExpoPresentationDelegate
import android.app.Notification as AndroidNotification

/**
 * Builds notifications as expo-notifications does, then gives alert pushes the icon for their level as the large
 * icon, which Android shows on the right of the standard template. Anything that goes wrong keeps expo's notification.
 */
class AlertPresentationDelegate(
    context: Context,
) : ExpoPresentationDelegate(context) {
    override suspend fun createNotification(
        notification: Notification,
        notificationBehavior: NotificationBehaviorRecord?,
    ): AndroidNotification {
        val built = super.createNotification(notification, notificationBehavior)
        // Read through the trigger's bundle, which carries the FCM data without needing Firebase's types here.
        val trigger = notification.notificationRequest.trigger as? FirebaseNotificationTrigger
        val data = trigger?.toBundle()?.getBundle("remoteMessage")?.getBundle("data")
        if (data == null || data.getString("type") != "alert") {
            return built
        }
        return runCatching {
            val icon = BitmapFactory.decodeResource(context.resources, iconFor(data)) ?: return built
            AndroidNotification.Builder
                .recoverBuilder(context, built)
                .setLargeIcon(icon)
                .build()
        }.getOrElse {
            Log.w("AlertNotifications", "Showing the alert without its urgency icon", it)
            built
        }
    }

    /** Resolved alerts get the check; firing ones their severity, with the console's default for a missing or unknown one. */
    private fun iconFor(data: Bundle): Int =
        if (data.getString("status") == "resolved") {
            R.drawable.urgency_resolved
        } else {
            when (data.getString("severity")) {
                "info" -> R.drawable.urgency_info
                "error" -> R.drawable.urgency_error
                "critical" -> R.drawable.urgency_critical
                else -> R.drawable.urgency_warning
            }
        }
}
