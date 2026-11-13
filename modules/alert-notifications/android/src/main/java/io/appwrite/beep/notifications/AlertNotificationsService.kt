package io.appwrite.beep.notifications

import android.content.Context
import expo.modules.notifications.service.NotificationsService
import expo.modules.notifications.service.interfaces.PresentationDelegate

/** expo-notifications' receiver, presenting alerts with their urgency icon. */
class AlertNotificationsService : NotificationsService() {
    override fun getPresentationDelegate(context: Context): PresentationDelegate = AlertPresentationDelegate(context)
}
