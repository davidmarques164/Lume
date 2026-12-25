// SPDX-License-Identifier: GPL-3.0
let csRows=[],csGeneration=0
window.getCSRows=()=>csRows
const runtime=$('csRuntime')
runtime.value=state.csRuntime||'jvm'
async function csQuery(q){
 const res=await fetch('/engine?'+new URLSearchParams({runtime:runtime.value,q:JSON.stringify(q)}),{headers:{'X-Lume':'1'}})
 if(!res.ok)throw Error(await res.text())
 const data=await res.json()
 if(!Array.isArray(data))throw Error(data.error||'Resposta inválida')
 return data
}
runtime.onchange=()=>{state.csRuntime=runtime.value;save();csGeneration++;csRows=[];$('csList').replaceChildren();render()}
async function refreshCS(term=''){
 state.csRuntime=runtime.value;save()
 const serial=++csGeneration,root=$('csList')
 root.replaceChildren(make('p','Consultando o CloudStream…'))
 try{
  const providers=await csQuery({op:'providers'})
  if(serial!==csGeneration)return
  root.replaceChildren()
  if(!providers.length)root.append(make('p','Nenhum provedor carregado neste núcleo.'))
  const rows=[]
  for(const p of providers){
   if(serial!==csGeneration)return
   const line=make('div','','line'),label=make('label',p.name+' · '+p.lang+' · '+(p.plugin||'Integrado')),box=make('input'),status=make('span')
   box.type='checkbox';box.checked=!state.muted.includes(p.name)
   box.onchange=()=>{state.muted=state.muted.filter(s=>s!==p.name);if(!box.checked)state.muted.push(p.name);save();refreshCS(term)}
   label.prepend(box);line.append(label,status);root.append(line)
   if(!box.checked)continue
   try{
    const cards=await csQuery({op:term?'search':'home',id:p.id,term})
    status.textContent=cards.length+' itens'
    rows.push(...cards.map(c=>({...c,poster:/^https:\/\//i.test(c.poster)?c.poster:''})))
   }catch(e){status.textContent=e.message}
  }
  if(serial===csGeneration){csRows=rows;render()}
 }catch(e){if(serial===csGeneration)root.replaceChildren(make('p',e.message))}
}
$('csRefresh').onclick=()=>refreshCS($('csTerm').value.trim())
async function resolveCS(rows,op){
 const results=await Promise.allSettled(rows.map(r=>r.cs||r.resolve?csQuery({op,ref:r.url}):[r]))
 return results.flatMap(x=>x.status==='fulfilled'?x.value:[]).filter(r=>!r.web&&(op==='detail'||/^https?:\/\//i.test(r.url)||r.local))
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
 const parts=new Map()
 for(const row of rows){
  const n=(Number(row.season)||1)*10000+(Number(row.episode)||0)
  if(!parts.has(n))parts.set(n,[])
  parts.get(n).push(row)
 }
 play({...j,parts},true)
}
if(state.csRuntime)refreshCS()
