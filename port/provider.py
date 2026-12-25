"""Prepare the pinned provider owned by the Lume repository owner for JVM."""
from pathlib import Path
from hashlib import sha256
from urllib.request import urlopen
import sys

revision = '7c46889d4e7895fdc273357970fdb23f678ba991'
url = f'https://raw.githubusercontent.com/davidmarques164/ninja2-hd/{revision}/RedeCanaisHDProvider/src/main/kotlin/com/ninja2/redecanaishd/RedeCanaisHDProvider.kt'
raw = Path(sys.argv[1]).read_bytes() if len(sys.argv)>1 else urlopen(url,timeout=30).read()
if sha256(raw).hexdigest() != 'bb19f11ead30a79a9730d945bf7f85f102b21a25ad5adfae86c57e6e9b12c941':
    raise ValueError('Revisão do provedor inesperada')
src = raw.decode().replace('import android.util.Log','').replace('import com.lagradost.cloudstream3.network.WebViewResolver','')
src = src.replace('Log.d(TAG, msg)', 'Unit')
start = src.index('    /**\n     * Byse:')
end = src.index('    /** DoodStream',start)
src = src[:start]+src[end:]
src = src.replace('resolveByse(s.url, data, s.audio, callback)', 'false // WebView disponível apenas no Android')
Path('upstream/port/src/main/kotlin/RedeCanaisHDProvider.kt').write_text(src,encoding='utf8')
