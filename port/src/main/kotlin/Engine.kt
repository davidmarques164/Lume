// SPDX-License-Identifier: GPL-3.0
@file:OptIn(com.lagradost.cloudstream3.InternalAPI::class, com.lagradost.cloudstream3.Prerelease::class)
package lume

import com.lagradost.cloudstream3.*
import kotlinx.coroutines.*
import java.util.Collections

object Engine {
    val errors=mutableMapOf<String,String>()
    private val references = Collections.synchronizedMap(object : LinkedHashMap<String, Pair<MainAPI,String>>() {
        override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, Pair<MainAPI,String>>?) = size > 30000
    })
    private fun ref(api: MainAPI, data: String): String =
        java.util.UUID.randomUUID().toString().also { references[it] = api to data }

    suspend fun query(input: String): String = try {
        val q = mapper.readTree(input)
        val providers = APIHolder.allProviders.withLock { APIHolder.allProviders.toList() }
        val op = q.path("op").asText()
        val result: Any = withTimeout(30000) {
            when(op) {
                "errors" -> errors.map { mapOf("file" to it.key,"error" to it.value) }
                "providers" -> providers.mapIndexed { i,a -> mapOf("id" to i,"name" to a.name,"lang" to a.lang,"url" to a.mainUrl,"types" to a.supportedTypes.map { it.name },"plugin" to a.sourcePlugin?.substringAfterLast('/')) }
                "home","search" -> {
                    val original = providers[q.path("id").asInt(-1)]
                    val api = if (q.hasNonNull("cloneUrl")) {
                        val uri=java.net.URI(q.path("cloneUrl").asText())
                        require(uri.scheme=="https" && uri.host!=null && uri.userInfo==null)
                        original.javaClass.getDeclaredConstructor().newInstance().apply {
                            sourcePlugin=original.sourcePlugin
                            name=q.path("cloneName").asText().take(80)
                            mainUrl=uri.toString().trimEnd('/')
                            lang=original.lang
                        }
                    } else original
                    val page = q.path("page").asInt(1).coerceIn(1,1000)
                    val cards = java.util.concurrent.ConcurrentHashMap<String,String>()
                    fun card(r: SearchResponse, category: String, more:Boolean, section:Int) = mapOf(
                        "more" to more, "section" to section,
                        "year" to when(r) {
                            is MovieSearchResponse -> r.year
                            is TvSeriesSearchResponse -> r.year
                            is AnimeSearchResponse -> r.year
                            else -> null
                        },
                        "title" to r.name,"url" to cards.computeIfAbsent(r.url) { ref(api,it) },"source" to api.name,
                        "poster" to r.posterUrl,"type" to r.type?.name,"category" to category,"cs" to true)
                    if(op=="search") api.search(q.path("term").asText(),page)?.let { result ->
                        result.items.map { card(it,"Busca",result.hasNext,0) }
                    }.orEmpty()
                    else {
                        val failures=Collections.synchronizedList(mutableListOf<Throwable>())
                        suspend fun fetch(p:MainPageData,section:Int):List<Map<String,Any?>> {
                            return try {
                                val timeout=api.getMainPageTimeoutMs?.coerceIn(1000L,22000L) ?: 10000L
                                val groups=withTimeoutOrNull(timeout) {
                                    api.getMainPage(page, MainPageRequest(p.name,p.data,p.horizontalImages))?.let { groups ->
                                        groups.items.flatMap { group -> group.list.map { card(it,group.name,groups.hasNext,section) } }
                                    }.orEmpty()
                                } ?: error("Tempo esgotado em ${p.name}")
                                groups
                            } catch(e:Throwable) {
                                if(e is CancellationException) throw e
                                failures.add(e)
                                emptyList()
                            }
                        }
                        val rows=mutableListOf<Map<String,Any?>>()
                        val start=System.nanoTime()
                        val delayMs=if(page==1)api.sequentialMainPageDelay else api.sequentialMainPageScrollDelay
                        val sections=q.path("sections").map { it.asInt(-1) }.toSet()
                        val selected=api.mainPage.ifEmpty { listOf(MainPageData("", "", false)) }.withIndex()
                            .filter { page==1 || sections.isEmpty() || it.index in sections }
                        for(batch in selected.chunked(if(api.sequentialMainPage)1 else 3)){
                            if(System.nanoTime()-start>16_000_000_000L)break
                            if(api.sequentialMainPage && batch.first()!=selected.first())delay(delayMs)
                            rows.addAll(coroutineScope { batch.map { p -> async(Dispatchers.IO){fetch(p.value,p.index)} }.awaitAll().flatten() })
                        }
                        if(rows.isEmpty())failures.firstOrNull()?.let { throw it }
                        rows
                    }
                }
                "detail","links" -> {
                    val (api,data) = requireNotNull(references[q.path("ref").asText()]) { "Atualize o catálogo" }
                    if(op=="detail") {
                        fun episode(d:String,s:Int?,e:Int?,audio:String="",info:Episode?=null) =
                            mapOf("url" to ref(api,d),"season" to s,"episode" to e,"episodeName" to info?.name,"description" to info?.description,"thumbnail" to info?.posterUrl,"minutes" to info?.runTime,"audio" to audio,"source" to api.name.trim(),"resolve" to true)
                        when(val r=api.load(data)) {
                            is LiveStreamLoadResponse -> listOf(episode(r.dataUrl,null,null))
                            is MovieLoadResponse -> listOf(episode(r.dataUrl,null,null))
                            is TvSeriesLoadResponse -> r.episodes.mapIndexed { i,e -> episode(e.data,e.season,e.episode ?: i+1,info=e) }
                            is AnimeLoadResponse -> r.episodes.flatMap { (dub,list) -> list.mapIndexed { i,e -> episode(e.data,e.season,e.episode ?: i+1,when(dub){ DubStatus.Dubbed -> "Dublado"; DubStatus.Subbed -> "Legendado"; else -> "" },e) } }
                            else -> error("Formato de título não suportado")
                        }
                    } else {
                        val subs = Collections.synchronizedList(mutableListOf<Map<String,String>>())
                        val links = Collections.synchronizedList(mutableListOf<Map<String,Any>>())
                        api.loadLinks(data,false,{ sub -> if(sub.url.startsWith("https://"))subs.add(mapOf("lang" to sub.lang, "url" to sub.url)) }, { l ->
                            if(l.url.startsWith("https://") || l.url.startsWith("http://"))
                                links.add(mapOf("url" to l.url,"source" to (api.name+" · "+l.name),"quality" to l.quality,"hls" to (l.type.name=="M3U8")))
                        })
                        links.map { it + ("subtitles" to subs.toList()) }
                    }
                }
                else -> error("Operação inválida")
            }
        }
        mapper.writeValueAsString(result)
    } catch(e: Throwable) { mapper.writeValueAsString(mapOf("error" to (e.message ?: "Erro na fonte"))) }
}
