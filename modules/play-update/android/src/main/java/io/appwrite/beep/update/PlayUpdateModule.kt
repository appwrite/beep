package io.appwrite.beep.update

import com.google.android.play.core.appupdate.AppUpdateInfo
import com.google.android.play.core.appupdate.AppUpdateManagerFactory
import com.google.android.play.core.appupdate.AppUpdateOptions
import com.google.android.play.core.install.InstallStateUpdatedListener
import com.google.android.play.core.install.model.AppUpdateType
import com.google.android.play.core.install.model.InstallStatus
import com.google.android.play.core.install.model.UpdateAvailability
import com.google.android.play.core.ktx.requestAppUpdateInfo
import com.google.android.play.core.ktx.requestCompleteUpdate
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** Google Play's flexible in-app update: Play asks, then downloads in the background while the app stays usable. */
class PlayUpdateModule : Module() {
    private val manager by lazy {
        AppUpdateManagerFactory.create(appContext.reactContext ?: throw Exceptions.ReactContextLost())
    }

    private val listener =
        InstallStateUpdatedListener { state ->
            if (state.installStatus() == InstallStatus.DOWNLOADED) {
                sendEvent("onDownloaded")
            }
        }

    override fun definition() =
        ModuleDefinition {
            Name("BeepPlayUpdate")
            Events("onDownloaded")
            OnStartObserving { manager.registerListener(listener) }
            OnStopObserving { manager.unregisterListener(listener) }

            AsyncFunction("getStatus") Coroutine { ->
                val info = manager.requestAppUpdateInfo()
                when {
                    info.installStatus() == InstallStatus.DOWNLOADED -> "downloaded"
                    canStart(info) -> "available"
                    else -> "none"
                }
            }

            AsyncFunction("start") Coroutine { ->
                val info = manager.requestAppUpdateInfo()
                val activity = appContext.currentActivity
                if (activity != null && canStart(info)) {
                    withContext(Dispatchers.Main) {
                        manager.startUpdateFlow(info, activity, AppUpdateOptions.defaultOptions(AppUpdateType.FLEXIBLE))
                    }
                }
            }

            AsyncFunction("restart") Coroutine { ->
                manager.requestCompleteUpdate()
            }
        }

    /** A download that is waiting or running can still be reported as an available update. */
    private fun canStart(info: AppUpdateInfo): Boolean =
        info.updateAvailability() == UpdateAvailability.UPDATE_AVAILABLE &&
            info.isUpdateTypeAllowed(AppUpdateType.FLEXIBLE) &&
            info.installStatus() in setOf(InstallStatus.UNKNOWN, InstallStatus.FAILED, InstallStatus.CANCELED)
}
