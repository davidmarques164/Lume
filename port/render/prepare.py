from pathlib import Path
from shutil import copyfile
import sys
root=Path(sys.argv[1])
p=root/'library/src/jvmMain/kotlin/com/lagradost/cloudstream3/network/WebViewResolver.jvm.kt'
src=p.read_text(encoding="utf-8")
if 'DesktopBrowser.resolve' not in src:
    assert 'TODO("Not yet implemented")' in src
    for field in ['interceptUrl','additionalUrls','timeout','script','scriptCallback']:
        src=src.replace('\n    '+field+':','\n    private val '+field+':',1)
    src=src.replace('TODO("Not yet implemented")','return DesktopBrowser.resolve(request,interceptUrl,additionalUrls,timeout,script,scriptCallback,requestCallBack)')
    src=src.replace('return chain.proceed(request)','val matched=kotlinx.coroutines.runBlocking { resolveUsingWebView(request).first }\n        return chain.proceed(matched ?: request)')
    p.write_text(src,encoding="utf-8")
copyfile(Path(__file__).with_name('Browser.kt'),p.with_name('Browser.kt'))
