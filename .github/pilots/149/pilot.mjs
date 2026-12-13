import assert from 'node:assert/strict'
import { gunzipSync } from 'node:zlib'
import { spawn, execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync, appendFileSync, existsSync, readdirSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { setTimeout as sleep } from 'node:timers/promises'

assert.equal(process.env.GITHUB_ACTIONS, 'true')
assert.equal(process.env.PILOT_HOST_TYPE, 'github-hosted')


const scenario=process.env.MATRIX_SURFACE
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


  const preview = p=>'[data-smoke-id="case-preview-'+p+'"]'
  const pane=async target=>{
    await panel('Template')
    if(await prop(await one('[data-smoke-id="case-template-pane-select"]'),'value')!==target)
      await click(await one('[data-smoke-id="case-template-pane-select"] option[value="'+target+'"]'))
    return one(preview(target))
  }
  const execDOM=(script,args=[])=>cmd('POST','/execute/sync',{script,args})
  const ref=id=>({[elementId]:id})
  const quiet=()=>waitFor('preview ready',async()=>(await all('.preview-toast-stack .preview-toast-description')).length===0,20000)
  const capture=async(target,name)=>{
    const root=target==='disc'?await one('[data-smoke-id="disc-preview"]'):await pane(target)
    await quiet()
    const geometry=await execDOM('const q=arguments[0],r=q.getBoundingClientRect();return {size:[r.width,r.height],objects:[...q.querySelectorAll("[data-preview-editable-id]")].map(e=>{const b=e.getBoundingClientRect();return {id:e.dataset.previewEditableId,label:e.dataset.previewEditableLabel,xywh:[b.x-r.x,b.y-r.y,b.width,b.height],text:e.innerText?.slice(0,110),image:(e.tagName==="IMG"?e:e.querySelector("img"))?.naturalWidth}})}',[ref(root)])
    record('Preview geometry',{target,name,geometry})
    await shot(name+'-'+target+'-preview',root)
    await panel('Project File');await click(await button('Export PNG'));await acceptExport(name+'-'+target)
    const file=join(folder,name+'-'+target+'.png')
    const decoded=JSON.parse(execFileSync('python',['-c','from PIL import Image;import hashlib,json,sys;im=Image.open(sys.argv[1]).convert("RGBA");print(json.dumps(dict(digest=hashlib.sha256(im.tobytes()).hexdigest(),size=im.size)))',file],{encoding:'utf8'}))
    record('Decoded portable PNG',{name,target,...decoded})
    return {geometry,digest:decoded.digest}
  }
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
  const field=async selector=>{const id=await one(selector);await openParents(id);return id}
  const num=async (selector,value)=>{const id=await field(selector);await click(id);await selectWord();policy();await cmd('POST',element(id,'value'),{text:String(value)});await tap('\uE007');assert.equal(Number(await prop(id,'value')),value)}
  const roundTrip=async(target,digest)=>{
    await panel('Project File');await click(await button('Save Project'))
    const path=join(folder,'saved-'+scenario+'.sbls')
    await enterPath(await dialogIs(['Save As']),path)
    await waitFor('saved package',()=>existsSync(path)&&readFileSync(path).length>0)
    record('Saved native package',{bytes:readFileSync(path).length})
    await click(await button('Main Menu'));await one('#home-title');await openHome(path)
    const next=await capture(target,'reopened');assert.equal(next.digest,digest)
  }
  if(['structured','preset','controls'].includes(scenario)){
    const fixture=join(folder,'imported-'+scenario+'.json')
    const branch=resolve('../harness/.github/pilots/149/fixtures')
    writeFileSync(fixture,gunzipSync(readFileSync(join(branch,(scenario==='controls'?'structured':scenario)+'.gz'))))
    await openHome(fixture)
    const start=await capture('tray','opened')
    if(scenario==='structured'){
      for(const side of ['left','right']){
        const objects=start.geometry.objects.filter(o=>o.id.startsWith('case:spine:'+side+':'))
        assert(objects.some(o=>o.id.endsWith(':title')&&o.text))
        assert(objects.some(o=>o.id.endsWith(':titleArtwork')&&o.image))
        assert(objects.some(o=>o.id.endsWith('-auto-media'))&&objects.some(o=>o.id.endsWith('-auto-platform-pc')))
      }
      assert.equal(start.geometry.objects.filter(o=>o.id.includes(':artworkSlots:')).length,3)
    }
    if(scenario==='controls'){
      const view=()=>execDOM('return {w:innerWidth,h:innerHeight,dpr:devicePixelRatio}')
      const initial=await view()
      const key='#tray-artworkSlots-tray-artwork-2-2-upload'
      const editable=preview('tray')+' [data-preview-editable-id="case:tray:artworkSlots:tray-artwork-2"]'
      for(const [width,height] of [[initial.w,initial.h],[900,650]]){
        const now=await view()
        if(now.w!==width || now.h!==height){
          policy();const sizes=execFileSync('powershell.exe',['-NoProfile','-File',resolve('../harness/.github/pilots/149/resize.ps1'),String(mainHwnd),String(appPid),String(width*now.dpr),String(height*now.dpr)],{encoding:'utf8'})
          record('Verified owned-window resize',{sizes:JSON.parse(sizes),view:await view()})
          await waitFor('native client size '+width,async()=>Math.abs((await view()).w-width)<=1)
        }
        for(const f of ['x','y','scale']){
          const id=await field(key+'-local-file-'+f)
          policy();await execDOM('arguments[0].scrollIntoView({block:"center",behavior:"instant"})',[ref(id)])
          const observed=async()=>execDOM('const [el,host]=arguments,side=el.closest(".sidebar"),card=el.closest(".repeated-visual-card"),b=card.getBoundingClientRect(),r=el.getBoundingClientRect(),sr=side.getBoundingClientRect(),h=host.getBoundingClientRect();return {value:el.value,scroll:side.scrollTop,track:[r.x,r.width],y:r.y+r.height/2,box:[h.x,h.y,h.width,h.height],overflow:[...card.querySelectorAll("button,input:not([type=file]),select")].filter(c=>c.getClientRects().length).filter(c=>{const q=c.getBoundingClientRect();return q.x<b.x-1||q.right>Math.min(b.right,sr.left+side.clientWidth)+1}).map(e=>e.id||e.tagName)}',[ref(id),ref(await one(editable))])
          const before=await observed(),[left,w]=before.track,y=Math.round(before.y)
          const x=Math.round(left+w*.5),end=Math.round(left+w*(width>900?.72:.32))
          const hit=await execDOM('return document.elementFromPoint(arguments[1],arguments[2])===arguments[0]',[ref(id),x,y]);assert(hit)
          await execDOM('const [el,h]=arguments;let prev=h.getBoundingClientRect().toJSON();window.samples149=[];const listener=()=>{const t=performance.now();requestAnimationFrame(()=>{const b=h.getBoundingClientRect().toJSON();if(b.x!==prev.x||b.y!==prev.y||b.width!==prev.width){window.samples149.push(performance.now()-t);prev=b}})};el.addEventListener("input",listener);el.addEventListener("pointerup",()=>el.removeEventListener("input",listener),{once:true})',[ref(id),ref(await one(editable))])
          await movePointer('range',[{type:'pointerMove',origin:'viewport',x,y},{type:'pointerDown',button:0},{type:'pointerMove',origin:'viewport',x:end,y,duration:180}])
          const held=await observed();await movePointer('range',[{type:'pointerUp',button:0}]);const after=await observed()
          const samples=await execDOM('return window.samples149')
          record('Native slider held and released',{view:await view(),f,before,held,after,samples})
          assert.deepEqual(after.track,before.track);assert.equal(after.scroll,before.scroll);assert.deepEqual(after.overflow,[])
          assert.notEqual(after.value,before.value);assert.notDeepEqual(held.box,before.box);assert.deepEqual(held.box,after.box)
        }
        const nested=[]
        for(const [tab,roles] of [['Spine',['Vertical Game Logo or Game Title','Optional Media Format Type','Game Info Logos']],['Back',['Screenshots','Company Logos','Game Info Logos']]]){
          await click(await named('//button[@role="tab" and normalize-space(.)="'+tab+'"]'))
          for(const role of roles){
            const xpath='//details[summary[.//*[@role="heading" and @aria-level="2" and normalize-space(.)="'+role+'"]]]'
            const parent=await named(xpath)
            if(!await prop(parent,'open'))await click(await named(xpath+'/summary'))
            const leaf=await execDOM('return arguments[0].querySelector("input[type=range]")',[ref(parent)])
            if(leaf)await openParents(leaf[elementId])
            const measurements=await execDOM('const root=arguments[0],side=root.closest(".sidebar"),r=side.getBoundingClientRect();const inputs=[...root.querySelectorAll("input:not([type=file]),button,select")].filter(el=>el.getBoundingClientRect().width>0);return {count:inputs.length,overflow:inputs.filter(el=>{const q=el.getBoundingClientRect(),b=el.closest(".editor-nested-panel,.logo-asset-card,.repeated-visual-card,details").getBoundingClientRect();return q.x<b.x-1||q.right>Math.min(b.right,r.left+side.clientWidth)+1}).map(e=>e.id||e.tagName)}',[ref(parent)])
            nested.push({tab,role,...measurements})
          }
        }
        record('Nested native inspector controls',{view:await view(),nested})
        assert(nested.every(n=>n.count>0 && n.overflow.length===0))
      }
      const changed=await capture('tray','six-drags');await roundTrip('tray',changed.digest)
    } else {
    const selector='input[type=file][id*="tray-artwork-2"]',base='#tray-artworkSlots-tray-artwork-2-2-upload'
    const fileInput=await field(selector)
    const frames=o=>o.geometry.objects.find(x=>x.id==='case:tray:artworkSlots:tray-artwork-2').xywh
    const frame=frames(start)
    const pattern=join(folder,'stripes.png')
    execFileSync('python',['-c','from PIL import Image,ImageDraw;import sys;im=Image.new("RGB",(240,90),(11,190,25));d=ImageDraw.Draw(im);d.rectangle((0,0,79,89),fill=(230,31,24));d.rectangle((160,0,239,89),fill=(39,74,220));im.save(sys.argv[1])',pattern])
    policy();await cmd('POST',element(fileInput,'value'),{text:pattern})
    const active=preview('tray')+' [data-preview-editable-id="case:tray:artworkSlots:tray-artwork-2"]'
    await waitFor('replacement pixels decoded',async()=>await execDOM('let e=arguments[0];return (e.matches("img")?e:e.querySelector("img"))?.naturalWidth===240',[ref(await one(active))]))
    const fit=async value=>{await field(base+'-fit');await click(await one(base+'-fit option[value="'+value+'"]'))}
    await fit('contain');const contained=await capture('tray','contain');assert.deepEqual(frames(contained),frame)
    await fit('cover');const covered=await capture('tray','cover');assert.deepEqual(frames(covered),frame);assert.notEqual(covered.digest,contained.digest)
    await fit('crop');await num(base+'-crop-zoom-number',2);await num(base+'-crop-xPercent-number',25)
    const cropped=await capture('tray','crop');assert.deepEqual(frames(cropped),frame);assert.notEqual(cropped.digest,covered.digest)
    const movedField=base+'-local-file-x-number'
    await num(movedField,54);const moved=await capture('tray','moved');assert.notEqual(moved.digest,cropped.digest)
    const toggle=await named('//label[normalize-space(.)="Show artwork 2"]/input[@type="checkbox"]')
    await openParents(toggle);await click(toggle)
    const hidden=await capture('tray','hidden');assert(!hidden.geometry.objects.some(x=>x.id==='case:tray:artworkSlots:tray-artwork-2'))
    await openParents(toggle);await click(toggle)
    const shown=await capture('tray','shown');assert.equal(shown.digest,moved.digest)
    await roundTrip('tray',shown.digest)
    }
  } else {
    const disc=scenario==='disc'
    await click(await one('[data-smoke-id="'+(disc?'home-new-disc':'home-new-case-insert')+'"]'))
    await one(disc?'[data-smoke-id="disc-preview"]':preview('cover'));await panel('Game')
    const input=await one('#game-search');policy();await cmd('POST',element(input,'value'),{text:'Warframe'});await click(await button('Search Steam'))
    const result=await waitFor('live Warframe App ID 230410',async()=>{for(const id of await all('.search-result-button'))if((await txt(id)).includes('App ID 230410'))return id;return false},60000)
    await click(result)
    await waitFor('accepted Warframe',async()=>{for(const id of await all('.selected-game-card'))if((await txt(id)).includes('230410'))return true;return false},120000)
    record('Selected real Warframe from Steam',{title:await txt(await one('.selected-game-card h3'))})
    if(disc){
      const a=await capture('disc','import')
      await roundTrip('disc',a.digest)
    }else{
      for(const target of ['cover','tray'])await capture(target,'import')
      for(const [type,id] of [['block','tray-description'],['list','tray-feature-bullets'],['block','tray-minimum-requirements'],['block','tray-recommended-requirements'],['block','tray-copyright-text']]){
        const q='[data-smoke-id="case-sidebar-text-'+type+'-tray-'+id+'"] input[type=checkbox]'
        const checkbox=await waitFor('text visibility '+id,async()=>(await all(q))[0])
        await openParents(checkbox);if(!await prop(checkbox,'checked'))await click(checkbox)
      }
      await capture('tray','enabled-text')
      const enableLabel=async label=>{
        const id=await named('//label[normalize-space(.)="'+label+'"]/input[@type="checkbox"]')
        await openParents(id);if(!await prop(id,'checked'))await click(id)
      }
      await enableLabel('Show screenshots')
      const synthetic=JSON.parse(gunzipSync(readFileSync(resolve('../harness/.github/pilots/149/fixtures/structured.gz'))))
      for(const [index,slot] of synthetic.caseInsert.templates.tray.artworkSlots.entries()){
        const add=await button('Add screenshot/supporting art');await openParents(add);await click(add)
        const file=join(folder,'shot-'+index+'.png');writeFileSync(file,Buffer.from(slot.imageDataUrl.split(',')[1],'base64'))
        const input=await field('input[type=file][id*="tray-artwork-'+(index+1)+'"]')
        policy();await cmd('POST',element(input,'value'),{text:file})
        await one(preview('tray')+' [data-preview-editable-id="case:tray:artworkSlots:tray-artwork-'+(index+1)+'"]')
      }
      for(const name of ['Show media format mark','Show operating system marks','Show developer logo','Show publisher logo'])await enableLabel(name)
      await click(await named('//button[@role="tab" and normalize-space(.)="Spine"]'))
      const available=await waitFor('left spine title control',async()=>(await all('[data-smoke-id="case-sidebar-spine-title-left"] input[type=checkbox]'))[0])
      await openParents(available);if(!await prop(available,'checked'))await click(available)
      for(const name of ['Show media format mark','Show operating system marks'])await enableLabel(name)
      await capture('tray','live-composed')
      await pane('cover');await panel('Case Layout Presets')
      await click(await named('//select[@id="case-layout-preset-selector"]/option[normalize-space(.)="Jewel Case Essentials (revision 2)"]'))
      await click(await named('//details[summary/span[normalize-space(.)="Case Layout Presets"]]//button[normalize-space(.)="Apply"]'))
      await capture('cover','applied');const applied=await capture('tray','applied');await roundTrip('tray',applied.digest)
    }
  }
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
