import assert from 'node:assert/strict'
import { spawn, execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync, appendFileSync, existsSync, readdirSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { setTimeout as sleep } from 'node:timers/promises'

assert.equal(process.env.GITHUB_ACTIONS, 'true')
assert.equal(process.env.PILOT_HOST_TYPE, 'github-hosted')


import { gunzipSync } from 'node:zlib'
const scenario = process.env.MATRIX_SURFACE
assert(['occupied', 'historical-r1', 'historical-r2'].includes(scenario))
const occupied = scenario === 'occupied'
const revision = scenario.endsWith('r1') ? 1 : 2
const evidence = resolve('../evidence',scenario)
const folder = join(process.env.RUNNER_TEMP,'preset373-'+scenario)
mkdirSync(evidence,{recursive:true}); mkdirSync(folder)
const exe = resolve('src-tauri/target/release/app.exe')
const fixture = join(folder,'case-large-legacy.json')
const sha = b=>createHash('sha256').update(b).digest('hex')
const project = JSON.parse(gunzipSync(readFileSync('fixtures/case-presets/jewel-case-essentials-r'+revision+'.json.gz')))
const {cover,tray} = project.caseInsert.templates
const markerColors = [[207,23,181],[23,181,113]]
const bytes = []
if(occupied) {
  project.caseInsertLayoutPreset = { ...project.caseInsertLayoutPreset, applicationRevision:0, attachment:{status:'unattached'} }
  const marker = (slot, label, index) => {
    const data = execFileSync('python',['-c','from PIL import Image; import io,sys; im=Image.new("RGB",(96,48),tuple(map(int,sys.argv[1:]))); out=io.BytesIO(); im.save(out,format="PNG"); sys.stdout.buffer.write(out.getvalue())', ...markerColors[index].map(String)])
    bytes.push(sha(data))
    Object.assign(slot,{label,enabled:true,imageDataUrl:'data:image/png;base64,'+data.toString('base64'),imageSize:{width:96,height:48},
      imageSource:{source:'embedded',sourceId:null,sourceLabel:label,sourceUrl:null}})
  }
  project.caseInsert.spine.mirrored=false
  for(const [side,y] of [['left',36],['right',67]]){
    const title=project.caseInsert.spine[side].title
    Object.assign(title,{value:'Archive '+side,source:'manual',enabled:true})
    title.layout.y=y
  }
  marker(cover.titleArtwork,'Fixed cover marker',0)
  Object.assign(cover.titleArtwork.layout,{x:24,y:56,scale:0.48})
  const slot=tray.artworkSlots.find(s=>s.id==='tray-artwork-2')
  marker(slot,'Occupied screenshot marker',1)
  delete slot.reservedArtworkViewport
  Object.assign(slot.layout,{x:29,y:32,scale:0.55})
  const custom=structuredClone(slot)
  Object.assign(custom,{id:'manual-extra',label:'Unassigned private placement',enabled:false})
  Object.assign(custom.layout,{x:37,y:41,rotation:12})
  tray.artworkSlots=[slot,custom]; tray.additionalArtworkEnabled=true
}
writeFileSync(fixture, JSON.stringify(project))
const hash=sha(readFileSync(fixture))
const receipt={source:process.env.TESTED_COMMIT,scenario,fixtureSha256:hash,executableSha256:sha(readFileSync(exe)),events:[]}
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

  await click(await one('[data-smoke-id="home-load-project"]'))
  await dialogIs(['Open']);policy();nativeHelper()
  const preview = p=>'[data-smoke-id="case-preview-'+p+'"]'
  await one(preview('cover'))
  const pane=async p=>{
    await panel('Template')
    if(await prop(await one('[data-smoke-id="case-template-pane-select"]'),'value')!==p)
      await click(await one('[data-smoke-id="case-template-pane-select"] option[value="'+p+'"]'))
    return one(preview(p))
  }
  const presetPanel='//details[summary/span[normalize-space(.)="Case Layout Presets"]]'
  const applyButton=()=>named(presetPanel+'//button[normalize-space(.)="Apply"]')
  const choose=async()=>{
    await panel('Case Layout Presets')
    const panelText=await txt(await named(presetPanel))
    if(!occupied)assert(panelText.includes('Saved preset record: Jewel Case Essentials (revision '+revision+').'),panelText)
    const select=await one('#case-layout-preset-selector')
    if(!await prop(select,'value')) {
      assert.equal(await prop(await applyButton(),'disabled'),true)
      await click(await named('//select[@id="case-layout-preset-selector"]/option[normalize-space(.)="Jewel Case Essentials (revision 2)"]'))
    }
    assert.deepEqual((await txt(await named(presetPanel))).split('\n').map(v=>v.trim()).filter(t=>['Reapply','Detach','Preserve','Overwrite','Review'].includes(t)),[])
    assert.equal((await cmd('POST','/elements',{using:'xpath',value:presetPanel+'//button'})).length,1)
  }
  const apply=async(changed)=>{
    await choose()
    await click(await applyButton())
    if(changed) {
      const feedback=await named('//div[contains(@class,"preview-toast-stack")]//span[normalize-space(.)="Case layout preset applied."]')
      assert(feedback)
    } else {
      assert.equal(await txt(await one('.case-layout-preset-result')),'The layout already matches this preset.')
    }
    record(changed?'Apply committed':'Apply reported an unchanged layout')
  }
  const measure=async(p,name)=>{
    await pane(p)
    let box
    if(occupied && p==='tray') {
      for(const side of ['left','right']){
        const title=await one(preview(p)+' [data-smoke-id="case-spine-title-'+side+'"]')
        const text=await prop(title,'textContent')
        assert(text.toLowerCase().includes('archive '+side),text)
      }
    }
    if(occupied){
      const label=p==='cover'?'Fixed cover marker':'Occupied screenshot marker'
      const selector=preview(p)+' [data-preview-editable-label="'+label+'"]'
      const host=await one(selector)
      box=await cmd('POST','/execute/sync',{script:
        'const e=arguments[0],p=e.closest(".case-insert-preview"),a=p.getBoundingClientRect(),b=e.getBoundingClientRect(),img=e.matches("img")?e:e.querySelector("img");return {x:(b.x-a.x)/a.width,y:(b.y-a.y)/a.height,w:b.width/a.width,h:b.height/a.height,naturalWidth:img?.naturalWidth,viewport:e.matches(".case-insert-artwork-viewport"),styles:[e.style.left,e.style.top,e.style.width,e.style.height]}',args:[{[elementId]:host}]})
      assert.equal(box.naturalWidth,96)
      if(p==='tray' && name!=='before') {assert(box.viewport);assert.deepEqual(box.styles.map(parseFloat),[50,78,26,16])}
    }
    await shot(name+'-'+p+'-preview',await one(preview(p)))
    await panel('Project File');await click(await button('Export PNG'));await acceptExport(name+'-'+p)
    const rgba=JSON.parse(execFileSync('python',['-c',
      'from PIL import Image,ImageChops; import hashlib,json,sys; im=Image.open(sys.argv[1]).convert("RGBA"); rgb=im.convert("RGB"); diff=ImageChops.difference(rgb,Image.new("RGB",im.size,tuple(map(int,sys.argv[2:])))); r,g,b=diff.split(); same=ImageChops.lighter(r,ImageChops.lighter(g,b)).point(lambda x:255 if x<4 else 0); print(json.dumps(dict(w=im.width,h=im.height,digest=hashlib.sha256(im.tobytes()).hexdigest(),box=same.getbbox(),edges=[hashlib.sha256(im.crop((int(im.width*a),0,int(im.width*b),im.height)).tobytes()).hexdigest() for a,b in [(0,.04),(.96,1)]])))',
      join(folder,name+'-'+p+'.png'),...markerColors[p==='cover'?0:1].map(String)],{encoding:'utf8'}))
    if(occupied){
      assert(rgba.box,'The production PNG must contain the unique fixture color')
      const [left,top,right,bottom]=rgba.box
      const center=[(left+right)/2/rgba.w,(top+bottom)/2/rgba.h]
      assert(Math.abs(center[0]-box.x-box.w/2)<0.015 && Math.abs(center[1]-box.y-box.h/2)<0.015,'preview and PNG center')
      if(p==='tray' && name!=='before')assert(Math.abs((right-left)/rgba.w-box.w)<0.012 && Math.abs((bottom-top)/rgba.h-box.h)<0.012,'screenshot fills the reserved viewport')
    }
    record('Measured visible preview and decoded production PNG',{p,name,box,rgba})
    return rgba
  }
  const before=Object.fromEntries(await (async()=>{const a=[];for(const p of ['cover','tray'])a.push([p,await measure(p,'before')]);return a})())
  await pane('cover')
  await apply(occupied || revision===1)
  const after={}
  for(const p of ['cover','tray']){
    after[p]=await measure(p,'applied')
    if(occupied){
      assert.notEqual(after[p].digest,before[p].digest);assert.notDeepEqual(after[p].box,before[p].box)
      if(p==='tray')for(const i of [0,1])assert.notEqual(after[p].edges[i],before[p].edges[i])
    }
    else assert.equal(after[p].digest,before[p].digest)
  }
  await pane('cover')
  if(occupied) {
    const role='//details[summary[.//*[@role="heading" and @aria-level="2" and normalize-space(.)="Game Title"]]]'
    if(!await prop(await named(role),'open')) await click(await named(role+'/summary'))
    const slider=await one('#cover-title-artwork-upload-x')
    assert.equal(Number(await prop(slider,'value')),50)
    policy(); await cmd('POST',element(slider,'value'),{text:'\uE010'})
    assert.notEqual(Number(await prop(slider,'value')),50)
    assert.notEqual((await measure('cover','manual')).digest,after.cover.digest)
    await apply(true)
    assert.equal((await measure('cover','repeat')).digest,after.cover.digest)
  }
  await apply(false)
  await panel('Project File')
  await click(await button('Save Project'))
  const save=await dialogIs(['Save As'])
  const dest=join(folder,'portable-'+scenario+'.sbls')
  const enterPath=async(dlg,path)=>{
    assert.equal(dlg.focusName.replace(/:$/,''),'File name')
    const target=await nativeFocused(dlg);policy()
    await win('POST',target+'/value',{value:['\uE009','a','\uE000',...path]})
    const observed=await dialogIs([dlg.dialog]);assert.equal(observed.dialogHex,dlg.dialogHex);assert.equal(observed.fileName,path)
    policy();await win('POST',target+'/value',{value:['\uE007']});await inApp()
  }
  await enterPath(save,dest)
  await waitFor('saved package',()=>existsSync(dest)&&readFileSync(dest).length>0)
  const archive=JSON.parse(execFileSync('python',['-c','import hashlib,json,sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); p=json.loads(z.read("project.json")); print(json.dumps(dict(template=p["caseInsert"]["templates"],spine=p["caseInsert"]["spine"],attachment=p["caseInsertLayoutPreset"]["attachment"],hashes=[hashlib.sha256(z.read(f)).hexdigest() for f in z.namelist()])))',dest],{encoding:'utf8',maxBuffer:8*1024*1024}))
  assert.deepEqual(archive.attachment,project.caseInsertLayoutPreset.attachment)
  const slots=archive.template.tray.artworkSlots
  for(const [i,x] of [17,50,83].entries()){
    const slot=slots.find(s=>s.id==='tray-artwork-'+(i+1));assert(slot)
    assert.deepEqual([slot.layout.x,slot.layout.y,slot.reservedArtworkViewport.widthPercent,slot.reservedArtworkViewport.heightPercent],[x,78,26,16])
    assert.equal(slot.enabled,occupied && i===1)
  }
  if(occupied){
    assert.equal(archive.spine.mirrored,false)
    for(const side of ['left','right']){
      const title=archive.spine[side].title
      assert.deepEqual([title.value,title.source,title.layout.y,title.enabled],['Archive '+side,'manual',50,true])
    }
    for(const hash of bytes)assert(archive.hashes.includes(hash))
    assert.equal(archive.template.cover.titleArtwork.label,'Fixed cover marker')
    assert.deepEqual(slots.find(s=>s.id==='manual-extra').layout,tray.artworkSlots[1].layout)
    assert.equal(slots.find(s=>s.id==='manual-extra').enabled,false)
  }
  record('Native Save verified exact historical identity, screenshot geometry and enabled states',{attachment:archive.attachment.status,revision:archive.attachment.configuration?.preset.revision,slots:slots.map(s=>s.id),assetHashes:bytes})
  await click(await button('Main Menu'));await one('#home-title')
  await click(await one('[data-smoke-id="home-load-project"]'));await enterPath(await dialogIs(['Open']),dest)
  await one(preview('cover'))
  for(const p of ['cover','tray'])assert.equal((await measure(p,'reopened')).digest,after[p].digest)
  assert.equal(sha(readFileSync(fixture)),hash)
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
