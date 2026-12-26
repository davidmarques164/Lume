// Adaptador Windows do catálogo Ninja2 HD. Não executa código recebido da rede.
const nativeLume=location.hostname==='127.0.0.1'&&['17642','17643','17644'].includes(location.port)
const providerName='Ninja2 HD'
const supported=p=>/RedeCanaisHDProvider/i.test(p.name)||/\/RedeCanaisHDProvider\.cs3$/i.test(p.url)
const activeProvider=()=>(state.repos||[]).some(r=>r.plugins.some(p=>supported(p)&&p.enabled))
const landing='https://www.redecanaishd.host/'
function validPage(input,episode=false){
 try{
  const u=new URL(input,landing)
  if(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&/^(www\.)?redecanaishd\.(win|center|diy|host)$/.test(u.hostname)&&(episode?/^\/episodios\/online\//:/^\/(filmes|series)\/online\//).test(u.pathname))return u.origin+u.pathname
 }catch{}
}
function parseHTML(html){
 const t=document.createElement('template');t.innerHTML=html;return t.content
}
function readCards(html){
 let rows=new Map()
 for(let a of parseHTML(html).querySelectorAll('a[href*="/online/"]')){
  let url=validPage(a.getAttribute('href'))
  if(!url)continue
  let img=a.querySelector('img'),title=(a.querySelector('h3')?.textContent||a.title||img?.alt||'').replace(/^Assistir\s+/i,'').trim()
  if(title.length<2)continue
  let poster=img?.dataset.src||img?.dataset.lazySrc||img?.getAttribute('src')||''
  let year=Number(a.querySelector('.info p')?.textContent.match(/\b(?:19|20)\d\d\b/)?.[0])||null
  let series=url.includes('/series/')
  if(!rows.has(url)||poster)rows.set(url,{title,url,year,poster:/^https:\/\//i.test(poster)?poster:'',type:series?'TvSeries':'Movie',category:series?'Séries':'Filmes',source:providerName,web:true})
 }
 return [...rows.values()]
}
async function api(op,params={}){
 if(!nativeLume)throw Error('Abra Lume.exe para usar o catálogo remoto.')
 let res=await fetch('/catalog?'+new URLSearchParams({op,...params}),{headers:{'X-Lume':'1'},signal:AbortSignal.timeout(22000)})
 if(!res.ok)throw Error('O provedor respondeu HTTP '+res.status+'.')
 let text=await res.text()
 if(/^\s*\{/.test(text)){
  let data=JSON.parse(text)
  if(data.redirect)throw Error('O site pediu redirecionamento. Abra a página no navegador.')
  return data.html||data.content||data
 }
 return text
}
function cacheRows(rows){
 if(!rows.length)throw Error('Sem títulos reconhecidos. Verifique a página no navegador.')
 let map=new Map((state.webRows||[]).map(x=>[x.url,x]))
 for(let r of rows)map.set(r.url,r)
 state.webRows=[...map.values()].slice(-1500)
 state.muted=state.muted.filter(x=>x!==providerName)
 commit()
 return rows.length+' títulos lidos. Feche o menu para ver o catálogo.'
}
async function refreshCatalog(op='home',params={}){
 let html=await api(op,params)
 if(!activeProvider())throw Error('Ative o adaptador no menu Extensões.')
 return cacheRows(readCards(html))
}
async function activate(p){
 p.enabled=true;commit()
 try{return await refreshCatalog()}catch(e){return 'Adaptador ativo. '+e.message+' Você pode importar a página salva em HTML.'}
}
function external(link,text){
 let a=make('a',text,'btn');a.href=link;a.target='_blank';a.rel='noopener noreferrer';return a
}
function providerControls(p,block){
 let line=make('div','','line')
 block.append(make('p',p.enabled?'Adaptador Windows ativo':'Adaptador Windows disponível'),line)
 if(p.enabled){
  line.append(make('button','Ver catálogo','primary',()=>home()),make('button','Sincronizar','',()=>run(()=>refreshCatalog())),make('button','Desativar','',()=>{p.enabled=false;commit()}))
  for(let kind of ['filmes','series'])line.append(make('button',kind==='filmes'?'Filmes':'Séries','',()=>run(()=>refreshCatalog('list',{kind}))))
  let query=make('input');query.placeholder='Pesquisar no provedor'
  let find=()=>run(()=>query.value.trim().length>1?refreshCatalog('search',{q:query.value.trim()}):'Digite pelo menos dois caracteres.')
  query.onkeydown=e=>{if(e.key==='Enter')find()}
  let label=make('label','Importar página HTML','btn'),f=make('input');f.type='file';f.hidden=true;f.accept='.html,.htm'
  f.onchange=()=>{let file=f.files[0];if(file)run(async()=>cacheRows(readCards(await file.text())))}
  label.append(f)
  line.append(external(landing,'Abrir site'),label,query,make('button','Pesquisar','',find))
  block.append(make('p',(state.webRows||[]).length+' itens armazenados. Se o site pedir verificação, use a extensão da pasta navegador ou salve a página de títulos pelo navegador com Ctrl+S e importe o HTML.'))
 }else line.append(make('button','Ativar e carregar','primary',()=>run(()=>activate(p))))
}
async function showPage(j){
 let target=j.url
 if(!validPage(target))return
 let d=$('details'),body=$('detailBody')
 body.replaceChildren(make('h2',j.title),external(target,'Abrir no provedor'),make('p','Carregando detalhes…'))
 d.showModal()
 try{
  let html=await api('detail',{url:target})
  if(!d.open||d.dataset.url!==target)return
  let doc=parseHTML(html),desc=doc.querySelector('.sinopse-text')?.textContent||j.description||''
  body.lastChild.textContent=desc||'Reprodução pelo player do provedor.'
  let direct=[...doc.querySelectorAll('video[src],video source[src]')].map(x=>new URL(x.getAttribute('src'),target)).filter(u=>u.protocol==='https:'&&/\.(mp4|webm|m3u8)$/i.test(u.pathname))
  if(direct.length&&j.type!=='TvSeries'){
   let sources=direct.map(u=>({...j,web:false,url:u.href}))
   body.append(make('button','Assistir no Lume','primary',()=>{d.close();play({...j,parts:new Map([[10000,sources]])})}))
  }
  let id=doc.querySelector('section.vbEpisodes')?.dataset.videoId||doc.querySelector('#view')?.dataset.videoId
  if(j.type!=='TvSeries')return
  let select=make('select'),list=make('div','','episodes')
  let pairs=new Map()
  for(let b of doc.querySelectorAll('[data-season]')){
   let s=Number(b.dataset.season),a=b.dataset.forAudio||'Dublado'
   if(s)pairs.set(s+' '+a,{season:s,audio:a})
  }
  if(!pairs.size)pairs.set('1 Dublado',{season:1,audio:'Dublado'})
  for(let key of pairs.keys())select.add(new Option('Temporada '+key,key))
  body.append(select,list)
  select.onchange=async()=>{
   let current=select.value,params=pairs.get(current)
   list.textContent='Carregando episódios…'
   let entries=[]
   try{if(id)entries=(await api('episodes',{id,...params})).episodes||[]}catch{}
   if(select.value!==current)return
   let sect=doc.querySelector('section.vbEpisodes')
   if(!entries.length&&params.season===Number(sect?.dataset.currentSeason||1)&&params.audio===(sect?.dataset.currentAudio||'Dublado'))entries=[...doc.querySelectorAll('li.vbEpisodeCard')].map(li=>({number:li.dataset.number,title:li.dataset.title,url:li.querySelector('a')?.getAttribute('href')}))
   list.replaceChildren()
   for(let x of entries)if(validPage(x.url,true))list.append(external(validPage(x.url,true),'Ep. '+x.number+'  '+(x.title||'')))
   if(!list.childElementCount)list.textContent='Consulte os episódios no provedor.'
  }
  select.onchange()
 }catch(e){if(d.dataset.url===target)body.lastChild.textContent=e.message+' Use Abrir no provedor.'}
}
if(nativeLume){
 const pulse=()=>fetch('/alive',{headers:{'X-Lume':'1'}}).catch(()=>{})
 pulse();setInterval(pulse,30000)
}
const channel=document.createElement('div');channel.hidden=true;channel.id='lume-import';document.body.append(channel)
channel.addEventListener('lume-import',()=>{
 try{
  if(!activeProvider())throw Error('Ative o Ninja2 HD em Menu → Extensões.')
  let rows=new Map()
  for(let x of JSON.parse(channel.textContent).slice(0,500)){
   let url=validPage(x.url),title=String(x.title||'').replace(/^Assistir\s+/i,'').trim().slice(0,180)
   if(!url||!title)continue
   let series=url.includes('/series/')
   let poster=/^https:\/\//i.test(x.poster)?String(x.poster).slice(0,1000):''
   if(!rows.has(url)||poster)rows.set(url,{title,url,year:Number(String(x.year).match(/\b(19|20)\d{2}\b/)?.[0])||null,poster,type:series?'TvSeries':'Movie',category:series?'Séries':'Filmes',source:providerName,web:true})
  }
  channel.textContent=cacheRows([...rows.values()]).split('.')[0]+'.'
 }catch(e){channel.textContent=e.message}
})
