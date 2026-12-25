// SPDX-License-Identifier: GPL-3.0
package lume

import android.net.LocalServerSocket
import kotlin.concurrent.thread
import kotlinx.coroutines.runBlocking

object LumeSocket {
    private val started = java.util.concurrent.atomic.AtomicBoolean()
    fun start() {
        if (!started.compareAndSet(false,true)) return
        thread(name="LumeADB",isDaemon=true) {
            try {
                val socket = LocalServerSocket("lume.cloudstream.debug")
                while(true) {
                    val client=socket.accept()
                    thread(isDaemon=true) {
                        runCatching {
                            client.use {
                                // Only adbd (shell or root) may use the bridge.
                                if (it.peerCredentials.uid !in setOf(2000,0)) return@use
                                it.soTimeout=5000
                                val request=it.inputStream.bufferedReader().readLine() ?: return@use
                                if(request.length>8192) return@use
                                val answer=runBlocking { Engine.query(request) }
                                it.outputStream.write((answer+"\n").toByteArray())
                            }
                        }
                    }
                }
            } finally { started.set(false) }
        }
    }
}
