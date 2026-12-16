package io.appwrite.beep.notifications

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.concurrent.CompletableFuture
import java.util.concurrent.TimeUnit
import java.util.concurrent.TimeoutException

class ActionDeliveryTest {
    private val actions = ActionDelivery()
    private val released = CompletableFuture<Unit>()

    @Test
    fun pressesStayQueuedAfterTheReceiverTimesOut() {
        val events = mutableListOf<String>()
        assertTrue(actions.retire(released) { true })
        val first =
            actions.deliver { queued ->
                assertTrue(queued)
                events.add("unmute")
            }
        assertThrows(TimeoutException::class.java) { first.get(0, TimeUnit.SECONDS) }
        val second =
            actions.deliver { queued ->
                assertTrue(queued)
                events.add("acknowledge")
            }
        assertFalse(second.isDone)
        assertFalse(actions.retire(released) { error("Already shutting down") })
        events.add("detach")
        released.complete(Unit)
        first.get(5, TimeUnit.SECONDS)
        second.get(5, TimeUnit.SECONDS)
        assertEquals(listOf("detach", "unmute", "acknowledge"), events)
    }

    @Test
    fun failedDeliveryDoesNotDropTheNextPress() {
        assertTrue(actions.retire(released) { true })
        val first = actions.deliver { error("Could not deliver") }
        var delivered = false
        val second = actions.deliver { delivered = true }
        released.complete(Unit)
        second.get(5, TimeUnit.SECONDS)
        assertTrue(first.isCompletedExceptionally)
        assertTrue(delivered)
    }

    @Test
    fun pressFirst() {
        actions.deliver { queued ->
            assertFalse(queued)
            val shutdown = CompletableFuture.supplyAsync { actions.retire(released) { error("Still delivering") } }
            assertFalse(shutdown.get(5, TimeUnit.SECONDS))
        }
        assertTrue(actions.retire(released) { true })
    }

    @Test
    fun cancelledShutdown() {
        assertFalse(actions.retire(released) { false })
        assertTrue(actions.deliver {}.isDone)
    }
}
