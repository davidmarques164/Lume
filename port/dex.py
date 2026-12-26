"""Fetch and verify the desktop DEX translator for a local build."""
from hashlib import sha256
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile
from io import BytesIO
import sys
import time

def download(url):
    for attempt in range(5):
        try:
            with urlopen(url,timeout=90) as response:
                return response.read()
        except OSError:
            if attempt==4:
                raise
            time.sleep(2**attempt)

def prepare(target):
    url = 'https://github.com/ThexXTURBOXx/dex2jar/releases/download/2.4.39/dex-tools-2.4.39.zip'
    raw = Path(sys.argv[2]).read_bytes() if len(sys.argv)>2 else download(url)
    if sha256(raw).hexdigest()!='e969c5b5bd035265fcfb3841e189f4e98ba7289ad37b4078aec0b25d3b84908a':
        raise RuntimeError('Arquivo dex-tools inesperado')
    with ZipFile(BytesIO(raw)) as z:
        for name in z.namelist():
            rel=Path(name).relative_to('dex-tools-2.4.39')
            if '..' in rel.parts or not (str(rel) in ('LICENSE.txt','NOTICE.txt') or (rel.parent==Path('lib') and rel.suffix in ('.jar','.txt'))):
                continue
            destination = target / rel
            destination.parent.mkdir(parents=True,exist_ok=True)
            destination.write_bytes(z.read(name))
if __name__=='__main__':
    prepare(Path(sys.argv[1])/'dex')
