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
const {inspectRepo,address}=require('../repositories.js')
async function testRepos(){
 const base='https://example.org/main/repo.json'
 const data={name:'Teste',pluginLists:['plugins.json','plugins.json']}
 const plug={internalName:'Sample',url:'Sample.cs3',version:4,language:'pt-br',tvTypes:['Movie']}
 const repo=await inspectRepo(data,base,async url=>{
  assert.equal(url,'https://example.org/main/plugins.json')
  return JSON.stringify([plug,plug])
 })
 assert.equal(repo.plugins.length,1)
 assert.equal(repo.plugins[0].url,'https://example.org/main/Sample.cs3')
 assert.throws(()=>address('file:///secret'))
 await assert.rejects(inspectRepo({pluginLists:[]},base))
 console.log('Repositórios OK')
}
testRepos().catch(err=>{console.error(err);process.exitCode=1})
const versions=merge([{...a,title:'Amanhã (Dublado)'},{...a,year:null,title:'Amanhã - Legendado',url:'b'}])
assert.equal(versions.length,1)
assert.deepEqual(versions[0].parts.get(10000).map(x=>x.audio),['Dublado','Legendado'])
assert.equal(merge([a,{...a,year:1995},{...a,year:null}]).length,3)
assert.equal(merge([{...a,episode:1,season:0},{...a,episode:1,season:1}])[0].parts.size,2)
