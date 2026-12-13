import assert from 'node:assert/strict'
import test from 'node:test'
import { chromium } from 'playwright'
import { createServer } from 'vite'

// Real React owners and image decoding with deferred FileReader completion.
// These headless race diagnostics do not establish native visual acceptance.
const route = '/__project-async-imports'
const html = `<!doctype html><div id="root"></div><script type="module">
import { act, createElement, useState, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createApplicationLifecycleRuntime } from '/src/app/applicationLifecycleRuntime.ts'
import { ApplicationLifecycleRuntimeContext } from '/src/app/applicationLifecycleRuntimeContext.ts'
import { createApplicationLifecycleCompositionRoot } from '/src/lifecycle/applicationLifecycleCompositionRoot.ts'
import { createNewProjectSession } from '/src/lifecycle/projectSession.ts'
import { createBlankDiscSavedProject } from '/src/project/blankDiscProject.ts'
import { createDefaultProjectJewelCaseState } from '/src/project/projectCaseInsert.ts'
import { createDefaultCaseInsertImageSlot } from '/src/caseInsert/defaults.ts'
import { createDefaultProjectMetadata } from '/src/project/projectMetadata.ts'
import { discTemplates } from '/src/templates/discTemplates.ts'
import { useBackgroundImage } from '/src/hooks/useBackgroundImage.ts'
import { useTitleArtwork } from '/src/hooks/useTitleArtwork.ts'
import { useProjectLogoAssets } from '/src/hooks/useProjectLogoAssets.ts'
import { useMediaMarkState } from '/src/hooks/useMediaMarkState.ts'
import { useRatingBadgeState } from '/src/hooks/useRatingBadgeState.ts'
import { useCaseInsertTemplateEditor } from '/src/hooks/useCaseInsertTemplateEditor.ts'
import { useJewelCaseSpineEditor } from '/src/hooks/useJewelCaseSpineEditor.ts'
import { useSteamMetadataAssistance } from '/src/hooks/useSteamMetadataAssistance.ts'
import { useCaseInsertBrandingSyncQueue } from '/src/hooks/useCaseInsertBrandingSyncQueue.ts'
import { createDefaultProjectPlatformMarks } from '/src/project/projectPlatformMarks.ts'
import { createDefaultProjectTechnicalMarks } from '/src/project/projectTechnicalMarks.ts'
globalThis.IS_REACT_ACT_ENVIRONMENT = true
let api, metadataInput = createDefaultProjectMetadata()
const statuses = [], readers = [], sourceRequests = [], metadataRequests = [], adopted = [], queuedAdoptions = []
const announceStatus = message => statuses.push(message)
const selectedDiscTemplate = discTemplates.standardPrintableDisc
const blank = createBlankDiscSavedProject()
const runtime = createApplicationLifecycleRuntime({createRoot: options => createApplicationLifecycleCompositionRoot({ ...options, initialState: createNewProjectSession({sessionId: 'A', project: blank}) })})
runtime.updateProjectReplacementDependencies({promptForReplacementDecision:async()=> 'discard'})
runtime.updateProjectNewDependencies({createBlankProject:()=>createBlankDiscSavedProject(),prepareEditorApply:()=>({commitLifecycleAndApply:commit=>commit()})})
const OriginalReader = FileReader
window.FileReader = class extends OriginalReader {
  readAsDataURL(file) {
    readers.push({ resume: () => super.readAsDataURL(file), reject: () => this.dispatchEvent(new ProgressEvent('error')) })
  }
}
window.__TAURI_INTERNALS__ = { invoke(command, args) {
  // Stub only the native codec boundary; file reading, decode, bounds and
  // request ownership remain production code. Malformed bytes still reject.
  if(command === 'validate_imported_image_asset') {
    if(!(args instanceof Uint8Array)) throw Error('Expected binary validation transport')
    const value = new TextDecoder().decode(args)
    const prefix = 'data:image/png;base64,'
    if(!value.startsWith(prefix)) return Promise.reject({code:'project.package.asset-type-invalid'})
    const bytes = Uint8Array.from(atob(value.slice(prefix.length)), c=>c.charCodeAt(0))
    if(bytes.length < 24 || ![137,80,78,71,13,10,26,10].every((byte,index)=>bytes[index]===byte)) {
      return Promise.reject({code:'project.package.asset-type-invalid'})
    }
    const view = new DataView(bytes.buffer)
    return Promise.resolve({status:'success',mimeType:'image/png',width:view.getUint32(16),height:view.getUint32(20)})
  }
  if(['download_steam_artwork','download_official_logo_candidate_image','read_local_image_file'].includes(command)) {
    return new Promise((resolve,reject) => sourceRequests.push({resolve,reject,command}))
  }
  if(command === 'fetch_steam_app_details') return new Promise((resolve,reject) => metadataRequests.push({resolve,reject,appId:args.appid}))
  if(command === 'fetch_steam_store_items') return Promise.resolve('{}')
  if(command === 'find_steam_library_cache_assets') return Promise.resolve([])
  return Promise.reject('Unexpected native request '+command)
} }
function Owner() {
 const [caseState,setCaseState] = useState(() => {
  const state = createDefaultProjectJewelCaseState('Case')
  state.templates.cover.artworkSlots = [createDefaultCaseInsertImageSlot('test-slot','Artwork')]
  state.spine.left.artworkSlots = [createDefaultCaseInsertImageSlot('test-slot','Artwork')]
  return state
 })
 const background = useBackgroundImage({discPreviewSize:600,steamLogoPlacement:'top',announceStatus})
 const title = useTitleArtwork({selectedDiscTemplate,steamLogoPlacement:'top',announceStatus})
 const logos = useProjectLogoAssets({selectedDiscTemplate,announceStatus,finishOtherGesture:()=>true,afterGuidedChange:()=>{}})
 const media = useMediaMarkState({selectedDiscTemplate,announceStatus,finishOtherGesture:()=>true,afterGuidedChange:()=>{throw Error('Unexpected Guided state')}})
 const rating = useRatingBadgeState({selectedDiscTemplate,projectMetadata:metadataInput,announceStatus})
 const caseEditor = useCaseInsertTemplateEditor({editTemplateArtwork:(_pane,change)=>{setCaseState(change)},projectJewelCase:caseState,setProjectJewelCase:setCaseState,editTemplateTextContent:(_pane,_collection,_id,change)=>setCaseState(change),announceStatus})
 const spine = useJewelCaseSpineEditor({editSpineArtwork:(_side,change)=>{setCaseState(change)},editSpineTitlePlacement:(_side,change)=>setCaseState(change),editSpineText:(_target,change)=>setCaseState(change),setSpineMirrored:mirrored=>{setCaseState(state=>({...state,spine:{...state.spine,mirrored}}));return true},projectJewelCase:caseState,setProjectJewelCase:setCaseState,announceStatus})
 const metadata = useSteamMetadataAssistance({selectedSteamGame:null,projectMetadata:metadataInput,announceStatus})
 const sources = {projectMetadata:metadataInput,projectLogoAssets:logos.projectLogoAssets,projectRatingBadge:rating.projectRatingBadge,projectMediaMark:media.projectMediaMark,projectPlatformMarks:createDefaultProjectPlatformMarks(),projectTechnicalMarks:createDefaultProjectTechnicalMarks()}
 const queue = useCaseInsertBrandingSyncQueue(sources, updater => { queuedAdoptions.push(runtime.projectAsyncWork.getCurrentSessionId()); setCaseState(updater) })
 api = { background,title,logos,media,rating,caseEditor,spine,caseState,metadata,queue }
 return null
}
const root = createRoot(document.getElementById('root'))
const render = () => root.render(createElement(StrictMode,null,createElement(ApplicationLifecycleRuntimeContext.Provider,{value:runtime},createElement(Owner))))
await act(async () => render())
const completions=[]
function imageFile(name) {
 const canvas=document.createElement('canvas'); canvas.width=4; canvas.height=4
 const ctx=canvas.getContext('2d'); ctx.fillStyle=name==='A.png'?'red':'blue';ctx.fillRect(0,0,4,4)
 const bytes=Uint8Array.from(atob(canvas.toDataURL('image/png').split(',')[1]), c=>c.charCodeAt(0))
 return new File([bytes],name,{type:'image/png'})
}
window.importHarness = {
 async start(kind,name) {
  const files=name==='cancelled' ? [] : [name==='not-image.txt' ? new File(['private content'],name,{type:'text/plain'}) : name==='malformed.png' ? new File(['invalid PNG'],name,{type:'image/png'}) : imageFile(name)]
  const event={target:{files,value:name}}
  await act(async()=>{
   const readerIndex = readers.length
   let promise
   if(kind==='background')promise=api.background.handleBackgroundUpload(event)
   if(kind==='title')promise=api.title.handleTitleArtworkUpload(event)
   if(kind==='logo')promise=api.logos.handleLogoAssetUpload('developer',event)
   if(kind==='media')promise=api.media.handleMediaMarkUpload(event,value=>adopted.push({kind,source:value.source}))
   if(kind==='rating')promise=api.rating.handleRatingBadgeUpload(event,value=>adopted.push({kind,source:value.source}))
   if(kind==='cover'||kind==='tray')promise=api.caseEditor.handleImageSlotUpload(kind,'background','Background',event)
   if(kind==='left'||kind==='right')promise=api.spine.handleSpineImageSlotUpload(kind,'background','Background',event)
   if(kind==='cover-group')promise=api.caseEditor.handleGroupedImageSlotUpload('cover','artworkSlots','test-slot','Artwork',event)
   if(kind==='cover-missing')promise=api.caseEditor.handleGroupedImageSlotUpload('cover','artworkSlots','missing-slot','Artwork',event)
   if(kind==='left-group')promise=api.spine.handleSpineGroupedImageSlotUpload('left','artworkSlots','test-slot','Artwork',event)
   if(kind==='cover-logo'||kind==='tray-logo')promise=api.caseEditor.handlePrimaryLogoSlotUpload(kind.split('-')[0],'developer',event)
   if(kind==='left-logo'||kind==='right-logo')promise=api.spine.handleSpinePrimaryLogoSlotUpload(kind.split('-')[0],'developer',event)
   if(kind==='cover-banner'||kind==='tray-banner')promise=api.caseEditor.handleSteamBannerLockupUpload(kind.split('-')[0],event)
   if(kind==='left-banner'||kind==='right-banner')promise=api.spine.handleSpineSteamBannerLockupUpload(kind.split('-')[0],event)
   if (readers.length > readerIndex) completions[readerIndex] = promise
  })
 },
 async settle(index,fail) { await act(async()=>{ if(fail)readers[index].reject();else readers[index].resume();await completions[index] }) },
 async startSource(kind, source) {
  const url='https://example.invalid/private-image?secret=synthetic-token'
  const asset={id:'synthetic-id',label:'Fixture',url,path:'C:/synthetic/private-screenshot.png',sourceKind:'official'}
  await act(async()=>{
   const isSpine=kind.startsWith('left')||kind.startsWith('right')
   const [surface, group]=kind.split('-')
   const owner=isSpine?api.spine:api.caseEditor
   const method='handleUse'+(isSpine?'Spine':'')+(group?'Grouped':'')+'ImageSlot'+source
   const args=group?[surface,'artworkSlots',group==='missing'?'missing-slot':'test-slot','Artwork',asset]:[surface,'background','Background',asset]
   const completion=owner[method](...args)
   sourceRequests.at(-1).completion=completion
  })
 },
 async startLogoCandidate(surface, logoKey, sourceKind) {
  const candidate = {
   id: 'private-candidate-id',
   label: 'Fixture Company',
   url: 'https://example.invalid/private-company-logo.png?secret=synthetic-token',
   sourceKind,
  }
  let command
  await act(async()=>{
   const completion = (surface === 'left' || surface === 'right')
    ? api.spine.handleUseSpineLogoCandidate(surface, logoKey, candidate)
    : api.caseEditor.handleUseLogoCandidate(surface, logoKey, candidate)
   const native = sourceRequests.at(-1)
   command = native.command
   native.completion = completion
  })
  return command
 },
 async settleSource(index,outcome) {
  await act(async()=>{
   const request=sourceRequests[index]
   if(outcome==='reject') request.reject('Synthetic C:/private/path.png?token=synthetic-token')
   else {
    const bytes=outcome==='invalid'?[1,2,3]:Array.from(new Uint8Array(await imageFile(outcome).arrayBuffer()))
    if(outcome==='bad-decode') bytes.length=24 // PNG header passes the stub; real browser decode rejects.
    request.resolve(Uint8Array.from([...bytes, 0, ...new TextEncoder().encode('image/png')]).buffer)
   }
   await request.completion
  })
 },
 async edit() {
  await act(async()=>{
   const session=runtime.root.getLifecycleState().activeSession
   if(session?.kind!=='disc')throw new Error('Expected the Disc fixture to be active')
   const outcome=runtime.root.commitDiscEditorDocumentEdit({sessionId:session.id,expectedGeneration:runtime.root.getStateSnapshot().generation,
    kind:'game-text-field',field:'title',value:session.project.title+' changed',completeSlot:false})
   if(outcome!=='committed')throw new Error('Fixture edit failed to advance the Disc revision: '+outcome)
  })
 },
 async newProject() {await act(async()=>{const result=await runtime.root.dispatch('project.new-disc');if(result.result?.status==='failed')throw new Error(JSON.stringify(result))})},
 async reset() {await act(async()=>{runtime.projectAsyncWork.invalidateAll()})},
 async metadataStart(id,apply=true) {
  metadataInput={...metadataInput,steamAppId:String(id)}
  await act(async()=>render())
  await act(async()=>{const completion=api.metadata.findSteamMetadataCandidates(apply ? result=>{adopted.push({kind:'metadata',count:result.ratingCandidates.length})} : undefined);metadataRequests.at(-1).completion=completion})
 },
 async metadataSettle(index,fail) {await act(async()=>{const r=metadataRequests[index];if(fail)r.reject('metadata failed at C:/private/token.png?secret=invalid');else r.resolve(JSON.stringify({[r.appId]:{success:true,data:{name:'G'+r.appId,developers:['D'],publishers:['P'],ratings:{esrb:{rating:'e'}}}}}));await r.completion;})},
 async queue(revoke) {await act(async()=>{api.queue.scheduleCaseInsertBrandingMarkSlotSync();if(revoke)runtime.projectAsyncWork.invalidateAll()})},
 diagnostics(workflowId='image.case-artwork-import'){return runtime.diagnostics.snapshot().records.filter(record=>record.workflowId===workflowId)},
 snapshot(){return {sessionId:runtime.projectAsyncWork.getCurrentSessionId(),statuses:[...statuses],adopted:[...adopted],queuedAdoptions:[...queuedAdoptions],background:api.background.backgroundImageUrl,title:api.title.projectTitleArtwork,logos:api.logos.projectLogoAssets,media:api.media.projectMediaMark,rating:api.rating.projectRatingBadge,caseState:api.caseState,metadata:api.metadata.steamMetadataAssistance}},
}
</script>`
let server,browser,page,url

