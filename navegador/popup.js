document.querySelector('#send').onclick=async()=>{
 const status=document.querySelector('#result')
 try{
  let [tab]=await chrome.tabs.query({active:true,currentWindow:true})
  if(!/^https:\/\/(www\.)?redecanaishd\.(center|win|diy|host)\//i.test(tab.url))throw Error('Abra uma página do catálogo Ninja2 HD.')
  let tabs=await chrome.tabs.query({url:'http://127.0.0.1/*'})
  let app=tabs.find(t=>/^http:\/\/127\.0\.0\.1:1764[234]\//.test(t.url))
  if(!app)throw Error('Abra Lume.exe no mesmo perfil do navegador.')
  const [{result:rows}]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:()=>{
   return [...document.querySelectorAll('a[href*="/online/"]')].slice(0,500).map(a=>{
    let img=a.querySelector('img')
    return {url:a.href,title:a.querySelector('h3')?.textContent||a.title||img?.alt||'',year:a.querySelector('.info p')?.textContent||'',poster:img?.dataset.src||img?.currentSrc||img?.src||''}
   })
  }})
  if(!rows.length)throw Error('Nenhum cartão nesta página. Abra a listagem de títulos.')
  const [{result}]=await chrome.scripting.executeScript({target:{tabId:app.id},args:[rows],func:rows=>{
   const channel=document.getElementById('lume-import')
   if(!channel)return 'Atualize o Lume para 0.4.'
   channel.textContent=JSON.stringify(rows)
   channel.dispatchEvent(new Event('lume-import'))
   return channel.textContent
  }})
  status.textContent=result
 }catch(e){status.textContent=e.message}
}
