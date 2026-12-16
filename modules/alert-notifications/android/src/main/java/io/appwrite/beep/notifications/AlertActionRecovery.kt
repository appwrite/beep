package io.appwrite.beep.notifications

import android.app.NotificationManager
import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.os.Build
import android.os.PersistableBundle
import android.os.Process
import android.os.SystemClock
import android.util.Log
import expo.modules.notifications.notifications.model.NotificationResponse
import java.util.concurrent.CompletableFuture
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit

/** Once a broadcast finishes, Android can reclaim the process before a queued button reaches Expo. */
class AlertActionRecovery : JobService() {
    override fun onStartJob(params: JobParameters): Boolean {
        // A live process already owns the press, even if its completion raced with the job starting.
        val original = waiting.remove(params.jobId)
        if (original == null && params.extras.getLong("process") == Process.getStartElapsedRealtime()) return false
        val delivery = original ?: CompletableFuture.runAsync { recover(params.extras) }
        delivery.whenComplete { _, error ->
            if (error != null) Log.e("Beep", "Could not recover a notification button", error)
            jobFinished(params, false)
        }
        return true
    }

    override fun onStopJob(params: JobParameters): Boolean = true

    private fun recover(extras: PersistableBundle) {
        // Use the original, still-visible button. Never apply a stale press to a replacement notification.
        if (SystemClock.elapsedRealtime() > extras.getLong("expires")) return
        val posted =
            getSystemService(NotificationManager::class.java).activeNotifications.singleOrNull {
                it.key == extras.getString("key") && it.postTime == extras.getLong("posted")
            } ?: return
        posted.notification.actions
            ?.singleOrNull { it.title.toString() == extras.getString("button") }
            ?.actionIntent
            ?.send()
    }

    companion object {
        private val waiting = ConcurrentHashMap<Int, CompletableFuture<Unit>>()

        @Synchronized
        internal fun protect(
            context: Context,
            press: NotificationResponse,
            receivedAt: Long,
            delivery: CompletableFuture<Unit>,
        ) {
            val posted =
                context.getSystemService(NotificationManager::class.java).activeNotifications.singleOrNull {
                    it.tag == press.notification.notificationRequest.identifier && it.postTime <= receivedAt
                } ?: return
            val extras =
                PersistableBundle().apply {
                    putLong("process", Process.getStartElapsedRealtime())
                    putString("key", posted.key)
                    putLong("posted", posted.postTime)
                    putString("button", press.action.title)
                    putLong("expires", SystemClock.elapsedRealtime() + TimeUnit.MINUTES.toMillis(1))
                }
            val jobs = context.getSystemService(JobScheduler::class.java)
            val scheduler =
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                    jobs.forNamespace("beep.alert-actions")
                } else {
                    jobs
                }
            // Older Android shares IDs with Expo, which takes the highest pending ID plus one. Leave room above ours.
            val id = (Int.MAX_VALUE / 2 downTo 1).first { scheduler.getPendingJob(it) == null }
            // Give the original delivery time to finish and cancel this non-persistent job.
            val job =
                JobInfo
                    .Builder(id, ComponentName(context, AlertActionRecovery::class.java))
                    .setExtras(extras)
                    .setMinimumLatency(2000)
                    .setOverrideDeadline(4000)
                    .build()
            waiting[id] = delivery
            try {
                check(scheduler.schedule(job) == JobScheduler.RESULT_SUCCESS) { "Android declined the recovery job" }
            } finally {
                delivery.whenComplete { _, _ ->
                    if (waiting.remove(id, delivery)) scheduler.cancel(id)
                }
            }
        }
    }
}
