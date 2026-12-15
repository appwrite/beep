package io.appwrite.beep.notifications

import expo.modules.adapters.react.apploader.RNHeadlessAppLoader
import expo.modules.apploader.HeadlessAppLoader
import expo.modules.core.interfaces.DoNotStrip
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.locks.ReentrantLock
import kotlin.concurrent.withLock

/** Expo detaches its task manager just before it calls the modules' OnDestroy callbacks. */
class AlertActionRuntime : Module() {
    private val released = CountDownLatch(1)

    override fun definition() =
        ModuleDefinition {
            Name("BeepAlertActionRuntime")
            OnCreate { current = released }
            OnDestroy { released.countDown() }
        }

    companion object {
        @Volatile
        private var current = CountDownLatch(0)

        internal val actions = ActionDelivery()

        internal fun retire(invalidate: () -> Boolean): Boolean {
            val runtime = current
            // An activity can take over the runtime and cancel its destruction. Bound the receiver's wait.
            return actions.retire({ runtime.await(1, TimeUnit.SECONDS) }, invalidate)
        }
    }
}

/** Hook only the retirement of an idle headless app. Expo still owns startup and the activity's runtime. */
@DoNotStrip
class AlertAppLoader
    @DoNotStrip
    constructor(
        private val expo: HeadlessAppLoader = RNHeadlessAppLoader(),
    ) : HeadlessAppLoader by expo {
        override fun invalidateApp(appScopeKey: String): Boolean {
            if (!expo.isRunning(appScopeKey)) return expo.invalidateApp(appScopeKey)
            return AlertActionRuntime.retire { expo.invalidateApp(appScopeKey) }
        }
    }

/** A follow-up press can arrive while the task manager still points to a stopped JavaScript runtime. */
internal class ActionDelivery {
    private val lock = ReentrantLock()
    private var awaitRelease: (() -> Unit)? = null

    // When shutdown wins, let Expo detach the old manager before it chooses one for this press.
    // Only the notification receiver's worker thread waits here.
    fun deliver(press: () -> Unit) =
        lock.withLock {
            awaitRelease?.invoke()
            awaitRelease = null
            press()
        }

    fun retire(
        waitForRelease: () -> Unit,
        invalidate: () -> Boolean,
    ): Boolean {
        // When delivery wins, the new task will schedule its own cleanup once it finishes.
        if (!lock.tryLock()) return false
        try {
            if (!invalidate()) return false
            awaitRelease = waitForRelease
            return true
        } finally {
            lock.unlock()
        }
    }
}
