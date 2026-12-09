import assert from 'node:assert/strict'
import { spawn, execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync, appendFileSync, existsSync, readdirSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { setTimeout as sleep } from 'node:timers/promises'

assert.equal(process.env.GITHUB_ACTIONS, 'true')
assert.equal(process.env.PILOT_HOST_TYPE, 'github-hosted')
const trial = process.env.NATIVE_TRIAL || 'open'
assert(['open','held-case','clean-home','save-case','saved-reopen','clean-entrance'].includes(trial))
const surface=process.env.MATRIX_SURFACE
const entrance=process.env.MATRIX_ENTRANCE
if(trial==='clean-entrance')assert(['home','disc','case'].includes(surface) && ['window-close','alt-f4','file-close','file-quit'].includes(entrance))
const key=trial==='clean-entrance' ? [trial,surface,entrance].join('-') : trial
const evidence = resolve('../evidence',key)
mkdirSync(evidence, { recursive: true })
const exe = resolve('src-tauri/target/release/app.exe')
const folder = join(process.env.RUNNER_TEMP, 'case360-disposable-'+key)
mkdirSync(folder)
const fixture = join(folder,surface==='disc'?'disc-large-legacy.json':'case-large-legacy.json')
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const { createPerformanceFixture } = await import(pathToFileURL(resolve('scripts/performance/fixtures.mjs')))
const project = createPerformanceFixture(surface==='disc'?'disc-large':'case-large').project
const bytes = JSON.stringify(project)
const hash = sha(bytes)
assert.equal(hash, surface==='disc'?'a8d5cd35cbf49c709943470330032d5b0ef538688c8fde52d415703767d5d334':'5313bb3599065d11ad9e7dea1f322e0769971d43a704c9812c11b9f0635dfa4f')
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
const namedSafeGuide=()=>named('//label[span[normalize-space(.)="Show safe zone"]]/input[@type="checkbox"]')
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
async function confirmFinalClick(id) {
  // Actual termination can close the embedded driver before the click responds.
  // Observe the process independently after one activation, including on error.
  let deliveryError
  try { await click(id) } catch (error) { deliveryError=error.message }
  await waitForExit()
  record('Confirmed exact application PID exited after one activation',{deliveryError:deliveryError || null})
}

async function waitForExit() {
  await waitFor('actual standalone process exit',()=>{
    try { process.kill(appPid,0); return false }
    catch(e) { if(e.code !== 'ESRCH') throw e; return true }
  })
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
async function modalShortcuts(before) {
  assert(winSession,'Hosted transport is required for the focused keyboard trial')
  const id=winSession
  for(const key of ['q','w']) {
    const pre=await dialogIs([before.dialog])
    assert.equal(pre.dialogHex,before.dialogHex)
    assert(pre.ownerIsMain && !pre.mainEnabled && pre.focusWithinDialog,'Expected keyboard focus belongs to the modal')
    const active=await win('POST','/session/'+id+'/element/active',{})
    const activeId=active.value?.ELEMENT
    assert(activeId,'Native session did not return a focused element')
    const getAttr=async attr=>(await win('GET','/session/'+id+'/element/'+activeId+'/attribute/'+attr)).value
    assert.equal(Number(await getAttr('ProcessId')),appPid)
    assert.equal(String(await getAttr('HasKeyboardFocus')).toLowerCase(),'true')
    const now=observe()
    assert(now.dialogHex===pre.dialogHex && now.focusWithinDialog && now.focusName===pre.focusName)
    policy()
    await win('POST','/session/'+id+'/element/'+activeId+'/value',{value:['\uE009',key,'\uE000']})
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
  if (trial === 'open' || trial === 'save-case' || trial==='clean-entrance') await prepareWindowsKeys()
  if(trial==='clean-entrance'){
    await click(await one('[data-smoke-id="home-load-project"]'))
    await dialogIs(['Open'])
    if(surface==='home'){
      native('cancel-dialog','Open');await inApp();assert.equal((await all('#home-resume-project')).length,0)
    } else {
      policy();nativeHelper()
      await one(surface==='case'?'[data-smoke-id="case-preview-cover"]':'[data-smoke-id="disc-preview"]')
    }
    await inApp();assert.equal((await all('#project-replacement-title')).length,0)
    record('Deliberate clean termination',{surface,entrance})
    let transportError
    if(entrance==='window-close'){native('window-close')}
    else if(entrance==='alt-f4'){
      assert(winSession);const pre=observe();assert(pre.foregroundIsMain && pre.mainEnabled && !pre.modal)
      policy()
      try{await win('POST','/session/'+winSession+'/keys',{value:['\uE00A','\uE034','\uE000']})}catch(e){transportError=e.message}
    }else{
      assert(winSession)
      const base='/session/'+winSession
      const item=async(using,value,label)=>{
        const found=(await win('POST',base+'/elements',{using,value})).value
        const candidates=[]
        for(const entry of found) {
          const id=entry.ELEMENT, p=base+'/element/'+id
          const get=async suffix=>(await win('GET',p+'/'+suffix)).value
          const name=String(await get('attribute/Name'))
          const normalized=name.replaceAll('&','').split(/\s+Ctrl\+[WQ]$/i)[0].trim()
          if(normalized!==label || Number(await get('attribute/ProcessId'))!==appPid)continue
          if(String(await get('enabled')).toLowerCase()!=='true' || String(await get('displayed')).toLowerCase()!=='true')continue
          const loc=await get('location'),size=await get('size')
          if(size.width<=0||size.height<=0)continue
          if(label==='File'){candidates.push({p,name,id});continue}
          const x=Math.round(loc.x+size.width/2),y=Math.round(loc.y+size.height/2)
          const hit=native('menu-hit',String(x),String(y))
          record('Native menu candidate under pointer hit-test',{name,id,loc,size,hit})
          const hitName=hit.name.replaceAll('&','').split(/\s+Ctrl\+[WQ]$/i)[0].trim()
          if(hitName===label && hit.pid===appPid)candidates.push({p,name,id,hit,x,y})
        }
        if(candidates.length===1)return candidates[0]
        const top=candidates.filter(c=>c.id===c.hit?.runtime)
        if(top.length===1)return top[0]
        if(candidates.length>1 && candidates[0].hit && candidates.every(c=>c.x===candidates[0].x && c.y===candidates[0].y && c.hit?.runtime===candidates[0].hit?.runtime)){
          // Both UIA projections lead to the identical visible physical menu item.
          return candidates[0]
        }
        throw Error('Could not resolve a unique enabled, visible '+label+' menu target from '+found.length+' projections')
      }
      const file=await item('name','File','File')
      assert.equal(file.name,'File')
      record('Native File menu identified',{name:file.name})
      policy();await win('POST',file.p+'/click',{})
      const label=entrance==='file-close'?'Close Window':'Quit Steam Backup Label Studio'
      const target=await item('xpath','//MenuItem[starts-with(@Name,"'+label+'")]',label)
      assert.equal(target.name.replaceAll('&','').split('\t')[0].trim(),label)
      record('Observed enabled native File command',{name:target.name})
      policy()
      try{await win('POST',target.p+'/click',{})}catch(e){transportError=e.message}
      record('Submitted one native menu click',{label,transportError:transportError||null})
    }
    await waitForExit()
    assert.equal(sha(readFileSync(fixture)),hash)
    record('Clean process exited',{surface,entrance,sourceUnchanged:true,transportError:transportError||null})
  } else if (trial === 'clean-home') {
    await click(await one('[data-smoke-id="home-load-project"]'))
    await dialogIs(['Open'])
    native('cancel-dialog','Open')
    await inApp()
    assert.equal((await all('#home-resume-project')).length,0)
    record('Submitting deliberate native Close on no-project Home')
    native('window-close')
    await waitForExit()
    record('Clean no-project Home exited through native Close')
  } else if (trial === 'save-case' || trial === 'saved-reopen') {
    const output=join(process.env.RUNNER_TEMP,'case360-disposable-save-case','case360-save.sbls')
    await click(await one('[data-smoke-id="home-load-project"]'))
    await dialogIs(['Open'])
    policy()
    if(trial === 'saved-reopen'){
      const bytes=readFileSync(output)
      assert.equal(bytes.readUInt32BE(),0x504b0304)
      record('Reopening guarded Save package',{sha256:sha(bytes),bytes:bytes.length})
      execFileSync(process.env.PICKER_HELPER,[exe,output,'open-package'],{timeout:30000})
    } else { nativeHelper() }
    await one('[data-smoke-id="case-preview-cover"]');await panel('Export Options')
    if(trial === 'save-case'){
      await guideIs(false);await click(await guide());await guideIs(true)
      const firstGuarded=process.env.SAVE_VIA_CLOSE==='1'
      let safeInitial
      if(firstGuarded){
        safeInitial=await prop(await namedSafeGuide(),'checked')
        await click(await namedSafeGuide());assert.equal(await prop(await namedSafeGuide(),'checked'),!safeInitial)
        await inApp();record('Deliberate native Close with two unsaved edits on the legacy Case')
        native('window-close');await uniqueGuard();await click(await button('Save'))
      } else {
        await panel('Project File');await click(await button('Save Project'))
      }
      const dlg=await dialogIs(['Save As'])
      assert(winSession && dlg.ownerIsMain && !dlg.mainEnabled && dlg.focusWithinDialog)
      assert.equal(dlg.focusName.replace(/:$/,''),'File name')
      assert.equal(existsSync(output),false)
      const active=await win('POST','/session/'+winSession+'/element/active',{})
      const target=active.value.ELEMENT
      assert(target)
      const endpoint='/session/'+winSession+'/element/'+target
      assert.equal(Number((await win('GET',endpoint+'/attribute/ProcessId')).value),appPid)
      policy()
      await win('POST',endpoint+'/value',{value:['\uE009','a','\uE000',...output]})
      const named=await dialogIs(['Save As'])
      record('Observed Save As filename from native UI Automation',{fileName:named.fileName,initial:dlg.fileName})
      assert.equal(named.dialogHex,dlg.dialogHex);assert.equal(named.fileName,output)
      assert(named.focusWithinDialog && named.focusName===dlg.focusName)
      policy()
      let enterError
      try { await win('POST',endpoint+'/value',{value:['\uE007']}) } catch(e) { enterError=e.message }
      if(firstGuarded){
        await waitForExit()
        record('Observed actual PID exit after guarded Save As confirmation',{enterError:enterError||null})
      } else {
        if(enterError)throw Error(enterError)
        await inApp()
        const beforeWrite=await waitFor('normal Save package at the witnessed destination',()=>existsSync(output)&&readFileSync(output),10000)
        assert.equal(beforeWrite.readUInt32BE(),0x504b0304)
        record('Normal Save adopted the witnessed package path',{bytes:beforeWrite.length,sha256:sha(beforeWrite),files:readdirSync(folder)})
        const safe=await namedSafeGuide()
        safeInitial=await prop(safe,'checked')
        await click(safe)
        assert.equal(await prop(await namedSafeGuide(),'checked'),!safeInitial)
        record('Changed another saved guide before guarded Close',{safeInitial,safeExpected:!safeInitial})
        if(process.env.LOCK_SAVE==='1'){
          const lock=spawn(process.env.PICKER_HELPER,[exe,output,'hold-package'],{stdio:['pipe','pipe','inherit'],windowsHide:true})
          let started=''
          lock.stdout.on('data',chunk=>{started+=chunk.toString()})
          try{
            await waitFor('exclusive replacement denied by fixture lock',()=>started.trim()==='READY')
            await inApp();record('Deliberate guarded Save while disposable destination denies replacement')
            native('window-close');await uniqueGuard();await click(await button('Save'))
            const failure=await waitFor('atomic replacement failure feedback',async()=>{
              const m=(await visibleText()).match(/The existing project file could not be replaced safely\./)
              return m && m[0]
            },15000)
            await inApp();assert.equal((await all('#project-replacement-title')).length,0)
            assert.equal(sha(readFileSync(output)),sha(beforeWrite))
            await guideIs(true);assert.equal(await prop(await namedSafeGuide(),'checked'),!safeInitial)
            await shot('03-protected-after-save-failure')
            record('Write failure kept edited Case running and previous package intact',{failure,sha256:sha(beforeWrite)})
          }finally{lock.stdin.end('\n')}
          await waitFor('disposable package lock released',()=>lock.exitCode===0)
          appendFileSync('docs/SOFTWARE_NAVIGATION.md','\n#360 intentional file failure: the disposable resident reader denied delete sharing during guarded Save. The app reported atomic replace failure, retained both visible edits and preserved the original hash. The helper has closed its handle. Reread before one fresh Close/Save to the same destination.\n')
          policy()
        }
        await inApp();record('Submitting deliberate native Close and Save to the verified current path')
        native('window-close');await uniqueGuard()
        await confirmFinalClick(await button('Save'))
        assert.notEqual(sha(readFileSync(output)),sha(beforeWrite))
      }
      const bytes=readFileSync(output);assert.equal(bytes.readUInt32BE(),0x504b0304)
      assert.equal(sha(readFileSync(fixture)),hash)
      record('Guarded package verified on disk',{firstGuarded,sha256:sha(bytes),bytes:bytes.length,sourceUnchanged:true,files:readdirSync(folder)})
      writeFileSync(join(process.env.RUNNER_TEMP,'360-package-sha.txt'),sha(bytes),{flag:'wx'})
      writeFileSync(join(process.env.RUNNER_TEMP,'360-case-safe.txt'),String(!safeInitial),{flag:'wx'})
    } else {
      await guideIs(true)
      const safeExpected=readFileSync(join(process.env.RUNNER_TEMP,'360-case-safe.txt'),'utf8')==='true'
      assert.equal(await prop(await namedSafeGuide(),'checked'),safeExpected)
      record('Both saved guides restored',{trim:true,safe:safeExpected})
      await shot('02-restored-saved-guide')
      await panel('Project File');await click(await button('Main Menu'))
      const resume=await one('#home-resume-project')
      const message=await cmd('GET',element(resume,'text'))
      assert(!/unsaved/i.test(message));record('Reopened saved Case is clean on Home',{message})
      await click(resume);await one('[data-smoke-id="case-preview-cover"]');await panel('Export Options');await guideIs(true)
      await inApp();record('Submitting deliberate native Close on the clean reopened Case')
      native('window-close');await waitForExit()
      const expected=readFileSync(join(process.env.RUNNER_TEMP,'360-package-sha.txt'),'utf8')
      assert.equal(sha(readFileSync(output)),expected)
      record('Clean reopened Case closed, restored edits and package digest verified',{sha256:expected})
    }
  } else if (trial === 'held-case') {
    await click(await one('[data-smoke-id="home-load-project"]'))
    policy();nativeHelper()
    await one('[data-smoke-id="case-preview-cover"]')
    const titleSelector='[data-preview-editable-id="case:cover:titleArtwork"]'
    const title=await one(titleSelector)
    await shot('02-before-drag',title)
    const before=await cmd('GET',element(title,'rect'))
    assert(before.width>35 && before.height>35)
    const dx=18,dy=12
    policy()
    await cmd('POST','/actions',{actions:[{type:'pointer',id:'held-mouse',parameters:{pointerType:'mouse'},actions:[
      {type:'pointerMove',duration:0,origin:{[elementId]:title},x:0,y:0},{type:'pointerDown',button:0},
      {type:'pointerMove',duration:280,origin:'pointer',x:dx,y:dy}
    ]}]})
    const moved=await waitFor('painted Case title position while pointer remains down',async()=>{
      const p=await cmd('GET',element(await one(titleSelector),'rect'))
      return Math.hypot(p.x-before.x,p.y-before.y)>5 && p
    },3500)
    record('Held Case title drag painted before termination',{before,moved})
    await inApp();record('Submitting deliberate native Close before pointer release')
    native('window-close')
    await uniqueGuard()
    await shot('03-close-during-held-drag')
    policy()
    await cmd('POST','/actions',{actions:[{type:'pointer',id:'held-mouse',parameters:{pointerType:'mouse'},actions:[{type:'pointerUp',button:0}]}]})
    await click(await button('Cancel'))
    await waitFor('guard dismissed',async()=>!(await all('#project-replacement-title')).length)
    const kept=await cmd('GET',element(await one(titleSelector),'rect'))
    assert(Math.abs(moved.x-kept.x)<1 && Math.abs(moved.y-kept.y)<1,'Cancelled Close lost the painted edit')
    record('Case title position survived release and Cancel',{moved,kept})
    await panel('Export Options')
    const flag=await prop(await guide(),'checked')
    await exerciseEdit(flag)
    await inApp();record('Submitting deliberate Close/Discard in the dirty Case editor')
    native('window-close');await uniqueGuard()
    await confirmFinalClick(await button('Discard Changes'))
    assert.equal(sha(readFileSync(fixture)),hash)
    record('Dirty Case editor discarded and process exited',{fixtureUnchanged:true})
  } else {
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
  await click(await button('Export PNG'))
  const exp=await dialogIs(['Save As','Export PNG preflight'])
  record('Export pending on dirty Case',exp)
  const preExport=await visibleText()
  assert(!closeFeedback.test(preExport) && !quitFeedback.test(preExport),'Prior warning obscures export command evidence')
  await modalShortcuts(exp)
  const atExport=await visibleText()
  record('Visible command feedback while export dialog held',{closeWarning:closeFeedback.test(atExport),quitWarning:quitFeedback.test(atExport)})
  native('cancel-dialog',exp.dialog)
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
  await confirmFinalClick(await button('Discard Changes'))
  assert.equal(sha(readFileSync(fixture)),hash)
  assert.deepEqual(readdirSync(folder),['case-large-legacy.json'])
  record('Actual application process exit after dirty retained Case Quit/Discard',{fixtureSha256:hash,unchanged:true})

  }
} catch(error) {
  record('Stopped',{message:String(error.message).slice(0,1400),files:readdirSync(folder)})
  if(session){try{await shot('stopped');record('Observed WebView text',{text:(await visibleText()).slice(0,4800)})}catch{}}
  throw error
} finally {
  if(winDriver)winDriver.kill()
  if(session){try{await cmd('DELETE','')}catch{}}
  driver.kill()
}
