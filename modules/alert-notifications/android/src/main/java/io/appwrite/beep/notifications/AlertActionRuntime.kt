package io.appwrite.beep.notifications

import expo.modules.adapters.react.apploader.RNHeadlessAppLoader
import expo.modules.apploader.HeadlessAppLoader
import expo.modules.core.interfaces.DoNotStrip
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.concurrent.CompletableFuture
import java.util.concurrent.locks.ReentrantLock
import kotlin.concurrent.withLock

/** Expo detaches its task manager just before it calls the modules' OnDestroy callbacks. */
class AlertActionRuntime : Module() {
    private val released = CompletableFuture<Unit>()

    override fun definition() =
        ModuleDefinition {
            Name("BeepAlertActionRuntime")
            OnCreate { current = released }
            // Expo cancels shutdown when an activity takes over the headless runtime.
            OnActivityEntersForeground { released.complete(Unit) }
            OnDestroy { released.complete(Unit) }
        }

    companion object {
        @Volatile
        private var current = CompletableFuture.completedFuture(Unit)

        internal val actions = ActionDelivery()

        internal fun retire(invalidate: () -> Boolean): Boolean = actions.retire(current, invalidate)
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
    private var ready = CompletableFuture.completedFuture(Unit)

    fun deliver(press: (queued: Boolean) -> Unit): CompletableFuture<Unit> =
        lock.withLock {
            if (ready.isDone) {
                press(false)
                return CompletableFuture.completedFuture(Unit)
            }
            // Queue in arrival order, off the lifecycle thread. One failed delivery must not drop the next press.
            ready = ready.handleAsync { _, _ -> press(true) }
            ready
        }

    fun retire(
        released: CompletableFuture<Unit>,
        invalidate: () -> Boolean,
    ): Boolean {
        // When delivery wins, the new task will schedule its own cleanup once it finishes.
        if (!lock.tryLock()) return false
        try {
            if (!ready.isDone || !invalidate()) return false
            ready = released
            return true
        } finally {
            lock.unlock()
        }
    }
}
