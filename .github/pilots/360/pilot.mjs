import assert from 'node:assert/strict'
import { spawn, execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync, appendFileSync, readdirSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { setTimeout as sleep } from 'node:timers/promises'

assert.equal(process.env.GITHUB_ACTIONS, 'true')
assert.equal(process.env.PILOT_HOST_TYPE, 'github-hosted')
const evidence = resolve('../evidence')
mkdirSync(evidence, { recursive: true })
const exe = resolve('src-tauri/target/release/app.exe')
const folder = join(process.env.RUNNER_TEMP, 'case360-disposable')
mkdirSync(folder)
const fixture = join(folder, 'case-large-legacy.json')
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const { createPerformanceFixture } = await import(pathToFileURL(resolve('scripts/performance/fixtures.mjs')))
const project = createPerformanceFixture('case-large').project
const bytes = JSON.stringify(project)
const hash = sha(bytes)
assert.equal(hash, '5313bb3599065d11ad9e7dea1f322e0769971d43a704c9812c11b9f0635dfa4f')
writeFileSync(fixture, bytes, { flag: 'wx' })
const receipt = {
  source: process.env.TESTED_COMMIT,
  executableSha256: sha(readFileSync(exe)),
  fixtureSha256: hash,
  events: [],
}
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
async function guide() {
  return named('//label[span[normalize-space(.)="Show trim bounds"]]/input[@type="checkbox"]')
}
async function guideIs(expected) {
  const id = await guide()
  assert.equal(await prop(id,'checked'),expected)
}
async function exerciseEdit(expected) {
  await panel('Export Options')
  await guideIs(expected)
  await click(await guide())
  await guideIs(!expected)
  await click(await guide())
  await guideIs(expected)
  assert.equal(sha(readFileSync(fixture)),hash)
  assert.deepEqual(readdirSync(folder),['case-large-legacy.json'])
  record('Edited guide survived and two further edits succeeded',{expected,fixtureUnchanged:true})
}
let mainHwnd, appPid, winDriver, keysAvailable = false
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
    ...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(10000)})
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
  winDriver=spawn(process.env.NATIVE_KEYS_DRIVER,['127.0.0.1','4727'],{stdio:'inherit',windowsHide:true})
  let ready=false
  for(let i=0;i<24 && winDriver.exitCode===null;i++){
    try {await win('GET','/status');ready=true;break}catch{}
    await sleep(250)
  }
  if(!ready){noteLimitation('Windows Application Driver did not provide its status on the dedicated loopback port. Exit '+winDriver.exitCode+'.');return}
  keysAvailable=true
}
async function modalShortcuts(before) {
  if(!keysAvailable) return
  const holder=await win('POST','/session',{desiredCapabilities:{platformName:'Windows',deviceName:'WindowsPC',appTopLevelWindow:before.dialogHex}})
  const id=holder.sessionId
  assert(id,'Windows driver returned no session')
  for(const key of ['q','w']) {
    const pre=await dialogIs([before.dialog])
    assert.equal(pre.dialogHex,before.dialogHex)
    policy()
    await win('POST','/session/'+id+'/keys',{value:['\uE009',key,'\uE000']})
    await sleep(300)
    const after=observe()
    record('Native foreground shortcut',{key:'Ctrl+'+key.toUpperCase(),before:pre,after})
    assert(after.modal && after.dialogHex===before.dialogHex && after.visibleDialogCount===1, 'Foreground picker changed after '+key)
  }
}
async function webChord(key) {
  policy(); await inApp()
  await cmd('POST','/actions',{actions:[{type:'key',id:'keyboard',actions:[
    {type:'keyDown',value:'\uE009'},{type:'keyDown',value:key},{type:'keyUp',value:key},{type:'keyUp',value:'\uE009'}
  ]}]})
}
async function uniqueGuard() {
  const heading=await one('#project-replacement-title')
  assert.equal(await cmd('GET',element(heading,'text')),'Save changes before continuing?')
  assert.equal((await all('[aria-modal="true"]')).length,1)
}
const visibleText=async()=>cmd('GET',element(await one('body'),'text'))
let completed=false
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
  await prepareWindowsKeys()
  await click(await one('[data-smoke-id="home-load-project"]'))
  policy(); nativeHelper()
  await one('[data-smoke-id="case-preview-cover"]')
  await panel('Export Options')
  const original=await prop(await guide(),'checked')
  await click(await guide())
  const edited=!original
  await guideIs(edited)
  record('Changed Case trim guide',{original,edited})
  await shot('02-dirty-case')
  await panel('Project File')
  await click(await button('Load Project'))
  const open=await dialogIs(['Open']); record('Open pending on dirty Case',open)
  await modalShortcuts(open)
  assert.equal((await all('[aria-modal="true"]')).length,0)
  const closeFeedback=/Close Window is (?:already in progress|currently unavailable)\./
  const quitFeedback=/Quit is (?:already in progress|currently unavailable)\./
  const atOpen=await visibleText()
  record('Visible command feedback while Open picker held',{closeWarning:closeFeedback.test(atOpen),quitWarning:quitFeedback.test(atOpen)})
  native('cancel-dialog','Open')
  await inApp()
  await exerciseEdit(edited)
  await panel('Project File')
  await click(await button('Load Project'))
  await dialogIs(['Open'])
  policy();nativeHelper()
  await uniqueGuard()
  await inApp()
  await shot('03-open-replacement')
  const prior=await visibleText()
  assert(!closeFeedback.test(prior),'Preexisting Close warning prevents attribution')
  record('Requesting native window Close while Open owns the replacement prompt')
  native('window-close')
  const warned=await waitFor('fresh Close Window rejection',async()=>{
    const m=(await visibleText()).match(closeFeedback)
    return m && m[0]
  },6500)
  await uniqueGuard();record('App rejected delivered Close while Open guard remained',{message:warned})
  await shot('04-rejected-close')
  await click(await button('Cancel'))
  await waitFor('guard dismissed',async()=>!(await all('#project-replacement-title')).length)
  await exerciseEdit(edited)
  await panel('Project File')
  await click(await button('Export PNG'))
  const exp=await dialogIs(['Save As','Export PNG preflight'])
  record('Export pending on dirty Case',exp)
  await modalShortcuts(exp)
  native('cancel-dialog',exp.dialog)
  await inApp()
  await exerciseEdit(edited)
  await panel('Project File')
  await click(await button('Main Menu'))
  const resume=await one('#home-resume-project')
  const homeText=await visibleText()
  assert.match(homeText,/unsaved/i)
  record('Dirty Case retained on Home',{resume:await cmd('GET',element(resume,'text'))})
  await webChord('q');await uniqueGuard();await shot('05-retained-home-quit')
  await click(await button('Cancel'))
  await waitFor('guard dismissed',async()=>!(await all('#project-replacement-title')).length)
  await click(await one('#home-resume-project'))
  await one('[data-smoke-id="case-preview-cover"]');await exerciseEdit(edited)
  await panel('Project File');await click(await button('Main Menu'))
  await one('#home-resume-project');await webChord('q');await uniqueGuard()
  record('Intentionally discarding only the disposable retained Case')
  await click(await button('Discard Changes')).catch(e=>{
    if(!/no such window|disconnected|invalid session/i.test(e.message))throw e
  })
  await waitFor('actual standalone process exit',()=>{
    try{process.kill(appPid,0);return false}catch(e){if(e.code!=='ESRCH')throw e;return true}
  })
  assert.equal(sha(readFileSync(fixture)),hash)
  assert.deepEqual(readdirSync(folder),['case-large-legacy.json'])
  record('Actual application process exit after dirty retained Case Quit/Discard',{fixtureSha256:hash,unchanged:true})
  completed=true
} catch(error) {
  record('Stopped',{message:String(error.message).slice(0,1400)})
  if(session){try{await shot('stopped');record('Observed WebView text',{text:(await visibleText()).slice(0,4800)})}catch{}}
  throw error
} finally {
  if(winDriver)winDriver.kill()
  if(session){try{await cmd('DELETE','')}catch{}}
  driver.kill()
}
