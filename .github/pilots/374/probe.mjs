import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {readFileSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import {setTimeout as sleep} from 'node:timers/promises'
import {fileURLToPath} from 'node:url'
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
const picker=(helper,title,dest)=>{
 policy()
 execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-File',file(helper+'.ps1'),exe,title,dest,resolve(file('.'))],{stdio:'inherit',timeout:40000})
}
const inspect=(script,...args)=>cmd('/execute/sync',{script,args})
const click=async el=>{
 assert(el)
 await inspect('arguments[0].scrollIntoView({block:"center",inline:"nearest",behavior:"instant"})',el)
 await cmd('/element/'+el['element-6066-11e4-a52e-4f735466cecf']+'/click',{})
 await sleep(200)
}
const css=sel=>inspect('return document.querySelector(arguments[0])',sel)
const open=async name=>{
 const holder=await inspect('return [...document.querySelectorAll("aside.sidebar summary .panel-summary-title")].find(e=>e.textContent.trim()===arguments[0])?.closest("details")??null',name)
 assert(holder,name)
 if(!await inspect('return arguments[0].open',holder))await click(await inspect('return arguments[0].querySelector(":scope>summary")',holder))
 assert(await inspect('return arguments[0].open',holder))
 return holder
}
const png=async tag=>{
 const dest=resolve(process.env.RUNNER_TEMP,'out-'+process.env.DPI_TARGET+'-'+tag+'.png')
 const panel=await open('Project File')
 await click(await inspect('return [...arguments[0].querySelectorAll("button")].find(e=>e.textContent.trim()==="Export PNG")',panel))
 await acceptExport(dest)
 try{await waitFor('exported PNG',()=>existsSync(dest)&&readFileSync(dest).length>1000,30000)}catch(e){
  console.log('Export status',await read('return [...document.querySelectorAll("[role=status], [role=alert], aside.sidebar details")].map(e=>e.innerText).filter(t=>/PNG|exported/i.test(t)).map(t=>t.slice(0,280))'))
  throw e
 }
 await sleep(360)
 const p=PNG.sync.read(readFileSync(dest)),digest=createHash('sha256').update(p.data).digest('hex')
 console.log('PNG',tag,p.width,p.height,digest)
 return [p.width,p.height,digest]
}
async function measure(mode){
 policy()
 const m=JSON.parse(execFileSync('powershell.exe',['-NoProfile','-File',fileURLToPath(new URL('./measure.ps1',import.meta.url)),exe,mode],{encoding:'utf8'}))
 const view=await read('return [innerWidth,innerHeight,devicePixelRatio,location.origin]')
 console.log(mode,JSON.stringify({m,view}))
 assert(Math.abs(m.text-Number(process.env.TEXT_TARGET)/100)<0.001);assert.equal(m.dpi,Number(process.env.DPI_TARGET||96));assert(view[2]>0);assert.equal(view[3],'http://tauri.localhost')
 assert.equal(m.work[2],Number(process.env.MODE_WIDTH))
 assert(m.work[3]<=Number(process.env.MODE_HEIGHT)&&m.work[3]>0)
 assert.equal(view[2],m.dpi/96)
 for(const i of [0,1])assert(Math.abs(m.client[i]-view[i]*view[2])<=Math.ceil(view[2]))
 assert.equal(m.maximized,mode==='maximize')
 if(!m.maximized) assert(m.fit)
 if(m.dpi===192)assert.equal(m.work[3],984)
}
try{
 await wait(async()=>{try{return (await req('GET','/status')).ready}catch{return false}},'driver')
 session=(await req('POST','/session',{capabilities:{alwaysMatch:{'tauri:options':{application:exe}}}})).sessionId
 assert(session)
 await wait(()=>read('return !!document.querySelector("#home-title")'),'Home')
 await sleep(700)
 await measure('cold')
 const focus=()=>read(`const e=document.activeElement,r=e.getBoundingClientRect();return [e.dataset.smokeId,r.top,r.bottom,innerHeight,e.matches(':focus-visible')]`)
 for(const id of ['home-load-project','home-new-disc','home-new-case-insert']){
  await key('\uE004')
  const f=await focus()
  console.log('Home focus',JSON.stringify(f));assert.equal(f[0],id);assert(f[1]>=0&&f[2]<=f[3]&&f[4])
 }
 const identity=native('identify');mainHwnd=identity.main;appPid=identity.pid
 await prepareWindowsKeys();assert(winSession)
 await click(await css('[data-smoke-id=home-load-project]'))
 picker('file-dialog','Open',file('pattern.sbls'))
 await wait(()=>css('.background-image-layer'),'patterned Disc')
 await sleep(500)
 const template=await open('Template')
 const summary=await inspect('return arguments[0].querySelector(":scope>summary")',template)
 await click(summary);await click(summary)
 await key('\uE004')
 const keyboard=await inspect('const e=document.activeElement,b=e.getBoundingClientRect();return [arguments[0].contains(e),e.id||e.tagName,b.top,b.bottom,innerHeight,e.matches(":focus-visible")]',template)
 console.log('Template focus',JSON.stringify(keyboard));assert(keyboard[0]&&keyboard[2]>=0&&keyboard[3]<=keyboard[4]&&keyboard[5])
 const fit=async()=>{
  const r=await read('const a=document.querySelector("aside.sidebar"),b=document.querySelector(".disc-preview").getBoundingClientRect(),s=document.querySelector(".preview-viewport-stage").getBoundingClientRect();return [a.clientWidth,a.scrollWidth,[b.x,b.y,b.width,b.height],[s.x,s.y,s.width,s.height],b.top>=s.top-1&&b.left>=s.left-1&&b.right<=s.right+1&&b.bottom<=s.bottom+1&&b.width>0,document.querySelector(".preview-viewport").dataset.previewViewportZoom]')
  console.log('Disc fit',JSON.stringify(r));assert(r[4]&&r[0]>=r[1]&&r[5]==='100')
 }
 await fit()
 const rail=await css('.preview-viewport-controls')
 const [x,y]=await inspect('const r=arguments[0].getBoundingClientRect();return [Math.floor(r.left+r.width/2),Math.floor(r.top+r.height/2)]',rail)
 await cmd('/actions',{actions:[{type:'pointer',id:'rail',parameters:{pointerType:'mouse'},actions:[{type:'pointerMove',origin:'viewport',x,y,duration:165}]}]});await sleep(320)
 await click(await css('.preview-viewport-controls button[aria-label^="Zoom in"]'))
 const zoom=await read('return Number(document.querySelector(".preview-viewport").dataset.previewViewportZoom)')
 console.log('Zoom',zoom);assert(zoom>100)
 await click(await css('.preview-viewport-fit-button'))
 await sleep(600);await fit()
 const a=await png('cold')
 await measure('maximize');await fit()
 assert.deepEqual(await png('max'),a)
 await measure('restore');await fit()
 assert.deepEqual(await png('restored'),a)
 console.log('PASS native keyboard, Disc Fit and decoded exports before and after resize')
}finally{
 if(session)await req('DELETE','/session/'+session).catch(()=>{})
 if(winDriver)winDriver.kill()
 driver.kill()
}
