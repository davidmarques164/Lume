const assert=require('node:assert/strict')
const {inspectRepo,address,lietRepoURL,verifyPackage}=require('../repositories')
const {createHash,webcrypto}=require('node:crypto')
globalThis.crypto??=webcrypto
async function test(){
 const root='https://github.com/lawlietbr/lietrepo/raw/refs/heads/main/builds/'
 const expected=lietRepoURL.replace('repo.json','plugins.json')
 const data=new Blob(['test'])
 const item={url:root+'A.cs3',name:'A',fileSize:4,fileHash:'sha256-'+createHash('sha256').update('test').digest('hex'),tvTypes:['Anime, AsianDrama']}
 const repo=await inspectRepo({name:'lietrepo',pluginLists:[root+'plugins.json']},lietRepoURL,async url=>{
  assert.equal(url,expected)
  return JSON.stringify([item,item])
 })
 assert.equal(repo.plugins.length,1)
 const p=repo.plugins[0]
 assert.equal(p.url,address(item.url))
 assert.deepEqual(p.types,['Anime','AsianDrama'])
 await verifyPackage(data,p)
 await assert.rejects(verifyPackage(new Blob(['abcd']),p),/SHA-256/)
 await assert.rejects(verifyPackage(new Blob(['a']),p),/Tamanho/)
 console.log('LietRepo OK')
}
test().catch(e=>{console.error(e);process.exitCode=1})
