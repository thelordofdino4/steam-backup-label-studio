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
const evidence=resolve('../evidence',scenario),folder=join(process.env.RUNNER_TEMP,'case181-fit')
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
const preflights={}
async function acceptExport(name='export'){
  let dlg=await dialogIs(['Export PNG preflight','Save As'])
  if(dlg.dialog==='Export PNG preflight'){
    assert.equal(dlg.focusName,'Export PNG'); record('Export preflight dialog',{name,text:dlg.copyWarnings}); preflights[name]=dlg.copyWarnings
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

  const getText=selector=>execDOM('return document.querySelector(arguments[0])?.innerText?.trim() ?? null',[selector])
  async function goBack(){
    await panel('Template')
    const select=await one('[data-smoke-id="case-template-pane-select"]')
    if(await prop(select,'value')!=='tray')await click(await named('//select[@id="case-insert-active-template"]/option[normalize-space(.)="Tray Card"]'))
    await click(await named('//button[@role="tab" and normalize-space(.)="Back"]'))
    await one('[data-smoke-id="case-preview-tray"]')
  }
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

  const loadApp=async file=>import(pathToFileURL(resolve(file)).href)
  const {createCaseInsertProjectSnapshot}=await loadApp('src/project/caseInsertProjectAdapters.ts')
  const {applySteamBackCoverImportToCaseInsert}=await loadApp('src/caseInsert/steamBackCoverImport.ts')
  const game={appId:230410,title:'Warframe',developer:['Fixture studio'],publisher:[],artwork:[],storeUrl:'https://store.steampowered.com/app/230410/',genres:['Adventure'],
    categories:Array.from({length:14},(_,i)=>'Mission '+(i+1)+': navigate the research station and recover missing supplies'),
    shortDescription:'Travel through an abandoned research station and recover its lost records. '.repeat(24).trim(),
    detailedDescription:'<h2>About This Game</h2><p>'+'Recover equipment and chart distant passages. '.repeat(35)+'</p>',
    minimumRequirements:'OS: Windows. Memory: 8 GB.',legalNotice:'Required notice for the disposable copy fixture.'}
  const project=createCaseInsertProjectSnapshot({manualGameTitle:game.title,selectedSteamGame:game})
  project.caseInsert=applySteamBackCoverImportToCaseInsert(project.caseInsert,game)
  const tray=project.caseInsert.templates.tray
  const desc='tray-description',features='tray-feature-bullets'
  const description=tray.textBlocks.find(x=>x.id===desc),list=tray.textLists.find(x=>x.id===features)
  description.enabled=true;list.enabled=true
  const fixture=join(folder,'dense.json');writeFileSync(fixture,JSON.stringify(project))
  await openHome(fixture);await goBack()
  const norm=s=>s.replace(/\s+/g,' ').trim()
  const layer=(kind,id)=>'[data-preview-editable-id="case:tray:text-'+kind+':'+id+'"]'
  const capture=async name=>{
    const tray=await one('[data-smoke-id="case-preview-tray"]')
    await shot(name+'-preview',tray)
    const texts=await Promise.all([getText(layer('block',desc)),getText(layer('list',features))])
    assert(texts.every(Boolean));record('Rendered Tray text',{name,texts})
    await panel('Project File');await click(await button('Export PNG'));await acceptExport(name)
    const digest=execFileSync('python',['-c','from PIL import Image;import hashlib,sys; im=Image.open(sys.argv[1]).convert("RGBA");print(hashlib.sha256(im.tobytes()).hexdigest())',join(folder,name+'.png')],{encoding:'utf8'}).trim()
    record('Decoded exported pixels',{name,digest})
    return {digest,texts:texts.map(norm)}
  }
  const initial=await capture('dense')
  const apply=async(id,value)=>{
    const selector='[data-copy-fit="'+id+'"]'
    const summary=await one(selector+' > summary')
    await openParents(summary)
    if(!await prop(await one(selector),'open'))await click(summary)
    await click(await one(selector+' select option[value="'+value+'"]'))
    const control=await one(selector+' button')
    assert.equal(await txt(control),'Use selected copy')
    const wording=await execDOM('return arguments[0].previousElementSibling.previousElementSibling.innerText',[ref(control)])
    record('Reviewed before accepting',{id,wording,review:await txt(await one(selector))})
    assert(wording.trim())
    await click(control)
    await waitFor('source selection accepted',async()=> (await txt(await one(selector))).includes('selected from Steam'))
    return norm(wording)
  }
  const selected=await apply(desc,'short')
  const shortOnly=await capture('short-description')
  assert.notEqual(shortOnly.digest,initial.digest)
  assert.equal(shortOnly.texts[0],selected)
  assert.equal(shortOnly.texts[1],initial.texts[1])
  assert.match(preflights['short-description'],/Feature bullets (may overflow|nearly fills)/)
  assert(!/Description (may overflow|nearly fills)/.test(preflights['short-description']))
  const feature=await apply(features,'1')
  const fitted=await capture('fitted')
  assert.notEqual(fitted.digest,shortOnly.digest)
  const comparePair=(a,b)=>JSON.parse(execFileSync('python',['-c','from PIL import Image,ImageChops;import json,sys; a,b=[Image.open(x).convert("RGB") for x in sys.argv[1:]]; delta=ImageChops.difference(a,b); print(json.dumps(dict(bounds=delta.getbbox(),changed=sum(pixel!=(0,0,0) for pixel in delta.getdata()))))',join(folder,a+'.png'),join(folder,b+'.png')],{encoding:'utf8'}))
  const descriptionPixels=comparePair('dense','short-description'),featurePixels=comparePair('short-description','fitted')
  assert(descriptionPixels.changed>0 && featurePixels.changed>0)
  record('Independent changed pixels at constant layout',{descriptionPixels,featurePixels})
  assert.equal(fitted.texts[0],selected)
  assert(fitted.texts[1].includes('Mission 1') && !fitted.texts[1].includes('Mission 2'))
  assert.match(preflights.dense,/Description (may overflow|nearly fills)/)
  assert.match(preflights.dense,/Feature bullets (may overflow|nearly fills)/)
  assert(!/(Description|Feature bullets) (may overflow|nearly fills)/.test(preflights.fitted))
  const packagePath=join(folder,'chosen.sbls')
  await panel('Project File');await click(await button('Save Project'));await enterPath(await dialogIs(['Save As']),packagePath)
  await waitFor('saved portable package',()=>existsSync(packagePath)&&readFileSync(packagePath).length>0)
  const packed=JSON.parse(execFileSync('python',['-c','import sys,json,zipfile; print(json.dumps(json.loads(zipfile.ZipFile(sys.argv[1]).read("project.json"))))',packagePath],{encoding:'utf8',maxBuffer:16*1024*1024}))
  assert.deepEqual(packed.game.selectedSteamGame,game)
  const saved=packed.caseInsert.templates.tray
  const savedDescription=saved.textBlocks.find(o=>o.id===desc),savedList=saved.textLists.find(o=>o.id===features)
  assert.equal(savedDescription.value,selected);assert.equal(savedDescription.source,'steam-selected')
  assert.deepEqual(savedList.items,[list.items[0]]);assert.equal(savedList.source,'steam-selected')
  assert.deepEqual(savedDescription.layout,description.layout);assert.deepEqual(savedList.layout,list.layout)
  for(const id of ['tray-copyright-text','tray-minimum-requirements'])assert.deepEqual(saved.textBlocks.find(o=>o.id===id),tray.textBlocks.find(o=>o.id===id))
  record('Portable package retains original Steam fields, selected source and exact geometry',{description:selected,feature,bytes:readFileSync(packagePath).length})
  await click(await button('Main Menu'));await one('#home-title');await openHome(packagePath);await goBack()
  assert.deepEqual(await capture('reopened'),fitted)
  const add=await one('[data-smoke-id="case-sidebar-text-list-tray-tray-feature-bullets"] button.icon-text-button');await openParents(add);await click(add)
  await importAndRead('live-reimport');await goBack()
  const liveDesc=norm(await getText(layer('block',desc))),liveList=norm(await getText(layer('list',features)))
  assert.equal(liveDesc,selected);assert(liveList.includes('New item')&&liveList.includes('Mission 1'))
  record('Live same-game reimport preserved selected description and manually edited list',{liveDesc,liveList})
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
