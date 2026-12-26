const defaults={parallel:'1',autoBackup:false,preferredAudio:'',accent:'#ff593c',columns:'4',tileInfo:true,subColor:'white',subSize:'4',subLang:'',autoplay:true,repos:[],muted:[],log:[],autoNext:true,autoFull:true,resume:true,speed:'1',resolution:'0'}
for(let [k,v] of Object.entries(defaults))state[k]??=v
function rank(r){
 let q=quality(r.quality),cap=Number(state.resolution)
 return (state.preferredSource&&r.provider===state.preferredSource?50000:0)+(cap&&q>cap?-q:q)+(state.preferredAudio&&r.audio===state.preferredAudio?100000:0)
}
const notice=t=>$('msg').textContent=t
function panel(id){
 for(let pane of $('prefs').querySelectorAll('section'))pane.hidden=pane.id!==id
 for(let b of $('tabs').children)b.classList.toggle('chosen',b.dataset.pane===id)
 notice('');draw();if(id==='extensions'){
  showInstalled()
  if(!state.lietChecked&&!state.repos.some(r=>r.url===lietRepoURL)&&!$('register').disabled){
   state.lietChecked=true;save();$('liet').click()
  }
 }
 if(!$('prefs').open)$('prefs').showModal()
}
for(let b of $('tabs').children)b.onclick=()=>panel(b.dataset.pane)
$('menu').onclick=()=>panel('config')
$('open').onclick=()=>panel('sources')
function commit(){save();render();draw()}
function entry(root,name){
 let box=make('div','','entry'),line=make('div','','line')
 line.append(make('b',name));box.append(line);$(root).append(box);return [box,line]
}
function draw(){
 const backup=JSON.parse(localStorage.getItem(storeKey+'.backup')||'null')
 $('recover').hidden=!backup
 if(backup)$('recover').textContent='Restaurar cópia de '+new Date(backup.time).toLocaleString('pt-BR')
 for(let id of ['repos','feeds','log'])$(id).replaceChildren()
 $('liet').hidden=state.repos.some(r=>r.url===lietRepoURL)
 for(let repo of state.repos){
  let [box,line]=entry('repos',repo.name+' · '+repo.plugins.length)
  if(repo.url)line.append(make('button','Atualizar','',()=>run(()=>importURL(repo.url,true))))
  line.append(make('button','Remover','',()=>{if(repo.url===lietRepoURL)state.lietChecked=true;state.repos=state.repos.filter(x=>x!==repo);if(!state.repos.some(r=>r.plugins.some(supported)))state.webRows=[];commit()}))
  box.append(make('p',repo.url||'Importado de arquivo'))
  for(let p of repo.plugins){
   if(!norm([p.name,p.language,...p.types].join(' ')).includes(norm($('filter').value)))continue
   let block=make('article')
   block.append(make('b',p.name+' · v'+p.version),make('p',[p.language,...p.types].filter(Boolean).join(' · ')),make('small','O suporte no Windows depende das APIs usadas pela extensão.'))
   if(supported(p)){block.lastChild.remove();providerControls(p,block)}
   if(nativeLume&&/\.cs3(?:[?#]|$)/i.test(p.url))block.append(make('button','Instalar ou atualizar no Windows','primary',()=>run(()=>installCS(p.url,p))))
   box.append(block)
  }
  if(repo.warnings.length)box.append(make('p',repo.warnings.join(' ')))
 }
 if(!state.repos.length)$('repos').textContent='Nenhum repositório adicionado.'
 for(let name of new Set(state.rows.map(r=>r.source))){
  let [box,line]=entry('feeds',name),off=state.muted.includes(name)
  line.append(make('button',off?'Ativar':'Desativar','',()=>{state.muted=off?state.muted.filter(x=>x!==name):[...state.muted,name];commit()}),make('button','Remover','',()=>{state.rows=state.rows.filter(x=>x.source!==name);state.muted=state.muted.filter(x=>x!==name);commit()}))
 }
 if(!state.rows.length)$('feeds').textContent='Nenhuma fonte remota de vídeo adicionada.'
 for(let x of state.log)entry('log',x.title+' · '+new Date(x.date).toLocaleString('pt-BR'))
 if(!state.log.length)$('log').textContent='Nenhum download solicitado.'
 for(let key of ['parallel','autoBackup','preferredAudio','accent','columns','tileInfo','subColor','subSize','subLang','autoplay','autoFull','resume','autoNext','speed','resolution']){
  let el=$(key),prop=el.type==='checkbox'?'checked':'value'
  el[prop]=state[key];el.onchange=()=>{state[key]=el[prop];save();render();if(key==="parallel")processQueue();if(key==="autoBackup")draw()}
 }
}
$('filter').oninput=draw
async function ingest(raw,url,name,force=false){
 let obj
 if(/^[\s]*[\[{]/.test(raw))obj=JSON.parse(raw)
 if(force||obj?.pluginLists||Array.isArray(obj)&&obj.some(r=>r?.internalName||r?.url?.endsWith?.('.cs3'))){
  let repo=await inspectRepo(obj,url)
  let key=x=>x.url||x.name
  let prev=state.repos.find(x=>key(x)===key(repo))
  let provider=repo.plugins.find(supported)
  if(provider)provider.enabled=prev?.plugins.find(supported)?.enabled??true
  state.repos=state.repos.filter(x=>key(x)!==key(repo));state.repos.push(repo)
  $('filter').value='';panel('extensions');commit()
  if(provider?.enabled)return repo.name+' • '+await activate(provider)
  return repo.name+' • '+repo.plugins.length+' extensão(ões) detectada(s).'
 }
 let rows=parseList(raw,name)
 for(let r of rows){
  delete r.sample
  if(!state.rows.some(x=>x.url===r.url&&x.title===r.title&&x.episode===r.episode&&x.season===r.season))state.rows.push(r)
 }
 commit();return rows.length+' registro(s) de vídeo lido(s).'
}
async function importURL(value,force=false){
 let raw=value.trim()
 if(!raw)throw Error('Cole um link primeiro.')
 let u=new URL(raw),name=$('title').value.trim()||u.hostname
 if(force||/\.(json|m3u)$/i.test(u.pathname)){
  let url=address(raw)
  return ingest(await readRemote(url),url,name,force)
 }
 if(!['https:','http:'].includes(u.protocol))throw Error('Informe uma URL HTTP ou HTTPS.')
 return ingest(JSON.stringify([{title:$('title').value.trim()||u.pathname.split('/').pop()||name,url:u.href}]),'',name)
}
async function run(fn){
 let controls=['register','add','sync','files','liet'].map($)
 if(controls[0].disabled)return
 controls.forEach(b=>b.disabled=true);notice('Lendo a fonte…')
 try{
  let result=await fn();notice(result);$('url').value=$('repoURL').value=$('title').value=''
 }catch(e){notice(e.message.trim()||'Não foi possível concluir a operação.')}
 finally{controls.forEach(b=>b.disabled=false)}
}
$('liet').onclick=()=>run(()=>importURL(lietRepoURL,true))
$('register').onclick=()=>run(()=>importURL($('repoURL').value,true))
$('add').onclick=()=>run(()=>importURL($('url').value))
for(let id of ['url','repoURL','title'])$(id).onkeydown=e=>{if(e.key==='Enter')$(id==='repoURL'?'register':'add').click()}
$('sync').onclick=()=>run(async()=>{
 let messages=[]
 for(let repo of state.repos.filter(r=>r.url)){
  try{messages.push(await importURL(repo.url,true))}catch(e){messages.push(repo.name+' • '+e.message)}
 }
 return messages.join('\n')||'Nenhum repositório remoto.'
})
$('files').onchange=e=>{
 let files=[...e.target.files];e.target.value=''
 run(async()=>{
  let reports=[],onlyVideo=true
  for(let f of files){
   if(/\.(json|m3u8?)$/i.test(f.name)){
    onlyVideo=false
    try{reports.push(await ingest(await f.text(),'',f.name))}catch(e){reports.push(f.name+' • '+e.message)}
   }else local.push({url:URL.createObjectURL(f),title:f.name.replace(/\.[^.]+$/,''),category:'Neste computador',source:f.name})
  }
  if(onlyVideo)home();else commit()
  return reports.join('\n')
 })
}
$('download').onclick=()=>{state.log=[{title:item.title,date:Date.now()},...state.log].slice(0,100);save()}
$('cleanLog').onclick=()=>{state.log=[];commit()}
$('clearHistory').onclick=()=>{if(confirm('Apagar histórico e posições de reprodução?')){state.seen={};state.cards=Object.fromEntries(Object.entries(state.cards||{}).filter(([k])=>state.fav.includes(k)));commit()}}
$('backup').onclick=()=>{
 let a=make('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({lume:3,state})],{type:'application/json'}));a.download='Lume-biblioteca.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
$('restore').onchange=async e=>{
 let file=e.target.files[0];e.target.value='';if(!file)return
 let prior=state
 try{
  let {lume,state:s}=JSON.parse(await file.text())
  if(lume!==3||!['rows','fav','log','repos','muted'].every(k=>Array.isArray(s[k]))||!s.seen||s.rows.some(r=>typeof r.title!=='string'||!/^https?:\/\//i.test(r.url))||s.repos.some(r=>!Array.isArray(r.plugins)||r.url&&!/^https:\/\//i.test(r.url)))throw Error()
  if(!confirm('Substituir a biblioteca e as configurações atuais?'))return
  state={...defaults,...s};render();draw();save();notice('Biblioteca restaurada.')
 }catch{state=prior;commit();notice('Arquivo de backup inválido.')}
}
render()
$('favs').onclick=()=>{ongoing=false;render()}
$('progress').onclick=()=>{ongoing=true;render()}
$('kind').onchange=render
function listProfiles(){
 $('profileSelect').replaceChildren(...profiles.map(p=>new Option(p.name,p.id)))
 $('profileSelect').value=profile
 $('deleteProfile').disabled=profile==='main'
}
function switchProfile(id){
 if(processing||jobs.some(j=>j.status==='Na fila')){listProfiles();notice('Conclua os downloads antes de mudar o perfil.');return}
 localStorage.lumeProfiles=JSON.stringify(profiles)
 localStorage.lumeActive=id
 location.reload()
}
$('profileSelect').onchange=e=>switchProfile(e.target.value)
$('newProfile').onclick=()=>{
 if(processing)return notice('Aguarde o fim dos downloads.')
 const name=prompt('Nome do novo perfil')?.trim()
 if(!name)return
 if(profiles.some(p=>norm(p.name)===norm(name)))return notice('Já existe um perfil com esse nome.')
 const id=crypto.randomUUID()
 profiles.push({name,id});switchProfile(id)
}
$('editProfile').onclick=()=>{
 const p=profiles.find(x=>x.id===profile),name=prompt('Nome do perfil',p.name)?.trim()
 if(!name)return
 if(profiles.some(x=>x.id!==profile&&norm(x.name)===norm(name)))return notice('Já existe um perfil com esse nome.')
 p.name=name;localStorage.lumeProfiles=JSON.stringify(profiles);listProfiles()
}
$('deleteProfile').onclick=()=>{
 if(processing||profile==='main'||!confirm('Excluir permanentemente o perfil ativo, sua biblioteca e histórico?'))return
 profiles=profiles.filter(p=>p.id!==profile)
 localStorage.removeItem(storeKey);localStorage.removeItem(storeKey+".backup");switchProfile('main')
}
listProfiles()

$('recover').onclick=()=>{
 const backup=JSON.parse(localStorage.getItem(storeKey+'.backup')||'null')
 if(!backup||processing||!confirm('Substituir os dados deste perfil pela cópia local?'))return
 localStorage.setItem(storeKey,JSON.stringify(backup.state));location.reload()
}
