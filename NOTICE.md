# Créditos

Lume 0.4 é um projeto independente sob GNU GPL v3. Consulte LICENSE.

core.js adapta a enumeração TvType de MainAPI.kt e as rotinas de qualidade de utils/ExtractorApi.kt do CloudStream para JavaScript. As adaptações de 25/12/2026 usam valores numéricos, normalizam entradas textuais e dispensam dependências Android. Código original dos colaboradores do [CloudStream](https://github.com/recloudstream/cloudstream/tree/d6bd1ff21d38d8d51acee0215f308f5f2fbf520a/library/src/commonMain/kotlin/com/lagradost/cloudstream3).

hls.min.js é a distribuição do [hls.js 1.6.13](https://github.com/video-dev/hls.js/tree/v1.6.13), sob Apache 2.0. Consulte LICENSE-hls e LICENSE-Apache. O código e os scripts de geração dos exemplos estão incluídos.

A conversão local usa dex-tools 2.4.39, de ThexXTURBOXx/dex2jar, sob Apache 2.0. O script port/dex.py verifica o SHA-256 do pacote e inclui as licenças e avisos no diretório dex. O Lume implementa apenas parte das interfaces Android. A conversão não proporciona isolamento de código.
