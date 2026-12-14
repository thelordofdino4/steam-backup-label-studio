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
const group=process.env.INPUT_GROUP
const evidence=resolve('../evidence',scenario,group),folder=join(process.env.RUNNER_TEMP,'input298-'+scenario+'-'+group)
mkdirSync(evidence,{recursive:true});mkdirSync(folder)
const exe=resolve('src-tauri/target/release/app.exe')
const sha=b=>createHash('sha256').update(b).digest('hex')
const receipt={source:process.env.TESTED_COMMIT,scenario,group,executableSha256:sha(readFileSync(exe)),events:[]}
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
  appendFileSync('docs/SOFTWARE_NAVIGATION.md','\nHosted #298: '+message+' No further native keyboard attempt. Continue independent UI Automation and embedded controls using their observed states.\n')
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



  const exec=(script,args=[])=>cmd('POST','/execute/sync',{script,args})
  const observeUI=(fn,...args)=>exec('return ('+fn.toString()+')(...arguments)',args)
  const action=async(source,actions)=>{
    policy()
    await cmd('POST','/actions',{actions:[{...source,actions}]})
  }
  const key=(type,value)=>action({type:'key',id:'keys'},[{type,value}])
  const down=k=>key('keyDown',k),up=k=>key('keyUp',k)
  const press=k=>action({type:'key',id:'keys'},[{type:'keyDown',value:k},{type:'keyUp',value:k}])
  const mouse=actions=>action({type:'pointer',id:'pointer',parameters:{pointerType:'mouse'}},actions)
  const move=(x,y)=>mouse([{type:'pointerMove',duration:140,origin:'viewport',x:Math.round(x),y:Math.round(y)}])
  const pointer=(type,button)=>mouse([{type,button}])
  const at=async(p)=>{await move(p.x,p.y);await pointer('pointerDown',0);await pointer('pointerUp',0)}
  const S='\uE00D',ENTER='\uE007',TAB='\uE004',CTRL='\uE009'
  const sid=s=>'[data-smoke-id="'+s+'"]'
  const vp=sid('preview-viewport'),stage=sid('preview-viewport-stage')
  const fit='.preview-viewport-fit-button'
  const rect=selector=>observeUI(s=>{
    const n=document.querySelector(s),r=n?.getBoundingClientRect()
    return r && {x:Math.floor(r.x+r.width/2),y:Math.floor(r.y+r.height/2)}
  },selector)
  const state=()=>observeUI(()=>{
    const v=document.querySelector('.preview-viewport'),s=v?.querySelector('.preview-viewport-stage'),c=s?.firstElementChild
    const bounds=c?{vw:s.offsetWidth,vh:s.offsetHeight,cw:c.offsetWidth,ch:c.offsetHeight}:null
    return {armed:!!v?.classList.contains('is-space-pan-armed'),panning:!!v?.classList.contains('is-panning'),
      zoom:Number(v?.dataset.previewViewportZoom),x:parseFloat(s?.style.getPropertyValue('--preview-viewport-pan-x')||0),
      y:parseFloat(s?.style.getPropertyValue('--preview-viewport-pan-y')||0),bounds,
      focus:document.activeElement?.getAttribute('data-smoke-id')||document.activeElement?.id||document.activeElement?.tagName,
      focused:document.hasFocus(),last:window.receipt298?.at(-1)?.i||0}
  })
  const events=since=>observeUI(n=>window.receipt298.filter(e=>e.i>n),since)
  await observeUI(()=>{
    window.receipt298=[]
    let i=0
    for(const type of ['keydown','keyup','click','pointerdown','pointerup','mouseup','pointercancel','lostpointercapture','pointermove','wheel','blur']){
      window.addEventListener(type,e=>{
        if(e.type==='blur' && e.target!==window)return
        if(e.type==='pointermove'&&!e.buttons)return
        const n=e.target,entry={i:++i,type:e.type,code:e.code,key:e.key,ctrl:e.ctrlKey,button:e.button,
          trusted:e.isTrusted,buttons:e.buttons,x:e.clientX,y:e.clientY,tag:n?.tagName||'window',id:n?.id,role:n?.getAttribute?.('role'),
          smoke:n?.closest?.('[data-smoke-id]')?.getAttribute('data-smoke-id'),name:n?.getAttribute?.('aria-label')}
        window.receipt298.push(entry)
        if(window.receipt298.length>900)window.receipt298.shift()
      },{capture:true,passive:true})
    }
  })
  const checkedEvents=async(start,type,code)=>{
    const matches=(await events(start)).filter(e=>e.type===type && (!code||e.code===code))
    assert.equal(matches.length,1,type+' '+(code||''));assert(matches[0].trusted)
    return matches[0]
  }
  const stagePoint=(limits=null)=>observeUI(limits=>{
    const s=document.querySelector('.preview-viewport-stage'),a=s.getBoundingClientRect(),v=s.parentElement.getBoundingClientRect()
    const x0=Math.max(0,a.left,v.left,limits?.left??0)+3,y0=Math.max(0,a.top,v.top,limits?.top??0)+3,x1=Math.min(innerWidth,a.right,v.right,limits?.right??innerWidth)-4,y1=Math.min(innerHeight,a.bottom,v.bottom,limits?.bottom??innerHeight)-4
    const skip='button,input,select,textarea,summary,a[href],[role=button],[role=tab],[role=menuitem],[tabindex],[data-preview-editable-id],[data-inline-preview-text-target]'
    let fallback=null
    for(let iy=0;iy<=20;iy++)for(let ix=0;ix<=20;ix++){
      const x=Math.round(x0+(x1-x0)*((ix+10)%21)/20),y=Math.round(y0+(y1-y0)*((iy+10)%21)/20),n=document.elementFromPoint(x,y)
      if(!n||!s.contains(n)||n.closest(skip))continue
      const p={x,y,tag:n.tagName,cls:typeof n.className==='string'?n.className:''}
      if(n===s)return p
      fallback??=p
    }
    if(!fallback)throw Error('No observed noninteractive stage point')
    return fallback
  },limits)
  const arm=async()=>{
    const p=await stagePoint()
    await at(p);const start=(await state()).last
    await down(S);const armed=await state()
    assert(armed.armed,'Space over preview must arm when focus is noninteractive: '+JSON.stringify(armed))
    await checkedEvents(start,'keydown','Space')
    return p
  }
  const enabledSummary=async(name)=>{
    const xpath='//details[summary/span[normalize-space(.)="'+name+'"]]'
    return {d:await named(xpath),s:await named(xpath+'/summary')}
  }
  const newEditor=async(editor)=>{
    const id='home-new-'+(editor==='case'?'case-insert':'disc')
    await click(await one(sid(id)))
    const arrived=await waitFor('new project or retained disposable replacement',async()=>{
      if((await all('[role="dialog"][aria-labelledby="project-replacement-title"]')).length)return 'replace'
      if((await all(vp)).length)return 'editor'
    })
    if(arrived==='replace'){
      assert.equal(await txt(await one('#project-replacement-title')),'Save changes before continuing?')
      await click(await named('//div[@role="dialog" and @aria-labelledby="project-replacement-title"]//button[normalize-space(.)="Discard Changes"]'))
    }
    await one(vp)
  }
  const topOfSidebar=async()=>{
    const d=await observeUI(()=>{
      const n=document.querySelector('.sidebar'),r=n.getBoundingClientRect()
      return {scroll:n.scrollTop,x:Math.floor(r.left+r.width/2),y:Math.floor(r.top+r.height/2)}
    })
    if(d.scroll>0){
      await action({type:'wheel',id:'wheel'},[{type:'scroll',origin:'viewport',x:d.x,y:d.y,deltaX:0,deltaY:-Math.ceil(d.scroll+400),duration:130}])
      await waitFor('top of sidebar',()=>exec('return document.querySelector(".sidebar").scrollTop<1'))
    }
  }
  const focusIs=id=>observeUI(n=>document.activeElement===n,{[elementId]:id})
  const ownSpace=async(id,name,clickCount,verify)=>{
    assert(await focusIs(id),name+' must have focus')
    const p=await stagePoint();await move(p.x,p.y)
    const before=await state();await down(S);const held=await state()
    assert(!held.armed && !held.panning,name+' armed pan on keydown')
    await up(S);const ended=await state()
    assert(!ended.armed && !ended.panning,name+' left pan active')
    await checkedEvents(before.last,'keydown','Space');await checkedEvents(before.last,'keyup','Space')
    const trace=await events(before.last)
    assert.equal(trace.filter(e=>e.type==='click'&&e.trusted).length,clickCount,name+' activations')
    const result=await verify()
    record('Focused control retained Space',{name,pointer:p,held,clickCount,result})
  }
  const showRail=async()=>{
    const box=await observeUI(()=>{
      const r=document.querySelector('.preview-viewport-controls').getBoundingClientRect()
      return {x:Math.floor(Math.min(r.right-2,innerWidth-2)),y:Math.floor(r.top+r.height/2)}
    })
    await move(box.x,box.y)
    await waitFor('expanded rail accepts pointer',()=>observeUI(()=>{
      const n=document.querySelector('button[title^="Zoom in from"]'),r=n.getBoundingClientRect()
      return n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
    }))
  }
  const rail=async(selector)=>{await showRail();await click(await one(selector))}
  const zoomIn='button[title^="Zoom in from"]'
  const resize=async(w,h)=>{
    const d=await exec('return devicePixelRatio')
    policy()
    const result=JSON.parse(execFileSync('powershell.exe',['-NoProfile','-File',resolve('../harness/.github/pilots/298/resize.ps1'),String(mainHwnd),String(appPid),String(Math.round(w*d)),String(Math.round(h*d))],{encoding:'utf8'}))
    const dimensions=await exec('return [innerWidth,innerHeight]')
    assert.deepEqual(dimensions,[w,h]);record('Native client',{dimensions,result,dpr:d})
  }
  async function controls(editor){
    const project=await enabledSummary('Project File')
    await click(project.s)
    const opened=await prop(project.d,'open')
    await ownSpace(project.s,'Project File summary',1,async()=>{const after=await prop(project.d,'open');assert.equal(after,!opened);return {opened,after}})
    if(editor==='case'){
      const spine=await one('#case-surface-spine')
      await click(spine);await ownSpace(spine,'Spine tab',1,async()=>{assert.equal(await prop(spine,'ariaSelected'),'true');return 'Spine selected'})
      await press(TAB)
      const mirror=await one(sid('case-spine-mirror-toggle')),initial=await prop(mirror,'ariaPressed')
      await ownSpace(mirror,'Spine Tab to Mirror',1,async()=>{const value=await prop(mirror,'ariaPressed');assert.notEqual(value,initial);return {initial,value}})
    }
    await panel('Game')
    await panel('Additional metadata')
    const input=await one('#game-title');await click(input)
    const initial=await prop(input,'value')
    await ownSpace(input,'Game title input',0,async()=>{const value=await prop(input,'value');assert.equal(value.length,initial.length+1);assert(value.includes(' '));return {extraCharacters:value.length-initial.length}})
    await rail(zoomIn);const z=await state()
    await ownSpace(await one(zoomIn),'Zoom in rail button',1,async()=>{const v=await state();assert(v.zoom>z.zoom);return {before:z.zoom,after:v.zoom}})
    const before=await state();await press(ENTER);const after=await state()
    assert(after.zoom>before.zoom);await checkedEvents(before.last,'click')
    record('Enter activates focused rail button once',{before:before.zoom,after:after.zoom})
    await rail(fit);assert.equal((await state()).zoom,100)
  }
  async function wheelZoom(){
    const p=await stagePoint();await move(p.x,p.y)
    const start=(await state()).last
    await down(CTRL)
    await action({type:'wheel',id:'wheel'},[{type:'scroll',origin:'viewport',x:p.x,y:p.y,deltaX:0,deltaY:-1200,duration:0}])
    await up(CTRL)
    const wheel=await checkedEvents(start,'wheel')
    assert.equal(wheel.ctrl,true,'trusted wheel should carry Ctrl')
    const zoomed=await waitFor('camera zoomed',async()=>{const v=await state();return v.zoom>100 && v})
    record('Ctrl+wheel zoom',{wheel,zoom:zoomed.zoom})
  }
  async function enlarge(){
    const b=(await state()).bounds
    const target=Math.max(1.14,Math.min((b.vw+96)/b.cw,(b.vh+96)/b.ch))
    const p=await stagePoint()
    await move(p.x,p.y);await down(CTRL)
    await action({type:'wheel',id:'wheel'},[{type:'scroll',origin:'viewport',x:p.x,y:p.y,deltaX:0,deltaY:-Math.ceil(Math.log(target)/0.0015),duration:0}])
    await up(CTRL)
    await waitFor('pannable camera',async()=>{const v=await state();return v.zoom>100&&v})
    await sleep(200)
    record('Zoom anchored at visible stage gutter',{origin:p,bounds:b,target,after:await state()})
  }
    const destination=async(p,v)=>{
      const size=await exec('return [innerWidth,innerHeight]')
      const b=v.bounds,z=v.zoom/100,dx=Math.max(0,b.cw*z-b.vw)/2,dy=Math.max(0,b.ch*z-b.vh)
      const axis=(pos,value,min,max,extent)=>{
        const positive=Math.min(90,max-value,extent-pos-3),negative=Math.min(90,value-min,pos-3)
        return Math.round(pos+(positive>=negative?Math.max(0,positive):-Math.max(0,negative)))
      }
      return [axis(p.x,v.x,-dx,dx,size[0]),axis(p.y,v.y,-dy,0,size[1])]
    }
  async function spaceDrag(){
    await enlarge()
    const q=await arm(),b=await state()
    await pointer('pointerDown',0);assert((await state()).panning)
    const [nx,ny]=await destination(q,b)
    await move(nx,ny);const d=await state();assert(d.panning && (b.x!==d.x||b.y!==d.y),'primary drag moved camera')
    await pointer('pointerUp',0);await up(S);const e=await state();assert(!e.armed&&!e.panning)
    record('Space plus primary drag and keyup cleanup',{origin:q,before:b,drag:d,end:e})
  }
  let lastWinTarget = [0, 0]
  async function middleDrag(){
    await enlarge()
    const wa='/session/'+winSession
    const handle=(await win('GET',wa+'/window_handle')).value
    policy();await win('POST',wa+'/window',{name:handle})
    await inApp()
    const geom=(x=0,y=0)=>JSON.parse(execFileSync('powershell.exe',['-NoProfile','-File',resolve('../harness/.github/pilots/298/point.ps1'),String(mainHwnd),String(appPid),String(x),String(y)],{encoding:'utf8'}))
    assert.equal(await exec('return devicePixelRatio'),1)
    const g=geom(),limits={left:Math.max(0,15-g.origin[0]),top:Math.max(0,15-g.origin[1]),right:g.screen[0]-g.origin[0]-20,bottom:g.screen[1]-g.origin[1]-20}
    const mid=await stagePoint(limits)
    const moveWin=async(x,y)=>{
      const g=geom(x,y),sx=x+g.origin[0],sy=y+g.origin[1]
      assert(g.foreground&&g.overApp&&sx>=0&&sy>=0&&sx<g.screen[0]&&sy<g.screen[1],'Point is on foreground owned native window')
      const offset = [sx-lastWinTarget[0], sy-lastWinTarget[1]]
      policy();await win('POST',wa+'/moveto',{xoffset:offset[0],yoffset:offset[1]})
      const at=geom(x,y)
      record('Native pointer mapping',{client:[x,y],target:[sx,sy],offset,lastWinTarget,before:g.cursor,after:at.cursor,owned:at.overApp})
      assert(at.foreground&&at.overApp&&Math.abs(at.cursor[0]-sx)<=1&&Math.abs(at.cursor[1]-sy)<=1,'Verified native pointer position')
      lastWinTarget = [sx,sy]
    }
    await moveWin(mid.x,mid.y)
    const start=await state()
    policy();await win('POST',wa+'/buttondown',{button:1})
    let m,d
    try{
      m=await waitFor('trusted middle button down',async()=>{const v=await state();return v.panning&&v})
      const [x,y]=await destination(mid,m)
      await moveWin(Math.round(Math.min(limits.right,Math.max(limits.left,x))),Math.round(Math.min(limits.bottom,Math.max(limits.top,y))))
      d=await state()
    }finally{policy();await win('POST',wa+'/buttonup',{button:1})}
    const end=await waitFor('trusted middle release and ended camera gesture',async()=>{
      const v=await state(),ev=await events(start.last)
      return ev.some(e=>e.type==='pointerup'&&e.button===1&&e.trusted)&&!v.panning&&v
    },4000)
    const log=await events(start.last)
    assert(log.some(e=>e.type==='pointermove'&&e.buttons===4&&e.trusted))
    assert(d.panning&&(m.x!==end.x||m.y!==end.y))
    record('Native Windows middle drag and release',{mid,start:m,moved:d,end,events:log})
  }
  async function railOrigin(){
    await rail(fit);const fitted=await state();assert.deepEqual([fitted.zoom,fitted.x,fitted.y],[100,0,0])
    await rail('button[title="Pan right"]');const clamped=await state()
    const limit=Math.max(0,clamped.bounds.cw-clamped.bounds.vw)/2
    assert(Math.abs(clamped.x)<=limit && clamped.zoom===100)
    record('Fit resets and rail respects fitted pan bounds',{fitted,clamped,limit})
    await rail(fit);const held=await arm()
    await showRail();const fc=await rect(fit);await move(fc.x,fc.y)
    await pointer('pointerDown',0);const origin=await state();assert(origin.armed&&!origin.panning)
    await pointer('pointerUp',0);await up(S)
    record('Armed primary on actual Fit control stays with the rail',{held,origin})
  }
  async function guided(){
    await panel('Layout Presets')
    const option=await named('//select[@id="disc-layout-preset"]/option[@value="classic-top-title"]')
    await click(option);await click(await one(sid('disc-layout-preset-apply')))
    const id=await waitFor('visible guided slot button',async()=>{
      const result=await observeUI(()=>{
        for(const n of document.querySelectorAll('.preview-viewport-stage button[data-guided-slot-id]')){
          const r=n.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
          if(n.contains(document.elementFromPoint(x,y)))return n
        }return null
      });return result?.[elementId]
    })
    const slot=await prop(id,'dataset');const gp=await observeUI(n=>{const r=n.getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}},{[elementId]:id})
    await arm();await move(gp.x,gp.y);await pointer('pointerDown',0)
    const held=await state();assert(held.armed&&!held.panning)
    await pointer('pointerUp',0);await up(S)
    await one('.disc-guided-placeholder-setup-popover')
    const menuItem=await one('.disc-guided-placeholder-setup-popover [role=menuitem]:first-of-type')
    await ownSpace(menuItem,'Guided setup menu item',1,async()=>{assert.equal((await all('.disc-guided-placeholder-setup-popover')).length,0);return 'setup menu closed'})
    record('Armed interactive origin inside stage',{slot,held})
  }
  async function caseInline(){
    const input=sid('case-sidebar-text-block-cover-cover-title-text')+' input[type=checkbox]'
    const checkbox=await one(input)
    const parents=await observeUI(n=>{
      const a=[];for(let p=n.parentElement;p;p=p.parentElement)if(p.matches('details:not([open])'))a.unshift(p.querySelector(':scope > summary'))
      return a
    },{[elementId]:checkbox})
    for(const parent of parents)await click(parent[elementId])
    if(!await prop(checkbox,'checked'))await click(checkbox)
    const edit=await one(sid('case-sidebar-edit-text-block-cover-cover-title-text'))
    await click(edit)
    const textInput=await one(sid('inline-text-input'))
    assert(await focusIs(textInput),'Edit in preview must focus its text adapter')
    await press('X')
    const old=await prop(textInput,'value')
    await ownSpace(textInput,'Case inline editor textarea',0,async()=>{
      const value=await prop(textInput,'value');assert(value.length===old.length+1 && value.includes(' '));return 'one space inserted'
    })
    const edgePoint=()=>observeUI(()=>{
      const rects=[]
      for(const n of document.querySelectorAll('.preview-viewport-stage .inline-preview-text-edge-move-hit')){
        const r=n.getBoundingClientRect()
        rects.push([n.dataset.smokeId,r.toJSON()])
        for(const fx of [.5,.25,.75])for(const fy of [.5,.25,.75]){
          const x=Math.round(r.x+r.width*fx),y=Math.round(r.y+r.height*fy)
          if(n===document.elementFromPoint(x,y))return {x,y,id:n.dataset.smokeId}
        }
      }
      throw Error('No hit-testable text move edge '+JSON.stringify(rects).slice(0,500))
    })
    const layer=sid('case-text-block-cover-cover-title-text')
    const ordinary=await edgePoint(),oldRect=await rect(layer)
    await move(ordinary.x,ordinary.y);await pointer('pointerDown',0)
    await move(ordinary.x+14,ordinary.y+8);await pointer('pointerUp',0)
    const movedRect=await rect(layer),ordinaryCamera=await state()
    record('Ordinary primary drag on selected text edge',{ordinary,oldRect,movedRect,ordinaryCamera})
    assert(!ordinaryCamera.panning&&(movedRect.x!==oldRect.x||movedRect.y!==oldRect.y),'Ordinary drag must move selected text')
    await click(await one(sid('inline-text-done')))
    await arm()
    await click(edit)
    const point=await edgePoint()
    await move(point.x,point.y);const before=await state();assert(before.armed)
    const textBefore=await rect(layer)
    await pointer('pointerDown',0);const held=await state()
    await move(point.x+14,point.y+8);const dragging=await state()
    await pointer('pointerUp',0);await up(S)
    const textAfter=await rect(layer)
    record('Armed primary drag on in-stage text edge',{point,before,held,dragging,textBefore,textAfter})
    assert(!held.panning&&!dragging.panning,'The actual inline editor move edge must retain its pointer gesture')
    assert.deepEqual([dragging.x,dragging.y],[before.x,before.y])
    assert(textAfter.x!==textBefore.x || textAfter.y!==textBefore.y,'The visible text must move')
    await click(await one(sid('inline-text-done')))
  }
  async function blurCheck(){
    await panel('Project File')
    await arm()
    const start=(await state()).last
    await click(await button('Save Project'))
    const dlg=await dialogIs(['Save As']);const field=await nativeFocused(dlg)
    const pending=await state(),trace=await events(start)
    record('Native dialog while Space held',{pending,trace})
    assert(!pending.armed&&!pending.panning)
    assert(trace.some(e=>e.trusted&&e.type==='blur'))
    assert(!trace.some(e=>e.type==='keyup'&&e.code==='Space'))
    policy();await win('POST',field+'/value',{value:['\uE00C']})
    await inApp();await up(S);const after=await state();assert(!after.armed)
    record('Real WebView blur clears armed state before keyup',{after})
  }
  for(const [w,h] of [[900,650],[1000,720],[1920,1009]]){
    await resize(w,h);await newEditor(scenario)
    if(group==='controls')await controls(scenario)
    else if(group==='space')await spaceDrag()
    else if(group==='middle')await middleDrag()
    else if(group==='rail')await railOrigin()
    else if(group==='wheel')await wheelZoom()
    else if(group==='guided')await guided()
    else if(group==='blur')await blurCheck()
    else if(group==='case-inline')await caseInline()
    else throw Error('Unexpected native input group')
    await shot(scenario+'-'+group+'-'+w+'-verified')
    record('Matrix cell passed',{editor:scenario,group,w,h})
    await topOfSidebar();await panel('Project File');await click(await button('Main Menu'));await one('#home-title')
  }
  record('Completed',{scenario})
} catch(error) {
  record('Stopped',{message:String(error.message).slice(0,1400),files:readdirSync(folder)})
  if(session){try{record('Last trusted UI events',{events:await cmd('POST','/execute/sync',{script:'return window.receipt298?.slice(-16)',args:[]})});await shot('stopped');record('Observed WebView text',{text:(await visibleText()).slice(0,4800)})}catch{}}
  throw error
} finally {
  if (sampler && sampler.exitCode === null) sampler.kill()
  if(winDriver)winDriver.kill()
  if(session){try{await cmd('DELETE','')}catch{}}
  driver.kill()
}
