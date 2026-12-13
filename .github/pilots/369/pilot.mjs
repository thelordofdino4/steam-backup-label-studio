import assert from 'node:assert/strict'
import { spawn, execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, readFileSync, writeFileSync, appendFileSync, existsSync, readdirSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { setTimeout as sleep } from 'node:timers/promises'

assert.equal(process.env.GITHUB_ACTIONS, 'true')
assert.equal(process.env.PILOT_HOST_TYPE, 'github-hosted')


const scenario=process.env.MATRIX_SURFACE
const disc=scenario.startsWith('disc-')
const evidence=resolve('../evidence',process.env.PAIRED_PHASE || '',scenario)
const folder=join(process.env.RUNNER_TEMP,'open369-'+(process.env.PAIRED_PHASE || '')+scenario)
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

  const fixtureFolder=join(process.env.SBLS_PERFORMANCE_DIR,scenario)
  const path=join(folder,'benchmark.sbls')
  copyFileSync(join(fixtureFolder,'native-output.sbls'),path)
  const expectedHash=sha(readFileSync(path))
  record('Fixture',{scenario,sha256:expectedHash,bytes:readFileSync(path).length})
  sampler=spawn('python',[resolve('../harness/.github/pilots/369/sample.py'),String(appPid),String(mainHwnd),exe,evidence],{stdio:'inherit',windowsHide:true})
  const rows=file=>readFileSync(join(evidence,file+'.jsonl'),'utf8').split('\n').filter(Boolean).flatMap(s=>{try{return [JSON.parse(s)]}catch{return []}})
  await waitFor('tree sampler ready',()=>existsSync(join(evidence,'memory.jsonl')) && rows('memory').length>=3)
  const selector=disc?'[data-smoke-id="disc-preview"]':'[data-smoke-id="case-preview-cover"]'
  const runScript=(script,args=[])=>cmd('POST','/execute/sync',{script,args})
  const choose=async path=>{
    const dlg=await dialogIs(['Open'])
    assert.equal(dlg.focusName.replace(/:$/,''),'File name')
    const target=await nativeFocused(dlg);policy()
    await win('POST',target+'/value',{value:['\uE009','a','\uE000',...path]})
    const after=await dialogIs(['Open']);assert.equal(after.fileName,path);assert.equal(after.dialogHex,dlg.dialogHex)
    policy();const start=Date.now()
    await win('POST',target+'/value',{value:['\uE007']})
    return start
  }
  for(let i=0;i<1;i++){
    await one('#home-title')
    await runScript(`
      window.__openObservation?.stop(); performance.clearResourceTimings(); performance.setResourceTimingBufferSize(2000);
      const target=arguments[0], obs={times:[],busy:[],dom:null};
      const mark=()=>{if(obs.dom===null && document.querySelector(target)){obs.dom=performance.timeOrigin+performance.now(); watcher.disconnect()}};
      const watcher=new MutationObserver(mark);watcher.observe(document.body,{childList:true,subtree:true});
      const observers=[];
      for(const type of ['longtask','long-animation-frame']){
        if(!PerformanceObserver.supportedEntryTypes.includes(type))continue;
        const watcher=new PerformanceObserver(list=>{for(const e of list.getEntries()){
          obs.busy.push({type:e.entryType,start:performance.timeOrigin+e.startTime,ms:e.duration,
            scripts:e.scripts?.map(s=>({invoker:s.invoker,kind:s.invokerType,ms:s.duration,position:s.sourceCharPosition,fn:s.sourceFunctionName})).slice(0,8)})
        }});watcher.observe({type});observers.push(watcher)
      }
      const timer=setInterval(()=>obs.times.push(performance.timeOrigin+performance.now()),12);
      obs.stop=()=>{clearInterval(timer);watcher.disconnect();observers.forEach(w=>w.disconnect())};window.__openObservation=obs;
    `,[selector])
    await click(await one('[data-smoke-id="home-load-project"]'))
    const start=await choose(path)
    await one(selector)
    const observed=Date.now()
    await sleep(600)
    const browser=await runScript(`
      const p=window.__openObservation;p.stop();
      const resources=performance.getEntriesByType('resource').filter(r=>r.name.includes('decode_project_package_file'))
        .map(r=>({start:performance.timeOrigin+r.startTime,end:performance.timeOrigin+r.responseEnd}));
      return {dom:p.dom,times:p.times,busy:p.busy,resources}
    `)
    assert(browser.dom!==null)
    const end=browser.dom
    const scope=(begin,finish)=>begin>=start && finish<=observed+5
    const ticks=browser.times.flatMap((n,j)=>j && scope(browser.times[j-1],n)?[n-browser.times[j-1]]:[])
    const mem=rows('memory').filter(([t])=>t>=start && t<=observed+60)
    const pings=rows('ping').filter(([a,b])=>scope(a,b))
    const overlapPing=rows('ping').filter(([a,b])=>b>=start && a<=observed)
    const previous=rows('memory').filter(([t])=>t<=start).at(-1)
    assert(previous && mem.length,'Missing process-tree samples during Open')
    assert(overlapPing.length,'Missing native ping samples')
    const transport=browser.resources.filter(r=>scope(r.start,r.end)).at(-1)
    const busy=browser.busy.filter(entry=>entry.start+entry.ms>=start && entry.start<=observed)
    const inResource=transport?overlapPing.filter(([a,b])=>a>=transport.start && b<=transport.end):[]
    const afterResource=transport?overlapPing.filter(([a,b])=>a>=transport.end && b<=observed):[]
    const maxPing=rows=>rows.length?Math.max(...rows.map(([a,b])=>b-a)):null
    const metrics={i,busy,confirmEpochMs:start,previewEpochMs:end,transport,peakNativePingDuringResourceMs:maxPing(inResource),
      peakNativePingAfterResourceMs:maxPing(afterResource),warmup:i===0,dialogConfirmToPreviewDomMs:end-start,confirmToDriverObservationMs:observed-start,
      resourceMs:transport?transport.end-transport.start:null,resourceEndToPreviewDomMs:transport?end-transport.end:null,
      privateBeforeMiB:previous[2]/1048576,sampledPeakPrivateMiB:Math.max(...mem.map(r=>r[2]))/1048576,memorySamples:mem.length,
      minProcessCount:Math.min(...mem.map(r=>r[1])),maxNativePingMs:Math.max(...overlapPing.map(([a,b])=>b-a)),
      completedNativePings:pings.length,timeoutCount:overlapPing.filter(r=>!r[2]).length,webTimerSamples:ticks.length,
      maxWebTimerGapMs:ticks.length?Math.max(...ticks):null}
    record('Open measurement',metrics)
  }
  await shot('editor-preview',await one(selector))
  await panel('Project File');await click(await button('Export PNG'));await acceptExport('benchmark-export')
  const pixels=JSON.parse(execFileSync('python',['-c','from PIL import Image; import hashlib,json,sys; im=Image.open(sys.argv[1]).convert("RGBA"); print(json.dumps(dict(size=im.size,rgba=hashlib.sha256(im.tobytes()).hexdigest())))',join(folder,'benchmark-export.png')],{encoding:'utf8'}))
  assert.equal(sha(readFileSync(path)),expectedHash)
  if(!process.env.CHECK_SAVED_OUTPUT && process.env.PAIRED_PHASE) {
    record('Completed',{scenario,pixels})
  } else {
  const oracle=(...args)=>execFileSync('python',[resolve('../harness/.github/pilots/369/parity.py'),...args],{encoding:'utf8'})
  const image=join(folder,'marker.png')
  oracle('create',image)
  const role='//details[summary[.//*[@role="heading" and @aria-level="2" and normalize-space(.)="Game Title"]]]'
  const openTitle=async()=>{
    const section=await named(role)
    if(!await prop(section,'open'))await click(await named(role+'/summary'))
  }
  await openTitle()
  const toggle=await named(role+'//label[normalize-space(.)="Show game logo"]/input[@type="checkbox"]')
  if(!await prop(toggle,'checked'))await click(toggle)
  const upload=await one(disc?'#title-artwork-upload':'#cover-title-artwork-upload')
  policy();await cmd('POST',element(upload,'value'),{text:image})
  const shown=()=>waitFor('1400 by 1200 accepted title artwork',()=>runScript(
    'return [...document.querySelectorAll(arguments[0])].some(img=>img.naturalWidth===1400 && img.naturalHeight===1200)',
    [disc?'.disc-title-artwork-layer img':'.case-insert-title-artwork-control img']))
  await shown()
  await panel('Project File')
  await click(await button('Save Project'))
  await waitFor('Save feedback from the active project',async()=>{
    const body=await visibleText()
    if(/could not be replaced safely/i.test(body)) throw Error('Safe replacement was refused before the observer read the destination')
    return /project saved\./i.test(body)
  },30000)
  assert.notEqual(sha(readFileSync(path)),expectedHash)
  record('Saved native package with exact uploaded bytes and detected content bounds',JSON.parse(oracle('package',path,image)))
  const editedExport=async name=>{
    await panel('Project File');await click(await button('Export PNG'));await acceptExport(name)
    const result=JSON.parse(oracle('png',join(folder,name+'.png')))
    record('Edited production PNG',{name,...result});assert(result.markerPixels>0);return result
  }
  const edited=await editedExport('edited')
  await panel('Project File');await click(await button('Main Menu'));await one('#home-title')
  await click(await one('[data-smoke-id="home-load-project"]'));await choose(path);await one(selector)
  await openTitle();await shown()
  const reopened=await editedExport('reopened')
  assert.deepEqual(reopened,edited)
  assert.equal(sha(readFileSync(join(fixtureFolder,'native-output.sbls'))),expectedHash)
  if(scenario==='disc-small') {
    const catalog=JSON.parse(readFileSync(join(fixtureFolder,'project.json'),'utf8'))
    const appId=process.env.PAIRED_PHASE==='candidate'?987653692:987653691
    catalog.game.selectedSteamGame={appId,title:'Offline screenshot fixture',developer:[],publisher:[],genres:[],categories:[],
      storeUrl:'https://store.steampowered.com/app/'+appId+'/',artwork:[]}
    const legacy=join(folder,'screenshot-source.json');writeFileSync(legacy,JSON.stringify(catalog))
    const screenshotDirectory=join(process.env['ProgramFiles(x86)'],'Steam','userdata','900000369','760','remote',String(appId),'screenshots')
    assert(!existsSync(screenshotDirectory));mkdirSync(screenshotDirectory,{recursive:true})
    copyFileSync(image,join(screenshotDirectory,'marker.png'))
    await panel('Project File');await click(await button('Main Menu'));await one('#home-title')
    await click(await one('[data-smoke-id="home-load-project"]'));await choose(legacy);await one(selector)
    const reveal=async xpath=>{
      const id=await named(xpath)
      for(let i=0;i<12;i++) {
        const closed=await cmd('POST','/elements',{using:'xpath',value:'('+xpath+'/ancestor::details[not(@open)])[1]/summary'})
        if(closed.length===0)return id
        assert.equal(closed.length,1);await click(closed[0][elementId])
      }throw Error('Could not reveal screenshot action')
    }
    const checkbox=await reveal('//label[normalize-space(.)="Show background image"]/input[@type="checkbox"]')
    if(!await prop(checkbox,'checked'))await click(checkbox)
    const find=await waitFor('visible Find local Steam screenshots button',async()=>{
      const buttons=await runScript('return [...document.querySelectorAll("button")].filter(b=>b.textContent.trim()==="Find local Steam screenshots" && b.getClientRects().length && !b.disabled)')
      assert(buttons.length<=1,'Multiple visible screenshot search buttons')
      return buttons[0]?.[elementId]
    })
    await click(find)
    await click(await one('button[aria-label^="Local Steam screenshot previews."]'))
    await click(await one('[data-image-candidate-item="true"]'))
    const expected='data:image/png;base64,'+readFileSync(image).toString('base64')
    await waitFor('local screenshot decoded in the Disc background',()=>runScript(
      'return [...document.querySelectorAll(".background-image-layer img")].some(img=>img.src===arguments[0] && img.naturalWidth===1400)',[expected]))
    record('Local Steam screenshot discovered, selected and decoded as byte-identical artwork in preview',{rawBytes:readFileSync(image).length,sha256:sha(readFileSync(image))})
    await waitFor('transient preview notifications to expire',async()=>(await all('.preview-toast-stack .preview-toast-description')).length===0,15000)
    await shot('local-screenshot-preview',await one(selector))
    await editedExport('screenshot-background')
  }
  record('Completed',{scenario,pixels,edited,reopened})
  }
} catch(error) {
  record('Stopped',{message:String(error.message).slice(0,1400),files:readdirSync(folder)})
  if(session){try{await shot('stopped');record('Observed WebView text',{text:(await visibleText()).slice(0,4800)})}catch{}}
  throw error
} finally {
  if (sampler && sampler.exitCode === null) writeFileSync(join(evidence,'stop'),'done')
  if(winDriver)winDriver.kill()
  if(session){try{await cmd('DELETE','')}catch{}}
  driver.kill()
}
