// SPDX-License-Identifier: GPL-3.0
const sessions=new Map()
const service=$('service')
async function callService(service,credentials,fields={}){
 const res=await fetch('/account',{method:'POST',headers:{'X-Lume':'1','Content-Type':'application/json'},body:JSON.stringify({...credentials,...fields,service})})
 if(!res.ok)throw Error(await res.text())
 const response=await res.json()
 if(response.errors?.length)throw Error(response.errors[0].message)
 return response
}
function listedTitles(which,raw){
 if(which==='anilist')return raw.data.MediaListCollection.lists.flatMap(l=>l.entries).map(e=>({id:e.media.id,title:e.media.title.english||e.media.title.romaji,progress:e.progress,status:e.status}))
 if(which==='mal')return raw.data.map(e=>({id:e.node.id,title:e.node.title,progress:e.list_status?.num_episodes_watched,status:e.list_status?.status}))
 return ['movies','anime','shows'].flatMap(k=>(raw[k]||[]).map(e=>{
  const m=e.movie||e.show||e.anime
  return {id:k+(m?.ids?.simkl||m?.title),title:m?.title,progress:e.watched_episodes_count,status:e.status}
 }))
}
function drawAccount(){
 const which=service.value,s=sessions.get(which)||{}
 $('userLabel').hidden=which!=='anilist'
 $('keyLabel').hidden=!['subtitles','simkl'].includes(which)
 $('keyName').textContent=which==='simkl'?'ID do cliente Simkl':'Chave da API OpenSubtitles'
 $('accountHelp').textContent=which==='subtitles'?'Após conectar, abra Opções no player para buscar legendas em português.':which==='anilist'?'Para uma lista pública basta informar o usuário.':'Use um token da sua própria conta.'
 $('syncAccount').textContent=which==='subtitles'?'Usar nesta sessão':'Sincronizar lista'
 $('apiToken').value=s.token||'';$('apiKey').value=s.key||'';$('aniUser').value=s.user||''
 const root=$('accountRows')
 root.replaceChildren()
 const rows=state.imported?.[which]||[]
 if(rows.length)root.append(make('button','Remover lista local ('+rows.length+')','',()=>{delete state.imported[which];save();drawAccount()}))
 for(const row of rows){
  const [box,line]=entry('accountRows',row.title)
  line.append(make('button','Buscar nas fontes','',()=>{panel('sources');$('csTerm').value=row.title;refreshCS(row.title)}))
  box.append(make('small',[row.status,row.progress?'Ep. '+row.progress:''].filter(Boolean).join(' · ')))
 }
 $('onlineSub').hidden=!sessions.has('subtitles')
}
service.onchange=drawAccount
$('disconnect').onclick=()=>{sessions.delete(service.value);drawAccount();notice('Credenciais removidas da sessão.')}
$('syncAccount').onclick=async()=>{
 const which=service.value
 const auth={token:$('apiToken').value.trim(),key:$('apiKey').value.trim(),user:$('aniUser').value.trim()}
 service.disabled=$('syncAccount').disabled=$('disconnect').disabled=true
 try{
  if(which==='subtitles'){
   if(!auth.key||!auth.token)throw Error('Informe a chave da API e o token de acesso.')
   sessions.set(which,auth);drawAccount();notice('Credenciais em memória. Validação na primeira busca.');return
  }
  notice('Sincronizando…')
  let rows=[],page=0
  while(true){
   const raw=await callService(which,auth,{page})
   rows.push(...listedTitles(which,raw))
   if(which!=='mal'||!raw.paging?.next)break
   if(++page>500)throw Error('Limite de páginas excedido.')
  }
  sessions.set(which,auth)
  state.imported??={}
  state.imported[which]=[...new Map(rows.filter(r=>r.title).map(r=>[r.id,r])).values()]
  save();drawAccount();notice(state.imported[which].length+' títulos sincronizados.')
 }catch(e){notice(e.message)}
 finally{service.disabled=$('syncAccount').disabled=$('disconnect').disabled=false}
}
$('onlineSub').onclick=async()=>{
 const active=token,select=$('onlineFiles')
 select.hidden=true
 try{
  const response=await callService('subtitles',sessions.get('subtitles'),{title:item.title,season:Math.floor(part/10000),episode:part%10000,language:'pt-br,pt'})
  if(active!==token)return
  const files=response.data.flatMap(e=>e.attributes.files)
  select.replaceChildren(new Option('Escolher legenda',''),...files.map(f=>new Option(f.file_name,f.file_id)))
  select.hidden=!files.length
  $('info').textContent=files.length?'Escolha uma legenda. O download usa a cota da sua conta.':'Nenhuma legenda encontrada.'
 }catch(e){if(active===token)$('info').textContent=e.message}
}
$('onlineFiles').onchange=async e=>{
 const id=Number(e.target.value),active=token
 if(!id)return
 try{
  const file=await callService('subtitleFile',sessions.get('subtitles'),{fileID:id})
  if(active!==token||!/^https:\/\//.test(file.link))return
  const select=$('tracks')
  select.add(new Option('OpenSubtitles',file.link))
  select.hidden=false;select.value=file.link;await selectTrack()
 }catch(e){if(active===token)$('info').textContent=e.message}
}
drawAccount()
