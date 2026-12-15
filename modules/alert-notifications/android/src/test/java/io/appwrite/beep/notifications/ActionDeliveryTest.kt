package io.appwrite.beep.notifications

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.concurrent.CompletableFuture
import java.util.concurrent.TimeUnit

class ActionDeliveryTest {
    private val actions = ActionDelivery()

    @Test
    fun shutdownFirst() {
        val events = mutableListOf<String>()
        assertTrue(actions.retire({ events.add("detach") }) { true })
        actions.deliver { events.add("unmute") }
        actions.deliver { events.add("acknowledge") }
        assertEquals(listOf("detach", "unmute", "acknowledge"), events)
    }

    @Test
    fun pressFirst() {
        actions.deliver {
            val shutdown = CompletableFuture.supplyAsync { actions.retire({}) { error("Still delivering") } }
            assertFalse(shutdown.get(5, TimeUnit.SECONDS))
        }
        assertTrue(actions.retire({}) { true })
    }

    @Test
    fun cancelledShutdown() {
        assertFalse(actions.retire({ error("Nothing to wait for") }) { false })
        actions.deliver {}
    }
}
