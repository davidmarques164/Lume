// SPDX-License-Identifier: GPL-3.0
@file:OptIn(com.lagradost.cloudstream3.InternalAPI::class, com.lagradost.cloudstream3.Prerelease::class)
package lume

import com.lagradost.cloudstream3.*
import com.lagradost.cloudstream3.plugins.BasePlugin
import com.lagradost.cloudstream3.utils.*
import kotlinx.coroutines.runBlocking
import java.io.File
import java.net.URLClassLoader
import java.util.zip.ZipFile

private class Fixture(override var name:String):MainAPI() {
    override var mainUrl="https://example.org"
    override suspend fun getMainPage(page:Int,request:MainPageRequest) =
        newHomePageResponse("Teste",listOf(newMovieSearchResponse("Filme",mainUrl)))
    override suspend fun load(url:String) = newMovieLoadResponse("Filme",url,TvType.Movie,url)
    override suspend fun loadLinks(data:String,isCasting:Boolean,subtitleCallback:(SubtitleFile)->Unit,callback:(ExtractorLink)->Unit):Boolean {
        callback(newExtractorLink(name,name,"$mainUrl/video.mp4"))
        return true
    }
}
fun main(args:Array<String>) = runBlocking {
    val output=System.out
    System.setOut(System.err)
    if("--test" in args) {
        object:BasePlugin() {
            override fun load() { registerMainAPI(Fixture("A")); registerMainAPI(Fixture("B")) }
        }.load()
        check(mapper.readTree(Engine.query("""{"op":"providers"}""")).size()==2)
        for(i in 0..1) {
            var request="""{"op":"home","id":$i}"""
            for(op in listOf("detail","links","end")) {
                val row=mapper.readTree(Engine.query(request))[0]
                val url=row.get("url").asText()
                if(op=="end") check(url.endsWith("video.mp4"))
                request="""{"op":"$op","ref":"$url"}"""
            }
        }
        val server=com.sun.net.httpserver.HttpServer.create(java.net.InetSocketAddress("127.0.0.1",0),0)
        server.createContext("/") { exchange ->
            val data="""{"html":"<a href='/filmes/online/teste-10/'><h3>Teste Lume</h3><div class='info'><p>2024</p></div></a>"}""".toByteArray()
            exchange.sendResponseHeaders(200,data.size.toLong())
            exchange.responseBody.use { it.write(data) }
        }
        server.start()
        try {
            val provider=com.ninja2.redecanaishd.RedeCanaisHDProvider()
            provider.mainUrl="http://127.0.0.1:${server.address.port}"
            val plugin=object:BasePlugin(){}
            plugin.registerMainAPI(provider)
            val result=Engine.query("""{"op":"search","id":2,"term":"Teste"}""")
            check(mapper.readTree(result)[0]?.get("title")?.asText()=="Teste Lume") { result }
        } finally { server.stop(0) }
        output.println("OK")
        kotlin.system.exitProcess(0)
    } else {
        File("plugins").listFiles().orEmpty().filter { it.extension=="jar" }.sortedBy { it.name }.forEach { file ->
            runCatching {
                val cls=ZipFile(file).use { zip ->
                    mapper.readTree(zip.getInputStream(zip.getEntry("manifest.json"))).get("pluginClassName").asText()
                }
                val loader=object:URLClassLoader(arrayOf(file.toURI().toURL()),BasePlugin::class.java.classLoader) {
                    override fun loadClass(name:String,resolve:Boolean):Class<*> {
                        if(!name.startsWith(cls.substringBeforeLast('.')+".")) return super.loadClass(name,resolve)
                        synchronized(getClassLoadingLock(name)) {
                            val c=findLoadedClass(name) ?: findClass(name)
                            if(resolve) resolveClass(c)
                            return c
                        }
                    }
                }
                val plugin=loader.loadClass(cls).getDeclaredConstructor().newInstance() as BasePlugin
                plugin.filename=file.name
                plugin.load()
            }.onFailure { Engine.errors[file.name]=it.toString().take(240) }
        }
        APIHolder.initAll()
        val reader=System.`in`.bufferedReader(Charsets.UTF_8)
        while(true) {
            val line=reader.readLine() ?: break
            output.write((Engine.query(line)+"\n").toByteArray(Charsets.UTF_8))
            output.flush()
        }
    }
}
