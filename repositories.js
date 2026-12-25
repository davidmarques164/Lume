function address(value,base){
 let u=new URL(value,base)
 if(u.hostname==='github.com') {
  let parts=u.pathname.split('/')
  if(parts[3]==='blob'||parts[3]==='raw'){parts.splice(3,1);u.hostname='raw.githubusercontent.com';u.pathname=parts.join('/')}
 }
 if(u.protocol!=='https:'||u.username||u.password)throw Error('Use um endereço HTTPS válido.')
 return u.href
}
async function readRemote(url){
 const r=await fetch(url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)})
 if(!r.ok)throw Error('HTTP '+r.status+' em '+new URL(url).hostname)
 const raw=await r.text()
 if(raw.length>5000000)throw Error('Lista muito grande.')
 return raw.replace(/^\uFEFF/,'')
}
async function inspectRepo(data,url,read=readRemote){
 let direct=Array.isArray(data)
 if(!direct&&!Array.isArray(data?.pluginLists))throw Error('JSON sem pluginLists.')
 let lists=direct?[url]:[...new Set(data.pluginLists)]
 if(!lists.length||lists.length>40)throw Error('Quantidade de listas inválida.')
 let plugins=[],warnings=[]
 for(let ref of lists){
  try{
   let base=direct?url:address(ref,url||undefined)
   let values=direct?data:JSON.parse(await read(base))
   if(!Array.isArray(values))throw Error('Lista inválida')
   for(let p of values){
    if(!p||typeof p.url!=='string'||!(p.internalName||p.name))continue
    let link=address(p.url,base||undefined)
    if(!plugins.some(x=>x.url===link))plugins.push({name:String(p.name||p.internalName),version:String(p.version??'?'),language:String(p.language||''),url:link,types:Array.isArray(p.tvTypes)?p.tvTypes.map(String):[],description:String(p.description||'')})
   }
  }catch(e){warnings.push(e.message)}
 }
 if(!plugins.length)throw Error('Nenhuma extensão encontrada. '+warnings.join(' '))
 return {name:String(data.name||'Lista de extensões'),url,plugins,warnings}
}
if(typeof module!=='undefined')module.exports={inspectRepo,address}
