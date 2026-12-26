package lume.fixture

import com.lagradost.cloudstream3.*
import com.lagradost.cloudstream3.plugins.BasePlugin
import com.lagradost.cloudstream3.utils.*

class Duo:BasePlugin(){
    override fun load(){
        registerMainAPI(Station("Indisponível"))
        registerMainAPI(Station("Local"))
    }
}
class Station(override var name:String):MainAPI(){
    override var mainUrl="http://127.0.0.1:17642"
    override var lang="pt-br"
    override val hasMainPage=true
    override val supportedTypes=setOf(TvType.TvSeries)
    override suspend fun getMainPage(page:Int,request:MainPageRequest)=newHomePageResponse("Séries",search("Teste"))
    override suspend fun search(query:String)=listOf(newMovieSearchResponse("Teste integrado",mainUrl,TvType.TvSeries){year=2026})
    override suspend fun load(url:String)=newTvSeriesLoadResponse("Teste integrado",url,TvType.TvSeries,(1..2).map{ n -> newEpisode("$mainUrl/media/$n.mp4",{episode=n;season=1}) })
    override suspend fun loadLinks(data:String,isCasting:Boolean,subtitleCallback:(SubtitleFile)->Unit,callback:(ExtractorLink)->Unit):Boolean {
        val link=if(name=="Local")data else "$mainUrl/media/missing.mp4"
        callback(newExtractorLink(name,name,link))
        return true
    }
}
