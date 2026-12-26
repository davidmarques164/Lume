"""Exercise the bundled runtime with the two local providers from Local.kt."""
from http.client import HTTPConnection
from pathlib import Path
from urllib.parse import quote
import json

def request(path, body=None):
    conn = HTTPConnection('127.0.0.1', 17642, timeout=80)
    try:
        conn.request('GET' if body is None else 'POST', path, body, {
            'Origin': 'http://127.0.0.1:17642', 'X-Lume': '1', 'X-Lume-Confirm': 'trusted'})
        response = conn.getresponse()
        raw = response.read()
        if response.status != 200:
            raise RuntimeError(raw.decode())
        return json.loads(raw)
    finally:
        conn.close()

if request('/plugins'):
    raise RuntimeError('O teste exige uma instalação vazia')
data = Path(__file__).with_name('fixture').joinpath('duo.cs3').read_bytes()
plugin, = request('/plugins?op=install', data)
try:
    providers = request('/engine?q=' + quote('{"op":"providers"}'))
    if len(providers) != 2 or not plugin['enabled']:
        raise RuntimeError(providers)
    for provider in providers:
        rows = request('/engine?q=' + quote(json.dumps({'op':'home','id':provider['id']})))
        if not rows or rows[0]['title'] != 'Teste integrado':
            raise RuntimeError(rows)
        if rows[0]['type'] != 'TvSeries':
            raise RuntimeError('Série identificada como filme')
        parts = request('/engine?q=' + quote(json.dumps({'op':'detail','ref':rows[0]['url']})))
        if [(r['season'],r['episode']) for r in parts] != [(1,1),(1,2)]:
            raise RuntimeError(parts)
    print('Conversão e registro de dois provedores OK', providers)
finally:
    if request('/plugins?op=remove&id=' + plugin['id'], b''):
        raise RuntimeError('Erro ao remover extensão de teste')
