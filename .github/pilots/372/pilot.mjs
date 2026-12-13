import assert from 'node:assert/strict'
import { spawn, execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync, appendFileSync, existsSync, readdirSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { setTimeout as sleep } from 'node:timers/promises'

assert.equal(process.env.GITHUB_ACTIONS, 'true')
assert.equal(process.env.PILOT_HOST_TYPE, 'github-hosted')

const requestedSurface = process.env.MATRIX_SURFACE
const benchmark = /^(disc|case)-benchmark-(small|normal|large)$/.exec(requestedSurface)
const surface = benchmark ? (benchmark[1] === 'disc' ? 'guides' : 'case') : requestedSurface
const fixtureSize = benchmark?.[2] ?? 'small'
assert(['guides','badge','case','template-baseline','template-candidate','list-baseline','list-candidate','block-cover','block-tray','spine-content','screenshots','cover-artwork','primary-artwork','spine-artwork','spine-primary','cover-company','tray-company','spine-company','cover-banner','spine-banner','cover-marks','tray-marks','spine-marks','cover-rating','spine-placement','avoid-cover','avoid-tray','avoid-spine','avoid-list','style-cover','style-tray','style-spine','style-list','width-cover','width-tray','width-spine','width-list','game-fields','disc-palette','disc-lockup','disc-placement','disc-game','disc-rating','disc-rating-art','disc-repeat-artwork','disc-repeat-layout','disc-title-source','disc-text-visibility','disc-text-content','disc-text-appearance','disc-text-gestures','disc-suggestions','disc-technical-marks','disc-media-mark','disc-platform-marks','disc-developer-logos','disc-publisher-logos','disc-guided'].includes(surface))
const isTemplate=surface.startsWith('template-')
const isList=surface.startsWith('list-')
const isBlock=surface.startsWith('block-')
const blockPane=surface==='block-cover'?'cover':'tray'
const titleId=blockPane+'-title-text'
const blockPrefix=blockPane+'-'+titleId
const titleCheckbox='[data-smoke-id="case-sidebar-text-block-'+blockPrefix+'"] input[type="checkbox"]'
const titleEdit='[data-smoke-id="case-sidebar-edit-text-block-'+blockPrefix+'"]'
const blockMarker='Portable '+blockPane+' title'
const gameCase=surface==='game-fields'
const discGame=surface==='disc-game'
const discRating=surface==='disc-rating'
const discRatingArt=surface==='disc-rating-art'
let ratingPositions, ratingPreviewPositions
const discTechnical = surface === 'disc-technical-marks'
const discMedia = surface === 'disc-media-mark'
const discGuided = surface === 'disc-guided'
let guidedPositions, guidedPixels
const publisherSlot = 'disc:guided:publisher-logo:primary'
const discCompany = surface === 'disc-developer-logos' || surface === 'disc-publisher-logos'
const logoRole = surface === 'disc-publisher-logos' ? 'publisher' : 'developer'
const studioLabel = 'Portable second studio'
let studioScale
const discPlatform = surface === 'disc-platform-marks'
let platformScale, builtInPlatforms
let mediaScale, defaultMediaPixels
let technicalId, technicalScale, singleTechnicalPixels
const technicalLabel = 'Portable second Audio mark'
const discSuggestions = surface === 'disc-suggestions'
const legalNotice = 'Copyright 2026 Archive Fixture Studio. All rights reserved.'
const manualNotice = 'Manual archive notice'
const discGestures = surface === 'disc-text-gestures'
let gestureBaseline, gestureEdited
const discAppearance = surface === 'disc-text-appearance'
const discContent = surface === 'disc-text-content'
const contentFields = [
  ['title','Game Title','Archive Title','Manual Archive Title'],
  ['copyright','Legal Text','Archive Studio 2026','Manual curved legal text'],
  ['customNote','Additional Text','Original note','Archive note'],
]
const printedText = surface === 'disc-text-visibility'
const printedFields = [
  ['title','Game Title','title','Archive Title'],
  ['developer','Additional Text','developer','Archive Studio'],
  ['discNumber','Additional Text','discNumber','3'],
  ['copyright','Legal Text','copyrightText','Archive Studio 2026'],
]
const printedPixels = []
const discTitle = surface === 'disc-title-source'
const discRepeatLayout = surface === 'disc-repeat-layout'
const discRepeat = discRepeatLayout || surface === 'disc-repeat-artwork'
let titleScale, originalTitleScale
let repeatGeometry
let repeatId
let scaledRating, customRatingPixels, uskDefaultPixels
const discPalette=surface==='disc-palette'
const discLockup=surface==='disc-lockup'
const discPlacement=surface==='disc-placement'
const widthCase=surface.startsWith('width-')
const labelFor = id => 'Archive label ' + id
const textStyle=surface.startsWith('style-')
const avoidance=surface.startsWith('avoid-')||textStyle||widthCase,avoidSpine=surface==='avoid-spine'||surface==='style-spine'||surface==='width-spine',avoidList=surface==='avoid-list'||surface==='style-list'||surface==='width-list'
function prepareStyle(record){
  if(textStyle)Object.assign(record.style,{backgroundEnabled:false,backgroundOpacity:1,backgroundPadding:3,backgroundColor:'#d90076'})
}
const placement=surface==='spine-placement'
const isSpine=surface==='spine-content'
const rating=surface==='cover-rating'
const marks=['cover-marks','tray-marks','spine-marks'].includes(surface)
const spineMarks=surface==='spine-marks'
const spineBanner=surface==='spine-banner'
const banner=spineBanner||surface==='cover-banner'
const spineCompany=surface==='spine-company'
const company=surface==='cover-company'||surface==='tray-company'
const spinePrimary=surface==='spine-primary'
const spineArt=surface==='spine-artwork'
const primaryArt=surface==='primary-artwork'
const artPane=gameCase||surface==='width-cover'||surface==='style-cover'||surface==='avoid-cover'||surface==='cover-artwork'||surface==='cover-company'||surface==='cover-banner'||surface==='cover-marks'||rating||primaryArt?'cover':'tray'
const isScreens=surface==='screenshots'||surface==='cover-artwork'
const coverArt=surface==='cover-artwork'
const isCase=gameCase||surface==='case'||isList||isBlock||isSpine||placement||avoidance||isScreens||primaryArt||spineArt||spinePrimary||company||spineCompany||banner||marks||rating
const listSelector='[data-smoke-id="case-sidebar-text-list-tray-tray-feature-bullets"]'
const listMarker='Portable feature'
const expectedTyped=surface==='list-baseline'?'Portablefeature':listMarker
const logoSource = process.env.SBLS_469_SOURCE
assert(company || spineCompany)
assert(['bundled','custom'].includes(logoSource))
const evidence = resolve('../evidence',requestedSurface,logoSource)
mkdirSync(evidence,{recursive:true})
const exe = resolve('src-tauri/target/release/app.exe')
const folder = join(process.env.RUNNER_TEMP, 'logos469-'+requestedSurface+'-'+logoSource)
mkdirSync(folder)
const kind=isCase?'case':'disc'
if (surface.startsWith('disc-')) assert.equal(kind, 'disc', 'Disc scenarios require the Disc fixture')
const fixture = join(folder, kind+'-large-legacy.json')
const sha = b=>createHash('sha256').update(b).digest('hex')
const {createPerformanceFixture}=await import(pathToFileURL(resolve('scripts/performance/fixtures.mjs')))
const project=createPerformanceFixture(kind+'-'+fixtureSize).project
// Empty, label-recognized legacy slots have neither a file nor provenance.
if (logoSource === 'bundled') {
  const { createDefaultCaseInsertImageSlot } = await import(pathToFileURL(resolve('src/caseInsert/defaults.ts')))
  const surfaces = { ...project.caseInsert.templates, left:project.caseInsert.spine.left, right:project.caseInsert.spine.right }
  for (const [side, owner] of Object.entries(surfaces)) {
    const x = side === 'cover' ? 28 : side === 'tray' ? 74 : 50
    const y = side === 'cover' ? 81 : side === 'tray' ? 77 : 66
    owner.logoSlots = ['Developer', 'Publisher'].map((key,i) => createDefaultCaseInsertImageSlot(
      side+'-legacy-'+key.toLowerCase(), key+' logo', {enabled:false, layout:{x,y:y+i*12,scale:0.85,rotation:side==='left'||side==='right'?90:0}}))
  }
}
const gameFields=[
  ['#game-title','title','Archive Original','Portable Archive'],
  ['#game-subtitle','subtitle','Original edition','First edition'],
  ['#game-metadata-developer','developer','Original Studio','Archive Studio'],
]
const selectedGame={appId:920010027,title:'Archive Fixture Selection',developer:['Fixture Developer'],
  publisher:['Fixture Publisher'],genres:[],categories:[],storeUrl:'https://example.invalid/fixture',artwork:[]}
if (discSuggestions) {
  project.game.selectedSteamGame = { ...selectedGame, ratings: { esrb: { rating: 'm' } }, legalNotice }
  Object.assign(project.metadata, { steamAppId: String(selectedGame.appId), ratingSystem: 'none', ratingValue: '', copyrightText: '' })
  project.discText.settings.copyright = false
  project.discText.values.copyright = manualNotice
  project.discText.valueSources.copyright = 'manual'
  project.ratingBadge.layout.enabled = false
}
if(gameCase||discGame){
  project.game.selectedSteamGame=selectedGame
  project.metadata.steamAppId=String(selectedGame.appId)
  for(const [,key,original] of gameFields)project.metadata[key]=original
  project.title=project.game.manualTitle=project.metadata.title
}
if(gameCase){
  const row=project.caseInsert.templates.cover
  row.background.enabled=false;row.titleArtwork.enabled=false
  for(const block of row.textBlocks)block.enabled=false
  const title=row.textBlocks.find(block=>block.id==='cover-title-text')
  assert(title)
  Object.assign(title,{enabled:true,source:'metadata',value:project.metadata.title,avoidVisualElements:false})
  Object.assign(title.layout,{x:50,y:50,width:84,fontSizePt:21})
}
const paletteFields=[
  ['gradientStart','gradient-start','#2b475e','#cf360c'],
  ['gradientEnd','gradient-end','#1b2838','#4365ad'],
  ['accent','accent','#2aabe1','#aed082'],
]
if(discPalette){
  project.steamBackupLogo.placement='top'
  project.steamBackupLogo.bannerColors=Object.fromEntries(paletteFields.map(([field,,,authored])=>[field,authored]))
}
if(!isCase)project.export={guideMode:'safeZone'}
if (discAppearance || discGestures) {
  project.metadata.title = project.game.manualTitle = project.title = 'Archive fixture'
  project.metadata.copyrightText = 'Copyright 2026 Archive Studio'
  project.titleArtwork.layout.enabled = false
  project.discText.settings.title = project.discText.settings.copyright = true
  project.discText.titleValue = 'Archive label\nB'
  project.discText.valueSources.title = 'manual'
  project.discText.valueSources.copyright = 'metadata'
  if (discGestures) {
    project.metadata.copyrightText = 'Archive Studio. All rights reserved. '.repeat(6).trim()
    project.discText.styles.title.backgroundEnabled = true
  }
}
if (discContent) {
  project.metadata.title = project.game.manualTitle = project.title = contentFields[0][2]
  project.metadata.copyrightText = contentFields[1][2]
  project.titleArtwork.layout.enabled = false
  for (const [key] of contentFields) project.discText.settings[key] = true
  project.discText.values.customNote = 'Original note'
  project.discText.htmlSources = { customNote: '<b>Original</b> note' }
}
if (printedText) {
  for (const [key,, field, value] of printedFields) {
    project.metadata[field] = value
    project.discText.settings[key] = false
    project.discText.valueSources[key] = 'metadata'
  }
  project.title = project.game.manualTitle = project.metadata.title
  project.titleArtwork.layout.enabled = false
}
if(discCompany || discGuided)delete project.logoAssets
if(discGuided)delete project.editor
if(discPlatform)project.platformMarks={values:[],assets:{}}
if(discTechnical)project.technicalMarks={values:[],assets:{},additionalAssets:{}}
if(discRepeat)project.additionalArtwork = { enabled: false, elements: [] }
if(discGuided||discCompany||discPlatform||discMedia||discTechnical||discSuggestions||discGestures||discAppearance||discContent||printedText||discTitle||discRepeat||discRating||discRatingArt)project.export={guides:{centerHole:false,outerEdge:false,printableArea:false,safeZone:false}}
if(discGame){
  project.export={guides:{centerHole:false,outerEdge:false,printableArea:false,safeZone:false}}
  project.titleArtwork.layout.enabled=false
  for(const [,key] of gameFields){
    project.discText.settings[key]=true
    project.discText.valueSources[key]='metadata'
  }
}
if(surface==='badge'){
  project.discText.settings.discNumber=true
  project.metadata.discNumber='3'
  project.discText.values.discNumber='Disc 3'
  project.discText.valueSources.discNumber='manual'
  project.discNumberArtwork={mode:'text',badgeSet:'starterRing'}
}
let screenshotBytes, screenshotPath
if(discCompany||discPlatform||discMedia||discTechnical||discTitle||discRepeat||discRatingArt||discLockup||isScreens||primaryArt||spineArt||spinePrimary||company||spineCompany||banner||marks||rating) {
  const {makeDiscSteamPngFixtures}=await import(pathToFileURL(resolve('src/app/testing/discSteamPngFixtures.mjs')))
  const { older, newer } = makeDiscSteamPngFixtures(1,2)
  screenshotBytes=Buffer.from(newer.bytes)
  if (discTitle) {
    const originalLogo = { steamArtworkAssetId: 'synthetic-steam-title', sourceLabel: 'Synthetic Steam logo',
      imageDataUrl: older.dataUrl, imageSize: { width: older.width, height: older.height, contentBounds: older.bounds } }
    project.titleArtwork = { ...originalLogo, source: 'steam', defaultSteamLogo: originalLogo,
      layout: { enabled: true, x: 50, y: 25, scale: 1 } }
  }
  screenshotPath=join(folder,'disposable-screenshot.png')
  writeFileSync(screenshotPath,screenshotBytes,{flag:'wx'})
  if(isCase)assert.equal(project.caseInsert.templates[artPane].artworkSlots.length,0)
}
if(discLockup)Object.assign(project.steamBackupLogo,{placement:'top',lockupImageDataUrl:null,lockupImageSize:null,
  lockupImageSource:{source:'built-in',sourceLabel:'Default Steam banner lockup',sourceId:null,sourceUrl:null},
  useTextFallback:false,fallbackText:'STEAM',lockupLayout:{scale:1,offsetX:0,offsetY:0}})
if(primaryArt){
  const {background,titleArtwork}=project.caseInsert.templates.cover
  background.enabled=true
  titleArtwork.enabled=true
  titleArtwork.imageSource={source:'steam-artwork',sourceId:'fixture-logo',sourceLabel:'Fixture logo',sourceUrl:null}
  titleArtwork.defaultSteamLogo={steamArtworkAssetId:'fixture-logo',sourceLabel:'Fixture logo',sourceUrl:null,
    imageDataUrl:titleArtwork.imageDataUrl,imageSize:{...titleArtwork.imageSize}}
}
if(spinePrimary){
  const seed=project.caseInsert.templates.cover
  for(const side of ['left','right']){
    const {background,titleArtwork}=project.caseInsert.spine[side]
    for(const [slot,source] of [[background,seed.background],[titleArtwork,seed.titleArtwork]]){
      assert(source.imageDataUrl)
      Object.assign(slot,{enabled:true,imageDataUrl:source.imageDataUrl,imageSize:structuredClone(source.imageSize),imageSource:structuredClone(source.imageSource)})
    }
    titleArtwork.imageSource={source:'steam-artwork',sourceId:'fixture-logo',sourceLabel:'Fixture logo',sourceUrl:null}
    titleArtwork.defaultSteamLogo={steamArtworkAssetId:'fixture-logo',sourceLabel:'Fixture logo',sourceUrl:null,
      imageDataUrl:titleArtwork.imageDataUrl,imageSize:structuredClone(titleArtwork.imageSize)}
  }
}
if(placement){
  project.caseInsert.spine.mirrored=true
  for(const side of ['left','right']){
    const title=project.caseInsert.spine[side].title
    Object.assign(title,{enabled:true,value:'Portable spine title',source:'manual'})
    title.layout.rotation=90
  }
}
if(avoidance&&!avoidSpine){
  const template=project.caseInsert.templates[artPane]
  const cover=artPane==='cover'
  const target=avoidList?template.textLists.find(list=>list.id==='tray-feature-bullets'):template.textBlocks.find(block=>block.id===(cover?'cover-title-text':'tray-description'))
  const obstacle=template.textBlocks.find(block=>block.id===(cover?'cover-custom-note':'tray-title-text'))
  assert(target&&obstacle)
  for(const block of template.textBlocks)block.enabled=false
  for(const list of template.textLists)list.enabled=false
  template.titleArtwork.enabled=false
  template.background.enabled=false
  Object.assign(target,{enabled:true,source:'manual',avoidVisualElements:false})
  if(widthCase)target.label=labelFor(target.id)
  prepareStyle(target)
  if(avoidList)target.items=['Portable printed archives','Searchable reference collection','Retained originals']
  else Object.assign(target,{value:'Portable text for the archive and printed collection',align:'left'})
  Object.assign(target.layout,{x:50,y:50,width:widthCase?20:82,fontSizePt:15})
  Object.assign(obstacle,{enabled:true,source:'manual',value:'REFERENCE',avoidVisualElements:false,align:'center'})
  Object.assign(obstacle.layout,{x:48,y:50,width:36,fontSizePt:20})
}
if(avoidSpine){
  const art=project.caseInsert.templates.cover.titleArtwork
  for(const side of ['left','right']){
    const row=project.caseInsert.spine[side]
    if(widthCase){
      row.title.enabled=false;row.titleArtwork.enabled=false;row.background.enabled=false
      const block=row.textBlocks.find(block=>block.id===side+'-spine-subtitle-text')
      assert(block)
      block.label=labelFor(block.id)
      Object.assign(block,{enabled:true,source:'manual',value:'Portable reference collection and printed archive',avoidVisualElements:false})
      Object.assign(block.layout,{x:50,y:50,width:20,fontSizePt:10})
      Object.assign(block.style,{color:'#191919',backgroundEnabled:false,contrast:'none'})
      continue
    }
    Object.assign(row.title,{enabled:true,source:'manual',value:'Portable printed reference collection',avoidVisualElements:false})
    prepareStyle(row.title)
    Object.assign(row.title.layout,{x:50,y:50,width:80,fontSizePt:11})
    Object.assign(row.titleArtwork,{enabled:true,imageDataUrl:art.imageDataUrl,imageSize:structuredClone(art.imageSize),imageSource:structuredClone(art.imageSource)})
    Object.assign(row.titleArtwork.layout,{x:50,y:50,scale:1})
  }
}
const bytes=JSON.stringify(project), hash=sha(bytes)
writeFileSync(fixture,bytes,{flag:'wx'})
const receipt = {
  source: process.env.TESTED_COMMIT,
  executableSha256: sha(readFileSync(exe)),
  fixtureSha256: hash,
  fixtureKind: kind, fixtureSize, scenario: requestedSurface,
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
  if (benchmark) {
    sampler = spawn('powershell.exe', ['-NoProfile', '-File', resolve('../harness/.github/pilots/372/sample-process-group.ps1'),
      '-AppProcessId', String(appPid), '-Executable', exe, '-Evidence', evidence], { windowsHide:true, stdio:'inherit' })
    await waitFor('attributed app and WebView sample', () => {
      if (sampler.exitCode !== null) throw new Error('Standalone sampler exited before its first sample')
      return existsSync(join(evidence, 'sampling-ready'))
    })
  }
  await click(await one('[data-smoke-id="home-load-project"]'))
  await dialogIs(['Open']);policy();nativeHelper()
  await one(isCase?'[data-smoke-id="case-preview-cover"], [data-smoke-id="case-preview-tray"]':'[data-smoke-id="disc-preview"]')
  const checkbox=()=>named('//label[normalize-space(.)="'+(isCase?'Show trim bounds':'Safe zone guide')+'"]/input[@type="checkbox"]')
  const readGuide=async()=>prop(await checkbox(),'checked')
  const output=async(name)=>{
    await panel('Project File');await click(await button('Export PNG'));await acceptExport(name)
    const measured=JSON.parse(execFileSync('python',['-c',
      'from PIL import Image; import hashlib,json,sys; im=Image.open(sys.argv[1]).convert("RGBA"); print(json.dumps([im.width,im.height,hashlib.sha256(im.tobytes()).hexdigest()]))',
      join(folder,name+'.png')],{encoding:'utf8'}))
    if(isTemplate){
      const expected=['edited','reopened'].includes(name)?1488:1423
      assert.deepEqual(measured.slice(0,2),[expected,expected])
    }
    record('Decoded exported RGBA',{name,width:measured[0],height:measured[1],digest:measured[2]})
    return measured[2]
  }
  const repeatLabel = 'Portable Disc artwork'
  const repeatGroup = () => primaryToggle('Show additional artwork')
  async function readRepeatGeometry() {
    const prefix = '#additional-artwork-' + repeatId
    const layer = await one('.disc-additional-artwork-layer .disc-additional-artwork')
    const position = await cmd('POST','/execute/sync',{script:'return [parseFloat(arguments[0].style.left),parseFloat(arguments[0].style.top)]',args:[{[elementId]:layer}]})
    const frame = await named('//input[starts-with(@id,"additional-artwork-label-")]/ancestor::details[1]//label[normalize-space(.)="Show border/frame"]/input')
    return { position, scale:Number(await prop(await one(prefix+'-scale'),'value')), frame:await prop(frame,'checked'),
      width:Number(await prop(await one(prefix+'-frame-width'),'value')) }
  }
  async function changeRepeatGeometry() {
    const prefix = '#additional-artwork-' + repeatId
    const scale = await one(prefix+'-scale')
    const initialScale = Number(await prop(scale,'value'))
    const baseline = await output('before-geometry')
    policy(); await cmd('POST',element(scale,'value'),{text:'\uE011',value:['\uE011']})
    assert(Number(await prop(scale,'value')) < initialScale)
    const frame = await named('//input[starts-with(@id,"additional-artwork-label-")]/ancestor::details[1]//label[normalize-space(.)="Show border/frame"]/input')
    await click(frame)
    const width = await one(prefix+'-frame-width')
    const initialWidth = Number(await prop(width,'value'))
    policy(); await cmd('POST',element(width,'value'),{text:'\uE010',value:['\uE010']})
    assert(Number(await prop(width,'value')) > initialWidth)
    const styled = await output('scaled-framed')
    assert.notEqual(styled,baseline)
    const layer = await one('.disc-additional-artwork-layer .disc-additional-artwork')
    const box = await rect(layer), x = Math.round(box.x+box.width/2), y = Math.round(box.y+box.height/2)
    const actualHit = await cmd('POST','/execute/sync',{script:'return document.elementFromPoint(arguments[1],arguments[2])?.closest(".disc-additional-artwork")===arguments[0]',args:[{[elementId]:layer},x,y]})
    assert(actualHit, 'The displayed additional artwork must own the pointer target')
    const initial = await readRepeatGeometry()
    const disc = await rect(await one('[data-smoke-id="disc-preview"]'))
    const room = []
    for(const [i,axis] of ['x','y'].entries()) {
      const control=await one(prefix+'-'+axis)
      for(const limit of ['min','max'])room.push({axis, pixels:(Number(await prop(control,limit))-initial.position[i])*(axis==='x'?disc.width:disc.height)/100})
    }
    const best = room.sort((a,b)=>Math.abs(b.pixels)-Math.abs(a.pixels))[0]
    assert(Math.abs(best.pixels)>=6)
    const delta = Math.sign(best.pixels)*Math.min(15,Math.floor(Math.abs(best.pixels)/3))
    await movePointer('repeat-pointer', [{type:'pointerMove',origin:'viewport',x,y},{type:'pointerDown',button:0},
      {type:'pointerMove',origin:'viewport',x:x+(best.axis==='x'?delta:0),y:y+(best.axis==='y'?delta:0),duration:240},{type:'pointerUp',button:0}])
    repeatGeometry = await readRepeatGeometry()
    assert(Math.abs(repeatGeometry.position[best.axis==='x'?0:1]-initial.position[best.axis==='x'?0:1])>0.1)
    assert.notEqual(await output('dragged-framed'), styled)
    record('Disc scale, frame and preview movement verified',{initial,repeatGeometry})
  }
  async function repeatCard() {
    const card = '//input[starts-with(@id,"additional-artwork-label-")]/ancestor::details[1]'
    if (!await prop(await named(card), 'open')) await click(await named(card + '/summary'))
    return one('input[id^="additional-artwork-label-"]')
  }
  async function printedToggle(key, role) {
    const group = '//details[summary[.//*[@role="heading" and @aria-level="2" and normalize-space(.)="' + role + '"]]]'
    if (!await prop(await named(group), 'open')) await click(await named(group + '/summary'))
    return one('[data-smoke-id="disc-sidebar-text-' + key + '"] input[type="checkbox"]')
  }
  async function openContent(key,role) {
    await printedToggle(key,role)
    await click(await named('//*[@data-smoke-id="disc-sidebar-text-'+key+'"]//button[normalize-space(.)="Edit in preview"]'))
    return one('[data-smoke-id="inline-text-input"]')
  }
  async function technicalCard(id) {
    const card = '//input[@id="technical-mark-label-' + id + '"]/ancestor::details[1]'
    if (!await prop(await named(card), 'open')) await click(await named(card+'/summary'))
    return one('#technical-mark-label-'+id)
  }
  async function openControl(){
    if (discGuided) { await panel('Layout Presets'); return }
    if (discContent || discAppearance || discGestures) { await printedToggle('title','Game Title'); return }
    if (printedText) { await printedToggle(...printedFields[0].slice(0,2)); return }
    if (discTitle) {
      const role = '//details[summary[.//*[@role="heading" and @aria-level="2" and normalize-space(.)="Game Title"]]]'
      if (!await prop(await named(role), 'open')) await click(await named(role + '/summary'))
      await primaryToggle('Show game logo')
      return
    }
    if (discRepeat) {
      const group = '//details[summary[.//*[@role="heading" and @aria-level="2" and normalize-space(.)="Additional Artwork"]]]'
      if (!await prop(await named(group), 'open')) await click(await named(group + '/summary'))
      await repeatGroup()
      return
    }
    if (discCompany) {
      const role = '//details[summary[.//*[@role="heading" and @aria-level="2" and normalize-space(.)="Company Logos"]]]'
      if (!await prop(await named(role), 'open')) await click(await named(role + '/summary'))
      await primaryToggle('Show '+logoRole+' logo')
      return
    }
    if(discPlatform||discMedia||discTechnical||discRating||discRatingArt){
      const role='//details[summary[.//*[@role="heading" and @aria-level="2" and normalize-space(.)="Game Info Logos"]]]'
      const id=await named(role)
      if(!await prop(id,'open'))await click(await named(role+'/summary'))
      await primaryToggle(discTechnical ? 'Show technical marks' : discMedia ? 'Show media format mark' : discPlatform ? 'Show operating system marks' : 'Show rating badge');return
    }
    if(discGame||discSuggestions){await panel('Game');await panel('Additional metadata');return}
    if(discPlacement||discLockup||discPalette){await panel('Steam Branding');await one('#steam-banner-gradient-start');return}
    if(isTemplate){await panel('Template');await one('#disc-template');return}
    if(surface==='guides'){await panel('Export Options');return}
    if(isCase){
      await panel('Template')
      const pane=await one('[data-smoke-id="case-template-pane-select"]')
      const paneName=isBlock?blockPane:artPane
      if(await prop(pane,'value')!==paneName)await click(await one('[data-smoke-id="case-template-pane-select"] option[value="'+paneName+'"]'))
      await one('[data-smoke-id="case-preview-'+paneName+'"]')
      if(isSpine||placement||avoidSpine){
        await click(await named('//*[@role="tab" and normalize-space(.)="Spine"]'))
        const group='//details[summary[.//*[@role="heading" and @aria-level="2" and normalize-space(.)="Vertical Game Logo or Game Title"]]]'
        if(!await prop(await named(group),'open'))await click(await named(group+'/summary'))
        await one('[data-smoke-id="case-spine-mirror-toggle"]');return
      }
      if(gameCase){await panel('Game');await panel('Additional metadata');return}
      if(avoidance){await panel('Export Options');return}
      if(isBlock){
        const role='//details[summary[.//*[@role="heading" and @aria-level="2" and normalize-space(.)="Game Title"]]]'
        const section=await named(role)
        if(!await prop(section,'open'))await click(await named(role+'/summary'))
        await one(titleCheckbox);return
      }
      await panel('Export Options')
      if(marks||rating){
        if(spineMarks)await click(await named('//*[@role="tab" and normalize-space(.)="Spine"]'))
        for(const name of spineMarks?['Vertical Game Logo or Game Title','Optional Media Format Type']:['Game Info Logos']){
          const role='//details[summary[.//*[@role="heading" and @aria-level="2" and normalize-space(.)="'+name+'"]]]'
          if(!await prop(await named(role),'open'))await click(await named(role+'/summary'))
        }
        return
      }
      if(banner){
        if(spineBanner){
          await click(await named('//*[@role="tab" and normalize-space(.)="Spine"]'))
          const role='//details[summary[.//*[@role="heading" and @aria-level="2" and normalize-space(.)="Vertical Game Logo or Game Title"]]]'
          if(!await prop(await named(role),'open'))await click(await named(role+'/summary'))
        }
        await panel('Steam Branding')
        return
      }
      if(company){
        const role='//details[summary[.//*[@role="heading" and @aria-level="2" and normalize-space(.)="Company Logos"]]]'
        if(!await prop(await named(role),'open'))await click(await named(role+'/summary'))
        return
      }
      if(spineArt||spinePrimary||spineCompany){
        await click(await named('//*[@role="tab" and normalize-space(.)="Spine"]'))
        for(const name of ['Vertical Game Logo or Game Title',spineCompany?'Company Logo':spinePrimary?'Background Image':'Additional Artwork']){
          const role='//details[summary[.//*[@role="heading" and @aria-level="2" and normalize-space(.)="'+name+'"]]]'
          if(!await prop(await named(role),'open'))await click(await named(role+'/summary'))
        }
        return
      }
      if(primaryArt){
        for(const name of ['Background Image','Game Title']){
          const role='//details[summary[.//*[@role="heading" and @aria-level="2" and normalize-space(.)="'+name+'"]]]'
          if(!await prop(await named(role),'open'))await click(await named(role+'/summary'))
        }
        return
      }
      if(isScreens){
        const role='//details[summary[.//*[@role="heading" and @aria-level="2" and normalize-space(.)="'+(coverArt?'Additional Artwork':'Screenshots')+'"]]]'
        if(!await prop(await named(role),'open'))await click(await named(role+'/summary'))
        return
      }
      if(isList){
        const role='//details[summary[.//*[@role="heading" and @aria-level="2" and normalize-space(.)="Feature Bullets / Callouts"]]]'
        const section=await named(role)
        if(!await prop(section,'open'))await click(await named(role+'/summary'))
        await one(listSelector)
      }
      return
    }
    const role='//details[summary[.//*[@role="heading" and @aria-level="2" and normalize-space(.)="Additional Text"]]]'
    const section=await named(role)
    if(!await prop(section,'open'))await click(await named(role+'/summary'))
    await one('#disc-number-artwork-mode')
  }
  const mirror=()=>one('[data-smoke-id="case-spine-mirror-toggle"]')
  const spineButton=side=>one('[data-smoke-id="case-sidebar-edit-spine-title-'+side+'"]')
  async function visibleSpines(left,right){
    for(const [side,expected] of [['left',left],['right',right]]){
      const layer=await one('[data-smoke-id="case-spine-title-'+side+'"]')
      assert.equal((await txt(layer)).replace(/\s/g,'').toLowerCase(),expected.replace(/\s/g,'').toLowerCase())
    }
  }
  async function typeSpine(side,value){
    await click(await spineButton(side))
    const field=await one('[data-smoke-id="inline-text-input"]')
    policy();await cmd('POST',element(field,'value'),{text:'\uE009a\uE000'+value})
    assert.equal(await prop(field,'value'),value)
    await click(await one('[data-smoke-id="inline-text-done"]'))
  }
  const groupVisible=()=>named('//label[normalize-space(.)="'+(coverArt?'Show additional artwork':'Show screenshots')+'"]/input[@type="checkbox"]')
  const shotCard='input[type="file"][id^="'+artPane+'-artworkSlots-"]'
  const slotLabel='input.repeated-visual-card-label-input[id^="'+artPane+'-artworkSlots-"]'
  const shotImages='.case-insert-template-framed-artwork img'
  async function screenPixelsVisible(shown){
    await waitFor('uploaded image visibility '+shown,async()=>{
      const ids=await all(shotImages)
      for(const id of ids) {
        if(await prop(id,'naturalWidth')===30 && await prop(id,'naturalHeight')===19)return shown
      }
      return !shown
    })
  }
  const primaryToggle=label=>named('//label[normalize-space(.)="'+label+'"]/input[@type="checkbox"]')
  let leftDefaultPixels
  const leftScalePath='//input[@type="number" and starts-with(@id,"left-spine-artwork-") and contains(@id,"-local-file-scale-number")]'
  async function openLeftScale(){
    // Open the actual disclosures containing this concrete field, outermost first.
    for(let depth=0;depth<10;depth++){
      const summaries=await cmd('POST','/elements',{using:'xpath',value:'('+leftScalePath+'/ancestor::details[not(@open)])[1]/summary'})
      if(!summaries.length)return named(leftScalePath)
      assert.equal(summaries.length,1);await click(summaries[0][elementId])
    }
    throw new Error('Too many closed disclosures above the left scale')
  }
  const spineGroup=index=>named('(//label[normalize-space(.)="Show additional artwork"]/input[@type="checkbox"])['+index+']')
  async function spineImages(count){
    await waitFor('visible uploaded spine images '+count,async()=>{
      let seen=0
      for(const id of await all(spinePrimary ? '.case-insert-spine-overlay-titleArtwork img' : '.case-insert-spine-overlay-artwork img')){
        if(await prop(id,'naturalWidth')===30 && await prop(id,'naturalHeight')===19)seen++
      }
      return seen===count
    })
  }
  const sideToggle=(label,index)=>named('(//label[normalize-space(.)="'+label+'"]/input[@type="checkbox"])['+index+']')
  async function measuredLogoBoxes(n) {
    const selector = spineCompany ? '.case-insert-spine-overlay-logo' : '.case-insert-template-logo'
    const nodes = await all(selector)
    assert.equal(nodes.length,n)
    const area = await rect(await one('[data-smoke-id="case-preview-'+artPane+'"]'))
    const boxes = []
    for (const id of nodes) {
      const b=await rect(id)
      assert(b.width>0 && b.height>0)
      boxes.push([(b.x-area.x)/area.width,(b.y-area.y)/area.height,
        (b.x+b.width-area.x)/area.width,(b.y+b.height-area.y)/area.height])
    }
    return boxes
  }
  async function verifyBundled(n) {
    const boxes = await measuredLogoBoxes(n)
    const selector = spineCompany ? '.case-insert-spine-overlay-logo img' : 'img.case-insert-template-logo'
    const images = await all(selector)
    assert.equal(images.length,n)
    for(const img of images) {
      assert.equal(await prop(img,'naturalWidth'),480)
      assert.equal(await prop(img,'naturalHeight'),180)
      assert.ok(await cmd('POST','/execute/sync',{script:'return arguments[0].checkVisibility({visibilityProperty:true,opacityProperty:true})',args:[{[elementId]:img}]}))
    }
    return boxes
  }
  async function compareInk(first, second, boxes) {
    const result = JSON.parse(execFileSync('python',[resolve('../harness/.github/pilots/372/logo-diff.py'),
      join(folder,first+'.png'),join(folder,second+'.png'),JSON.stringify(boxes)],{encoding:'utf8'}))
    record('Decoded changed-pixel extents',{first,second,boxes,result})
  }
  async function visibleCompanyLogo(count){
    await waitFor('custom developer logo count '+count,async()=>{
      let seen=0
      for(const id of await all('[data-smoke-id="case-preview-'+artPane+'"] img')){
        if(await prop(id,'naturalWidth')===30 && await prop(id,'naturalHeight')===19)seen++
      }
      return seen===count
    })
  }
  async function rightBannerFallback(){
    const side='//details[summary/span[normalize-space(.)="Steam Branding"]]//details[summary/span[normalize-space(.)="Right Spine"]]'
    if(!await prop(await named(side),'open'))await click(await named(side+'/summary'))
    return named(side+'//label[normalize-space(.)="Use text fallback for lockup"]/input[@type="checkbox"]')
  }
  const avoidanceBlock=artPane==='cover'?'cover-title-text':'tray-description'
  async function openAvoidance(){
    const smoke=surface==='width-spine'?'case-sidebar-edit-spine-text-block-left-left-spine-subtitle-text':avoidSpine?'case-sidebar-edit-spine-title-left':avoidList?'case-sidebar-edit-text-list-tray-tray-feature-bullets':'case-sidebar-edit-text-block-'+artPane+'-'+avoidanceBlock
    const target='//*[@data-smoke-id="'+smoke+'"]'
    for(let depth=0;depth<12;depth++){
      const closed=await cmd('POST','/elements',{using:'xpath',value:'('+target+'/ancestor::details[not(@open)])[1]/summary'})
      if(!closed.length)break
      assert.equal(closed.length,1);await click(closed[0][elementId])
    }
    if(widthCase){
      const id=avoidSpine?'left-spine-subtitle-text':avoidList?'tray-feature-bullets':avoidanceBlock
      const group=await named(target+'/parent::*')
      assert.equal(await cmd('GET',element(group,'attribute/aria-label')),labelFor(id)+' text controls')
      record('Selected authored control label',{id,label:labelFor(id)})
    }
    await click(await named(target))
    await click(await one(textStyle?'[data-smoke-id="inline-text-tab-art"]':'[data-smoke-id="inline-text-tab-utilities"]'))
    if(widthCase)return one('[data-smoke-id="inline-text-range-wrap-width"]')
    return one(textStyle?'[data-smoke-id="inline-text-checkbox-background"]':'[data-smoke-id="inline-text-checkbox-respect-visual-elements"]')
  }
  async function chooseOrientation(side,angle){
    const target='//select[@id="'+side+'-spine-title-orientation"]'
    for(let depth=0;depth<12;depth++){
      const closed=await cmd('POST','/elements',{using:'xpath',value:'('+target+'/ancestor::details[not(@open)])[1]/summary'})
      if(!closed.length)break
      assert.equal(closed.length,1);await click(closed[0][elementId])
    }
    await click(await one('#'+side+'-spine-title-orientation option[value="'+angle+'"]'))
  }
  async function withTextRibbon(key,tab,action) {
    await openContent(key,key === 'title' ? 'Game Title' : 'Legal Text')
    await click(await one('[data-smoke-id="inline-text-tab-'+tab+'"]'))
    const result = await action()
    await click(await one('[data-smoke-id="inline-text-done"]'))
    return result
  }
  const rangeId = label => one('[data-smoke-id="inline-text-range-'+label+'"]')
  async function gestureValues() {
    async function read(key,tab,labels) {
      return withTextRibbon(key,tab,async () => {
        const values = []
        for (const label of labels) values.push(Number(await prop(await rangeId(label),'value')))
        return values
      })
    }
    const [x,y] = await read('title','utilities',['x','y'])
    const [angle,inset,arc] = await read('copyright','utilities',['angle','inset','arc'])
    const [opacity] = await read('title','art',['opacity'])
    return {x,y,angle,inset,arc,opacity}
  }
  async function dragTextControl(key,tab,label,fraction) {
    await withTextRibbon(key,tab,async () => {
      const handle = label === 'move'
      const target = handle ? await one('[data-smoke-id="inline-text-move-handle"]') : await rangeId(label)
      if (!handle) {
        const clip = await cmd('POST','/execute/sync',{script:
          'const row=arguments[0].closest(".contextual-text-ribbon-control-row"); const r=row.getBoundingClientRect(); return {left:r.left,right:r.right,y:r.top+r.height/2}',args:[{[elementId]:target}]})
        const bounds = await rect(target)
        if (bounds.x < clip.left || bounds.x + bounds.width > clip.right) {
          const x = Math.round((clip.left+clip.right)/2), y = Math.round(clip.y)
          const deltaX = Math.round(bounds.x + bounds.width/2 - x)
          record('Revealing clipped ribbon range with horizontal wheel',{key,label,deltaX})
          policy()
          await cmd('POST','/actions',{actions:[{type:'wheel',id:'ribbon-wheel',actions:[
            {type:'scroll',origin:'viewport',x,y,deltaX,deltaY:0,duration:250},
          ]}]})
          await waitFor('fully visible '+label+' range',async () => {
            const current = await rect(target)
            return current.x >= clip.left && current.x+current.width <= clip.right
          })
        }
      }
      const box = await rect(target)
      const x = Math.round(box.x + box.width / 2), y = Math.round(box.y + box.height / 2)
      const hit = await cmd('POST','/execute/sync',{script:
        'return arguments[0].contains(document.elementFromPoint(arguments[1],arguments[2]))',args:[{[elementId]:target},x,y]})
      assert(hit,'The displayed '+key+' '+label+' must receive the pointer')
      const endX = handle ? x + (key === 'title' ? 16 : -12) : Math.round(box.x + box.width * fraction)
      await movePointer('printed-text', [
        {type:'pointerMove',origin:'viewport',x,y},{type:'pointerDown',button:0},
        {type:'pointerMove',origin:'viewport',x:endX,y:handle ? y+6 : y,duration:230},{type:'pointerUp',button:0},
      ])
    })
  }
  async function appearanceTitle(tab, operation) {
    const input = await openContent('title','Game Title')
    assert.equal(await prop(input,'value'),'Archive label\nB')
    await click(await one('[data-smoke-id="inline-text-tab-'+tab+'"]'))
    await operation()
    await click(await one('[data-smoke-id="inline-text-done"]'))
  }
  async function readAppearanceLayout(stage) {
    const records = {}
    for (const [key,role] of [['title','Game Title'], ['copyright','Legal Text']]) {
      await openContent(key,role)
      await click(await one('[data-smoke-id="inline-text-tab-utilities"]'))
      const fields = {}
      for (const label of ['x','y','wrap-width']) {
        const target = await one('[data-smoke-id="inline-text-value-'+label+'"]')
        fields[label] = await prop(target,'value')
      }
      records[key] = fields
      await click(await one('[data-smoke-id="inline-text-done"]'))
    }
    record('Displayed text layout '+stage,records)
  }
  async function choice(control,value) {
    const select = '[data-smoke-id="inline-text-select-'+control+'"]'
    await click(await one(select+' option[value="'+value+'"]'))
  }
  async function appearanceMode(value) {
    await printedToggle('copyright','Legal Text')
    const select = '[data-smoke-id="disc-sidebar-mode-copyright"]'
    await click(await one(select+' option[value="'+value+'"]'))
    assert.equal(await prop(await one(select),'value'),value)
  }
  async function checkSuggestionControls(ratingEnabled, legalEnabled) {
    assert.equal(await prop(await one('#game-metadata-rating-system'),'value'), ratingEnabled ? 'ESRB' : 'none')
    if (ratingEnabled) {
      assert.equal(await prop(await one('#game-metadata-rating-value'),'value'),'M')
      await one('.disc-rating-badge-layer')
    }
    assert.equal(await prop(await one('#game-metadata-copyright'),'value'),legalEnabled ? legalNotice : '')
    assert.equal(await prop(await printedToggle('copyright','Legal Text'),'checked'),legalEnabled)
    if (legalEnabled) assert.equal(await prop(await one('[data-smoke-id="disc-sidebar-mode-copyright"]'),'value'),'curved')
  }
  async function clearSuggestions() {
    await appearanceMode('straight')
    await click(await printedToggle('copyright','Legal Text'))
    const field = await one('#game-metadata-copyright')
    await click(field)
    policy()
    await cmd('POST',element(field,'value'),{text:'\uE009a\uE000\uE003'})
    const role = '//details[summary[.//*[@role="heading" and @aria-level="2" and normalize-space(.)="Game Info Logos"]]]'
    if (!await prop(await named(role),'open')) await click(await named(role+'/summary'))
    const badge = await primaryToggle('Show rating badge')
    if (await prop(badge,'checked')) await click(badge)
    await click(await one('#game-metadata-rating-system option[value="none"]'))
    await checkSuggestionControls(false,false)
  }
  async function readRatingPositions() {
    const values = []
    for (const prefix of ['rating-badge','usk-rating-badge']) {
      for (const axis of ['x','y']) values.push(Number(await prop(await one('#' + prefix + '-' + axis), 'value')))
    }
    return values
  }
  async function readRatingPreviewPositions() {
    const values = []
    for (const label of ['Rating badge layer','Additional USK rating badge layer']) {
      const layer = await one('.disc-rating-badge-layer[aria-label="' + label + '"]')
      const style = await cmd('GET',element(layer,'attribute/style'))
      for (const name of ['left','top']) {
        const match = style.match(new RegExp('(?:^|;)\\s*' + name + ':\\s*([0-9.]+)%'))
        assert(match, name + ' percent in ' + style)
        values.push(Number(match[1]))
      }
    }
    return values
  }
  async function studioCard() {
    const prefix=logoRole+'-additional-logo-1'
    const details='//input[@id="'+prefix+'-label"]/ancestor::details[1]'
    if (!await prop(await named(details),'open')) await click(await named(details+'/summary'))
    return prefix
  }
  async function studioImageCount() {
    let count=0
    for (const image of await all('.disc-logo-asset-layer img')) {
      if (await prop(image,'naturalWidth')===30 && await prop(image,'naturalHeight')===19) count++
    }
    return count
  }
  async function guidedGeometry() {
    const items=await cmd('POST','/execute/sync',{script:'return Array.from(document.querySelectorAll("g[data-guided-slot-id] > foreignObject"), node=>[node.parentElement.getAttribute("data-guided-slot-id"), ...["x","y","width","height","transform"].map(k=>node.getAttribute(k))]).sort((a,b)=>a[0].localeCompare(b[0]))',args:[]})
    for (const [,x,y,w,h] of items) assert([x,y,w,h].every(v=>v!==null&&Number.isFinite(Number(v)))&&Number(w)>0&&Number(h)>0)
    return items
  }
  async function verifySetting(edited){
    if (logoSource === 'bundled') {
      const show=spineCompany ? await sideToggle('Show developer logo',1) : await primaryToggle('Show developer logo')
      assert.equal(await prop(show,'checked'),edited)
      if (spineCompany) assert.equal(await cmd('GET',element(await mirror(),'attribute/aria-pressed')),'true')
      await verifyBundled(edited ? (spineCompany ? 2 : 1) : 0)
      return
    }
    if (discGuided) {
      if (!edited) { assert.deepEqual(await guidedGeometry(),[]); return }
      assert.deepEqual(await guidedGeometry(),guidedPositions.filter(item=>item[0]!==publisherSlot))
      const buttons=await all('button[data-guided-progress-kind="removed"][data-guided-progress-slot-id="'+publisherSlot+'"]')
      assert.equal(buttons.length,1)
      return
    }
    if (discCompany) {
      assert.equal(await prop(await primaryToggle('Show '+logoRole+' logo'),'checked'),edited)
      if (edited) {
        const prefix=await studioCard()
        assert.equal(await prop(await one('#'+prefix+'-label'),'value'),studioLabel)
        assert.equal(Number(await prop(await one('#'+prefix+'-scale'),'value')),studioScale)
        await waitFor('both decoded studio logos',async()=>await studioImageCount()===2)
      }
      return
    }
    if (discPlatform) {
      assert.equal(await prop(await primaryToggle('Show operating system marks'),'checked'), edited)
      if (edited) {
        assert.equal(await prop(await primaryToggle('Windows'),'checked'),true)
        assert.equal(await prop(await one('#platform-mark-source-pc'),'value'),'custom')
        assert.equal(Number(await prop(await one('#platform-mark-scale-pc'),'value')),platformScale)
        await waitFor('two platform layers including decoded custom PC',async()=>{
          const layers=await all('.disc-platform-mark-layer'), images=await all('.disc-platform-mark-layer img')
          if(layers.length !== 2) return false
          for(const img of images) if(await prop(img,'naturalWidth')===30 && await prop(img,'naturalHeight')===19)return true
        })
      }
      return
    }
    if (discMedia) {
      assert.equal(await prop(await primaryToggle('Show media format mark'),'checked'), edited)
      if (edited) {
        assert.equal(await prop(await one('#media-mark-value'),'value'), 'dvdRom')
        assert.equal(await prop(await one('#media-mark-source'),'value'), 'custom')
        assert.equal(Number(await prop(await one('#media-mark-scale'),'value')), mediaScale)
        await waitFor('decoded imported media mark', async () => {
          const images = await all('.disc-media-mark-layer img')
          return images.length === 1 && await prop(images[0],'naturalWidth') === 30 && await prop(images[0],'naturalHeight') === 19
        })
      }
      return
    }
    if (discTechnical) {
      assert.equal(await prop(await primaryToggle('Show technical marks'),'checked'),edited)
      if (edited) {
        assert.equal(await prop(await technicalCard(technicalId),'value'),technicalLabel)
        assert.equal(Number(await prop(await one('#technical-mark-scale-'+technicalId),'value')),technicalScale)
        await waitFor('decoded imported technical mark',async()=>{
          for(const img of await all('.disc-technical-mark-layer img')) if(await prop(img,'naturalWidth')===30 && await prop(img,'naturalHeight')===19) return true
        })
      }
      return
    }
    if (discSuggestions) { await checkSuggestionControls(edited,edited); return }
    if (discGestures) {
      const values = await gestureValues()
      if (!gestureBaseline) gestureBaseline = values
      assert.deepEqual(values,edited ? gestureEdited : gestureBaseline)
      record('Verified displayed Disc gesture controls',{edited,values})
      return
    }
    if (discAppearance) {
      await printedToggle('copyright','Legal Text')
      assert.equal(await prop(await one('[data-smoke-id="disc-sidebar-mode-copyright"]'),'value'),edited?'straight':'curved')
      await appearanceTitle('text',async () => {
        assert.equal(await prop(await one('[data-smoke-id="inline-text-select-align"]'),'value'),'center')
      })
      if (edited) await appearanceTitle('presets',async () => {
        assert.equal(await prop(await one('[data-smoke-id="inline-text-select-style-preset"]'),'value'),'metallic')
      })
      return
    }
    if (discContent) {
      for (const [key,role,original,changed] of contentFields) {
        const input=await openContent(key,role)
        assert.equal(await prop(input,'value'),edited ? changed : original)
        await click(await one('[data-smoke-id="inline-text-done"]'))
      }
      return
    }
    if (printedText) {
      for (const [key,role] of printedFields) assert.equal(await prop(await printedToggle(key,role),'checked'), edited)
      return
    }
    if (discTitle) {
      assert.equal(await prop(await primaryToggle('Show game logo'), 'checked'), true)
      await waitFor('decoded game logo in the Disc preview', async () => {
        const images = await all('.disc-title-artwork-layer img')
        return images.length === 1 && await prop(images[0], 'naturalWidth') === (edited ? 30 : 24) &&
          await prop(images[0], 'naturalHeight') === (edited ? 19 : 14)
      })
      record('Verified visible Disc game logo dimensions', { custom: edited })
      return
    }
    if (discRepeat) {
      assert.equal(await prop(await repeatGroup(), 'checked'), edited)
      if (edited) {
        const field = await repeatCard()
        assert.equal(await prop(field, 'value'), repeatLabel)
        assert.equal(await prop(field, 'id'), 'additional-artwork-label-' + repeatId)
        await waitFor('decoded repeated Disc artwork', async () => {
          const images = await all('.disc-additional-artwork-layer img')
          return images.length === 1 && await prop(images[0], 'naturalWidth') === 30 && await prop(images[0], 'naturalHeight') === 19
        })
      } else assert.equal((await all('.disc-additional-artwork-layer')).length, 0)
      if (edited && repeatGeometry) assert.deepEqual(await readRepeatGeometry(),repeatGeometry)
      record('Repeated Disc artwork control and preview verified', { edited, repeatId })
      return
    }
    if(discRatingArt){
      assert.equal(await prop(await primaryToggle('Show rating badge'),'checked'),edited)
      if(edited){
        assert.equal(await prop(await one('#branding-rating-system'),'value'),'PEGI')
        assert.equal(await prop(await one('#rating-badge-source'),'value'),'custom')
        assert.equal(await prop(await primaryToggle('Show additional USK badge'),'checked'),true)
        assert.equal(await prop(await one('#branding-usk-rating-value'),'value'),'16')
        assert.equal(Number(await prop(await one('#usk-rating-badge-scale'),'value')),scaledRating)
        assert.deepEqual(await readRatingPositions(), ratingPositions)
        assert.deepEqual(await readRatingPreviewPositions(), ratingPreviewPositions)
        await waitFor('two rendered rating layers',async()=>(await all('.disc-rating-badge-layer')).length===2)
        await waitFor('loaded 30 by 19 primary rating',async()=>{
          for(const image of await all('.disc-rating-badge-layer img'))if(await prop(image,'naturalWidth')===30 && await prop(image,'naturalHeight')===19)return true
        })
      }
      record('Disc primary artwork and supplemental USK controls verified',{edited,scaledRating});return
    }
    if(discRating){
      assert.equal(await prop(await primaryToggle('Show rating badge'),'checked'),edited)
      if(edited){
        assert.equal(await prop(await one('#branding-rating-system'),'value'),'PEGI')
        assert.equal(await prop(await one('#branding-rating-value'),'value'),'12')
        assert.equal(Number(await prop(await one('#rating-badge-scale'),'value')),scaledRating)
        await one('.disc-rating-badge-layer')
      }
      record('Disc rating visibility, selection and scale verified',{edited,scaledRating});return
    }
    if(discPlacement){
      const side=edited?'bottom':'top'
      assert.equal(await prop(await one('#steam-logo-placement'),'value'),side)
      assert.equal(await prop(await primaryToggle('Show Steam banner'),'checked'),true)
      await one('.steam-brand-banner.'+side)
      record('Displayed side and preview match',{side});return
    }
    if(discLockup){
      const fallback=await named('//label[normalize-space(.)="Use text fallback for lockup"]/input')
      assert.equal(await prop(fallback,'checked'),edited)
      assert.equal(Number(await prop(await one('#steam-banner-lockup-offset-x'),'value')),edited?20:0)
      if(edited)assert.equal(await prop(await one('#steam-banner-fallback-text'),'value'),'Portable lockup')
      else assert.match(await visibleText(),/Default Steam banner lockup/)
      record('Disc image, fallback and placement controls verified',{edited});return
    }
    if(discPalette){
      const banner=await one('.steam-brand-banner')
      for(const [,id,original,authored] of paletteFields){
        const expected=edited?original:authored
        assert.equal(await prop(await one('#steam-banner-'+id),'value'),expected)
        const preview=await cmd('POST','/execute/sync',{script:'return getComputedStyle(arguments[0]).getPropertyValue(arguments[1]).trim()',args:[{[elementId]:banner},'--steam-banner-'+id]})
        assert.equal(preview,expected)
      }
      record('Visible Disc banner controls and preview colors verified',{edited});return
    }
    if(gameCase||discGame){
      for(const [selector,,original,changed] of gameFields)assert.equal(await prop(await one(selector),'value'),edited?changed:original)
      assert.equal(await txt(await one('.selected-game-card h3')),selectedGame.title)
      assert.equal(await txt(await named('//div[contains(@class,"selected-game-card")]//dt[normalize-space(.)="App ID"]/following-sibling::dd[1]')),String(selectedGame.appId))
      record('Game displayed values and imported card verified',{edited,kind,appId:selectedGame.appId})
      return
    }
    if(avoidance){
      const control=await openAvoidance()
      if(widthCase)assert.equal(Number(await prop(control,'value')),edited?100:20)
      else assert.equal(await prop(control,'checked'),edited)
      await click(await one('[data-smoke-id="inline-text-done"]'));return
    }
    if(placement){
      assert.equal(await cmd('GET',element(await mirror(),'attribute/aria-pressed')),edited?'false':'true')
      assert.equal(await prop(await one('#left-spine-title-orientation'),'value'),edited?'-90':'90')
      if(edited)assert.equal(await prop(await one('#right-spine-title-orientation'),'value'),'90')
      await visibleSpines('Portable spine title','Portable spine title');return
    }
    if(rating){
      assert.equal(await prop(await primaryToggle('Show rating badge'),'checked'),edited)
      if(edited)assert.equal(await prop(await one('#cover-rating-branding-rating-value'),'value'),'T')
      return
    }

    if(marks){
      assert.equal(await prop(await sideToggle('Show media format mark',1),'checked'),edited)
      if(spineMarks){
        assert.equal(await cmd('GET',element(await mirror(),'attribute/aria-pressed')),edited?'false':'true')
        if(edited)assert.equal(await prop(await sideToggle('Show media format mark',2),'checked'),false)
      }
      await visibleCompanyLogo(edited?1:0)
      return
    }

    if(banner){
      assert.equal(await prop(await sideToggle('Show Steam banner',1),'checked'),true)
      assert.equal(await prop(await sideToggle('Use text fallback for lockup',1),'checked'),false)
      if(spineBanner){
        assert.equal(await cmd('GET',element(await mirror(),'attribute/aria-pressed')),edited?'false':'true')
        if(edited)assert.equal(await prop(await sideToggle('Use text fallback for lockup',2),'checked'),true)
      }
      await visibleCompanyLogo(edited?1:0)
      return
    }

    if(spineCompany){
      assert.equal(await cmd('GET',element(await mirror(),'attribute/aria-pressed')),edited?'false':'true')
      assert.equal(await prop(await sideToggle('Show developer logo',1),'checked'),edited)
      if(edited)assert.equal(await prop(await sideToggle('Show developer logo',2),'checked'),false)
      await visibleCompanyLogo(edited?1:0)
      return
    }
    if(company){
      assert.equal(await prop(await primaryToggle('Show developer logo'),'checked'),edited)
      if(edited)assert.equal(await prop(await primaryToggle('Show additional developer 1'),'checked'),false)
      await visibleCompanyLogo(edited?1:0)
      return
    }
    if(spinePrimary){
      assert.equal(await cmd('GET',element(await mirror(),'attribute/aria-pressed')),edited?'false':'true')
      assert.equal(await prop(await sideToggle('Show background image',1),'checked'),!edited)
      assert.equal(await prop(await sideToggle('Show game logo',1),'checked'),true)
      if(edited){
        assert.equal(await prop(await sideToggle('Show background image',2),'checked'),false)
        assert.equal(await prop(await sideToggle('Show game logo',2),'checked'),false)
      }
      await spineImages(edited?1:0)
      return
    }
    if(spineArt){
      assert.equal(await prop(await spineGroup(1),'checked'),edited)
      if(edited){
        assert.equal(await cmd('GET',element(await mirror(),'attribute/aria-pressed')),'false')
        assert.equal(await prop(await spineGroup(2),'checked'),false)
        assert.equal(Number(await prop(await named(leftScalePath),'value')),1.72)
      }
      await spineImages(edited?1:0)
      return
    }
    if(primaryArt){
      assert.equal(await prop(await primaryToggle('Show background image'),'checked'),!edited)
      assert.equal(await prop(await primaryToggle('Show game logo'),'checked'),true)
      const size=edited?{width:30,height:19}:project.caseInsert.templates.cover.titleArtwork.imageSize
      await waitFor('visible active logo '+size.width,async()=>{
        for(const id of await all('.case-insert-title-artwork-control img')){
          if(await prop(id,'naturalWidth')===size.width && await prop(id,'naturalHeight')===size.height)return true
        }
        return false
      })
      return
    }
    if(isScreens){
      assert.equal(await prop(await groupVisible(),'checked'),edited)
      if(edited)assert.equal(await prop(await one(slotLabel),'value'),'Portable screenshot')
      await screenPixelsVisible(edited)
      return
    }
    if(isSpine){
      assert.equal(await cmd('GET',element(await mirror(),'attribute/aria-pressed')),edited?'false':'true')
      if(edited)await visibleSpines('Paired','Right only')
      return
    }
    if(isBlock){assert.equal(await prop(await one(titleCheckbox),'checked'),edited);return}
    if(isList){
      assert.equal(await prop(await one(listSelector+' input[type="checkbox"]'),'checked'),edited)
      return
    }
    if(isTemplate){
      assert.equal(await prop(await one('#disc-template'),'value'),edited?'custom':'standardPrintableDisc')
      if(edited)assert.equal(await prop(await one('#disc-custom-outerDiameterMm'),'value'),'125.5')
      return
    }
    if(surface!=='badge'){assert.equal(await readGuide(),surface==='case'?edited:!edited);return}
    assert.equal(await prop(await one('#disc-number-artwork-mode'),'value'),edited?'badge':'text')
    if(edited){
      const badge=await one('.disc-number-badge-layer');assert.match(await txt(badge),/3/)
      await shot('visible-number-badge',badge)
    }else assert.equal((await all('.disc-number-badge-layer')).length,0)
  }
  async function changeSetting(edited, expectedPixels){
    if (logoSource === 'bundled') {
      await click(spineCompany ? await sideToggle('Show developer logo',1) : await primaryToggle('Show developer logo'))
      await verifySetting(edited)
      return
    }
    if (discGuided) {
      if (edited) {
        await click(await one('[data-smoke-id="disc-layout-preset-select"] option[value="classic-top-title"]'))
        await click(await button('Apply preset'))
        await one('button[data-guided-slot-id="'+publisherSlot+'"]')
        guidedPositions=await guidedGeometry()
        assert.ok(guidedPositions.some(item=>item[0]===publisherSlot))
        guidedPixels=await output('before-guided-omission')
        await click(await one('button[data-guided-slot-id="'+publisherSlot+'"]'))
        await click(await one('[role="menuitem"][aria-label="Remove Publisher Logo from layout"]'))
        await verifySetting(true)
      } else {
        await click(await one('button[data-guided-progress-kind="removed"][data-guided-progress-slot-id="'+publisherSlot+'"]'))
        await one('button[data-guided-slot-id="'+publisherSlot+'"]')
        assert.deepEqual(await guidedGeometry(),guidedPositions)
        assert.equal(expectedPixels,guidedPixels)
      }
      return
    }
    if (discCompany) {
      if (edited) {
        await click(await primaryToggle('Show '+logoRole+' logo'))
        const primary=await one('#'+logoRole+'-logo-upload')
        policy();await cmd('POST',element(primary,'value'),{text:screenshotPath})
        await waitFor('primary studio logo',async()=>await studioImageCount()===1)
        await click(await button('Add additional logo'))
        const prefix=await studioCard()
        const label=await one('#'+prefix+'-label')
        policy();await cmd('POST',element(label,'value'),{text:'\uE009a\uE000'+studioLabel})
        const file=await one('#'+prefix)
        policy();await cmd('POST',element(file,'value'),{text:screenshotPath})
        await waitFor('both imported studio logos',async()=>await studioImageCount()===2)
        const scale=await one('#'+prefix+'-scale'), initial=Number(await prop(scale,'value'))
        policy();await cmd('POST',element(scale,'value'),{text:'\uE010',value:['\uE010']})
        studioScale=Number(await prop(scale,'value'))
        assert(studioScale>initial)
      } else {
        await studioCard()
        await click(await one('button[aria-label="Delete Additional '+logoRole+' logo"]'))
        assert.equal(await studioImageCount(),1)
        assert.notEqual(await output('removed-repeat'),expectedPixels)
        await click(await primaryToggle('Show '+logoRole+' logo'))
      }
      await verifySetting(edited);return
    }

    if (discPlatform) {
      const group=()=>primaryToggle('Show operating system marks')
      if (edited) {
        await click(await group())
        await click(await primaryToggle('Windows'))
        builtInPlatforms=await output('pc-and-windows')
        await click(await one('#platform-mark-source-pc option[value="custom"]'))
        const file=await one('#platform-mark-upload-pc')
        policy(); await cmd('POST',element(file,'value'),{text:screenshotPath})
        await waitFor('uploaded PC image',async()=>{
          for(const image of await all('.disc-platform-mark-layer img')) if(await prop(image,'naturalWidth')===30)return true
        })
        const slider=await one('#platform-mark-scale-pc'), initial=Number(await prop(slider,'value'))
        policy(); await cmd('POST',element(slider,'value'),{text:'\uE010',value:['\uE010']})
        platformScale=Number(await prop(slider,'value'));assert(platformScale>initial)
      } else {
        await click(await group())
        assert.equal((await all('.disc-platform-mark-layer')).length,0)
        assert.equal(await output('both-platforms-hidden'),original)
        await click(await group())
        await verifySetting(true)
        assert.equal(await output('both-platforms-restored'),expectedPixels)
        await click(await group())
      }
      await verifySetting(edited);return
    }
    if (discMedia) {
      if (edited) {
        await click(await primaryToggle('Show media format mark'))
        await click(await one('#media-mark-value option[value="dvdRom"]'))
        const light = await output('dvd-rom-light')
        await click(await one('#media-mark-theme option[value="dark"]'))
        assert.notEqual(await output('dvd-rom-dark'),light)
        await click(await one('#media-mark-source option[value="custom"]'))
        const file = await one('#media-mark-upload')
        policy(); await cmd('POST',element(file,'value'),{text:screenshotPath})
        await waitFor('custom media mark image', async () => {
          const images = await all('.disc-media-mark-layer img')
          return images.length === 1 && await prop(images[0],'naturalWidth') === 30
        })
        defaultMediaPixels = await output('custom-default')
        const slider = await one('#media-mark-scale')
        const initial = Number(await prop(slider,'value'))
        policy(); await cmd('POST',element(slider,'value'),{text:'\uE010',value:['\uE010']})
        mediaScale = Number(await prop(slider,'value'))
        assert(mediaScale > initial)
      } else {
        await click(await button('Reset media mark layout'))
        assert.equal(await output('reset-custom-media'),defaultMediaPixels)
        await click(await button('Clear custom mark'))
        await click(await one('#media-mark-value option[value="dataDisc"]'))
        await click(await one('#media-mark-theme option[value="light"]'))
        await click(await primaryToggle('Show media format mark'))
      }
      await verifySetting(edited)
      return
    }
    if (discTechnical) {
      const group=()=>primaryToggle('Show technical marks')
      if (edited) {
        await click(await group())
        await technicalCard('audio')
        singleTechnicalPixels=await output('primary-audio')
        assert.notEqual(singleTechnicalPixels,original)
        await click(await button('Add another audio technical mark'))
        const second=await one('input[id^="technical-mark-label-technical-"]')
        technicalId=(await prop(second,'id')).slice('technical-mark-label-'.length)
        const field=await technicalCard(technicalId)
        policy();await cmd('POST',element(field,'value'),{text:'\uE009a\uE000'+technicalLabel})
        await click(await one('#technical-mark-source-'+technicalId+' option[value="custom"]'))
        const file=await one('#technical-mark-upload-'+technicalId)
        policy();await cmd('POST',element(file,'value'),{text:screenshotPath})
        const slider=await one('#technical-mark-scale-'+technicalId)
        const before=Number(await prop(slider,'value'))
        policy();await cmd('POST',element(slider,'value'),{text:'\uE010',value:['\uE010']})
        technicalScale=Number(await prop(slider,'value'))
        assert(technicalScale>before)
        await verifySetting(true)
      } else {
        await click(await group())
        await verifySetting(false)
        assert.equal(await output('both-hidden'),original)
        await click(await group())
        assert.equal(await output('primary-restored'),singleTechnicalPixels)
        const card='//button[@aria-label="Delete audio technical mark 2"]/ancestor::details[1]'
        if(!await prop(await named(card),'open')) await click(await named(card+'/summary'))
        await click(await primaryToggle('Show audio technical mark 2'))
        await verifySetting(true)
        assert.equal(await output('both-restored'),expectedPixels)
        await click(await one('button[aria-label="Delete audio technical mark 2"]'))
        assert.equal(await output('repeat-deleted'),singleTechnicalPixels)
        await click(await group())
        await verifySetting(false)
      }
      return
    }
    if (discSuggestions) {
      if (!edited) { await clearSuggestions(); return }
      await click(await button('Find rating/legal candidates'))
      await waitFor('saved game rating and notice applied',async () =>
        await prop(await one('#game-metadata-rating-system'),'value') === 'ESRB' &&
        await prop(await one('#game-metadata-copyright'),'value') === legalNotice)
      await verifySetting(true)
      const combined = await output('combined-suggestions')
      assert.notEqual(combined,original)
      await clearSuggestions()
      assert.equal(await output('cleared-suggestions'),original)
      await click(await button('Apply to legal text'))
      await checkSuggestionControls(false,true)
      const legalPixels = await output('legal-only')
      assert.notEqual(legalPixels,original)
      assert.notEqual(legalPixels,combined)
      await click(await button('Use ESRB M'))
      await verifySetting(true)
      assert.equal(await output('individual-suggestions'),combined)
      return
    }
    if (discGestures) {
      if (edited) {
        for (const [key,tab,label,fraction] of [
          ['title','utilities','x',0.64], ['copyright','utilities','arc',0.12], ['title','art','opacity',0.2],
          ['title','utilities','move',0], ['copyright','utilities','move',0],
        ]) {
          await dragTextControl(key,tab,label,fraction)
          const image = await output(key+'-'+label)
          assert(!printedPixels.includes(image),key+' '+label+' must change the printed output')
          printedPixels.push(image)
        }
        gestureEdited = await gestureValues()
        for (const key of ['x','y','angle','inset','arc','opacity']) assert.notEqual(gestureEdited[key],gestureBaseline[key],key)
      } else {
        await withTextRibbon('title','presets',async () => { await click(await one('[aria-label="Reset style"]')) })
        await withTextRibbon('title','art',async () => {
          const enabled = await one('[data-smoke-id="inline-text-checkbox-background"]')
          if (!await prop(enabled,'checked')) await click(enabled)
        })
        for (const key of ['title','copyright']) await withTextRibbon(key,'utilities',async () => {
          await click(await one('[aria-label="Reset layout"]'))
        })
        await verifySetting(false)
      }
      return
    }
    if (discAppearance) {
      if (edited) {
        const actions = [
          ['align-right', () => appearanceTitle('text', () => choice('align','right'))],
          ['legal-straight', () => appearanceMode('straight')],
          ['title-bottom', () => appearanceTitle('presets', () => choice('layout-preset','title-bottom'))],
          ['metallic', () => appearanceTitle('presets', () => choice('style-preset','metallic'))],
        ]
        for (const [name,act] of actions) {
          await act()
          const digest = await output(name)
          assert(!printedPixels.includes(digest),name+' must change the printed output')
          printedPixels.push(digest)
        }
      } else {
        await appearanceTitle('presets',async () => { await click(await one('[aria-label="Reset style"]')) })
        assert.equal(await output('style-reset'),printedPixels[3])
        await appearanceTitle('utilities',async () => { await click(await one('[aria-label="Reset layout"]')) })
        await appearanceMode('curved')
        await verifySetting(false)
      }
      return
    }
    if (discContent) {
      const fields = edited ? contentFields : contentFields.toReversed()
      for (const [key,role,original,changed] of fields) {
        const input = await openContent(key,role)
        assert.equal(await prop(input,'value'), edited ? original : changed)
        if (key === 'customNote') {
          await click(await one('[data-smoke-id="inline-text-tab-html"]'))
          const source = await one('[data-smoke-id="inline-text-html-source"]')
          const value = edited ? '<b>Archive</b> note' : '<b>Original</b> note'
          assert.equal(await prop(source,'value'),edited ? '<p><strong>Original</strong> note</p>' : '<p><strong>Archive</strong> note</p>')
          await click(source)
          const active = () => cmd('GET','/element/active')
          assert.equal((await active())[elementId],await one('[data-smoke-id="inline-text-html-source"]'))
          await selectWord()
          await keys([...value].flatMap(character => [['keyDown',character],['keyUp',character]]))
          assert.equal(await prop(await one('[data-smoke-id="inline-text-html-source"]'),'value'),value)
        } else if (edited) {
          policy(); await cmd('POST',element(input,'value'),{text:'\uE009a\uE000'+changed})
          assert.equal(await prop(input,'value'),changed)
        } else {
          await click(await one('[data-smoke-id="inline-text-tab-utilities"]'))
          await click(await one('[data-smoke-id="inline-text-use-metadata-source"]'))
        }
        await click(await one('[data-smoke-id="inline-text-done"]'))
        const digest=await output((edited?'authored-':'restore-')+key)
        if(edited){assert(!printedPixels.includes(digest));printedPixels.push(digest)}
        else {printedPixels.pop();assert.equal(digest,printedPixels.at(-1))}
      }
      return
    }
    if (printedText) {
      const fields = edited ? printedFields : printedFields.toReversed()
      for (const [key,role] of fields) {
        const toggle = await printedToggle(key,role)
        assert.equal(await prop(toggle,'checked'), !edited)
        await click(toggle)
        assert.equal(await prop(toggle,'checked'), edited)
        const digest = await output((edited ? 'show-' : 'hide-') + key)
        if (edited) {
          assert(!printedPixels.includes(digest))
          printedPixels.push(digest)
        } else {
          printedPixels.pop()
          assert.equal(digest,printedPixels.at(-1))
        }
      }
      return
    }
    if (discTitle) {
      if (edited) {
        const file = await one('#title-artwork-upload')
        policy(); await cmd('POST', element(file,'value'), { text: screenshotPath })
        await verifySetting(true)
        const initialPixels = await output('custom-before-scale')
        const scale = await one('#title-artwork-scale')
        originalTitleScale = Number(await prop(scale,'value'))
        policy(); await cmd('POST',element(scale,'value'),{text:'\uE014',value:['\uE014']})
        titleScale = Number(await prop(scale,'value'))
        assert(titleScale > originalTitleScale)
        assert.notEqual(await output('custom-scaled'),initialPixels)
      } else {
        await click(await primaryToggle('Show game logo'))
        await waitFor('hidden game logo', async () => (await all('.disc-title-artwork-layer img')).length === 0)
        assert.notEqual(await output('hidden-custom'), expectedPixels)
        await click(await primaryToggle('Show game logo'))
        await verifySetting(true)
        assert.equal(await output('shown-custom'), expectedPixels)
        const scale = await one('#title-artwork-scale')
        assert.equal(Number(await prop(scale,'value')),titleScale)
        policy(); await cmd('POST',element(scale,'value'),{text:'\uE012',value:['\uE012']})
        assert.equal(Number(await prop(scale,'value')),originalTitleScale)
        await click(await button('Restore Steam default game logo'))
      }
      await verifySetting(edited)
      return
    }
    if (discRepeat) {
      if (edited) {
        await click(await repeatGroup())
        await click(await button('Add artwork element'))
        const label = await repeatCard()
        repeatId = (await prop(label, 'id')).slice('additional-artwork-label-'.length)
        assert(repeatId)
        policy(); await cmd('POST',element(label,'value'),{text:'\uE009a\uE000'+repeatLabel})
        const file = await one('input[id^="additional-artwork-upload-"]')
        policy(); await cmd('POST',element(file,'value'),{text:screenshotPath})
        await verifySetting(true)
        if(discRepeatLayout)await changeRepeatGeometry()
      } else {
        await click(await repeatGroup())
        await verifySetting(false)
        assert.equal(await output('group-hidden'), original)
        await click(await repeatGroup())
        await verifySetting(true)
        assert.equal(await output('group-shown'), expectedPixels)
        await click(await one('button[aria-label="Delete artwork 1"]'))
        assert.equal((await all('input[id^="additional-artwork-label-"]')).length,0)
        assert.equal((await all('.disc-additional-artwork-layer')).length,0)
        await click(await repeatGroup())
        await verifySetting(false)
      }
      return
    }
    if(discRatingArt){
      const additional=()=>primaryToggle('Show additional USK badge')
      if(edited){
        await click(await primaryToggle('Show rating badge'))
        await click(await one('#branding-rating-system option[value="PEGI"]'))
        await click(await one('#branding-rating-value option[value="12"]'))
        const builtin=await output('built-in-pegi')
        await click(await one('#rating-badge-source option[value="custom"]'))
        const file=await one('#rating-badge-upload')
        policy();await cmd('POST',element(file,'value'),{text:screenshotPath})
        await waitFor('imported rating preview',async()=>{
          for(const image of await all('.disc-rating-badge-layer img'))if(await prop(image,'naturalWidth')===30)return true
        })
        customRatingPixels=await output('custom-rating');assert.notEqual(customRatingPixels,builtin)
        await click(await one('#rating-badge-source option[value="placeholder"]'))
        assert.equal(await output('retained-custom-built-in'),builtin)
        await click(await one('#rating-badge-source option[value="custom"]'))
        assert.equal(await output('retained-custom'),customRatingPixels)
        await click(await one('#rating-badge-layout-preset option[value="top-left"]'))
        const placed = await output('placed-primary')
        assert.notEqual(placed, customRatingPixels)
        customRatingPixels = placed
        await click(await additional());await click(await one('#branding-usk-rating-value option[value="16"]'))
        uskDefaultPixels=await output('custom-and-usk-default');assert.notEqual(uskDefaultPixels,customRatingPixels)
        await click(await one('#usk-rating-badge-layout-preset option[value="top-right"]'))
        assert.notEqual(await output('placed-usk'), uskDefaultPixels)
        const range=await one('#usk-rating-badge-scale'),start=Number(await prop(range,'value'))
        policy();await cmd('POST',element(range,'value'),{text:'\uE010',value:['\uE010']})
        scaledRating=Number(await prop(range,'value'));assert(scaledRating>start)
        ratingPositions = await readRatingPositions()
        ratingPreviewPositions = await readRatingPreviewPositions()
        assert(ratingPositions[0] < 45 && ratingPositions[1] < 45 && ratingPositions[2] > 55 && ratingPositions[3] < 45, JSON.stringify(ratingPositions))
      }else{
        await click(await button('Reset USK badge layout'));assert.equal(await output('reset-usk'),uskDefaultPixels)
        await click(await additional());assert.equal(await output('hidden-usk'),customRatingPixels)
        await click(await button('Clear custom badge'))
        assert.equal(await prop(await one('#rating-badge-source'),'value'),'placeholder')
        await click(await one('#branding-rating-system option[value="ESRB"]'))
        await click(await one('#branding-rating-value option[value="E"]'))
        await click(await primaryToggle('Show rating badge'))
      }
      await verifySetting(edited);return
    }
    if(discRating){
      if(edited){
        await click(await primaryToggle('Show rating badge'))
        assert.equal(await prop(await one('#branding-rating-system'),'value'),'ESRB')
        assert.equal(await prop(await one('#branding-rating-value'),'value'),'E')
        await click(await one('#branding-rating-system option[value="PEGI"]'))
        await click(await one('#branding-rating-value option[value="12"]'))
        leftDefaultPixels=await output('pegi-12-default');assert.notEqual(leftDefaultPixels,original)
        const range=await one('#rating-badge-scale')
        const start=Number(await prop(range,'value'))
        policy();await cmd('POST',element(range,'value'),{text:'\uE010',value:['\uE010']})
        scaledRating=Number(await prop(range,'value'));assert(scaledRating>start)
      }else{
        await click(await button('Reset rating badge layout'))
        assert.equal(await output('reset-pegi-12'),leftDefaultPixels)
        await click(await one('#branding-rating-system option[value="ESRB"]'))
        await click(await one('#branding-rating-value option[value="E"]'))
        await click(await primaryToggle('Show rating badge'))
      }
      await verifySetting(edited);return
    }
    if(discPlacement){
      if(edited){
        await click(await one('#steam-logo-placement option[value="bottom"]'))
        await verifySetting(true)
        const shown=await output('bottom-visible')
        assert.notEqual(shown,original)
        await click(await primaryToggle('Show Steam banner'))
        assert.equal(await prop(await primaryToggle('Show Steam banner'),'checked'),false)
        assert.equal((await cmd('POST','/elements',{using:'css selector',value:'.steam-brand-banner'})).length,0)
        const hidden=await output('bottom-hidden')
        assert.notEqual(hidden,shown)
        await click(await primaryToggle('Show Steam banner'))
        await verifySetting(true)
        assert.equal(await output('bottom-visible-again'),shown)
      }else{
        await click(await button('Main Menu'));await one('#home-title')
        await click(await one('[data-smoke-id="home-load-project"]'))
        await dialogIs(['Open']);policy();nativeHelper()
        await one('[data-smoke-id="disc-preview"]');await openControl()
        await verifySetting(false)
      }
      return
    }
    if(discLockup){
      const fallback=await named('//label[normalize-space(.)="Use text fallback for lockup"]/input')
      if(edited){
        const file=await one('#steam-banner-lockup-upload')
        policy();await cmd('POST',element(file,'value'),{text:screenshotPath})
        await waitFor('uploaded banner source',async()=>(await visibleText()).includes('disposable-screenshot.png'))
        leftDefaultPixels=await output('custom-image');assert.notEqual(leftDefaultPixels,original)
        await click(fallback)
        const text=await one('#steam-banner-fallback-text')
        policy();await cmd('POST',element(text,'value'),{text:'\uE009a\uE000Portable lockup'})
        const range=await one('#steam-banner-lockup-offset-x')
        policy();await cmd('POST',element(range,'value'),{text:'\uE010',value:['\uE010']})
      }else{
        await click(await button('Reset lockup layout'));await click(fallback)
        assert.equal(await output('restored-custom-image'),leftDefaultPixels)
        await click(await button('Reset to default lockup'))
      }
      await verifySetting(edited);return
    }
    if(discPalette){
      if(edited)await click(await button('Reset banner colors'))
      else{
        await click(await button('Main Menu'));await one('#home-title')
        await click(await one('[data-smoke-id="home-load-project"]'))
        await dialogIs(['Open']);policy();nativeHelper()
        await one('[data-smoke-id="disc-preview"]');await openControl()
      }
      await verifySetting(edited);return
    }
    if(gameCase||discGame){
      for(const [selector,,original,changed] of gameFields){
        const field=await one(selector)
        await click(field)
        policy();await cmd('POST',element(field,'value'),{text:'\uE009a\uE000'+(edited?changed:original)})
      }
      await verifySetting(edited);return
    }
    if(avoidance){
      const control=await openAvoidance()
      if(widthCase){
        const key=edited?'\uE010':'\uE011'
        await cmd('POST',element(control,'value'),{text:key,value:[key]})
        assert.equal(Number(await prop(control,'value')),edited?100:20)
      }else await click(control)
      await click(await one('[data-smoke-id="inline-text-done"]'))
      await verifySetting(edited);return
    }
    if(placement){
      if(edited){
        await chooseOrientation('left',-90)
        leftDefaultPixels=await output('linked-reversed')
        assert.notEqual(leftDefaultPixels,original)
        await click(await mirror())
        await chooseOrientation('right',90)
        assert.notEqual(await output('independent-right'),leftDefaultPixels)
      }else{
        await chooseOrientation('right',-90)
        assert.equal(await output('both-reversed-again'),leftDefaultPixels)
        await click(await mirror());await chooseOrientation('left',90)
      }
      await verifySetting(edited);return
    }
    if(rating){
      await click(await primaryToggle('Show rating badge'))
      if(edited){
        const enabled=await output('enabled-rating')
        assert.notEqual(enabled,original)
        await click(await one('#cover-rating-badge-layout-preset option[value="top-left"]'))
        await click(await one('#cover-rating-branding-rating-value option[value="T"]'))
        assert.notEqual(await output('classified-and-positioned'),enabled)
        await shot('visible-rating')
      }
      await verifySetting(edited);return
    }

    if(marks){
      const show=i=>sideToggle('Show media format mark',i)
      if(edited){
        await click(await show(1))
        const prefix=(spineMarks?'left-spine':artPane)+'-media-media-mark'
        const defaultPixels=await output('enabled-built-in-mark')
        record('Measured authored enabled mark against hidden output',{before:original,after:defaultPixels})
        if(surface==='tray-marks'){
          const theme='#'+prefix+'-theme'
          assert.equal(await prop(await one(theme),'value'),'light')
          await click(await one(theme+' option[value="dark"]'))
          assert.notEqual(await output('dark-bundled-mark-on-white-tray'),defaultPixels)
          await click(await one(theme+' option[value="light"]'))
          assert.equal(await output('light-bundled-mark-on-white-tray'),defaultPixels)
        }
        await click(await one('#'+prefix+'-source option[value="custom"]'))
        const file=await one('#'+prefix+'-upload')
        policy();await cmd('POST',element(file,'value'),{text:screenshotPath})
        await visibleCompanyLogo(spineMarks?2:1)
        leftDefaultPixels=await output('custom-media-mark')
        assert.notEqual(leftDefaultPixels,original)
        assert.notEqual(leftDefaultPixels,defaultPixels)
        if(spineMarks){
          await click(await mirror())
          await click(await show(2))
          await visibleCompanyLogo(1)
          assert.notEqual(await output('left-only-mark'),leftDefaultPixels)
        }
        await shot('visible-custom-mark')
      }else{
        if(spineMarks){
          await click(await show(2));await visibleCompanyLogo(2)
          assert.equal(await output('paired-again'),leftDefaultPixels)
          await click(await mirror())
        }
        await click(await show(1))
      }
      await verifySetting(edited);return
    }

    if(banner){
      const fallback=()=>sideToggle('Use text fallback for lockup',1)
      if(edited){
        await click(await fallback())
        assert.notEqual(await output('text-fallback'),original)
        await click(await fallback())
        assert.equal(await output('restored-default'),original)
        const file=await one('#'+(spineBanner?'left-spine':'cover')+'-steam-banner-lockup-upload')
        policy();await cmd('POST',element(file,'value'),{text:screenshotPath})
        await visibleCompanyLogo(spineBanner?2:1)
        leftDefaultPixels=await output('custom-lockup')
        assert.notEqual(leftDefaultPixels,original)
        if(spineBanner){
          await click(await mirror())
          await click(await rightBannerFallback())
          await visibleCompanyLogo(1)
          assert.notEqual(await output('right-fallback'),leftDefaultPixels)
        }
        await shot('visible-custom-banner')
      }else{
        if(spineBanner){
          await click(await rightBannerFallback())
          await visibleCompanyLogo(2)
          assert.equal(await output('paired-custom-again'),leftDefaultPixels)
          await click(await mirror())
        }
        await click(await button('Reset to default lockup'))
      }
      await verifySetting(edited);return
    }

    if(spineCompany){
      if(edited){
        await click(await sideToggle('Show developer logo',1))
        const extra='//section[./div/*[normalize-space(.)="Additional developer logos"]]'
        await click(await named(extra+'//button[normalize-space(.)="Add additional logo"]'))
        const showExtra=await sideToggle('Show additional developer 1',1)
        if(await prop(showExtra,'checked'))await click(showExtra)
        const fallback=await output('bundled-pair')
        assert.notEqual(fallback,original)
        await compareInk('original','bundled-pair',await verifyBundled(2))
        record('Measured enabled bundled spine logos against hidden state',{hidden:original,fallback,changed:fallback!==original})
        const file=await one('#left-spine-developer-logo-upload')
        policy();await cmd('POST',element(file,'value'),{text:screenshotPath})
        await visibleCompanyLogo(2);await shot('paired-company-logos')
        leftDefaultPixels=await output('paired-custom-logos')
        assert.notEqual(leftDefaultPixels,fallback)
        await click(await mirror());await click(await sideToggle('Show developer logo',2))
        await visibleCompanyLogo(1)
        assert.notEqual(await output('left-only'),leftDefaultPixels)
      }else{
        await click(await sideToggle('Show developer logo',2))
        await visibleCompanyLogo(2)
        assert.equal(await output('paired-again'),leftDefaultPixels)
        await click(await mirror());await click(await button('Clear logo'))
        await visibleCompanyLogo(0)
        await output('cleared')
        await click(await sideToggle('Show developer logo',1))
      }
      await verifySetting(edited);return
    }
    if(company){
      if(edited){
        await click(await primaryToggle('Show developer logo'))
        const extra='//section[./div/*[normalize-space(.)="Additional developer logos"]]'
        await click(await named(extra+'//button[normalize-space(.)="Add additional logo"]'))
        const showExtra=await primaryToggle('Show additional developer 1')
        if(await prop(showExtra,'checked'))await click(showExtra)
        leftDefaultPixels=await output('bundled-fallback')
        record('Measured enabled bundled fallback against hidden logo',{pane:artPane,hidden:original,fallback:leftDefaultPixels,changed:leftDefaultPixels!==original})
        assert.notEqual(leftDefaultPixels,original)
        await compareInk('original','bundled-fallback',await verifyBundled(1))
        const file=await one('#'+artPane+'-developer-logo-upload')
        assert.equal(await prop(file,'type'),'file')
        policy();await cmd('POST',element(file,'value'),{text:screenshotPath})
        await visibleCompanyLogo(1);await shot('uploaded-developer-logo')
      }else{
        await click(await button('Clear logo'))
        await visibleCompanyLogo(0)
        assert.equal(await output('restored-bundled-fallback'),leftDefaultPixels)
        await click(await primaryToggle('Show developer logo'))
      }
      await verifySetting(edited);return
    }
    if(spinePrimary){
      if(edited){
        await click(await sideToggle('Show background image',1))
        const input=await one('#left-spine-title-artwork-upload')
        assert.equal(await prop(input,'type'),'file')
        policy();await cmd('POST',element(input,'value'),{text:screenshotPath})
        await spineImages(2);await shot('paired-primary-logo')
        leftDefaultPixels=await output('linked-custom-logos')
        await click(await mirror());await click(await sideToggle('Show game logo',2))
        await spineImages(1)
        assert.notEqual(await output('right-hidden'),leftDefaultPixels)
      }else{
        await click(await sideToggle('Show game logo',2))
        await spineImages(2)
        assert.equal(await output('right-shown'),leftDefaultPixels)
        await click(await mirror())
        const scale = await one('#title-artwork-scale')
        assert.equal(Number(await prop(scale,'value')),titleScale)
        policy(); await cmd('POST',element(scale,'value'),{text:'\uE012',value:['\uE012']})
        assert.equal(Number(await prop(scale,'value')),originalTitleScale)
        await click(await button('Restore Steam default game logo'))
        await click(await sideToggle('Show background image',1))
      }
      await verifySetting(edited);return
    }
    if(spineArt){
      if(edited){
        await click(await spineGroup(1))
        assert.equal(await cmd('GET',element(await mirror(),'attribute/aria-pressed')),'true')
        await click(await button('Add artwork element'))
        const input=await one('input[type="file"][id^="left-spine-artwork-"]')
        policy();await cmd('POST',element(input,'value'),{text:screenshotPath})
        await spineImages(2)
        await shot('linked-artwork')
        const paired=await output('paired')
        await click(await mirror());await click(await spineGroup(2))
        await spineImages(1)
        leftDefaultPixels=await output('left-only')
        assert.notEqual(leftDefaultPixels,paired)
        const scale=await openLeftScale()
        assert.equal(Number(await prop(scale,'value')),1)
        policy();await cmd('POST',element(scale,'value'),{text:'\uE009a\uE0001.72\uE007'})
        assert.equal(Number(await prop(scale,'value')),1.72)
        assert.notEqual(await output('left-scaled'),leftDefaultPixels)
      }else{
        await openLeftScale()
        await click(await named(leftScalePath+'/ancestor::fieldset[1]//button[normalize-space(.)="Reset layout"]'))
        assert.equal(Number(await prop(await named(leftScalePath),'value')),1)
        assert.equal(await output('left-reset'),leftDefaultPixels)
        await click(await spineGroup(1))
      }
      await verifySetting(edited)
      return
    }
    if(primaryArt){
      await click(await primaryToggle('Show background image'))
      if(edited){
        const input=await one('#cover-title-artwork-upload')
        assert.equal(await prop(input,'type'),'file')
        policy();await cmd('POST',element(input,'value'),{text:screenshotPath})
      }else await click(await button('Restore Steam default game logo'))
      await verifySetting(edited)
      return
    }
    if(isScreens){
      await click(await groupVisible())
      if(edited){
        await click(await button(coverArt?'Add artwork element':'Add screenshot/supporting art'))
        const label=await one(slotLabel)
        policy();await cmd('POST',element(label,'value'),{text:'\uE009a\uE000Portable screenshot'})
        assert.equal(await prop(label,'value'),'Portable screenshot')
        const input=await one(shotCard)
        assert.equal(await prop(input,'type'),'file')
        policy();await cmd('POST',element(input,'value'),{text:screenshotPath})
        await screenPixelsVisible(true)
        await shot('uploaded-'+artPane+'-artwork')
      }
      await verifySetting(edited)
      return
    }
    if(isSpine){
      if(edited){
        await typeSpine('left','Paired');await visibleSpines('Paired','Paired')
        await shot('mirrored-titles');await click(await mirror())
        await typeSpine('right','Right only');await verifySetting(true);await shot('independent-titles')
      }else{
        await click(await mirror())
        await click(await spineButton('left'))
        await click(await one('[data-smoke-id="inline-text-tab-utilities"]'))
        await click(await one('[data-smoke-id="inline-text-use-metadata-source"]'))
        await click(await one('[data-smoke-id="inline-text-done"]'))
        await visibleSpines(project.metadata.title,project.metadata.title);await verifySetting(false)
      }
      return
    }
    if(isBlock){
      await click(await one(titleCheckbox))
      await verifySetting(edited)
      if(edited){
        await click(await one(titleEdit))
        const field=await one('[data-smoke-id="inline-text-input"]')
        assert((await prop(field,'value')).length>0,'Metadata-backed title must appear before overriding')
        policy();await cmd('POST',element(field,'value'),{text:'\uE009a\uE000'+blockMarker})
        assert.equal(await prop(field,'value'),blockMarker)
        await click(await one('[data-smoke-id="inline-text-done"]'))
        await shot('manual-title')
      }
      return
    }
    if(isList){
      await click(await one(listSelector+' input[type="checkbox"]'))
      await verifySetting(edited)
      if(edited){
        await click(await named('//*[@data-smoke-id="case-sidebar-text-list-tray-tray-feature-bullets"]//button[normalize-space(.)="Add item"]'))
        await click(await one('[data-smoke-id="case-sidebar-edit-text-list-tray-tray-feature-bullets"]'))
        const field=await one('[data-smoke-id="inline-text-input"]')
        assert.match(await prop(field,'value'),/New item/)
        policy(); await cmd('POST',element(field,'value'),{text:'\uE009a\uE000'+listMarker})
        assert.equal(await prop(field,'value'),'\u2022 '+expectedTyped)
        record('Observed character-by-character entry',{requested:listMarker,actual:expectedTyped})
        await click(await one('[data-smoke-id="inline-text-done"]'))
        await shot('typed-feature-list')
      }
      return
    }
    if(isTemplate){
      await click(await one('#disc-template option[value="'+(edited?'custom':'standardPrintableDisc')+'"]'))
      if(edited){
        const field=await one('#disc-custom-outerDiameterMm')
        policy();await cmd('POST',element(field,'clear'),{})
        assert.equal(await prop(field,'value'),'')
        policy();await cmd('POST',element(field,'value'),{text:'125.5'})
      }
      await verifySetting(edited);return
    }
    if(surface!=='badge')await click(await checkbox())
    else await click(await one('#disc-number-artwork-mode option[value="'+(edited?'badge':'text')+'"]'))
    await verifySetting(edited)
  }
  let originalCoverPixels
  if (benchmark?.[1] === 'case') {
    await one('[data-smoke-id="case-preview-cover"]')
    assert.equal(artPane, 'tray')
    originalCoverPixels = await output('cover-from-legacy')
  }
  await openControl();await verifySetting(false)
  if(discGuided||discCompany||discPlatform||discMedia||discTechnical||discSuggestions||discGestures||discAppearance||discContent||printedText||discTitle||discRepeat||discRatingArt||discRating||discGame||gameCase||placement||avoidance)await panel('Export Options')
  if(discGuided||discCompany||discPlatform||discMedia||discTechnical||discSuggestions||discGestures||discAppearance||discContent||printedText||discTitle||discRepeat||discRatingArt||discRating||discGame||gameCase||avoidance||placement||isList||isScreens||primaryArt||spineArt||spinePrimary||company||spineCompany||banner||marks||rating){assert.equal(await readGuide(),false);await click(await checkbox());assert.equal(await readGuide(),true)}
  const original=await output('original')
  if (discGestures || discAppearance || discContent || printedText) printedPixels.push(original)
  await changeSetting(true)
  if (discAppearance) await readAppearanceLayout('before Save')
  const edited=await output('edited');if(discGuided)assert.equal(edited,guidedPixels);else assert.notEqual(edited,original)
  if(logoSource==='bundled') {
    await compareInk('original','edited',await verifyBundled(spineCompany ? 2 : 1))
    await shot('bundled-preview',await one('[data-smoke-id="case-preview-'+artPane+'"]'))
  }
  if(primaryArt){
    await click(await primaryToggle('Show game logo'))
    assert.notEqual(await output('logo-hidden'),edited)
    await click(await primaryToggle('Show game logo'))
    await verifySetting(true);assert.equal(await output('logo-shown'),edited)
  }
  if(isScreens){
    const showSlot=()=>named('//label[normalize-space(.)="Show portable screenshot"]/input[@type="checkbox"]')
    await click(await showSlot());await screenPixelsVisible(false);assert.equal(await output('slot-hidden'),original)
    await click(await showSlot());await screenPixelsVisible(true);assert.equal(await output('slot-shown'),edited)
  }
  await click(await button('Save Project'))
  const save=await dialogIs(['Save As'])
  assert.equal(save.focusName.replace(/:$/,''),'File name')
  const target=await nativeFocused(save),dest=join(folder,'portable-'+surface+'.sbls')
  assert(!existsSync(dest));policy()
  await win('POST',target+'/value',{value:['\uE009','a','\uE000',...dest]})
  assert.equal((await dialogIs(['Save As'])).fileName,dest);policy()
  await win('POST',target+'/value',{value:['\uE007']});await inApp()
  await waitFor('portable package',()=>existsSync(dest)&&readFileSync(dest).length>0)
  const saved=JSON.parse(execFileSync('python',['-c',
    'import zipfile,json,sys; z=zipfile.ZipFile(sys.argv[1]); p=json.loads(z.read("project.json")); print(json.dumps({"savedPane":p.get("editor",{}).get("activeCaseInsertTemplatePane"),"variant":p.get("template",{}).get("variant"),"diameter":(p.get("template",{}).get("customDimensions") or {}).get("outerDiameterMm"),"guides":p.get("export",{}).get("guides"),"number":p.get("discNumberArtwork"),"caseGuideIds":p.get("caseInsert",{}).get("export",{}).get("guideIds"),"spine":dict(mirrored=p.get("caseInsert",{}).get("spine",{}).get("mirrored"),titles=[dict(value=t.get("value"),source=t.get("source")) for s in ["left","right"] for t in [p.get("caseInsert",{}).get("spine",{}).get(s,{}).get("title",{})]]),"titleBlock":next((dict(enabled=b["enabled"],value=b["value"],source=b["source"]) for b in p.get("caseInsert",{}).get("templates",{}).get(sys.argv[2],{}).get("textBlocks",[]) if b["id"]==sys.argv[2]+"-title-text"),None),"list":next((dict(enabled=l["enabled"],items=l["items"]) for l in p.get("caseInsert",{}).get("templates",{}).get("tray",{}).get("textLists",[]) if l["id"]=="tray-feature-bullets"),None)}))',dest,blockPane],{encoding:'utf8'}))
  if(isTemplate){assert.equal(saved.variant,'custom');assert.equal(saved.diameter,125.5)}
  else if(discPlacement){
    const archive=JSON.parse(execFileSync('python',['-c',
      'import json,sys,zipfile; p=json.loads(zipfile.ZipFile(sys.argv[1]).read("project.json")); print(json.dumps([p["steamBackupLogo"]["placement"],p["titleArtwork"]["layout"],p["discText"]["layout"]["title"]]))',dest],{encoding:'utf8'}))
    assert.equal(archive[0],'bottom')
    assert.equal(archive[1].enabled,project.titleArtwork.layout.enabled)
    assert.notEqual(archive[1].y,project.titleArtwork.layout.y)
    assert.notEqual(archive[2].y,project.discText.layout.title.y)
    record('Portable bottom banner and companion geometry verified',{placement:archive[0],artworkY:archive[1].y,textY:archive[2].y})
  }
  else if(discLockup){
    const archive=JSON.parse(execFileSync('python',['-c',
      'import hashlib,json,sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); b=json.loads(z.read("project.json"))["steamBackupLogo"]; print(json.dumps(dict(size=b["lockupImageSize"],source=b["lockupImageSource"]["sourceLabel"],fallback=b["useTextFallback"],text=b["fallbackText"],x=b["lockupLayout"]["offsetX"],copies=sum(hashlib.sha256(z.read(f)).hexdigest()==sys.argv[2] for f in z.namelist()))))',dest,sha(screenshotBytes)],{encoding:'utf8'}))
    assert.equal(archive.copies,1);assert.equal(archive.source,'disposable-screenshot.png');assert.equal(archive.fallback,true)
    assert.equal(archive.text,'Portable lockup');assert.equal(archive.x,20)
    assert.deepEqual([archive.size.width,archive.size.height,archive.size.contentBounds],[30,19,{x:7,y:4,width:14,height:8}])
    record('Portable hidden lockup, active bounds, text and offset verified',{archive})
  }
  else if(discPalette){
    const banner=JSON.parse(execFileSync('python',['-c',
      'import json,zipfile,sys; b=json.loads(zipfile.ZipFile(sys.argv[1]).read("project.json"))["steamBackupLogo"]; print(json.dumps([b["placement"],b["bannerColors"]]))',dest],{encoding:'utf8'}))
    assert.deepEqual(banner,['top',Object.fromEntries(paletteFields.map(([key,,original])=>[key,original]))])
    record('Portable Disc banner palette and placement verified',{banner})
  }else if(discSuggestions){
    assert.equal(saved.guides.safeZone,true)
    const fields = JSON.parse(execFileSync('python',['-c',
      'import zipfile,json,sys; p=json.loads(zipfile.ZipFile(sys.argv[1]).read("project.json")); m=p["metadata"]; t=p["discText"]; b=p["ratingBadge"]; print(json.dumps([m["ratingSystem"],m["ratingValue"],m["copyrightText"],b["layout"]["enabled"],b["uskBadge"]["layout"]["enabled"],t["valueSources"]["copyright"],t["layout"]["copyright"]["mode"],t["settings"]["copyright"],t["values"]["copyright"],p["game"]["selectedSteamGame"]["appId"]]))',dest],{encoding:'utf8'}))
    assert.deepEqual(fields,['ESRB','M',legalNotice,true,false,'metadata','curved',true,manualNotice,selectedGame.appId])
    record('Portable suggestions, manual legal source and game verified',{fields})
  }else if(discGestures){
    assert.equal(saved.guides.safeZone,true)
    const text = JSON.parse(execFileSync('python',['-c',
      'import zipfile,json,sys; print(json.dumps(json.loads(zipfile.ZipFile(sys.argv[1]).read("project.json"))["discText"]))',dest],{encoding:'utf8'}))
    assert.equal(text.titleValue,'Archive label\nB')
    assert.equal(text.valueSources.copyright,'metadata')
    assert.equal(text.layout.copyright.mode,'curved')
    assert.equal(text.styles.title.backgroundEnabled,true)
    for (const [stored,shown] of [[text.layout.title.x,gestureEdited.x],[text.layout.title.y,gestureEdited.y],
      [text.layout.copyright.x,gestureEdited.angle],[text.layout.copyright.y,gestureEdited.inset]]) {
      assert(Math.abs(stored-shown) <= 0.051)
    }
    assert.equal(text.layout.copyright.arcDegrees,gestureEdited.arc)
    assert.equal(text.styles.title.backgroundOpacity,gestureEdited.opacity)
    record('Portable Disc title placement, opacity, curved placement and arc verified',gestureEdited)
  }else if(discAppearance){
    assert.equal(saved.guides.safeZone,true)
    const archived = JSON.parse(execFileSync('python',['-c',
      'import zipfile,json,sys; p=json.loads(zipfile.ZipFile(sys.argv[1]).read("project.json")); print(json.dumps([p["metadata"],p["discText"]]))',dest],{encoding:'utf8'}))
    const [metadata,text] = archived
    assert.equal(metadata.title,'Archive fixture')
    assert.equal(metadata.copyrightText,'Copyright 2026 Archive Studio')
    assert.equal(text.titleValue,'Archive label\nB')
    assert.equal(text.valueSources.title,'manual')
    assert.equal(text.valueSources.copyright,'metadata')
    assert.equal(text.layout.copyright.mode,'straight')
    assert.equal(text.layout.title.align,'center')
    assert(text.layout.title.y > 50)
    assert.equal(text.styles.title.fontFamily,'trebuchet')
    assert.equal(text.styles.title.color,'#f8fafc')
    assert.equal(text.styles.title.backgroundEnabled,true)
    record('Archived text geometry',{title:text.layout.title,copyright:text.layout.copyright})
    writeFileSync(join(evidence,'saved-appearance.json'),JSON.stringify({metadata,text},null,2))
    record('Portable multiline title, straight legal mode, lower layout and Metallic silver verified')
  }else if(discContent){
    assert.equal(saved.guides.safeZone,true)
    const archived = JSON.parse(execFileSync('python',['-c',
      'import zipfile,json,sys; p=json.loads(zipfile.ZipFile(sys.argv[1]).read("project.json")); print(json.dumps([p["metadata"],p["discText"]]))',dest],{encoding:'utf8'}))
    const [metadata,text] = archived
    assert.equal(metadata.title,contentFields[0][2])
    assert.equal(metadata.copyrightText,contentFields[1][2])
    assert.equal(text.valueSources.title,'manual')
    assert.equal(text.valueSources.copyright,'manual')
    assert.equal(text.titleValue,contentFields[0][3])
    assert.equal(text.values.copyright,contentFields[1][3])
    assert.equal(text.layout.copyright.mode,'curved')
    assert.equal(text.values.customNote,contentFields[2][3])
    assert.match(text.htmlSources.customNote,/<(b|strong)>Archive<\//)
    record('Portable manual title, curved legal override, rich source and original metadata verified')
  }else if(printedText){
    assert.equal(saved.guides.safeZone,true)
    const archived = JSON.parse(execFileSync('python',['-c',
      'import zipfile,json,sys; p=json.loads(zipfile.ZipFile(sys.argv[1]).read("project.json")); print(json.dumps([p["metadata"],p["discText"]]))',dest],{encoding:'utf8'}))
    const [metadata,text] = archived
    for (const [key,,field,value] of printedFields) {
      assert.equal(metadata[field],value)
      assert.equal(text.settings[key],true)
      assert.equal(text.valueSources[key],'metadata')
      assert.equal(text.layout[key].mode,project.discText.layout[key].mode)
    }
    record('Portable printed text settings, metadata, curved legal layout and Safe zone guide verified')
  }else if(discTitle){
    assert.equal(saved.guides.safeZone, true)
    const archive = JSON.parse(execFileSync('python', ['-c',
      'import json,zipfile,sys,hashlib; z=zipfile.ZipFile(sys.argv[1]); t=json.loads(z.read("project.json"))["titleArtwork"]; d=t["defaultSteamLogo"]; print(json.dumps([t["source"],t["layout"],t["imageSize"],d["steamArtworkAssetId"],d["imageSize"],sum(hashlib.sha256(z.read(k)).hexdigest()==sys.argv[2] for k in z.namelist())]))', dest, sha(screenshotBytes)], {encoding:'utf8'}))
    const [source, layout, current, defaultId, remembered, copies] = archive
    assert.deepEqual([source,layout.enabled,layout.scale,defaultId,copies], ['custom',true,titleScale,'synthetic-steam-title',1])
    assert.deepEqual([current.width,current.height,current.contentBounds],[30,19,{x:7,y:4,width:14,height:8}])
    assert.deepEqual([remembered.width,remembered.height,remembered.contentBounds],[24,14,{x:3,y:2,width:10,height:5}])
    record('Verified portable custom Disc game logo and remembered Steam image', { archive })
  }else if(discGuided){
    assert.equal(saved.guides.safeZone,true)
    const layout=JSON.parse(execFileSync('python',['-c','import json,sys,zipfile; p=json.loads(zipfile.ZipFile(sys.argv[1]).read("project.json")); print(json.dumps(p["editor"]["guidedLayout"]))',dest],{encoding:'utf8'}))
    assert.equal(layout.id,'disc:guided-layout:classic-top-title');assert.equal(layout.version,1)
    assert.deepEqual(layout.omittedSlotIds,[publisherSlot]);assert(!layout.completedSlotIds.includes(publisherSlot))
    record('Saved Guided preset identity, version, omission and Safe zone guide',{layout,positions:guidedPositions})
  }else if(discCompany){
    assert.equal(saved.guides.safeZone,true)
    const archive=JSON.parse(execFileSync('python',['-c','import hashlib,json,sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); g=json.loads(z.read("project.json"))["logoAssets"]; r=sys.argv[2]; a=g["additional"+r.title()+"Logos"]; print(json.dumps([g[r+"LogoLayout"],g[r+"LogoSource"],g[r+"LogoSize"],[(v["id"],v["label"],v["layout"],v["imageSource"],v["imageSize"]) for v in a],sum(hashlib.sha256(z.read(f)).hexdigest()==sys.argv[3] for f in z.namelist())]))',dest,logoRole,sha(screenshotBytes)],{encoding:'utf8'}))
    const [primary,source,size,repeated,copies]=archive
    assert.equal(primary.enabled,true);assert.equal(source.source,'uploaded')
    assert.deepEqual(size.contentBounds,{x:7,y:4,width:14,height:8})
    assert.equal(repeated.length,1)
    const [id,label,layout,repeatSource,repeatSize]=repeated[0]
    assert.ok(id);assert.equal(label,studioLabel);assert.equal(layout.enabled,true);assert.equal(layout.scale,studioScale)
    assert.equal(repeatSource.source,'uploaded');assert.deepEqual(repeatSize,size);assert.equal(copies,1)
    record('Saved primary and repeated studio logos with label, geometry, alpha bounds and one portable image',{role:logoRole,archive})
  }else if(discPlatform){
    assert.equal(saved.guides.safeZone,true)
    const archive=JSON.parse(execFileSync('python',['-c','import hashlib,json,sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); g=json.loads(z.read("project.json"))["platformMarks"]; pc=g["assets"]["pc"]; print(json.dumps([g["values"],g["inference"],pc["source"],pc["layout"],g["assets"]["windows"]["layout"]["enabled"],pc["customImageSize"],sum(hashlib.sha256(z.read(f)).hexdigest()==sys.argv[2] for f in z.namelist())]))',dest,sha(screenshotBytes)],{encoding:'utf8'}))
    assert.deepEqual(archive[0],['pc','windows'])
    assert.deepEqual([archive[1].source,archive[1].status,archive[1].values],['manual','manual',['pc','windows']])
    assert.deepEqual([archive[2],archive[3].enabled,archive[3].scale,archive[4],archive[6]],['custom',true,platformScale,true,1])
    assert.deepEqual(archive[5].contentBounds,{x:7,y:4,width:14,height:8})
    assert.notEqual(edited,builtInPlatforms)
    record('Saved platform group, manual inference, custom PC and windows mark verified',{archive})
  }else if(discMedia){
    assert.equal(saved.guides.safeZone,true)
    const archive=JSON.parse(execFileSync('python',['-c','import hashlib,json,sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); m=json.loads(z.read("project.json"))["mediaMark"]; print(json.dumps([m["value"],m["source"],m["theme"],m["layout"]["enabled"],m["layout"]["scale"],m["customImageSize"],sum(hashlib.sha256(z.read(f)).hexdigest()==sys.argv[2] for f in z.namelist())]))',dest,sha(screenshotBytes)],{encoding:'utf8'}))
    assert.deepEqual(archive.slice(0,5),['dvdRom','custom','dark',true,mediaScale])
    assert.deepEqual([archive[5].width,archive[5].height,archive[5].contentBounds],[30,19,{x:7,y:4,width:14,height:8}])
    assert.equal(archive[6],1)
    record('Saved Disc media format, custom asset, alpha bounds and scale verified',{archive})
  }else if(discTechnical){
    assert.equal(saved.guides.safeZone,true)
    const archive=JSON.parse(execFileSync('python',['-c',
      'import json,zipfile,sys,hashlib; z=zipfile.ZipFile(sys.argv[1]); m=json.loads(z.read("project.json"))["technicalMarks"]; a=m["additionalAssets"]["audio"][0]; print(json.dumps([m["values"],len(m["additionalAssets"]["audio"]),m["assets"]["audio"]["layout"]["enabled"],a["id"],a["label"],a["source"],a["layout"],a["customImageSize"],sum(hashlib.sha256(z.read(f)).hexdigest()==sys.argv[2] for f in z.namelist())]))',dest,sha(screenshotBytes)],{encoding:'utf8'}))
    assert.deepEqual(archive.slice(0,6),[['audio'],1,true,technicalId,technicalLabel,'custom'])
    assert.equal(archive[6].enabled,true);assert.equal(archive[6].scale,technicalScale)
    assert.deepEqual([archive[7].width,archive[7].height,archive[7].contentBounds,archive[8]],[30,19,{x:7,y:4,width:14,height:8},1])
    record('Verified portable repeated technical mark, active bounds and one embedded image')
  }else if(discRepeat){
    assert.equal(saved.guides.safeZone,true)
    const archive = JSON.parse(execFileSync('python',['-c',
      'import json,hashlib,zipfile,sys; z=zipfile.ZipFile(sys.argv[1]); g=json.loads(z.read("project.json"))["additionalArtwork"]; print(json.dumps(dict(enabled=g["enabled"],slots=[[s["id"],s["label"],s["layout"]["enabled"],s["imageSize"]] for s in g["elements"]],copies=sum(hashlib.sha256(z.read(f)).hexdigest()==sys.argv[2] for f in z.namelist()))))',dest,sha(screenshotBytes)],{encoding:'utf8'}))
    assert.equal(archive.enabled,true)
    assert.equal(archive.slots.length,1)
    assert.deepEqual(archive.slots[0].slice(0,3),[repeatId,repeatLabel,true])
    const size = archive.slots[0][3]
    assert.deepEqual([size.width,size.height,size.contentBounds],[30,19,{x:7,y:4,width:14,height:8}])
    assert.equal(archive.copies,1)
    if (discRepeatLayout) {
      const geometry = JSON.parse(execFileSync('python',['-c','import json,zipfile,sys; s=json.loads(zipfile.ZipFile(sys.argv[1]).read("project.json"))["additionalArtwork"]["elements"][0]; print(json.dumps([s["layout"],s["frame"]]))',dest],{encoding:'utf8'}))
      const [layout,frame] = geometry
      assert.equal(layout.scale,repeatGeometry.scale);assert.equal(frame.enabled,true);assert.equal(frame.width,repeatGeometry.width)
      assert(Math.abs(layout.x-repeatGeometry.position[0])<0.001 && Math.abs(layout.y-repeatGeometry.position[1])<0.001)
      record('Portable Disc frame, scale and final drag position verified',{geometry})
    }
    record('Portable repeated Disc artwork, stable ID, one image and active bounds verified',{archive})
  }else if(discRatingArt){
    assert.equal(saved.guides.safeZone,true)
    const archive=JSON.parse(execFileSync('python',['-c','import hashlib,json,sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); p=json.loads(z.read("project.json")); b=p["ratingBadge"]; u=b["uskBadge"]; print(json.dumps(dict(primary=[p["metadata"]["ratingSystem"],p["metadata"]["ratingValue"],b["source"],b["layout"]["enabled"]],size=b["customImageSize"],usk=[u["ratingValue"],u["layout"]["enabled"],u["layout"]["scale"]],copies=sum(hashlib.sha256(z.read(f)).hexdigest()==sys.argv[2] for f in z.namelist()))))',dest,sha(screenshotBytes)],{encoding:'utf8'}))
    assert.deepEqual(archive.primary,['PEGI','12','custom',true]);assert.deepEqual(archive.usk,['16',true,scaledRating]);assert.equal(archive.copies,1)
    assert.deepEqual([archive.size.width,archive.size.height,archive.size.contentBounds],[30,19,{x:7,y:4,width:14,height:8}])
    const positions = JSON.parse(execFileSync('python',['-c','import json,sys,zipfile; b=json.loads(zipfile.ZipFile(sys.argv[1]).read("project.json"))["ratingBadge"]; print(json.dumps([layout[k] for layout in [b["layout"],b["uskBadge"]["layout"]] for k in ("x","y")]))', dest],{encoding:'utf8'}))
    assert(positions.every((value, i) => Math.abs(value - ratingPreviewPositions[i]) < 0.0001), JSON.stringify({positions,ratingPreviewPositions}))
    record('Portable custom rating artwork and supplemental USK choice and scale verified',{archive})
  }else if(discRating){
    assert.equal(saved.guides.safeZone,true)
    const archive=JSON.parse(execFileSync('python',['-c','import json,sys,zipfile; p=json.loads(zipfile.ZipFile(sys.argv[1]).read("project.json")); m=p["metadata"]; b=p["ratingBadge"]; print(json.dumps([m["ratingSystem"],m["ratingValue"],b["layout"]["enabled"],b["layout"]["scale"],b["uskBadge"]["layout"]["enabled"],b["uskBadge"]["ratingValue"]]))',dest],{encoding:'utf8'}))
    assert.deepEqual(archive,['PEGI','12',true,scaledRating,false,project.ratingBadge.uskBadge.ratingValue])
    record('Portable Disc primary rating and retained USK choice verified',{archive})
  }else if(discGame){
    assert.equal(saved.guides.safeZone,true)
    const binding=JSON.parse(execFileSync('python',['-c','import zipfile,sys,json; p=json.loads(zipfile.ZipFile(sys.argv[1]).read("project.json"))["discText"]; print(json.dumps([[p["settings"][k],p["valueSources"][k]] for k in ("title","subtitle","developer")]))',dest],{encoding:'utf8'}))
    assert.deepEqual(binding,[[true,'metadata'],[true,'metadata'],[true,'metadata']])
    record('Portable enabled Disc text bindings and preceding guide verified')
  }else if(surface==='guides')assert.equal(saved.guides.safeZone,false)
  else if(surface==='badge')assert.equal(saved.number.mode,'badge')
  else if(isSpine)assert.deepEqual(saved.spine,{mirrored:false,titles:[{value:'Paired',source:'manual'},{value:'Right only',source:'manual'}]})
  else if(isBlock)assert.deepEqual(saved.titleBlock,{enabled:true,value:blockMarker,source:'manual'})
  else assert.deepEqual(saved.caseGuideIds,artPane==='cover'?['frontTrimBounds']:['backTrimBounds','backPanelBounds'])
  if(avoidance){
    const records=JSON.parse(execFileSync('python',['-c',
      'import json,sys,zipfile; p=json.loads(zipfile.ZipFile(sys.argv[1]).read("project.json")); c=p["caseInsert"]; t=c["templates"][sys.argv[3]]; v=[next(x for x in c["spine"][s]["textBlocks"] if x["id"]==s+"-spine-subtitle-text") for s in ["left","right"]] if sys.argv[2]=="width-spine" else [c["spine"][s]["title"] for s in ["left","right"]] if sys.argv[2] in ("avoid-spine","style-spine") else [next(x for x in (t["textLists"] if sys.argv[2] in ("avoid-list","style-list","width-list") else t["textBlocks"]) if x["id"]==sys.argv[4])]; print(json.dumps([[x["id"],x["enabled"],(x["layout"]["width"] if sys.argv[2].startswith("width-") else x["style"]["backgroundEnabled"] if sys.argv[2].startswith("style-") else x["avoidVisualElements"]),x["style"]["backgroundColor"],x["label"]] for x in v]))',dest,surface,artPane,avoidList?'tray-feature-bullets':avoidanceBlock],{encoding:'utf8'}))
    assert.equal(records.length,avoidSpine?2:1)
    for(const item of records){assert(item[0]);assert.equal(item[1],true);assert.equal(item[2],widthCase?100:true);if(textStyle)assert.equal(item[3],'#d90076')}
    if(widthCase)for(const item of records)assert.equal(item[4],labelFor(item[0]))
    record(widthCase?'Portable authored labels and widths verified':textStyle?'Portable text background styles verified':'Portable text avoidance flags verified',{records})
  }
  if(placement){
    const archive=JSON.parse(execFileSync('python',['-c',
      'import json,sys,zipfile; p=json.loads(zipfile.ZipFile(sys.argv[1]).read("project.json")); s=p["caseInsert"]["spine"]; print(json.dumps([s["mirrored"], *[[s[k]["title"]["id"], s[k]["title"]["value"], s[k]["title"]["layout"]["rotation"]] for k in ["left","right"]]]))',dest],{encoding:'utf8'}))
    assert.equal(archive[0],false);assert(archive[1][0]);assert(archive[2][0]);assert.notEqual(archive[1][0],archive[2][0])
    assert.deepEqual(archive[1].slice(1),['Portable spine title',-90]);assert.deepEqual(archive[2].slice(1),['Portable spine title',90])
    record('Portable independent spine title orientations verified',{archive})
  }
  if(isScreens){
    const archive=JSON.parse(execFileSync('python',['-c',
      'import hashlib,json,sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); p=json.loads(z.read("project.json")); t=p["caseInsert"]["templates"][sys.argv[3]]; s=t["artworkSlots"]; print(json.dumps(dict(group=t["additionalArtworkEnabled"], slots=[dict(id=i["id"], label=i["label"], enabled=i["enabled"], size=i["imageSize"]) for i in s], matches=sum(hashlib.sha256(z.read(f)).hexdigest()==sys.argv[2] for f in z.namelist()))))',dest,sha(screenshotBytes),artPane],{encoding:'utf8'}))
    assert.equal(archive.group,true);assert.equal(archive.slots.length,1);assert.equal(archive.slots[0].enabled,true)
    assert.equal(archive.slots[0].label,'Portable screenshot');assert(archive.slots[0].id)
    assert.deepEqual([archive.slots[0].size.width,archive.slots[0].size.height],[30,19]);assert.equal(archive.matches,1)
    record('Portable package contains the uploaded PNG and its enabled named slot',{pane:artPane,archive,assetSha256:sha(screenshotBytes)})
  }
  if(primaryArt){
    const defaultDigest=sha(Buffer.from(project.caseInsert.templates.cover.titleArtwork.imageDataUrl.split(',')[1],'base64'))
    const parsed=JSON.parse(execFileSync('python',['-c',
      'import hashlib,json,sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); p=json.loads(z.read("project.json")); t=p["caseInsert"]["templates"]["cover"]; logo=t["titleArtwork"]; hashes=[hashlib.sha256(z.read(f)).hexdigest() for f in z.namelist()]; print(json.dumps([t["background"]["enabled"],logo["enabled"],logo["imageSize"],logo["defaultSteamLogo"]["steamArtworkAssetId"],hashes.count(sys.argv[2]),hashes.count(sys.argv[3])]))',dest,sha(screenshotBytes),defaultDigest],{encoding:'utf8'}))
    assert.deepEqual(parsed.slice(0,2),[false,true])
    assert.deepEqual([parsed[2].width,parsed[2].height],[30,19])
    assert.deepEqual(parsed.slice(3),['fixture-logo',1,1])
    record('Hidden background, custom game logo and retained Steam default in the portable file',{custom:sha(screenshotBytes),retained:defaultDigest})
  }
  if(spineArt){
    const archive=JSON.parse(execFileSync('python',['-c',
      'import hashlib,json,sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); p=json.loads(z.read("project.json")); spine=p["caseInsert"]["spine"]; sides=[spine[k] for k in ["left","right"]]; print(json.dumps(dict(mirrored=spine["mirrored"],groups=[s["additionalArtworkEnabled"] for s in sides],slots=[[dict(id=i["id"],enabled=i["enabled"],size=i["imageSize"],scale=i["layout"]["scale"]) for i in s["artworkSlots"]] for s in sides],embedded=sum(hashlib.sha256(z.read(f)).hexdigest()==sys.argv[2] for f in z.namelist()))))',dest,sha(screenshotBytes)],{encoding:'utf8'}))
    assert.equal(archive.mirrored,false);assert.deepEqual(archive.groups,[true,false]);assert.equal(archive.embedded,1)
    const [left,right]=archive.slots;assert.equal(left.length,1);assert.equal(right.length,1)
    assert.notEqual(left[0].id,right[0].id)
    assert.deepEqual([left[0].scale,right[0].scale],[1.72,1])
    for(const slot of [left[0],right[0]]){
      assert.equal(slot.enabled,true);assert.deepEqual([slot.size.width,slot.size.height],[30,19])
      assert.deepEqual(slot.size.contentBounds,{x:7,y:4,width:14,height:8})
    }
    record('Portable package retains both unlinked spine slots and one uploaded asset',{archive})
  }
  if(spinePrimary){
    const fallback=project.caseInsert.spine.left.titleArtwork.defaultSteamLogo
    const bytesOf=url=>sha(Buffer.from(url.split(',')[1],'base64'))
    const digests=[sha(screenshotBytes),bytesOf(fallback.imageDataUrl),bytesOf(project.caseInsert.spine.left.background.imageDataUrl)]
    const archive=JSON.parse(execFileSync('python',['-c',
      'import hashlib,json,sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); p=json.loads(z.read("project.json")); s=p["caseInsert"]["spine"]; h=[hashlib.sha256(z.read(f)).hexdigest() for f in z.namelist()]; print(json.dumps(dict(mirror=s["mirrored"],sides=[[s[k]["background"]["enabled"],s[k]["titleArtwork"]["enabled"],s[k]["titleArtwork"]["id"],s[k]["titleArtwork"]["imageSize"],s[k]["titleArtwork"]["defaultSteamLogo"]["steamArtworkAssetId"]] for k in ["left","right"]],counts=[h.count(i) for i in sys.argv[2:]])))',dest,...digests],{encoding:'utf8'}))
    assert.equal(archive.mirror,false);assert.deepEqual(archive.counts,[1,1,1])
    for(const [index,side] of ['left','right'].entries()){
      const [bg,visible,id,size,steamId]=archive.sides[index]
      assert.deepEqual([bg,visible,id,steamId],[false,side==='left',project.caseInsert.spine[side].titleArtwork.id,'fixture-logo'])
      assert.deepEqual([size.width,size.height,size.contentBounds],[30,19,{x:7,y:4,width:14,height:8}])
    }
    record('Portable spine backgrounds, independent logo visibility and retained Steam defaults',{archive,digests})
  }
  if(company && logoSource==="custom"){
    const archive=JSON.parse(execFileSync('python',['-c',
      'import hashlib,json,sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); p=json.loads(z.read("project.json")); s=p["caseInsert"]["templates"][sys.argv[2]]["logoSlots"]; print(json.dumps(dict(slots=[[i["id"],i["label"],i["enabled"],i["imageSize"]] for i in s],copies=sum(hashlib.sha256(z.read(f)).hexdigest()==sys.argv[3] for f in z.namelist()))))',dest,artPane,sha(screenshotBytes)],{encoding:'utf8'}))
    assert.equal(archive.copies,1)
    assert.equal(archive.slots.length,2)
    const [first,second]=archive.slots
    assert.notEqual(first[0],second[0])
    assert.deepEqual(first.slice(1,3),['Developer logo',true])
    assert.deepEqual(second.slice(1,3),['Additional developer 1',false])
    assert.deepEqual([first[3].width,first[3].height,first[3].contentBounds],[30,19,{x:7,y:4,width:14,height:8}])
    record('Portable company-logo collection and uploaded image verified',{pane:artPane,archive})
  }
  if(spineCompany && logoSource==="custom"){
    const archive=JSON.parse(execFileSync('python',['-c',
      'import hashlib,json,sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); p=json.loads(z.read("project.json")); s=p["caseInsert"]["spine"]; print(json.dumps(dict(mirror=s["mirrored"],sides=[[[i["id"],i["label"],i["enabled"],i["imageSize"]] for i in s[k]["logoSlots"]] for k in ["left","right"]],copies=sum(hashlib.sha256(z.read(f)).hexdigest()==sys.argv[2] for f in z.namelist()))))',dest,sha(screenshotBytes)],{encoding:'utf8'}))
    assert.equal(archive.mirror,false);assert.equal(archive.copies,1)
    for(const [index,slots] of archive.sides.entries()){
      assert.equal(slots.length,2)
      const [primary,extra]=slots
      assert.deepEqual(primary.slice(1,3),['Developer logo',index===0])
      assert.deepEqual(extra.slice(1,3),['Additional developer 1',false])
      assert.deepEqual([primary[3].width,primary[3].height,primary[3].contentBounds],[30,19,{x:7,y:4,width:14,height:8}])
    }
    for(const i of [0,1])assert.notEqual(archive.sides[0][i][0],archive.sides[1][i][0])
    record('Verified paired company-logo slot identities, sources and independent visibility',{archive})
  }
  if(banner){
    const archive=JSON.parse(execFileSync('python',['-c',
      'import hashlib,json,sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); c=json.loads(z.read("project.json"))["caseInsert"]; bs=[c["spine"][s]["steamBanner"] for s in ["left","right"]] if sys.argv[2]=="spine-banner" else [c["templates"]["cover"]["steamBanner"]]; print(json.dumps(dict(mirror=c["spine"]["mirrored"],banners=[dict(enabled=b["enabled"],fallback=b["useTextFallback"],size=b["lockupImageSize"]) for b in bs],copies=sum(hashlib.sha256(z.read(f)).hexdigest()==sys.argv[3] for f in z.namelist()))))',dest,surface,sha(screenshotBytes)],{encoding:'utf8'}))
    assert.equal(archive.copies,1)
    if(spineBanner)assert.equal(archive.mirror,false)
    assert.deepEqual(archive.banners.map(b=>b.fallback),spineBanner?[false,true]:[false])
    for(const b of archive.banners){
      assert.equal(b.enabled,true)
      assert.deepEqual([b.size.width,b.size.height,b.size.contentBounds],[30,19,{x:7,y:4,width:14,height:8}])
    }
    record('Portable Steam banners, custom image bounds and independent fallback verified',{archive})
  }
  if(marks){
    const archive=JSON.parse(execFileSync('python',['-c',
      'import hashlib,json,sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); c=json.loads(z.read("project.json"))["caseInsert"]; ss=[c["spine"][s] for s in ["left","right"]] if sys.argv[2]=="spine-marks" else [c["templates"][sys.argv[3]]]; print(json.dumps(dict(mirror=c["spine"]["mirrored"],slots=[[dict(id=m["id"],enabled=m["enabled"],size=m["imageSize"]) for m in b["markSlots"] if (m.get("imageSize") or {}).get("width")==30] for b in ss],copies=sum(hashlib.sha256(z.read(f)).hexdigest()==sys.argv[4] for f in z.namelist()))))',dest,surface,artPane,sha(screenshotBytes)],{encoding:'utf8'}))
    assert.equal(archive.copies,1)
    for(const [index,slots] of archive.slots.entries()){
      assert.equal(slots.length,1);assert.equal(slots[0].enabled,index===0)
      assert.deepEqual([slots[0].size.width,slots[0].size.height,slots[0].size.contentBounds],[30,19,{x:7,y:4,width:14,height:8}])
    }
    if(spineMarks){assert.equal(archive.mirror,false);assert.notEqual(archive.slots[0][0].id,archive.slots[1][0].id)}
    record('Portable media mark identities, visibility, active bounds and one custom PNG verified',{archive})
  }
  if(rating){
    const archive=JSON.parse(execFileSync('python',['-c',
      'import json,sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); p=json.loads(z.read("project.json")); m=p["metadata"]; ss=[s for s in p["caseInsert"]["templates"]["cover"]["markSlots"] if s["enabled"] and ((s.get("imageSource") or {}).get("sourceId") or "").startswith("case-rating:")]; print(json.dumps(dict(system=m["ratingSystem"],value=m["ratingValue"],slots=[[s["id"],s["layout"]["x"],s["layout"]["y"],s["layout"]["scale"]] for s in ss])))',dest],{encoding:'utf8'}))
    assert.equal(archive.system,'ESRB');assert.equal(archive.value,'T')
    assert.equal(archive.slots.length,1);assert.deepEqual(archive.slots[0].slice(1),[22,24,1])
    record('Portable rating metadata and selected Cover placement verified',{archive})
  }
  if(isList)assert.deepEqual(saved.list,{enabled:true,items:[expectedTyped]})
  if(gameCase||discGame){
    const values=JSON.parse(execFileSync('python',['-c',
      'import zipfile,json,sys; p=json.loads(zipfile.ZipFile(sys.argv[1]).read("project.json")); m=p["metadata"]; print(json.dumps([p["title"],p["game"]["manualTitle"],m["title"],m["subtitle"],m["developer"],p["game"]["selectedSteamGame"]]))',dest],{encoding:'utf8'}))
    assert.deepEqual(values,['Portable Archive','Portable Archive','Portable Archive','First edition','Archive Studio',selectedGame])
    record('Portable Game fields verified',{kind,values})
  }
  if (benchmark?.[1] === 'case') {
    assert.equal(saved.savedPane, 'tray')
    const source = project.caseInsert.templates.cover.background.imageDataUrl
    assert.equal(project.caseInsert.templates.cover.titleArtwork.imageDataUrl,source)
    const bmp = Buffer.from(source.split(',')[1], 'base64')
    const count = Number(execFileSync('python',['-c',
      'import hashlib,sys,zipfile; z=zipfile.ZipFile(sys.argv[1]);print(sum(hashlib.sha256(z.read(n)).hexdigest()==sys.argv[2] for n in z.namelist()))',
      dest,sha(bmp)],{encoding:'utf8'}))
    assert.equal(count, 1)
    record('Saved one exact BMP shared by Cover art and title', {bytes:bmp.length, copies:count})
  }
  if (logoSource==='bundled') {
    const collections = JSON.parse(execFileSync('python',['-c',
      'import zipfile,json,sys; c=json.loads(zipfile.ZipFile(sys.argv[1]).read("project.json"))["caseInsert"]; print(json.dumps({k:owner["logoSlots"] for k,owner in {**c["templates"],"left":c["spine"]["left"],"right":c["spine"]["right"]}.items()}))', dest],{encoding:'utf8'}))
    for(const [side,slots] of Object.entries(collections)) {
      assert.equal(slots.length,2)
      for(const slot of slots) {
        const key=slot.label.split(' ')[0].toLowerCase()
        assert.equal(slot.id,side+'-legacy-'+key)
        assert.equal(slot.imageDataUrl,null)
        assert.equal(slot.imageSize,null)
        assert.equal(slot.imageSource.sourceId,'case-logo:'+key)
        assert.equal(slot.enabled,key==='developer' && (spineCompany ? ['left','right'].includes(side) : side===artPane))
        const initial = (project.caseInsert.templates[side] ?? project.caseInsert.spine[side]).logoSlots.find(value=>value.id===slot.id)
        assert.deepEqual(slot.layout,initial.layout)
      }
    }
    record('Native package retains recognized legacy slot identity, independent layouts and hidden settings',{collections})
  }
  const packageHash=sha(readFileSync(dest))
  record('Native Save wrote selected setting',{saved,packageHash})
  await click(await button('Main Menu'));await one('#home-title')
  await click(await one('[data-smoke-id="home-load-project"]'))
  const openDialog=await dialogIs(['Open'])
  assert.equal(openDialog.focusName.replace(/:$/,''),'File name')
  assert.equal(sha(readFileSync(dest)),packageHash)
  const fileName=await nativeFocused(openDialog);policy()
  await win('POST',fileName+'/value',{value:['\uE009','a','\uE000',...dest]})
  const entered=await dialogIs(['Open'])
  assert.equal(entered.dialogHex,openDialog.dialogHex);assert.equal(entered.fileName,dest)
  policy();await win('POST',fileName+'/value',{value:['\uE007']});await inApp()
  await one(isCase?'[data-smoke-id="case-preview-cover"], [data-smoke-id="case-preview-tray"]':'[data-smoke-id="disc-preview"]')
  if (benchmark?.[1] === 'case') {
    await one('[data-smoke-id="case-preview-tray"]')
    await panel('Template')
    assert.equal(await prop(await one('[data-smoke-id="case-template-pane-select"]'), 'value'), 'tray')
    record('Fresh Open restored the saved Tray Card before navigation', { savedPane: saved.savedPane })
  }
  await openControl();await verifySetting(true)
  if(isList){
    assert.equal(await readGuide(),true)
    await click(await one('[data-smoke-id="case-sidebar-edit-text-list-tray-tray-feature-bullets"]'))
    assert.equal(await prop(await one('[data-smoke-id="inline-text-input"]'),'value'),'\u2022 '+expectedTyped)
    await click(await one('[data-smoke-id="inline-text-done"]'))
    record('Reopened preview input retained the authored marker and unrelated trim guides')
  }
  if(isBlock){
    await click(await one(titleEdit))
    assert.equal(await prop(await one('[data-smoke-id="inline-text-input"]'),'value'),blockMarker)
    await click(await one('[data-smoke-id="inline-text-done"]'))
    record('Reopened manual title in the active pane',{pane:blockPane,value:blockMarker})
  }
  if (discAppearance) await readAppearanceLayout('after Open')
  assert.equal(await output('reopened'),edited)
  if(logoSource==='bundled' && spineCompany) {
    const boxes=await verifyBundled(2)
    await click(await mirror())
    await click(await sideToggle('Show developer logo',2))
    await verifyBundled(1)
    await output('bundled-left-only')
    await compareInk('original','bundled-left-only',[boxes[0]])
    await compareInk('bundled-left-only','reopened',[boxes[1]])
    await click(await sideToggle('Show developer logo',2))
    assert.equal(await output('bundled-both-again'),edited)
    await click(await mirror())
  }
  await changeSetting(false, edited)
  assert.equal(await output('restored'),discGuided?guidedPixels:original)
  // After completing the saved-state oracle, drag one actual native preview logo.
  await click(spineCompany ? await sideToggle('Show developer logo',1) : await primaryToggle('Show developer logo'))
  if(logoSource === 'custom') {
    const file=await one('#'+(spineCompany ? 'left-spine' : artPane)+'-developer-logo-upload')
    policy();await cmd('POST',element(file,'value'),{text:screenshotPath})
    await visibleCompanyLogo(spineCompany ? 2 : 1)
  } else await verifyBundled(spineCompany ? 2 : 1)
  if(spineCompany)await click(await mirror())
  const selector=spineCompany ? '.case-insert-spine-overlay-logo' : '.case-insert-template-logo'
  const layers=await all(selector)
  assert.equal(layers.length,spineCompany ? 2 : 1)
  const chosen=layers.at(-1)
  const initial=await rect(chosen), opposite=spineCompany ? await rect(layers[0]) : null
  const baseline=await output('before-pointer')
  const current=await rect(chosen)
  const x=Math.round(current.x+current.width/2),y=Math.round(current.y+current.height/2)
  const hit=await cmd('POST','/execute/sync',{script:
    "return document.elementFromPoint(arguments[1],arguments[2])?.closest('[data-preview-editable-id]')===arguments[0]",
    args:[{[elementId]:chosen},x,y]})
  assert(hit,'Visible company logo must receive the pointer')
  await movePointer('company-logo-drag',[{type:'pointerMove',origin:'viewport',x,y},{type:'pointerDown',button:0},
    {type:'pointerMove',origin:'viewport',x,y:y-16,duration:220},{type:'pointerUp',button:0}])
  const end=await rect(chosen)
  assert(end.y<current.y-2)
  if(opposite)assert.deepEqual(await rect(layers[0]),opposite)
  assert.notEqual(await output('after-pointer'),baseline)
  record('Native logo pointer drag changed placement and exported pixels',{logoSource,surface,initial,current,end,opposite})

  if (benchmark?.[1] === 'case') {
    await panel('Template')
    await click(await one('[data-smoke-id="case-template-pane-select"] option[value="cover"]'))
    await one('[data-smoke-id="case-preview-cover"]')
    const freshCoverPixels = await output('cover-from-reopened-package')
    assert.equal(freshCoverPixels, originalCoverPixels)
    record('Restored image-heavy Cover pixels after portable Open', {size:fixtureSize,digest:freshCoverPixels})
  }
  if (discTitle) {
    const selector='.disc-title-artwork-layer .disc-title-artwork'
    const layer=await one(selector)
    const screen=await rect(layer), x=Math.round(screen.x+screen.width/2), y=Math.round(screen.y+screen.height/2)
    const hit=await cmd('POST','/execute/sync',{script:'return document.elementFromPoint(arguments[1],arguments[2])?.closest(".disc-title-artwork")===arguments[0]',args:[{[elementId]:layer},x,y]})
    assert(hit,'The visible game logo must own the pointer')
    const ranges=[]
    const disc=await rect(await one('[data-smoke-id="disc-preview"]'))
    for (const axis of ['x','y']) {
      const slider=await one('#title-artwork-'+axis), current=Number(await prop(slider,'value'))
      for(const limit of ['min','max'])ranges.push({axis,space:(Number(await prop(slider,limit))-current)*(axis==='x'?disc.width:disc.height)/100})
    }
    const best=ranges.sort((a,b)=>Math.abs(b.space)-Math.abs(a.space))[0]
    assert(Math.abs(best.space)>=6)
    const delta=Math.sign(best.space)*Math.min(15,Math.floor(Math.abs(best.space)/3))
    await movePointer('game-logo-pointer',[{type:'pointerMove',origin:'viewport',x,y},{type:'pointerDown',button:0},
      {type:'pointerMove',origin:'viewport',x:x+(best.axis==='x'?delta:0),y:y+(best.axis==='y'?delta:0),duration:240},{type:'pointerUp',button:0}])
    const end=await rect(await one(selector))
    assert(Math.abs(end[best.axis]-screen[best.axis])>1)
    assert.notEqual(await output('dragged-steam-title'),original)
    record('Verified actual game logo preview drag and changed RGBA',{axis:best.axis, movement:end[best.axis]-screen[best.axis]})
  }

  assert.equal(sha(readFileSync(dest)),packageHash)
  record('Reopened selection and restored pixels verified',{surface})
  assert.equal(sha(readFileSync(fixture)),hash)
  if (sampler) {
    writeFileSync(join(evidence, 'finish-sampling'), 'complete', { flag:'wx' })
    await waitFor('completed read-only sampling', () => sampler.exitCode !== null)
    assert.equal(sampler.exitCode, 0)
    const result = JSON.parse(readFileSync(join(evidence, 'process-group.json'), 'utf8').replace(/^\uFEFF/, ''))
    assert(result.complete >= 2)
    const rows = result.samples
    assert(rows.every(r => r.privateBytes > 0 && r.processes > 1))
    record('Standalone sampled private bytes', {
      samples: result.complete, missingGroup: result.noWebViewGroup,
      peakPrivateBytes: Math.max(...rows.map(r => r.privateBytes)),
      maxSweepStartGapMs: Math.max(...rows.slice(1).map((r,i) => r.startMs - rows[i].startMs)),
      minProcesses: Math.min(...rows.map(r => r.processes)), maxProcesses: Math.max(...rows.map(r => r.processes)),
    })
  }
  record('Completed',{surface,fixtureUnchanged:true})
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
