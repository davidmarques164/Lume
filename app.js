const $=id=>document.getElementById(id)
const make=(tag,text,cls,fn)=>{let e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;if(fn)e.onclick=fn;return e}
let state={rows:[],fav:[],seen:{},demo:true},local=[],mode=0,focusKey
try{Object.assign(state,JSON.parse(localStorage.lume2||'{}'))}catch{}
function save(){try{localStorage.lume2=JSON.stringify(state)}catch{$('msg').textContent='Não foi possível salvar as preferências.'}}
const samples=['Horizonte solar','Mundos infinitos','Maré de vidro','Órbita violeta'].map((title,i)=>({title,id:'lume-'+i,category:'Cinema abstrato',source:'Arquivo local',poster:'media/'+(i+1)+'.jpg',url:'media/'+(i+1)+'.mp4',quality:540,year:2026,sample:true}))
samples.unshift({...samples[0],source:'Teste de falha',url:'media/ausente.mp4'})
function cover(e,item,shade){
 e.style.backgroundImage='linear-gradient(90deg,#080d16'+(shade?'fa':'15')+',#080d16'+(shade?'18':'10')+'),'+(item.poster?'url('+JSON.stringify(item.poster)+')':'linear-gradient(125deg,#113441,#467e87)')
}
function render(){
 let list=merge([...state.rows,...local,...(state.demo?samples:[])])
 let term=norm($('search').value)
 list=list.filter(j=>norm([j.title,...j.genres].join(' ')).includes(term)&&(!mode||(mode===1?state.fav.includes(j.key):state.seen[j.key])))
 if(mode===2)list.sort((a,b)=>state.seen[b.key].time-state.seen[a.key].time)
 let hero=$('hero'),cat=$('catalog')
 hero.replaceChildren();cat.replaceChildren()
 $('demo').textContent=state.demo?'Ocultar exemplos':'Mostrar exemplos'
 let j=list.find(x=>x.key===focusKey)||list[0]
 if(!j){hero.style.backgroundImage='none';hero.append(make('h2',mode||term?'Nenhum título encontrado':'Sua biblioteca está vazia'),make('button','Adicionar fontes','primary',()=>$('prefs').showModal()));return}
 cover(hero,j,true)
 let desc=[...j.genres].join(' · '), seen=state.seen[j.key]
 hero.append(make('small',[desc,j.year].filter(Boolean).join('   /   ')),make('h1',j.title),make('p',j.sample?'Filme experimental sem áudio · 12 segundos'+(j===list.find(x=>x.id==='lume-0')?' · Teste de troca automática':''):j.description||j.parts.size+' item(ns) para assistir'))
 let line=make('div','','line'),fav=state.fav.includes(j.key)
 line.append(make('button',seen?.pos?'▶  Continuar':'▶  Assistir','primary',()=>play(j)),make('button',fav?'✓  Na minha lista':'+  Minha lista','',()=>{state.fav=fav?state.fav.filter(v=>v!==j.key):[...state.fav,j.key];save();render()}))
 hero.append(line)
 let groups=new Map()
 for(let item of list){
  let category=mode===2?'Assistidos':mode===1?'Minha lista':term?'Resultados':[...item.genres][0]
  if(!groups.has(category))groups.set(category,[])
  groups.get(category).push(item)
 }
 for(let [name,items] of groups){
  let row=make('div','','shelf');cat.append(make('h2',name),row)
  for(let item of items){
   let tile=make('button','','tile',()=>{focusKey=item.key;render();window.scrollTo(0,0)})
   let art=make('div','','cover');cover(art,item,false)
   let n=item.parts.size,k=[...item.parts.values()][0].length
   art.append(make('span',n>1?n+' episódios':k===1?'1 fonte':k+' fontes'))
   let s=state.seen[item.key]
   if(s?.pos&&s.duration){let bar=make('progress');bar.value=s.pos/s.duration;art.append(bar)}
   tile.append(art,make('b',item.title),make('small',item.sample?'Demonstração  ·  0:12':item.year||item.source));row.append(tile)
  }
 }
}
document.querySelectorAll('nav button').forEach((b,i)=>b.onclick=()=>{document.querySelector('nav .active').classList.remove('active');b.classList.add('active');mode=i;focusKey=null;$('search').value='';render()})
$('search').oninput=render
$('open').onclick=()=>{$('msg').textContent='';$('prefs').showModal()}
function home(){document.querySelector('nav button').click();$('prefs').close();save()}
$('demo').onclick=()=>{state.demo=!state.demo;home()}
$('clear').onclick=()=>{if(confirm('Remover todas as fontes importadas? Os arquivos originais permanecem no disco.')){local.forEach(r=>URL.revokeObjectURL(r.url));local=[];state.rows=[];home()}}
$('add').onclick=()=>{
 try{
 let title=$('title').value.trim(),url=$('url').value.trim()
 state.rows.push(...parseList(JSON.stringify([{title,url}]),'Link '+(state.rows.length+1)))
 $('title').value=$('url').value='';home()
 }catch{$('msg').textContent='Informe um título e uma URL HTTP ou HTTPS.'}
}
$('files').onchange=async e=>{
 let errors=[]
 for(let file of e.target.files){
  try{
   if(/\.(m3u8?|json)$/i.test(file.name))state.rows.push(...parseList(await file.text(),file.name))
   else local.push({url:URL.createObjectURL(file),title:file.name.replace(/\.[^.]+$/,''),category:'Neste computador',source:file.name})
  }catch{errors.push(file.name)}
 }
 e.target.value='';home()
 if(errors.length)alert('Não foi possível importar '+errors.join(', '))
}
let video,hls,token=0,timer,item,part,options,index,pos=0,attempted,caption
function stop(){
 token++;clearTimeout(timer)
 if(hls){hls.destroy();hls=null}
 if(video){video.pause();video.removeAttribute('src');video.load();video.remove();video=null}
}
function play(j){
 item=j
 let episodes=[...j.parts.keys()].sort((a,b)=>a-b)
 $('episode').replaceChildren(...episodes.map(n=>new Option('T'+Math.floor(n/10000)+' • Ep. '+n%10000,n)))
 $('episode').hidden=episodes.length===1
 let old=state.seen[j.key]
 $('episode').value=episodes.includes(old?.part)?old.part:episodes[0]
 $('player').showModal();changePart()
}
function changePart(){
 part=Number($('episode').value)
 let old=state.seen[item.key];pos=old?.part===part?old.pos:0
 options=[...item.parts.get(part)].sort((a,b)=>quality(b.quality)-quality(a.quality))
 $('heading').textContent=item.title
 $('source').replaceChildren(...options.map((r,i)=>new Option([i+1,r.source,qname(quality(r.quality))].filter(Boolean).join(' · '),i)))
 $('next').disabled=options.length<2
 attempt(0,new Set())
}
function applyCaption(){
 if(!video||!caption)return
 video.querySelector('track')?.remove()
 let t=make('track');t.kind='subtitles';t.label='Local';t.src=caption;t.default=true;video.append(t);t.track.mode='showing'
}
function attempt(i,visited){
 stop();attempted=visited
 if(visited.has(i)){$('info').textContent='Todas as fontes falharam. Verifique os links ou tente novamente.';$('screen').replaceChildren(make('button','Tentar novamente','primary',()=>attempt(0,new Set())));return}
 visited.add(i);index=i
 let id=token,r=options[i],v=video=make('video'),started=false
 $('source').value=i
 $('info').textContent='Abrindo fonte '+(i+1)+' de '+options.length+'…'
 $('screen').replaceChildren(v);v.controls=true;v.playsInline=true
 let stream=/\.m3u8(\?|$)/i.test(r.url)
 $('download').hidden=stream;$('download').href=r.url
 $('download').download=r.source||item.title
 const fail=()=>{if(id===token)attempt((i+1)%options.length,visited)}
 const watch=()=>{clearTimeout(timer);timer=setTimeout(fail,12000)}
 v.onerror=fail
 v.onwaiting=()=>{if(id===token&&!v.paused)watch()}
 v.onpause=()=>{if(id===token&&started)clearTimeout(timer)}
 v.onloadedmetadata=()=>{if(id===token&&pos&&Number.isFinite(v.duration)&&pos<v.duration)v.currentTime=pos}
 v.onplaying=()=>{if(id!==token)return;started=true;clearTimeout(timer);$('info').textContent=(visited.size>1?'Fonte alternativa ativa  ·  ':'Reproduzindo  ·  ')+r.source+'  ('+(i+1)+'/'+options.length+')'}
 v.ontimeupdate=()=>{if(id!==token||!started||v.seeking||!v.currentTime)return;pos=v.currentTime;state.seen[item.key]={pos,part,time:Date.now(),duration:v.duration};save()}
 v.onended=()=>{if(id!==token)return;pos=0;state.seen[item.key]={pos,part,time:Date.now()};save();$('info').textContent='Reprodução concluída'}
 watch()
 if(stream&&window.Hls&&Hls.isSupported()){
  hls=new Hls();hls.on(Hls.Events.ERROR,(_,e)=>{if(e.fatal)fail()});hls.loadSource(r.url);hls.attachMedia(v)
 }else v.src=r.url
 applyCaption()
 v.play().catch(e=>{if(id!==token)return;if(e.name==='NotAllowedError'){clearTimeout(timer);$('info').textContent='Pressione reproduzir para continuar.'}else if(e.name!=='AbortError')fail()})
}
$('episode').onchange=changePart
$('source').onchange=()=>attempt(Number($('source').value),new Set())
$('next').onclick=()=>attempt((index+1)%options.length,new Set())
$('sub').onchange=e=>{if(e.target.files[0]){if(caption)URL.revokeObjectURL(caption);caption=URL.createObjectURL(e.target.files[0]);applyCaption();e.target.value=''}}
$('player').onclose=()=>{stop();if(caption)URL.revokeObjectURL(caption);caption=null;render()}
render()
