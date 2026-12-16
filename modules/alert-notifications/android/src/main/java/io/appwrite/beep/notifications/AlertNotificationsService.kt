package io.appwrite.beep.notifications

import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.os.Build
import android.util.Log
import expo.modules.notifications.notifications.NotificationSerializer
import expo.modules.notifications.notifications.model.Notification
import expo.modules.notifications.notifications.model.NotificationResponse
import expo.modules.notifications.notifications.model.triggers.FirebaseNotificationTrigger
import expo.modules.notifications.service.NotificationsService
import expo.modules.notifications.service.delegates.FirebaseMessagingDelegate
import expo.modules.notifications.service.interfaces.HandlingDelegate
import expo.modules.notifications.service.interfaces.PresentationDelegate
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.TimeUnit
import java.util.concurrent.TimeoutException

/** expo-notifications' receiver, presenting alerts with their urgency icon and counting every push it can show as received. */
class AlertNotificationsService : NotificationsService() {
    override fun getPresentationDelegate(context: Context): PresentationDelegate = AlertPresentationDelegate(context)

    override fun getHandlingDelegate(context: Context): HandlingDelegate {
        val expo = super.getHandlingDelegate(context)
        return object : HandlingDelegate by expo {
            override fun handleNotificationResponse(notificationResponse: NotificationResponse) {
                if (notificationResponse.action.opensAppToForeground()) {
                    expo.handleNotificationResponse(notificationResponse)
                    return
                }
                val receivedAt = System.currentTimeMillis()
                val delivery =
                    AlertActionRuntime.actions.deliver { queued ->
                        if (queued) {
                            // The old notification listener can outlive its task manager. Expo queues this task
                            // for the next manager even if the app opened while the press was waiting.
                            FirebaseMessagingDelegate.runTaskManagerTasks(
                                context.applicationContext,
                                NotificationSerializer.toBundle(notificationResponse),
                            )
                        } else {
                            expo.handleNotificationResponse(notificationResponse)
                        }
                    }
                try {
                    delivery.get(1, TimeUnit.SECONDS)
                } catch (_: TimeoutException) {
                    // Keep the queued press alive across process reclamation once the broadcast finishes.
                    runCatching { AlertActionRecovery.protect(context, notificationResponse, receivedAt, delivery) }
                        .onFailure { Log.w("Beep", "Could not schedule notification action recovery", it) }
                    delivery.whenComplete { _, error ->
                        if (error != null) Log.e("Beep", "Could not deliver the queued notification action", error)
                    }
                }
            }
        }
    }

    override fun onReceiveNotification(
        context: Context,
        intent: Intent,
    ) {
        super.onReceiveNotification(context, intent)
        runCatching { countReceipt(context, intent.getParcelableExtra(NotificationsService.NOTIFICATION_KEY)) }
    }

    /**
     * Sends `push_received` to Beep's analytics. The app leaves the file saying where to send it only while the person
     * shares usage. The receiver already runs off the main thread, so the request is synchronous and kept short.
     */
    private fun countReceipt(
        context: Context,
        notification: Notification?,
    ) {
        // Notifications the app schedules itself come through here too; only server pushes count.
        val trigger = notification?.notificationRequest?.trigger as? FirebaseNotificationTrigger ?: return
        if (!showable(context, trigger)) {
            return
        }
        val data = trigger.toBundle().getBundle("remoteMessage")?.getBundle("data") ?: return
        val file = File(context.filesDir, "analytics.json")
        if (!file.exists()) {
            return
        }
        val config = JSONObject(file.readText())
        val props = JSONArray().put("appVersion").put(config.optString("appVersion"))
        for (key in listOf("status", "messageId")) {
            data.getString(key)?.takeIf { it.isNotEmpty() }?.let { props.put(key).put(it) }
        }
        val path =
            when (data.getString("type")) {
                "alert" -> "/alerts/:id"
                "changelog" -> "/updates/:slug"
                else -> "/"
            }
        val body =
            JSONObject()
                .put("name", "push_received")
                .put("url", config.getString("base") + path)
                .put("interactive", false)
                .put("props", props)
        val connection = URL(config.getString("url")).openConnection() as HttpURLConnection
        try {
            connection.requestMethod = "POST"
            connection.connectTimeout = 3000
            connection.readTimeout = 3000
            connection.doOutput = true
            connection.setRequestProperty("Content-Type", "application/json")
            val headers = config.getJSONObject("headers")
            headers.keys().forEach { connection.setRequestProperty(it, headers.getString(it)) }
            connection.outputStream.use { it.write(body.toString().toByteArray()) }
            connection.responseCode
        } finally {
            connection.disconnect()
        }
    }

    /**
     * Whether the push can be shown: a data-only push reaches the app even with its notifications or its channel turned
     * off, while iOS only runs its notification service extension, which counts receipts there, for a push it may show.
     */
    private fun showable(
        context: Context,
        trigger: FirebaseNotificationTrigger,
    ): Boolean {
        val manager = context.getSystemService(NotificationManager::class.java) ?: return true
        if (!manager.areNotificationsEnabled()) {
            return false
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            return true
        }
        val channelId = trigger.getNotificationChannel() ?: return true
        return manager.getNotificationChannel(channelId)?.importance != NotificationManager.IMPORTANCE_NONE
    }
}
