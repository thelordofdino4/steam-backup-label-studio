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
const evidence=resolve('../evidence',scenario),folder=join(process.env.RUNNER_TEMP,'case306-tabs')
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
  appendFileSync('docs/SOFTWARE_NAVIGATION.md','\nHosted #306: '+message+' No further native keyboard attempt. Continue independent UI Automation and embedded controls using their observed states.\n')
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

  const inspect=()=>execDOM(`
    const q=s=>document.querySelector(s), box=n=>{
      const r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,b:r.bottom}
    }
    const sidebar=q('.case-insert-sidebar'),bar=q('.case-insert-surface-tabs-shell'),list=q('[role=tablist]'),mirror=q('[data-smoke-id=case-spine-mirror-toggle]')
    if (!list) return {viewport:[innerWidth,innerHeight],dpr:devicePixelRatio}
    const tabs=[...list.querySelectorAll('[role=tab]')].map(n=>{
      const r=box(n),style=getComputedStyle(n)
      return {name:n.textContent,selected:n.getAttribute('aria-selected'),index:n.tabIndex,box:r,
        hit:n.contains(document.elementFromPoint(r.x+r.w/2,r.y+r.h/2)),underline:style.boxShadow,outline:style.outlineStyle,focusVisible:n.matches(':focus-visible')}
    })
    return {viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,screen:[screen.width,screen.height],tabs,
      selected:tabs.find(t=>t.selected==='true')?.name,focus:document.activeElement?.getAttribute('data-smoke-id'),
      mirror:mirror && {pressed:mirror.getAttribute('aria-pressed'),outside:!list.contains(mirror),box:box(mirror)},
      sidebar:box(sidebar),bar:box(bar),scroll:sidebar.scrollTop,scrollWidth:sidebar.scrollWidth,width:sidebar.clientWidth,
      scrollHeight:sidebar.scrollHeight,height:sidebar.clientHeight,bodyWidth:document.documentElement.scrollWidth,
      templateOpen:[...sidebar.querySelectorAll('details')].find(d=>d.querySelector(':scope > summary')?.textContent.trim()==='Template')?.open,
      sheet:sidebar.querySelector('p.muted')?.textContent,
      preview:q('[data-smoke-id=case-preview-cover]')?'cover':q('[data-smoke-id=case-preview-tray]')?'tray':null,
      previewBox:box(q('.preview-area')),labelledBy:q('[role=tabpanel]').getAttribute('aria-labelledby'),
      setup:[...sidebar.querySelectorAll(':scope > details > summary, :scope > [data-workflow-sidebar-slot] > .workflow-presentation-container > details > summary')].map(n=>n.textContent.trim()),
      roles:[...q('[role=tabpanel]').querySelectorAll(':scope > details > summary')].map(n=>n.textContent.trim())}
  `)
  const key=async(k,shift=false)=>{
    policy()
    const actions=[]
    if(shift) actions.push({type:'keyDown',value:'\uE008'})
    actions.push({type:'keyDown',value:k},{type:'keyUp',value:k})
    if(shift)actions.push({type:'keyUp',value:'\uE008'})
    await cmd('POST','/actions',{actions:[{type:'key',id:'keyboard',actions}]})
  }
  const tabId=n=>'case-insert-surface-tab-'+n.toLowerCase()
  async function selected(n,focus=true){
    const g=await waitFor('selected '+n,async()=>{const g=await inspect();return g.selected===n && g})
    assert.deepEqual(g.tabs.map(t=>t.name),['Front','Back','Spine'])
    assert.deepEqual(g.tabs.filter(t=>t.index===0||t.selected==='true').map(t=>t.name),[n])
    assert(g.tabs.every(t=>t.hit), 'All tab centers must be hit-testable at the observed scroll position')
    assert(g.tabs.find(t=>t.name===n).underline!=='none')
    assert(g.tabs.filter(t=>t.name!==n).every(t=>t.underline==='none'))
    assert.equal(g.labelledBy,'case-surface-'+n.toLowerCase())
    assert.equal(g.preview,n==='Front'?'cover':'tray')
    assert(g.sheet.includes(n==='Front'?'Cover Sheet':'Tray Card'))
    assert.equal(Boolean(g.mirror),n==='Spine')
    if(g.mirror)assert(g.mirror.outside)
    if(focus)assert.equal(g.focus,tabId(n))
    return g
  }
  const clickTab=async n=>click(await one('#case-surface-'+n.toLowerCase()))
  const wheel=async(g,deltaY)=>{
    policy()
    await cmd('POST','/actions',{actions:[{type:'wheel',id:'sidebar-scroll',actions:[{type:'scroll',duration:200,
      x:Math.floor(g.sidebar.x+g.sidebar.w/2),y:Math.floor(g.sidebar.y+g.sidebar.h*.75),deltaX:0,deltaY,origin:'viewport'}]}]})
  }
  const resize=async(w,h)=>{
    const dpr=await execDOM('return devicePixelRatio')
    policy()
    const result=JSON.parse(execFileSync('powershell.exe',['-NoProfile','-File',resolve('../harness/.github/pilots/306/resize.ps1'),String(mainHwnd),String(appPid),String(Math.round(w*dpr)),String(Math.round(h*dpr))],{encoding:'utf8'}))
    const viewport=await execDOM('return [innerWidth,innerHeight]')
    record('Native window and embedded viewport',{requested:[w,h],window:result,viewport,dpr})
    assert.deepEqual(viewport,[w,h])
  }
  async function newProject(id,arrival){
    await click(await one('[data-smoke-id="'+id+'"]'))
    const state=await waitFor('new editor or retained disposable replacement',async()=>{
      if((await all('[role="dialog"][aria-labelledby="project-replacement-title"]')).length)return 'replacement'
      if((await all(arrival)).length)return 'opened'
    })
    if(state==='replacement'){
      assert.equal(await txt(await one('#project-replacement-title')),'Save changes before continuing?')
      await click(await named('//div[@role="dialog" and @aria-labelledby="project-replacement-title"]//button[normalize-space(.)="Discard Changes"]'))
      record('Explicitly discarded retained runner fixture before opening a new project',{id})
    }
    await one(arrival)
  }
  const setup=['Project File','Export Options','Template','Case Layout Presets','Game']
  for(const [w,h] of [[900,650],[1000,720],[1920,1009]]){
    await resize(w,h)
    await newProject('home-new-case-insert','.case-insert-sidebar')
    const front=await selected('Front',false)
    assert(!front.templateOpen)
    assert.deepEqual(front.setup,setup)
    assert(front.roles.includes('Game Title'))
    assert(front.width>=front.scrollWidth && front.bodyWidth===w && front.previewBox.x>=front.sidebar.x+front.sidebar.w-1)
    await shot(w+'-front')
    await clickTab('Back');const back=await selected('Back')
    assert(!back.templateOpen && back.roles.includes('Screenshots'))
    await key('\uE014');const spine=await selected('Spine')
    assert(spine.roles.includes('Vertical Game Logo or Game Title'))
    assert(spine.tabs[2].focusVisible && spine.tabs[2].outline==='solid')
    assert.deepEqual(spine.tabs.map(t=>[t.box.x,t.box.w]),front.tabs.map(t=>[t.box.x,t.box.w]))
    await shot(w+'-spine-keyboard')
    await key('\uE004');let focus=await inspect()
    assert.equal(focus.focus,'case-spine-mirror-toggle');assert.equal(focus.selected,'Spine')
    await key('\uE004',true);await selected('Spine')
    await key('\uE012');await selected('Back')
    await key('\uE010');await selected('Spine')
    await key('\uE014');await selected('Front')
    await key('\uE012');await selected('Spine')
    await key('\uE011');await selected('Front')
    await panel('Template')
    const metrics=()=>execDOM('const d=document.querySelector(".template-metrics");return {text:d.innerText,selectors:d.closest("details").querySelectorAll("select").length}')
    const coverMetrics=await metrics();assert.match(coverMetrics.text,/Cover Sheet[\s\S]+mm[\s\S]+Export size[\s\S]+px/);assert.equal(coverMetrics.selectors,0)
    await clickTab('Back');const trayMetrics=await metrics();assert.match(trayMetrics.text,/Tray Card[\s\S]+mm[\s\S]+Export size[\s\S]+px/);assert.equal(trayMetrics.selectors,0)
    await panel('Project File')
    let before=await inspect()
    assert(before.scrollHeight-before.height>65)
    await wheel(before,640)
    let scrolled=await waitFor('sidebar scroll',async()=>{const g=await inspect();return g.scroll>before.scroll+50 && g})
    assert(Math.abs(scrolled.bar.y-scrolled.sidebar.y)<=1, 'Row flush with visible sidebar top')
    assert(scrolled.tabs.every(t=>t.hit))
    assert.equal(scrolled.previewBox.y,before.previewBox.y)
    await shot(w+'-back-scrolled')
    await clickTab('Spine');await selected('Spine')
    assert.deepEqual(await metrics(),trayMetrics)
    record('Verified surfaces, keyboard, physical sheets, preview and sidebar scrolling',{w,h,front,back,spine,scrolled,coverMetrics,trayMetrics})
    await wheel(await inspect(),-5000)
    await waitFor('sidebar at start',async()=>(await inspect()).scroll===0)
    if(w===1920){
      const mirror=await one('[data-smoke-id="case-spine-mirror-toggle"]')
      const pressed=(await inspect()).mirror.pressed
      await click(mirror);const changed=await selected('Spine',false);assert.notEqual(changed.mirror.pressed,pressed)
      const file=join(folder,'tray.sbls')
      await panel('Project File');await click(await button('Save Project'));await enterPath(await dialogIs(['Save As']),file)
      await waitFor('portable package',()=>existsSync(file)&&readFileSync(file).length>0)
      const packed=JSON.parse(execFileSync('python',['-c','import sys,json,zipfile; print(json.dumps(json.loads(zipfile.ZipFile(sys.argv[1]).read("project.json"))["editor"]))',file],{encoding:'utf8'}))
      assert.equal(packed.activeCaseInsertTemplatePane,'tray')
      await click(await button('Main Menu'));await one('#home-title');await openHome(file)
      const reopened=await selected('Back',false);await clickTab('Spine');const restored=await selected('Spine')
      assert.equal(restored.mirror.pressed,changed.mirror.pressed)
      record('Native Save As and fresh Open',{savedEditor:packed,reopened:reopened.selected,restoredMirror:restored.mirror.pressed})
      await panel('Project File')
    }
    await click(await button('Main Menu'));await one('#home-title')
  }
  await newProject('home-new-case-insert','.case-insert-sidebar')
  await selected('Front',false)
  const coverFile=join(folder,'cover.sbls')
  await panel('Project File');await click(await button('Save Project'));await enterPath(await dialogIs(['Save As']),coverFile)
  await waitFor('Cover Sheet portable package',()=>existsSync(coverFile)&&readFileSync(coverFile).length>0)
  const coverEditor=JSON.parse(execFileSync('python',['-c','import json,sys,zipfile;print(json.dumps(json.loads(zipfile.ZipFile(sys.argv[1]).read("project.json"))["editor"]))',coverFile],{encoding:'utf8'}))
  assert.deepEqual(coverEditor,{activeCaseInsertTemplatePane:'cover'})
  await click(await button('Main Menu'));await one('#home-title');await openHome(coverFile)
  await selected('Front',false)
  record('Cover Sheet Save As and fresh Open',{savedEditor:coverEditor,reopened:'Front'})
  await panel('Project File');await click(await button('Main Menu'));await one('#home-title')
  await newProject('home-new-disc','[data-smoke-id="disc-preview"]')
  assert.equal((await all('.case-insert-surface-tabs-shell')).length,0)
  await panel('Project File');await button('Save Project')
  record('Disc editor control',{preview:true,caseTabs:0,projectFile:true})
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