test.before(async()=>{
 server=await createServer({cacheDir:'node_modules/.vite-project-async-imports',logLevel:'silent',server:{host:'127.0.0.1',port:0},plugins:[{name:'async-imports-fixture',configureServer(vite){vite.middlewares.use(async(req,res,next)=>{if(req.url!==route)return next();try{res.setHeader('Content-Type','text/html');res.end(await vite.transformIndexHtml(route,html))}catch(e){next(e)}})}}]})
 await server.listen();url=`http://127.0.0.1:${server.httpServer.address().port}${route}`
 browser=await chromium.launch({headless:true})
})
test.beforeEach(async()=>{page=await browser.newPage();const errors=[];page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{if(message.type()==='error')errors.push(message.text())});await page.goto(url);try{await page.waitForFunction(()=>Boolean(window.importHarness),null,{timeout:5000})}catch(error){throw new Error(errors.join('\n') || error.message)}})
test.afterEach(async()=>{await page?.close()})
test.after(async()=>{await browser?.close();await server?.close()})
const snapshot=()=>page.evaluate(()=>window.importHarness.snapshot())
const start=(kind,name)=>page.evaluate(([kind,name])=>window.importHarness.start(kind,name),[kind,name])
const settle=(index,fail=false)=>page.evaluate(([index,fail])=>window.importHarness.settle(index,fail),[index,fail])
for(const kind of ['background','title','logo','media','rating','cover','tray','left','right']){
 test(`${kind}: newest real image wins and stale success/failure cannot publish`,async()=>{
  await start(kind,'A.png');await start(kind,'B.png');await settle(1)
  const accepted=await snapshot();assert.match(JSON.stringify(accepted), /data:image\/png;base64,/);assert.doesNotMatch(accepted.statuses.at(-1)??'', /failed|could not/)
  await settle(0);assert.deepEqual(await snapshot(),accepted)
 })
 test(`${kind}: revision change suppresses image and failure feedback`,async()=>{
  await start(kind,'A.png');await page.evaluate(()=>window.importHarness.edit());const current=await snapshot()
  await settle(0,true);assert.deepEqual(await snapshot(),current)
 })
}
for(const kind of ['media','rating'])test(`${kind}: accepted companion runs once, stale companion never runs`,async()=>{
 await start(kind,'A.png');await start(kind,'B.png');await settle(1);assert.equal((await snapshot()).adopted.length,1)
 await settle(0);assert.equal((await snapshot()).adopted.length,1)
})
test('reset suppresses a successful decoded image',async()=>{await start('background','A.png');await page.evaluate(()=>window.importHarness.reset());const current=await snapshot();await settle(0);assert.deepEqual(await snapshot(),current)})
test('queued branding reconciliation applies current work',async()=>{await page.evaluate(()=>window.importHarness.queue(false));assert.deepEqual((await snapshot()).queuedAdoptions,['A'])})
test('queued branding reconciliation cannot survive Reset before the committed render',async()=>{await page.evaluate(()=>window.importHarness.queue(true));assert.deepEqual((await snapshot()).queuedAdoptions,[])})

