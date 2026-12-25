const {merge,parseList,quality}=require('../core.js'),assert=require('node:assert/strict')
const a={title:'Amanhã',year:2026,url:'https://example.org/a.mp4'}
const b={...a,title:'AMANHA',url:'https://example.org/b.mp4'}
const list=merge([a,b,a,{...a,year:1999},{...a,type:'TvSeries',episode:1},{...b,type:'TvSeries',episode:2}])
assert.equal(list.length,3)
assert.equal(list[0].parts.get(10000).length,2)
assert.equal(list[2].parts.size,2)
assert.equal(parseList('#EXTM3U\n#EXTINF:-1 group-title="TV",Programa\nhttps://example.org/t.m3u8','Teste')[0].category,'TV')
assert.equal(quality('4K'),2160)
assert.throws(()=>parseList('[{"title":"x","url":"javascript:alert()"}]','X'))
console.log("OK")
