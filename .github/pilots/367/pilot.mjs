import assert from 'node:assert/strict'
import { spawn, execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync, appendFileSync, existsSync, readdirSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { setTimeout as sleep } from 'node:timers/promises'

assert.equal(process.env.GITHUB_ACTIONS, 'true')
assert.equal(process.env.PILOT_HOST_TYPE, 'github-hosted')


const scenario = process.env.MATRIX_SURFACE
assert(['disc','case'].includes(scenario))
const disc = scenario === 'disc'
const evidence = resolve('../evidence',scenario)
const folder = join(process.env.RUNNER_TEMP,'async367-'+scenario)
mkdirSync(evidence,{recursive:true}); mkdirSync(folder)
const exe = resolve('src-tauri/target/release/app.exe')
const fixture = join(folder,scenario+'-large-legacy.json')
const sha = b=>createHash('sha256').update(b).digest('hex')
const {createPerformanceFixture} = await import(pathToFileURL(resolve('scripts/performance/fixtures.mjs')))
writeFileSync(fixture,JSON.stringify(createPerformanceFixture(scenario+'-small').project))
const make=(name,width,height,color)=>{
  const path=join(folder,name+'.png')
  execFileSync('python',['-c','from PIL import Image; import sys,random; w,h=map(int,sys.argv[2:4]); im=Image.frombytes("RGB",(w,h),random.Random(367).randbytes(w*h*3)) if sys.argv[4]=="noise" else Image.new("RGB",(w,h),tuple(map(int,sys.argv[4].split(",")))); im.save(sys.argv[1],compress_level=1)',path,String(width),String(height),color])
  return path
}
const original=make('original',127,63,'219,28,77')
const older=make('older',4000,3000,'noise')
const newer=make('newer',141,73,'15,197,94')
const invalid=join(folder,'invalid.png')
writeFileSync(invalid,'This disposable file is not an image.')
const receipt={source:process.env.TESTED_COMMIT,scenario,executableSha256:sha(readFileSync(exe)),events:[]}
function record(event, details = {}) {
  receipt.events.push({ event, ...details })
  writeFileSync(join(evidence, 'receipt.json'), JSON.stringify(receipt, null, 2))
  console.log(event, details)
}
function policy() {
  assert.match(readFileSync('docs/SOFTWARE_NAVIGATION.md', 'utf8'), /before each planned action/)
}
function nativeHelper(...args) {
  const result = execFileSync(process.env.PICKER_HELPER, [exe, fixture, ...args], { timeout: 30000, encoding: 'utf8' })
  record(args.length ? 'Native process identity' : 'Owned Windows Open dialog', { result: result.trim() })
}
const driver = spawn('tauri-driver.exe', ['--native-driver', process.env.EDGE_DRIVER], { stdio: 'inherit', windowsHide: true })
let session
async function request(method, path, payload) {
  const response = await fetch('http://127.0.0.1:4444' + path, {
    method, ...(payload === undefined ? {} : {headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}),
    signal: AbortSignal.timeout(path === '/session' ? 105000 : 30000),
  })
  const { value } = await response.json()
  if (!response.ok || value?.error) throw new Error(method + ' ' + path + ': ' + JSON.stringify(value).slice(0, 1400))
  return value
}
const cmd = (method, path, payload) => request(method, '/session/' + session + path, payload)
async function waitFor(description, observe, timeout = 15000) {
  const started = Date.now()
  do {
    const result = await observe()
    if (result) return result
    await sleep(200)
  } while (Date.now() - started < timeout)
  throw new Error('Timed out waiting for ' + description)
}
const elementId = 'element-6066-11e4-a52e-4f735466cecf'
async function all(selector) {
  const elements = await cmd('POST', '/elements', { using:'css selector', value:selector })
  return elements.map(e => e[elementId])
}
async function one(selector) {
  return waitFor(selector, async () => {
    const found = await all(selector)
    assert(found.length <= 1, 'Ambiguous control ' + selector)
    return found[0]
  })
}
const element = (id, suffix) => '/element/' + id + '/' + suffix
const prop = (id, name) => cmd('GET', element(id, 'property/' + name))
async function shot(name, id) {
  const png = Buffer.from(await cmd('GET', id ? element(id, 'screenshot') : '/screenshot'), 'base64')
  assert.equal(png.readUInt32BE(), 0x89504e47)
  writeFileSync(join(evidence, name + '.png'), png)
  record('WebView screenshot', {name, width:png.readUInt32BE(16), height:png.readUInt32BE(20), sha256:sha(png)})
}

const named = async xpath => waitFor(xpath, async () => {
  const found = await cmd('POST','/elements',{using:'xpath',value:xpath})
  assert(found.length <= 1, 'Ambiguous ' + xpath)
  return found[0]?.[elementId]
})
const click = async id => { policy(); await cmd('POST',element(id,'click'),{}) }
const button = label => named('//button[normalize-space(.)="' + label + '"]')
async function panel(name) {
  const xpath = '//details[summary/span[normalize-space(.)="' + name + '"]]'
  const id = await named(xpath)
  if (!await prop(id,'open')) await click(await named(xpath + '/summary'))
  assert.equal(await prop(id,'open'),true)
}
let mainHwnd, appPid, winDriver, winSession, sampler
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
function noteLimitation(message) {
  record('Native keyboard transport unavailable',{message})
  appendFileSync('docs/SOFTWARE_NAVIGATION.md','\nHosted #360: '+message+' No further native keyboard attempt. Continue independent UI Automation and embedded controls using their observed states.\n')
  policy()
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

const rect=id=>cmd('POST','/execute/sync',{script:
  'const {x,y,width,height}=arguments[0].getBoundingClientRect();return {x,y,width,height}',args:[{[elementId]:id}]})
async function movePointer(id, actions) {
  policy()
  await cmd('POST','/actions',{actions:[{type:'pointer',id,parameters:{pointerType:'mouse'},actions}]})
}
const txt=id=>cmd('GET',element(id,'text'))
const visibleText=async()=>txt(await one('body'))
async function keys(values){
  policy()
  const actions=values.map(([type,value])=>({type,value}))
  await cmd('POST','/actions',{actions:[{type:'key',id:'keyboard',actions}]})
}
const tap=async k=>keys([['keyDown',k],['keyUp',k]])
async function selectWord(){
  await keys([['keyDown','\uE009'],['keyDown','a'],['keyUp','a'],['keyUp','\uE009']])
}
async function nativeFocused(dlg){
  assert(dlg.ownerIsMain && !dlg.mainEnabled && dlg.focusWithinDialog)
  const active=(await win('POST','/session/'+winSession+'/element/active',{})).value.ELEMENT
  const endpoint='/session/'+winSession+'/element/'+active
  assert.equal(Number((await win('GET',endpoint+'/attribute/ProcessId')).value),appPid)
  assert.equal(String((await win('GET',endpoint+'/attribute/HasKeyboardFocus')).value).toLowerCase(),'true')
  return endpoint
}
async function acceptExport(name='export'){
  let dlg=await dialogIs(['Export PNG preflight','Save As'])
  if(dlg.dialog==='Export PNG preflight'){
    assert.equal(dlg.focusName,'Export PNG')
    const target=await nativeFocused(dlg)
    policy();await win('POST',target+'/value',{value:['\uE007']})
    dlg=await dialogIs(['Save As'])
  }
  assert.equal(dlg.focusName.replace(/:$/,''),'File name')
  const output=join(folder,name+'.png'),target=await nativeFocused(dlg)
  assert(!existsSync(output))
  policy();await win('POST',target+'/value',{value:['\uE009','a','\uE000',...output]})
  const after=await dialogIs(['Save As'])
  assert.equal(after.dialogHex,dlg.dialogHex);assert.equal(after.fileName,output)
  policy();await win('POST',target+'/value',{value:['\uE007']})
  await inApp()
  const data=await waitFor('exported PNG',()=>existsSync(output)&&readFileSync(output))
  assert.equal(data.readUInt32BE(),0x89504e47)
  writeFileSync(join(evidence,name+'.png'),data)
  record('Verified on-disk PNG',{sha256:sha(data),width:data.readUInt32BE(16),height:data.readUInt32BE(20)})
  return sha(data)
}
try {
  policy()
  await waitFor('driver ready',async()=>{try{return (await request('GET','/status'))?.ready}catch{return false}})
  session=(await request('POST','/session',{capabilities:{alwaysMatch:{'tauri:options':{application:exe}}}})).sessionId
  assert(session)
  const home=await one('#home-title')
  assert.equal(await cmd('GET',element(home,'text')),'Start a project')
  const origin=new URL(await cmd('GET','/url')).origin
  assert(['http://tauri.localhost','https://tauri.localhost','tauri://localhost'].includes(origin))
  const identity=native('identify'); mainHwnd=identity.main; appPid=identity.pid
  record('Exact standalone at Home',identity)
  await shot('01-home')

  await prepareWindowsKeys();assert(winSession)

  await click(await one('[data-smoke-id="home-load-project"]'))
  await dialogIs(['Open']);policy();nativeHelper()
  const preview=disc?'[data-smoke-id="disc-preview"]':'[data-smoke-id="case-preview-cover"]'
  await one(preview)
  const role='//details[summary[.//*[@role="heading" and @aria-level="2" and normalize-space(.)="Game Title"]]]'
  async function openTitle(){
    const section=await named(role)
    if(!await prop(section,'open'))await click(await named(role+'/summary'))
  }
  await openTitle()
  const toggle=await named(role+'//label[normalize-space(.)="Show game logo"]/input[@type="checkbox"]')
  if(!await prop(toggle,'checked'))await click(toggle)
  const input=await one(disc?'#title-artwork-upload':'#cover-title-artwork-upload')
  const send=async path=>{policy();await cmd('POST',element(input,'value'),{text:path})}
  const imageSelector=disc?'.disc-title-artwork-layer img':'.case-insert-title-artwork-control img'
  const shown=async(w,h)=>waitFor('decoded visible '+w+'x'+h+' game logo',()=>cmd('POST','/execute/sync',{
    script:'return [...document.querySelectorAll(arguments[0])].some(img=>img.naturalWidth===arguments[1] && img.naturalHeight===arguments[2])',
    args:[imageSelector,w,h]}))
  const output=async(name,color)=>{
    await panel('Project File');await click(await button('Export PNG'));await acceptExport(name)
    const info=JSON.parse(execFileSync('python',['-c','from PIL import Image; import hashlib,json,sys; im=Image.open(sys.argv[1]).convert("RGBA"); mark=tuple(map(int,sys.argv[2:])); n=sum(1 for p in im.getdata() if p[:3]==mark and p[3]==255); print(json.dumps(dict(w=im.width,h=im.height,digest=hashlib.sha256(im.tobytes()).hexdigest(),markerPixels=n)))',join(folder,name+'.png'),...color.map(String)],{encoding:'utf8'}))
    record('Decoded production PNG',{name,...info});assert(info.markerPixels>0);return info.digest
  }
  await send(original);await shown(127,63)
  await shot('02-original',await one(preview))
  const baseline=await output('original-export',[219,28,77])
  await openTitle()
  await send(invalid)
  const failure=await waitFor('current invalid-image feedback',async()=>{
    for(const id of await all('.preview-toast-stack .preview-toast-description, [role="status"], [role="alert"]')){
      const s=await txt(id);if(/unsupported|not supported|could not|cannot|invalid|unrecognized|not a supported|re-export|does not match|supported raster/i.test(s))return s
    }return false
  })
  record('Current invalid upload feedback',{message:failure.slice(0,360)})
  await shown(127,63)
  assert.equal(await output('invalid-export',[219,28,77]),baseline)
  await openTitle()
  const start=Date.now()
  await send(older);const next=Date.now();await send(newer);const secondSelected=Date.now()
  await shown(141,73);const visible=Date.now()
  record('Two real WebView upload selections',{olderBytes:readFileSync(older).length,secondBeganMs:next-start,secondVisibleMs:visible-start})
  const accepted=await output('newer-export',[15,197,94])
  assert.notEqual(accepted,baseline)
  await sleep(Math.max(0,16000-(Date.now()-next)))
  await openTitle()
  const slider=await one(disc?'#title-artwork-scale':'#cover-title-artwork-upload-scale')
  // WebDriver scrolls this native range into view without changing its value.
  policy();await cmd('POST','/actions',{actions:[{type:'wheel',id:'wheel',actions:[{type:'scroll',origin:{[elementId]:slider},x:0,y:0,deltaX:0,deltaY:0}]}]})
  const box=await rect(slider), x=Math.round(box.x+box.width*.74), y=Math.round(box.y+box.height/2)
  const hit=await cmd('POST','/execute/sync',{script:'return document.elementFromPoint(arguments[1],arguments[2]) === arguments[0]',args:[{[elementId]:slider},x,y]})
  assert(hit,'Scale must be visible and receive this pointer')
  const prior=await prop(slider,'value')
  const heldStart=Date.now();await send(older);const heldSelection=Date.now()
  await movePointer('slider',[{type:'pointerMove',origin:'viewport',x,y},{type:'pointerDown',button:0},{type:'pointerMove',origin:'viewport',x:x-8,y,duration:70}])
  const held=await prop(slider,'value');assert.notEqual(held,prior);const valueChanged=Date.now()
  await sleep(18000);await shown(141,73)
  const release=Date.now()
  await movePointer('slider',[{type:'pointerUp',button:0}])
  assert.equal(await prop(slider,'value'),held)
  await shot('03-preserved-newer',await one(preview))
  const placed=await output('placement-export',[15,197,94])
  assert.notEqual(placed,accepted)
  await openTitle()
  const menu=await button('Main Menu')
  await send(older);await click(menu);await one('#home-title')
  await click(await button('Help and local diagnostics'))
  const reportId=await one('#application-help-report')
  const getOutcomes=async()=>JSON.parse(await prop(reportId,'value')).records.filter(
    r=>r.workflowId===(disc?'image.disc-title-import':'image.case-artwork-import'))
  const outcomes=await waitFor('terminal outcomes in production Help',async()=>{
    const rows=await getOutcomes()
    if(rows.length===6 && rows.every(r=>r.status!=='running'))return rows
    await click(await button('Refresh report'));return false
  })
  record('Production Help request outcomes',{outcomes})
  assert.deepEqual(outcomes.map(r=>r.status),['success','failure','cancelled','success','cancelled','cancelled'])
  assert(outcomes.every((r,i)=>!i||r.requestId>outcomes[i-1].requestId))
  const olderElapsed=outcomes[2].elapsedMs,secondElapsed=outcomes[3].elapsedMs
  const olderFinishedAfterNewer=olderElapsed>secondSelected-start+secondElapsed+2
  const olderFinishedWhileHeld=outcomes[4].elapsedMs+2<release-heldSelection && outcomes[4].elapsedMs>valueChanged-heldStart+2
  record('Conservative native completion bounds',{olderElapsed,secondElapsed,secondSelectedMs:secondSelected-start,
    secondVisibleMs:visible-start,olderFinishedAfterNewer,heldElapsed:outcomes[4].elapsedMs,heldWindowMs:release-heldSelection,olderFinishedWhileHeld})
  assert(olderFinishedAfterNewer,'The newer upload must finish first')
  assert(olderElapsed+2<heldStart-next,'The older selection must finish before the next gesture trial starts')
  assert(olderFinishedWhileHeld,'The fifth request must finish before pointer release')
  await click(await one('button[aria-label="Close Help"]'));await click(await one('#home-resume-project'))
  await one(preview);await openTitle();await shown(141,73)
  assert.equal(await prop(await one(disc?'#title-artwork-scale':'#cover-title-artwork-upload-scale'),'value'),held)
  assert.equal(await output('resumed-export',[15,197,94]),placed)
  record('Home navigation retired the last selection; Resume retained artwork, placement and decoded pixels')
  record('Completed',{scenario})
} catch(error) {
  record('Stopped',{message:String(error.message).slice(0,1400),files:readdirSync(folder)})
  if(session){try{await shot('stopped');record('Observed WebView text',{text:(await visibleText()).slice(0,4800)})}catch{}}
  throw error
} finally {
  if (sampler && sampler.exitCode === null) sampler.kill()
  if(winDriver)winDriver.kill()
  if(session){try{await cmd('DELETE','')}catch{}}
  driver.kill()
}