for(const kind of ['background','title','cover','tray','left','right'])test(`${kind}: New cannot be mutated by the previous session image`,async()=>{
 await start(kind,'A.png');await page.evaluate(()=>window.importHarness.newProject());const current=await snapshot();assert.notEqual(current.sessionId,'A')
 await settle(0);assert.deepEqual(await snapshot(),current)
})
for(const fail of [false,true])test(`older metadata ${fail?'failure':'success'} cannot replace newer candidates or auto-apply`,async()=>{
 await page.evaluate(()=>window.importHarness.metadataStart(1));await page.evaluate(()=>window.importHarness.metadataStart(2));await page.evaluate(()=>window.importHarness.metadataSettle(1,false))
 const accepted=await snapshot();assert.equal(accepted.metadata.isLoading,false);assert.equal(accepted.adopted.length,1)
 await page.evaluate(fail=>window.importHarness.metadataSettle(0,fail),fail);assert.deepEqual(await snapshot(),accepted)
})
test('metadata completion after New cannot publish candidates or auto-apply',async()=>{
 await page.evaluate(()=>window.importHarness.metadataStart(1));await page.evaluate(()=>window.importHarness.newProject());const current=await snapshot()
 await page.evaluate(()=>window.importHarness.metadataSettle(0,false));assert.deepEqual(await snapshot(),current);assert.deepEqual(current.adopted,[])
})

