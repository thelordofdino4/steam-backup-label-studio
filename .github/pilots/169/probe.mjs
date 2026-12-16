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
 for(const f of ['AGENTS.md','README.md','docs/README.md','docs/TEXT_EDITOR_SMOKE_AUTOMATION.md','docs/IMAGE_CANDIDATE_EVIDENCE.md'])readFileSync(f,'utf8')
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
let mainHwnd,appPid,winDriver,winSession
const record=(...args)=>console.log(...args)
const noteLimitation=s=>{throw Error(s)}
async function waitFor(description, observe, timeout = 15000) {
  const started = Date.now()
  do {
    const result = await observe()
    if (result) return result
    await sleep(200)
  } while (Date.now() - started < timeout)
  throw new Error('Timed out waiting for ' + description)
}
const native = (operation, ...args) => {
  policy()
  return JSON.parse(execFileSync(process.env.WINDOW_PROBE,[exe,operation,...(mainHwnd?[mainHwnd]:[]),...args],
    {encoding:'utf8',timeout:20000}))
}
const observe = () => native('observe')
async function dialogIs(titles) {
  return waitFor('native dialog ' + titles.join('/'), () => {
    const s=observe()
    return s.modal && titles.includes(s.dialog) && s.visibleDialogCount===1 && s
  },18000)
}
async function inApp() { return waitFor('enabled app foreground',()=>{
  const s=observe(); return s.foregroundIsMain && s.mainEnabled && s.visibleDialogCount===0 && s
}) }
async function win(method,path,body) {
  policy()
  const r=await fetch('http://127.0.0.1:4727'+path,{method,headers:{'Content-Type':'application/json'},
    ...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(path==='/session'?60000:10000)})
  const j=await r.json()
  if(!r.ok || j.status) throw new Error('Windows driver '+path+' '+JSON.stringify(j).slice(0,500))
  return j
}
async function prepareWindowsKeys() {
  if(!process.env.NATIVE_KEYS_DRIVER){noteLimitation('The preinstalled Windows Application Driver executable is unavailable.');return}
  winDriver=spawn(process.env.NATIVE_KEYS_DRIVER,['127.0.0.1','4727'],{stdio:['pipe','ignore','ignore'],windowsHide:true})
  let ready=false
  for(let i=0;i<24 && winDriver.exitCode===null;i++){
    try {await win('GET','/status');ready=true;break}catch{}
    await sleep(250)
  }
  if(!ready){noteLimitation('Windows Application Driver did not provide its status on the dedicated loopback port. Exit '+winDriver.exitCode+'.');return}
  const top=Number(mainHwnd).toString(16)
  const s=await win('POST','/session',{desiredCapabilities:{platformName:'Windows',deviceName:'WindowsPC',appTopLevelWindow:top}})
  winSession=s.sessionId
  assert(winSession)
  record('Native keyboard session attached to original main HWND before any picker')
}

