package io.appwrite.beep.notifications

import android.content.Context
import android.content.Intent
import expo.modules.notifications.notifications.model.Notification
import expo.modules.notifications.notifications.model.triggers.FirebaseNotificationTrigger
import expo.modules.notifications.service.NotificationsService
import expo.modules.notifications.service.interfaces.PresentationDelegate
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

/** expo-notifications' receiver, presenting alerts with their urgency icon and counting every push as received. */
class AlertNotificationsService : NotificationsService() {
    override fun getPresentationDelegate(context: Context): PresentationDelegate = AlertPresentationDelegate(context)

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
}
