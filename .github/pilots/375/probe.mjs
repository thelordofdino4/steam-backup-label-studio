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
const exe=resolve('src-tauri/target/release/app.exe')
const sha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
assert.equal(sha,process.env.TESTED_COMMIT)
console.log('source',sha,'exe',createHash('sha256').update(readFileSync(exe)).digest('hex'))
function policy(){
 for(const f of ['AGENTS.md','README.md','docs/README.md','docs/TEXT_EDITOR_SMOKE_AUTOMATION.md'])readFileSync(f,'utf8')
 assert.match(readFileSync('docs/SOFTWARE_NAVIGATION.md','utf8'),/before each planned action/)
}
policy()
const driver=spawn('tauri-driver.exe',['--native-driver',process.env.EDGE_DRIVER],{stdio:'inherit',windowsHide:true})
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
  winDriver=spawn(process.env.NATIVE_KEYS_DRIVER,['127.0.0.1','4727'],{stdio:['pipe','inherit','inherit'],windowsHide:true})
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
const preflights={}
async function acceptExport(output){
  let dlg=await dialogIs(['Export PNG preflight','Save As'])
  if(dlg.dialog==='Export PNG preflight'){
    assert.equal(dlg.focusName,'Export PNG'); record('Owned export preflight')
    const target=await nativeFocused(dlg)
    policy();await win('POST',target+'/value',{value:['\uE007']})
    dlg=await dialogIs(['Save As'])
  }
  assert.equal(dlg.focusName.replace(/:$/,''),'File name')
  const target=await nativeFocused(dlg)
  assert(!existsSync(output))
  policy();await win('POST',target+'/value',{value:['\uE009','a','\uE000',...output]})
  const after=await dialogIs(['Save As'])
  assert.equal(after.dialogHex,dlg.dialogHex);assert.equal(after.fileName,output)
  policy();await win('POST',target+'/value',{value:['\uE007']})
  await inApp()
  console.log('Confirmed destination and return to SBLS')
}
async function measure(mode){
 policy()
 const m=JSON.parse(execFileSync('powershell.exe',['-NoProfile','-File',fileURLToPath(new URL('./measure.ps1',import.meta.url)),exe,mode],{encoding:'utf8'}))
 const view=await read('return [innerWidth,innerHeight,devicePixelRatio,location.origin]')
 console.log(mode,JSON.stringify({m,view}))
 assert(Math.abs(m.text-Number(process.env.TEXT_TARGET)/100)<0.001);assert.equal(m.dpi,Number(process.env.DPI_TARGET||96));assert(view[2]>0);assert.equal(view[3],'http://tauri.localhost')
}
async function pathDialog(title,output){
  const dlg=await dialogIs([title])
  assert.equal(dlg.focusName.replace(/:$/,''),'File name')
  const target=await nativeFocused(dlg)
  assert.equal(existsSync(output),title==='Open')
  policy();await win('POST',target+'/value',{value:['\uE009','a','\uE000',...output]})
  const after=await dialogIs([title])
  assert.equal(after.dialogHex,dlg.dialogHex);assert.equal(after.fileName,output)
  policy();await win('POST',target+'/value',{value:['\uE007']})
  await inApp()
  console.log('Confirmed destination and return to SBLS')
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
   if(name==='item'){
    const stats=await read('const e=document.activeElement,g=e.parentElement.getBoundingClientRect(),r=e.getBoundingClientRect(),a=e.querySelector(".image-candidate-picker-action").getBoundingClientRect();return {grid:[g.top,g.bottom],card:[r.top,r.bottom],action:[a.top,a.bottom],hit:e.contains(document.elementFromPoint(a.x+3,a.y+3))}')
    console.log('CARD',JSON.stringify(stats))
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
async function uia(needle,inside=false){
 let last
 try{await waitFor('UIA '+needle,()=>{
  policy()
  last=JSON.parse(execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-File',file('focus.ps1'),String(mainHwnd)],{encoding:'utf8',timeout:14000}).replace(/^\uFEFF/,'').trim())
  return last.owned&&last.focus&&last.role==='ControlType.Button'&&last.name.includes(needle)&&(!inside||last.ancestry.some(x=>x.name==='Local Steam Screenshots'))
 },8000)}finally{console.log('UIA',needle,last?.owned,last?.role,last?.name?.slice(0,90),last?.focus)}
}
async function panel(name,reverse=false){
 const q=await seek(name,reverse)
 if(!q.open){await key(enter);assert((await state()).open)}
}
const png=async tag=>{
 const output=resolve(process.env.RUNNER_TEMP,mode+'-'+tag+'.png')
 await seek('Export PNG');await key(enter)
 await acceptExport(output)
 await waitFor('exported PNG',()=>existsSync(output)&&readFileSync(output).length>1000,30000)
 await sleep(500)
 const p=PNG.sync.read(readFileSync(output)),digest=createHash('sha256').update(p.data).digest('hex')
 console.log('PNG',mode,tag,p.width,p.height,digest)
 return [p.width,p.height,digest]
}
async function textEdit(target){
 await seek(target)
 await hit(f10,shift);await expect('Add text')
 await key(esc);await expect(target)
 await hit(f10,shift);await key(enter)
 await wait(()=>read('return document.activeElement.dataset.smokeId==="inline-text-input"'),'inline text')
 await hit('a',ctrl)
 for(const c of 'access')await hit(c)
 await hit('a',ctrl)
 await hit(tab);await expect('inline-text-tab-presets')
 await hit(tab,shift)
 assert.deepEqual(await read('const e=document.activeElement;return [e.dataset.smokeId,e.selectionStart,e.selectionEnd]'),['inline-text-input',0,6])
 for(let i=0;i<3;i++)await hit(tab)
 await key(' ')
 assert.deepEqual(await read('return [...document.querySelectorAll(".contextual-text-ribbon-tab[aria-pressed=true]")].map(e=>[e.innerText,getComputedStyle(e).textDecorationLine])'),[['Artistic','underline']])
 console.log('TEXT',mode,'selection retained and Artistic pressed with underline')
 await seek('inline-text-done');await key(enter);await expect(target)
}

async function workflow(){
 if(mode==='disc'){
  await seek('home-new-disc');await uia('New Disc');await key(enter)
  await panel('Layout Presets')
  const save='Save current layout as preset'
  await seek(save);await key(' ');await expect('disc-preset-name')
  await key(esc);await expect(save)
  await textEdit('disc-preview')
 }else{
  await seek('home-new-case-insert');await key(enter)
  await seek('surface')
  for(const label of ['Front','Back','Spine']){
   if(label!=='Front')await key(right)
   const t=await expect('surface');assert.equal(t.name,label);assert.equal(t.selected,'true')
   assert.equal(await read('return document.querySelectorAll("[role=tab][aria-selected=true]").length'),1)
   if(label==='Back'){
    await panel('Screenshots')
    await seek('Show screenshots');await key(' ')
    assert(await read('return document.activeElement.checked'))
    await seek('Add screenshot/supporting art')
    await seek('Show screenshots',true);await key(' ')
    await seek('surface',true)
   }
  }
  await hit(tab)
  const mirror='case-spine-mirror-toggle',old=await expect(mirror)
  await key(' ');assert.equal((await expect(mirror)).pressed,String(old.pressed==='false'))
  await panel('Vertical Game Logo or Game Title')
  await seek('left-spine-title-artwork-upload-enabled')
  await seek('case-settings:left:title')
  await seek('surface',true);await key(home);assert.equal((await expect('surface')).name,'Front')
  await panel('Company Logos')
  await seek('cover-developer-logo-upload-enabled')
  await textEdit('case')
 }
 await panel('Project File',true)
 if(mode==='disc'){
  await seek('New Case Insert');await key(enter);await expect('Save')
  await hit(tab,shift);await expect('Cancel')
  await hit(tab);await expect('Save');await key(esc);await expect('New Case Insert')
 }
 const output=resolve(process.env.RUNNER_TEMP,mode+'-Projektdateiname'.repeat(6)+'.sbls')
 await seek('Save Project',mode==='disc');await key(enter);await pathDialog('Save As',output)
 await waitFor('package',()=>existsSync(output)&&readFileSync(output).length>100)
 await sleep(750)
 console.log('SAVED',mode,readFileSync(output).length,'focus',JSON.stringify(await state()))
 const a=await png('original')
 await seek('Main Menu',true);await key(enter)
 await wait(()=>read('return !!document.querySelector("#home-title")'),'clean return to Home')
 await seek('home-load-project');await key(enter);await pathDialog('Open',output)
 await wait(()=>read('return !!document.querySelector("aside.sidebar")'),'project editor')
 await sleep(600)
 await panel('Project File')
 const b=await png('reopened')
 assert.deepEqual(a,b)
 console.log('PARITY',mode,'long filename project reopened and decoded pixels matched')
}
async function picker(){
 const {createBlankDiscSavedProject}=await import(pathToFileURL(resolve('src/project/blankDiscProject.ts')).href)
 const project=createBlankDiscSavedProject()
 const long='Spielbeschreibung'.repeat(10)
 const id=mode==='solo'?2099375:2099309
 project.game.selectedSteamGame={appId:id,title:long,developer:[],publisher:[],releaseDate:'',genres:[],categories:[],artwork:[],storeUrl:'https://store.steampowered.com/app/'+id+'/'}
 const fixture=resolve(process.env.RUNNER_TEMP,mode+'Screenshots'.repeat(8)+'.json')
 writeFileSync(fixture,JSON.stringify(project))
 policy();execFileSync('python',[file('screenshots.py'),mode],{stdio:'inherit'})
 await seek('home-load-project');await key(enter);await pathDialog('Open',fixture)
 await wait(()=>read('return !!document.querySelector(".disc-preview")'),'loaded Disc')
 await panel('Background Image')
 const find='Find local Steam screenshots'
 const control='[data-smoke-id="image-candidate-picker-opener"]'
 const area=()=>read('const e=[...document.querySelectorAll(".artwork-feature-card button")].find(x=>x.textContent.trim()==="Find local Steam screenshots");return e&&[e.getBoundingClientRect().width,e.closest(".artwork-feature-card").innerText.includes("Spielbeschreibung".repeat(10)),e.closest("aside").clientWidth,e.closest("aside").scrollWidth]')
 const prep=await area();console.log('LONG title',prep);assert(prep)
 if(!prep[0])await panel('Local Steam screenshots')
 const sizes=await area();assert(sizes[1]);
 assert(await read('return [...document.querySelectorAll(".artwork-feature-card .hint")].some(e=>e.innerText.includes("Spielbeschreibung".repeat(10))&&e.clientWidth>0&&e.scrollWidth<=e.clientWidth+1)'))
 assert(sizes[3]<=sizes[2]+1,'long game title pushed controls outside sidebar')
 await seek(find);await key(enter)
 await wait(()=>read('return !!document.querySelector("button[aria-label^=\\"Local Steam screenshot previews.\\"]")'),'opener')
 const opener='image-candidate-picker-opener'
 const start=await seek(opener)
 assert(start.name.startsWith('Local Steam screenshot previews.'))
 const bg=()=>read('return document.querySelector("#disc-background-status").textContent')
 const initial=await bg()
 await key(enter)
 const first=await expect('item')
 if(mode==='solo'){
   assert.equal(await read('return document.querySelectorAll("[data-image-candidate-item-id]").length'),1)
   await uia('Screenshot_2026',true)
   await hit(tab);await expect('image-candidate-picker-close')
   await hit(tab,shift);await expect('item');await key(enter)
   await waitFor('single background',async()=>(await bg()).includes('Screenshot_2026'))
   await expect(opener)
   console.log('SOLO long filename, full card and usable action confirmed')
   return
 }
 const label=()=>read('return document.activeElement.querySelector("strong").textContent.match(/309-(?:alpha|beta)\\.png/i)[0]')
 await uia(await label(),true)
 await hit(tab);const second=await expect('item');assert.notEqual(first.item,second.item)
 const title=await label()
 await hit(tab);await expect('image-candidate-picker-close');await uia('Close',true)
 await hit(tab,shift);assert.equal((await expect('item')).item,second.item)
 await key(esc);await expect(opener);await uia('Local Steam screenshot previews.')
 assert.equal(await bg(),initial)
 await key(enter);await hit(tab,shift);await key(enter);await expect(opener)
 assert.equal(await bg(),initial)
 await key(enter);await hit(tab);await key(enter)
 await waitFor('chosen background',async()=>(await bg()).includes(title))
 await expect(opener);await key(enter)
 const picked=await expect('item')
 assert.equal(picked.item,second.item);assert.equal(picked.current,'true')
 await uia(title,true)
 await key(esc);await expect(opener)
 console.log('PICKER long title, modal wrap, Escape, Close, selection, focus and UIA confirmed')
}
async function menu(){
 await seek('home-new-disc')
 await inApp()
 const measure=()=>{
  policy()
  const s=JSON.parse(execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-File',file('menustate.ps1'),String(mainHwnd),String(appPid)],{encoding:'utf8',timeout:14000}).replace(/^\uFEFF/,'').trim())
  console.log('MENU',JSON.stringify(s))
  return s
 }
 const send=async value=>{
  policy()
  await win('POST','/session/'+winSession+'/keys',{value:[value]})
  await sleep(450)
  return measure()
 }
 async function showFile(){
  const bar=await send(f10)
  assert(bar.active && (bar.owned || bar.top==='File'))
  const item=bar.item ? bar : await send('\uE015')
  assert(item.active && (bar.top==='File'||item.top==='File'||item.owned) && item.item.startsWith('New Disc Project'))
 }
 try{
  assert(!measure().active)
  await showFile()
  const back=await send(esc)
  if(back.active)await send(esc)
  assert(!measure().active)
  await expect('home-new-disc')
  await showFile()
  assert(!(await send(enter)).active)
  await wait(()=>read('return !!document.querySelector(".disc-preview")'),'New Disc from menu')
  console.log('MENU F10 File, Escape, restore, New Disc Project')
 }finally{
  // Leave a native menu before sending any WebView request.
  for(let i=0;i<2&&measure().active;i++)await send(esc)
 }
}
async function speech(){
 const log=()=>readFileSync(process.env.NVDA_SAMPLE_LOG,'utf8')
 await sleep(2300)
 let matches=0
 for(const [button,needle] of [['home-load-project','Load Project'],['home-new-disc','New Disc'],['home-new-case-insert','New Case Insert']]){
  const offset=log().length
  await key(tab)
  await expect(button)
  await sleep(2600)
  const speechLog=log().slice(offset).split(/\r?\n/).filter(s=>/speaking|speech sequence/i.test(s))
  const named=speechLog.some(s=>s.toLowerCase().includes(needle.toLowerCase()))
  const role=speechLog.some(s=>/\bbutton\b/i.test(s))
  console.log('NVDA',button,'speech lines',speechLog.length,'expected name',named,'role button',role)
  if(named&&role)matches++
 }
 console.log('NVDA matched focus announcements',matches,'of 3. No audio recording.')
 assert.equal(matches,3)
}
console.log('START',mode)
try{
 await wait(async()=>{try{return (await req('GET','/status')).ready}catch{return false}},'driver')
 session=(await req('POST','/session',{capabilities:{alwaysMatch:{'tauri:options':{application:exe}}}})).sessionId
 assert(session)
 await wait(()=>read('return !!document.querySelector("#home-title")'),'Home')
 await sleep(700)
 await measure('cold')
 const identity=native('identify');mainHwnd=identity.main;appPid=identity.pid
 await prepareWindowsKeys();assert(winSession)
 if(mode==='picker'||mode==='solo')await picker();else if(mode==='speech')await speech();else if(mode==='menu')await menu();else await workflow()
 console.log('PASS',mode)
}catch(e){
 console.log('STOP',mode,String(e.message).slice(0,1200))
 if(session){try{console.log('AT',JSON.stringify(await state()),await read('return [document.title.slice(0,30),document.querySelector("dialog[open],[role=dialog]")?.innerText.slice(0,200),document.querySelector("aside")?.innerText.slice(0,380)]'))}catch{}}
 throw e
}finally{
 if(session)await req('DELETE','/session/'+session).catch(()=>{})
 if(winDriver)winDriver.kill()
 driver.kill()
}
