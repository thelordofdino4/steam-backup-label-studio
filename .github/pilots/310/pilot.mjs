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
const evidence=resolve('../evidence',scenario),folder=join(process.env.RUNNER_TEMP,'case310-feedback')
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

  const fields = [
    ['description','block','tray-description','Game Description Text'],
    ['bullets','list','tray-feature-bullets','Feature Bullets / Callouts'],
    ['minimum','block','tray-minimum-requirements','System Requirements'],
    ['recommended','block','tray-recommended-requirements','System Requirements'],
    ['legal','block','tray-copyright-text','Legal Info'],
  ]
  const back = () => named('//button[@role="tab" and normalize-space(.)="Back"]')
  const prep = scenario !== 'fresh'
  if (prep) {
    const fixture=join(folder,scenario+'.json')
    const {createCaseInsertProjectSnapshot}=await import(pathToFileURL(resolve('src/project/caseInsertProjectAdapters.ts')).href)
    const project=createCaseInsertProjectSnapshot({manualGameTitle:'Warframe',selectedSteamGame:{appId:230410,title:'Warframe',developer:['Digital Extremes'],publisher:['Digital Extremes'],releaseDate:'2013',genres:[],categories:[],artwork:[],storeUrl:'https://store.steampowered.com/app/230410/'}})
    const tray=project.caseInsert.templates.tray
    for(const [key,kind,id] of fields){
      const o=(kind==='list'?tray.textLists:tray.textBlocks).find(o=>o.id===id)
      o.enabled=key==='minimum'
      if(scenario==='all-manual' || key==='description'){
        o.source='manual'
        if(kind==='list')o.items=['My original feature']
        else o.value='Personal '+key+' from my case'
      }
    }
    writeFileSync(fixture,JSON.stringify(project))
    await openHome(fixture)
  }else await click(await one('[data-smoke-id="home-new-case-insert"]'))
  await one('[data-smoke-id="case-preview-cover"]')
  const getText=selector=>execDOM('return document.querySelector(arguments[0])?.innerText?.trim() ?? null',[selector])
  async function importAndRead(label){
    await panel('Game')
    const input=await one('#game-search')
    if(await prop(input,'value')!=='Warframe'){
      policy();await cmd('POST',element(input,'clear'),{})
      policy();await cmd('POST',element(input,'value'),{text:'Warframe'})
    }
    await click(await button('Search Steam'))
    const result=await waitFor('Warframe search result 230410',async()=>{
      for(const id of await all('.search-result-button'))if((await txt(id)).includes('App ID 230410'))return id
    },60000)
    await waitFor('previous guidance dismissed',async()=>!await execDOM('return [...document.querySelectorAll(".preview-toast-description")].some(el=>/^(Steam back-cover text:|No non-empty Steam back-cover text)/.test(el.textContent))'))
    await click(result)
    const receipt=await waitFor('visible import feedback',async()=>execDOM(
      'const el=[...document.querySelectorAll(".preview-toast-stack .preview-toast-description")].find(e=>/^(Steam back-cover text:|No non-empty Steam back-cover text)/.test(e.textContent));if(!el)return null;const parent=el.closest(".preview-toast"),box=el.getBoundingClientRect(),style=getComputedStyle(el);if(box.width<=0||box.height<=0||Number(getComputedStyle(parent).opacity)<0.95||!el.checkVisibility())return null;const range=document.createRange();range.selectNodeContents(el);const runs=[...range.getClientRects()].map(b=>({x:b.left,y:b.top,right:b.right,bottom:b.bottom}));const clip=el.clientWidth<el.scrollWidth-1||el.clientHeight<el.scrollHeight-1||runs.some(b=>b.x<box.left-1||b.right>box.right+1||b.y<box.top-1||b.bottom>box.bottom+1);return {text:el.textContent,displayedTitle:document.querySelector(".selected-game-card h3")?.innerText,projectFileOpen:[...document.querySelectorAll("details")].find(d=>d.querySelector(":scope > summary > span")?.textContent==="Project File")?.open,clip,client:el.clientWidth,scroll:el.scrollWidth,rows:runs.length,whiteSpace:style.whiteSpace,viewport:[innerWidth,innerHeight],onScreen:box.left>=0&&box.right<=innerWidth&&box.top>=0&&box.bottom<=innerHeight}'),120000)
    record('Post-commit import toast',{label,...receipt})
    await shot(label+'-toast')
    assert.equal(receipt.displayedTitle,'Warframe')
    assert(receipt.onScreen)
    return receipt
  }
  const checkbox = ([,kind,id]) => '[data-smoke-id="case-sidebar-text-'+kind+'-tray-'+id+'"] input[type=checkbox]'
  const layer = ([,kind,id]) => '[data-preview-editable-id="case:tray:text-'+kind+':'+id+'"]'
  async function goBack(){
    await panel('Template')
    const select=await one('[data-smoke-id="case-template-pane-select"]')
    if(await prop(select,'value')!=='tray')await click(await named('//select[@id="case-insert-active-template"]/option[normalize-space(.)="Tray Card"]'))
    await click(await back())
    await one('[data-smoke-id="case-preview-tray"]')
  }
  async function states(label){
    const states={}
    for (const f of fields)states[f[0]]={enabled:await prop(await one(checkbox(f)),'checked'),visible:await getText(layer(f))}
    record('Tray copy and visibility',{label,states})
    return states
  }
  async function toggle(f,checked){
    const role='//details[summary[.//*[@role="heading" and @aria-level="2" and normalize-space(.)="'+f[3]+'"]]]'
    const section=await named(role)
    if(!await prop(section,'open'))await click(await named(role+'/summary'))
    const id=await one(checkbox(f))
    await openParents(id)
    if(await prop(id,'checked')!==checked)await click(id)
    assert.equal(await prop(id,'checked'),checked)
    if(checked)await one(layer(f))
  }
  const results=[]
  results.push(await importAndRead('first'))
  await goBack()
  const initial=await states('first')
  if(scenario==='fresh'){
    assert.match(results[0].text,/0 enabled, 4 hidden.*Choose Tray Card in Template, then Back.*Game Description Text.*Feature Bullets \/ Callouts.*System Requirements.*Legal Info/)
    assert(fields.every(f=>!initial[f[0]].enabled&&!initial[f[0]].visible))
    for(const f of fields.filter(f=>f[0]!=='recommended'))await toggle(f,true)
    const allOn=await states('enabled by named controls')
    results.push(await importAndRead('enabled-repeat'))
    assert.match(results[1].text,/4 enabled, 0 hidden.*visibility settings were preserved/)
    await goBack();assert.deepEqual(await states('after enabled repeat'),allOn)
    await toggle(fields[0],false)
    const hidden=await states('deliberately hidden')
    results.push(await importAndRead('hidden-repeat'))
    assert.match(results[2].text,/3 enabled, 1 hidden.*Choose Tray Card in Template, then Back\. Enable text under Game Description Text\.$/)
    await goBack();assert.deepEqual(await states('after hidden repeat'),hidden)
  }else{
    if(scenario==='mixed-manual'){
      assert.match(results[0].text,/1 enabled, 2 hidden.*Choose Tray Card in Template, then Back\. Enable text under Feature Bullets \/ Callouts, Legal Info\.$/)
    }else assert.match(results[0].text,/^No non-empty Steam back-cover text is available\. Text visibility settings were preserved\.$/)
    assert(initial.minimum.enabled && initial.minimum.visible)
    assert(!initial.description.enabled && !initial.description.visible)
    await toggle(fields[0],true)
    assert.equal((await getText(layer(fields[0]))).replace(/\s+/g,' '),'Personal description from my case')
    const authored=await states('manual shown')
    results.push(await importAndRead('manual-repeat'))
    assert.equal(results[0].text,results[1].text)
    await goBack();assert.deepEqual(await states('after manual repeat'),authored)
  }
  const before=await states('before Save')
  await panel('Project File');await click(await button('Save Project'))
  const path=join(folder,'saved-'+scenario+'.sbls')
  await enterPath(await dialogIs(['Save As']),path)
  await waitFor('saved native package',()=>existsSync(path)&&readFileSync(path).length>0)
  const projection=JSON.parse(execFileSync('python',['-c',
    'import json,sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); t=json.loads(z.read("project.json"))["caseInsert"]["templates"]["tray"]; print(json.dumps(t["textBlocks"]+t["textLists"]))',path],{encoding:'utf8'}))
  const stored=[]
  for(const [key,kind,id] of fields){
    const o=projection.find(item=>item.id===id)
    assert(o)
    assert.equal(o.enabled,before[key].enabled)
    if(scenario==='all-manual'||key==='description'){
      assert.equal(o.source,'manual')
      if(kind==='list')assert.deepEqual(o.items,['My original feature'])
      else assert.equal(o.value,'Personal '+key+' from my case')
    }
    stored.push({id,source:o.source,enabled:o.enabled,authored:o.source==='manual'?(o.value??o.items):undefined})
  }
  record('Saved package text fields checked',{stored})
  await click(await button('Main Menu'));await one('#home-title');await openHome(path);await goBack()
  assert.deepEqual(await states('after fresh Open'),before)
  record('Native Save and fresh Open retained text and visibility',{bytes:readFileSync(path).length})
  assert(results.every(r=>!r.clip),'Native import toast clipped its user guidance')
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
