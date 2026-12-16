import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {readFileSync,existsSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import {setTimeout as sleep} from 'node:timers/promises'
import {fileURLToPath,pathToFileURL} from 'node:url'
assert.equal(process.env.GITHUB_ACTIONS,'true')
assert.equal(process.env.PILOT_HOST_TYPE,'github-hosted')
const exe=resolve('src-tauri/target/debug/app.exe')
const sha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
assert.equal(sha,process.env.TESTED_COMMIT)
console.log('source',sha,'exe',createHash('sha256').update(readFileSync(exe)).digest('hex'))
function policy(){
 for(const f of ['AGENTS.md','README.md','docs/README.md','docs/TEXT_EDITOR_SMOKE_AUTOMATION.md'])readFileSync(f,'utf8')
 assert.match(readFileSync('docs/SOFTWARE_NAVIGATION.md','utf8'),/before each planned action/)
}
policy()
const driver=spawn(process.env.EDGE_DRIVER,['--port=4444'],{stdio:'inherit',windowsHide:true})
let session
async function req(method,route,payload){
 policy()
 const res=await fetch('http://127.0.0.1:4444'+route,{method,...(payload?{headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}:{}),signal:AbortSignal.timeout(80000)})
 const {value}=await res.json()
 if(!res.ok||value?.error)throw Error(route+' '+String(value?.message).slice(0,230))
 return value
}
const cmd=(path,payload)=>req('POST','/session/'+session+path,payload)
const read=script=>cmd('/execute/sync',{script,args:[]})
async function wait(check,what){
 for(let i=0;i<80;i++){if(await check())return;await sleep(150)}
 throw Error('Expected '+what)
}
const key=async value=>{await cmd('/actions',{actions:[{type:'key',id:'keyboard',actions:[{type:'keyDown',value},{type:'keyUp',value}]}]});await sleep(170)}
const {PNG}=createRequire(resolve('package.json'))('playwright-core/lib/utilsBundle')
const file=(name)=>fileURLToPath(new URL('./'+name,import.meta.url))
let mainHwnd,appPid,winDriver,winSession
const record=(...args)=>console.log(...args)
const noteLimitation=s=>{throw Error(s)}
async function waitFor(description, observe, timeout = 15000) {
  const started = Date.now()
  do {
    const result = await observe()
    if (result) return result
    await sleep(200)
  } while (Date.now() - started < timeout)
  throw new Error('Timed out waiting for ' + description)
}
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
  policy()
  const r=await fetch('http://127.0.0.1:4727'+path,{method,headers:{'Content-Type':'application/json'},
    ...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(path==='/session'?60000:10000)})
  const j=await r.json()
  if(!r.ok || j.status) throw new Error('Windows driver '+path+' '+JSON.stringify(j).slice(0,500))
  return j
}
async function prepareWindowsKeys() {
  if(!process.env.NATIVE_KEYS_DRIVER){noteLimitation('The preinstalled Windows Application Driver executable is unavailable.');return}
  winDriver=spawn(process.env.NATIVE_KEYS_DRIVER,['127.0.0.1','4727'],{stdio:['pipe','ignore','ignore'],windowsHide:true})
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

async function nativeFocused(dlg){
  assert(dlg.ownerIsMain && !dlg.mainEnabled && dlg.focusWithinDialog)
  const active=(await win('POST','/session/'+winSession+'/element/active',{})).value.ELEMENT
  const endpoint='/session/'+winSession+'/element/'+active
  assert.equal(Number((await win('GET',endpoint+'/attribute/ProcessId')).value),appPid)
  assert.equal(String((await win('GET',endpoint+'/attribute/HasKeyboardFocus')).value).toLowerCase(),'true')
  return endpoint
}
const preflights={}
async function acceptExport(output){
  let dlg=await dialogIs(['Export PNG preflight','Save As'])
  if(dlg.dialog==='Export PNG preflight'){
    assert.equal(dlg.focusName,'Export PNG'); record('Owned export preflight')
    const target=await nativeFocused(dlg)
    policy();await win('POST',target+'/value',{value:['\uE007']})
    dlg=await dialogIs(['Save As'])
  }
  assert.equal(dlg.focusName.replace(/:$/,''),'File name')
  const target=await nativeFocused(dlg)
  assert(!existsSync(output))
  policy();await win('POST',target+'/value',{value:['\uE009','a','\uE000',...output]})
  const after=await dialogIs(['Save As'])
  assert.equal(after.dialogHex,dlg.dialogHex);assert.equal(after.fileName,output)
  policy();await win('POST',target+'/value',{value:['\uE007']})
  await inApp()
  console.log('Confirmed destination and return to SBLS')
}
async function pathDialog(title,output){
  const dlg=await dialogIs([title])
  assert.equal(dlg.focusName.replace(/:$/,''),'File name')
  const target=await nativeFocused(dlg)
  assert.equal(existsSync(output),title==='Open')
  policy();await win('POST',target+'/value',{value:['\uE009','a','\uE000',...output]})
  const after=await dialogIs([title])
  assert.equal(after.dialogHex,dlg.dialogHex);assert.equal(after.fileName,output)
  policy();await win('POST',target+'/value',{value:['\uE007']})
  await inApp()
  console.log('Confirmed destination and return to SBLS')
}

const mode=process.argv[2]
const load=path=>import(pathToFileURL(resolve('src/'+path+'.ts')).href)
const {createBlankDiscSavedProject}=await load('project/blankDiscProject')
const {createBlankJewelCaseSavedProject}=await load('project/caseInsertProjectAdapters')
const {createDefaultCaseInsertImageSlot}=await load('caseInsert/defaults')
const {createCaseInsertGuideLayout}=await load('layout/caseInsertGuideLayout')
const {createJewelCasePreviewLayout}=await load('layout/caseInsertPreviewLayout')
const {getJewelCaseSpineSafeBounds}=await load('layout/jewelCaseSpineLayout')
const item=mode==='disc'?createBlankDiscSavedProject():createBlankJewelCaseSavedProject('Viewport')
const b=item.caseInsert
const colors={disc:[253,5,177],front:[239,19,151],back:[179,233,13],left:[14,247,203],right:[245,117,16]}
function artwork(slot,k,x,y,scale){
 const [r,g,blue]=colors[k],imageSize={width:96,height:36}
 const marker=new PNG(imageSize)
 for(let i=0;i<marker.data.length;i+=4)marker.data.set([r,g,blue,255],i)
 Object.assign(slot,{imageSize,imageDataUrl:'data:image/png;base64,'+PNG.sync.write(marker).toString('base64')})
 if(k==='disc')Object.assign(slot,{source:'custom',sourceLabel:'Custom title artwork'})
 else slot.enabled=true
 Object.assign(slot.layout,{x,y,scale,...(k==='disc'?{enabled:true}:{})})
}
if(!b)artwork(item.titleArtwork,'disc',29,43,.44)
else {
 const sheet=b.templates
 item.editor.activeCaseInsertTemplatePane=mode==='front'?'cover':'tray'
 artwork(sheet.cover.titleArtwork,'front',44,47,.41)
 sheet.tray.additionalArtworkEnabled=true
 const shot=createDefaultCaseInsertImageSlot('tray-artwork-1','Viewport sample',{fit:'contain'})
 artwork(shot,'back',47,44,.46)
 sheet.tray.artworkSlots=[shot]
 b.spine.mirrored=false
 for(const side of ['left','right']){
   const s=b.spine[side];s.title.enabled=false
   artwork(s.titleArtwork,side,50,side==='left'?43:57,.72)
 }
}
const targets=mode==='back'?['back','left','right']:[mode]
const id=k=>({disc:'disc:title-artwork',front:'case:cover:titleArtwork',back:'case:tray:artworkSlots:tray-artwork-1'}[k]||'case:spine:'+k+':titleArtwork')
const saved=(p,k)=>(k==='disc'?p.titleArtwork:k==='front'?p.caseInsert.templates.cover.titleArtwork:k==='back'?p.caseInsert.templates.tray.artworkSlots[0]:p.caseInsert.spine[k].titleArtwork).layout
function ratio(k){
 if(k==='disc')return [1,1]
 const lay=createCaseInsertGuideLayout(createJewelCasePreviewLayout(b.templateType,mode),b)
 const region=['front','back'].includes(k)?lay.regions.find(r=>r.regionId===(k==='front'?'frontSafe':'backPanelSafe')).bounds:getJewelCaseSpineSafeBounds(k,lay)
 return [region.width/lay.width,region.height/lay.height]
}
const path=(suffix)=>resolve(process.env.RUNNER_TEMP,mode+suffix)
const fixture=path('-camera.sbls.json')

const select=async expression=>{const e=await read('return '+expression)
 assert(e,'Missing '+expression);return e['element-6066-11e4-a52e-4f735466cecf']}
async function click(expr){
 const e=await select(expr)
 await cmd('/element/'+e+'/click',{})
 await sleep(235)
}
const q=s=>'document.querySelector('+JSON.stringify(s)+')'
const named=(s,n)=>'[...document.querySelectorAll('+JSON.stringify(s)+')].find(el=>el.textContent.trim()==='+JSON.stringify(n)+')'
const project=async name=>{
 const s=named('summary .panel-summary-title','Project File')+'.closest("details")'
 if(!(await read('return '+s+'.open')))await click(s+'.querySelector("summary")')
 await click(named('details[open] button',name))
}
const mouse=async actions=>cmd('/actions',{actions:[{type:'pointer',id:'mouse',parameters:{pointerType:'mouse'},actions}]})
const motion=(x,y,duration=75)=>({type:'pointerMove',origin:'viewport',x:Math.round(x),y:Math.round(y),duration})
const hold=(value,down)=>cmd('/actions',{actions:[{type:'key',id:'hotkeys',actions:[{type:down?'keyDown':'keyUp',value}]}]})
const near=(x,y,msg,eps=.6)=>assert(Math.abs(x-y)<=eps,msg+' '+x+' vs '+y)
const stage='.preview-viewport-stage'
const cam=()=>read(`
 const s=document.querySelector('.preview-viewport-stage'),v=s.parentElement,r=v.querySelector('.preview-viewport-controls'),p=r.firstElementChild,c=s.firstElementChild
 const rect=n=>{const {x,y,width:w,height:h,right:R,bottom:B}=n.getBoundingClientRect();return {x,y,w,h,R,B}}
 const css=k=>parseFloat(s.style.getPropertyValue('--preview-viewport-'+k))
 const zoom=css('zoom')
 const buttons=[...p.querySelectorAll('button')]
 const inside=n=>{const b=rect(n);return n.contains(document.elementFromPoint(b.x+b.w/2,b.y+b.h/2))}
 return {z:zoom,x:css('pan-x'),y:css('pan-y'),v:rect(v),s:rect(s),c:rect(c),r:rect(r),p:rect(p),sw:s.offsetWidth,sh:s.offsetHeight,cw:c.offsetWidth,ch:c.offsetHeight,b:rect(buttons[0]).w,
 chrome:[r,p].map(el=>[getComputedStyle(el).overflowX,getComputedStyle(el).overflowY,el.scrollLeft,el.scrollTop]),
 hit:buttons.every(inside),visible:p.innerText.trim(),aria:[r,...buttons].map(el=>el.getAttribute('aria-label')),tips:[r,...buttons.slice(0,3)].map(el=>el.title),armed:v.classList.contains('is-space-pan-armed'),panning:v.classList.contains('is-panning'),ids:[...c.querySelectorAll('[data-preview-editable-id]')].map(n=>n.dataset.previewEditableId)}
`)
const xyz=t=>[t.z,t.x,t.y]
const info=t=>[...xyz(t),t.c.x,t.c.y,t.c.w,t.c.h]
const fit=t=>assert.deepEqual(xyz(t),[1,0,0])
async function measure(w=0,h=0){
 policy()
 const n=JSON.parse(execFileSync('powershell.exe',['-NoProfile','-File',file('measure.ps1'),String(w),String(h)],{encoding:'utf8'}))
 const web=await read('return [innerWidth,innerHeight,devicePixelRatio,location.origin]')
 console.log('CLIENT',JSON.stringify({native:n.client,dpi:n.dpi,web}))
 assert.deepEqual(web,[...n.client,1,'http://localhost:5173']);assert.equal(n.dpi,96)
 if(w)assert.deepEqual(n.client,[w,h])
}
async function open(f){
 await click(q('[data-smoke-id=home-load-project]'))
 await pathDialog('Open',f)
 await wait(()=>read('return !!'+q(stage)),'preview')
 await sleep(600)
 const initial=await cam()
 console.log('OPEN',mode,JSON.stringify(info(initial)),initial.ids)
 fit(initial)
 if(mode!=='disc')await tab(mode==='front'?'Front':'Back')
}
const tab=async name=>{
 const expr=named('[role=tab]',name)
 if(await read('return '+expr+'.getAttribute("aria-selected")')!=='true')await click(expr)
 assert(await read('return '+expr+'.getAttribute("aria-selected")==="true"'))
}
const pos=(s)=>read(`
 const el=document.querySelector(${JSON.stringify(s)})
 if(!el)return null
 const a=el.getBoundingClientRect()
 for(const i of [.5,.25,.75,.1,.9])for(const j of [.5,.25,.75,.1,.9]){
   const x=Math.round(a.x+a.width*i),y=Math.round(a.y+a.height*j),n=document.elementFromPoint(x,y)
   if(n&&el.contains(n)&&n.closest('[data-preview-editable-id]')===el)return {x,y}
 }
 return null
`)
const rect=k=>read(`const e=document.querySelector('[data-preview-editable-id="${id(k)}"]')
 if(!e)return null
 const a=e.getBoundingClientRect();return [a.x+a.width/2,a.y+a.height/2,a.width,a.height]`)
async function passive(){
 await read(`if(!window.viewportLog167){
   window.viewportLog167=[]
   for(const t of ['wheel','pointerdown','pointermove','pointerup','keyup','keydown'])
     window.addEventListener(t,e=>{
       if(t==='pointermove'&&!e.buttons)return
       window.viewportLog167.push({type:e.type,code:e.code,button:e.button,buttons:e.buttons,x:e.clientX,y:e.clientY,ctrl:e.ctrlKey,trusted:e.isTrusted,pan:!!document.querySelector('.is-panning'),id:e.target?.closest?.('[data-preview-editable-id]')?.dataset.previewEditableId})
     },{capture:true,passive:true})
 }return true`)
}
const index=()=>read('return window.viewportLog167.length')
const events=i=>read('return window.viewportLog167.slice('+i+')')
async function reveal(){
 const a=await cam()
 await mouse([motion(a.v.R-6,a.r.y+a.r.h/2)])
 await sleep(275)
 const b=await cam()
 assert.deepEqual(info(b),info(a),'hover geometry')
 assert(b.hit,'rail hit testing')
 return b
}
async function button(prefix){
 const label='.preview-viewport-controls button[title^="'+prefix+'"]'
 await click(q(label));return cam()
}
async function panels(){
 const a=await cam()
 for(const css of ['.preview-guide-legend-toggle:not(.preview-design-check-toggle)','.preview-design-check-toggle']){
   const expanded=()=>read('return '+q(css)+'.getAttribute("aria-expanded")')
   const was=await expanded()
   for(let i=0;i<2;i++){
    await click(q(css))
    assert.equal(await expanded(),i?was:String(was!=='true'))
    assert.deepEqual(info(await cam()),info(a),css)
   }
 }
 console.log('OVERLAYS stable',xyz(a))
}
async function rail(name,full=true){
 const t=await reveal()
 fit(t)
 const spare=Math.max(0,t.v.w-56-Math.min(t.v.w-56,t.sh*t.cw/t.ch))
 const expect=Math.min(48,24+spare/4,t.v.h/5)
 const gap=t.p.x-t.c.R
 console.log('RAIL',name,JSON.stringify({stage:[t.sw,t.sh],surface:[t.c.w,t.c.h],panel:[t.p.w,t.p.h],gap,button:t.b,expected:expect,overflow:t.chrome,labels:t.aria,tips:t.tips}))
 near(t.p.R,t.v.R,'right');near(t.b,expect,'size',.08)
 near(t.p.w,t.b*2,'rail width',.08);near(t.s.w,t.v.w-56,'minimum reservation')
 assert(gap>=3.3&&t.p.y>=t.v.y&&t.p.B<=t.v.B,'rail bounds/gap')
 assert(t.chrome.every(([x,y,a,b])=>!['auto','scroll'].includes(x)&&!['auto','scroll'].includes(y)&&a===0&&b===0))
 assert.equal(t.visible,'FIT');assert.equal(t.aria.length,8)
 assert(t.aria.every(n=>n.includes('100 percent'))&&t.tips.every(n=>n.includes('100%')))
 if(!full)return
 await panels();await reveal()
 let a=await button('Zoom in')
 assert(a.z>1&&a.aria.every(n=>n.includes(Math.round(a.z*100)+' percent'))&&a.tips.every(n=>n.includes(Math.round(a.z*100)+'%')))
 let b=await button('Zoom out');assert(b.z<a.z)
 for(let i=0;i<13&&((b.c.w-b.sw)<140||(b.c.h-b.sh)<140);i++)b=await button('Zoom in')
 const moves=[]
 for(const [dir,x,y] of [['up',0,48],['down',0,-48],['left',48,0],['right',-48,0]]){
  const n=await button('Pan '+dir)
  moves.push([n.x-b.x,n.y-b.y])
  near(n.x-b.x,x,dir);near(n.y-b.y,y,dir);b=n
 }
 const f=await button('Fit')
 assert.deepEqual(info(f),info(t))
 console.log('D-PAD',name,'zoom',a.z,b.z,JSON.stringify(moves),'Fit stable')
}

async function neutral(){
 const p=await read(`const s=document.querySelector('.preview-viewport-stage'),a=s.getBoundingClientRect(),v=s.parentElement.getBoundingClientRect()
 const x0=Math.max(0,a.left,v.left)+5,y0=Math.max(0,a.top,v.top)+5,x1=Math.min(innerWidth,a.right,v.right)-8,y1=Math.min(innerHeight,a.bottom,v.bottom)-8
 let spare=null
 for(let i=0;i<=20;i++)for(let j=0;j<=20;j++){
   const x=Math.round(x0+(x1-x0)*((j+10)%21)/20),y=Math.round(y0+(y1-y0)*((i+10)%21)/20),n=document.elementFromPoint(x,y)
   if(!n||!s.contains(n)||n.closest('button,input,select,textarea,summary,a[href],[role=button],[role=tab],[role=menuitem],[data-preview-editable-id],[data-inline-preview-text-target]'))continue
   if(n===s)return {x,y}
   spare??={x,y}
 }
 return spare`)
 assert(p,'neutral stage area')
 await mouse([motion(p.x,p.y),{type:'pointerDown',button:0},{type:'pointerUp',button:0}])
 await sleep(150);return p
}
async function drag(p,dx,dy,button=0,space=false,owner=null){
 const key='\uE00D'
 if(space&&owner)await neutral()
 else await mouse([motion(p.x,p.y)])
 if(space){await hold(key,true);await sleep(95);assert((await cam()).armed,'Space did not arm')}
 if(space&&owner)await mouse([motion(p.x,p.y)])
 const idx=await index()
 await mouse([{type:'pointerDown',button},{type:'pause',duration:85},motion(p.x+dx,p.y+dy,285),{type:'pointerUp',button}])
 if(space)await hold(key,false)
 await sleep(330)
 const log=await events(idx)
 assert.equal(log.filter(e=>e.type==='pointerdown').length,1)
 assert.equal(log.filter(e=>e.type==='pointerup').length,1)
 const down=log.find(e=>e.type==='pointerdown'),up=log.find(e=>e.type==='pointerup')
 console.log('DRAG',owner|| (space?'Space':'middle'),JSON.stringify({down,up,buttons:[...new Set(log.map(e=>e.buttons))]}))
 assert.equal(down.x,p.x);assert.equal(down.y,p.y)
 assert(down&&up&&down.button===button&&up.button===button&&up.buttons===0)
 assert(log.every(e=>e.trusted)&&log.some(e=>e.type==='pointermove'&&e.buttons===(button?4:1)))
 if(owner){assert.equal(down.id,owner);assert(!log.some(e=>e.pan))}
 else assert(log.some(e=>e.pan),'camera owned gesture')
 const a=await cam();assert(!a.armed&&!a.panning)
 return a
}
async function gesture(){
 await neutral()
 const a=await cam();fit(a)
 const x=Math.round(a.s.x+a.sw/2+12),y=Math.round(a.s.y+a.sh*.46)
 const idx=await index()
 await mouse([motion(x,y)])
 await hold('\uE009',true)
 await cmd('/actions',{actions:[{type:'wheel',id:'wheel',actions:[{type:'scroll',origin:'viewport',x,y,deltaX:0,deltaY:-575,duration:0}]}]})
 await hold('\uE009',false);await sleep(375)
 const b=await cam(),ev=(await events(idx)).find(e=>e.type==='wheel')
 assert(ev?.ctrl&&ev.trusted&&b.z>1)
 const errors=[b.c.x+(x-a.c.x)*b.c.w/a.c.w-x,b.c.y+(y-a.c.y)*b.c.h/a.c.h-y]
 const margins=[(b.c.w-b.sw)/2-Math.abs(b.x),-b.y,b.c.h-b.sh+b.y]
 console.log('WHEEL',JSON.stringify({x,y,errors,margins,camera:xyz(b)}))
 assert(Math.min(...margins)>24,'away from clamps');assert(errors.every(e=>Math.abs(e)<1.25))
 await panels()
 let u=b
 for(const space of [false,true]){
  const p=await neutral()
  const sx=p.x>u.v.x+u.v.w/2?-17:17,sy=p.y>u.v.y+u.v.h/2?-13:13
  const n=await drag(p,sx,sy,space?0:1,space)
  console.log('PAN',space?'space':'middle',JSON.stringify({requested:[sx,sy],received:[n.x-u.x,n.y-u.y]}))
  near(n.x-u.x,sx,'pan X');near(n.y-u.y,sy,'pan Y');u=n
 }
}
async function object(k){
 if(k==='left'||k==='right')await tab('Spine')
 await reveal();await button('Fit')
 let a
 for(let i=0;i<4;i++)a=await button('Zoom in')
 const side=['left','right'].includes(k)
 if(side){
   const dx=k==='left'?1:-1
   for(let i=0;i<12;i++){
     const n=await button(dx===1?'Pan left':'Pan right')
     if(n.x===a.x)break
     a=n
   }
 }
 const r=await rect(k),[fx,fy]=ratio(k)
 console.log('OBJECT',k,'bounds',JSON.stringify(r),'visible',JSON.stringify([a.v.x,a.v.y,a.v.R,a.v.B]),'zoom',xyz(a),'region',fx,fy)
 const p=await pos('[data-preview-editable-id="'+id(k)+'"]')
 assert(p,'hit test '+k)
 const dx=side?0:19,dy=k==='right'?-17:17
 const scale=[a.c.w*fx,a.c.h*fy]
 const z=await drag(p,dx,dy,0,!side,id(k))
 const after=await rect(k)
 assert.deepEqual(info(z),info(a))
 const expected=[dx*100/scale[0],dy*100/scale[1]]
 console.log('OBJECT measured',k,'css',after[0]-r[0],after[1]-r[1],'expected design percentage points',expected)
 near(after[0]-r[0],dx,'preview X',1.3);near(after[1]-r[1],dy,'preview Y',1.3)
 return expected
}

const pkg=path('-proof.sbls')
const hash=data=>createHash('sha256').update(data).digest('hex')
async function save(first=false){
 const before=first?null:hash(readFileSync(pkg))
 await project('Save Project')
 if(first)await pathDialog('Save As',pkg)
 await waitFor('package write',()=>existsSync(pkg)&&hash(readFileSync(pkg))!==before)
 await sleep(650)
 const projectData=JSON.parse(execFileSync('python',['-c','import zipfile,sys;sys.stdout.buffer.write(zipfile.ZipFile(sys.argv[1]).read("project.json"))',pkg]))
 console.log('SAVED',JSON.stringify(targets.map(k=>[k,saved(projectData,k)])))
 return projectData
}
async function reopen(){
 await project('Main Menu')
 await wait(()=>read('return !!document.querySelector("#home-title")'),'Home after save')
 await open(pkg)
}
async function png(label,compare=false){
 const dest=path('-'+label+'.png')
 const a=await cam()
 const centers={}
 for(const k of targets){
  const r=await rect(k);assert(r,'visible role '+k)
  centers[k]=[(r[0]-a.c.x)/a.c.w,(r[1]-a.c.y)/a.c.h]
 }
 await project('Export PNG');await acceptExport(dest)
 await waitFor('file',()=>existsSync(dest)&&readFileSync(dest).length>1000)
 await sleep(490)
 const p=PNG.sync.read(readFileSync(dest)),digest=hash(p.data)
 console.log('RGBA',label,p.width,p.height,digest,JSON.stringify(xyz(a)))
 assert.deepEqual(info(await cam()),info(a))
 for(const k of targets){
  const [r,g,b]=colors[k];let n=0,sx=0,sy=0
  for(let i=0;i<p.data.length;i+=4)if(p.data[i]===r&&p.data[i+1]===g&&p.data[i+2]===b&&p.data[i+3]===255){n++;sx+=(i/4)%p.width+.5;sy+=Math.floor(i/4/p.width)+.5}
  const error=[sx/n-p.width*centers[k][0],sy/n-p.height*centers[k][1]]
  console.log('CENTER',label,k,n,'preview normalized',centers[k],'PNG center',sx/n,sy/n,'difference px',error)
  if(compare){assert(n>10,'opaque printed sample '+k);assert(error.every(e=>Math.abs(e)<5),'preview/PNG centers '+k)}
 }
 return digest
}
async function test(){
 writeFileSync(fixture,JSON.stringify(item))
 await measure();await open(fixture)
 await passive()
 await rail('launch')
 await measure(1000,720)
 await rail('normal')
 await measure(900,650)
 await rail('minimum')
 if(mode==='back'){await tab('Spine');await rail('minimum-spine');await tab('Back')}
 await measure(1400,720);await rail('wide',false)
 await measure(1000,720)
 if(mode==='back'){await tab('Spine');await rail('normal-spine');await tab('Back')}
 const pristine=await png("pristine",true)
 await gesture()
 const zoomed=await png('camera')
 assert.equal(zoomed,pristine)
 const original=await save(true)
 for(const k of targets)assert.deepEqual(saved(original,k),saved(item,k),'camera placement '+k)
 assert((await cam()).z>1)
 await reopen()
 const baseline=await png('reopened',true)
 assert.equal(zoomed,baseline)
 console.log('CAMERA PARITY',mode,baseline)
 const deltas={}
 for(const k of targets)deltas[k]=await object(k)
 const moved=await save()
 for(const k of targets){
  const prior=saved(original,k),change=saved(moved,k)
  console.log('DESIGN',k,'expected',deltas[k],'saved',[change.x-prior.x,change.y-prior.y])
  near(change.x-prior.x,deltas[k][0],'design X',.12)
  near(change.y-prior.y,deltas[k][1],'design Y',.12)
 }
 const edited=await png('moved',true)
 assert.notEqual(edited,baseline)
 await reopen()
 assert.equal(await png('moved-reopen',true),edited)
 console.log('MOVE PARITY',mode,edited)
}
console.log('START',mode)
try{
 await wait(async()=>{try{return (await req('GET','/status')).ready}catch{return false}},'driver')
 session=(await req('POST','/session',{capabilities:{alwaysMatch:{browserName:'webview2','ms:edgeOptions':{debuggerAddress:'127.0.0.1:9333'}}}})).sessionId
 assert(session)
 assert.equal(await req('GET','/session/'+session+'/url'),'http://localhost:5173/')
 await wait(()=>read('return !!document.querySelector("#home-title")'),'Home')
 const identity=native('identify');mainHwnd=identity.main;appPid=identity.pid
 assert.equal(Number(appPid),Number(process.env.EXPECTED_PID))
 await prepareWindowsKeys()
 await test()
 console.log('PASS',mode)
}catch(e){
 console.log('STOP',mode,String(e.message).slice(0,650))
 if(session)try{console.log('AT',JSON.stringify(await read('return [document.activeElement?.outerHTML?.slice(0,125),document.querySelector("dialog[open],[role=dialog]")?.innerText.slice(0,200),document.querySelector("aside")?.innerText.slice(0,320)]')),JSON.stringify(await cam()))}catch{}
 throw e
}finally{
 if(session)await req('DELETE','/session/'+session).catch(()=>{})
 if(winDriver)winDriver.kill()
 driver.kill()
}