for(const kind of ['cover','tray','left','right','cover-group','left-group','cover-logo','left-logo','logo']) {
 test(kind + ': malformed upload does not revoke a valid import in another lane',async()=>{
  const before=await snapshot()
  await start('background','A.png')
  await start(kind,'malformed.png')
  await settle(1)
  const failed=await snapshot()
  assert.deepEqual(failed.caseState,before.caseState)
  assert.deepEqual(failed.logos,before.logos)
  assert.equal(failed.background,before.background)
  assert.match(failed.statuses.at(-1), /could not|failed|Unable|invalid/i)
  await settle(0)
  const accepted=await snapshot()
  assert.match(accepted.background,/^data:image\/png;base64,/)
  assert.deepEqual(accepted.caseState,before.caseState)
  assert.deepEqual(accepted.logos,before.logos)
  assert.doesNotMatch(accepted.statuses.at(-1), /could not|failed|Unable|invalid/i)
 })
}

const caseDiagnostics=()=>page.evaluate(()=>window.importHarness.diagnostics())

for(const kind of ['cover','tray','left','right','cover-group','left-group']){
 test(kind + ': local diagnostics report apply only for the committed image',async()=>{
  await start(kind,'A.png')
  const [pending]=await caseDiagnostics()
  assert.equal(pending.status,'running')
  assert.equal(pending.stage,'read')
  await settle(0)
  const [applied]=await caseDiagnostics()
  assert.equal(applied.requestId,pending.requestId)
  assert.equal(applied.status,'success')
  assert.equal(applied.stage,'apply')
  assert.doesNotMatch(JSON.stringify(applied),/A\.png|base64|test-slot|Artwork"/)
 })
}

test('Case local diagnostics preserve old artwork on validation failure and cancel superseded requests',async()=>{
 await start('cover','A.png')
 await start('cover','B.png')
 await settle(1)
 const accepted=await snapshot()
 await settle(0,true)
 assert.deepEqual(await snapshot(),accepted)
 await start('cover','malformed.png')
 await settle(2)
 assert.deepEqual((await snapshot()).caseState,accepted.caseState)
 const records=await caseDiagnostics()
 assert.deepEqual(records.map(({status,stage,failureCode})=>[status,stage,failureCode]),[
  ['cancelled','read',undefined],
  ['success','apply',undefined],
  ['failure','validate','image.validation-failed'],
 ])
 assert.doesNotMatch(JSON.stringify(records),/A\.png|B\.png|malformed|invalid PNG|base64/)
})

test('Case local diagnostics do not count a missing target as adoption',async()=>{
 const before=await snapshot()
 await start('cover-missing','A.png')
 await settle(0)
 assert.deepEqual((await snapshot()).caseState,before.caseState)
 const [record]=await caseDiagnostics()
 assert.equal(record.status,'failure')
 assert.equal(record.stage,'apply')
 assert.equal(record.failureCode,'image.apply-failed')
 assert.doesNotMatch(JSON.stringify(record),/missing-slot|base64|A\.png/)
})

test('Case local diagnostics distinguish image preflight rejection from closing the picker',async()=>{
 await start('cover','cancelled')
 assert.deepEqual(await caseDiagnostics(),[])
 await start('cover','not-image.txt')
 const [record]=await caseDiagnostics()
 assert.equal(record.status,'failure')
 assert.equal(record.stage,'validate')
 assert.equal(record.failureCode,'image.validation-failed')
 assert.doesNotMatch(JSON.stringify(record),/not-image\.txt|private content/)
})

const caseBrandingKinds = ['cover-logo', 'tray-logo', 'left-logo', 'right-logo', 'cover-banner', 'tray-banner', 'left-banner', 'right-banner']
for (const kind of caseBrandingKinds) {
 test(kind + ': local report records only committed branding and redacts failed imports', async () => {
  const workflowId = kind.endsWith('logo') ? 'image.case-logo-import' : 'image.case-banner-import'
  const diagnostics = () => page.evaluate(id => window.importHarness.diagnostics(id), workflowId)
  await start(kind, 'cancelled')
  assert.deepEqual(await diagnostics(), [])
  await start(kind, 'not-image.txt')
  await start(kind, 'A.png')
  assert.equal((await diagnostics()).at(-1).stage, 'read')
  await start(kind, 'B.png')
  await settle(1)
  const accepted = await snapshot()
  const [pane, type] = kind.split('-')
  const target = ['left','right'].includes(pane) ? accepted.caseState.spine[pane] : accepted.caseState.templates[pane]
  assert.match(type === 'logo' ? target.logoSlots.find(slot => slot.imageSource?.sourceLabel === 'B.png')?.imageDataUrl ?? '' : target.steamBanner.lockupImageDataUrl, /^data:image\/png;base64,/)
  await settle(0, true)
  assert.deepEqual(await snapshot(), accepted)
  await start(kind, 'malformed.png')
  await settle(2)
  assert.deepEqual((await snapshot()).caseState, accepted.caseState)
  const records = await diagnostics()
  assert.deepEqual(records.map(({status,stage,failureCode}) => [status,stage,failureCode]), [
   ['failure','validate','image.validation-failed'],
   ['cancelled','read',undefined],
   ['success','apply',undefined],
   ['failure','validate','image.validation-failed'],
  ])
  assert.doesNotMatch(JSON.stringify(records), /[AB]\.png|malformed|not-image|base64|private content/)
 })
}

const startSource=(kind,source)=>page.evaluate(([kind,source])=>window.importHarness.startSource(kind,source),[kind,source])
const settleSource=(index,outcome)=>page.evaluate(([index,outcome])=>window.importHarness.settleSource(index,outcome),[index,outcome])
const sourceDiagnostics=()=>page.evaluate(()=>window.importHarness.diagnostics('image.case-artwork-source-import'))
for(const [kind,source,initialStage,code] of [
 ['cover','SteamArtwork','download','artwork.download-failed'],
 ['tray','LocalSteamScreenshot','read','image.read-failed'],
 ['left-group','WebArtwork','download','artwork.download-failed'],
 ['right','WebArtwork','download','artwork.download-failed'],
]) test(kind+' selected source: stages, retained image and safe failures',async()=>{
 await startSource(kind,source)
 assert.equal((await sourceDiagnostics()).at(-1).stage,initialStage)
 await settleSource(0,'A.png')
 const good=await snapshot()
 assert.match(good.statuses.at(-1),/^Using /)
 assert.equal((await sourceDiagnostics()).at(-1).status,'success')
 assert.equal((await sourceDiagnostics()).at(-1).stage,'apply')
 await startSource(kind,source)
 await settleSource(1,'reject')
 assert.deepEqual((await snapshot()).caseState,good.caseState)
 assert.equal((await sourceDiagnostics()).at(-1).failureCode,code)
 await startSource(kind,source)
 await settleSource(2,'invalid')
 assert.equal((await sourceDiagnostics()).at(-1).stage,'validate')
 assert.equal((await sourceDiagnostics()).at(-1).failureCode,'image.validation-failed')
 assert.deepEqual((await snapshot()).caseState,good.caseState)
 assert.doesNotMatch(JSON.stringify(await sourceDiagnostics()),/synthetic-token|private|example[.]invalid|data:image/)
 assert.doesNotMatch(JSON.stringify((await snapshot()).statuses),/synthetic-token|private/)
})
test('Case selected source: older result cannot overwrite the newer image',async()=>{
 await startSource('cover-group','SteamArtwork')
 await startSource('cover-group','WebArtwork')
 await settleSource(1,'B.png')
 const accepted=await snapshot()
 await settleSource(0,'A.png')
 assert.deepEqual(await snapshot(),accepted)
 assert.deepEqual((await sourceDiagnostics()).map(record=>record.status),['cancelled','success'])
})
test('Case selected source: missing grouped target does not report success',async()=>{
 const initial=await snapshot()
 await startSource('cover-missing','WebArtwork')
 await settleSource(0,'A.png')
 assert.deepEqual((await snapshot()).caseState,initial.caseState)
 assert.equal((await sourceDiagnostics()).at(-1).failureCode,'image.apply-failed')
})

test('rating/legal discovery reports a safe source failure without leaking transport errors',async()=>{
 await page.evaluate(()=>window.importHarness.metadataStart(1))
 await page.evaluate(()=>window.importHarness.metadataSettle(0,true))
 const records=await page.evaluate(()=>window.importHarness.diagnostics('steam.metadata-discovery'))
 assert.equal(records.at(-1).status,'failure')
 assert.equal(records.at(-1).stage,'fetch-and-normalize')
 assert.equal(records.at(-1).failureCode,'steam.metadata-discovery-failed')
 assert.doesNotMatch(JSON.stringify(records),/private|token|secret/)
 assert.doesNotMatch(JSON.stringify((await snapshot()).metadata),/private|token|secret/)
})

const startLogoCandidate=(surface,logoKey,sourceKind)=>page.evaluate(
 ([surface,logoKey,sourceKind])=>window.importHarness.startLogoCandidate(surface,logoKey,sourceKind),
 [surface,logoKey,sourceKind],
)
const logoCandidateDiagnostics=()=>page.evaluate(()=>window.importHarness.diagnostics('image.case-logo-candidate-import'))
for(const [surface,logoKey,sourceKind,expectedCommand] of [
 ['cover','developer','steam-img','download_steam_artwork'],
 ['tray','publisher','official-site','download_official_logo_candidate_image'],
 ['left','developer','official-site','download_official_logo_candidate_image'],
 ['right','publisher','steam-img','download_steam_artwork'],
]) test(surface+' remote company logo: report committed adoption and safe failure stages',async()=>{
 const loadCandidate=()=>startLogoCandidate(surface,logoKey,sourceKind)
 assert.equal(await loadCandidate(),expectedCommand)
 const pending=(await logoCandidateDiagnostics()).at(-1)
 assert.equal(pending.status,'running')
 assert.equal(pending.stage,'download')
 await settleSource(0,'A.png')
 const good=await snapshot()
 const target=surface==='left'||surface==='right' ? good.caseState.spine[surface] : good.caseState.templates[surface]
 const accepted=target.logoSlots.find(slot=>slot.imageSource?.sourceId==='case-logo:'+logoKey)
 assert.equal(accepted?.imageSource?.sourceLabel,'Fixture Company')
 assert.equal(accepted?.imageSource?.source,sourceKind.startsWith('steam-')?'steam-logo-candidate':'official-logo-candidate')
 assert.match(accepted?.imageDataUrl??'',/^data:image[/]png;base64,/)
 assert.match(good.statuses.at(-1),/^Added Fixture Company as the /)
 assert.equal((await logoCandidateDiagnostics()).at(-1).requestId,pending.requestId)
 for(const [index,outcome] of ['reject','invalid','bad-decode'].entries()){
  await loadCandidate()
  await settleSource(index+1,outcome)
  assert.deepEqual((await snapshot()).caseState,good.caseState)
 }
 const records=await logoCandidateDiagnostics()
 assert.deepEqual(records.map(({status,stage,failureCode})=>[status,stage,failureCode]),[
  ['success','apply',undefined],
  ['failure','download','artwork.download-failed'],
  ['failure','validate','image.validation-failed'],
  ['failure','decode','image.decode-failed'],
 ])
 assert.doesNotMatch(JSON.stringify(records),/Fixture Company|synthetic-token|private|example[.]invalid|data:image/)
 assert.doesNotMatch(JSON.stringify((await snapshot()).statuses),/synthetic-token|private|example[.]invalid/)
})

test('Case remote logo cancellation shares the local upload lane and suppresses stale failure feedback',async()=>{
 await startLogoCandidate('cover','developer','steam-img')
 await start('cover-logo','B.png')
 await settle(0)
 const accepted=await snapshot()
 const admitted=accepted.caseState.templates.cover.logoSlots.find(slot=>slot.imageSource?.sourceLabel==='B.png')
 assert.match(admitted?.imageDataUrl??'',/^data:image[/]png;base64,/)
 await settleSource(0,'reject')
 assert.deepEqual(await snapshot(),accepted)
 const [stale]=await logoCandidateDiagnostics()
 assert.equal(stale.status,'cancelled')
 assert.equal(stale.stage,'download')
})
