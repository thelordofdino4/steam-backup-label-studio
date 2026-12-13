import assert from 'node:assert/strict'
import { spawn, execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync, appendFileSync, existsSync, readdirSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { setTimeout as sleep } from 'node:timers/promises'

assert.equal(process.env.GITHUB_ACTIONS, 'true')
assert.equal(process.env.PILOT_HOST_TYPE, 'github-hosted')


const scenario='live-warframe'
const evidence=resolve('../evidence',scenario),folder=join(process.env.RUNNER_TEMP,'case149-live')
mkdirSync(evidence,{recursive:true});mkdirSync(folder)
const exe=resolve('src-tauri/target/release/app.exe')
const sha=b=>createHash('sha256').update(b).digest('hex')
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
async function dragSpine(side) {
  const id=await one('[data-preview-editable-label="Rotated marker '+side+'"]')
  const before=await rect(id)
  const x=Math.round(before.x+before.width/2),y=Math.round(before.y+before.height/2)
  const hit=await cmd('POST','/execute/sync',{script:
    "return document.elementFromPoint(arguments[1],arguments[2])?.closest('[data-preview-editable-id]')===arguments[0]",
    args:[{[elementId]:id},x,y]})
  assert(hit,'The visible marker center must receive this pointer')
  await movePointer('spine-pointer',[{type:'pointerMove',origin:'viewport',x,y},{type:'pointerDown',button:0},
    {type:'pointerMove',origin:'viewport',x:x-3,y:y+14,duration:210},{type:'pointerUp',button:0}])
  const after=await rect(id)
  record('Spine movement from a saved out-of-bounds origin',{side,before,after,requested:{x:-3,y:14}})
  assert(Math.abs(after.x-before.x+3)<1.25 && Math.abs(after.y-before.y-14)<1.25)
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


  await click(await one('[data-smoke-id="home-new-case-insert"]'))
  const preview = p=>'[data-smoke-id="case-preview-'+p+'"]'
  await one(preview('cover')); await panel('Game')
  const input=await one('#game-search')
  policy();await cmd('POST',element(input,'value'),{text:'Warframe'})
  await click(await button('Search Steam'))
  const result=await waitFor('Warframe App ID 230410 in search results',async()=>{
    for(const id of await all('.search-result-button'))if((await txt(id)).includes('App ID 230410'))return id
    return false
  },60000)
  await click(result)
  await waitFor('accepted Warframe import',async()=>{for(const id of await all('.selected-game-card'))if((await txt(id)).includes('230410'))return true;return false},120000)
  record('Selected Warframe via Steam search',{label:await txt(await one('.selected-game-card h3'))})
  await panel('Template')
  const pane=async target=>{if(await prop(await one('[data-smoke-id="case-template-pane-select"]'),'value')!==target)await click(await one('[data-smoke-id="case-template-pane-select"] option[value="'+target+'"]')); await one(preview(target))}
  const capture=async(target,name)=>{
    await pane(target)
    await waitFor('transient notes clear',async()=>(await all('.preview-toast-stack .preview-toast-description')).length===0,20000)
    const root=await one(preview(target))
    const geometry=await cmd('POST','/execute/sync',{script:
      'const q=arguments[0],r=q.getBoundingClientRect();return {size:[r.width,r.height],objects:[...q.querySelectorAll("[data-preview-editable-id]")].map(e=>{const b=e.getBoundingClientRect();return {id:e.dataset.previewEditableId,label:e.dataset.previewEditableLabel,xywh:[b.x-r.x,b.y-r.y,b.width,b.height],text:e.innerText?.slice(0,110),image:(e.tagName==="IMG"?e:e.querySelector("img"))?.naturalWidth}})}',args:[{[elementId]:root}]})
    record('Preview geometry',{target,name,geometry})
    await shot(name+'-'+target+'-preview',root)
    await panel('Project File');await click(await button('Export PNG'));await acceptExport(name+'-'+target)
  }
  for(const p of ['cover','tray'])await capture(p,'import')
  await pane('cover');await panel('Case Layout Presets')
  await click(await named('//select[@id="case-layout-preset-selector"]/option[normalize-space(.)="Jewel Case Essentials (revision 2)"]'))
  await click(await named('//details[summary/span[normalize-space(.)="Case Layout Presets"]]//button[normalize-space(.)="Apply"]'))
  for(const p of ['cover','tray']) await capture(p,'applied')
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
