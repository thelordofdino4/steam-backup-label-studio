import assert from 'node:assert/strict'
import test from 'node:test'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const route = '/__disc-import-diagnostics'
const html = `<!doctype html><div id="root"></div><script type="module">
import { act, createElement, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createApplicationLifecycleRuntime } from '/src/app/applicationLifecycleRuntime.ts'
import { ApplicationLifecycleRuntimeContext } from '/src/app/applicationLifecycleRuntimeContext.ts'
import { createApplicationLifecycleCompositionRoot } from '/src/lifecycle/applicationLifecycleCompositionRoot.ts'
import { createNewProjectSession } from '/src/lifecycle/projectSession.ts'
import { createBlankDiscSavedProject } from '/src/project/blankDiscProject.ts'
import { createDefaultProjectMetadata } from '/src/project/projectMetadata.ts'
import { discTemplates } from '/src/templates/discTemplates.ts'
import { useMediaMarkState } from '/src/hooks/useMediaMarkState.ts'
import { useRatingBadgeState } from '/src/hooks/useRatingBadgeState.ts'
import { usePlatformMarksState } from '/src/hooks/usePlatformMarksState.ts'
import { useTechnicalMarks } from '/src/hooks/useTechnicalMarks.ts'
import { useProjectLogoAssets } from '/src/hooks/useProjectLogoAssets.ts'
import { useTitleArtwork } from '/src/hooks/useTitleArtwork.ts'
import { useSteamBannerState } from '/src/hooks/useSteamBannerState.ts'
import { useAdditionalArtwork } from '/src/hooks/useAdditionalArtwork.ts'
globalThis.IS_REACT_ACT_ENVIRONMENT = true
const runtime = createApplicationLifecycleRuntime({
 createRoot: options => createApplicationLifecycleCompositionRoot({
  ...options, initialState: createNewProjectSession({sessionId:'disc',project:createBlankDiscSavedProject()}),
 }),
})
const statuses=[], readers=[], remote=[], adopted=[]
const OriginalReader=FileReader
window.FileReader = class extends OriginalReader {
 readAsDataURL(file) { readers.push({ resume:()=>super.readAsDataURL(file), fail:()=>this.dispatchEvent(new ProgressEvent('error')) }) }
}
window.__TAURI_INTERNALS__={invoke(command,args) {
 if (['download_steam_artwork','download_official_logo_candidate_image','read_local_image_file'].includes(command)) {
  return new Promise((resolve,reject)=>remote.push({resolve,reject,command}))
 }
 if (command !== 'validate_imported_image_asset' || !(args instanceof Uint8Array)) throw Error('Unexpected native boundary '+command)
 const value=new TextDecoder().decode(args)
 const bytes=Uint8Array.from(atob(value.split(',')[1]), c=>c.charCodeAt(0))
 if(bytes.length<24||bytes[0]!==137) return Promise.reject({code:'project.package.asset-type-invalid',detail:'private-codec-detail'})
 const view=new DataView(bytes.buffer)
 return Promise.resolve({status:'success',mimeType:'image/png',width:view.getUint32(16),height:view.getUint32(20)})
}}
const options={selectedDiscTemplate:discTemplates.standardPrintableDisc,announceStatus:message=>statuses.push(message)}
let api
function Owner() {
 api={
  media:useMediaMarkState({...options,finishOtherGesture:()=>true,afterGuidedChange:()=>{throw Error('Unexpected Guided state')}}),
  rating:useRatingBadgeState({...options,projectMetadata:createDefaultProjectMetadata()}),
  platform:usePlatformMarksState({...options,selectedSteamGame:null,finishOtherGesture:()=>true,afterGuidedChange:()=>{throw Error('Unexpected Guided state')}}),
  technical:useTechnicalMarks(options),
  logo:useProjectLogoAssets({...options,finishOtherGesture:()=>true,afterGuidedChange:()=>{throw Error("Unexpected Guided state")}}),
  title:useTitleArtwork({...options,steamLogoPlacement:'top'}),
  banner:useSteamBannerState(options),
  additional:useAdditionalArtwork(options),
 }
 return null
}
const root=createRoot(document.getElementById('root'))
await act(async()=>root.render(createElement(StrictMode,null,createElement(ApplicationLifecycleRuntimeContext.Provider,{value:runtime},createElement(Owner)))))
await act(async()=>api.additional.handleAddAdditionalArtworkElement())
function png(color) {
 const canvas=document.createElement('canvas');canvas.width=4;canvas.height=4
 const ctx=canvas.getContext('2d');ctx.fillStyle=color;ctx.fillRect(0,0,4,4)
 return Uint8Array.from(atob(canvas.toDataURL('image/png').split(',')[1]),c=>c.charCodeAt(0))
}
function upload(kind,event) {
 const onImported=()=>adopted.push(kind)
 return ({
  media:()=>api.media.handleMediaMarkUpload(event,onImported),
  rating:()=>api.rating.handleRatingBadgeUpload(event,onImported),
  platform:()=>api.platform.handlePlatformMarkUpload('windows',event,onImported),
  technical:()=>api.technical.handleTechnicalMarkUpload('audio',event,undefined,onImported),
  logo:()=>api.logo.handleLogoAssetUpload('developer',event),
  title:()=>api.title.handleTitleArtworkUpload(event),
  banner:()=>api.banner.handleSteamBannerLockupUpload(event),
  additional:()=>api.additional.handleAdditionalArtworkUpload(api.additional.projectAdditionalArtwork.elements[0].id,event),
 })[kind]()
}
function selected(kind) {
 return ({
  media:api.media.projectMediaMark.customImageDataUrl,
  rating:api.rating.projectRatingBadge.customImageDataUrl,
  platform:api.platform.projectPlatformMarks.assets.windows?.customImageDataUrl,
  technical:api.technical.projectTechnicalMarks.assets.audio?.customImageDataUrl,
  logo:api.logo.projectLogoAssets.developerLogoDataUrl,
  title:api.title.projectTitleArtwork.imageDataUrl,
  banner:api.banner.steamBannerLockupImageUrl,
  additional:api.additional.projectAdditionalArtwork.elements[0].imageDataUrl,
 })[kind] ?? null
}
window.discImports={
 async start(kind,color) {
  const target={value:'picked',files:color==='none'?[]:[new File(color==='invalid'?[new Uint8Array([1,2,3])]:[png(color)],'private-image.'+(color==='preflight'?'txt':'png'),{type:color==='preflight'?'text/plain':'image/png'})]}
  await act(async()=>{const index=readers.length;const completion=upload(kind,{target});if(readers.length>index)readers[index].completion=completion;else await completion})
  return target.value
 },
 async settle(index,fail=false) { await act(async()=>{const r=readers[index];if(fail)r.fail();else r.resume();await r.completion}) },
 async startRemote(kind,missing=false) {
  const id=missing?'missing-id':api.additional.projectAdditionalArtwork.elements[0].id
  const asset={id:'private-asset',label:'public fixture',url:'https://example.invalid/private.svg?token=private-token',path:'C:/private/file.png',sourceKind:'official'}
  await act(async()=>{
   const completion=({
    steam:()=>api.additional.handleUseSteamArtworkAsAdditionalArtwork(id,asset),
    web:()=>api.additional.handleUseWebArtworkCandidateAsAdditionalArtwork(id,asset),
    local:()=>api.additional.handleUseLocalSteamScreenshotAsAdditionalArtwork(id,asset),
   })[kind]()
   remote.at(-1).completion=completion
  })
 },
 async settleRemote(index,fail=false) {
  await act(async()=>{
   const r=remote[index]
   if(fail)r.reject('C:/private/file.png token=private-token')
   else r.resolve(Uint8Array.from([...png('blue'), 0, ...new TextEncoder().encode('image/png')]).buffer)
   await r.completion
  })
 },
 snapshot(kind){ return {selected:selected(kind),statuses:[...statuses],adopted:[...adopted],records:runtime.diagnostics.snapshot().records.filter(r=>r.workflowId?.startsWith('image.disc-'))} },
}
</script>`

