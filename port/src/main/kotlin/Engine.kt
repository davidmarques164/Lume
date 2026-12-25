// SPDX-License-Identifier: GPL-3.0
@file:OptIn(com.lagradost.cloudstream3.InternalAPI::class, com.lagradost.cloudstream3.Prerelease::class)
package lume

import com.lagradost.cloudstream3.*
import kotlinx.coroutines.*
import java.util.Collections

object Engine {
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
                "providers" -> providers.mapIndexed { i,a -> mapOf("id" to i,"name" to a.name,"lang" to a.lang,"plugin" to a.sourcePlugin?.substringAfterLast('/')) }
                "home","search" -> {
                    val api = providers[q.path("id").asInt(-1)]
                    val page = q.path("page").asInt(1).coerceIn(1,1000)
                    val cards = mutableMapOf<String,String>()
                    fun card(r: SearchResponse, category: String) = mapOf(
                        "year" to when(r) {
                            is MovieSearchResponse -> r.year
                            is TvSeriesSearchResponse -> r.year
                            is AnimeSearchResponse -> r.year
                            else -> null
                        },
                        "title" to r.name,"url" to cards.getOrPut(r.url) { ref(api,r.url) },"source" to api.name,
                        "poster" to r.posterUrl,"type" to r.type?.name,"category" to category,"cs" to true)
                    if(op=="search") api.search(q.path("term").asText(),page)?.items.orEmpty().map { card(it,"Busca") }
                    else {
                        var failure: Throwable? = null
                        val rows = api.mainPage.flatMap { p ->
                        runCatching {
                            api.getMainPage(page,MainPageRequest(p.name,p.data,p.horizontalImages))?.items.orEmpty()
                                .flatMap { group -> group.list.map { card(it,group.name) } }
                        }.getOrElse { e ->
                            if(e is CancellationException) throw e
                            failure=e
                            emptyList()
                        }
                        }
                        if(rows.isEmpty()) failure?.let { throw it }
                        rows
                    }
                }
                "detail","links" -> {
                    val (api,data) = requireNotNull(references[q.path("ref").asText()]) { "Atualize o catálogo" }
                    if(op=="detail") {
                        fun episode(d:String,s:Int?,e:Int?,audio:String="") =
                            mapOf("url" to ref(api,d),"season" to s,"episode" to e,"source" to (api.name+" "+audio).trim(),"resolve" to true)
                        when(val r=api.load(data)) {
                            is MovieLoadResponse -> listOf(episode(r.dataUrl,null,null))
                            is TvSeriesLoadResponse -> r.episodes.mapIndexed { i,e -> episode(e.data,e.season,e.episode ?: i+1) }
                            is AnimeLoadResponse -> r.episodes.flatMap { (dub,list) -> list.mapIndexed { i,e -> episode(e.data,e.season,e.episode ?: i+1,dub.name) } }
                            else -> error("Formato de título não suportado")
                        }
                    } else {
                        val links = Collections.synchronizedList(mutableListOf<Map<String,Any>>())
                        api.loadLinks(data,false,{}, { l ->
                            if(l.url.startsWith("https://") || l.url.startsWith("http://"))
                                links.add(mapOf("url" to l.url,"source" to (api.name+" · "+l.name),"quality" to l.quality,"hls" to (l.type.name=="M3U8")))
                        })
                        links
                    }
                }
                else -> error("Operação inválida")
            }
        }
        mapper.writeValueAsString(result)
    } catch(e: Throwable) { mapper.writeValueAsString(mapOf("error" to (e.message ?: "Erro na fonte"))) }
}
