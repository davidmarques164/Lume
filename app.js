const $=id=>document.getElementById(id)
const make=(tag,text,cls,fn)=>{let e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;if(fn)e.onclick=fn;return e}
let state={rows:[],fav:[],seen:{},demo:true},local=[],mode=0,focusKey,ongoing=false
let profile='main',profiles=[{id:'main',name:'Principal'}]
try{
 const stored=JSON.parse(localStorage.lumeProfiles||'[]')
 if(Array.isArray(stored)&&stored.some(p=>p.id==='main'))profiles=stored
 profile=profiles.find(p=>p.id===localStorage.lumeActive)?.id||'main'
}catch{}
const storeKey=profile==='main'?'lume2':'lume2.'+profile
try{Object.assign(state,JSON.parse(localStorage[storeKey]||'{}'))}catch{}
let backupDue=0
function save(){try{
 localStorage[storeKey]=JSON.stringify(state)
 if(state.autoBackup&&Date.now()>=backupDue){
  const key=storeKey+'.backup',prior=JSON.parse(localStorage.getItem(key)||'null')
  backupDue=(prior?.time||0)+86400000
  if(Date.now()>=backupDue){
   const time=Date.now();backupDue=time+86400000
   try{localStorage.setItem(key,JSON.stringify({time,state}))}catch{$('msg').textContent='Sem espaço para a cópia diária. Exporte a biblioteca.'}
  }
 }
}catch{$('msg').textContent='Não foi possível salvar as preferências.'}}
const samples=['Horizonte solar','Mundos infinitos','Maré de vidro','Órbita violeta'].map((title,i)=>({title,id:'lume-'+i,category:'Cinema abstrato',source:'Arquivo local',poster:'media/'+(i+1)+'.jpg',url:'media/'+(i+1)+'.mp4',quality:540,year:2026,sample:true}))
samples.unshift({...samples[0],source:'Teste de falha',url:'media/ausente.mp4'})
const summaries=[
 'Luz e sombra giram em torno de um sol em brasa.',
 'Uma viagem pelas formas que se repetem até o infinito.',
 'Ondas de azul e verde atravessam uma paisagem de luz.',
 'Rastros de violeta e rosa traçam uma órbita em movimento.'
]
function cover(e,item,shade){
 let art=make('div','','art')
 if(item.sample&&typeof item.id==='string'){
  let id=Number(item.id.slice(5))
  art.classList.add('sample')
  art.style.backgroundImage='url(media/posters.png)'
  art.style.backgroundSize='202% 202%'
  art.style.backgroundPosition=(id%2?'99.7%':'0.3%')+' '+(id>1?'99.7%':'0.3%')
 }else if(item.poster)art.style.backgroundImage='url('+JSON.stringify(item.poster)+')'
 else{
  let hue=[...item.title].reduce((v,c)=>(v*31+c.charCodeAt(0))%360,0)
  art.style.backgroundImage='radial-gradient(ellipse at 75% 45%,hsl('+hue+' 58% 44%),#11131c 80%)'
 }
 e.append(art)
}
window.addEventListener('scroll',()=>document.querySelector('header').classList.toggle('scrolled',scrollY>30))
let shelfObservers=[]
function progressFor(key,n){
 const entry=state.seen[key]
 return entry?.part===n?entry:entry?.episodes?.[n]
}
function rememberCard(j){
 if(!j.cs||j.savedOnly)return
 state.cards??={}
 const {title,type,year,poster,category,source,key}=j
 state.cards[key]={title,type,year,poster,category,source,key}
}
function saveProgress(duration,done=false){
 const previous=state.seen[item.key]
 const episodes=previous?.episodes||{}
 if(previous?.part!=null&&!episodes[previous.part]){
  const {pos,time,duration}=previous
  episodes[previous.part]={pos,time,duration}
 }
 const record={pos,part,time:Date.now(),duration,done}
 episodes[part]=record
 if(!state.cards?.[item.key])rememberCard(item)
 state.seen[item.key]={...record,episodes}
 save()
}
function savedCards(list){
 const present=new Set(list.map(x=>x.key))
 for(const [key,c] of Object.entries(state.cards||{})){
  if(!c||typeof c.title!=='string'||present.has(key)||!(state.seen[key]||state.fav.includes(key)))continue
  list.push({key,title:c.title,year:c.year,type:c.type,poster:/^https:\/\//i.test(c.poster)?c.poster:'',cs:true,savedOnly:true,parts:new Map(),genres:new Set([c.category||'Biblioteca'])})
 }
}
async function restoreCard(j){
 const d=$('details'),body=$('detailBody'),heading=make('h2',j.title)
 body.replaceChildren(heading,make('p','Buscando nas fontes ativas…'));d.dataset.url='';d.showModal()
 try{
  const providers=await csQuery({op:'providers'}),rows=[]
  for(const p of providers){
   if(!d.open||body.firstChild!==heading)return
   if(state.muted.includes(p.name))continue
   try{
    const found=await csQuery({op:'search',id:p.id,term:j.title,page:1})
    for(const r of found)if(norm(titleInfo(r).title)===norm(j.title)&&r.type===j.type&&(!j.year||!r.year||String(j.year)===String(r.year)))rows.push({...r,year:j.year||r.year})
   }catch{}
  }
  if(!d.open||body.firstChild!==heading)return
  const matches=merge(rows)
  if(matches.length!==1)throw Error(matches.length?'Há obras com o mesmo nome. Use a busca para selecionar o ano.':'Título indisponível nas fontes ativas.')
  body.lastChild.remove()
  const restored={...matches[0],key:j.key}
  if(isSeries(restored))return showSeries(restored)
  body.append(make('button','Assistir','primary',()=>{d.close();play(restored)}))
 }catch(e){if(d.open&&body.firstChild===heading)body.lastChild.textContent=e.message}
}
function render(){
 for(const observer of shelfObservers)observer.disconnect()
 shelfObservers=[]
 usePrefs()
 let list=merge([...state.rows.filter(r=>!state.muted?.includes(r.source)),...local,...(window.getCSRows?.()||[]),...(activeProvider()?(state.webRows||[]).filter(r=>validPage(r.url)):[]),...(state.demo?samples:[])])
 if(mode)savedCards(list)
 let term=norm($('search').value)
 list=list.filter(j=>norm([j.title,...j.genres].join(' ')).includes(term)&&(!mode||(mode===1?(ongoing?state.seen[j.key]?.pos:state.fav.includes(j.key)):state.seen[j.key])))
 $('library').hidden=mode!==1;$('favs').classList.toggle('primary',!ongoing);$('progress').classList.toggle('primary',ongoing)
 if(mode===1&&$('kind').value)list=list.filter(j=>(j.type||'Movie')===$('kind').value)
 if(mode===2||mode===1&&ongoing)list.sort((a,b)=>state.seen[b.key].time-state.seen[a.key].time)
 let hero=$('hero'),cat=$('catalog')
 hero.replaceChildren();cat.replaceChildren()
 $('demo').textContent=state.demo?'Ocultar exemplos':'Mostrar exemplos'
 let j=list.find(x=>x.key===focusKey)||list[0]
 if(!j){hero.append(make('h2',mode||term?'Nenhum título encontrado':'Sua biblioteca está vazia'),make('button','Adicionar fontes','primary',()=>panel('sources')));return}
 cover(hero,j,true)
 let desc=[...j.genres].join(' · '), seen=state.seen[j.key]
 let heading=make('h1',j.sample?j.title.replace(' ','\n'):j.title,j.sample?'sample':'')
 hero.append(make('small',j.sample?'Cinema abstrato  ·  2026  ·  12 s':[desc,j.year].filter(Boolean).join('  ·  ')),heading)
 let summary=j.sample?summaries[Number(j.id.slice(5))]+' Curta experimental sem áudio.':j.description
 if(summary)hero.append(make('p',summary))
 let line=make('div','','line'),fav=state.fav.includes(j.key)
 line.append(make('button',isSeries(j)?'Ver episódios':j.web?'Ver detalhes':seen?.pos&&state.resume?'Continuar':'Assistir','primary',()=>chooseTitle(j)),make('button',fav?'✓  Na minha lista':'+  Minha lista','',()=>{if(!fav)rememberCard(j);state.fav=fav?state.fav.filter(v=>v!==j.key):[...state.fav,j.key];save();render()}))
 let web=[...j.parts.values()].flat().find(r=>r.web)
 if(web&&!j.web&&validPage(web.url))line.append(external(web.url,'Abrir no provedor'))
 hero.append(line)
 if(list.length>1){
  let dots=make('div','','dots')
  for(let x of list.slice(0,5)){
   let dot=make('button','',j===x?'on':'',()=>{focusKey=x.key;render()})
   dot.setAttribute('aria-label',x.title);dots.append(dot)
  }
  hero.append(dots)
 }
 let groups=new Map()
 for(let item of list){
  let category=mode===2?'Assistidos':mode===1?(ongoing?'Continuar assistindo':'Minha lista'):term?'Resultados':[...item.genres][0]
  if(!groups.has(category))groups.set(category,[])
  groups.get(category).push(item)
 }
 for(let [name,items] of groups){
  let row=make('div','','shelf'),head=make('div','','rowhead')
  head.append(make('h2',name));cat.append(head,row)
  for(let dir of [-1,1]){
   let arrow=make('button',dir<0?'‹':'›','',()=>row.scrollBy({left:dir*row.clientWidth*.85,behavior:'smooth'}))
   arrow.setAttribute('aria-label',dir<0?'Anteriores':'Próximos');head.append(arrow)
  }
  const observer=new ResizeObserver(()=>{for(let b of head.querySelectorAll('button'))b.hidden=row.scrollWidth<=row.clientWidth})
  observer.observe(row);shelfObservers.push(observer)
  for(let item of items){
   let tile=make('button','','tile',()=>{if(isSeries(item))return chooseTitle(item);focusKey=item.key;render();window.scrollTo(0,0)})
   let art=tile;cover(tile,item,false)
   let n=item.parts.size,k=[...item.parts.values()][0]?.length||0
   if(state.tileInfo!==false&&!item.savedOnly)art.append(make('span',n>1?n+' episódios':k===1?'1 fonte':k+' fontes'))
   let s=state.seen[item.key]
   if(s?.pos&&s.duration){let bar=make('progress');bar.value=s.pos/s.duration;art.append(bar)}
   tile.append(make('b',item.title));row.append(tile)
  }
 }
}
document.querySelectorAll('nav button').forEach((b,i)=>b.onclick=()=>{document.querySelector('nav .active').classList.remove('active');b.classList.add('active');mode=i;ongoing=false;focusKey=null;$('search').value='';render()})
$('search').oninput=render
$('open').onclick=()=>{$('msg').textContent='';$('prefs').showModal()}
function home(){document.querySelector('nav button').click();$('prefs').close();save()}
$('demo').onclick=()=>{state.demo=!state.demo;home()}
$('clear').onclick=()=>{if(confirm('Remover todas as fontes importadas? Os arquivos originais permanecem no disco.')){local.forEach(r=>URL.revokeObjectURL(r.url));local=[];state.rows=[];state.muted=[];home()}}
let video,hls,token=0,timer,item,part,options,index,pos=0,attempted,caption
$('pip').onclick=async()=>{
 const v=video
 if(!v)return
 try{
  if(document.pictureInPictureElement===v)await document.exitPictureInPicture()
  else await v.requestPictureInPicture()
 }catch{if(video===v)$('info').textContent='Janela flutuante indisponível para este vídeo.'}
}
function stop(){
 $('pip').hidden=true
 $('onlineFiles').hidden=true
 resetSubtitle();token++;clearTimeout(timer)
 if(hls){hls.destroy();hls=null}
 if(video){video.pause();video.removeAttribute('src');video.load();video.remove();video=null}
}
function isSeries(j){
 return ['TvSeries','Anime','AsianDrama','Cartoon','OVA'].includes(j.type)||[...j.parts.values()].some(group=>group.some(r=>r.episode!=null))
}
function chooseTitle(j){
 if(j.savedOnly)return restoreCard(j)
 if(j.web){$('details').dataset.url=j.url;return showPage(j)}
 if(isSeries(j))return showSeries(j)
 play(j)
}
async function showSeries(j,loaded){
 const dialog=$('details'), body=$('detailBody'), heading=make('h2',j.title)
 dialog.dataset.url=''
 body.replaceChildren(heading,make('p','Carregando temporadas e episódios…'))
 if(!dialog.open)dialog.showModal()
 const sources=[...j.parts.values()].flat()
 const rows=loaded||await resolveCS(sources,'detail')
 if(!dialog.open||body.firstChild!==heading)return
 const parts=new Map()
 for(const row of rows){
  if(row.web||row.episode==null&&row.season==null)continue
  const n=partNumber(row)
  if(!parts.has(n))parts.set(n,[])
  parts.get(n).push(row)
 }
 body.lastChild.remove()
 if(!parts.size&&rows.length&&['Anime','Cartoon','OVA'].includes(j.type)){
  body.append(make('button','Assistir','primary',()=>{dialog.close();play({...j,parts:new Map([[10000,rows]])},true,10000)}))
  return
 }
 if(!parts.size){
  body.append(make('p','Nenhum episódio disponível. Confira as fontes ou tente novamente.'),make('button','Tentar novamente','primary',()=>showSeries(j)))
  return
 }
 const sorted=[...parts.keys()].sort((a,b)=>a-b)
 const seasons=[...new Set(sorted.map(n=>Math.floor(n/10000)))]
 const select=make('select'),list=make('div','','episodeList'),old=state.seen[j.key]
 select.setAttribute('aria-label','Temporada')
 for(const n of seasons)select.add(new Option(n?'Temporada '+n:'Especiais',n))
 if(parts.has(old?.part))select.value=Math.floor(old.part/10000)
 else if(seasons.includes(1))select.value='1'
 function drawSeason(){
  list.replaceChildren()
  for(const n of sorted.filter(k=>Math.floor(k/10000)===Number(select.value))){
   const variants=parts.get(n), first=variants.find(r=>r.episodeName)||variants[0]
   const row=make('button','','episodeRow',()=>{
    dialog.close()
    play({...j,parts},true,n)
   })
   const image=variants.find(r=>/^https:\/\//i.test(r.thumbnail))?.thumbnail
   if(image){const img=make('img');img.alt='';img.loading='lazy';img.src=image;img.onerror=()=>img.remove();row.append(img)}
   const info=make('div'),count=new Set(variants.map(r=>r.source)).size
   info.append(make('b','Episódio '+n%10000+(first.episodeName?' · '+first.episodeName:'')))
   const meta=[first.minutes?first.minutes+' min':'',...new Set(variants.map(r=>r.audio).filter(Boolean)),count+' fonte'+(count>1?'s':'')]
   if(first.description)info.append(make('span',first.description))
   info.append(make('small',meta.filter(Boolean).join(' · ')))
   const progress=progressFor(j.key,n)
   row.append(info,make('strong',progress?.done?'Rever':state.resume&&progress?.pos?'Continuar':'Assistir'))
   list.append(row)
  }
 }
 select.onchange=drawSeason
 body.append(select,list);drawSeason();dialog.scrollTop=0;select.focus({preventScroll:true})
}
function play(j,opened=false,selected=null){
 if(!opened&&isSeries(j))return chooseTitle(j)
 if(!opened&&[...j.parts.values()].flat().some(r=>r.cs))return openCS(j)
 item=j
 let episodes=[...j.parts.keys()].sort((a,b)=>a-b)
 $('episode').replaceChildren(...episodes.map(n=>new Option('T'+Math.floor(n/10000)+' • Ep. '+n%10000,n)))
 $('episode').hidden=episodes.length===1
 let old=state.seen[j.key]
 $('episode').value=episodes.includes(selected)?selected:episodes.includes(old?.part)?old.part:episodes[0]
 player.hidden=false;document.body.style.overflow='hidden'
 document.querySelector('main').inert=document.querySelector('header').inert=true
 player.focus();windowed=!state.autoFull;if(state.autoFull&&(!opened||selected!=null))full();wake();changePart()
}
async function changePart(){
 part=Number($('episode').value)
 if(caption)URL.revokeObjectURL(caption)
 caption=null
 $('download').removeAttribute('href')
 for(const id of ['download','queueOne','queueAll','tracks','audioTracks'])$(id).hidden=true
 $('screen').replaceChildren()
 $('heading').textContent=item.title
 const old=progressFor(item.key,part);pos=state.resume&&old?.pos||0
 options=[...item.parts.get(part)].filter(r=>!r.web).sort((a,b)=>rank(b)-rank(a))
 if(options.some(r=>r.resolve)){
  stop();const id=token
  $('info').textContent='Procurando links disponíveis…'
  $('source').replaceChildren();$('next').disabled=true
  const resolved=await resolveCS(options,'links')
  if(id!==token)return
  options=resolved.sort((a,b)=>rank(b)-rank(a))
  if(!options.length){
   $('info').textContent='Nenhum link disponível nas fontes consultadas.'
   $('screen').append(make('button','Tentar novamente','primary',changePart))
   return
  }
 }
 $('heading').textContent=item.title
 $('source').replaceChildren(...options.map((r,i)=>new Option([i+1,r.source,r.audio,qname(quality(r.quality))].filter(Boolean).join(' · '),i)))
 $('next').disabled=options.length<2
 attempt(0,new Set())
}
function usePrefs(){
 const root=document.documentElement.style
 root.setProperty('--columns',Number(state.columns)||4)
 root.setProperty('--accent',state.accent||'#ff593c')
 root.setProperty('--caption-color',state.subColor||'white')
 root.setProperty('--caption-size',(Number(state.subSize)||4)+'vh')
}
function vtt(text){
 text=text.replace(/^\uFEFF/,'').replace(/\r/g,'')
 if(text.startsWith('WEBVTT'))return text
 if(!text.includes('-->'))throw Error('Legenda inválida')
 return 'WEBVTT\n\n'+text.replace(/^(\d\d:\d\d:\d\d),(\d{3})\s*-->\s*(\d\d:\d\d:\d\d),(\d{3})/gm,'$1.$2 --> $3.$4')
}
let subtitleObject
function resetSubtitle(){
 if(subtitleObject)URL.revokeObjectURL(subtitleObject)
 subtitleObject=null
}
async function selectTrack(){
 const v=video,sel=$('tracks'),choice=sel.value
 if(!v)return
 resetSubtitle()
 v.querySelector('track[data-lume]')?.remove()
 if(!choice)return
 try{
  let src=caption
  if(choice!=='local'){
   const response=await fetch(choice,{credentials:'omit',signal:AbortSignal.timeout(12000)})
   if(!response.ok)throw Error()
   const text=vtt(await response.text())
   if(v!==video||sel.value!==choice)return
   src=subtitleObject=URL.createObjectURL(new Blob([text],{type:'text/vtt'}))
  }
  const track=make('track')
  track.dataset.lume='1';track.kind='subtitles';track.src=src;track.label=sel.selectedOptions[0].text;track.default=true
  v.append(track);track.track.mode='showing'
 }catch{if(v===video)$('info').textContent='Falha ao abrir legenda. Selecione outra ou carregue um arquivo local.'}
}
function applyCaption(){
 if(!video)return
 const sel=$('tracks'),subs=options[index]?.subtitles||[]
 sel.replaceChildren(new Option('Sem legendas',''))
 for(const sub of subs)if(/^https:\/\//.test(sub.url))sel.add(new Option(sub.lang,sub.url))
 if(caption)sel.add(new Option('Arquivo local','local'))
 sel.hidden=sel.length<2
 sel.value=caption?'local':state.subLang?subs.find(x=>norm(x.lang).includes(norm(state.subLang)))?.url||'':''
 sel.onchange=selectTrack
 selectTrack()
}
function audioMenu(v,engine){
 const sel=$('audioTracks')
 sel.hidden=true
 function refresh(){
  if(v!==video)return
  const tracks=Array.from(engine?.audioTracks||v.audioTracks||[])
  sel.hidden=tracks.length<2
  sel.replaceChildren(...tracks.map((t,i)=>new Option(t.name||t.label||t.lang||t.language||'Faixa '+(i+1),i)))
  sel.selectedIndex=engine?engine.audioTrack:tracks.findIndex(t=>t.enabled)
  sel.onchange=()=>{if(engine)engine.audioTrack=sel.selectedIndex;else tracks.forEach((t,i)=>t.enabled=i===sel.selectedIndex)}
 }
 v.addEventListener('loadedmetadata',refresh)
 if(engine)engine.on(Hls.Events.AUDIO_TRACKS_UPDATED,refresh)
}
function attempt(i,visited){
 stop();attempted=visited
 if(visited.has(i)||(!state.autoNext&&visited.size)){wake();$('info').textContent=state.autoNext?'Todas as fontes falharam. Verifique os links ou tente novamente.':'Fonte indisponível. Escolha outra em Opções.';$('screen').replaceChildren(make('button','Tentar novamente','primary',()=>attempt(0,new Set())));return}
 visited.add(i);index=i
 let id=token,r=options[i],v=video=make('video'),started=false
 $('source').value=i
 $('info').textContent='Abrindo fonte '+(i+1)+' de '+options.length+'…'
 $('screen').replaceChildren(v);v.controls=true;v.defaultPlaybackRate=v.playbackRate=Number(state.speed);v.playsInline=true;v.controlsList?.add('nofullscreen');v.onplay=()=>{if(id===token&&!started&&navigator.userActivation?.isActive&&!document.fullscreenElement&&!windowed)full()}
 let stream=r.hls||/\.m3u8(\?|$)/i.test(r.url)
 $('queueOne').hidden=stream||!window.showDirectoryPicker;$('queueAll').hidden=item.parts.size<2||!window.showDirectoryPicker
 $('download').hidden=stream;$('download').href=r.url
 $('download').download=r.source||item.title
 const fail=()=>{if(id===token)attempt((i+1)%options.length,visited)}
 const watch=()=>{clearTimeout(timer);timer=setTimeout(fail,12000)}
 v.onerror=fail
 v.onwaiting=()=>{if(id===token&&!v.paused)watch()}
 v.onpause=()=>{if(id===token&&started){clearTimeout(timer);wake()}}
 v.onloadedmetadata=()=>{if(id===token&&pos&&Number.isFinite(v.duration)&&pos<v.duration)v.currentTime=pos}
 v.onenterpictureinpicture=()=>{if(id===token)$('pip').textContent='Voltar à janela'}
 v.onleavepictureinpicture=()=>{if(id===token)$('pip').textContent='Janela flutuante'}
 v.onplaying=()=>{if(id!==token)return;$('pip').hidden=!document.pictureInPictureEnabled||!v.requestPictureInPicture;$('pip').textContent='Janela flutuante';started=true;wake();clearTimeout(timer);$('info').textContent=(visited.size>1?'Fonte alternativa ativa  ·  ':'Reproduzindo  ·  ')+r.source+'  ('+(i+1)+'/'+options.length+')'}
 v.ontimeupdate=()=>{if(id!==token||!started||v.seeking||!v.currentTime)return;pos=v.currentTime;saveProgress(v.duration)}
 v.onended=()=>{if(id!==token)return;pos=0;saveProgress(v.duration,true);$('info').textContent='Reprodução concluída';if(state.autoplay&&$('episode').selectedIndex+1<$('episode').options.length){$('episode').selectedIndex++;changePart()}}
 watch()
 if(stream&&window.Hls&&Hls.isSupported()){
  hls=new Hls();hls.on(Hls.Events.ERROR,(_,e)=>{if(e.fatal)fail()});hls.loadSource(r.url);hls.attachMedia(v)
 }else v.src=r.url
 audioMenu(v,hls);applyCaption()
 v.play().catch(e=>{if(id!==token)return;if(e.name==='NotAllowedError'){clearTimeout(timer);$('info').textContent='Pressione reproduzir para continuar.'}else if(e.name!=='AbortError')fail()})
}
$('episode').onchange=changePart
$('source').onchange=()=>attempt(Number($('source').value),new Set())
$('next').onclick=()=>attempt((index+1)%options.length,new Set())
$('sub').onchange=async e=>{
 const f=e.target.files[0],v=video;e.target.value=''
 if(!f)return
 try{
  const text=vtt(await f.text());if(v!==video)return
  if(caption)URL.revokeObjectURL(caption)
  caption=URL.createObjectURL(new Blob([text],{type:'text/vtt'}));applyCaption()
 }catch{$('info').textContent='Arquivo de legenda inválido.'}
}
const player=$('player')
let idle,windowed=false
function full(){
 if(!document.fullscreenElement && player.requestFullscreen){
  player.requestFullscreen({navigationUI:'hide'}).catch(()=>{$('expand').hidden=false})
 }
}
function wake(){
 clearTimeout(idle);player.classList.remove('idle')
 idle=setTimeout(()=>{if(video&&!video.paused&&$('settings').hidden&&!player.querySelector('.hud:hover'))player.classList.add('idle')},2500)
}
function leave(){
 if(player.hidden)return
 if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
 stop();clearTimeout(idle);player.hidden=true;windowed=false;$('settings').hidden=true
 document.body.style.overflow='';document.querySelector('main').inert=document.querySelector('header').inert=false
 if(caption)URL.revokeObjectURL(caption);caption=null;render()
 document.querySelector('#hero .primary')?.focus({preventScroll:true})
}
document.addEventListener('fullscreenchange',()=>{
 $('expand').textContent=document.fullscreenElement?'Sair da tela cheia':'Tela cheia'
 if(!document.fullscreenElement&&!player.hidden)windowed=true
 wake()
})
$('back').onclick=leave
$('tools').onclick=()=>{$('settings').hidden=!$('settings').hidden;wake()}
$('expand').onclick=()=>{if(document.fullscreenElement){windowed=true;document.exitFullscreen().catch(()=>{})}else{windowed=false;full()}}
for(let event of ['pointermove','pointerdown','focusin'])player.addEventListener(event,wake)
document.addEventListener('keydown',e=>{
 if(player.hidden)return
 wake()
 if(e.key==='Escape'){e.preventDefault();leave()}
 if(e.key.toLowerCase()==='f'&&e.target.tagName!=='SELECT')$('expand').click()
})