let server,browser,page,url
test.before(async()=>{
 server=await createServer({cacheDir:'node_modules/.vite-disc-import-diagnostics',logLevel:'silent',server:{host:'127.0.0.1',port:0},plugins:[{name:'disc-import-fixture',configureServer(vite){vite.middlewares.use(async(req,res,next)=>{if(req.url!==route)return next();try{res.setHeader('Content-Type','text/html');res.end(await vite.transformIndexHtml(route,html))}catch(e){next(e)}})}}]})
 await server.listen();url='http://127.0.0.1:'+server.httpServer.address().port+route
 browser=await chromium.launch({headless:true})
})
test.beforeEach(async()=>{page=await browser.newPage();const errors=[];page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{if(message.type()==='error')errors.push(message.text())});await page.goto(url);try{await page.waitForFunction(()=>Boolean(window.discImports),null,{timeout:5000})}catch(error){throw new Error(errors.join('\n')||error.message)}})
test.afterEach(async()=>{await page?.close()})
test.after(async()=>{await browser?.close();await server?.close()})
const start=(kind,color)=>page.evaluate(([kind,color])=>window.discImports.start(kind,color),[kind,color])
const settle=(index,fail=false)=>page.evaluate(([index,fail])=>window.discImports.settle(index,fail),[index,fail])
const snapshot=kind=>page.evaluate(kind=>window.discImports.snapshot(kind),kind)
const remoteStart=(kind,missing=false)=>page.evaluate(([kind,missing])=>window.discImports.startRemote(kind,missing),[kind,missing])
const remoteSettle=(index,fail=false)=>page.evaluate(([index,fail])=>window.discImports.settleRemote(index,fail),[index,fail])
const receipt=(state,workflowId,stage,status,failureCode=null)=>{
 const row=state.records.at(-1)
 assert.equal(row.workflowId,'image.disc-'+workflowId+'-import')
 assert.equal(row.stage,stage)
 assert.equal(row.status,status)
 assert.equal(row.failureCode??null,failureCode)
 assert.ok(row.requestId>0)
 assert.ok(row.elapsedMs>=0)
 assert.doesNotMatch(JSON.stringify(state.records),/private-|data:image|example[.]invalid|C:\//)
}

for(const [kind,workflowId] of [['media','media-mark'],['rating','rating-badge'],['platform','platform-mark'],['technical','technical-mark'],['logo','logo'],['title','title'],['banner','banner'],['additional','additional-artwork']]){
 test(kind+' reports committed success and retains it on validation failure',async()=>{
  const before=await snapshot(kind)
  assert.equal(await start(kind,'none'),'')
  assert.deepEqual(await snapshot(kind),before)
  assert.equal(await start(kind,'red'),'')
  receipt(await snapshot(kind),workflowId,'read','running')
  await settle(0)
  const good=await snapshot(kind)
  assert.match(good.selected,/^data:image\/png;base64,/)
  receipt(good,workflowId,'apply','success')
  await start(kind,'invalid')
  await settle(1)
  const rejected=await snapshot(kind)
  assert.equal(rejected.selected,good.selected)
  assert.deepEqual(rejected.adopted,good.adopted)
  assert.doesNotMatch(rejected.statuses.at(-1),/private-/)
  receipt(rejected,workflowId,'validate','failure','image.validation-failed')
 })
}
test('bad preflight does not retire a pending valid upload; stale read cannot replace it',async()=>{
 await start('rating','blue')
 await start('rating','red')
 await start('rating','preflight')
 receipt(await snapshot('rating'),'rating-badge','validate','failure','image.validation-failed')
 await settle(1)
 const good=await snapshot('rating')
 await settle(0,true)
 const after=await snapshot('rating')
 assert.equal(after.selected,good.selected)
 assert.deepEqual(after.statuses,good.statuses)
 assert.equal(after.records[0].status,'cancelled')
 assert.equal(after.records[1].status,'success')
 assert.deepEqual(after.adopted,['rating'])
})
for(const [kind,stage,code] of [['steam','download','artwork.download-failed'],['web','download','artwork.download-failed'],['local','read','image.read-failed']]){
 test('additional '+kind+' reports its transport stage and retained artwork',async()=>{
  await remoteStart(kind)
  receipt(await snapshot('additional'),'additional-artwork',stage,'running')
  await remoteSettle(0)
  const good=await snapshot('additional')
  receipt(good,'additional-artwork','apply','success')
  await remoteStart(kind)
  await remoteSettle(1,true)
  const after=await snapshot('additional')
  receipt(after,'additional-artwork',stage,'failure',code)
  assert.equal(after.selected,good.selected)
  assert.doesNotMatch(after.statuses.at(-1),/private-/)
 })
}
test('additional artwork missing target never reports an adopted image',async()=>{
 await remoteStart('web',true)
 await remoteSettle(0)
 const state=await snapshot('additional')
 assert.equal(state.selected,null)
 receipt(state,'additional-artwork','apply','failure','image.apply-failed')
})
