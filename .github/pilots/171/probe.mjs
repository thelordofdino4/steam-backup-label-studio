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
 for(const f of ['AGENTS.md','README.md','docs/README.md','docs/TEXT_EDITOR_SMOKE_AUTOMATION.md'])readFileSync(f,'utf8')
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

const mode='disc',variant=process.argv[2]
assert(['light','mixed'].includes(variant))
console.log('SCENE',variant)
const load=path=>import(pathToFileURL(resolve('src/'+path+'.ts')).href)
const {createBlankDiscSavedProject}=await load('project/blankDiscProject')
const item=createBlankDiscSavedProject()
const size={width:600,height:300},bg=new PNG(size)
for(let y=0;y<size.height;y++)for(let x=0;x<size.width;x++){
 const light=y>=195&&(variant==='light'||x>=300)
 const v=light?255:0
 bg.data.set([v,v,v,255],(y*size.width+x)*4)
}
Object.assign(item.background,{enabled:true,imageDataUrl:'data:image/png;base64,'+PNG.sync.write(bg).toString('base64'),imageSize:size})
const t=item.discText,marker='READ ME'
t.settings.customNote=true
t.values.customNote=marker
Object.assign(t.layout.customNote,{x:0,y:75,width:47,fontSizePt:13})
Object.assign(t.styles.customNote,{color:'#ffffff',contrast:'none',bold:true,italic:true,backgroundEnabled:false,backgroundColor:'#000000'})

const path=(suffix)=>resolve(process.env.RUNNER_TEMP,mode+suffix)
const fixture=path('-readability.sbls.json')

const select=async expression=>{const e=await read('return '+expression)
 assert(e,'Missing '+expression);return e['element-6066-11e4-a52e-4f735466cecf']}
