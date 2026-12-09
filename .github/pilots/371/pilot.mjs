import assert from 'node:assert/strict'
import { spawn, execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync, appendFileSync, existsSync, readdirSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { setTimeout as sleep } from 'node:timers/promises'

assert.equal(process.env.GITHUB_ACTIONS, 'true')
assert.equal(process.env.PILOT_HOST_TYPE, 'github-hosted')

const surface = process.env.MATRIX_SURFACE
assert(['case','disc','background'].includes(surface))
const evidence = resolve('../evidence',surface)
mkdirSync(evidence,{recursive:true})
const exe = resolve('src-tauri/target/release/app.exe')
const folder = join(process.env.RUNNER_TEMP, 'layout371-'+surface)
mkdirSync(folder)
const kind=surface==='case'?'case':'disc'
const fixture = join(folder, kind+'-large-legacy.json')
const sha = b=>createHash('sha256').update(b).digest('hex')
const {createPerformanceFixture}=await import(pathToFileURL(resolve('scripts/performance/fixtures.mjs')))
const project=createPerformanceFixture(kind+'-small').project
if(surface==='case') {
  const {createDefaultCaseInsertImageSlot}=await import(pathToFileURL(resolve('src/caseInsert/defaults.ts')))
  project.caseInsert.spine.mirrored=false
  for(const [side,color] of [['left','#ef08af'],['right','#09ef71']]){
    const title=project.caseInsert.spine[side].title
    Object.assign(title,{enabled:true,source:'manual',value:'WIDE TYPE',contentMode:'html',align:side,
      htmlSource:'<span style="background-color:'+color+'">WIDE</span><b> TYPE</b>'})
    title.style.contrast='none'
    title.layout.fontSizePt=11
    const marker=join(folder,side+'.png')
    const rgb=side==='left'?'#f8a00d':'#04c0f3'
    execFileSync('python',['-c','import sys; from PIL import Image; im=Image.new("RGBA",(160,160)); im.paste(sys.argv[2],(12,9,108,41)); im.save(sys.argv[1])',marker,rgb])
    const slot=createDefaultCaseInsertImageSlot(side+'-probe','Rotated marker '+side,{
      enabled:true,fit:'contain',layout:{x:100,y:0,scale:.85,rotation:side==='left'?30:-135}})
    slot.imageDataUrl='data:image/png;base64,'+readFileSync(marker).toString('base64')
    slot.imageSize={width:160,height:160,contentBounds:{x:12,y:9,width:96,height:32}}
    project.caseInsert.spine[side].additionalArtworkEnabled=true
    project.caseInsert.spine[side].artworkSlots=[slot]
  }
} else if (surface==='disc') {
  project.discText.settings.copyright=true
  project.discText.values.copyright='ARCHIVE TEXT'
  project.discText.valueSources.copyright='manual'
  project.discText.layout.copyright.mode='curved'
} else {
  project.titleArtwork.enabled=false
  project.background.scale=.8
  const marker=join(folder,'padded-background.png')
  execFileSync('python',['-c','import sys; from PIL import Image; im=Image.new("RGBA",(128,128)); im.paste("#1c5880",(8,4,110,92)); im.paste("#fed019",(8,4,33,58)); im.save(sys.argv[1])',marker])
  project.background.imageDataUrl='data:image/png;base64,'+readFileSync(marker).toString('base64')
  project.background.imageSize.contentBounds={x:8,y:4,width:102,height:88}
}
const bytes=JSON.stringify(project), hash=sha(bytes)
writeFileSync(fixture,bytes,{flag:'wx'})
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
let mainHwnd, appPid, winDriver, winSession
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
async function checkBackground() {
  const id=await one('[data-preview-editable-id="disc:background"]')
  const bounds=await rect(id)
  const hit=await cmd('POST','/execute/sync',{script:`
    const el=arguments[0],r=el.getBoundingClientRect();
    for(const [fx,fy] of [[.27,.34],[.7,.32],[.3,.67],[.66,.65]]){
      const x=Math.round(r.left+r.width*fx),y=Math.round(r.top+r.height*fy);
      if(document.elementFromPoint(x,y)?.closest('[data-preview-editable-id]')===el)return {x,y};
    }return null;`,args:[{[elementId]:id}]})
  assert(hit,'Expected an exposed point on the registered background')
  const readImage=async()=>rect(await one('[data-preview-editable-id="disc:background"] img'))
  const before=await readImage()
  policy()
  await cmd('POST','/actions',{actions:[{type:'pointer',id:'physical-pointer',parameters:{pointerType:'mouse'},actions:[
    {type:'pointerMove',origin:'viewport',x:hit.x,y:hit.y},{type:'pointerDown',button:0},
    {type:'pointerMove',origin:'viewport',x:hit.x+17,y:hit.y+11,duration:200}]}]})
  const moved=await readImage()
  assert(Math.abs(moved.x-before.x-17)<1.6 && Math.abs(moved.y-before.y-11)<1.6)
  const outline=await rect(await one('.preview-element-outline--selected[data-preview-element-outline-id="disc:background"]'))
  assert(Math.abs(outline.width-bounds.width)<3 && Math.abs(outline.height-bounds.height)<3)
  await movePointer('physical-pointer',[{type:'pointerUp',button:0}])
  await waitFor('pointer release clears Disc selection',async()=>!(await all('.preview-element-outline--selected')).length)
  record('Disc drag and full-surface selection',{bounds,outline,before,moved})
  await panel('Project File');await click(await button('Export PNG'));const original=await acceptExport('disc-original')
  const rail=await one('[data-smoke-id="preview-viewport-controls"]')
  const railBox=await rect(rail)
  const hover={x:Math.round(railBox.x+railBox.width/2),y:Math.round(railBox.y+railBox.height/2)}
  const hits=(id,x,y)=>cmd('POST','/execute/sync',{script:
    'return arguments[0].contains(document.elementFromPoint(arguments[1],arguments[2]))',args:[{[elementId]:id},x,y]})
  assert(await hits(rail,hover.x,hover.y),'Expected the visible viewport control rail')
  await movePointer('physical-pointer',[{type:'pointerMove',origin:'viewport',...hover}])
  const zoomIn=await one('button[aria-label^="Zoom in "]'),panDown=await one('button[title="Pan down"]')
  await waitFor('zoom button center is visible and hit-testable',async()=>{
    const b=await rect(zoomIn)
    return hits(zoomIn,Math.round(b.x+b.width/2),Math.round(b.y+b.height/2))
  })
  const stage=await one('[data-smoke-id="preview-viewport-stage"]')
  const overflow=()=>cmd('POST','/execute/sync',{script:
    'const s=arguments[0],e=s.firstElementChild;return e.offsetHeight*Number(s.style.getPropertyValue("--preview-viewport-zoom"))-s.offsetHeight',
    args:[{[elementId]:stage}]})
  for(let i=0;i<8;i++){
    await click(zoomIn)
    if(await overflow()>40)break
  }
  assert(await overflow()>40,'Zoom must provide vertical pan travel')
  const zoomedBox=await rect(id)
  assert(zoomedBox.width>bounds.width+2)
  await click(panDown)
  const transformed=await rect(id)
  assert(Math.abs(transformed.y-zoomedBox.y)>3 && Math.abs(transformed.width-zoomedBox.width)<1)
  record('Physical Disc zoom and pan',{initial:bounds,zoomed:zoomedBox,panned:transformed})
  await click(await button('Export PNG'));const zoomed=await acceptExport('disc-zoomed')
  assert.equal(original,zoomed)
  record('Disc PNG invariant after zoom and pan',{sha256:zoomed,bounds,transformed})
  const role='//details[summary[normalize-space(.)="Background Image"]]'
  const roleDetails=await named(role)
  if(!await prop(roleDetails,'open'))await click(await named(role+'/summary'))
  const toggle=await named(role+'//label[normalize-space(.)="Show background image"]/input[@type="checkbox"]')
  assert.equal(await prop(toggle,'checked'),true)
  await click(toggle);await waitFor('hidden background removes its hit surface',async()=>!(await all('[data-preview-editable-id="disc:background"]')).length)
  await panel('Project File');await click(await button('Export PNG'));const hidden=await acceptExport('disc-hidden')
  assert.notEqual(hidden,original)
  await click(toggle);await one('[data-preview-editable-id="disc:background"]')
  await panel('Project File');await click(await button('Export PNG'));const restored=await acceptExport('disc-restored')
  assert.equal(restored,original);record('Hidden background restored with identical exported content',{sha256:restored})
}
async function checkSpine(side){
  const selector='[data-smoke-id="case-spine-title-'+side+'"]'
  const first=await one(selector+' [data-inline-preview-text-line-index="0"]')
  assert.equal((await txt(first)).trim(),'WIDE TYPE')
  const span=await one(selector+' [data-inline-preview-text-line-index="0"] > span:first-child')
  assert.equal(await txt(span),'WIDE')
  const run=await rect(span), tray=await rect(await one('[data-smoke-id="case-preview-tray"]'))
  record('Visible rotated span',{side,run,tray})
  await click(span)
  const editor=await one('textarea[aria-label="Edit Game title"]')
  const active=(await cmd('GET','/element/active'))[elementId]
  assert.equal(active,editor)
  await selectWord()
  await waitFor('actual editor selection',async()=>await prop(editor,'selectionStart')===0 && await prop(editor,'selectionEnd')===9)
  const selections=await all('.inline-preview-text-selection')
  assert(selections.length>0)
  const selection=await rect(selections[0])
  const rendered=await rect(first)
  const overlap=Math.max(0,Math.min(selection.y+selection.height,rendered.y+rendered.height)-Math.max(selection.y,rendered.y))
  assert(overlap>rendered.height*.7,'Selection must cover the physical rotated line')
  await shot(side+'-selection')
  await tap('\uE010')
  await waitFor('collapsed editor caret',async()=>await prop(editor,'selectionStart')===9 && await prop(editor,'selectionEnd')===9)
  const caret=await rect(await one('.inline-preview-text-caret'))
  record('Visible selection and caret',{side,selection,rendered,caret})
  await tap('\uE00C')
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
  if(surface==='case'){
    await one('[data-smoke-id="case-preview-cover"]')
    await panel('Template')
    await click(await one('[data-smoke-id="case-template-pane-select"] option[value="tray"]'))
    const tray=await one('[data-smoke-id="case-preview-tray"]')
    await one('[data-smoke-id="case-spine-title-left"]')
    await shot('tray-preview',tray)
    for(const side of ['left','right']){
      const id=await one('[data-preview-editable-label="Rotated marker '+side+'"]')
      const box=await rect(id),area=await rect(tray)
      const {createCaseInsertPngExportLayout}=await import(pathToFileURL(resolve('src/caseInsert/exportLayout.ts')))
      const {getJewelCaseSpineSafeBounds}=await import(pathToFileURL(resolve('src/layout/jewelCaseSpineLayout.ts')))
      const physical=createCaseInsertPngExportLayout(project.caseInsert,'tray')
      const safe=getJewelCaseSpineSafeBounds(side,physical)
      const right=(box.x+box.width-area.x)/area.width,top=(box.y-area.y)/area.height
      assert(Math.abs(right-(safe.x+safe.width)/physical.width)<.004)
      assert(Math.abs(top-safe.y/physical.height)<.004)
      record('Active-content hit rectangle touched safe right and top edges',{side,box,area,safe,physicalWidth:physical.width,physicalHeight:physical.height})
    }
    // Capture the export independently before exercising the selection adapters.
    await panel('Project File');await click(await button('Export PNG'));await acceptExport()
    for(const side of ['left','right'])await checkSpine(side)
    for(const side of ['left','right'])await dragSpine(side)
  }else if(surface==='background'){
    await one('[data-smoke-id="disc-preview"]')
    await checkBackground()
  }else{
    await one('[data-smoke-id="disc-preview"]')
    const cp='[data-smoke-id="disc-text-layer-hit-target"] text.disc-text-render-text[data-disc-text-key="copyright"]:not(.disc-text-curved-shadow)'
    const glyphs=await one(cp+' textPath')
    assert((await prop(glyphs,'textContent')).includes('ARCHIVE TEXT'))
    const targets=await all('[data-smoke-id*="copyright"]')
    record('Curved Disc visible with text path',{targets:targets.length})
    await shot('disc-curved')
    const painted=await one(cp)
    const point=await cmd('POST','/execute/sync',{script:`
      const text=arguments[0],ctm=text.getScreenCTM();
      for(let i=0;i<text.getNumberOfChars();i++){
        const b=text.getExtentOfChar(i);
        if(!b.width||!b.height)continue;
        const p=new DOMPoint(b.x+b.width/2,b.y+b.height/2).matrixTransform(ctm);
        const x=Math.round(p.x),y=Math.round(p.y);
        const hit=document.elementFromPoint(x,y);
        if(hit?.closest('text')===text)return {x,y,index:i};
      }return null;`,args:[{[elementId]:painted}]})
    assert(point,'Expected a physical hit on the observed foreground SVG text')
    record('Native hit-tested foreground glyph',point)
    policy();await cmd('POST','/actions',{actions:[{type:'pointer',id:'curved-mouse',parameters:{pointerType:'mouse'},actions:[
      {type:'pointerMove',origin:'viewport',x:point.x,y:point.y},{type:'pointerDown',button:0},{type:'pointerUp',button:0}]}]})
    await one('[data-smoke-id="disc-inline-text-copyright"]')
    const active=(await cmd('GET','/element/active'))[elementId]
    record('Curved focus',{tag:await cmd('GET',element(active,'name')),aria:await cmd('GET',element(active,'attribute/aria-label'))})
    assert.equal(await cmd('GET',element(active,'name')),'textarea')
    await selectWord()
    const selection=await one('[data-smoke-id="inline-text-selection-path"] path')
    assert((await cmd('GET',element(selection,'attribute/d'))).length>8)
    await shot('curved-selected')
    await tap('\uE010')
    const caret=await one('[data-smoke-id="inline-text-caret-path"] path')
    assert((await cmd('GET',element(caret,'attribute/d'))).length>2)
    record('Curved Disc native path selection and caret',{selection:true,caret:true})
  }
  assert.equal(sha(readFileSync(fixture)),hash)
  record('Completed',{surface,fixtureUnchanged:true})
} catch(error) {
  record('Stopped',{message:String(error.message).slice(0,1400),files:readdirSync(folder)})
  if(session){try{await shot('stopped');record('Observed WebView text',{text:(await visibleText()).slice(0,4800)})}catch{}}
  throw error
} finally {
  if(winDriver)winDriver.kill()
  if(session){try{await cmd('DELETE','')}catch{}}
  driver.kill()
}
