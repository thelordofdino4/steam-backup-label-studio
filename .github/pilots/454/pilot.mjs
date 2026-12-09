import assert from 'node:assert/strict'
import { spawn, execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { createServer, createConnection } from 'node:net'
import { setTimeout as sleep } from 'node:timers/promises'

assert.equal(process.env.GITHUB_ACTIONS, 'true')
assert.equal(process.env.PILOT_HOST_TYPE, 'github-hosted')
const evidence = resolve('../evidence')
mkdirSync(evidence, { recursive: true })
const exe = resolve('src-tauri/target/release/app.exe')
const fixture = join(process.env.RUNNER_TEMP, 'case-large-legacy.json')
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const { createPerformanceFixture } = await import(pathToFileURL(resolve('scripts/performance/fixtures.mjs')))
const project = createPerformanceFixture('case-large').project
const bytes = JSON.stringify(project)
const hash = sha(bytes)
assert.equal(hash, '5313bb3599065d11ad9e7dea1f322e0769971d43a704c9812c11b9f0635dfa4f')
writeFileSync(fixture, bytes, { flag: 'wx' })
const receipt = {
  source: process.env.TESTED_COMMIT,
  executableSha256: sha(readFileSync(exe)),
  fixtureSha256: hash,
  trayBannerEnabledInLegacyFixture: project.caseInsert.templates.tray.steamBanner.enabled,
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
let nativeApp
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
async function readyImages(selector, count) {
  return waitFor(selector, async () => {
    const found = await all(selector)
    if (found.length !== count) return false
    for (const id of found) if (!await prop(id,'complete') || !await prop(id,'naturalWidth')) return false
    return found
  })
}
async function inspectImage(name,id,kind) {
  const src = await prop(id,'currentSrc')
  const naturalWidth = await prop(id,'naturalWidth')
  const naturalHeight = await prop(id,'naturalHeight')
  const rect = await cmd('GET',element(id,'rect'))
  assert(rect.width > 0 && rect.height > 0)
  let asset
  if (kind === 'cover') {
    asset = new URL(src).pathname
    assert.match(asset,/^\/assets\/steam-default-logo-[^/]+\.png$/)
    assert.equal(sha(readFileSync(resolve('dist', '.' + asset))), 'ee5f5eb9042c3c1092d3156e5fde047772932f59450639ad66e4e79e886d0837')
  } else {
    assert(src.startsWith('data:image/png;base64,'))
    asset = sha(Buffer.from(src.split(',')[1], 'base64'))
    assert.equal(asset, '265a651d801c7b1a4e80d05ec8892edf5c7775765d70b90dea21b7c3bfcaae69')
  }
  record(name, {asset,naturalWidth,naturalHeight,rect})
  await shot(name, id)
  return rect
}
try {
  policy()
  await waitFor('driver ready',async () => {
    try { return (await request('GET','/status'))?.ready } catch { return false }
  })
  const port = await new Promise((resolvePort,reject) => {
    const socket = createServer()
    socket.once('error',reject)
    socket.listen(0,'127.0.0.1',() => {
      const portNumber = socket.address().port
      socket.close(()=>resolvePort(portNumber))
    })
  })
  const profile = join(process.env.RUNNER_TEMP, 'case454-isolated-WebView2')
  nativeApp = spawn(exe, [], {stdio:'inherit', env:{...process.env,
    WEBVIEW2_USER_DATA_FOLDER:profile,
    WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-address=127.0.0.1 --remote-debugging-port='+port,
  }})
  record('Launched standalone process',{pid:nativeApp.pid})
  await waitFor('app-owned WebView2 listener', async () => {
    if (nativeApp.exitCode !== null) throw new Error('Standalone app exited: '+nativeApp.exitCode)
    return await new Promise(resolveReady => {
      const socket = createConnection({host:'127.0.0.1',port})
      socket.once('connect',()=>{socket.destroy(); resolveReady(true)})
      socket.once('error',()=>resolveReady(false))
    })
  }, 45000)
  nativeHelper('identify')
  const ownership = execFileSync('pwsh',['-NoProfile','-File',fileURLToPath(new URL('endpoint.ps1',import.meta.url)),String(nativeApp.pid),String(port)],{encoding:'utf8',timeout:30000})
  record('Verified WebView2 listener',{result:ownership.trim()})
  const result = await request('POST','/session',{capabilities:{alwaysMatch:{
    browserName:'webview2',
    'ms:edgeOptions':{debuggerAddress:'127.0.0.1:'+port},
  }}})
  session = result.sessionId
  assert(session)
  record('Driver session', {browser:result.capabilities.browserName,version:result.capabilities.browserVersion})
  const home = await one('#home-title')
  assert.equal(await cmd('GET',element(home,'text')), 'Start a project')
  const origin = new URL(await cmd('GET','/url')).origin
  assert(['http://tauri.localhost','https://tauri.localhost','tauri://localhost'].includes(origin))
  nativeHelper('identify')
  await shot('01-home')
  policy()
  const open = await one('[data-smoke-id="home-load-project"]')
  await cmd('POST',element(open,'click'),{})
  policy()
  nativeHelper()
  await one('[data-smoke-id="case-preview-cover"]')
  const selector = '.case-insert-steam-banner-lockup img'
  const [cover] = await readyImages('[data-smoke-id="case-preview-cover"] ' + selector, 1)
  await shot('02-cover')
  await inspectImage('03-cover-logo', cover, 'cover')
  policy()
  const tabs = await all('[role="tablist"][aria-label="Case insert surfaces"] [role="tab"]')
  const back = []
  for (const tab of tabs) if (await cmd('GET',element(tab,'text')) === 'Back') back.push(tab)
  assert.equal(back.length,1,'Expected one Back tab')
  await cmd('POST',element(back[0],'click'),{})
  await one('[data-smoke-id="case-preview-tray"]')
  const icons = await readyImages('[data-smoke-id="case-preview-tray"] ' + selector,2)
  const positioned = await Promise.all(icons.map(async id=>({id,rect:await cmd('GET',element(id,'rect'))})))
  positioned.sort((a,b)=>a.rect.x-b.rect.x)
  assert(positioned[0].rect.x + positioned[0].rect.width < positioned[1].rect.x)
  await shot('04-tray')
  await inspectImage('05-left-spine',positioned[0].id,'spine')
  await inspectImage('06-right-spine',positioned[1].id,'spine')
  record('Complete', {trayOwnLockup:'intentionally hidden',visibleImages:3})
} catch(error) {
  record('Pilot stopped', {message:String(error.message).slice(0,1500)})
  throw error
} finally {
  if (session) {
    try { await cmd('DELETE','') } catch(error) { console.warn('Session cleanup:',error.message) }
  }
  driver.kill()
  if (nativeApp && nativeApp.exitCode === null) nativeApp.kill()
}
