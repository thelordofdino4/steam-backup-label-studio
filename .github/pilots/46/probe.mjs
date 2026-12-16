import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {readFileSync,existsSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import {setTimeout as sleep} from 'node:timers/promises'
import {fileURLToPath,pathToFileURL} from 'node:url'
assert.equal(process.env.GITHUB_ACTIONS,'true')
assert.equal(process.env.PILOT_HOST_TYPE,'github-hosted')
const exe=resolve('src-tauri/target/debug/app.exe')
const sha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
assert.equal(sha,process.env.TESTED_COMMIT)
console.log('source',sha,'exe',createHash('sha256').update(readFileSync(exe)).digest('hex'))
function policy(){
 for(const f of ['AGENTS.md','README.md','docs/README.md','docs/TEXT_EDITOR_SMOKE_AUTOMATION.md','docs/CSS_STYLE_OWNERSHIP.md'])readFileSync(f,'utf8')
 assert.match(readFileSync('docs/SOFTWARE_NAVIGATION.md','utf8'),/before each planned action/)
}
policy()
const driver=spawn(process.env.EDGE_DRIVER,['--port=4444'],{stdio:'inherit',windowsHide:true})
let session
async function req(method,route,payload){
 policy()
 const res=await fetch('http://127.0.0.1:4444'+route,{method,...(payload?{headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}:{}),signal:AbortSignal.timeout(80000)})
 const {value}=await res.json()
 if(!res.ok||value?.error)throw Error(route+' '+String(value?.message).slice(0,230))
 return value
}
const cmd=(path,payload)=>req('POST','/session/'+session+path,payload)
const read=script=>cmd('/execute/sync',{script,args:[]})
async function wait(check,what){
 for(let i=0;i<80;i++){if(await check())return;await sleep(150)}
 throw Error('Expected '+what)
}
const key=async value=>{await cmd('/actions',{actions:[{type:'key',id:'keyboard',actions:[{type:'keyDown',value},{type:'keyUp',value}]}]});await sleep(170)}
const {PNG}=createRequire(resolve('package.json'))('playwright-core/lib/utilsBundle')
const file=(name)=>fileURLToPath(new URL('./'+name,import.meta.url))
async function measure(w=0,h=0){
 policy()
 const n=JSON.parse(execFileSync('powershell.exe',['-NoProfile','-File',file('measure.ps1'),String(w),String(h)],{encoding:'utf8'}))
 const web=await read('return [innerWidth,innerHeight,devicePixelRatio,location.origin]')
 console.log('CLIENT',JSON.stringify({native:n.client,dpi:n.dpi,web}))
 assert.equal(web[3],'http://localhost:5173');assert.equal(n.dpi,96)
 assert.equal(web[2],Number(process.env.TEXT_FACTOR)/100)
 for(const i of [0,1])assert(Math.abs(web[i]-n.client[i]/web[2])<1.01)
 if(w)assert.deepEqual(n.client,[w,h])
}
const mode=process.argv[2]
const [tab,enter,esc,shift,ctrl,right,home,f10]=['\uE004','\uE007','\uE00C','\uE008','\uE009','\uE014','\uE011','\uE03A']
async function hit(value,mod){
 const chord=mod?[mod,value]:[value]
 await cmd('/actions',{actions:[{type:'key',id:'keyboard',actions:[...chord.map(value=>({type:'keyDown',value})),...chord.reverse().map(value=>({type:'keyUp',value}))]}]})
 await sleep(88)
}
const state=()=>read(`const e=document.activeElement,r=e.getBoundingClientRect(),s=getComputedStyle(e)
 return {id:e.dataset.smokeId||e.id||e.tagName,name:(e.getAttribute('aria-label')||e.labels?.[0]?.innerText||e.innerText||e.title||'').trim().slice(0,74),role:e.getAttribute('role'),selected:e.getAttribute('aria-selected'),pressed:e.getAttribute('aria-pressed'),visible:e.matches(':focus-visible'),hit:e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),rect:[r.left,r.top,r.width,r.height].map(Math.round),fit:r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,outline:s.outlineStyle,current:e.getAttribute('aria-current'),item:e.dataset.imageCandidateItemId,open:e.parentElement?.open,kind:e.classList.contains('case-insert-preview')?'case':null}`)
async function seek(name,reverse=false,max=75){
 const tail=[]
 for(let i=0;i<=max;i++){
  const e=await state()
  if(e.id===name||e.name===name||name==='case'&&e.kind==='case'||name==='item'&&e.item||name==='surface'&&e.role==='tab'){
   await sleep(180)
   const q=await state()
   console.log('FOCUS',name,JSON.stringify(q))
   assert(q.visible&&q.hit&&q.fit,'Control is clipped, occluded or lacks keyboard focus '+name)
   return q
  }
  tail.push(e.id+':'+e.name.slice(0,25))
  if(i<max)await hit(tab,reverse?shift:null)
 }
 throw Error('Unreached '+name+' via '+tail.slice(-28).join(','))
}
const expect=name=>seek(name,false,0)
async function panel(name,reverse=false){
 const q=await seek(name,reverse)
 if(!q.open){await key(enter);assert((await state()).open)}
}

const folder=resolve(process.env.RUNNER_TEMP,'evidence')
const metrics={}
let maxScroll=0
async function capture(label){
 await sleep(420)
 let r=await read(`
 const results={}
 for(const selector of ['#root','body','.sidebar','.preview-area','.preview-workspace','.preview-viewport-stage','.preview-viewport-controls','.disc-preview','.empty-background-message','.case-insert-preview','.contextual-text-ribbon-tabs','.contextual-text-ribbon-tab[aria-pressed=true]','.contextual-text-ribbon-control-row','.project-replacement-backdrop','.project-replacement-dialog','.project-replacement-dialog h2','.project-replacement-dialog input','.project-replacement-actions','.preset-name-actions','.project-replacement-dialog button',':focus-visible']){
  results[selector]=[...document.querySelectorAll(selector)].map(e=>{
   const s=getComputedStyle(e),r=e.getBoundingClientRect()
   return {box:[r.x,r.y,r.width,r.height],scroll:[e.scrollLeft,e.scrollTop,e.scrollWidth,e.scrollHeight],fg:s.color,bg:s.backgroundColor,outline:s.outline,shadow:s.boxShadow,font:s.fontSize,line:s.lineHeight,z:s.zIndex,overflow:s.overflow,pointer:s.pointerEvents,align:s.textAlign,padding:s.padding,display:s.display,disabled:!!e.disabled}
  })
 }
 return results`)
 const image=PNG.sync.read(Buffer.from(await req('GET','/session/'+session+'/screenshot'),'base64'))
 const size=await read('return [innerWidth,innerHeight]')
 const scale=Number(process.env.TEXT_FACTOR)/100
 console.log('CAPTURE',label,image.width,image.height,'CSS',size)
 assert([1,scale].some(d=>Math.abs(image.width-size[0]*d)<=2&&Math.abs(image.height-size[1]*d)<=2))
 writeFileSync(resolve(folder,label+'.png'),PNG.sync.write(image))
 metrics[label]=r
 writeFileSync(resolve(folder,'styles.json'),JSON.stringify(metrics,null,2))
 console.log('VIEW',label,size,createHash('sha256').update(image.data).digest('hex').slice(0,16),'sidebar',r['.sidebar'][0]?.scroll,'preview',r['.disc-preview'][0]?.box||r['.case-insert-preview'][0]?.box,'modal',r['.project-replacement-dialog'][0]?.box)
 if(r['.sidebar'].length){
  const s=r['.sidebar'][0]
  maxScroll=Math.max(maxScroll,s.scroll[1])
  if(size[0]>=621){assert.equal(s.box[2],320);assert(s.scroll[2]<=320)}
  else {assert.equal(r['.preview-area'][0].box[1]<s.box[1],true);assert(s.box[2]>320);console.log('Stacked',s.box)}
 }
}
async function pair(label){
 await measure(1000,720);await capture(label+'-normal')
 await measure(900,650);await capture(label+'-narrow')
 if(process.env.TEXT_FACTOR==='150')await measure(1000,720)
}
async function test(){
 console.log('style order',JSON.stringify(await read("return [...document.styleSheets].map(s=>s.ownerNode?.getAttribute('data-vite-dev-id')?.split('/').pop())")))
 console.log('engine',await read('return navigator.userAgent'))
 await measure(1000,720)
 await seek(mode==='disc'?'home-new-disc':'home-new-case-insert');await capture('home');await key(enter)
 await wait(()=>read('return !!document.querySelector("aside.sidebar")'),'editor')
 await pair('fresh')
 await panel(mode==='disc'?'Layout Presets':'Case Layout Presets')
 const save='Save current layout as preset'
 await seek(save);await key(' ');await expect(mode+'-preset-name')
 await pair('preset')
 await hit('a',ctrl);await key('\uE003')
 assert(await read('return document.querySelector(".preset-name-actions button").disabled'))
 await hit(tab);await expect('Cancel');await capture('preset-blank')
 await key(esc);await expect(save)
 if(mode==='case'){
  await seek('surface')
  for(const label of ['Front','Back','Spine']){
   if(label!=='Front')await key(right)
   const t=await expect('surface');assert.equal(t.name,label);assert.equal(t.selected,'true')
   if(label==='Back'){
    await panel('Screenshots')
    await seek('Show screenshots');await key(' ')
    await seek('Add screenshot/supporting art')
    await pair('back')
    await seek('Show screenshots',true);await key(' ')
    await seek('surface',true)
   }
  }
  await hit(tab);await expect('case-spine-mirror-toggle')
  await panel('Vertical Game Logo or Game Title')
  await seek('left-spine-title-artwork-upload-enabled')
  await seek('case-settings:left:title')
  await pair('spine')
  await seek('surface',true);await key(home);assert.equal((await expect('surface')).name,'Front')
  await panel('Company Logos');await seek('cover-developer-logo-upload-enabled')
 }
 const target=mode==='disc'?'disc-preview':'case'
 await seek(target)
 await hit(f10,shift);await expect('Add text');await key(enter)
 await wait(()=>read('return document.activeElement.dataset.smokeId==="inline-text-input"'),'inline text')
 await hit('a',ctrl);for(const c of 'sample')await hit(c)
 await hit('a',ctrl);await hit(tab);await expect('inline-text-tab-presets')
 await pair('ribbon')
 for(let i=0;i<5;i++){
  if(i)await hit(tab)
  const active=await state()
  assert(active.id.startsWith('inline-text-tab-')&&active.hit&&active.visible,active.id)
  await key(' ')
  assert.equal(await read('return document.querySelectorAll(".contextual-text-ribbon-tab[aria-pressed=true]").length'),1)
  await capture(active.id)
 }
 await seek('inline-text-done');await key(enter);await expect(target)
 await capture('committed')
 await panel('Project File',true)
 const name=mode==='disc'?'New Case Insert':'New Disc'
 await seek(name);await key(enter);await expect('Save')
 await pair('replace')
 await hit(tab,shift);await expect('Cancel');await capture('replace-cancel')
 await hit(tab);await expect('Save');await key(esc);await expect(name)
 await capture('returned')
 console.log('maximum observed sidebar scroll',maxScroll)
}
console.log('START',mode)
try{
 await wait(async()=>{try{return (await req('GET','/status')).ready}catch{return false}},'driver')
 session=(await req('POST','/session',{capabilities:{alwaysMatch:{browserName:'webview2','ms:edgeOptions':{debuggerAddress:'127.0.0.1:9333'}}}})).sessionId
 assert(session)
 assert.equal(await req('GET','/session/'+session+'/url'),'http://localhost:5173/')
 await wait(()=>read('return !!document.querySelector("#home-title")'),'Home')
 await measure();await test()
 console.log('PASS',mode)
}catch(e){
 console.log('STOP',mode,String(e.message).slice(0,650))
 if(session)try{console.log('AT',JSON.stringify(await read('return [document.activeElement?.outerHTML?.slice(0,125),document.querySelector("dialog[open],[role=dialog]")?.innerText.slice(0,200),document.querySelector("aside")?.innerText.slice(0,320)]')))}catch{}
 throw e
}finally{
 if(session)await req('DELETE','/session/'+session).catch(()=>{})
 driver.kill()
}