async function nativeFocused(dlg){
  assert(dlg.ownerIsMain && !dlg.mainEnabled && dlg.focusWithinDialog)
  const active=(await win('POST','/session/'+winSession+'/element/active',{})).value.ELEMENT
  const endpoint='/session/'+winSession+'/element/'+active
  assert.equal(Number((await win('GET',endpoint+'/attribute/ProcessId')).value),appPid)
  assert.equal(String((await win('GET',endpoint+'/attribute/HasKeyboardFocus')).value).toLowerCase(),'true')
  return endpoint
}
async function pathDialog(title,output){
  const dlg=await dialogIs([title])
  assert.equal(dlg.focusName.replace(/:$/,''),'File name')
  const target=await nativeFocused(dlg)
  assert.equal(existsSync(output),title!=='Save As')
  policy();await win('POST',target+'/value',{value:['\uE009','a','\uE000',...output]})
  const after=await dialogIs([title])
  assert.equal(after.dialogHex,dlg.dialogHex);assert.equal(after.fileName,output)
  policy();await win('POST',target+'/value',{value:['\uE007']})
  await inApp()
  console.log('Confirmed destination and return to SBLS')
}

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
   console.log('FOCUS',name,JSON.stringify({...q,item:!!q.item}))
   assert(q.visible&&q.hit&&q.fit,'Control is clipped, occluded or lacks keyboard focus '+name)
   if(name==='item'){
    const stats=await read('const e=document.activeElement,p=e.querySelector(".image-candidate-picker-preview").getBoundingClientRect(),g=e.parentElement.getBoundingClientRect(),r=e.getBoundingClientRect(),a=e.querySelector(".image-candidate-picker-action").getBoundingClientRect();return {preview:[p.width,p.height],grid:[g.top,g.bottom],card:[r.top,r.bottom],action:[a.top,a.bottom],hit:e.contains(document.elementFromPoint(a.x+3,a.y+3))}')
    console.log('CARD',JSON.stringify(stats))
    assert(Math.abs(stats.preview[0]*9/16-stats.preview[1])<1,'preview ratio')
    assert(stats.hit && stats.card[0]>=stats.grid[0]-1 && stats.card[1]<=stats.grid[1]+1 && stats.action[1]<=stats.card[1]+1)
   }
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
async function capture(label){
 policy()
 const png=Buffer.from(await req('GET','/session/'+session+'/screenshot'),'base64')
 assert(PNG.sync.read(png).width>500)
 writeFileSync(resolve(folder,label+'.png'),png)
}
async function discTest(){
 await measure()
 if(process.env.TEXT_FACTOR==='100')await measure(900,650)

 const {createBlankDiscSavedProject}=await import(pathToFileURL(resolve('src/project/blankDiscProject.ts')).href)
 const project=createBlankDiscSavedProject()
 const long='Spielbeschreibung'.repeat(3)
 const id=2099169
 project.game.selectedSteamGame={appId:id,title:long,developer:[],publisher:[],releaseDate:'',genres:[],categories:[],artwork:[],storeUrl:'https://store.steampowered.com/app/'+id+'/'}
 const fixture=resolve(process.env.RUNNER_TEMP,mode+'Screenshots'+'.json')
 writeFileSync(fixture,JSON.stringify(project))
 policy();execFileSync('python',[file('screenshots.py'),mode],{stdio:'inherit'})
 await seek('home-load-project');await key(enter);await pathDialog('Open',fixture)
 await wait(()=>read('return !!document.querySelector(".disc-preview")'),'loaded Disc')
 await panel('Background Image')
 const find='Find local Steam screenshots'
 const area=()=>read('const e=[...document.querySelectorAll(".artwork-feature-card button")].find(x=>x.textContent.trim()==="Find local Steam screenshots");return e&&[e.getBoundingClientRect().width,e.closest(".artwork-feature-card").innerText.includes("Spielbeschreibung".repeat(3)),e.closest("aside").clientWidth,e.closest("aside").scrollWidth]')
 const prep=await area();console.log('LONG title',prep);assert(prep)
 if(!prep[0])await panel('Local Steam screenshots')
 const sizes=await area();assert(sizes[1]);
 assert(await read('return [...document.querySelectorAll(".artwork-feature-card .hint")].some(e=>e.innerText.includes("Spielbeschreibung".repeat(3))&&e.clientWidth>0&&e.scrollWidth<=e.clientWidth+1)'))
 assert(sizes[3]<=sizes[2]+1,'long game title pushed controls outside sidebar')
 await seek(find);await key(enter)
 await wait(()=>read('return !!document.querySelector("button[aria-label^=\\"Local Steam screenshot previews.\\"]")'),'opener')
 const opener='image-candidate-picker-opener'
 const start=await seek(opener)
 assert(start.name.startsWith('Local Steam screenshot previews.'))
 const bg=()=>read('return document.querySelector("#disc-background-status").textContent')
 const initial=await bg()
 await key(enter)

 const cards=()=>read('return [...document.querySelectorAll("[data-image-candidate-item]")].map(e=>e.innerText)')
 await wait(async()=>{const c=await cards();return c.length===2&&c.every(t=>t.includes('Measured dimensions'))},'both full-size screenshots')
 const overview=await cards()
 console.log('EVIDENCE',JSON.stringify(overview))
 for(const t of overview){
   assert.match(t,/Background/)
   if(t.includes('169-wide.png')){
     assert.match(t,/1920 x 1080px/);assert.match(t,/1\.78:1/);assert.match(t,/Good for background/)
   }else{
     assert.match(t,/169-tall.png/);assert.match(t,/360 x 800px/);assert.match(t,/Low resolution for print/);assert.match(t,/heavy crop possible if filled to 3:2/)
   }
 }
 await capture('first')
 const first=await expect('item')
 await hit(tab);const second=await expect('item');assert.notEqual(first.item,second.item)
 const chosen=await read('return document.activeElement.querySelector("strong").innerText.match(/169-(?:wide|tall)[.]png/)[0]')
 await capture('second')
 await hit(tab);await expect('image-candidate-picker-close')
 await hit(tab,shift);assert.equal((await expect('item')).item,second.item)
 await key(esc);await expect(opener)
 assert.equal(await bg(),initial)
 await key(enter);await hit(tab,shift);await key(enter);await expect(opener)
 assert.equal(await bg(),initial)
 await key(enter);await hit(tab);assert.equal((await expect('item')).item,second.item);await key(enter)
 await waitFor('chosen local background',async()=>(await bg()).includes(chosen))
 console.log('IMPORTED',chosen,await bg())
 await expect(opener);await capture("returned");await key(enter)
 const picked=await expect('item')
 assert.equal(picked.item,second.item);assert.equal(picked.current,'true')
 await key(esc);await expect(opener)
 await capture('local')
 await seek('Choose local image');await key(enter)
 await pathDialog('Choose Disc background image',resolve(process.env.RUNNER_TEMP,'169-custom.png'))
 await waitFor('custom background',async()=>(await bg()).includes('169-custom.png'))
 console.log('CUSTOM',await bg())
 await capture('custom')
 console.log('PASS guidance, cards and actions, wrap, Escape, Close, selected ID, focus and custom import')
}
async function backTest(){
 await measure()
 const {createBlankJewelCaseSavedProject}=await import(pathToFileURL(resolve('src/project/caseInsertProjectAdapters.ts')).href)
 const {createDefaultCaseInsertImageSlot}=await import(pathToFileURL(resolve('src/caseInsert/defaults.ts')).href)
 const project=createBlankJewelCaseSavedProject('Image source test')
 const shot=createDefaultCaseInsertImageSlot('tray-artwork-1','Logo on the wall',{fit:'contain'})
 shot.enabled=true
 project.caseInsert.templates.tray.artworkSlots=[shot]
 project.caseInsert.templates.tray.additionalArtworkEnabled=true
 project.editor.activeCaseInsertTemplatePane='tray'
 const preview=new PNG({width:32,height:16})
 preview.data.fill(120)
 const url='data:image/png;base64,'+PNG.sync.write(preview).toString('base64')
 const artwork=[{id:'header',label:'Small',kind:'header',url},{id:'wide',label:'Wide 1920x1080',kind:'screenshot',url}]
 const id=2099169
 project.game.selectedSteamGame={appId:id,title:'Synthetic scene',developer:[],publisher:[],releaseDate:'',genres:[],categories:[],artwork,storeUrl:'https://store.steampowered.com/app/'+id+'/'}
 const fixture=resolve(process.env.RUNNER_TEMP,'back.json')
 writeFileSync(fixture,JSON.stringify(project))
 policy();execFileSync('python',[file('screenshots.py'),mode],{stdio:'inherit'})
 await seek('home-load-project');await key(enter);await pathDialog('Open',fixture)
 await wait(()=>read('return !!document.querySelector(".case-insert-preview")'),'loaded Case')
 const active=await read('return document.querySelector("[role=tab][aria-selected=true]")?.innerText')
 console.log('TAB',active);assert.equal(active.toLowerCase(),'back')
 await panel('Screenshots')
 const opener='image-candidate-picker-opener'
 const steam='Logo on the wall imported Steam artwork previews'
 const local='Logo on the wall local Steam screenshot previews'
 const steamReady=await read('return [...document.querySelectorAll("[data-smoke-id=image-candidate-picker-opener]")].find(e=>e.getAttribute("aria-label").startsWith("Logo on the wall imported Steam artwork previews"))?.clientWidth')
 if(!steamReady)await panel('Imported Steam artwork')
 const start=await seek(opener)
 assert(start.name.startsWith(steam))
 await key(enter)
 await expect('item')
 const cards=()=>read('return [...document.querySelectorAll("[data-image-candidate-item]")].map(e=>e.innerText)')
 const remote=await cards()
 console.log('STEAM CONTROL',JSON.stringify(remote))
 assert.equal(remote.length,2)
 assert.match(remote[0],/Estimated dimensions: 1920 x 1080px/)
 assert.match(remote[1],/may be low resolution/)
 assert(remote.every(t=>t.includes('Screenshot · 16:9')||t.includes('Screenshot · may be low resolution')))
 assert(!remote.some(t=>t.includes('Measured dimensions')))
 await capture('steam')
 await key(esc);await expect(opener)
 const ready=await read('return [...document.querySelectorAll(".repeated-visual-card button")].find(e=>e.innerText.trim()==="Find local Steam screenshots")?.clientWidth')
 if(!ready)await panel('Local Steam screenshots')
 await seek('Find local Steam screenshots');await key(enter)
 await wait(()=>read('return [...document.querySelectorAll("[data-smoke-id=image-candidate-picker-opener]")].some(e=>e.getAttribute("aria-label").startsWith("Logo on the wall local Steam screenshot previews"))'),'screenshot opener')
 const source=await seek(opener);assert(source.name.startsWith(local))
 await key(enter)
 await wait(async()=>{const c=await cards();return c.length===2&&c.every(t=>t.includes('Measured dimensions'))},'both card sizes')
 const shown=await cards()
 console.log('SCREENSHOTS',JSON.stringify(shown))
 const wide=shown.findIndex(t=>t.includes('169-wide.png'))
 assert(wide>=0);assert.match(shown[wide],/Wide screenshot/);assert.match(shown[1-wide],/heavy crop possible if filled to 16:9/)
 await expect('item')
 if(wide)await hit(tab)
 const choice=await expect('item')
 await capture('measured')
 await key(enter)
 const status=()=>read('const e=document.querySelector(".repeated-visual-card .editor-asset-status-card");const img=e?.querySelector("img"); return e&&[e.innerText,img?.naturalWidth,img?.naturalHeight]')
 await waitFor('chosen slot',async()=>{const s=await status();return s&&s[0].includes('169-wide.png')&&s[1]===1920&&s[2]===1080})
 console.log('OWNER',JSON.stringify(await status()))
 await expect(opener);await capture("returned");await key(enter)
 const picked=await expect('item')
 assert.equal(picked.item,choice.item);assert.equal(picked.current,'true')
 await key(esc);await expect(opener)
 await capture('result')
 console.log('PASS Back role and editable label, Steam estimates, switching, measured screenshots, exact selection and return')

}
console.log('START',mode)
try{
 await wait(async()=>{try{return (await req('GET','/status')).ready}catch{return false}},'driver')
 session=(await req('POST','/session',{capabilities:{alwaysMatch:{browserName:'webview2','ms:edgeOptions':{debuggerAddress:'127.0.0.1:9333'}}}})).sessionId
 assert(session)
 assert.equal(await req('GET','/session/'+session+'/url'),'http://localhost:5173/')
 await wait(()=>read('return !!document.querySelector("#home-title")'),'Home')
 const identity=native('identify');mainHwnd=identity.main;appPid=identity.pid
 assert.equal(Number(appPid),Number(process.env.EXPECTED_PID))
 await prepareWindowsKeys()
 if(mode==='back')await backTest();else await discTest()
 console.log('PASS',mode)
}catch(e){
 console.log('STOP',mode,String(e.message).slice(0,650))
 if(session)try{console.log('AT',JSON.stringify(await read('return [document.activeElement?.outerHTML?.slice(0,125),document.querySelector("dialog[open],[role=dialog]")?.innerText.slice(0,200),document.querySelector("aside")?.innerText.slice(0,320)]')))}catch{}
 throw e
}finally{
 if(session)await req('DELETE','/session/'+session).catch(()=>{})
 if(winDriver)winDriver.kill()
 driver.kill()
}
