// SPDX-License-Identifier: GPL-3.0
let csRows=[],csGeneration=0
window.getCSRows=()=>csRows
async function csQuery(q){
 const res=await fetch('/engine?'+new URLSearchParams({q:JSON.stringify(q)}),{headers:{'X-Lume':'1'}})
 if(!res.ok)throw Error(await res.text())
 const data=await res.json()
 if(!Array.isArray(data))throw Error(data.error||'Resposta inválida')
 return data
}
let csPage=1, csLast='',homeCache=null, nextSections=new Map()
function resetSearch(){
 if(!csLast)return
 $('csTerm').value=''
 if(!homeCache){refreshCS();return}
 csGeneration++
 csLast=''
 nextSections=homeCache.nextSections
 csPage=homeCache.page
 csRows=homeCache.rows
 $('csMore').hidden=homeCache.hideMore
 $('csList').replaceChildren(make('p','Use Consultar fontes para atualizar a lista.'))
 reportCS(merge(csRows).length+' título(s) no catálogo.',false)
 render()
}
$('search').addEventListener('input',()=>{if(!$('search').value.trim())resetSearch()})
document.querySelector('nav button').addEventListener('click',resetSearch)
for(const id of ['csLang','csType'])$(id).onchange=()=>{homeCache=null;state[id]=$(id).value;refreshCS(csLast)}
$('csMore').onclick=()=>refreshCS(csLast,csPage+1)
$('csTerm').onkeydown=e=>{if(e.key==='Enter')$('csRefresh').click()}
function populateFilter(id,items){
 const values=[...new Set(items.filter(Boolean))].sort()
 $(id).replaceChildren(new Option('Todos',''),...values.map(v=>new Option(v,v)))
 $(id).value=values.includes(state[id])?state[id]:''
}
$('csView').onclick=()=>{
 if(!csLast)return home()
 mode=0;ongoing=false;focusKey=null
 document.querySelectorAll('nav button').forEach((b,i)=>b.classList.toggle('active',i===0))
 $('search').value=csLast;$('prefs').close();render()
}
$('csCheck').onclick=()=>panel('sources')
function reportCS(message,banner=true){
 $('csStatus').textContent=message
 $('csView').hidden=!csRows.length
 $('csBanner').hidden=!banner||!message
 $('csBanner').replaceChildren(make('span',message),make('button','Ver fontes','',()=>panel('sources')))
}
async function refreshCS(term='',page=1){
 $('csMore').hidden=true
 csLast=term
 state.csRuntime='jvm';save()
 const serial=++csGeneration,root=$('csList')
 reportCS('Consultando as fontes…')
 root.replaceChildren(make('p','Consultando o CloudStream…'))
 try{
  const providers=await csQuery({op:'providers'})
  for(const c of state.clones||[]){
   const original=providers.find(p=>p.name===c.original&&p.plugin===c.plugin)
   if(original)providers.push({...original,name:c.name,cloneUrl:c.url})
  }
  if(serial!==csGeneration)return
  root.replaceChildren()
  if(!providers.length)root.append(make('p','Nenhum provedor carregado neste núcleo.'))
  populateFilter('csLang',providers.map(p=>p.lang))
  populateFilter('csType',providers.flatMap(p=>p.types||[]))
  const combined=page===1?[]:[...csRows]
  const key=c=>JSON.stringify([c.source,c.category,c.title,c.type,c.year])
  const known=new Set(combined.map(key))
  const start=combined.length
  const following=new Map()
  let consulted=0,empty=0
  providers.sort((a,b)=>Number(b.name===state.preferredSource)-Number(a.name===state.preferredSource))
  for(const p of providers){
   if(serial!==csGeneration)return
   const line=make('div','','line'),label=make('label',p.name+' · '+p.lang+' · '+(p.plugin?.endsWith('.jar')?'Windows':p.plugin||'Integrado')),box=make('input'),status=make('span')
   box.type='checkbox';box.checked=!state.muted.includes(p.name)
   box.onchange=()=>{homeCache=null;state.muted=state.muted.filter(s=>s!==p.name);if(!box.checked)state.muted.push(p.name);save();refreshCS(term)}
   label.prepend(box);line.append(label,status);root.append(line)
   const preferred=state.preferredSource===p.name
   line.append(make('button',preferred?'Remover prioridade':'Priorizar',preferred?'primary':'',()=>{
    state.preferredSource=preferred?'':p.name;save();homeCache=null;refreshCS(term)
   }))
   if(p.cloneUrl)line.append(make('button','Excluir cópia','',()=>{
    state.clones=state.clones.filter(c=>c.name!==p.name);save();refreshCS(term)
   }))
   else if(p.url?.startsWith('https://'))line.append(make('button','Clonar','',()=>{
    const name=prompt('Nome do novo provedor',p.name+' 2')?.trim()
    if(!name)return
    if(name.length>80||providers.some(a=>a.name===name))return notice('Escolha outro nome de até 80 caracteres.')
    const raw=prompt('Endereço HTTPS do provedor compatível',p.url)
    if(!raw)return
    try{
     const url=address(raw)
     state.clones??=[];state.clones.push({original:p.name,plugin:p.plugin,name,url})
     save();refreshCS(term)
    }catch(e){notice(e.message)}
   }))
   if(!box.checked)continue
   if(($('csLang').value&&p.lang!==$('csLang').value)||($('csType').value&&!p.types?.includes($('csType').value))){status.textContent='Fora do filtro';continue}
   if(page>1&&!nextSections.has(p.name)){status.textContent='Sem outras páginas';continue}
   consulted++
   status.textContent='Consultando…'
   reportCS('Consultando '+p.name+'…',!combined.length)
   try{
    const cards=await csQuery({op:term?'search':'home',id:p.id,term,page,sections:page>1?nextSections.get(p.name):undefined,cloneUrl:p.cloneUrl,cloneName:p.name})

    if(serial!==csGeneration)return
    const sections=[...new Set(cards.filter(c=>c.more).map(c=>c.section))]
    if(sections.length)following.set(p.name,sections)
    const newRows=cards.filter(c=>!$('csType').value||c.type===$('csType').value).map(c=>({...c,poster:/^https:\/\//i.test(c.poster)?c.poster:''}))
    status.textContent=newRows.length?newRows.length+' itens':term?'Sem resultados para a busca':cards.length?'Nenhum título no filtro':'A fonte não enviou títulos. Tente uma busca ou outra fonte.'
    if(!newRows.length)empty++
    for(const c of newRows)if(!known.has(key(c))){known.add(key(c));combined.push(c)}
    if(newRows.length){csRows=combined;render()}
   }catch(e){empty++;status.textContent='Falha na consulta · '+e.message}
  }
  if(serial===csGeneration){csPage=page
   nextSections=following
   $('csMore').hidden=!following.size||combined.length===start
   if(!term)homeCache={rows:combined,page,nextSections,hideMore:$('csMore').hidden}
   csRows=combined;render()
   const count=merge(combined).length
   if(!providers.length){
    const installed=await packages()
    if(serial===csGeneration)reportCS(installed.some(p=>p.enabled)?'Nenhum provedor de catálogo carregado. Confira as extensões instaladas.':'')
   }else if(!consulted)reportCS('Nenhuma fonte ativa para os filtros selecionados.')
   else if(!count)reportCS(term?'Nenhum resultado nas fontes.':'As fontes consultadas não retornaram títulos. Confira os detalhes em Fontes.')
   else reportCS(count+' título(s) no catálogo.'+(empty?' Fontes sem resultados nesta consulta: '+empty:''),false)
  }
 }catch(e){if(serial===csGeneration){root.replaceChildren(make('p',e.message));reportCS('Falha ao consultar as fontes. '+e.message)}}
}
$('csRefresh').onclick=()=>refreshCS($('csTerm').value.trim())
async function resolveCS(rows,op){
 const results=await Promise.allSettled(rows.map(r=>r.cs||r.resolve?csQuery({op,ref:r.url}):[r]))
 return results.flatMap((x,i)=>x.status==='fulfilled'?x.value.map(v=>({...v,provider:rows[i].provider||rows[i].source,audio:v.audio||rows[i].audio||''})):[]).filter(r=>!r.web&&(op==='detail'||/^https?:\/\//i.test(r.url)||r.local))
}
async function openCS(j){
 stop()
 const id=token
 player.hidden=false;windowed=!state.autoFull
 if(state.autoFull)full()
 wake();$('heading').textContent=j.title;$('screen').replaceChildren();$('info').textContent='Consultando episódios…'
 $('source').replaceChildren();$('next').disabled=true;$('episode').hidden=true
 const rows=await resolveCS([...j.parts.values()].flat(),'detail')
 if(id!==token)return
 if(!rows.length){$('info').textContent='Nenhuma fonte retornou episódios ou filme.';return}
 if(rows.some(r=>r.episode!=null||r.season!=null)){
  leave()
  return showSeries(j,rows)
 }
 const parts=new Map()
 for(const row of rows){
  const n=partNumber(row)
  if(!parts.has(n))parts.set(n,[])
  parts.get(n).push(row)
 }
 play({...j,parts},true)
}
if(nativeLume){
 const initial=csGeneration
 packages().then(list=>{
  if(initial===csGeneration&&list.some(p=>p.enabled))refreshCS()
 }).catch(e=>reportCS('Falha ao verificar as extensões. '+e.message))
}

$('search').addEventListener('keydown',e=>{
 if(e.key==='Enter'&&nativeLume){$('csTerm').value=$('search').value;refreshCS($('search').value.trim())}
})
async function packages(op='',id='',body){
 const opts={headers:{'X-Lume':'1'}}
 if(op){opts.method='POST';opts.headers['X-Lume-Confirm']='trusted';opts.body=body}
 const res=await fetch('/plugins?'+new URLSearchParams({op,id}),opts)
 if(!res.ok)throw Error(await res.text())
 return res.json()
}
let installedGeneration=0
async function showInstalled(){
 const generation=++installedGeneration
 const root=$('installed')
 if(!nativeLume)return
 try{
  const installed=await packages()
  if(generation!==installedGeneration)return
  root.replaceChildren()
  if(!installed.length)root.append(make('p','Nenhuma extensão instalada no Windows.'))
  const diagnostics=installed.length?await csQuery({op:'errors'},'jvm'):[]
  const providers=installed.length?await csQuery({op:'providers'},'jvm'):[]
  if(generation!==installedGeneration)return
  for(const p of installed){
   const box=make('article'),line=make('div','','line'),file=p.id+'.jar'
   const names=providers.filter(a=>a.plugin===file).map(a=>a.name)
   const error=diagnostics.find(e=>e.file===file)
   box.append(make('b',p.name+' · v'+p.version),make('p',!p.enabled?'Desativada':error?'Falha ao carregar · '+error.error:names.join(' · ')||'Sem provedor de catálogo'),line)
   for(const [task,text] of [[p.enabled?'disable':'enable',p.enabled?'Desativar':'Ativar'],['remove','Desinstalar']]){
    line.append(make('button',text,'',()=>run(async()=>{
     if(task==='remove'&&!confirm('Desinstalar '+p.name+'?'))return 'Cancelado.'
     await packages(task,p.id)
     await reloadPackages()
     return 'Extensões atualizadas.'
    })))
   }
   root.append(box)
  }
 }catch(e){if(generation===installedGeneration)root.textContent=e.message}
}
async function reloadPackages(){
 homeCache=null;csGeneration++;csRows=[];render();$('csList').replaceChildren()
 $('csTerm').value=''
 await showInstalled()
 refreshCS()
}
async function installCS(input,metadata={}){
 const remote=typeof input==='string'
 const name=remote?address(input):input.name
 if(!confirm('Instalar ou atualizar esta extensão? Ela poderá executar código com as permissões do seu usuário. Continue apenas se confiar na origem.\n\n'+name))return 'Instalação cancelada.'
 let file=input
 if(remote){
  const res=await fetch(name,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(30000)})
  if(!res.ok)throw Error('HTTP '+res.status)
  file=await res.blob()
 }
 if(!file.size||file.size>33554432)throw Error('O arquivo deve ter até 32 MB.')
 await verifyPackage(file,metadata)
 await packages('install','',file)
 state.csRuntime='jvm';save()
 await reloadPackages()
 return 'Extensão instalada. Acompanhe a consulta em Instaladas no Windows.'
}
$('csFile').onchange=e=>{
 const file=e.target.files[0];e.target.value=''
 if(file)run(()=>installCS(file))
}
