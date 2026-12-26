// GPL-3.0. Adapted from CloudStream MainAPI.kt and ExtractorApi.kt, see NOTICE.md.
const types={Movie:1,AnimeMovie:2,TvSeries:3,Cartoon:4,Anime:5,OVA:6,Torrent:7,Documentary:8,AsianDrama:9,Live:10,NSFW:11,Others:12,Music:13,AudioBook:14,CustomMedia:15,Audio:16,Podcast:17,Video:18}
function quality(v){
 let s=String(v??'').toLowerCase().replaceAll('p','').trim()
 return s==='4k'?2160:/^\d+$/.test(s)?Number(s):400
}
const qname=n=>n===400?'':n===2160?'4K':n===0?'Auto':n+'p'
const norm=t=>String(t??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()
function titleInfo(r){
 const title=String(r.title||'').trim()
 const suffix=title.match(/(?:\s+[-–—]\s*|\s*[\[(]|\s+)(Dublado|Legendado|Dub|Leg|Dual Áudio|Dual Audio)[\])]?$/iu)
 const audio=r.audio||(suffix?(/^dub/i.test(suffix[1])?'Dublado':/^leg/i.test(suffix[1])?'Legendado':'Dual áudio'):'')
 const clean=suffix?title.slice(0,suffix.index).trim()||title:title
 return {...r,title:clean,audio}
}
function partNumber(r){
 const s=r.season==null||r.season===''?1:Number(r.season), e=Number(r.episode||0)
 return (Number.isInteger(s)&&s>=0?s:1)*10000+(Number.isInteger(e)&&e>=0?e:0)
}
function merge(input){
 const rows=input.map(titleInfo)
 const years=new Map()
 const identity=r=>JSON.stringify([types[r.type]||1,norm(r.title),r.edition||''])
 for(const r of rows)if(!r.id&&r.year){
  const k=identity(r)
  if(!years.has(k))years.set(k,new Set())
  years.get(k).add(String(r.year))
 }

 let map=new Map()
 for(let r of rows){
  const matches=years.get(identity(r))
  if(!r.year&&matches?.size===1)r.year=[...matches][0]
  let kind=types[r.type]||1, id=String(r.id||norm(r.title)+'|'+(r.year||'')),key=JSON.stringify([kind,id,r.edition||''])
  if(!map.has(key))map.set(key,{...r,key,parts:new Map(),genres:new Set()})
  let item=map.get(key)
  item.genres.add(r.category||({1:'Filmes',3:'Séries',5:'Animes',8:'Documentários'}[kind]||'Vídeos'))
  let ep=partNumber(r)
  if(!item.parts.has(ep))item.parts.set(ep,[])
  let group=item.parts.get(ep)
  if(!group.some(k=>k.url===r.url&&k.audio===r.audio))group.push(r)
 }
 return [...map.values()]
}
function parseList(raw,name){
 let rows=[],meta=''
 if(raw.trim().startsWith('['))rows=JSON.parse(raw)
 else for(let line of raw.split(/\r?\n/)){
  line=line.trim()
  if(line.startsWith('#EXTINF'))meta=line
  if(/^https?:\/\//i.test(line)){
   rows.push({title:meta.split(',').pop()?.trim()||name,category:meta.match(/group-title="([^"]+)"/)?.[1],url:line})
   meta=''
  }
 }
 let valid=rows.filter(r=>r&&typeof r.title==='string'&&r.title.trim()&&typeof r.url==='string'&&/^https?:\/\//i.test(r.url)).map(r=>({...r,source:String(r.source||name),poster:/^https:\/\//i.test(r.poster)?r.poster:''}))
 if(!valid.length)throw Error('Nenhum vídeo válido em '+name)
 return valid
}
if(typeof module!=='undefined')module.exports={merge,quality,parseList}
