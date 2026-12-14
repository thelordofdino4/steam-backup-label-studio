import assert from 'node:assert/strict'
import { spawn, execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync, appendFileSync, existsSync, readdirSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { setTimeout as sleep } from 'node:timers/promises'

assert.equal(process.env.GITHUB_ACTIONS, 'true')
assert.equal(process.env.PILOT_HOST_TYPE, 'github-hosted')


const scenario=process.env.MATRIX_SURFACE
const evidence=resolve('../evidence',scenario),folder=join(process.env.RUNNER_TEMP,'disc309-focus')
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
policy()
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
  appendFileSync('docs/SOFTWARE_NAVIGATION.md','\nHosted #309: '+message+' No further native keyboard attempt. Continue independent UI Automation and embedded controls using their observed states.\n')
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

const txt=id=>cmd('GET',element(id,'text'))
const visibleText=async()=>txt(await one('body'))
async function nativeFocused(dlg){
  assert(dlg.ownerIsMain && !dlg.mainEnabled && dlg.focusWithinDialog)
  const active=(await win('POST','/session/'+winSession+'/element/active',{})).value.ELEMENT
  const endpoint='/session/'+winSession+'/element/'+active
  assert.equal(Number((await win('GET',endpoint+'/attribute/ProcessId')).value),appPid)
  assert.equal(String((await win('GET',endpoint+'/attribute/HasKeyboardFocus')).value).toLowerCase(),'true')
  return endpoint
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


  const execDOM=(script,args=[])=>cmd('POST','/execute/sync',{script,args})
  const ref=id=>({[elementId]:id})
  const enterPath=async(dlg,path)=>{
    assert.equal(dlg.focusName.replace(/:$/,''),'File name')
    const target=await nativeFocused(dlg);policy()
    await win('POST',target+'/value',{value:['\uE009','a','\uE000',...path]})
    const observed=await dialogIs([dlg.dialog]);assert.equal(observed.dialogHex,dlg.dialogHex);assert.equal(observed.fileName,path)
    policy();await win('POST',target+'/value',{value:['\uE007']});await inApp()
  }
  const openHome=async path=>{await click(await one('[data-smoke-id="home-load-project"]'));await enterPath(await dialogIs(['Open']),path)}
  const openParents=async id=>{
    const summaries=await execDOM('let e=arguments[0],a=[];while(e=e.parentElement)if(e.matches("details:not([open])"))a.unshift(e.querySelector(":scope > summary"));return a',[ref(id)])
    for(const summary of summaries)await click(summary[elementId])
  }

  const testDir = new URL('./', import.meta.url)
  const fileURL = name => new URL(name, testDir)
  const { fileURLToPath } = await import('node:url')
  const { createBlankDiscSavedProject } = await import(pathToFileURL(resolve('src/project/blankDiscProject.ts')).href)
  const project = createBlankDiscSavedProject()
  project.game.selectedSteamGame = {appId: 2099309, title: 'Picker fixture', developer: [], publisher: [],
    releaseDate: '', genres: [], categories: [], artwork: [], storeUrl: 'https://store.steampowered.com/app/2099309/'}
  const fixture = join(folder, 'picker-disc.json')
  writeFileSync(fixture, JSON.stringify(project))
  execFileSync('python', [fileURLToPath(fileURL('screenshots.py'))], {stdio:'inherit'})
  await openHome(fixture)
  await one('[data-smoke-id="disc-preview"]')
  const area = '//div[contains(concat(" ",normalize-space(@class)," ")," artwork-feature-card ")][./label[contains(.,"Show background image")]]'
  const findButton = await named(area+'//button[normalize-space(.)="Find local Steam screenshots"]')
  await openParents(findButton)
  await click(findButton)
  const selector = 'button[aria-label^="Local Steam screenshot previews."]'
  const opener = await one(selector)
  await openParents(opener)
  const dialog = '[data-smoke-id="image-candidate-picker-dialog"]'
  const openerName = await prop(opener, 'ariaLabel')
  const bg = () => execDOM('return [...document.querySelectorAll(".artwork-feature-card p.hint")].find(e=>e.textContent.trim().startsWith("Current background:"))?.textContent.trim()')
  const initial = await bg()
  assert(initial)
  record('Native Open, local screenshot discovery and initial background', {initial, openerName})
  const observed = () => execDOM('const a=document.activeElement,d=document.querySelector(arguments[0]);return {active:a?.dataset?.smokeId,item:a?.dataset?.imageCandidateItemId,label:a?.innerText?.trim().slice(0,110),inDialog:Boolean(d&&d.contains(a)),items:d?[...d.querySelectorAll("[data-image-candidate-item-id]")].map(e=>({id:e.dataset.imageCandidateItemId,name:e.querySelector("strong").textContent.split(" · ")[0].trim().match(/309-(?:alpha|beta)\\.png/i)?.[0],selected:e.dataset.imageCandidateSelected==="true"})):[]}',[dialog])
  const key = async (value, shift=false) => {
    policy()
    const keys=shift?[['keyDown','\uE008'],['keyDown',value],['keyUp',value],['keyUp','\uE008']]:[['keyDown',value],['keyUp',value]]
    await cmd('POST','/actions',{actions:[{type:'key',id:'picker-keys',actions:keys.map(([type,value])=>({type,value}))}]})
  }
  const focusCheck = async (description, expected, testDOM, inside) => {
    const dom=await waitFor(description+' in WebView',async()=>{const o=await observed();return testDOM(o)&&o})
    let last
    try {
      await waitFor(description+' in Windows UI Automation',()=>{
        last=JSON.parse(execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-File',fileURLToPath(fileURL('focus.ps1')),String(mainHwnd)],{encoding:'utf8',timeout:14000}).replace(/^\uFEFF/,'').trim())
        return last.owned && last.focus && last.role==='ControlType.Button' && last.name.includes(expected) &&
          (!inside || last.ancestry.some(x=>x.name==='Local Steam Screenshots'))
      },9000)
    } finally { record(description,{dom,uia:last}) }
  }
  const candidateCheck=(where,item)=>focusCheck(where,item.name,s=>s.inDialog&&s.item===item.id,true)
  const closeCheck=where=>focusCheck(where,'Close',s=>s.inDialog&&s.active==='image-candidate-picker-close',true)
  const openerCheck=where=>focusCheck(where,openerName,s=>!s.inDialog&&s.active==='image-candidate-picker-opener',false)
  const fallbackCheck=where=>focusCheck(where,'Find local Steam screenshots',s=>!s.inDialog&&s.label==='Find local Steam screenshots',false)
  await click(opener)
  const firstState=await waitFor('exactly two fixture images',async()=>{const s=await observed();return s.items.length===2&&s})
  const [first,second]=firstState.items
  assert.deepEqual([first.name,second.name].sort(),['309-alpha.png','309-beta.png'])
  assert(!first.selected&&!second.selected)
  await candidateCheck('Initial focus on first usable screenshot',first)
  await key('\uE004')
  await candidateCheck('Tab advances to second screenshot',second)
  await key('\uE004')
  await closeCheck('Forward wrap from last screenshot to Close')
  await key('\uE004',true)
  await candidateCheck('Reverse wrap from Close to last screenshot',second)
  await key('\uE00C')
  await openerCheck('Escape restores exact opener')
  assert.equal(await bg(),initial)
  await key('\uE00D')
  await candidateCheck('Keyboard reopening keeps first candidate',first)
  await key('\uE004',true)
  await closeCheck('Close reached from first candidate')
  await key('\uE007')
  await openerCheck('Explicit Close restores exact opener')
  assert.equal(await bg(),initial)
  await key('\uE007')
  await candidateCheck('Keyboard activation opens picker',first)
  await key('\uE004')
  await candidateCheck('Second candidate before apply',second)
  await key('\uE007')
  await openerCheck('Applying one candidate closes and restores opener')
  const applied=await waitFor('selected fixture in background status',async()=>{const status=await bg();return status!==initial&&status?.includes(second.name)&&status})
  record('Feature owner applied the selected background',{initial,applied})
  await key('\uE007')
  await candidateCheck('Reopening initially focuses the applied candidate',second)
  assert.deepEqual((await observed()).items.filter(i=>i.selected).map(i=>i.id),[second.id])
  // Deliberately invalidate just the opener in a disposable project; the real
  // key event and unmodified production cleanup must choose and focus a target.
  policy()
  await execDOM('arguments[0].disabled=true',[ref(opener)])
  await key('\uE00C')
  await fallbackCheck('Controlled disabled opener restores nearby Find button')
  policy()
  await execDOM('arguments[0].disabled=false',[ref(opener)])
  await click(opener)
  await candidateCheck('Selected candidate before disconnection',second)
  policy()
  await execDOM('arguments[0].remove()',[ref(opener)])
  await key('\uE00C')
  await fallbackCheck('Controlled removed opener restores nearby Find button')
  assert.equal(await bg(),applied)
  record('Completed',{source:receipt.source, nativeRole:'Windows UI Automation focused Button', speechTested:false})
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
