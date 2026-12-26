const jobs=[]
let destination,processing=false,activeJobs=0
function updateJobs(){
 let root=$('jobs');root.replaceChildren()
 for(let job of jobs){
  let [box,line]=entry('jobs',job.title)
  box.append(make('p',job.status))
  if(job.status==='Baixando'){
   let bar=make('progress');bar.max=job.total||1
   if(job.total)bar.value=job.bytes
   box.append(bar,make('small',(job.bytes/1048576).toFixed(1)+' MB'))
  }
  if(['Na fila','Baixando'].includes(job.status))line.append(make('button','Cancelar','',()=>{job.closing=job.status==='Baixando';job.status='Cancelado';job.ctrl.abort();updateJobs()}))
  if(job.status.startsWith('Falha')||job.status==='Cancelado')line.append(make('button','Tentar novamente','',()=>{
   if(job.closing)return
   job.ctrl=new AbortController();job.bytes=0;job.status='Na fila';processQueue();updateJobs()
  }))
  if(!['Na fila','Baixando'].includes(job.status))line.append(make('button','Remover','',()=>{jobs.splice(jobs.indexOf(job),1);updateJobs()}))
 }
}
async function folder(){
 if(!window.showDirectoryPicker)throw Error('Seleção de pasta indisponível neste navegador.')
 destination=await window.showDirectoryPicker({mode:'readwrite'})
 $('chooseFolder').textContent='Pasta • '+destination.name
}
$('chooseFolder').onclick=()=>folder().catch(e=>notice(e.message))
function processQueue(){
 const limit=Math.min(4,Math.max(1,Number(state.parallel)||1))
 while(activeJobs<limit){
  const j=jobs.find(x=>x.status==='Na fila')
  if(!j)break
  activeJobs++;processing=true
  processJob(j).finally(()=>{activeJobs--;processing=activeJobs>0;processQueue()})
 }
}
async function processJob(j){
   let handle,writer
   j.status='Baixando';updateJobs()
   try{
    let response=await fetch(j.url,{signal:j.ctrl.signal,credentials:'omit'})
    if(!response.ok||!response.body||/text\/html|application\/json/i.test(response.headers.get('content-type')||''))throw Error('Resposta inválida')
    j.total=Number(response.headers.get('content-length'))
    const type=(response.headers.get('content-type')||'').split(';')[0]
    let ext={'video/webm':'webm','video/x-matroska':'mkv','video/ogg':'ogv','video/quicktime':'mov'}[type]||'mp4'
    let name='Lume - '+j.title.replace(/[<>:"/\\|?*\u0000-\u001f]/g,'_').slice(0,90)+' - '+crypto.randomUUID().slice(0,8)+'.'+ext
    j.ctrl.signal.throwIfAborted()
    handle=await j.dir.getFileHandle(name,{create:true})
    writer=await handle.createWritable()
    let reader=response.body.getReader(),last=0
    while(true){
     let {done,value}=await reader.read()
     if(done)break
     await writer.write(value);j.bytes+=value.byteLength
     if(Date.now()-last>250){last=Date.now();updateJobs()}
    }
    if(!j.bytes)throw Error('Arquivo vazio')
    j.ctrl.signal.throwIfAborted()
    await writer.close();j.status='Salvo em '+j.dir.name+' / '+name
    state.log.unshift({title:j.title,date:Date.now()});state.log=state.log.slice(0,100);save()
   }catch(e){
    if(writer)await writer.abort().catch(()=>{})
    if(handle)await j.dir.removeEntry(handle.name).catch(()=>{})
    j.closing=false;j.status=j.ctrl.signal.aborted?'Cancelado':'Falha • '+e.message
   }
   updateJobs()
}
async function enqueueVideo(r,title){
 if(!r||r.web||r.hls||/\.m3u8(?:$|\?)/i.test(r.url)||!/^https?:|^blob:|^media\//.test(r.url))return 'Formato indisponível para download.'
 let dir=destination
 if(!dir){await folder();dir=destination}
 if(jobs.some(j=>j.url===r.url&&['Na fila','Baixando'].includes(j.status)))return 'Este vídeo já está na fila.'
 jobs.push({title,url:r.url,dir,bytes:0,status:'Na fila',ctrl:new AbortController()})
 updateJobs();processQueue()
}
$('queueOne').onclick=async()=>{
 try{
  const message=await enqueueVideo(options[index],item.title+(part%10000?' T'+Math.floor(part/10000)+' E'+part%10000:''))
  $('info').textContent=message||'Adicionado. Acompanhe em Menu → Downloads.'
 }catch(e){$('info').textContent=e.message}
}
$('queueAll').onclick=async()=>{
 try{
  if(!destination)await folder()
  let count=jobs.length
  for(let [n,group] of [...item.parts].sort((a,b)=>a[0]-b[0])){
   if(group.some(r=>r.resolve))group=await resolveCS(group,"links")
   let r=group.filter(r=>!r.web&&!r.hls&&!/\.m3u8(?:$|\?)/i.test(r.url)).sort((a,b)=>rank(b)-rank(a))[0]
   if(r)await enqueueVideo(r,item.title+' T'+Math.floor(n/10000)+' E'+n%10000)
  }
  $('info').textContent=(jobs.length-count)+' episódio(s) adicionado(s) à fila.'
 }catch(e){$('info').textContent=e.message}
}
window.addEventListener('beforeunload',e=>{if(processing){e.preventDefault();e.returnValue=''}})