async function click(expr){
 const e=await select(expr)
 await cmd('/element/'+e+'/click',{})
 await sleep(235)
}
const q=s=>'document.querySelector('+JSON.stringify(s)+')'
const named=(s,n)=>'[...document.querySelectorAll('+JSON.stringify(s)+')].find(el=>el.textContent.trim()==='+JSON.stringify(n)+')'
const project=async name=>{
 const s=named('summary .panel-summary-title','Project File')+'.closest("details")'
 if(!(await read('return '+s+'.open')))await click(s+'.querySelector("summary")')
 await click(named('details[open] button',name))
}
const stage='.preview-viewport-stage'
const cam=()=>read(`
 const s=document.querySelector('.preview-viewport-stage'),v=s.parentElement,r=v.querySelector('.preview-viewport-controls'),p=r.firstElementChild,c=s.firstElementChild
 const rect=n=>{const {x,y,width:w,height:h,right:R,bottom:B}=n.getBoundingClientRect();return {x,y,w,h,R,B}}
 const css=k=>parseFloat(s.style.getPropertyValue('--preview-viewport-'+k))
 const zoom=css('zoom')
 const buttons=[...p.querySelectorAll('button')]
 const inside=n=>{const b=rect(n);return n.contains(document.elementFromPoint(b.x+b.w/2,b.y+b.h/2))}
 return {z:zoom,x:css('pan-x'),y:css('pan-y'),v:rect(v),s:rect(s),c:rect(c),r:rect(r),p:rect(p),sw:s.offsetWidth,sh:s.offsetHeight,cw:c.offsetWidth,ch:c.offsetHeight,b:rect(buttons[0]).w,
 chrome:[r,p].map(el=>[getComputedStyle(el).overflowX,getComputedStyle(el).overflowY,el.scrollLeft,el.scrollTop]),
 hit:buttons.every(inside),visible:p.innerText.trim(),aria:[r,...buttons].map(el=>el.getAttribute('aria-label')),tips:[r,...buttons.slice(0,3)].map(el=>el.title),armed:v.classList.contains('is-space-pan-armed'),panning:v.classList.contains('is-panning'),ids:[...c.querySelectorAll('[data-preview-editable-id]')].map(n=>n.dataset.previewEditableId)}
`)
const xyz=t=>[t.z,t.x,t.y]
const info=t=>[...xyz(t),t.c.x,t.c.y,t.c.w,t.c.h]
const fit=t=>assert.deepEqual(xyz(t),[1,0,0])
async function measure(w=0,h=0){
 policy()
 const n=JSON.parse(execFileSync('powershell.exe',['-NoProfile','-File',file('measure.ps1'),String(w),String(h)],{encoding:'utf8'}))
 const web=await read('return [innerWidth,innerHeight,devicePixelRatio,location.origin]')
 console.log('CLIENT',JSON.stringify({native:n.client,dpi:n.dpi,web}))
 assert.deepEqual(web,[...n.client,1,'http://localhost:5173']);assert.equal(n.dpi,96)
 if(w)assert.deepEqual(n.client,[w,h])
}
async function open(f){
 await click(q('[data-smoke-id=home-load-project]'))
 await pathDialog('Open',f)
 await wait(()=>read('return !!'+q(stage)),'preview')
 await sleep(600)
 const initial=await cam()
 console.log('OPEN',mode,JSON.stringify(info(initial)),initial.ids)
 fit(initial)
}
const pkg=path('-proof.sbls')
const hash=data=>createHash('sha256').update(data).digest('hex')
async function save(first=false){
 const before=first?null:hash(readFileSync(pkg))
 await project('Save Project')
 if(first)await pathDialog('Save As',pkg)
 await waitFor('package write',()=>existsSync(pkg)&&hash(readFileSync(pkg))!==before)
 await sleep(650)
 const projectData=JSON.parse(execFileSync('python',['-c','import zipfile,sys;sys.stdout.buffer.write(zipfile.ZipFile(sys.argv[1]).read("project.json"))',pkg]))
 console.log('SAVED',JSON.stringify(projectData.discText.styles.customNote),JSON.stringify(projectData.discText.layout.customNote))
 return projectData
}
async function reopen(){
 await project('Main Menu')
 await wait(()=>read('return !!document.querySelector("#home-title")'),'Home after save')
 await open(pkg)
}
const fix=named('.contextual-text-ribbon-command-button','Fix readability')
const active=()=>read('return document.activeElement?.dataset?.smokeId||document.activeElement?.innerText?.trim()?.slice(0,24)||document.activeElement.tagName')
async function ready(){
 const heading=named('summary [role=heading]','Additional Text')+'.closest("summary")'
 if(!await read('return '+heading+'.parentElement.open'))await click(heading)
 const edit=named('[data-smoke-id=disc-sidebar-text-customNote] button','Edit in preview')
 await click(edit)
 const art=q('[data-smoke-id=inline-text-tab-art]')
 await wait(()=>read('return !!'+art),'ribbon')
 await click(art)
 await wait(()=>read('return !!'+fix),'Fix readability')
 const trail=[]
 for(let i=0;i<18;i++){
  trail.push(await active())
  if(await read('return document.activeElement==='+fix))break
  await key('\uE004')
 }
 console.log('TAB',trail)
 const bounds=await read('const b='+fix+',a='+art+';const r=b.getBoundingClientRect(),c=b.closest("[data-ribbon-group]").getBoundingClientRect(),s=getComputedStyle(b);return {button:[r.x,r.y,r.width,r.height],card:[c.x,c.y,c.width,c.height],fit:b.clientWidth>=b.scrollWidth&&r.x>=c.x-1&&r.right<=c.right+1&&r.top>=c.top-1&&r.bottom<=c.bottom+1, hit:b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),focus:b.matches(":focus-visible"),outline:s.outline,active:a.getAttribute("aria-pressed")}')
 console.log('BUTTON',JSON.stringify(bounds))
 assert(bounds.hit&&bounds.focus&&bounds.fit&&bounds.active==='true'&&bounds.button[3]>=24)
}
const layer=async()=>{
 const v=await read('const el=document.querySelector(".disc-text-layer-image"),r=el.getBoundingClientRect();return {url:el.currentSrc,ok:el.complete&&el.naturalWidth>0,box:[r.x,r.y,r.width,r.height]}')
 assert(v.ok)
 const svg=decodeURIComponent(v.url.slice(v.url.indexOf(',')+1))
 const tag=svg.match(/<text\s[^>]+>/)?.[0]
 assert(tag&&svg.includes(marker))
 console.log('TEXT',v.box,tag.slice(0,362))
 return {svg,box:v.box,tag}
}
async function screenshot(label){
 const img=Buffer.from(await req('GET','/session/'+session+'/screenshot'),'base64')
 writeFileSync(resolve(process.env.RUNNER_TEMP,'evidence',label+'.png'),img)
 return PNG.sync.read(img)
}
async function png(label){
 const dest=path('-'+label+'.png')
 await project('Export PNG');await acceptExport(dest)
 await waitFor('file',()=>existsSync(dest)&&readFileSync(dest).length>1000)
 await sleep(500)
 const p=PNG.sync.read(readFileSync(dest)),digest=hash(p.data)
 console.log('RGBA',label,p.width,p.height,digest)
 return {p,digest}
}
function density(p,box,mask){
 const [x,y,w,h]=box
 const counts=[0,0],totals=[0,0]
 for(let row=Math.round(y+.72*h);row<y+.78*h;row++)for(let col=Math.round(x+.385*w);col<x+.615*w;col++){
  const k=col<x+.5*w?0:1,i=(row*p.width+col)*4
  totals[k]++
  if(mask(p.data[i],p.data[i+1],p.data[i+2]))counts[k]++
 }
 return counts.map((c,i)=>c/totals[i])
}
async function compare(label,visible){
 const screen=await screenshot(label)
 const {p,digest}=await png(label)
 const rect=[3,3,p.width-6,p.height-6]
 const dark=(r,g,b)=>variant==='mixed'?[r,g,b].every(c=>Math.abs(c-102)<=1):Math.max(r,g,b)<90
 const light=(r,g,b)=>Math.min(r,g,b)>190
 for(const [name,mask] of [['dark',dark],['light',light]]){
  const preview=density(screen,visible.box,mask),exported=density(p,rect,mask)
  console.log('INK',label,name,JSON.stringify({preview,exported}))
  assert(preview.every((v,i)=>Math.abs(v-exported[i])<.19),'preview differs from raster')
  if(name==='dark'){
   const min=variant==='mixed'?.35:.045
   assert(preview[1]>min&&exported[1]>min,'expected actual plate or dark lettering on white')
  }
  if(name==='light'&&variant==='mixed')assert(preview[0]>.04&&exported[0]>.04,'expected light ink over dark')
 }
 return digest
}
async function test(){
 writeFileSync(fixture,JSON.stringify(item))
 await measure()
 await open(fixture)
 if(variant==='light')await measure(900,650)
 const original=await layer()
 assert(original.tag.includes('fill:#ffffff'))
 await ready()
 await screenshot('command')
 await key('\uE007')
 const selected=()=>read('return [document.querySelector("[data-ribbon-group=text-color] input")?.value,document.querySelector("[data-smoke-id=inline-text-checkbox-background]")?.checked]')
 await wait(async()=>{const v=await selected();return variant==='light'?v[0]==='#000000':v[1]},'style change '+variant)
 console.log('APPLIED',await selected(),await active())
 assert.equal(await active(),'Fix readability')
 await key('\uE00D')
 await wait(()=>read('return document.body.innerText.includes("Text already has good contrast.")'),'no-op status')
 console.log('NOOP',await selected())
 await click(q('[data-smoke-id=inline-text-done]'))
 await sleep(500)
 const after=await layer()
 assert.notEqual(after.svg,original.svg)
 if(variant==='light')assert(after.tag.includes('fill:#000000'))
 else assert(after.tag.includes('fill:#ffffff')&&after.svg.includes('fill-opacity="0.6"'))
 const doc=await save(true),stored=doc.discText
 assert.equal(stored.values.customNote,marker)
 const st=stored.styles.customNote
 assert.equal(st.color,variant==='light'?'#000000':'#ffffff')
 assert.equal(st.backgroundEnabled,variant==='mixed')
 if(variant==='mixed')assert.equal(st.backgroundOpacity,0.6)
 for(const field of ['fontFamily','italic','bold','underline','contrast','backgroundPadding','borderRadius','borderEnabled'])assert.equal(st[field],t.styles.customNote[field])
 for(const field of ['x','y','width','fontSizePt','align','mode'])assert.equal(stored.layout.customNote[field],t.layout.customNote[field],field)
 await sleep(4500)
 const digest=await compare('applied',after)
 await reopen()
 const restored=await layer()
 assert.equal(hash(restored.svg),hash(after.svg),'SVG equality')
 await sleep(4500)
 assert.equal(await compare('reopened',restored),digest)
 console.log('PREVIEW and decoded PNG identical after Save/Open',hash(after.svg),digest)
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
 await test()
 console.log('PASS',variant)
}catch(e){
 console.log('STOP',mode,String(e.message).slice(0,650))
 if(session)try{console.log('AT',JSON.stringify(await read('return [document.activeElement?.outerHTML?.slice(0,125),document.querySelector("dialog[open],[role=dialog]")?.innerText.slice(0,200),document.querySelector("aside")?.innerText.slice(0,320)]')),JSON.stringify(await cam()))}catch{}
 throw e
}finally{
 if(session)await req('DELETE','/session/'+session).catch(()=>{})
 if(winDriver)winDriver.kill()
 driver.kill()
}
