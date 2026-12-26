// SPDX-License-Identifier: GPL-3.0
package com.lagradost.cloudstream3.network

import com.lagradost.cloudstream3.mapper
import com.fasterxml.jackson.databind.JsonNode
import okhttp3.Request
import java.io.File
import java.net.URI
import java.net.http.*
import java.time.Duration
import java.nio.file.Files
import java.util.concurrent.*
import kotlinx.coroutines.*

/** A fresh browser profile per request. Never attaches to an existing browser. */
internal object DesktopBrowser {
    private fun executable():File {
        val roots=listOfNotNull(System.getenv("ProgramFiles"),System.getenv("ProgramFiles(x86)"),System.getenv("LOCALAPPDATA"))
        return roots.flatMap { root -> listOf(File(root,"Microsoft/Edge/Application/msedge.exe"),File(root,"Google/Chrome/Application/chrome.exe")) }
            .firstOrNull{it.isFile} ?: error("Edge ou Chrome não encontrado")
    }
    private class Events: WebSocket.Listener {
        val queue=ArrayBlockingQueue<JsonNode>(256)
        private val buffer=StringBuilder()
        override fun onText(socket:WebSocket, data:CharSequence,last:Boolean):CompletionStage<*>? {
            if(buffer.length+data.length>4_000_000) {socket.abort();return null}
            buffer.append(data)
            if(last){
                val node=mapper.readTree(buffer.toString())
                buffer.setLength(0)
                if(node.path("method").asText() in setOf("Network.requestWillBeSent","Page.loadEventFired")||node.has("id"))queue.offer(node)
            }
            socket.request(1)
            return null
        }
    }
    suspend fun resolve(request:Request,match:Regex,extra:List<Regex>,timeout:Long,script:String?,result:((String)->Unit)?,callback:(Request)->Boolean):Pair<Request?,List<Request>> = withContext(Dispatchers.IO) {
        require(request.method=="GET")
        val profile=Files.createTempDirectory("lume-render").toFile()
        var process:Process?=null
        var socket:WebSocket?=null
        val found=mutableListOf<Request>()
        var primary:Request?=null
        try{
            val command=listOf(executable().absolutePath,"--headless","--no-first-run","--disable-extensions","--disable-sync","--remote-debugging-address=127.0.0.1","--remote-debugging-port=0","--user-data-dir="+profile.absolutePath,"about:blank")
            val browser=ProcessBuilder(command).redirectError(ProcessBuilder.Redirect.DISCARD).redirectOutput(ProcessBuilder.Redirect.DISCARD).start()
            process=browser
            withTimeoutOrNull(timeout.coerceIn(1000,25000)){
                val portFile=File(profile,"DevToolsActivePort")
                while(!portFile.exists()||portFile.length()==0L){check(browser.isAlive);delay(60)}
                val port=portFile.readLines().first().toInt()
                val client=HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(3)).build()
                val target=HttpRequest.newBuilder(URI("http://127.0.0.1:$port/json/list")).timeout(Duration.ofSeconds(3)).build()
                val page=mapper.readTree(client.send(target,HttpResponse.BodyHandlers.ofString()).body()).first{it.path("type").asText()=="page"}
                val uri=URI(page["webSocketDebuggerUrl"].asText())
                require(uri.scheme=="ws" && uri.host=="127.0.0.1" && uri.port==port)
                val events=Events()
                val ws=client.newWebSocketBuilder().buildAsync(uri,events).get(4,TimeUnit.SECONDS)
                socket=ws
                var seq=0
                fun send(method:String,params:Map<String,Any> = emptyMap()):Int{
                    val id=++seq
                    ws.sendText(mapper.writeValueAsString(mapOf("id" to id,"method" to method,"params" to params)),true).get(2,TimeUnit.SECONDS)
                    return id
                }
                send("Network.enable")
                send("Page.enable")
                val navigation=send("Page.navigate",mapOf("url" to request.url.toString()))
                var scriptId=-1
                var navigated=false
                while(isActive){
                    val event=events.queue.poll()
                    if(event==null){delay(25);continue}
                    val id=event.path("id").asInt(-2)
                    if(id==navigation)navigated=true
                    if(id==scriptId)result?.invoke(event.path("result").path("result").path("value").toString())
                    when(event.path("method").asText()){
                        "Page.loadEventFired" -> if(navigated && script!=null && scriptId<0)
                            scriptId=send("Runtime.evaluate",mapOf("expression" to script,"returnByValue" to true))
                        "Network.requestWillBeSent" -> {
                            val url=event.path("params").path("request").path("url").asText()
                            if(!url.startsWith("https://")&&!url.startsWith("http://"))continue
                            val first=match.containsMatchIn(url)
                            val other=extra.any{it.containsMatchIn(url)}
                            if(!first&&!other)continue
                            val link=Request.Builder().url(url).build()
                            if(other)found.add(link)
                            if(first)primary=link
                            if(callback(link)||first)break
                        }
                    }
                }
            }
            primary to found
        }finally{
            socket?.abort()
            process?.let { p -> p.descendants().forEach { it.destroy() };p.destroy();if(!p.waitFor(1,TimeUnit.SECONDS))p.destroyForcibly() }
            profile.deleteRecursively()
        }
    }
}
