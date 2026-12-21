// Actual Disc App and controls in sandboxed Chromium. Native substitutes are limited
// to fixture Steam transport, PNG validation, and Save/export destinations.
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { chromium } from 'playwright'
import { BinaryBitmap, Code128Reader, HybridBinarizer, QRCodeReader, RGBLuminanceSource } from '@zxing/library'
import { createServer } from 'vite'
import { exerciseGuidedStart, exerciseGuidedCancellation } from './testing/guidedStartChecks.mjs'
import { makeDiscSteamPngFixtures } from './testing/discSteamPngFixtures.mjs'
import { decodePngRgba } from '../../scripts/text-editor-smoke-png.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const route = '/__disc-steam-366'
const entryURL = '/__disc-steam-366-entry.mjs'
const entryModule = '\0sbls-366-mounted-entry'
const steamModule = '\0sbls-366-steam-transport'
const pngProbeModule = '\0sbls-366-observe-png'
const saveProbeModule = '\0sbls-366-observe-save'
const legacyCaptureModule = '\0sbls-372-observe-legacy-capture'
const discCaptureModule = '\0sbls-372-observe-disc-capture'
function observeCapture(module, name) {
  return `
export * from '${module}'
import { ${name} as capture } from '${module}'
window.discLegacyCaptureCount ??= 0
export function ${name}(input) {
  window.discLegacyCaptureCount++
  return capture(input)
}`
}
const pngProbe = `
export * from '/src/app/appPngExportInputs.ts'
import { createDiscPngExportInput as real } from '/src/app/appPngExportInputs.ts'
export function createDiscPngExportInput(input) {
  const captured = real(input)
  window.noteDiscCommandCapture('export.png', {
    title: captured.exportInput.discTextLayout?.title,
    legal: captured.exportInput.discTextLayout?.copyright,
    rating: captured.exportInput.projectRatingBadge?.layout,
    uskRating: captured.exportInput.projectRatingBadge?.uskBadge?.layout,
    settings: captured.exportInput.discTextSettings,
  })
  return captured
}`
const saveProbe = `
export * from '/src/lifecycle/projectSession.ts'
import { projectPinnedDiscSave as real } from '/src/lifecycle/projectSession.ts'
export function projectPinnedDiscSave(pin) {
  const p = real(pin)
  window.noteDiscCommandCapture('project.save', {
    title: p.discText?.layout?.title, legal: p.discText?.layout?.copyright, rating: p.ratingBadge?.layout,
    uskRating: p.ratingBadge?.uskBadge?.layout, settings: p.discText?.settings,
  }, pin.revision)
  return p
}`
const entry = await readFile(new URL('./testing/discSteamMountedFixture.mjs', import.meta.url), 'utf8')
const retiredAppId = 920010001
const incomingAppId = 920010002
const uskAppId = 920010003
const legal = 'Fixture Game © Fixture Studio. Fixture Game is a trademark of Fixture Studio. All rights reserved.'
const { older, newer, wide } = makeDiscSteamPngFixtures(retiredAppId, incomingAppId)
const imageValidationModule = '\0sbls-366-fixture-image-validation'
const titleArtworkProbeModule = '\0sbls-366-observe-title-artwork'
const imageValidationProbe = `
const fixtures = ${JSON.stringify([older, newer, wide].map(({ id, width, height, dataUrl }) => ({ id, width, height, dataUrl })))}
const calls = []
window.readDiscSteamImageValidation = () => [...calls]
export async function invoke(command, data) {
  if (command !== 'validate_imported_image_asset' || !(data instanceof Uint8Array))
    throw Error('Unexpected fixture image validation request')
  const fixture = fixtures.find(candidate => {
    const expected = new TextEncoder().encode(candidate.dataUrl)
    return data.length === expected.length && data.every((byte, i) => byte === expected[i])
  })
  if (!fixture || calls.includes(fixture.id))
    throw Error('Unknown or duplicate canonical fixture PNG')
  calls.push(fixture.id)
  if (window.screenshotValidationGate) await window.screenshotValidationGate
  return { status: 'success', mimeType: 'image/png', width: fixture.width, height: fixture.height }
}`
const titleArtworkProbe = `
export * from '/src/steam/steamTitleArtworkImport.ts'
import { createSteamTitleArtworkImport as real } from '/src/steam/steamTitleArtworkImport.ts'
const completed = []
window.readDiscSteamArtworkPreparation = () => [...completed]
export function createSteamTitleArtworkImport(game, ...args) {
  const pending = real(game, ...args)
  // Observe the existing decode/bounds result; return the same Promise.
  void pending.then(result => {
    const size = result.titleArtwork.imageSize
    completed.push({ id: game.appId, status: result.status, width: size?.width,
      height: size?.height, bounds: size?.contentBounds })
  }, () => completed.push({ id: game.appId, status: 'rejected' }))
  return pending
}`
const syntheticTransport = `
const testGames = new Map(${JSON.stringify([[retiredAppId, 'Retired Fixture Game'], [incomingAppId, 'Incoming Fixture Game'], [uskAppId, 'USK Fixture Game']])})
const fixturePngBytes = new Map(${JSON.stringify([older, newer].map(({ id, bytes }) => [id, bytes]))})
const pending = new Map()
let requested = 0
let searches = 0
const legal = ${JSON.stringify(legal)}
function expectApp(id) {
  if (!testGames.has(id)) throw Error('Unknown synthetic app ID')
  return testGames.get(id)
}
export async function invoke(command, args) {
  switch (command) {
    case 'search_steam_store': {
      searches++
      if (args.term === 'quoted fixture') {
        const id = ${incomingAppId}
        testGames.set(id, 'A &quot;quoted&quot; game')
        return JSON.stringify({ items: [{ id, name: expectApp(id) }] })
      }
      const id = Number(args.term)
      return JSON.stringify({ items: [{ id, name: expectApp(id) }] })
    }
    case 'fetch_steam_app_details': {
      const name = expectApp(args.appid)
      return JSON.stringify({ [args.appid]: { success:true, data: {
        name, developers:['Fixture Studio'], publishers:['Fixture Publisher'],
        release_date:{ date:'2001-02-03' },
        platforms:{ windows:true, linux:true, mac:false },
        ratings:args.appid === ${uskAppId} ? { usk:{ rating:'16' } } : { esrb:{ rating:'m', descriptors:'Violence' } },
        short_description:name.includes('&quot;') ? 'A &quot;quoted&quot; description &amp; more' : undefined,
        legal_notice:legal,
      } } })
    }
    case 'fetch_steam_store_items': expectApp(args.appid); return '{"response":{"store_items":[]}}'
    case 'find_steam_library_cache_assets': expectApp(args.appid); return []
    case 'download_steam_artwork': {
      const url = new URL(args.url)
      const pieces = url.pathname.split('/')
      if (url.origin !== 'https://cdn.akamai.steamstatic.com' || url.search || url.hash ||
          pieces.length !== 5 || pieces[1] !== 'steam' || pieces[2] !== 'apps' || pieces[4] !== 'logo.png')
        throw Error('Unexpected synthetic logo URL')
      const id = Number(pieces[3])
      expectApp(id)
      if (pending.has(id)) throw Error('Duplicate synthetic logo request')
      requested++
      return new Promise((resolve,reject) => pending.set(id,{ resolve, reject }))
    }
    default: throw Error('Unexpected Steam fixture transport command')
  }
}
window.discSteamTransportFixture = Object.freeze({
  pending: id => pending.has(id),
  requested: () => requested,
  searches: () => searches,
  rejectLogo(id) {
    const request = pending.get(id)
    if (!request) throw Error('Expected a requested synthetic logo')
    pending.delete(id)
    request.reject(new Error('Synthetic logo unavailable'))
  },
  resolveLogo(id) {
    const request = pending.get(id)
    const bytes = fixturePngBytes.get(id)
    if (!request || !bytes) throw Error('Expected a requested fixture PNG')
    pending.delete(id)
    request.resolve(Uint8Array.from([...bytes, 0, ...new TextEncoder().encode('image/png')]).buffer)
  },
})
`
const fixtureOutputCoreModule = '\0sbls-history-output-core'
const fixtureOutputDialogModule = '\0sbls-history-output-dialog'
const fixtureOutputCore = `
import { invoke as realInvoke } from '@tauri-apps/api/core'
export function invoke(command, body, options) {
  return window.captureDiscHistoryOutput(command, body) ?? realInvoke(command, body, options)
}
`
const fixtureOutputDialog = `
import { save as realSave, confirm as realConfirm, open } from '@tauri-apps/plugin-dialog'
export { open }
export async function save(options) {
  return window.discHistoryFixtureDialog(options) ?? realSave(options)
}
export async function confirm(...args) {
  return window.discHistoryFixtureMayConfirm() ? true : realConfirm(...args)
}
`
const fixtureHtml = `<!doctype html><html><head></head><body><div id="root"></div><script type="module" src="${entryURL}"></script></body></html>`

let server, browser, cacheDir, origin

test.before(async () => {
  cacheDir = await mkdtemp(join(tmpdir(), 'sbls-disc-steam-366-'))
  server = await createServer({
    root, cacheDir, logLevel: 'error',
    optimizeDeps: { include: ['react', 'react-dom', 'react-dom/client'],
      exclude: ['@tauri-apps/api/core'] },
    server: { host: '127.0.0.1', port: 0, strictPort: false },
    plugins: [{
      name: 'private-366-mounted',
      enforce: 'pre',
      configureServer(vite) {
        vite.middlewares.use(async (request, response, next) => {
          if (request.url !== route) return next()
          try {
            const html = await vite.transformIndexHtml(route, fixtureHtml)
            response.setHeader('Content-Type', 'text/html')
            response.end(html)
          } catch (error) { next(error) }
        })
      },
      resolveId(id, importer) {
        if (id === '../export/exportPng.ts' && importer?.endsWith('/discText/readability.ts')) return '\0readability-probe'
        if (id === entryURL) return entryModule
        const caller = importer?.replaceAll('\\', '/')
        if (id === '@tauri-apps/api/core' && (caller?.endsWith('/src/tauri/projectPackageWrite.ts') ||
            caller?.endsWith('/src/tauri/pngFile.ts'))) return fixtureOutputCoreModule
        if (id === '@tauri-apps/plugin-dialog' && caller?.endsWith('/src/app/App.tsx')) return fixtureOutputDialogModule
        if (id === '@tauri-apps/api/core' && (caller?.endsWith('/src/steam/steamApi.ts') ||
            caller?.endsWith('/src/tauri/artworkResponse.ts'))) return steamModule
        if (id === '@tauri-apps/api/core' && caller?.endsWith('/src/tauri/importedImageValidation.ts')) return imageValidationModule
        if (id === '../steam/steamTitleArtworkImport' && caller?.endsWith('/src/hooks/useTitleArtwork.ts')) return titleArtworkProbeModule
        if (caller?.endsWith('/src/app/App.tsx')) {
          if (id === './appProjectSave') return legacyCaptureModule
          if (id === '../project/createProjectSnapshot.ts') return discCaptureModule
        }
        if (id === './appPngExportInputs' && caller?.endsWith('/src/app/App.tsx')) return pngProbeModule
        if (id === '../lifecycle/projectSession.ts' && caller?.endsWith('/src/app/appProjectSaveCommand.ts')) return saveProbeModule
      },
      load(id) {
        if (id === fixtureOutputCoreModule) return fixtureOutputCore
        if (id === fixtureOutputDialogModule) return fixtureOutputDialog
        if (id === '\0readability-probe') return `
          import { renderDiscArtwork as render } from '/src/export/exportPng.ts'
          export async function renderDiscArtwork(input) {
            if (window.observeReadabilityInput) window.observeReadabilityInput(input)
            await window.delayArtworkSample?.()
            return render(input)
          }`
        if (id === entryModule) return entry
        if (id === steamModule) return syntheticTransport
        if (id === imageValidationModule) return imageValidationProbe
        if (id === titleArtworkProbeModule) return titleArtworkProbe
        if (id === legacyCaptureModule) return observeCapture('/src/app/appProjectSave.ts', 'createLegacyProjectForWorkspace')
        if (id === discCaptureModule) return observeCapture('/src/project/createProjectSnapshot.ts', 'createDiscLegacyProjectProjection')
        if (id === pngProbeModule) return pngProbe
        if (id === saveProbeModule) return saveProbe
      },
    }],
  })
  await server.listen()
  const address = server.httpServer?.address()
  assert.equal(typeof address, 'object')
  origin = `http://127.0.0.1:${address.port}`
  browser = await chromium.launch({ headless: true, chromiumSandbox: true })
})
test.after(async () => {
  try { await browser?.close() }
  finally {
    try { await server?.close() }
    finally { if (cacheDir) await rm(cacheDir, { recursive: true, force: true }) }
  }
})

async function reveal(page, label) {
  const summary = page.getByText(label, { exact: true }).and(page.locator('details > summary > span'))
  assert.equal(await summary.count(), 1, `unique ${label} disclosure`)
  const details = summary.locator('xpath=../..')
  assert.equal(await details.count(), 1)
  if (!await details.evaluate(node => node.open)) await summary.click()
  assert.equal(await details.evaluate(node => node.open), true)
}
async function revealInspectorRole(page, label) {
  const heading = page.getByRole('heading', { name: label, exact: true, level: 2 })
  const summary = page.locator('details > summary').filter({ has: heading })
  assert.equal(await summary.count(), 1, `unique ${label} role disclosure`)
  const details = summary.locator('xpath=..')
  if (!await details.evaluate(node => node.open)) await summary.click()
  assert.equal(await details.evaluate(node => node.open), true)
}
async function requireInspectorSection(page, label) {
  const section = page.getByRole('region', { name: label, exact: true })
  assert.equal(await section.count(), 1, `unique ${label} inspector section`)
  await section.waitFor({ state: 'visible' })
}
const receipt = page => page.evaluate(() => window.readDiscSteamReceipt())
const drain = page => page.evaluate(() =>
  new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
async function start(page, id) {
  await page.getByLabel('Steam search', { exact: true }).fill(String(id))
  await page.getByRole('button', { name: 'Search Steam', exact: true }).click()
  await page.getByRole('button', { name: new RegExp(`App ID ${id}`) }).click()
  await page.waitForFunction(appId => window.discSteamTransportFixture.pending(appId), id)
}
const rejectLogo = (page, id) => page.evaluate(
  appId => window.discSteamTransportFixture.rejectLogo(appId), id)

test('real Disc preset applies layout without changing a selected PEGI/USK rating', { timeout: 60_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.route('**/*', request => {
      const url = request.request().url()
      return url.startsWith(origin + '/') || url.startsWith('data:') || url.startsWith('blob:')
        ? request.continue() : request.abort('blockedbyclient')
    })
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await revealInspectorRole(page, 'Game Info Logos')
    await requireInspectorSection(page, 'Rating badge')
    await page.getByLabel('Show rating badge', { exact: true }).check()
    await page.getByLabel('Rating system', { exact: true }).and(page.locator('#branding-rating-system')).selectOption('PEGI')
    await page.getByLabel('Rating value', { exact: true }).and(page.locator('#branding-rating-value')).selectOption('12')
    await page.getByLabel('Show additional USK badge', { exact: true }).check()
    const uskValue = page.getByLabel('USK rating value', { exact: true })
    await uskValue.selectOption('16')
    await page.waitForFunction(() => window.readDiscSteamReceipt().revisions.at(-1)?.usk?.value === '16')
    await reveal(page, 'Layout Presets')
    await page.getByLabel('Preset', { exact: true }).selectOption('centered-logo-archive')
    const before = (await receipt(page)).revisions.at(-1)
    await page.getByRole('button', { name: 'Apply preset', exact: true }).click()
    await page.waitForFunction(revision => window.readDiscSteamReceipt().revisions.at(-1)?.revision > revision, before.revision)
    await drain(page)
    const after = (await receipt(page)).revisions.at(-1)
    assert.equal(after.revision, before.revision + 1)
    assert.equal(after.metadata.ratingSystem, 'PEGI')
    assert.equal(after.metadata.ratingValue, '12')
    assert.deepEqual(after.usk, { enabled: true, value: '16' })
    assert.notDeepEqual(after.ratingLayout, before.ratingLayout)
    await revealInspectorRole(page, 'Game Info Logos')
    await requireInspectorSection(page, 'Rating badge')
    assert.equal(await uskValue.inputValue(), '16')
  } finally { await page.close() }
})

test('real Disc suggested USK and manual USK edits retain PEGI and publish whole revisions', { timeout: 90_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.route('**/*', request => {
      const url = request.request().url()
      return url.startsWith(origin + '/') || url.startsWith('data:') || url.startsWith('blob:')
        ? request.continue() : request.abort('blockedbyclient')
    })
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await reveal(page, 'Game')
    await start(page, uskAppId)
    await rejectLogo(page, uskAppId)
    await page.waitForFunction(appId => window.readDiscSteamReceipt().revisions.at(-1)?.game.appId === appId, uskAppId)
    await reveal(page, 'Additional metadata')
    await page.locator('#game-metadata-rating-system').selectOption('PEGI')
    await page.getByRole('button', { name: 'Find rating/legal candidates' }).click()
    const suggested = page.getByRole('button', { name: 'Use USK 16', exact: true })
    await suggested.waitFor()
    await drain(page)
    const before = (await receipt(page)).revisions.at(-1)
    assert.equal(before.metadata.ratingSystem, 'PEGI')
    assert.equal(before.rating, false)
    assert.equal(before.usk.enabled, false)
    await page.evaluate(() => window.armDiscStaleRatingReplay())
    await suggested.click()
    await page.waitForFunction(() => window.readDiscSteamReceipt().revisions.at(-1)?.usk.value === '16')
    await drain(page)
    const accepted = (await receipt(page)).revisions.at(-1)
    assert.equal(accepted.revision, before.revision + 1)
    assert.deepEqual(await page.evaluate(() => window.readDiscStaleRatingReplay()), {
      projected: 'no-op', full: 'no-op',
    }, 'neither old projection may publish after the genuine Apply')
    assert.equal(accepted.metadata.ratingValue, before.metadata.ratingValue)
    assert.equal(accepted.metadata.ratingSystem, 'PEGI')
    assert.equal(accepted.rating, true)
    assert.deepEqual(accepted.usk, { enabled: true, value: '16' })
    await revealInspectorRole(page, 'Game Info Logos')
    await requireInspectorSection(page, 'Rating badge')
    await page.getByLabel('USK rating value', { exact: true }).selectOption('0')
    await page.waitForFunction(() => window.readDiscSteamReceipt().revisions.at(-1)?.usk.value === '0')
    await drain(page)
    const edited = (await receipt(page)).revisions.at(-1)
    assert.equal(edited.revision, accepted.revision + 1)
    assert.deepEqual(edited.ratingLayout, accepted.ratingLayout)
    assert.deepEqual(edited.usk, { enabled: true, value: '0' })
    const toggle = page.getByRole('checkbox', { name: 'Show additional USK badge', exact: true })
    await toggle.uncheck()
    await page.waitForFunction(() => window.readDiscSteamReceipt().revisions.at(-1)?.usk.enabled === false)
    await drain(page)
    const disabled = (await receipt(page)).revisions.at(-1)
    assert.equal(disabled.revision, edited.revision + 1)
    assert.deepEqual(disabled.usk, { enabled: false, value: '0' })
    assert.equal(disabled.rating, true, 'supplemental toggle leaves primary rating enabled')
    await toggle.check()
    await page.waitForFunction(() => window.readDiscSteamReceipt().revisions.at(-1)?.usk.enabled === true)
    await drain(page)
    const restored = (await receipt(page)).revisions.at(-1)
    assert.equal(restored.revision, disabled.revision + 1)
    assert.deepEqual(restored.usk, edited.usk, 'toggle restores the deliberately chosen value')

  } finally { await page.close() }
})

test('real Disc App: deferred Steam edit fence, one complete revision, Save and PNG requests', { timeout: 90_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  const pageErrors = [], unexpectedOrigins = []
  page.on('pageerror', error => pageErrors.push(error.message))
  // Prevent fixture metadata from ever causing live outbound resource requests.
  await page.route('**/*', request => {
    const url = request.request().url()
    if (url.startsWith(origin + '/') || url.startsWith('data:') || url.startsWith('blob:'))
      return request.continue()
    const external = new URL(url)
    // A browser may enqueue lazy picker thumbnail requests from synthesized
    // Steam URLs. Abort them too, without confusing them with a live IPC call.
    const knownBlockedThumbnail = request.request().resourceType() === 'image' &&
      external.origin === 'https://cdn.akamai.steamstatic.com' &&
      [retiredAppId, incomingAppId].some(id => external.pathname.startsWith(`/steam/apps/${id}/`))
    if (!knownBlockedThumbnail) unexpectedOrigins.push(external.origin)
    return request.abort('blockedbyclient')
  })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await reveal(page, 'Layout Presets')
    await page.getByLabel('Preset', { exact: true }).selectOption('classic-top-title')
    await page.getByRole('button', { name: 'Apply preset', exact: true }).click()
    await page.waitForFunction(() => window.readDiscSteamReceipt().revisions.at(-1)?.guided.id ===
      'disc:guided-layout:classic-top-title')
    await reveal(page, 'Game')
    await reveal(page, 'Additional metadata')

    const subtitle = 'Keep this separate, deliberate edit'
    await start(page, retiredAppId)
    await page.getByRole('textbox', { name: 'Subtitle / edition', exact: true }).fill(subtitle)
    await page.waitForFunction(value => window.readDiscSteamReceipt().revisions.at(-1)?.metadata.subtitle === value, subtitle)
    const editRevision = (await receipt(page)).revisions.at(-1).revision
    await rejectLogo(page, retiredAppId)
    await drain(page)
    assert.equal(await page.getByRole('textbox', { name: 'Subtitle / edition', exact: true }).inputValue(), subtitle)
    assert.equal((await receipt(page)).revisions.at(-1).revision, editRevision)

    await start(page, incomingAppId)
    await rejectLogo(page, incomingAppId)
    await page.waitForFunction(id => window.readDiscSteamReceipt().revisions.some(event => event.game.appId === id), incomingAppId)
    await drain(page)
    const observed = await receipt(page)
    assert.equal(await page.evaluate(() => window.discSteamTransportFixture.requested()), 2)
    assert.equal(observed.overflow, false)
    assert.ok(!observed.revisions.some(event => event.game.appId === retiredAppId), 'retired request did not publish')
    const accepted = observed.revisions.filter(event => event.revision > editRevision)
    assert.equal(accepted.length, 1, 'fresh import must publish one complete document revision')
    const [r] = accepted
    assert.deepEqual(r.game, { manualTitle: 'Incoming Fixture Game', appId: incomingAppId })
    assert.equal(r.title, 'Incoming Fixture Game')
    assert.equal(r.metadata.title, 'Incoming Fixture Game')
    assert.equal(r.metadata.legacyAppId, String(incomingAppId))
    assert.equal(r.metadata.subtitle, subtitle, 'disjoint authored Subtitle survives')
    assert.equal(r.metadata.publisher, 'Fixture Publisher')
    assert.equal(r.metadata.developer, 'Fixture Studio')
    assert.equal(r.metadata.legal, legal)
    assert.deepEqual(r.artwork, { hasActive:false, hasDefault:false }, 'unavailable native artwork is not invented')
    assert.equal(r.rating, true)
    assert.equal(r.metadata.ratingSystem, 'ESRB')
    assert.equal(r.metadata.ratingValue, 'M')
    assert.deepEqual(r.platform, { source:'steam-appdetails', values:['windows','linux'] })
    assert.equal(r.text.appId, String(incomingAppId))
    assert.equal(r.text.legalEnabled, true)
    assert.equal(r.text.copyrightSource, 'metadata')
    assert.ok(r.guided.completed.includes('disc:guided:operating-system-marks:group'))
    assert.ok(r.guided.completed.includes('disc:guided:rating-badge:primary'))
    assert.ok(r.guided.completed.includes('disc:guided:legal-text:copyright'))

    await reveal(page, 'Project File')
    for (const [label, command] of [['Save Project', 'project.save'], ['Export PNG', 'export.png']]) {
      await page.getByRole('button', { name: label, exact: true }).click()
      await page.waitForFunction(boundary => window.readDiscSteamReceipt().commands.samples.some(sample =>
        sample.boundary === boundary), command)
      const after = await receipt(page)
      const terminal = after.commands.samples.filter(sample => sample.boundary === command)
      assert.equal(terminal.length, 1, 'one real App request enters the command owner')
      assert.notEqual(terminal[0].outcome, 'not-executed')
      assert.notEqual(terminal[0].outcome, 'success', 'ordinary Chromium cannot perform real Tauri dialogs or write')
      assert.equal(after.revisions.at(-1).revision, r.revision, 'failed native boundary did not advance document')
    }
    const final = await receipt(page)
    assert.ok(final.scopes.some(event => event.revision === r.revision &&
      event.activeScopes.includes('dialog.project-file')), 'real Save acquired project-file scope at accepted revision')
    assert.ok(final.scopes.some(event => event.revision === r.revision &&
      event.activeScopes.some(scope => scope === 'dialog.export-warning' || scope === 'dialog.export-destination')),
    'real export reached preflight/destination after capture')

    await reveal(page, 'Layout Presets')
    const saveLayout = page.getByRole('button', { name: 'Save current layout as preset' })
    await saveLayout.click()
    await page.locator('#disc-preset-name').fill('Untitled preset 7')
    await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click()
    await page.getByRole('dialog').waitFor({ state: 'detached' })
    assert.match(await page.locator('#disc-layout-preset').inputValue(), /^user:disc-preset:/)
    await saveLayout.click()
    assert.equal(await page.locator('#disc-preset-name').inputValue(), 'Untitled preset 8')
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
    await page.locator('[data-smoke-id="disc-layout-preset-apply"]').click()
    await drain(page)
    const applied = (await receipt(page)).revisions.at(-1)
    assert.equal(applied.metadata.legal, legal)
    assert.equal(applied.text.legalEnabled, true)
    assert.equal(applied.text.copyrightSource, 'metadata')
    assert.equal(await page.locator('[data-guided-slot-id="named:text:copyright:0"]').count(), 0)
    assert.deepEqual(pageErrors, [])
    assert.deepEqual(unexpectedOrigins, [], 'unexpected off-origin request was blocked')
  } catch (error) {
    if (pageErrors.length) throw new Error('Full App failed to mount/settle: ' + pageErrors.join('; '), { cause:error })
    throw error
  } finally { await page.close() }
})


test('Disc background setup highlights Show background image and leaves an empty slot unchecked', async () => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 701 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    const show = page.getByRole('checkbox', { name: 'Show background image', exact: true, includeHidden: true })
    await revealInspectorRole(page, 'Background Image')
    assert.equal(await show.isChecked(), false)
    await reveal(page, 'Layout Presets')
    await page.locator('#disc-layout-preset').selectOption('classic-top-title')
    await page.locator('[data-smoke-id="disc-layout-preset-apply"]').click()
    const guide = page.getByRole('button', { name: 'Background Image', exact: true })
    await guide.waitFor()
    const before = (await receipt(page)).revisions.at(-1).revision
    await guide.click()
    await page.getByRole('menuitem', { name: 'Set up Background Image', exact: true }).click()
    await drain(page)
    assert.ok(await show.evaluate(input => {
      const label = input.labels[0]
      const box = label.getBoundingClientRect()
      const sidebar = label.closest('aside').getBoundingClientRect()
      return document.activeElement === input && label.getAnimations().length > 0 &&
        box.top >= sidebar.top && box.bottom <= sidebar.bottom &&
        label.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2))
    }), 'the checkbox and its pulsing label must be visible together')
    assert.equal(await show.isDisabled(), true)
    await page.keyboard.press('Space')
    assert.equal(await show.isChecked(), false)
    assert.equal((await receipt(page)).revisions.at(-1).revision, before)
    assert.ok(await guide.isVisible())

    await page.locator('#background-upload').setInputFiles({
      name: 'background.png', mimeType: 'image/png', buffer: Buffer.from(newer.bytes),
    })
    await guide.waitFor({ state: 'detached', timeout: 5000 })
    assert.ok(await show.isEnabled())
    assert.ok(await show.isChecked())
    await show.uncheck()
    assert.equal(await show.isChecked(), false)
    await show.check()
    assert.ok(await show.isChecked())
  } finally { await page.close() }
})

test('real Disc App: newer Steam PNG publishes active and remembered artwork; older successful PNG stays retired', { timeout: 90_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  const pageErrors = []
  page.on('pageerror', error => pageErrors.push(error.message))
  await page.route('**/*', request => {
    const url = request.request().url()
    return url.startsWith(origin + '/') || url.startsWith('data:') || url.startsWith('blob:')
      ? request.continue() : request.abort('blockedbyclient')
  })
  const resolveLogo = id => page.evaluate(appId => window.discSteamTransportFixture.resolveLogo(appId), id)
  const prepared = id => page.waitForFunction(appId =>
    window.readDiscSteamArtworkPreparation().some(result => result.id === appId), id)
  const requireDecoded = async fixture => {
    const outputs = await page.evaluate(() => window.readDiscSteamArtworkPreparation())
    assert.deepEqual(outputs.filter(result => result.id === fixture.id), [{
      id: fixture.id, status: 'seeded', width: fixture.width, height: fixture.height, bounds: fixture.bounds,
    }], 'actual Chromium decode and alpha inspection must succeed for the fixture')
  }
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await reveal(page, 'Layout Presets')
    await page.getByLabel('Preset', { exact: true }).selectOption('classic-top-title')
    await page.getByRole('button', { name: 'Apply preset', exact: true }).click()
    await page.waitForFunction(() => window.readDiscSteamReceipt().revisions.at(-1)?.guided.id ===
      'disc:guided-layout:classic-top-title')
    await reveal(page, 'Game')
    await reveal(page, 'Additional metadata')

    const subtitle = 'Keep this edit while Steam artwork is pending'
    const subtitleInput = page.getByRole('textbox', { name: 'Subtitle / edition', exact: true })
    await start(page, older.id)
    await subtitleInput.fill(subtitle)
    await page.waitForFunction(value => window.readDiscSteamReceipt().revisions.at(-1)?.metadata.subtitle === value,
      subtitle)
    const authored = (await receipt(page)).revisions.at(-1)
    await start(page, newer.id)
    assert.equal(await page.evaluate(id => window.discSteamTransportFixture.pending(id), older.id), true)
    await resolveLogo(newer.id)
    await prepared(newer.id)
    await requireDecoded(newer)
    await page.waitForFunction(id => window.readDiscSteamReceipt().revisions.at(-1)?.game.appId === id, newer.id)
    const accepted = (await receipt(page)).revisions.filter(event => event.revision > authored.revision)
    assert.equal(accepted.length, 1, 'fresh game and both art roles publish on one revision')
    const [r] = accepted
    assert.equal(r.revision, authored.revision + 1)
    assert.equal(r.title, 'Incoming Fixture Game')
    assert.deepEqual(r.game, { manualTitle: 'Incoming Fixture Game', appId: newer.id })
    assert.equal(r.metadata.subtitle, subtitle)
    assert.equal(r.metadata.legacyAppId, String(newer.id))
    assert.equal(r.metadata.legal, legal)
    assert.equal(r.metadata.ratingSystem, 'ESRB')
    assert.equal(r.metadata.ratingValue, 'M')
    assert.equal(r.rating, true)
    assert.deepEqual(r.platform, { source: 'steam-appdetails', values: ['windows','linux'] })
    assert.equal(r.text.appId, String(newer.id))
    assert.equal(r.text.copyrightSource, 'metadata')
    assert.ok(r.guided.completed.includes('disc:guided:game-title:primary'))
    assert.ok(r.guided.completed.includes('disc:guided:rating-badge:primary'))
    assert.ok(r.guided.completed.includes('disc:guided:legal-text:copyright'))
    assert.ok(r.guided.completed.includes('disc:guided:operating-system-marks:group'))
    const art = r.artworkData
    assert.equal(art.source, 'steam')
    assert.equal(art.enabled, true)
    const expectedLogo = {
      dataUrl: newer.dataUrl, width: newer.width, height: newer.height, bounds: newer.bounds, id: 'cdn-logo',
    }
    assert.deepEqual(art.active, expectedLogo)
    assert.deepEqual(art.remembered, expectedLogo)
    assert.deepEqual(await page.evaluate(() => window.readDiscSteamImageValidation()), [newer.id])

    await reveal(page, 'Project File')
    const save = page.getByRole('button', { name: 'Save Project', exact: true })
    const status = save.locator('xpath=../..').locator('p.hint')
    const acceptedStatus = await status.innerText()
    assert.match(acceptedStatus, /^Auto-applied .+ rating badge and curved copyright\/legal text\.$/, 'current import must reach visible success feedback')
    await resolveLogo(older.id)
    await prepared(older.id)
    await requireDecoded(older)
    // The observer only fires after real decode; the remaining import flow
    // is synchronous bookkeeping before its stale request check.
    await drain(page)
    const afterOlder = await receipt(page)
    assert.deepEqual(await page.evaluate(() => window.readDiscSteamImageValidation()), [newer.id, older.id])
    assert.equal(await page.evaluate(() => window.discSteamTransportFixture.requested()), 2)
    assert.equal(afterOlder.overflow, false)
    assert.ok(!afterOlder.revisions.some(event => event.game.appId === older.id ||
      event.artworkData.active.dataUrl === older.dataUrl || event.artworkData.remembered.dataUrl === older.dataUrl))
    assert.deepEqual(afterOlder.revisions.at(-1), r)
    assert.equal(await subtitleInput.inputValue(), subtitle)
    assert.equal(await status.innerText(), acceptedStatus, 'stale successful artwork cannot replace later feedback')

    for (const [button, command] of [[save, 'project.save'],
      [page.getByRole('button', { name: 'Export PNG', exact: true }), 'export.png']]) {
      await button.click()
      await page.waitForFunction(boundary => window.readDiscSteamReceipt().commands.samples.some(sample =>
        sample.boundary === boundary), command)
      const observed = await receipt(page)
      const terminal = observed.commands.samples.filter(sample => sample.boundary === command)
      assert.equal(terminal.length, 1)
      assert.notEqual(terminal[0].outcome, 'not-executed')
      assert.notEqual(terminal[0].outcome, 'success', 'no native output in browser')
      assert.deepEqual(observed.revisions.at(-1), r, 'request must not change accepted artwork or revision')
    }
    const final = await receipt(page)
    assert.ok(final.scopes.some(event => event.revision === r.revision &&
      event.activeScopes.includes('dialog.project-file')))
    assert.ok(final.scopes.some(event => event.revision === r.revision &&
      event.activeScopes.some(scope => scope === 'dialog.export-warning' || scope === 'dialog.export-destination')))
    assert.deepEqual(pageErrors, [])
  } catch (error) {
    if (pageErrors.length) throw new Error('Full App artwork case failed: ' + pageErrors.join('; '), { cause:error })
    throw error
  } finally { await page.close() }
})

// Reentry is a deterministic stress of the same registered commands, not a
// physical interaction or a claim that an ordinary user click runs in this stack.
for (const command of ['project.save', 'export.png']) {
  test('Disc preset accepted revision: reentrant ' + command + ' should capture matching persisted layout', { timeout: 60_000 }, async () => {
    const page = await browser.newPage()
    try {
      await page.route('**/*', request => {
        const url = request.request().url()
        return url.startsWith(origin + '/') || url.startsWith('data:') || url.startsWith('blob:')
          ? request.continue() : request.abort('blockedbyclient')
      })
      await page.goto(origin + route)
      await page.locator('[data-smoke-id="home-new-disc"]').click()
      await reveal(page, 'Layout Presets')
      await page.getByLabel('Preset', { exact: true }).selectOption('classic-top-title')
      await page.getByRole('button', { name: 'Apply preset', exact: true }).click()
      await page.waitForFunction(() => window.readDiscSteamReceipt().revisions.at(-1)?.guided.id ===
        'disc:guided-layout:classic-top-title')
      await drain(page)
      await page.getByLabel('Preset', { exact: true }).selectOption('centered-logo-archive')
      await page.evaluate(name => window.armDiscPresetReadback(name), command)
      await page.getByRole('button', { name: 'Apply preset', exact: true }).click()
      await page.waitForFunction(() => Boolean(window.readDiscPresetReadback()?.terminal))
      const trial = await page.evaluate(() => window.readDiscPresetReadback())
      assert.equal(trial.synchronousCapture, true, 'readout must happen within the document publication stack')
      assert.notDeepEqual(trial.accepted, trial.previous, 'actual preset must change inherited renderer input applicable to the race')
      assert.notEqual(trial.terminal, 'not-executed')
      assert.notEqual(trial.terminal, 'success', 'browser does not support native output')
      if (command === 'project.save') assert.equal(trial.capture.revision, trial.revision)
      assert.deepEqual(trial.capture.input, trial.accepted, command + ' must use accepted R, not previous mirrored layout')
      if (command === 'export.png') {
        await reveal(page, 'Project File')
        const exportButton = page.getByRole('button', { name: 'Export PNG', exact: true })
        const captureOrdinary = async () => {
          await drain(page)
          await page.evaluate(() => window.observeOrdinaryDiscExport())
          const before = (await receipt(page)).commands.samples.length
          await exportButton.click()
          await page.waitForFunction(previous => window.readDiscSteamReceipt().commands.samples.length === previous + 1,
            before)
          const observed = await page.evaluate(() => window.readDiscPresetReadback())
          assert.deepEqual(observed.capture.input, observed.accepted, 'ordinary settled export uses accepted layout')
          return observed
        }
        const ordinary = await captureOrdinary()
        assert.equal(ordinary.revision, trial.revision)
        assert.deepEqual(ordinary.capture.input, trial.capture.input)
        assert.equal(ordinary.capture.input.rating.enabled, false, 'retained disabled rating stays disabled')

        await reveal(page, 'Layout Presets')
        await page.getByLabel('Preset', { exact: true }).selectOption('classic-top-title')
        await page.getByRole('button', { name: 'Apply preset', exact: true }).click()
        await page.waitForFunction(() => window.readDiscSteamReceipt().revisions.at(-1)?.guided.id ===
          'disc:guided-layout:classic-top-title')
        const guided = await captureOrdinary()
        assert.ok(guided.revision > trial.revision)
        assert.equal(guided.capture.input.rating.enabled, false, 'Guided does not enable dormant rating')
      }
    } finally { await page.close() }
  })
}

test('mounted Disc history restores the real USK controls and acknowledges the committed render', { timeout: 90_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.route('**/*', request => {
      const url = request.request().url()
      return url.startsWith(origin + '/') || url.startsWith('data:') || url.startsWith('blob:')
        ? request.continue() : request.abort('blockedbyclient')
    })
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await reveal(page, 'Game')
    await start(page, uskAppId)
    await rejectLogo(page, uskAppId)
    await page.waitForFunction(appId => window.readDiscSteamReceipt().revisions.at(-1)?.game.appId === appId, uskAppId)
    await reveal(page, 'Additional metadata')
    await page.locator('#game-metadata-rating-system').selectOption('PEGI')
    await page.getByRole('button', { name: 'Find rating/legal candidates' }).click()
    const useUsk = page.getByRole('button', { name: 'Use USK 16', exact: true })
    await useUsk.waitFor()
    await drain(page)
    const before = (await receipt(page)).revisions.at(-1)
    await useUsk.click()
    await page.waitForFunction(() => window.readDiscSteamReceipt().revisions.at(-1)?.usk.value === '16')
    await drain(page)
    const edited = (await receipt(page)).revisions.at(-1)
    await revealInspectorRole(page, 'Game Info Logos')
    await requireInspectorSection(page, 'Rating badge')
    assert.equal(await page.getByLabel('USK rating value', { exact: true }).inputValue(), '16')
    const accepted = async (direction, revision) => {
      assert.equal(await page.evaluate(step => window.stepDiscHistoryDiagnostic(step), direction), 'committed')
      await page.waitForFunction(revision => {
        const state = window.readDiscHistoryDiagnostic()
        return state.revision === revision && !state.pending
      }, revision)
      return (await receipt(page)).revisions.at(-1)
    }
    const undone = await accepted('undo', edited.revision + 1)
    assert.deepEqual(undone.usk, before.usk)
    assert.deepEqual(undone.ratingLayout, before.ratingLayout)
    const redone = await accepted('redo', edited.revision + 2)
    assert.deepEqual(redone.usk, edited.usk)
    assert.deepEqual(redone.ratingLayout, edited.ratingLayout)
    assert.equal(await page.getByLabel('USK rating value', { exact: true }).inputValue(), '16')
  } finally { await page.close() }
})

test('mounted Guided Classic history restores fitted placeholder geometry and slot identity', { timeout: 90_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.route('**/*', request => {
      const url = request.request().url()
      return url.startsWith(origin + '/') || url.startsWith('data:') || url.startsWith('blob:')
        ? request.continue() : request.abort('blockedbyclient')
    })
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await reveal(page, 'Layout Presets')
    const preset = page.getByLabel('Preset', { exact: true })
    await drain(page)
    const before = (await receipt(page)).revisions.at(-1)
    const slots = page.locator('g[data-guided-slot-id] > .disc-guided-placeholder-shape')
    const geometry = () => slots.evaluateAll(items => items.map(node => ({
      id: node.parentElement.getAttribute('data-guided-slot-id'),
      x: node.getAttribute('x'), y: node.getAttribute('y'),
      width: node.getAttribute('width'), height: node.getAttribute('height'),
      rotation: node.getAttribute('transform'),
    })))
    assert.deepEqual(await geometry(), [])
    await preset.focus()
    await preset.press('ArrowDown')
    await drain(page)
    assert.equal(await preset.inputValue(), 'classic-top-title')
    const previewGeometry = await geometry()
    assert.ok(previewGeometry.length > 0)
    assert.equal(await page.evaluate(() => window.readDiscHistoryDiagnostic().revision), before.revision)
    await preset.press('Escape')
    await drain(page)
    assert.deepEqual(await geometry(), [])
    assert.equal(await preset.inputValue(), 'classic-top-title')
    await page.getByRole('button', { name: 'Apply preset', exact: true }).click()
    await page.waitForFunction(() => window.readDiscSteamReceipt().revisions.at(-1)?.guided.id ===
      'disc:guided-layout:classic-top-title')
    await slots.first().waitFor({ state: 'attached' })
    await drain(page)
    const applied = (await receipt(page)).revisions.at(-1)
    const appliedGeometry = await geometry()
    assert.deepEqual(appliedGeometry, previewGeometry)
    assert.ok(appliedGeometry.some(slot => slot.id === 'disc:guided:game-title:primary'))
    assert.equal(await preset.inputValue(), '', 'successful Apply clears the picker')
    await preset.selectOption('centered-logo-archive')
    assert.equal(await page.evaluate(() => window.readDiscHistoryDiagnostic().revision), applied.revision)
    const step = async (direction, revision) => {
      assert.equal(await page.evaluate(direction => window.stepDiscHistoryDiagnostic(direction), direction), 'committed')
      await page.waitForFunction(revision => {
        const state = window.readDiscHistoryDiagnostic()
        return state.revision === revision && !state.pending
      }, revision)
      return (await receipt(page)).revisions.at(-1)
    }
    const undone = await step('undo', applied.revision + 1)
    assert.deepEqual(undone.guided, before.guided)
    assert.deepEqual(undone.ratingLayout, before.ratingLayout)
    assert.deepEqual(await geometry(), [])
    // The local preset picker is UI state, not history content.
    assert.equal(await preset.inputValue(), 'centered-logo-archive')

    const redone = await step('redo', applied.revision + 2)
    assert.deepEqual(redone.guided, applied.guided)
    assert.deepEqual(redone.ratingLayout, applied.ratingLayout)
    assert.deepEqual(await geometry(), appliedGeometry)
    assert.equal(await preset.inputValue(), 'centered-logo-archive')
    assert.equal(await page.evaluate(() => window.readDiscLegacyWrites()), 0,
      'Guided preset and history render from committed revisions')
  } finally { await page.close() }
})

for (const kind of ['disc', 'case']) {
  test('Guided Start and direct Home routes for ' + kind, { timeout: 90_000 }, async () => {
    await exerciseGuidedStart({ browser, url: origin + route, kind, image: newer, firstImage: older, reveal, captureProjectAndPng, drain })
  })
}
test('Guided Start cancellation protects retained history and never replays a handoff', { timeout: 60_000 }, async () => {
  await exerciseGuidedCancellation({ browser, url: origin + route, image: newer, reveal, drain })
})

async function captureProjectAndPng(page, label, retainPngBytes = false) {
  await page.evaluate(args => window.armDiscHistoryOutput(...args), [label, retainPngBytes])
  await page.getByRole('button', { name: 'Save Project', exact: true }).click()
  await page.waitForFunction(label => !!window.readDiscHistoryOutput(label)?.project, label)
  await page.getByRole('button', { name: 'Export PNG', exact: true }).click()
  await page.waitForFunction(label => !!window.readDiscHistoryOutput(label)?.png, label)
  await drain(page)
  return page.evaluate(label => {
    window.finishDiscHistoryOutput(label)
    return window.readDiscHistoryOutput(label)
  }, label)
}

test('custom Disc dimensions keep rejected input transient and export the accepted geometry through history', { timeout: 120_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await reveal(page, 'Template')
    await reveal(page, 'Project File')
    const type = page.getByLabel('Disc type', { exact: true })
    await type.selectOption('custom')
    const outer = page.locator('#disc-custom-outerDiameterMm')
    const initial = await outer.inputValue()
    const before = await captureProjectAndPng(page, 'before')
    const read = () => page.evaluate(() => ({ history: window.readDiscHistoryDiagnostic(), captures: window.discLegacyCaptureCount }))
    const previous = await read()
    await outer.fill('')
    await drain(page)
    assert.equal(await outer.getAttribute('aria-invalid'), 'true')
    assert.deepEqual(await read(), previous)
    const review = page.getByRole('region', { name: 'Review disc placement changes' })
    await outer.fill('125.5')
    await review.waitFor()
    assert.deepEqual(await read(), previous)
    await review.getByRole('button', { name: 'Cancel' }).click()
    assert.deepEqual(await read(), previous)
    assert.equal(await outer.inputValue(), initial)
    await outer.fill('125.5')
    await review.getByRole('button', { name: 'Apply' }).click()
    await drain(page)
    const changed = await read()
    assert.equal(changed.history.revision, previous.history.revision + 1)
    assert.equal(changed.history.past, previous.history.past + 1)
    const applied = await captureProjectAndPng(page, 'applied')
    assert.equal(applied.project.project.template.customDimensions.outerDiameterMm, 125.5)
    // 125.5 mm at 300 DPI plus the established three-pixel outline on either side.
    assert.equal(applied.png.width, 1488)
    assert.equal(applied.png.height, applied.png.width)
    assert.notEqual(applied.png.pixels, before.png.pixels)
    for (const [direction, value, expected] of [['undo', initial, before], ['redo', '125.5', applied]]) {
      if (direction === 'undo') {
        await page.getByRole('button', { name: 'Restore previous layout' }).click()
      } else {
        assert.equal(await page.evaluate(d => window.stepDiscHistoryDiagnostic(d), direction), 'committed')
      }
      await page.waitForFunction(() => !window.readDiscHistoryDiagnostic().pending)
      assert.equal(await outer.inputValue(), value)
      const output = await captureProjectAndPng(page, direction)
      assert.deepEqual(output.project, expected.project)
      assert.equal(output.png.pixels, expected.png.pixels)
    }
    await type.selectOption('stickyLabelDisc')
    assert.equal(await page.getByLabel('Disc dimensions').locator('dd').first().textContent(), '117 mm')
    assert.equal(await review.count(), 0)
    await outer.waitFor({ state: 'detached' })
    await type.selectOption('custom')
    assert.equal(await review.count(), 0)
    assert.equal(await outer.inputValue(), '125.5')
  } finally { await page.close() }
})

test('geometry-only edits commit directly; changed content retires a review and its one-step Restore', async () => {
  const page = await browser.newPage()
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await reveal(page, 'Template')
    await reveal(page, 'Export Options')
    const type = page.getByLabel('Disc type', { exact: true })
    const review = page.getByRole('region', { name: 'Review disc placement changes' })
    const restore = page.getByRole('button', { name: 'Restore previous layout' })
    const history = () => page.evaluate(() => window.readDiscHistoryDiagnostic())
    const initial = await history()
    await type.selectOption('custom')
    const outer = page.locator('#disc-custom-outerDiameterMm')
    await outer.waitFor()
    assert.equal(await review.count(), 0)
    assert.equal((await history()).revision, initial.revision + 1)
    const centerHole = page.locator('#disc-custom-physicalCenterHoleDiameterMm')
    await centerHole.fill('16')
    await drain(page)
    assert.equal(await review.count(), 0)
    assert.equal((await history()).revision, initial.revision + 2)
    const previous = await history()
    await outer.fill('125.5')
    await review.waitFor()
    assert.deepEqual(await history(), previous)
    const guide = page.getByLabel('Safe zone guide', { exact: true })
    await guide.check()
    await review.waitFor({ state: 'detached' })
    assert.equal(await outer.inputValue(), '120')
    assert.equal((await history()).revision, previous.revision + 1)
    await outer.fill('125.5')
    await review.getByRole('button', { name: 'Apply' }).click()
    await restore.waitFor()
    await guide.uncheck()
    await restore.waitFor({ state: 'detached' })
    assert.equal(await outer.inputValue(), '125.5')
    assert.equal((await history()).revision, previous.revision + 3)
  } finally { await page.close() }
})

test('Disc custom rating upload started before Save As is adopted by the same content revision', { timeout: 90_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await revealInspectorRole(page, 'Game Info Logos')
    await requireInspectorSection(page, 'Rating badge')
    await page.getByLabel('Show rating badge', { exact: true }).check()
    await page.locator('#rating-badge-source').selectOption('custom')
    await reveal(page, 'Project File')
    const before = await page.evaluate(() => window.readDiscHistoryDiagnostic())
    await page.evaluate(() => { window.screenshotValidationGate = new Promise(resolve => { window.releaseScreenshotValidation = resolve }) })
    await page.locator('#rating-badge-upload').setInputFiles({ name: 'rating-fixture.png', mimeType: 'image/png', buffer: Buffer.from(newer.bytes) })
    await page.waitForFunction(() => window.readDiscSteamImageValidation().length === 1)
    await page.evaluate(() => window.armDiscHistoryOutput('before'))
    await page.getByRole('button', { name: 'Save Project', exact: true }).click()
    await page.waitForFunction(() => Boolean(window.readDiscHistoryDiagnostic().path) && !window.readDiscHistoryDiagnostic().dirty)
    const saved = await page.evaluate(() => window.readDiscHistoryDiagnostic())
    assert.equal(saved.revision, before.revision)
    await page.evaluate(() => window.releaseScreenshotValidation())
    await page.waitForFunction(url => window.readDiscHistoryProject().ratingBadge.customImageDataUrl === url, newer.dataUrl, { timeout: 6000 })
    const result = await page.evaluate(() => ({ state: window.readDiscHistoryDiagnostic(), badge: window.readDiscHistoryProject().ratingBadge }))
    assert.equal(result.badge.customImageDataUrl, newer.dataUrl)
    assert.deepEqual(result.badge.customImageSize.contentBounds, newer.bounds)
    assert.equal(result.state.revision, saved.revision + 1)
    assert.equal(result.state.path, saved.path)
    assert.equal(result.state.dirty, true)
  } finally { await page.close() }
})

const gestureSlots = {
  company: ['logoAssets'], repeatLogo: ['logoAssets', 'additionalDeveloperLogos', 0],
  technical: ['technicalMarks', 'assets', 'audio'], title: ['titleArtwork'],
  platform: ['platformMarks', 'assets', 'pc'], media: ['mediaMark'], rating: ['ratingBadge'], usk: ['ratingBadge', 'uskBadge'],
  additional: ['additionalArtwork', 'elements', 0],
}
function gestureRange(target, axis) {
  if (target === 'company' || target === 'repeatLogo') return '#' + (target === 'company' ? 'developer-logo-' : 'developer-additional-logo-1-') + axis
  if (target === 'rating' || target === 'usk') return '#' + (target === 'usk' ? 'usk-' : '') + 'rating-badge-' + axis
  if (target === 'platform') return '#platform-mark-' + axis + '-pc'
  if (target === 'technical') return '#technical-mark-' + axis + '-audio'
  return 'input[type="range"][id$="-' + axis + '"]'
}
async function readGestureState(page, path) {
  return page.evaluate(path => {
    const { revision, past } = window.readDiscHistoryDiagnostic()
    return { revision, past, slot: path.reduce((value, key) => value[key], window.readDiscHistoryProject()) }
  }, path)
}

async function openDiscArtworkGestureTarget(page, kind, artwork = newer) {
  if (kind === 'company' || kind === 'repeatLogo') {
    await revealInspectorRole(page, 'Company Logos')
    await requireInspectorSection(page, 'Developer / publisher logos')
    await page.getByLabel('Show developer logo', { exact: true }).check()
    const card = page.locator('.logo-asset-card').filter({ has: page.locator('#developer-logo-upload') })
    const repeated = kind === 'repeatLogo'
    if (repeated) {
      await card.getByRole('button', { name: 'Add additional logo', exact: true }).click()
      const details = page.locator('#developer-additional-logo-1-label').locator('xpath=ancestor::details[1]')
      if (!await details.evaluate(node => node.open)) await details.locator(':scope > summary').click()
    }
    await card.locator(repeated ? '#developer-additional-logo-1' : '#developer-logo-upload').setInputFiles({
      name: 'studio.png', mimeType: 'image/png', buffer: Buffer.from(newer.bytes),
    })
    await page.waitForFunction(({ repeated, url }) => {
      const logos = window.readDiscHistoryProject().logoAssets
      return (repeated ? logos.additionalDeveloperLogos[0].imageDataUrl : logos.developerLogoDataUrl) === url
    }, { repeated, url: newer.dataUrl })
    return card
  }
  if (kind === 'platform') {
    await revealInspectorRole(page, 'Game Info Logos')
    await requireInspectorSection(page, 'Operating system marks')
    await page.getByLabel('Show operating system marks', { exact: true }).check()
    const source = page.locator('#platform-mark-source-pc')
    await source.selectOption('custom')
    await page.locator('#platform-mark-upload-pc').setInputFiles({
      name: 'platform.png', mimeType: 'image/png', buffer: Buffer.from(newer.bytes),
    })
    await page.waitForFunction(url => window.readDiscHistoryProject().platformMarks.assets.pc.customImageDataUrl === url, newer.dataUrl)
    return source.locator('xpath=ancestor::div[contains(@class,"logo-asset-card")][1]')
  }
  if (kind === 'media') {
    await revealInspectorRole(page, 'Game Info Logos')
    await requireInspectorSection(page, 'Media format mark')
    await page.getByLabel('Show media format mark', { exact: true }).check()
    await page.locator('#media-mark-value').selectOption('dvdRom')
    await page.locator('#media-mark-source').selectOption('custom')
    await page.locator('#media-mark-upload').setInputFiles({
      name: 'media.png', mimeType: 'image/png', buffer: Buffer.from(newer.bytes),
    })
    await page.waitForFunction(url => window.readDiscHistoryProject().mediaMark.customImageDataUrl === url, newer.dataUrl)
    return page.locator('#media-mark-source').locator('xpath=ancestor::details[1]')
  }
  if (kind === 'rating' || kind === 'usk') {
    await revealInspectorRole(page, 'Game Info Logos')
    await requireInspectorSection(page, 'Rating badge')
    await page.getByLabel('Show rating badge', { exact: true }).check()
    await page.locator('#branding-rating-system').selectOption('PEGI')
    await page.locator('#branding-rating-value').selectOption('12')
    await page.locator('#rating-badge-source').selectOption('custom')
    await page.locator('#rating-badge-upload').setInputFiles({
      name: 'rating.png', mimeType: 'image/png', buffer: Buffer.from(newer.bytes),
    })
    await page.waitForFunction(url => window.readDiscHistoryProject().ratingBadge.customImageDataUrl === url, newer.dataUrl)
    if (kind === 'usk') {
      await page.getByLabel('Show additional USK badge', { exact: true }).check()
      await page.locator('#branding-usk-rating-value').selectOption('16')
    }
    return page.locator('#rating-badge-source').locator('xpath=ancestor::details[1]')
  }
  if (kind === 'technical') {
    await revealInspectorRole(page, 'Game Info Logos')
    await requireInspectorSection(page, 'Technical marks')
    await page.getByLabel('Show technical marks', { exact: true }).check()
    await page.locator('#disc-technical-enable-audio').check()
    const card = page.locator('#technical-mark-label-audio').locator('xpath=ancestor::details[1]')
    if (!await card.evaluate(node => node.open)) await card.locator(':scope > summary').click()
    await card.locator('#technical-mark-source-audio').selectOption('custom')
    await card.locator('#technical-mark-upload-audio').setInputFiles({
      name: 'audio.png', mimeType: 'image/png', buffer: Buffer.from(newer.bytes),
    })
    await page.waitForFunction(url => window.readDiscHistoryProject().technicalMarks.assets.audio.customImageDataUrl === url, newer.dataUrl)
    return card
  }
  if (kind === 'title') {
    await revealInspectorRole(page, 'Game Title')
    await page.getByLabel('Show game logo', { exact: true }).check()
    await page.locator('#title-artwork-upload').setInputFiles({
      name: 'title.png', mimeType: 'image/png', buffer: Buffer.from(newer.bytes),
    })
    await page.waitForFunction(url => window.readDiscHistoryProject().titleArtwork.imageDataUrl === url, newer.dataUrl)
    return page.locator('.title-artwork-control')
  }
  await revealInspectorRole(page, 'Additional Artwork')
  await page.getByLabel('Show additional artwork', { exact: true }).check()
  await page.getByRole('button', { name: 'Add artwork element', exact: true }).click()
  await page.locator('input[id^="additional-artwork-upload-"]').setInputFiles({
    name: 'drag.png', mimeType: 'image/png', buffer: Buffer.from(artwork.bytes),
  })
  await page.waitForFunction(() => !!window.readDiscHistoryProject().additionalArtwork.elements[0].imageDataUrl)
  const label = page.locator('input[id^="additional-artwork-label-"]')
  const card = label.locator('xpath=ancestor::details[1]')
  if (!await card.evaluate(node => node.open)) await card.locator(':scope > summary').click()
  return card
}

test('Disc company logo edits keep the earlier guide and repeated logo identity through Undo and Redo', { timeout: 120_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route + '#extendedDiscHistory')
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await reveal(page, 'Export Options')
    await page.getByLabel('Safe zone guide', { exact: true }).check()
    await revealInspectorRole(page, 'Company Logos')
    await requireInspectorSection(page, 'Developer / publisher logos')
    await reveal(page, 'Project File')
    const start = await captureProjectAndPng(page, 'before')
    const before = await page.evaluate(() => window.readDiscHistoryDiagnostic())
    await page.getByLabel('Show developer logo', { exact: true }).check()
    const card = page.locator('.logo-asset-card').filter({ has: page.locator('#developer-logo-upload') })
    await card.locator('#developer-logo-upload').setInputFiles({ name: 'developer.png', mimeType: 'image/png', buffer: Buffer.from(newer.bytes) })
    await page.waitForFunction(url => window.readDiscHistoryProject().logoAssets.developerLogoDataUrl === url, newer.dataUrl)
    await card.getByRole('button', { name: 'Add additional logo', exact: true }).click()
    const label = page.locator('#developer-additional-logo-1-label')
    const repeat = label.locator('xpath=ancestor::details[1]')
    if (!await repeat.evaluate(node => node.open)) await repeat.locator(':scope > summary').click()
    await label.fill('Second studio')
    await drain(page)
    const changed = await captureProjectAndPng(page, 'applied')
    const after = await page.evaluate(() => window.readDiscHistoryDiagnostic())
    assert.equal(changed.project.project.logoAssets.additionalDeveloperLogos[0].label, 'Second studio')
    assert.deepEqual(changed.project.project.logoAssets.developerLogoSize.contentBounds, newer.bounds)
    assert.notEqual(changed.png.pixels, start.png.pixels)
    assert.equal(after.past, before.past + 4)
    for (const [direction, expected] of [['undo', start], ['redo', changed]]) {
      for (let index = 0; index < 4; index++) {
        assert.equal(await page.evaluate(d => window.stepDiscHistoryDiagnostic(d), direction), 'committed')
        await page.waitForFunction(() => !window.readDiscHistoryDiagnostic().pending)
      }
      const output = await captureProjectAndPng(page, direction)
      assert.deepEqual(output.project, expected.project)
      assert.equal(output.png.pixels, expected.png.pixels)
    }
  } finally { await page.close() }
})

test('Disc operating system group preserves both marks and the earlier guide through Undo and Redo', { timeout: 120_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route + '#extendedDiscHistory')
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await reveal(page, 'Export Options')
    await page.getByLabel('Safe zone guide', { exact: true }).check()
    await revealInspectorRole(page, 'Game Info Logos')
    await requireInspectorSection(page, 'Operating system marks')
    await reveal(page, 'Project File')
    const toggle = page.getByLabel('Show operating system marks', { exact: true })
    const revisions = []
    const read = () => page.evaluate(() => {
      const { revision, past } = window.readDiscHistoryDiagnostic()
      return { revision, past, marks: window.readDiscHistoryProject().platformMarks }
    })
    revisions.push(await read())
    await toggle.check()
    await page.getByLabel('Windows', { exact: true }).check()
    await drain(page)
    const shown = await captureProjectAndPng(page, 'before')
    revisions.push(await read())
    await toggle.uncheck()
    await drain(page)
    revisions.push(await read())
    const hidden = await captureProjectAndPng(page, 'applied')
    assert.notEqual(hidden.png.pixels, shown.png.pixels)
    await toggle.check()
    await drain(page)
    revisions.push(await read())
    for (const [index, delta] of [[1,2],[2,3],[3,4]]) {
      assert.equal(revisions[index].revision, revisions[0].revision + delta)
      assert.equal(revisions[index].past, revisions[0].past + delta)
    }
    assert.deepEqual(revisions[1].marks.values, ['pc','windows'])
    assert.equal(revisions[1].marks.inference.source, 'manual')
    assert.ok(revisions[2].marks.values.every(value => !revisions[2].marks.assets[value].layout.enabled))
    const restored = await captureProjectAndPng(page, 'shown')
    assert.deepEqual(restored.project, shown.project)
    assert.equal(restored.png.pixels, shown.png.pixels)
    for (const [direction, expected] of [['undo', hidden], ['redo', shown]]) {
      assert.equal(await page.evaluate(d => window.stepDiscHistoryDiagnostic(d), direction), 'committed')
      await page.waitForFunction(() => !window.readDiscHistoryDiagnostic().pending)
      const output = await captureProjectAndPng(page, direction)
      assert.deepEqual(output.project, expected.project)
      assert.equal(output.png.pixels, expected.png.pixels)
    }
  } finally { await page.close() }
})

test('Disc media format and theme changes retain the guide through package and PNG history', { timeout: 120_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route + '#extendedDiscHistory')
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await reveal(page, 'Export Options')
    await page.getByLabel('Safe zone guide', { exact: true }).check()
    await revealInspectorRole(page, 'Game Info Logos')
    await requireInspectorSection(page, 'Media format mark')
    await reveal(page, 'Project File')
    const toggle = page.getByLabel('Show media format mark', { exact: true })
    const initial = await readGestureState(page, gestureSlots.media)
    const baseline = await captureProjectAndPng(page, 'before')
    await toggle.check()
    await page.locator('#media-mark-value').selectOption('dvdRom')
    const theme = page.locator('#media-mark-theme')
    await theme.selectOption(await theme.inputValue() === 'dark' ? 'light' : 'dark')
    await drain(page)
    const after = await readGestureState(page, gestureSlots.media)
    const changed = await captureProjectAndPng(page, 'applied')
    assert.equal(after.slot.value, 'dvdRom')
    assert.notEqual(changed.png.pixels, baseline.png.pixels)
    assert.equal(after.past, initial.past + 3)
    assert.equal(after.revision, initial.revision + 3)
    for (const [direction, expected] of [['undo', baseline], ['redo', changed]]) {
      for (let i = 0; i < 3; i++) {
        assert.equal(await page.evaluate(d => window.stepDiscHistoryDiagnostic(d), direction), 'committed')
        await page.waitForFunction(() => !window.readDiscHistoryDiagnostic().pending)
      }
      const output = await captureProjectAndPng(page, direction)
      assert.deepEqual(output.project, expected.project)
      assert.equal(output.png.pixels, expected.png.pixels)
    }
  } finally { await page.close() }
})

for (const target of ['rating', 'usk']) {
  test('Disc ' + target + ' placement preset preserves prior history in one revision', { timeout: 120_000 }, async () => {
    const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
    try {
      await page.goto(origin + route)
      await page.locator('[data-smoke-id="home-new-disc"]').click()
      await openDiscArtworkGestureTarget(page, target)
      await reveal(page, 'Project File')
      const before = await readGestureState(page, gestureSlots[target])
      const baseline = await captureProjectAndPng(page, 'before')
      await page.locator(target === 'usk' ? '#usk-rating-badge-layout-preset' : '#rating-badge-layout-preset').selectOption('top-left')
      await drain(page)
      const after = await readGestureState(page, gestureSlots[target])
      const edited = await captureProjectAndPng(page, 'applied')
      assert.notEqual(edited.png.pixels, baseline.png.pixels)
      assert.equal(after.revision, before.revision + 1)
      assert.equal(after.past, Math.min(4, before.past + 1))
      assert.ok(after.slot.layout.x < 45 && after.slot.layout.y < 45, JSON.stringify(after.slot.layout))
      assert.equal(after.slot.layout.scale, 1)
      assert.deepEqual(gestureSlots[target].reduce((v, k) => v[k], edited.project.project).layout, after.slot.layout)
      assert.deepEqual(edited.project.project.ratingBadge.customImageSize.contentBounds, newer.bounds)
      for (const [direction, expected] of [['undo', baseline], ['redo', edited]]) {
        assert.equal(await page.evaluate(d => window.stepDiscHistoryDiagnostic(d), direction), 'committed')
        await page.waitForFunction(() => !window.readDiscHistoryDiagnostic().pending)
        const result = await captureProjectAndPng(page, direction)
        assert.deepEqual(result.project, expected.project)
        assert.equal(result.png.pixels, expected.png.pixels)
      }
    } finally { await page.close() }
  })
}

for (const kind of ['additional', 'title', 'technical', 'rating', 'usk', 'media', 'platform', 'company', 'repeatLogo']) {
  test('a Disc ' + kind + ' artwork preview drag commits its release point once and cancellation preserves pixels', { timeout: 120_000 }, async () => {
    const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
    try {
      await page.goto(origin + route)
      await page.locator('[data-smoke-id="home-new-disc"]').click()
      await reveal(page, 'Export Options')
      await page.getByLabel('Safe zone guide', { exact: true }).check()
      const card = await openDiscArtworkGestureTarget(page, kind)
      await reveal(page, 'Project File')
      const before = await captureProjectAndPng(page, 'before')
      const read = async () => {
        const { revision, past, slot } = await readGestureState(page, gestureSlots[kind])
        return { revision, past, layout: slot.developerLogoLayout ?? slot.layout }
      }
      const initial = await read()
      const image = page.locator({
        company: '.disc-logo-asset.disc-canonical-visual-bounds-image', repeatLogo: '.disc-logo-asset:not(.disc-canonical-visual-bounds-image)',
        platform: '.disc-platform-mark-layer', media: '.disc-media-mark-layer', technical: '.disc-technical-mark-layer', title: '.disc-title-artwork',
        rating: '[aria-label="Rating badge layer"]', usk: '[aria-label="Additional USK rating badge layer"]',
        additional: '.disc-additional-artwork-layer .disc-additional-artwork',
      }[kind])
      async function hold() {
        const layout = (await read()).layout
        const options = []
        for (const axis of ['x', 'y']) {
          const range = card.locator(gestureRange(kind, axis))
          const [min, max] = await range.evaluate(node => [Number(node.min), Number(node.max)])
          const offset = kind === 'title' && axis === 'x' ? 50 : 0
          for (const limit of [min, max]) options.push({ axis, left: limit + offset - layout[axis] })
        }
        const room = options.sort((a, b) => Math.abs(b.left) - Math.abs(a.left))[0]
        const disc = await page.locator('[data-smoke-id="disc-preview"]').boundingBox()
        assert.ok(disc)
        const roomPixels = Math.abs(room.left) * (room.axis === 'x' ? disc.width : disc.height) / 100
        assert.ok(roomPixels >= 3, JSON.stringify({ options, roomPixels }))
        const delta = Math.sign(room.left) * Math.min(10, Math.floor(roomPixels / 3))
        const dx = room.axis === 'x' ? delta : 0, dy = room.axis === 'y' ? delta : 0
        await image.scrollIntoViewIfNeeded()
        const box = await image.boundingBox()
        assert.ok(box && box.width > 0 && box.height > 0)
        const x = Math.round(box.x + box.width / 2), y = Math.round(box.y + box.height / 2)
        await image.evaluate(node => node.addEventListener('pointerdown', event => { node.dataset.dragPointer = String(event.pointerId) }, { once: true }))
        await page.mouse.move(x, y)
        await page.mouse.down()
        const pointerId = Number(await image.getAttribute('data-drag-pointer'))
        assert.ok(pointerId > 0, 'the artwork received the real pointer')
        await page.mouse.move(x + dx, y + dy, { steps: 3 })
        await drain(page)
        return { pointerId, x, y, box, dx, dy, axis: room.axis, options }
      }
      const first = await hold()
      const moved = await image.boundingBox()
      assert.ok(moved && Math.abs(moved[first.axis] - first.box[first.axis]) > 1, JSON.stringify({ first, moved, state: await read() }))
      assert.deepEqual(await read(), initial, 'the displayed drag must not change committed geometry')
      await image.dispatchEvent('pointerup', { pointerId: first.pointerId, clientX: first.x + 2 * first.dx, clientY: first.y + 2 * first.dy,
        pointerType: 'mouse', isPrimary: true, button: 0, buttons: 0 })
      await page.mouse.up()
      await drain(page)
      const released = await read()
      const finalBox = await image.boundingBox()
      assert.ok(finalBox && Math.abs(finalBox[first.axis] - first.box[first.axis] - 2 * (moved[first.axis] - first.box[first.axis])) < 1)
      assert.equal(released.revision, initial.revision + 1)
      assert.equal(released.past, Math.min(initial.past + 1, 4))
      const edited = await captureProjectAndPng(page, 'applied')
      assert.notEqual(edited.png.pixels, before.png.pixels)
      const saved = edited.project.project
      const stored = gestureSlots[kind].reduce((value, key) => value[key], saved)
      assert.deepEqual(stored.developerLogoLayout ?? stored.layout, released.layout)
      const second = await hold()
      const cancelBox = await image.boundingBox()
      assert.ok(cancelBox && Math.abs(cancelBox[second.axis] - second.box[second.axis]) >= 0.5)
      assert.deepEqual(await read(), released)
      await image.dispatchEvent('pointercancel', { pointerId: second.pointerId, pointerType: 'mouse', isPrimary: true })
      await page.mouse.up()
      await drain(page)
      assert.deepEqual(await read(), released)
      assert.equal((await captureProjectAndPng(page, 'shown')).png.pixels, edited.png.pixels)
      assert.equal(await page.evaluate(() => window.stepDiscHistoryDiagnostic('undo')), 'committed')
      await page.waitForFunction(() => !window.readDiscHistoryDiagnostic().pending)
      assert.equal((await captureProjectAndPng(page, 'undo')).png.pixels, before.png.pixels)
    } finally { await page.close() }
  })
}

for (const target of ['placement', 'frame', 'title', 'technical', 'rating', 'usk', 'media', 'platform', 'company', 'repeatLogo']) {
  test('held Disc artwork ' + target + ' reaches Save and export once and can be cancelled', { timeout: 120_000 }, async () => {
    const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
    try {
      await page.goto(origin + route)
      await page.locator('[data-smoke-id="home-new-disc"]').click()
      await reveal(page, 'Export Options')
      await page.getByLabel('Safe zone guide', { exact: true }).check()
      const card = await openDiscArtworkGestureTarget(page, target)
      if (target === 'frame') await card.getByLabel('Show border/frame', { exact: true }).check()
      await reveal(page, 'Project File')
      const slotPath = gestureSlots[target] ?? gestureSlots.additional
      const slider = card.locator(gestureRange(target, target === 'frame' ? 'frame-width' : 'scale'))
      const value = slot => target === 'frame' ? slot.frame.width : (slot.developerLogoLayout ?? slot.layout).scale
      const read = async () => {
        const state = await readGestureState(page, slotPath)
        return { revision: state.revision, past: state.past, value: value(state.slot) }
      }
      async function hold(fraction) {
        await slider.scrollIntoViewIfNeeded()
        const box = await slider.boundingBox()
        const y = box.y + box.height / 2
        await page.mouse.move(box.x + box.width / 2, y)
        await page.mouse.down()
        await page.mouse.move(box.x + box.width * fraction, y, { steps: 5 })
        await drain(page)
        return Number(await slider.inputValue())
      }
      const baseline = await captureProjectAndPng(page, 'before')
      const before = await read()
      const live = await hold(0.77)
      assert.notEqual(live, before.value)
      assert.deepEqual(await read(), before, 'moving the pointer must leave the accepted revision intact')
      await page.evaluate(() => window.armDiscHistoryOutput('applied'))
      const save = page.getByRole('button', { name: 'Save Project', exact: true })
      const png = page.getByRole('button', { name: 'Export PNG', exact: true })
      for (const control of target === 'placement' ? [save, png] : [png, save]) {
        await control.press('Enter')
        await page.waitForFunction(key => !!window.readDiscHistoryOutput('applied')?.[key], control === save ? 'project' : 'png')
      }
      await page.mouse.up()
      await drain(page)
      const applied = await page.evaluate(() => { window.finishDiscHistoryOutput('applied'); return window.readDiscHistoryOutput('applied') })
      const saved = applied.project.project
      const stored = slotPath.reduce((value, key) => value[key], saved)
      assert.equal(value(stored), live)
      const size = target === 'rating' || target === 'usk' ? saved.ratingBadge.customImageSize :
        target === 'technical' || target === 'media' || target === 'platform' ? stored.customImageSize : stored.developerLogoSize ?? stored.imageSize
      assert.deepEqual(size.contentBounds, newer.bounds)
      assert.notEqual(applied.png.pixels, baseline.png.pixels)
      const committed = await read()
      assert.deepEqual(committed, { revision: before.revision + 1, past: Math.min(4, before.past + 1), value: live })
      await slider.evaluate(node => node.addEventListener('pointerdown', event => { node.dataset.activePointer = String(event.pointerId) }, { once: true }))
      assert.notEqual(await hold(0.25), live)
      assert.deepEqual(await read(), committed)
      await slider.evaluate(node => {
        const pointerId = Number(node.dataset.activePointer)
        if (!Number.isInteger(pointerId) || pointerId <= 0) throw Error('Missing gesture pointer ID')
        node.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId }))
      })
      await page.mouse.up()
      await drain(page)
      assert.deepEqual(await read(), committed)
      assert.equal(Number(await slider.inputValue()), live)
      assert.equal(await page.evaluate(() => window.stepDiscHistoryDiagnostic('undo')), 'committed')
      await page.waitForFunction(() => !window.readDiscHistoryDiagnostic().pending)
      assert.equal((await captureProjectAndPng(page, 'undo')).png.pixels, baseline.png.pixels)
    } finally { await page.close() }
  })
}

test('Disc custom game logo edits retain earlier Undo, active pixels and the hidden source', { timeout: 120_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await reveal(page, 'Export Options')
    const guide = page.getByRole('checkbox', { name: 'Safe zone guide', exact: true })
    await guide.check()
    await revealInspectorRole(page, 'Game Title')
    await reveal(page, 'Project File')
    const visible = page.getByLabel('Show game logo', { exact: true })
    const initialCaptures = await page.evaluate(() => window.discLegacyCaptureCount)
    const guideDepth = await page.evaluate(() => window.readDiscHistoryDiagnostic().past)
    const enabledBefore = await visible.isChecked()
    await visible.check()
    const state = () => page.evaluate(() => ({
      ...window.readDiscHistoryDiagnostic(), artwork: window.readDiscHistoryProject().titleArtwork,
    }))
    const start = await state()
    await page.locator('#title-artwork-upload').setInputFiles({
      name: 'custom-title.png', mimeType: 'image/png', buffer: Buffer.from(newer.bytes),
    })
    await page.waitForFunction(url => window.readDiscHistoryProject().titleArtwork?.imageDataUrl === url, newer.dataUrl)
    const uploaded = await state()
    const edited = await captureProjectAndPng(page, 'applied')
    await visible.uncheck()
    const hidden = await state()
    assert.equal(await page.evaluate(() => window.discLegacyCaptureCount), initialCaptures)
    const off = await captureProjectAndPng(page, 'before')
    assert.deepEqual(uploaded.artwork.imageSize.contentBounds, newer.bounds)
    assert.equal(hidden.artwork.imageDataUrl, newer.dataUrl)
    assert.notEqual(edited.png.pixels, off.png.pixels)
    assert.equal(start.past, guideDepth + (enabledBefore ? 0 : 1))
    assert.deepEqual([uploaded.past, hidden.past], [start.past + 1, start.past + 2])
    assert.equal(await page.evaluate(() => window.stepDiscHistoryDiagnostic('undo')), 'committed')
    await page.waitForFunction(() => !window.readDiscHistoryDiagnostic().pending)
    assert.equal(await visible.isChecked(), true)
    const restored = await captureProjectAndPng(page, 'redo')
    assert.deepEqual(restored.project, edited.project)
    assert.equal(restored.png.pixels, edited.png.pixels)
    assert.equal(await page.evaluate(() => window.stepDiscHistoryDiagnostic('undo')), 'committed')
    await page.waitForFunction(() => !window.readDiscHistoryDiagnostic().pending)
    assert.deepEqual((await state()).artwork, start.artwork)
    assert.equal(await guide.isChecked(), true)
  } finally { await page.close() }
})

for (const kind of ['repeated', 'title']) {
  test('Disc ' + kind + ' artwork upload started before Save As is adopted by the same content revision', { timeout: 90_000 }, async () => {
    const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
    try {
      await page.goto(origin + route)
      await page.locator('[data-smoke-id="home-new-disc"]').click()
      if (kind === 'title') {
        await revealInspectorRole(page, 'Game Title')
        await page.getByLabel('Show game logo', { exact: true }).check()
      } else {
        await revealInspectorRole(page, 'Additional Artwork')
        await page.getByLabel('Show additional artwork', { exact: true }).check()
        await page.getByRole('button', { name: 'Add artwork element', exact: true }).click()
      }
      await reveal(page, 'Project File')
      const before = await page.evaluate(() => window.readDiscHistoryDiagnostic())
      await page.evaluate(() => { window.screenshotValidationGate = new Promise(resolve => { window.releaseScreenshotValidation = resolve }) })
      await page.locator(kind === 'title' ? '#title-artwork-upload' : 'input[id^="additional-artwork-upload-"]').setInputFiles({ name: 'repeated-fixture.png', mimeType: 'image/png', buffer: Buffer.from(newer.bytes) })
      await page.waitForFunction(() => window.readDiscSteamImageValidation().length === 1)
      await page.evaluate(() => window.armDiscHistoryOutput('before'))
      await page.getByRole('button', { name: 'Save Project', exact: true }).click()
      await page.waitForFunction(() => Boolean(window.readDiscHistoryDiagnostic().path) && !window.readDiscHistoryDiagnostic().dirty)
      const saved = await page.evaluate(() => window.readDiscHistoryDiagnostic())
      assert.equal(saved.revision, before.revision)
      await page.evaluate(() => window.releaseScreenshotValidation())
      await page.waitForFunction(([kind, url]) => {
        const project = window.readDiscHistoryProject()
        return (kind === 'title' ? project.titleArtwork : project.additionalArtwork.elements[0]).imageDataUrl === url
      }, [kind, newer.dataUrl], { timeout: 6000 })
      const result = await page.evaluate(kind => {
        const project = window.readDiscHistoryProject()
        return { state: window.readDiscHistoryDiagnostic(), art: kind === 'title' ? project.titleArtwork : project.additionalArtwork.elements[0] }
      }, kind)
      assert.equal(result.art.imageDataUrl, newer.dataUrl)
      assert.deepEqual(result.art.imageSize.contentBounds, newer.bounds)
      assert.equal(result.state.revision, saved.revision + 1)
      assert.equal(result.state.path, saved.path)
      assert.equal(result.state.dirty, true)
    } finally { await page.close() }
  })
}

test('Disc repeated artwork retains the guide, element identity and active pixels across real controls', { timeout: 120_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await reveal(page, 'Export Options')
    const guide = page.getByRole('checkbox', { name: 'Safe zone guide', exact: true })
    await guide.check()
    await revealInspectorRole(page, 'Additional Artwork')
    await reveal(page, 'Project File')
    const group = page.getByLabel('Show additional artwork', { exact: true })
    const state = () => page.evaluate(() => {
      const { past, revision } = window.readDiscHistoryDiagnostic()
      return { past, revision, captures: window.discLegacyCaptureCount, art: window.readDiscHistoryProject().additionalArtwork }
    })
    const history = [await state()]
    const step = async action => {
      await action()
      await drain(page)
      history.push(await state())
      assert.equal(history.at(-1).captures, history[0].captures)
    }
    const before = await captureProjectAndPng(page, 'before')
    await step(() => group.check())
    await step(() => page.getByRole('button', { name: 'Add artwork element', exact: true }).click())
    const id = history.at(-1).art.elements[0].id
    const label = page.locator('#additional-artwork-label-' + id)
    const card = label.locator('xpath=ancestor::details[1]')
    if (!await card.evaluate(details => details.open)) await card.locator(':scope > summary').click()
    await step(() => label.fill('Portable Disc screenshot'))
    await step(async () => {
      await page.locator('#additional-artwork-upload-' + id).setInputFiles({ name: 'disc-shot.png', mimeType: 'image/png', buffer: Buffer.from(newer.bytes) })
      await page.waitForFunction(url => window.readDiscHistoryProject().additionalArtwork.elements[0]?.imageDataUrl === url, newer.dataUrl)
    })
    assert.deepEqual(history.at(-1).art.elements[0].imageSize.contentBounds, newer.bounds)
    const edited = await captureProjectAndPng(page, 'applied')
    assert.notEqual(edited.png.pixels, before.png.pixels)
    await step(() => group.uncheck())
    assert.equal((await captureProjectAndPng(page, 'undo')).png.pixels, before.png.pixels)
    await step(() => group.check())
    if (!await card.evaluate(details => details.open)) await card.locator(':scope > summary').click()
    await step(() => page.getByRole('button', { name: 'Delete artwork 1', exact: true }).click())
    assert.equal(history.at(-1).art.elements.length, 0)
    assert.deepEqual(history.map(s => s.past), history.map((_, i) => Math.min(history[0].past + i, 4)))
    assert.deepEqual(history.map(s => s.revision), history.map((_, i) => history[0].revision + i))
    for (const expected of history.slice(-4, -1).reverse()) {
      assert.equal(await page.evaluate(() => window.stepDiscHistoryDiagnostic('undo')), 'committed')
      await page.waitForFunction(() => !window.readDiscHistoryDiagnostic().pending)
      assert.deepEqual((await state()).art, expected.art)
      assert.equal(await guide.isChecked(), true)
    }
    const restored = await captureProjectAndPng(page, 'redo')
    assert.deepEqual(restored.project, edited.project)
    assert.equal(restored.png.pixels, edited.png.pixels)
  } finally { await page.close() }
})

test('Disc rating artwork and supplemental USK controls keep distinct revisions and active pixels', { timeout: 120_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await reveal(page, 'Export Options')
    const guide = page.getByRole('checkbox', { name: 'Safe zone guide', exact: true })
    await guide.check()
    await revealInspectorRole(page, 'Game Info Logos')
    await requireInspectorSection(page, 'Rating badge')
    await page.getByLabel('Show rating badge', { exact: true }).check()
    await page.locator('#branding-rating-system').selectOption('PEGI')
    await reveal(page, 'Project File')
    const source = page.locator('#rating-badge-source')
    const usk = page.getByLabel('Show additional USK badge', { exact: true })
    const state = () => page.evaluate(() => {
      const { past, revision } = window.readDiscHistoryDiagnostic()
      return { past, revision, badge: window.readDiscHistoryProject().ratingBadge }
    })
    const history = [await state()]
    const step = async action => {
      await action()
      await drain(page)
      history.push(await state())
    }
    await step(() => source.selectOption('custom'))
    await step(async () => {
      await page.locator('#rating-badge-upload').setInputFiles({ name: 'rating-fixture.png', mimeType: 'image/png', buffer: Buffer.from(newer.bytes) })
      await page.waitForFunction(url => window.readDiscHistoryProject().ratingBadge.customImageDataUrl === url, newer.dataUrl)
    })
    assert.deepEqual(history.at(-1).badge.customImageSize.contentBounds, newer.bounds)
    await step(() => source.selectOption('placeholder'))
    assert.equal(history.at(-1).badge.customImageDataUrl, newer.dataUrl)
    await step(() => source.selectOption('custom'))
    await step(() => usk.check())
    await step(() => page.getByLabel('USK rating value', { exact: true }).selectOption('16'))
    await step(() => page.locator('#usk-rating-badge-scale').press('End'))
    const edited = await captureProjectAndPng(page, 'applied')
    await step(() => page.getByRole('button', { name: 'Reset USK badge layout', exact: true }).click())
    await step(() => usk.uncheck())
    await step(() => page.getByRole('button', { name: 'Clear custom badge', exact: true }).click())
    assert.equal(history.at(-1).badge.customImageDataUrl, null)
    assert.equal(history.at(-1).badge.uskBadge.ratingValue, '16')
    assert.deepEqual(history.map(s => s.past), history.map((_, i) => Math.min(history[0].past + i, 4)))
    assert.deepEqual(history.map(s => s.revision), history.map((_, i) => history[0].revision + i))
    for (const expected of history.slice(-4, -1).reverse()) {
      assert.equal(await page.evaluate(() => window.stepDiscHistoryDiagnostic('undo')), 'committed')
      await page.waitForFunction(() => !window.readDiscHistoryDiagnostic().pending)
      assert.deepEqual((await state()).badge, expected.badge)
      assert.equal(await guide.isChecked(), true)
    }
    const restored = await captureProjectAndPng(page, 'undo')
    assert.deepEqual(restored.project, edited.project)
    assert.equal(restored.png.pixels, edited.png.pixels)
  } finally { await page.close() }
})

test('ordinary import keeps authored Disc title and copyright without enabling a second title', { timeout: 60_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    for (const [key, role] of [['title', 'Game Title'], ['copyright', 'Legal Text']]) {
      await revealInspectorRole(page, role)
      const row = page.locator('[data-smoke-id="disc-sidebar-text-' + key + '"]')
      await row.getByRole('checkbox').check()
      await row.getByRole('button', { name: 'Edit in preview' }).click()
      await page.locator('[data-smoke-id="inline-text-input"]').fill('My ' + key)
      await page.locator('[data-smoke-id="inline-text-done"]').click()
    }
    await reveal(page, 'Game')
    await start(page, newer.id)
    await page.evaluate(appId => window.discSteamTransportFixture.resolveLogo(appId), newer.id)
    await page.waitForFunction(id => window.readDiscSteamReceipt().revisions.at(-1)?.game.appId === id, newer.id)
    await drain(page)
    const { discText, titleArtwork } = await page.evaluate(() => window.readDiscHistoryProject())
    assert.equal(discText.titleValue, 'My title')
    assert.equal(discText.values.copyright, 'My copyright')
    assert.equal(discText.valueSources.copyright, 'manual')
    assert.equal(discText.settings.copyright, true)
    assert.equal(discText.settings.title, true)
    assert.equal(titleArtwork.layout.enabled, false)
    assert.ok(titleArtwork.defaultSteamLogo)
  } finally { await page.close() }
})

test('Disc technical marks stay open after clearing the only choice', async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await revealInspectorRole(page, 'Game Info Logos')
    await requireInspectorSection(page, 'Technical marks')
    const group = page.getByLabel('Show technical marks', { exact: true })
    await group.check()
    const middleware = page.locator('#disc-technical-enable-middleware')
    await middleware.check()
    assert.deepEqual(await page.evaluate(() => window.readDiscHistoryProject().technicalMarks.values), ['middleware'])
    await middleware.uncheck()
    assert.equal(await group.isChecked(), true)
    assert.ok(await page.locator('#disc-technical-enable-audio').isVisible())
    assert.equal(await page.locator('.disc-technical-mark-layer').count(), 0)
  } finally { await page.close() }
})

test('Disc technical marks retain earlier history across group visibility and repeated assets', { timeout: 120_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route + '#extendedDiscHistory')
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await reveal(page, 'Export Options')
    const guide = page.getByRole('checkbox', { name: 'Safe zone guide', exact: true })
    await guide.check()
    await revealInspectorRole(page, 'Game Info Logos')
    await requireInspectorSection(page, 'Technical marks')
    await reveal(page, 'Project File')
    const group = page.getByLabel('Show technical marks', { exact: true })
    const state = () => page.evaluate(() => {
      const { past, revision } = window.readDiscHistoryDiagnostic()
      return { past, revision, captures: window.discLegacyCaptureCount, marks: window.readDiscHistoryProject().technicalMarks }
    })
    const history = [await state()]
    const step = async action => {
      await action()
      await drain(page)
      history.push(await state())
    }
    const before = await captureProjectAndPng(page, 'before')
    await step(() => group.check())
    const audio = page.locator('#disc-technical-enable-audio')
    assert.deepEqual(history.at(-1).marks.values, [])
    assert.equal(await audio.isChecked(), false)
    assert.equal((await captureProjectAndPng(page, 'shown')).png.pixels, before.png.pixels)
    await step(() => audio.check())
    const openCard = async id => {
      const card = page.locator('#technical-mark-label-' + id).locator('xpath=ancestor::details[1]')
      if (!await card.evaluate(element => element.open)) await card.locator(':scope > summary').click()
    }
    await openCard('audio')
    await step(() => page.getByRole('button', { name: 'Add another audio technical mark', exact: true }).click())
    const id = history.at(-1).marks.additionalAssets.audio[0].id
    await openCard(id)
    await step(() => page.locator('#technical-mark-label-' + id).fill('Archive audio'))
    await step(() => group.uncheck())
    const hidden = history.at(-1).marks
    assert.equal(hidden.groupEnabled, false)
    assert.equal(hidden.assets.audio.layout.enabled, true)
    assert.equal(hidden.additionalAssets.audio[0].layout.enabled, true)
    assert.equal(await page.locator('.disc-technical-mark-layer').count(), 0)
    assert.equal(hidden.additionalAssets.audio[0].label, 'Archive audio')
    await step(() => group.check())
    assert.equal(await page.locator('.disc-technical-mark-layer').count(), 2)
    const edited = await captureProjectAndPng(page, 'applied')
    assert.notEqual(edited.png.pixels, before.png.pixels)
    assert.deepEqual(history.map(s => s.past), history.map((_, i) => i + 1))
    assert.deepEqual(history.map(s => s.revision), history.map((_, i) => history[0].revision + i))
    assert.ok(history.every(s => s.captures === history[0].captures))
    for (const direction of ['undo', 'redo']) {
      const states = direction === 'undo' ? history.slice(0, -1).reverse() : history.slice(1)
      for (const expected of states) {
        assert.equal(await page.evaluate(d => window.stepDiscHistoryDiagnostic(d), direction), 'committed')
        await page.waitForFunction(() => !window.readDiscHistoryDiagnostic().pending)
        assert.deepEqual((await state()).marks, expected.marks)
        assert.equal(await guide.isChecked(), true)
      }
      const restored = await captureProjectAndPng(page, direction)
      const expected = direction === 'undo' ? before : edited
      assert.deepEqual(restored.project, expected.project)
      assert.equal(restored.png.pixels, expected.png.pixels)
    }
  } finally { await page.close() }
})

for (const edit of ['system and value', 'scale and Reset']) test('Disc primary rating ' + edit + ' keeps prior history and output', { timeout: 120_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await reveal(page, 'Export Options')
    const guide = page.getByRole('checkbox', { name: 'Safe zone guide', exact: true })
    await guide.check()
    await revealInspectorRole(page, 'Game Info Logos')
    await requireInspectorSection(page, 'Rating badge')
    await reveal(page, 'Project File')
    const visible = page.getByLabel('Show rating badge', { exact: true })
    const state = () => page.evaluate(() => {
      const { past, revision } = window.readDiscHistoryDiagnostic()
      const { metadata, ratingBadge } = window.readDiscHistoryProject()
      return { past, revision, system: metadata.ratingSystem, value: metadata.ratingValue, badge: ratingBadge }
    })
    const history = [await state()]
    const before = await captureProjectAndPng(page, 'before')
    await visible.check()
    await drain(page)
    history.push(await state())
    if (edit === 'system and value') {
      await page.locator('#branding-rating-system').selectOption('PEGI')
      await drain(page)
      history.push(await state())
      await page.locator('#branding-rating-value').selectOption('12')
    } else {
      await page.locator('#rating-badge-scale').press('End')
      await drain(page)
      history.push(await state())
      await page.getByRole('button', { name: 'Reset rating badge layout', exact: true }).click()
    }
    await drain(page)
    history.push(await state())
    if (edit === 'system and value') {
      assert.equal(history.at(-1).system, 'PEGI')
      assert.equal(history.at(-1).value, '12')
    } else {
      assert.notEqual(history[2].badge.layout.scale, history[1].badge.layout.scale)
      assert.deepEqual(history[3].badge.layout, history[1].badge.layout)
    }
    const changed = await captureProjectAndPng(page, 'applied')
    assert.notEqual(changed.png.pixels, before.png.pixels)
    assert.deepEqual(history.map(s => s.past), [1, 2, 3, 4])
    assert.deepEqual(history.map(s => s.revision), history.map((_, i) => history[0].revision + i))
    for (const direction of ['undo', 'redo']) {
      const states = direction === 'undo' ? history.slice(0, -1).reverse() : history.slice(1)
      for (const expected of states) {
        assert.equal(await page.evaluate(d => window.stepDiscHistoryDiagnostic(d), direction), 'committed')
        await page.waitForFunction(() => !window.readDiscHistoryDiagnostic().pending)
        const current = await state()
        assert.deepEqual([current.system, current.value, current.badge], [expected.system, expected.value, expected.badge])
        assert.equal(await visible.isChecked(), expected.badge.layout.enabled)
        assert.equal(await guide.isChecked(), true)
      }
      const output = await captureProjectAndPng(page, direction)
      const expected = direction === 'undo' ? before : changed
      assert.deepEqual(output.project, expected.project)
      assert.equal(output.png.pixels, expected.png.pixels)
    }
  } finally { await page.close() }
})

test('Disc Game title, subtitle and developer preserve prior edits and bound text in history', { timeout: 120_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await reveal(page, 'Export Options')
    const guide = page.getByRole('checkbox', { name: 'Safe zone guide', exact: true })
    await guide.check()
    await reveal(page, 'Game')
    await reveal(page, 'Additional metadata')
    await reveal(page, 'Project File')
    const controls = [
      ['title', '#game-title', 'Archive title'],
      ['subtitle', '#game-subtitle', 'Winter edition'],
      ['developer', '#game-metadata-developer', 'Archive developer'],
    ]
    const state = () => page.evaluate(() => {
      const { past, revision } = window.readDiscHistoryDiagnostic()
      const { metadata, game, title, discText } = window.readDiscHistoryProject()
      return { past, revision, metadata, title, manualTitle: game.manualTitle, discText }
    })
    const history = [await state()]
    const before = await captureProjectAndPng(page, 'before')
    for (const [key, selector, value] of controls) {
      await page.locator(selector).fill(value)
      await drain(page)
      const next = await state()
      assert.equal(next.metadata[key], value)
      assert.equal(next.manualTitle, next.title)
      history.push(next)
    }
    const after = await captureProjectAndPng(page, 'applied')
    assert.deepEqual(history.map(s => s.past), [1, 2, 3, 4])
    assert.deepEqual(history.map(s => s.revision), history.map((_, i) => history[0].revision + i))
    for (const direction of ['undo', 'redo']) {
      const expectedStates = direction === 'undo' ? history.slice(0, -1).reverse() : history.slice(1)
      for (const expected of expectedStates) {
        assert.equal(await page.evaluate(d => window.stepDiscHistoryDiagnostic(d), direction), 'committed')
        await page.waitForFunction(() => !window.readDiscHistoryDiagnostic().pending)
        const restored = await state()
        assert.deepEqual(restored.metadata, expected.metadata)
        assert.deepEqual(restored.discText, expected.discText)
        for (const [key, selector] of controls) assert.equal(await page.locator(selector).inputValue(), expected.metadata[key])
        assert.equal(await guide.isChecked(), true)
      }
      const result = await captureProjectAndPng(page, direction)
      const expected = direction === 'undo' ? before : after
      assert.deepEqual(result.project, expected.project)
      assert.equal(result.png.pixels, expected.png.pixels)
    }
  } finally { await page.close() }
})

test('Disc banner side and visibility preserve guide history and compound geometry', { timeout: 120_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await reveal(page, 'Export Options')
    const guide = page.getByRole('checkbox', { name: 'Safe zone guide', exact: true })
    await guide.check()
    await reveal(page, 'Steam Branding')
    await reveal(page, 'Project File')
    const placement = page.locator('#steam-logo-placement')
    const enabled = page.getByRole('checkbox', { name: 'Show Steam banner', exact: true })
    const state = () => page.evaluate(() => {
      const { past, revision } = window.readDiscHistoryDiagnostic()
      const { steamBackupLogo, titleArtwork, discText } = window.readDiscHistoryProject()
      return { past, revision, side: steamBackupLogo.placement, artwork: titleArtwork.layout, text: discText.layout }
    })
    const history = [await state()]
    const top = await captureProjectAndPng(page, 'before')
    await placement.selectOption('bottom')
    await drain(page)
    history.push(await state())
    const bottom = await captureProjectAndPng(page, 'applied')
    assert.notEqual(bottom.png.pixels, top.png.pixels)
    await enabled.uncheck()
    await drain(page)
    history.push(await state())
    await enabled.check()
    await drain(page)
    history.push(await state())
    assert.deepEqual(history.map(s => s.side), ['top', 'bottom', 'none', 'bottom'])
    assert.notDeepEqual(history[1].text, history[0].text)
    assert.notDeepEqual(history[1].artwork, history[0].artwork)
    for (const s of history.slice(2)) {
      assert.deepEqual(s.text, history[1].text)
      assert.deepEqual(s.artwork, history[1].artwork)
    }
    assert.deepEqual(history.map(s => s.past), [1, 2, 3, 4])
    assert.deepEqual(history.map(s => s.revision), history.map((_, i) => history[0].revision + i))
    for (const expected of history.slice(0, -1).reverse()) {
      assert.equal(await page.evaluate(() => window.stepDiscHistoryDiagnostic('undo')), 'committed')
      await page.waitForFunction(() => !window.readDiscHistoryDiagnostic().pending)
      const restored = await state()
      assert.equal(restored.side, expected.side)
      assert.deepEqual(restored.text, expected.text)
      assert.deepEqual(restored.artwork, expected.artwork)
      assert.equal(await enabled.isChecked(), expected.side !== 'none')
      assert.equal(await guide.isChecked(), true)
    }
    const restored = await captureProjectAndPng(page, 'undo')
    assert.deepEqual(restored.project, top.project)
    assert.equal(restored.png.pixels, top.png.pixels)
    assert.equal(await page.evaluate(() => window.stepDiscHistoryDiagnostic('redo')), 'committed')
    await page.waitForFunction(() => !window.readDiscHistoryDiagnostic().pending)
    const redone = await captureProjectAndPng(page, 'redo')
    assert.deepEqual(redone.project, bottom.project)
    assert.equal(redone.png.pixels, bottom.png.pixels)
  } finally { await page.close() }
})

test('Disc banner lockup image, fallback and layout edits retain independent history', { timeout: 120_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await reveal(page, 'Export Options')
    const guide = page.getByRole('checkbox', { name: 'Safe zone guide', exact: true })
    await guide.check()
    await reveal(page, 'Steam Branding')
    await reveal(page, 'Project File')
    const fallback = page.getByRole('checkbox', { name: 'Use text fallback for lockup', exact: true })
    const input = page.locator('#steam-banner-fallback-text')
    const range = page.locator('#steam-banner-lockup-offset-x')
    const state = () => page.evaluate(() => {
      const { past, revision } = window.readDiscHistoryDiagnostic()
      return { past, revision, captures: window.discLegacyCaptureCount, banner: window.readDiscHistoryProject().steamBackupLogo }
    })
    const history = [await state()]
    await page.locator('#steam-banner-lockup-upload').setInputFiles({ name: 'portable-lockup.png', mimeType: 'image/png', buffer: Buffer.from(newer.bytes) })
    await page.waitForFunction(url => window.readDiscHistoryProject().steamBackupLogo.lockupImageDataUrl === url, newer.dataUrl)
    await page.waitForFunction(() => window.readDiscBannerImport()?.status === 'success')
    history.push(await state())
    assert.deepEqual(history[1].banner.lockupImageSize.contentBounds, newer.bounds)
    await fallback.check()
    await drain(page)
    history.push(await state())
    await input.fill('Portable lockup ')
    assert.equal(await input.inputValue(), 'Portable lockup ')
    await drain(page)
    history.push(await state())
    assert.equal(history.at(-1).banner.fallbackText, 'Portable lockup')
    assert.equal(history.at(-1).banner.lockupImageDataUrl, newer.dataUrl)
    await range.press('End')
    await drain(page)
    history.push(await state())
    assert.equal(history.at(-1).banner.lockupLayout.offsetX, 20)
    const changed = await captureProjectAndPng(page, 'applied')
    await page.getByRole('button', { name: 'Reset lockup layout', exact: true }).click()
    await drain(page)
    history.push(await state())
    assert.equal(history.at(-1).banner.lockupLayout.offsetX, 0)
    await fallback.uncheck()
    await drain(page)
    history.push(await state())
    assert.equal(history.at(-1).banner.lockupImageDataUrl, newer.dataUrl)
    await page.getByRole('button', { name: 'Reset to default lockup', exact: true }).click()
    await drain(page)
    history.push(await state())
    assert.equal(history.at(-1).banner.lockupImageDataUrl, null)
    assert.deepEqual(history.map(s => s.past), [1, 2, 3, 4, 4, 4, 4, 4])
    assert.deepEqual(history.map(s => s.revision), history.map((_, i) => history[0].revision + i))
    assert.deepEqual(history.map(s => s.captures), history.map(() => history[0].captures))
    for (const expected of history.slice(4, -1).reverse()) {
      assert.equal(await page.evaluate(() => window.stepDiscHistoryDiagnostic('undo')), 'committed')
      await page.waitForFunction(() => !window.readDiscHistoryDiagnostic().pending)
      assert.deepEqual((await state()).banner, expected.banner)
      assert.equal(await guide.isChecked(), true)
    }
    const restored = await captureProjectAndPng(page, 'undo')
    assert.deepEqual(restored.project, changed.project)
    assert.equal(restored.png.pixels, changed.png.pixels)
  } finally { await page.close() }
})

test('Disc Steam banner palette edits and reset keep earlier guide history', { timeout: 120_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await reveal(page, 'Export Options')
    const guide = page.getByRole('checkbox', { name: 'Safe zone guide', exact: true })
    await guide.check()
    await reveal(page, 'Steam Branding')
    await reveal(page, 'Project File')
    const colors = ['gradient-start', 'gradient-end', 'accent'].map(id => page.locator('#steam-banner-' + id))
    const palette = () => Promise.all(colors.map(input => input.inputValue()))
    const before = await palette()
    const authored = ['#cf360c', '#4365ad', '#aed082']
    const read = () => page.evaluate(() => ({ past: window.readDiscHistoryDiagnostic().past, captures: window.discLegacyCaptureCount }))
    const history = [await read()]
    const original = await captureProjectAndPng(page, 'before')
    for (const [index, color] of authored.entries()) {
      await colors[index].fill(color)
      await drain(page)
      assert.equal(await colors[index].inputValue(), color)
      history.push(await read())
    }
    const edited = await captureProjectAndPng(page, 'applied')
    assert.deepEqual(edited.project.project.steamBackupLogo.bannerColors, { gradientStart: authored[0], gradientEnd: authored[1], accent: authored[2] })
    assert.notEqual(edited.png.pixels, original.png.pixels)
    assert.deepEqual(history.map(state => state.past), [1, 2, 3, 4])
    assert.deepEqual(history.map(state => state.captures), Array(4).fill(history[0].captures))
    const step = async direction => {
      assert.equal(await page.evaluate(d => window.stepDiscHistoryDiagnostic(d), direction), 'committed')
      await page.waitForFunction(() => !window.readDiscHistoryDiagnostic().pending)
    }
    // This fixture retains four edges. Reach the guide before Reset evicts the oldest edge.
    for (let n = 0; n < 4; n++) await step('undo')
    assert.equal(await guide.isChecked(), false)
    assert.deepEqual(await palette(), before)
    for (let n = 0; n < 4; n++) await step('redo')
    assert.equal(await guide.isChecked(), true)
    assert.deepEqual(await palette(), authored)
    const beforeReset = await read()
    await page.getByRole('button', { name: 'Reset banner colors', exact: true }).click()
    await drain(page)
    assert.deepEqual(await palette(), before)
    assert.deepEqual(await read(), { past: 4, captures: beforeReset.captures })
    for (const [direction, expected, saved] of [['undo', authored, edited], ['redo', before, original]]) {
      await step(direction)
      assert.equal(await guide.isChecked(), true)
      assert.deepEqual(await palette(), expected)
      const output = await captureProjectAndPng(page, direction)
      assert.deepEqual(output.project, saved.project)
      assert.equal(output.png.pixels, saved.png.pixels)
    }
  } finally { await page.close() }
})

test('Disc export guide checkbox commits directly and Save and PNG follow Undo and Redo', { timeout: 120_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await reveal(page, 'Export Options')
    await reveal(page, 'Project File')
    const guide = page.getByRole('checkbox', { name: 'Safe zone guide', exact: true })
    const capture = async (label, checked) => {
      assert.equal(await guide.isChecked(), checked)
      return captureProjectAndPng(page, label)
    }
    const before = await capture('before', false)
    const start = await page.evaluate(() => ({
      history: window.readDiscHistoryDiagnostic(), captures: window.discLegacyCaptureCount,
    }))
    assert.equal(start.captures, 0)
    await guide.check()
    await drain(page)
    const appliedHistory = await page.evaluate(() => window.readDiscHistoryDiagnostic())
    assert.equal(appliedHistory.revision, start.history.revision + 1)
    assert.equal(appliedHistory.past, start.history.past + 1)
    assert.equal(await page.evaluate(() => window.discLegacyCaptureCount), start.captures)
    const applied = await capture('applied', true)
    assert.equal(applied.project.project.export.guides.safeZone, true)
    assert.notEqual(applied.png.pixels, before.png.pixels)
    for (const [direction, wanted, expected] of [['undo', false, before], ['redo', true, applied]]) {
      assert.equal(await page.evaluate(direction => window.stepDiscHistoryDiagnostic(direction), direction), 'committed')
      await page.waitForFunction(() => !window.readDiscHistoryDiagnostic().pending)
      const observed = await capture(direction, wanted)
      assert.deepEqual(observed.project, expected.project)
      assert.equal(observed.png.pixels, expected.png.pixels)
    }
  } finally { await page.close() }
})

for (const [key, role, input, value] of [
  ['title', 'Game Title', '#game-title', 'Archive Title'],
  ['developer', 'Additional Text', '#game-metadata-developer', 'Archive Studio'],
  ['discNumber', 'Additional Text', '#game-metadata-disc-number', '3'],
  ['copyright', 'Legal Text', '#game-metadata-copyright', 'Archive Studio 2026'],
]) {
  test('Disc printed text visibility retains earlier history and export for ' + key, { timeout: 120_000 }, async () => {
    const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
    try {
      await page.goto(origin + route)
      await page.locator('[data-smoke-id="home-new-disc"]').click()
      await reveal(page, 'Game')
      await reveal(page, 'Additional metadata')
      await page.locator(input).fill(value)
      await reveal(page, 'Export Options')
      const guide = page.getByLabel('Safe zone guide', { exact: true })
      await guide.check()
      await revealInspectorRole(page, role)
      await reveal(page, 'Project File')
      const toggle = page.locator('[data-smoke-id="disc-sidebar-text-' + key + '"] input[type="checkbox"]').first()
      const history = () => page.evaluate(() => window.readDiscHistoryDiagnostic())
      const before = await captureProjectAndPng(page, 'before')
      const previous = await history()
      const originallyEnabled = await toggle.isChecked()
      await toggle.setChecked(!originallyEnabled)
      const after = await captureProjectAndPng(page, 'applied')
      const changed = await history()
      assert.equal(after.project.project.discText.settings[key], !originallyEnabled)
      assert.notEqual(after.png.pixels, before.png.pixels)
      assert.equal(changed.revision, previous.revision + 1)
      assert.equal(changed.past, Math.min(4, previous.past + 1))
      for (const [direction, expected] of [['undo', before], ['redo', after]]) {
        assert.equal(await page.evaluate(d => window.stepDiscHistoryDiagnostic(d), direction), 'committed')
        await page.waitForFunction(() => !window.readDiscHistoryDiagnostic().pending)
        assert.equal(await toggle.isChecked(), expected.project.project.discText.settings[key])
        assert.equal(await guide.isChecked(), true)
        const result = await captureProjectAndPng(page, direction)
        assert.deepEqual(result.project, expected.project)
        assert.equal(result.png.pixels, expected.png.pixels)
      }
      for (const expectedGuide of [true, false]) {
        assert.equal(await page.evaluate(() => window.stepDiscHistoryDiagnostic('undo')), 'committed')
        await page.waitForFunction(() => !window.readDiscHistoryDiagnostic().pending)
        assert.equal(await toggle.isChecked(), originallyEnabled)
        assert.equal(await guide.isChecked(), expectedGuide)
      }
    } finally { await page.close() }
  })
}

for (const [key,role,authored] of [
  ['title','Game Title','Manual Archive Title'],
  ['copyright','Legal Text','Manual curved legal text'],
  ['customNote','Additional Text','Disc archive note'],
]) {
  test('Disc inline content keeps the previous edit and restores the printed result for ' + key, { timeout: 120_000 }, async () => {
    const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
    try {
      await page.goto(origin + route)
      await page.locator('[data-smoke-id="home-new-disc"]').click()
      await reveal(page, 'Export Options')
      const guide = page.getByLabel('Safe zone guide', { exact: true })
      await guide.check()
      await revealInspectorRole(page, role)
      const row = page.locator('[data-smoke-id="disc-sidebar-text-' + key + '"]')
      await row.getByRole('checkbox').check()
      await reveal(page, 'Project File')
      const original = await captureProjectAndPng(page, 'before')
      const previous = await page.evaluate(() => window.readDiscHistoryDiagnostic())
      await row.getByRole('button', { name: 'Edit in preview' }).click()
      const captures = await page.evaluate(() => window.discLegacyCaptureCount)
      await page.locator('[data-smoke-id="inline-text-input"]').fill(authored)
      await page.locator('[data-smoke-id="inline-text-done"]').click()
      if (key === 'customNote') assert.equal(await page.evaluate(() => window.discLegacyCaptureCount), captures)
      const changed = await captureProjectAndPng(page, 'applied')
      const text = changed.project.project.discText
      assert.equal(key === 'title' ? text.titleValue : text.values[key], authored)
      if (key !== 'customNote') assert.equal(text.valueSources[key], 'manual')
      assert.notEqual(changed.png.pixels, original.png.pixels)
      const history = await page.evaluate(() => window.readDiscHistoryDiagnostic())
      assert.equal(history.revision, previous.revision + 1)
      assert.equal(history.past, Math.min(4, previous.past + 1))
      for (const [direction,expected] of [['undo',original],['redo',changed]]) {
        assert.equal(await page.evaluate(d => window.stepDiscHistoryDiagnostic(d), direction), 'committed')
        await page.waitForFunction(() => !window.readDiscHistoryDiagnostic().pending)
        assert.equal(await guide.isChecked(), true)
        const output = await captureProjectAndPng(page, direction)
        assert.deepEqual(output.project, expected.project)
        assert.equal(output.png.pixels, expected.png.pixels)
      }
    } finally { await page.close() }
  })
}

test('Disc HTML source and the plain custom note both survive a history round trip', { timeout: 120_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await revealInspectorRole(page, 'Additional Text')
    const row = page.locator('[data-smoke-id="disc-sidebar-text-customNote"]')
    await row.getByRole('checkbox').check()
    await row.getByRole('button', { name: 'Edit in preview' }).click()
    await page.locator('[data-smoke-id="inline-text-input"]').fill('Original note')
    await page.locator('[data-smoke-id="inline-text-done"]').click()
    await reveal(page, 'Project File')
    const original = await captureProjectAndPng(page, 'before')
    await row.getByRole('button', { name: 'Edit in preview' }).click()
    await page.locator('[data-smoke-id="inline-text-tab-html"]').click()
    await page.locator('[data-smoke-id="inline-text-html-source"]').fill('<b>Archive</b> note')
    await page.locator('[data-smoke-id="inline-text-done"]').click()
    const edited = await captureProjectAndPng(page, 'applied')
    assert.match(edited.project.project.discText.htmlSources.customNote, /<(b|strong)>Archive<\//)
    assert.equal(edited.project.project.discText.values.customNote, 'Archive note')
    assert.notEqual(edited.png.pixels, original.png.pixels)
    const step = async direction => {
      assert.equal(await page.evaluate(d => window.stepDiscHistoryDiagnostic(d), direction), 'committed')
      await page.waitForFunction(() => !window.readDiscHistoryDiagnostic().pending)
    }
    await step('undo')
    const enabledSource = await captureProjectAndPng(page, 'source-mode')
    assert.equal(enabledSource.project.project.discText.values.customNote, 'Original note')
    assert.match(enabledSource.project.project.discText.htmlSources.customNote, /Original note/)
    await step('undo')
    const undone = await captureProjectAndPng(page, 'undo')
    assert.deepEqual(undone.project, original.project)
    assert.equal(undone.png.pixels, original.png.pixels)
    await step('redo')
    await step('redo')
    const redone = await captureProjectAndPng(page, 'redo')
    assert.deepEqual(redone.project, edited.project)
    assert.equal(redone.png.pixels, edited.png.pixels)
  } finally { await page.close() }
})

for (const action of ['Apply to legal text','Use ESRB M','Find rating/legal candidates']) {
  test('Disc rating and legal suggestions retain earlier history for ' + action, { timeout: 120_000 }, async () => {
    const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
    try {
      await page.route('**/*', request => request.request().url().startsWith(origin + '/') ||
        /^(blob|data):/.test(request.request().url()) ? request.continue() : request.abort())
      await page.goto(origin + route)
      await page.locator('[data-smoke-id="home-new-disc"]').click()
      await reveal(page, 'Game')
      await reveal(page, 'Additional metadata')
      await start(page, incomingAppId)
      await rejectLogo(page, incomingAppId)
      await page.waitForFunction(id => window.readDiscSteamReceipt().revisions.some(entry => entry.game.appId === id), incomingAppId)
      await drain(page)
      const appliesLegal = action !== 'Use ESRB M'
      const appliesRating = action !== 'Apply to legal text'
      if (appliesLegal) {
        await page.locator('#game-metadata-copyright').fill('')
        await revealInspectorRole(page, 'Legal Text')
        await page.locator('[data-smoke-id="disc-sidebar-mode-copyright"]').selectOption('straight')
        await page.locator('[data-smoke-id="disc-sidebar-text-copyright"] input[type="checkbox"]').uncheck()
      }
      if (appliesRating) await page.locator('#game-metadata-rating-system').selectOption('none')
      await reveal(page, 'Export Options')
      const guide = page.getByLabel('Safe zone guide', { exact: true })
      await guide.check()
      await reveal(page, 'Project File')
      const baseline = await captureProjectAndPng(page, 'before')
      const before = await page.evaluate(() => window.readDiscHistoryDiagnostic())
      assert.ok(before.past > 0)
      await page.getByRole('button', { name: action, exact: true }).click()
      await page.waitForFunction(([rating,copyright,legal]) => {
        const p = window.readDiscHistoryProject()
        return (!rating || p.metadata.ratingSystem === 'ESRB' && p.ratingBadge.layout.enabled) &&
          (!copyright || p.metadata.copyrightText === legal && p.discText.settings.copyright && p.discText.layout.copyright.mode === 'curved')
      }, [appliesRating,appliesLegal,legal])
      const changed = await captureProjectAndPng(page, 'applied')
      const project = changed.project.project
      if (appliesRating) assert.equal(project.metadata.ratingValue, 'M')
      if (appliesLegal) assert.equal(project.discText.valueSources.copyright, 'metadata')
      assert.notEqual(changed.png.pixels, baseline.png.pixels)
      const after = await page.evaluate(() => window.readDiscHistoryDiagnostic())
      assert.equal(after.revision, before.revision + 1)
      assert.equal(after.past, Math.min(4,before.past + 1))
      for (const [direction,expected] of [['undo',baseline],['redo',changed]]) {
        assert.equal(await page.evaluate(d => window.stepDiscHistoryDiagnostic(d), direction), 'committed')
        await page.waitForFunction(() => !window.readDiscHistoryDiagnostic().pending)
        assert.equal(await guide.isChecked(), true)
        const output = await captureProjectAndPng(page, direction)
        assert.deepEqual(output.project, expected.project)
        assert.equal(output.png.pixels, expected.png.pixels)
      }
    } finally { await page.close() }
  })
}

for (const [key,role,field,label] of [['title','Game Title','x','X'], ['copyright','Legal Text','arcDegrees','Arc'], ['title','Game Title','backgroundOpacity','Opacity'], ['title','Game Title','x','Move handle'], ['copyright','Legal Text','x','Move handle']]) {
  test('held Disc text gesture preserves history and reaches Save and PNG once for ' + key + ' ' + label, { timeout: 120_000 }, async () => {
    const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
    try {
      await page.goto(origin + route)
      await page.locator('[data-smoke-id="home-new-disc"]').click()
      await reveal(page, 'Game')
      await reveal(page, 'Additional metadata')
      const move = label === 'Move handle'
      const style = field === 'backgroundOpacity'
      const section = style ? 'styles' : 'layout'
      await page.locator(key === 'title' ? '#game-title' : '#game-metadata-copyright').fill(key === 'title' ? 'Archive Studio Edition' : 'Archive Studio. All rights reserved. '.repeat(6).trim())
      await reveal(page, 'Export Options')
      const guide = page.getByLabel('Safe zone guide', { exact: true })
      await guide.check()
      await revealInspectorRole(page, role)
      const row = page.locator('[data-smoke-id="disc-sidebar-text-' + key + '"]')
      await row.getByRole('checkbox').check()
      if (style) {
        await row.getByRole('button', { name: 'Edit in preview' }).click()
        await page.locator('[data-smoke-id="inline-text-tab-art"]').click()
        await page.locator('[data-smoke-id="inline-text-checkbox-background"]').check()
        await page.locator('[data-smoke-id="inline-text-done"]').click()
      }
      await reveal(page, 'Project File')
      const before = await captureProjectAndPng(page, 'before')
      await row.getByRole('button', { name: 'Edit in preview' }).click()
      await page.locator('[data-smoke-id="inline-text-tab-' + (style ? 'art' : 'utilities') + '"]').click()
      const slider = page.getByRole('slider', { name: move ? (key === 'copyright' ? 'Angle' : 'X') : label, exact: true })
      const pointerTarget = move ? page.locator('[data-smoke-id="inline-text-move-handle"]') : slider
      const read = () => page.evaluate(([key,field,section]) => {
        const { revision, past } = window.readDiscHistoryDiagnostic()
        return { revision, past, value: window.readDiscHistoryProject().discText[section][key][field] }
      }, [key,field,section])
      const initial = await read()
      async function hold(fraction) {
        await pointerTarget.scrollIntoViewIfNeeded()
        const box = await pointerTarget.boundingBox()
        assert.ok(box)
        const y = box.y + box.height / 2
        await page.mouse.move(box.x + box.width / 2, y)
        await page.mouse.down()
        const dx = (fraction - 0.5) * (move ? 150 : box.width)
        await page.mouse.move(box.x + box.width / 2 + dx, y + (move ? 8 : 0), { steps: 5 })
        await drain(page)
        return Number(await slider.inputValue())
      }
      const value = await hold(field === 'arcDegrees' ? 0.12 : 0.67)
      assert.notEqual(value, initial.value)
      assert.deepEqual(await read(), initial, 'the accepted document must stay pinned while the range is held')
      await page.evaluate(() => window.armDiscHistoryOutput('applied'))
      for (const [button,part] of [['Save Project','project'],['Export PNG','png']]) {
        await page.getByRole('button', { name: button, exact: true }).press('Enter')
        await page.waitForFunction(part => !!window.readDiscHistoryOutput('applied')?.[part], part)
      }
      await page.mouse.up()
      await drain(page)
      const applied = await page.evaluate(() => {
        window.finishDiscHistoryOutput('applied')
        return window.readDiscHistoryOutput('applied')
      })
      const savedValue = applied.project.project.discText[section][key][field]
      assert.ok(Math.abs(savedValue - value) <= Number(await slider.getAttribute('step')) / 2)
      assert.notEqual(applied.png.pixels, before.png.pixels)
      const committed = { revision: initial.revision + 1, past: Math.min(4, initial.past + 1), value: savedValue }
      assert.deepEqual(await read(), committed)
      await pointerTarget.evaluate(node => node.addEventListener('pointerdown', event => { node.dataset.activePointer = String(event.pointerId) }, { once: true }))
      assert.notEqual(await hold(0.34), value)
      await pointerTarget.evaluate(node => {
        const pointerId = Number(node.dataset.activePointer)
        if (!Number.isInteger(pointerId) || pointerId <= 0) throw Error('Missing pointer id')
        node.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId }))
      })
      await page.mouse.up()
      await drain(page)
      assert.deepEqual(await read(), committed)
      assert.equal(Number(await slider.inputValue()), value)
      assert.equal(await page.evaluate(() => window.stepDiscHistoryDiagnostic('undo')), 'committed')
      await page.waitForFunction(() => !window.readDiscHistoryDiagnostic().pending)
      assert.equal(await guide.isChecked(), true)
      const undone = await captureProjectAndPng(page, 'undo')
      assert.deepEqual(undone.project, before.project)
      assert.equal(undone.png.pixels, before.png.pixels)
    } finally { await page.close() }
  })
}

for (const control of ['alignment','legal mode','layout preset','style preset']) {
  test('Disc printed text appearance preserves earlier history for ' + control, { timeout: 120_000 }, async () => {
    const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
    try {
      const legal = control === 'legal mode'
      const key = legal ? 'copyright' : 'title'
      await page.goto(origin + route)
      await page.locator('[data-smoke-id="home-new-disc"]').click()
      await reveal(page, 'Game')
      await reveal(page, 'Additional metadata')
      await page.locator(legal ? '#game-metadata-copyright' : '#game-title').fill('Archive label')
      await reveal(page, 'Export Options')
      const guide = page.getByLabel('Safe zone guide', { exact: true })
      await guide.check()
      await revealInspectorRole(page, legal ? 'Legal Text' : 'Game Title')
      const row = page.locator('[data-smoke-id="disc-sidebar-text-' + key + '"]')
      await row.getByRole('checkbox').check()
      if (control === 'alignment') {
        await row.getByRole('button', { name: 'Edit in preview' }).click()
        await page.locator('[data-smoke-id="inline-text-input"]').fill('Archive label\nB')
        await page.locator('[data-smoke-id="inline-text-done"]').click()
      }
      await reveal(page, 'Project File')
      const original = await captureProjectAndPng(page, 'before')
      const previous = await page.evaluate(() => window.readDiscHistoryDiagnostic())
      const initial = original.project.project.discText
      if (legal) {
        await page.locator('[data-smoke-id="disc-sidebar-mode-copyright"]').selectOption(
          initial.layout.copyright.mode === 'curved' ? 'straight' : 'curved')
      } else {
        await row.getByRole('button', { name: 'Edit in preview' }).click()
        const tab = control === 'alignment' ? 'text' : 'presets'
        await page.locator('[data-smoke-id="inline-text-tab-' + tab + '"]').click()
        const select = control === 'alignment' ? 'align' : control.replace(' ', '-')
        const choice = control === 'alignment' ? 'right' : control === 'layout preset' ? 'title-bottom' : 'metallic'
        await page.locator('[data-smoke-id="inline-text-select-' + select + '"]').selectOption(choice)
        await page.locator('[data-smoke-id="inline-text-done"]').click()
      }
      const edited = await captureProjectAndPng(page, 'applied')
      const changed = edited.project.project.discText
      if (legal) assert.notEqual(changed.layout[key].mode, initial.layout[key].mode)
      if (control === 'alignment') assert.equal(changed.layout[key].align, 'right')
      if (control === 'layout preset') assert.notEqual(changed.layout[key].y, initial.layout[key].y)
      if (control === 'style preset') assert.notDeepEqual(changed.styles[key], initial.styles[key])
      assert.notEqual(edited.png.pixels, original.png.pixels)
      const history = await page.evaluate(() => window.readDiscHistoryDiagnostic())
      assert.equal(history.revision, previous.revision + 1)
      assert.equal(history.past, Math.min(4, previous.past + 1))
      for (const [direction,expected] of [['undo',original],['redo',edited]]) {
        assert.equal(await page.evaluate(d => window.stepDiscHistoryDiagnostic(d), direction), 'committed')
        await page.waitForFunction(() => !window.readDiscHistoryDiagnostic().pending)
        assert.equal(await guide.isChecked(), true)
        const result = await captureProjectAndPng(page, direction)
        assert.deepEqual(result.project, expected.project)
        assert.equal(result.png.pixels, expected.png.pixels)
      }
    } finally { await page.close() }
  })
}

test('Open preserves the fitted two-line title and straight legal text after layout and style presets', { timeout: 120_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await reveal(page, 'Game')
    await reveal(page, 'Additional metadata')
    await page.locator('#game-title').fill('Archive fixture')
    await page.locator('#game-metadata-copyright').fill('Copyright 2026 Archive Studio')
    for (const [key,role] of [['title','Game Title'], ['copyright','Legal Text']]) {
      await revealInspectorRole(page, role)
      await page.locator('[data-smoke-id="disc-sidebar-text-' + key + '"] input[type="checkbox"]').check()
    }
    const title = page.locator('[data-smoke-id="disc-sidebar-text-title"]')
    await title.getByRole('button', { name: 'Edit in preview' }).click()
    await page.locator('[data-smoke-id="inline-text-input"]').fill('Archive label\nB')
    await page.locator('[data-smoke-id="inline-text-done"]').click()
    await page.locator('[data-smoke-id="disc-sidebar-mode-copyright"]').selectOption('straight')
    await title.getByRole('button', { name: 'Edit in preview' }).click()
    await page.locator('[data-smoke-id="inline-text-tab-presets"]').click()
    await page.locator('[data-smoke-id="inline-text-select-layout-preset"]').selectOption('title-bottom')
    await page.locator('[data-smoke-id="inline-text-select-style-preset"]').selectOption('metallic')
    await page.locator('[data-smoke-id="inline-text-done"]').click()
    await reveal(page, 'Project File')
    const saved = (await captureProjectAndPng(page, 'applied')).project.project
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-disc"]').waitFor()
    const restored = await page.evaluate(async project => {
      const { restoreSavedProjectState } = await import('/src/project/restoreProjectState.ts')
      const state = await restoreSavedProjectState(project)
      return { title: state.discTextLayout.title, copyright: state.discTextLayout.copyright }
    }, saved)
    assert.deepEqual(restored, { title: saved.discText.layout.title, copyright: saved.discText.layout.copyright })
  } finally { await page.close() }
})

test('Disc number badge mode changes the document and rendered output through history', { timeout: 120_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await reveal(page, 'Game')
    await reveal(page, 'Additional metadata')
    await page.locator('#game-metadata-disc-number').fill('3')
    await revealInspectorRole(page, 'Additional Text')
    const enabled = page.locator('[data-smoke-id="disc-sidebar-text-discNumber"] input[type="checkbox"]').first()
    await enabled.check()
    await reveal(page, 'Project File')
    const display = page.locator('#disc-number-artwork-mode')
    const badge = page.locator('.disc-number-badge-layer')
    assert.equal(await display.inputValue(), 'text')
    const before = await captureProjectAndPng(page, 'before')
    const start = await page.evaluate(() => ({
      history: window.readDiscHistoryDiagnostic(), captures: window.discLegacyCaptureCount,
    }))
    await display.selectOption('badge')
    await badge.waitFor({ state: 'visible' })
    assert.match(await badge.textContent(), /3/)
    await drain(page)
    const changed = await page.evaluate(() => ({
      history: window.readDiscHistoryDiagnostic(), captures: window.discLegacyCaptureCount,
    }))
    assert.equal(changed.captures, start.captures)
    assert.equal(changed.history.revision, start.history.revision + 1)
    assert.equal(changed.history.past, start.history.past + 1)
    const applied = await captureProjectAndPng(page, 'applied')
    assert.equal(applied.project.project.discNumberArtwork.mode, 'badge')
    assert.notEqual(applied.png.pixels, before.png.pixels)
    for (const [direction, mode, expected] of [['undo', 'text', before], ['redo', 'badge', applied]]) {
      assert.equal(await page.evaluate(d => window.stepDiscHistoryDiagnostic(d), direction), 'committed')
      await page.waitForFunction(() => !window.readDiscHistoryDiagnostic().pending)
      assert.equal(await display.inputValue(), mode)
      const output = await captureProjectAndPng(page, direction)
      assert.deepEqual(output.project, expected.project)
      assert.equal(output.png.pixels, expected.png.pixels)
    }
    await enabled.uncheck()
    assert.equal(await badge.count(), 0)
    const hidden = await captureProjectAndPng(page, 'hidden')
    assert.equal(hidden.project.project.discNumberArtwork.mode, 'badge')
    await enabled.check()
    await badge.waitFor({ state: 'visible' })
    assert.equal((await captureProjectAndPng(page, 'shown')).png.pixels, applied.png.pixels)
  } finally { await page.close() }
})

test('authored Classic preset output matches Undo and Redo at the real Save and PNG seams', { timeout: 120_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.route('**/*', request => {
      const url = request.request().url()
      return url.startsWith(origin + '/') || url.startsWith('data:') || url.startsWith('blob:')
        ? request.continue() : request.abort('blockedbyclient')
    })
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await reveal(page, 'Game')
    await reveal(page, 'Additional metadata')
    const title = 'Artwork Backup Test'
    await page.getByRole('textbox', { name: 'Label title', exact: true }).fill(title)
    await revealInspectorRole(page, 'Game Title')
    await page.locator('[data-smoke-id="disc-sidebar-text-title"] input[type="checkbox"]').check()
    await reveal(page, 'Layout Presets')
    await page.getByLabel('Preset', { exact: true }).selectOption('classic-top-title')
    await reveal(page, 'Project File')
    await drain(page)
    const capture = async label => {
      const past = (await receipt(page)).commands.samples
        .filter(sample => sample.boundary === 'export.png' && sample.outcome === 'success').length
      await page.evaluate(label => window.armDiscHistoryOutput(label), label)
      await page.getByRole('button', { name: 'Save Project', exact: true }).click()
      await page.waitForFunction(label => window.readDiscHistoryOutput(label)?.project, label)
      await page.getByRole('button', { name: 'Export PNG', exact: true }).click()
      await page.waitForFunction(label => window.readDiscHistoryOutput(label)?.png, label)
      await page.waitForFunction(past => window.readDiscSteamReceipt().commands.samples
        .filter(sample => sample.boundary === 'export.png' && sample.outcome === 'success').length === past + 1, past)
      await page.evaluate(label => window.finishDiscHistoryOutput(label), label)
      const result = await page.evaluate(label => window.readDiscHistoryOutput(label), label)
      assert.equal(result.project.project.game.manualTitle, title)
      assert.equal(result.project.project.discText.settings.title, true)
      assert.ok(result.png.width > 100 && result.png.height > 100 && result.png.bytes > 1000)
      return result
    }
    const before = await capture('before')
    await page.getByRole('button', { name: 'Apply preset', exact: true }).click()
    await page.waitForFunction(() => window.readDiscSteamReceipt().revisions.at(-1)?.guided.id ===
      'disc:guided-layout:classic-top-title')
    await drain(page)
    const applied = await capture('applied')
    assert.notDeepEqual(before.project, applied.project, 'preset must produce a distinct project')
    assert.notEqual(before.png.pixels, applied.png.pixels, 'authored title layout must produce different rendered pixels')
    const step = async direction => {
      const previous = await page.evaluate(() => window.readDiscHistoryDiagnostic().revision)
      assert.equal(await page.evaluate(direction => window.stepDiscHistoryDiagnostic(direction), direction), 'committed')
      await page.waitForFunction(revision => {
        const state = window.readDiscHistoryDiagnostic()
        return state.revision === revision && !state.pending
      }, previous + 1)
    }
    await step('undo')
    const undone = await capture('undo')
    assert.deepEqual(undone.project, before.project)
    assert.equal(undone.png.pixels, before.png.pixels)
    await step('redo')
    const redone = await capture('redo')
    assert.deepEqual(redone.project, applied.project)
    assert.equal(redone.png.pixels, applied.png.pixels)
  } finally { await page.close() }
})

test('template changes and omission keep every earlier Disc operation reachable in the mounted editor', { timeout: 90_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.route('**/*', request => {
      const url = request.request().url()
      return url.startsWith(origin + '/') || url.startsWith('data:') || url.startsWith('blob:')
        ? request.continue() : request.abort('blockedbyclient')
    })
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await reveal(page, 'Layout Presets')
    await reveal(page, 'Template')
    const template = page.getByLabel('Disc type', { exact: true })
    const titleId = 'disc:guided:game-title:primary'
    const titleSlot = page.locator(`[data-guided-slot-id="${titleId}"]`).last()
    const selectablePreset = page.getByLabel('Preset', { exact: true })
    const capture = async () => page.evaluate(() => ({
      history: window.readDiscHistoryDiagnostic(), project: window.readDiscHistoryProject(),
    }))
    const settle = async (previous, past, future = 0) => {
      await page.waitForFunction(revision => {
        const state = window.readDiscHistoryDiagnostic()
        return state.revision === revision && !state.pending
      }, previous.history.revision + 1, { timeout: 8_000 })
      await drain(page)
      const observed = await capture()
      assert.equal(observed.history.revision, previous.history.revision + 1)
      assert.equal(observed.history.past, past)
      assert.equal(observed.history.future, future)
      return observed
    }
    await selectablePreset.selectOption('classic-top-title')
    await drain(page)
    const blank = await capture()
    await page.getByRole('button', { name: 'Apply preset', exact: true }).click()
    const applied = await settle(blank, 1)
    assert.equal(applied.project.template.variant, 'standardPrintableDisc')
    await titleSlot.waitFor()
    await template.selectOption('stickyLabelDisc')
    const review = page.getByRole('region', { name: 'Review disc placement changes' })
    assert.equal(await review.count(), 0)
    const switched = await settle(applied, 2)
    assert.equal(switched.project.template.variant, 'stickyLabelDisc')
    assert.deepEqual(switched.project.editor, applied.project.editor)
    assert.equal(await template.inputValue(), 'stickyLabelDisc')
    await titleSlot.click()
    await page.getByRole('menuitem', { name: 'Remove Game Title from layout', exact: true }).click()
    const omitted = await settle(switched, 3)
    assert.deepEqual(omitted.project.editor.guidedLayout.omittedSlotIds, [titleId])
    await titleSlot.waitFor({ state: 'detached' })
    assert.equal(await page.getByRole('button', { name: 'Reset guided progress' }).count(), 0)
    await drain(page)
    assert.deepEqual(await capture(), omitted, 'removing a guide publishes just one edit')

    const step = async (previous, expected, direction, past, future) => {
      assert.equal(await page.evaluate(step => window.stepDiscHistoryDiagnostic(step), direction), 'committed')
      const result = await settle(previous, past, future)
      assert.deepEqual(result.project, expected.project)
      assert.equal(await template.inputValue(), expected.project.template.variant)
      const workflow = expected.project.editor?.guidedLayout
      await titleSlot.waitFor({ state: workflow && !workflow.omittedSlotIds.includes(titleId) ? 'visible' : 'detached' })
      return result
    }
    let current = omitted
    const entries = [blank, applied, switched, omitted]
    for (let past = 2; past >= 0; past--) current = await step(current, entries[past], 'undo', past, 3 - past)
    for (let past = 1; past <= 3; past++) current = await step(current, entries[past], 'redo', past, 3 - past)
  } finally { await page.close() }
})

test('Steam import after same-content Save As is one exact undoable edit', { timeout: 90_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.route('**/*', request => {
      const url = request.request().url()
      return url.startsWith(origin + '/') || url.startsWith('data:') || url.startsWith('blob:')
        ? request.continue() : request.abort('blockedbyclient')
    })
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await reveal(page, 'Layout Presets')
    await page.getByLabel('Preset', { exact: true }).selectOption('classic-top-title')
    await page.getByRole('button', { name: 'Apply preset', exact: true }).click()
    await page.waitForFunction(() => window.readDiscHistoryProject().editor?.guidedLayout)
    await reveal(page, 'Game')
    await reveal(page, 'Project File')
    const read = () => page.evaluate(() => ({
      state: window.readDiscHistoryDiagnostic(), project: window.readDiscHistoryProject(),
    }))
    const card = page.locator('.selected-game-card')
    async function verifyGameCard(selection) {
      if (!selection) {
        assert.equal(await card.count(), 0)
        return
      }
      assert.equal(await card.locator('h3').innerText(), selection.title)
      assert.equal(await card.getByText('App ID', { exact: true }).locator('xpath=following-sibling::dd').innerText(), String(selection.appId))
    }
    const prior = await read()
    await verifyGameCard(prior.project.game.selectedSteamGame)
    assert.equal(prior.state.path, null)
    assert.equal(prior.state.past, 1)
    await start(page, newer.id)
    await page.evaluate(() => window.armDiscHistoryOutput('before'))
    await page.getByRole('button', { name: 'Save Project', exact: true }).click()
    await page.waitForFunction(() => Boolean(window.readDiscHistoryDiagnostic().path) &&
      !window.readDiscHistoryDiagnostic().dirty)
    const saved = await read()
    assert.equal(saved.state.revision, prior.state.revision)
    assert.deepEqual(saved.project, prior.project)
    assert.equal(await page.evaluate(id => window.discSteamTransportFixture.pending(id), newer.id), true)
    await page.evaluate(id => window.discSteamTransportFixture.resolveLogo(id), newer.id)
    await page.waitForFunction(({ id, revision }) => {
      const state = window.readDiscHistoryDiagnostic()
      return !state.pending && state.revision === revision && window.readDiscHistoryProject().game.selectedSteamGame?.appId === id
    }, { id: newer.id, revision: saved.state.revision + 1 }, { timeout: 12_000 })
    const imported = await read()
    await verifyGameCard(imported.project.game.selectedSteamGame)
    assert.equal(imported.state.past, 2)
    assert.equal(imported.state.path, saved.state.path)
    assert.equal(imported.state.dirty, true)
    assert.equal(imported.project.titleArtwork.imageDataUrl, newer.dataUrl)
    assert.equal(imported.project.titleArtwork.defaultSteamLogo.imageDataUrl, newer.dataUrl)
    assert.equal(imported.project.discText.values.appId, String(newer.id))
    assert.equal(imported.project.discText.valueSources.copyright, 'metadata')
    assert.ok(imported.project.editor.guidedLayout.completedSlotIds.includes('disc:guided:game-title:primary'))
    const step = async (direction, expected, revision) => {
      assert.equal(await page.evaluate(direction => window.stepDiscHistoryDiagnostic(direction), direction), 'committed')
      await page.waitForFunction(revision => {
        const state = window.readDiscHistoryDiagnostic()
        return !state.pending && state.revision === revision
      }, revision, { timeout: 8_000 })
      const observed = await read()
      assert.equal(observed.state.path, saved.state.path)
      assert.equal(observed.state.dirty, expected.state.dirty)
      assert.deepEqual(observed.project, expected.project)
      await verifyGameCard(expected.project.game.selectedSteamGame)
    }
    await step('undo', saved, imported.state.revision + 1)
    await step('redo', imported, imported.state.revision + 2)
    assert.equal(await page.evaluate(() => window.discSteamTransportFixture.requested()), 1)
  } finally { await page.close() }
})

test('imported artwork preview, package write, and PNG agree through Undo and Redo', { timeout: 120_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.route('**/*', request => {
      const url = request.request().url()
      return url.startsWith(origin + '/') || url.startsWith('data:') || url.startsWith('blob:')
        ? request.continue() : request.abort('blockedbyclient')
    })
    await page.goto(origin + route)
    const relayDirectory = process.env.SBLS_DISC_HISTORY_PACKAGE_RELAY
    if (relayDirectory) {
      await page.waitForFunction(() => typeof window.enableDiscHistoryPackageRelay === 'function')
      await page.evaluate(() => window.enableDiscHistoryPackageRelay())
    }
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await reveal(page, 'Layout Presets')
    await page.getByLabel('Preset', { exact: true }).selectOption('classic-top-title')
    await page.getByRole('button', { name: 'Apply preset', exact: true }).click()
    await page.waitForFunction(() => {
      const state = window.readDiscHistoryDiagnostic()
      return state.past === 1 && !state.pending
    })
    await reveal(page, 'Game')
    await reveal(page, 'Project File')
    const art = page.locator('[data-smoke-id="disc-preview"]')
      .getByRole('img', { name: 'Game title artwork', exact: true })
    const capture = async (label, expectedArtwork) => {
      if (expectedArtwork) {
        await art.waitFor({ timeout: 8_000 })
        assert.deepEqual(await art.evaluate(async element => {
          const image = element instanceof HTMLImageElement ? element : element.querySelector('img')
          await image.decode()
          return { source: image.getAttribute('src'), width: image.naturalWidth }
        }), { source: expectedArtwork, width: newer.width })
      } else await art.waitFor({ state: 'detached', timeout: 8_000 })
      const priorExports = (await receipt(page)).commands.samples
        .filter(sample => sample.boundary === 'export.png' && sample.outcome === 'success').length
      await page.evaluate(label => window.armDiscHistoryOutput(label), label)
      await page.getByRole('button', { name: 'Save Project', exact: true }).click()
      await page.waitForFunction(label => window.readDiscHistoryOutput(label)?.project &&
        !window.readDiscHistoryDiagnostic().dirty, label, { timeout: 12_000 })
      await page.getByRole('button', { name: 'Export PNG', exact: true }).click()
      await page.waitForFunction(({ label, priorExports }) => window.readDiscHistoryOutput(label)?.png &&
        window.readDiscSteamReceipt().commands.samples
          .filter(sample => sample.boundary === 'export.png' && sample.outcome === 'success').length === priorExports + 1,
      { label, priorExports }, { timeout: 12_000 })
      await page.evaluate(label => window.finishDiscHistoryOutput(label), label)
      return page.evaluate(label => window.readDiscHistoryOutput(label), label)
    }
    const before = await capture('before', null)
    await start(page, newer.id)
    await page.evaluate(id => window.discSteamTransportFixture.resolveLogo(id), newer.id)
    await page.waitForFunction(id => {
      const state = window.readDiscHistoryDiagnostic()
      return !state.pending && state.past === 2 && window.readDiscHistoryProject().game.selectedSteamGame?.appId === id
    }, newer.id, { timeout: 12_000 })
    const imported = await capture('applied', newer.dataUrl)
    assert.equal(imported.project.project.game.selectedSteamGame.appId, newer.id)
    assert.equal(imported.project.assetUrls.filter(url => url === newer.dataUrl).length, 1,
      'both title roles share one asset in the encoded write request')
    assert.ok(!before.project.assetUrls.includes(newer.dataUrl))
    const assetIndex = imported.project.assetUrls.indexOf(newer.dataUrl)
    for (const ownerId of ['disc.title.current', 'disc.title.default']) {
      const [binding, extra] = imported.project.plan.captures.filter(item => item.ownerId === ownerId)
      assert.equal(extra, undefined)
      assert.equal(binding?.decision.dataUrlIndex, assetIndex)
    }
    assert.notEqual(imported.png.pixels, before.png.pixels)
    const step = async direction => {
      const previous = await page.evaluate(() => window.readDiscHistoryDiagnostic().revision)
      assert.equal(await page.evaluate(direction => window.stepDiscHistoryDiagnostic(direction), direction), 'committed')
      await page.waitForFunction(revision => {
        const current = window.readDiscHistoryDiagnostic()
        return current.revision === revision && !current.pending
      }, previous + 1, { timeout: 8_000 })
    }
    await step('undo')
    const undone = await capture('undo', null)
    assert.deepEqual(undone.project, before.project)
    assert.equal(undone.png.pixels, before.png.pixels)
    await step('redo')
    const redone = await capture('redo', newer.dataUrl)
    assert.deepEqual(redone.project, imported.project)
    assert.equal(redone.png.pixels, imported.png.pixels)
    if (relayDirectory) {
      for (const label of ['before', 'applied', 'undo', 'redo']) {
        const raw = await page.evaluate(label => window.readDiscHistoryPackageRequest(label), label)
        assert.ok(raw.length > 20, 'the production Save command emitted a complete native request')
        await writeFile(join(relayDirectory, label + '.request'), Uint8Array.from(raw), { flag: 'wx' })
      }
    }
  } finally { await page.close() }
})

test('mounted logo layout Reset preserves the import and preset Undo steps', { timeout: 90_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.route('**/*', request => {
      const url = request.request().url()
      return url.startsWith(origin + '/') || url.startsWith('data:') || url.startsWith('blob:')
        ? request.continue() : request.abort('blockedbyclient')
    })
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await reveal(page, 'Game')
    await reveal(page, 'Layout Presets')
    await revealInspectorRole(page, 'Game Title')
    const current = () => page.evaluate(() => window.readDiscHistoryProject())
    const settle = (past, future) => page.waitForFunction(({ past, future }) => {
      const state = window.readDiscHistoryDiagnostic()
      return !state.pending && state.past === past && state.future === future
    }, { past, future }, { timeout: 8_000 })
    const original = await current()
    await start(page, newer.id)
    await page.evaluate(id => window.discSteamTransportFixture.resolveLogo(id), newer.id)
    await settle(1, 0)
    const imported = await current()
    assert.equal(imported.game.selectedSteamGame?.appId, newer.id)
    await page.getByLabel('Preset', { exact: true }).selectOption('centered-logo-archive')
    await page.getByRole('button', { name: 'Apply preset', exact: true }).click()
    await settle(2, 0)
    const applied = await current()
    await page.getByRole('button', { name: 'Reset game logo layout', exact: true }).click()
    await settle(3, 0)
    const reset = await current()
    assert.notDeepEqual(reset.titleArtwork.layout, applied.titleArtwork.layout)
    assert.equal(reset.titleArtwork.imageDataUrl, newer.dataUrl)
    assert.deepEqual(reset, { ...applied, titleArtwork: { ...applied.titleArtwork, layout: reset.titleArtwork.layout } })
    for (const [index, expected] of [applied, imported, original].entries()) {
      assert.equal(await page.evaluate(() => window.stepDiscHistoryDiagnostic('undo')), 'committed')
      await settle(2 - index, index + 1)
      assert.deepEqual(await current(), expected)
    }
    for (const [index, expected] of [imported, applied, reset].entries()) {
      assert.equal(await page.evaluate(() => window.stepDiscHistoryDiagnostic('redo')), 'committed')
      await settle(index + 1, 2 - index)
      assert.deepEqual(await current(), expected)
    }
  } finally { await page.close() }
})

// Compare every decoded pixel, using the mounted logo boxes as the independent
// placement oracle. A hidden face must be completely unchanged.
function measureLogoChanges(before, after, boxes) {
  assert.deepEqual([after.width, after.height], [before.width, before.height])
  const extents = boxes.map(() => ({ count: 0, left: Infinity, top: Infinity, right: -1, bottom: -1 }))
  const a = new Uint32Array(before.data.buffer)
  const b = new Uint32Array(after.data.buffer)
  for (let i = 0; i < a.length; i++) {
    if (a[i] === b[i]) continue
    const x = i % before.width, y = Math.floor(i / before.width)
    const index = boxes.findIndex(box => x >= box.left - 3 && x <= box.right + 3 &&
      y >= box.top - 3 && y <= box.bottom + 3)
    assert.ok(index >= 0, `unexpected changed pixel at ${x}, ${y}`)
    const extent = extents[index]
    extent.count++
    extent.left = Math.min(extent.left, x)
    extent.right = Math.max(extent.right, x)
    extent.top = Math.min(extent.top, y)
    extent.bottom = Math.max(extent.bottom, y)
  }
  for (const [i, extent] of extents.entries()) {
    assert.ok(extent.count > 0, 'expected visible logo ink')
    assert.ok(extent.right - extent.left >= (boxes[i].right - boxes[i].left) * 0.65)
    assert.ok(extent.bottom - extent.top >= (boxes[i].bottom - boxes[i].top) * 0.65)
  }
  return extents
}

for (const surface of ['cover', 'tray', 'spine']) {
  test(`bundled Case company logos paint only their mounted ${surface} boxes in the production PNG`,
    { timeout: 120_000 }, async t => {
      const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
      try {
        await page.goto(origin + route)
        await page.locator('[data-smoke-id="home-new-case-insert"]').click()
        const pane = surface === 'cover' ? 'cover' : 'tray'
        await page.getByRole('tab', { name: surface === 'spine' ? 'Spine' : pane === 'cover' ? 'Front' : 'Back', exact: true }).click()
        await revealInspectorRole(page, surface === 'spine' ? 'Company Logo' : 'Company Logos')
        await reveal(page, 'Project File')
        const checkbox = page.getByRole('checkbox', { name: 'Show developer logo', exact: true })
        const capture = async label => {
          const output = await captureProjectAndPng(page, label, true)
          return decodePngRgba(Buffer.from(output.pngBase64, 'base64'))
        }
        const baseline = await capture('before')
        await checkbox.check()
        const bundled = await capture('applied')
        const preview = page.locator(`[data-smoke-id="case-preview-${pane}"]`)
        const logos = preview.locator(surface === 'spine' ? '.case-insert-spine-overlay-logo' : '.case-insert-template-logo')
        const readBoxes = () => logos.evaluateAll((nodes, dims) => nodes.map(node => {
          const img = node.matches('img') ? node : node.querySelector('img')
          const area = node.closest('.case-insert-preview').getBoundingClientRect()
          const rect = node.getBoundingClientRect()
          return {
            left: (rect.left - area.left) * dims.width / area.width,
            right: (rect.right - area.left) * dims.width / area.width,
            top: (rect.top - area.top) * dims.height / area.height,
            bottom: (rect.bottom - area.top) * dims.height / area.height,
            image: [img?.naturalWidth, img?.naturalHeight],
          }
        }), { width: bundled.width, height: bundled.height })
        const boxes = await readBoxes()
        assert.equal(boxes.length, surface === 'spine' ? 2 : 1)
        assert.ok(boxes.every(box => box.image[0] === 480 && box.image[1] === 180))
        t.diagnostic(JSON.stringify(measureLogoChanges(baseline, bundled, boxes)))
        await checkbox.uncheck()
        assert.equal(await logos.count(), 0)
        measureLogoChanges(baseline, await capture('hidden'), [])
        await checkbox.check()
        measureLogoChanges(bundled, await capture('shown'), [])
        if (surface === 'spine') {
          await page.locator('[data-smoke-id="case-spine-mirror-toggle"]').click()
          await checkbox.nth(1).uncheck()
          const left = await capture('undo')
          measureLogoChanges(baseline, left, [boxes[0]])
          measureLogoChanges(left, bundled, [boxes[1]])
        }
        const uploadId = (surface === 'spine' ? 'left-spine' : pane) + '-developer-logo-upload'
        for (const source of ['bundled', 'custom']) {
          if (source === 'custom') {
            await page.locator('#' + uploadId).setInputFiles({
              name: 'off-center-logo.png', mimeType: 'image/png', buffer: Buffer.from(newer.bytes),
            })
            await page.waitForFunction(() => [...document.querySelectorAll('.case-insert-preview img')]
              .some(img => img.naturalWidth === 30 && img.naturalHeight === 19))
          }
          const readSlot = () => page.evaluate(({ surface, pane }) => {
            const { project, revision } = window.readCaseSteamDiagnostic()
            const owner = surface === 'spine' ? project.caseInsert.spine.left : project.caseInsert.templates[pane]
            return { slot: owner.logoSlots.find(s => s.label === 'Developer logo'), revision }
          }, { surface, pane })
          const before = await readSlot()
          if (source === 'bundled') {
            assert.equal(before.slot.imageDataUrl, null)
            assert.equal(before.slot.imageSize, null)
          } else {
            assert.equal(before.slot.imageDataUrl, newer.dataUrl)
            assert.deepEqual(before.slot.imageSize.contentBounds, newer.bounds)
            measureLogoChanges(baseline, await capture('source-mode'), await readBoxes())
          }
          const layer = logos.first()
          await layer.scrollIntoViewIfNeeded()
          const box = await layer.boundingBox()
          assert.ok(box)
          const x = box.x + box.width / 2, y = box.y + box.height / 2
          await page.mouse.move(x, y)
          await page.mouse.down()
          await page.mouse.move(x, y - 20, { steps: 4 })
          await page.mouse.up()
          await drain(page)
          const moved = await readSlot()
          assert.ok(moved.slot.layout.y < before.slot.layout.y, source + ' logo drag')
          assert.equal(moved.revision, before.revision + 1)
          assert.equal(moved.slot.id, before.slot.id)
          assert.deepEqual(moved.slot.imageSource, before.slot.imageSource)
          assert.equal(await page.evaluate(() => window.stepCaseHistoryDiagnostic('undo')), 'committed')
          await page.waitForFunction(() => !window.readCaseSteamDiagnostic().pending)
          assert.deepEqual((await readSlot()).slot, before.slot)
        }
        if (surface === 'cover') {
          await checkbox.uncheck()
          await page.getByRole('checkbox', { name: 'Show publisher logo', exact: true }).check()
          const publisher = await capture('undo')
          measureLogoChanges(baseline, publisher, await readBoxes())
          const extras = page.getByRole('region', { name: 'Additional publisher logos', exact: true })
          await extras.getByRole('button', { name: 'Add additional logo', exact: true }).click()
          const repeated = await readBoxes()
          assert.equal(repeated.length, 2)
          measureLogoChanges(publisher, await capture('redo'), [repeated[1]])
        }
      } finally { await page.close() }
    })
}

test('Case surface tabs retain keyboard focus across sheets and the separate Mirror action', async () => {
  const page = await browser.newPage({ viewport: { width: 900, height: 650 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-case-insert"]').click()
    const list = page.getByRole('tablist', { name: 'Case insert surfaces' })
    const tab = name => list.getByRole('tab', { name, exact: true })
    const mirror = page.locator('[data-smoke-id="case-spine-mirror-toggle"]')
    const assertSelected = async (name, focused = true) => {
      assert.deepEqual(await list.getByRole('tab').allTextContents(), ['Front', 'Back', 'Spine'])
      assert.equal(await list.getByRole('tab', { selected: true }).textContent(), name)
      assert.equal(await list.locator('[tabindex="0"]').textContent(), name)
      assert.equal(await page.getByRole('tabpanel', { name, exact: true }).count(), 1)
      if (focused) assert.equal(await tab(name).evaluate(el => el === document.activeElement), true)
    }
    await assertSelected('Front', false)
    await tab('Back').click()
    await assertSelected('Back')
    await page.keyboard.press('ArrowRight')
    await assertSelected('Spine')
    assert.equal(await mirror.count(), 1)
    assert.equal(await list.locator('[aria-pressed]').count(), 0)
    assert.equal(await tab('Spine').evaluate(el => el.matches(':focus-visible')), true)
    await page.keyboard.press('Tab')
    assert.equal(await mirror.evaluate(el => el === document.activeElement), true)
    await assertSelected('Spine', false)
    await page.keyboard.press('Shift+Tab')
    await assertSelected('Spine')
    await page.keyboard.press('ArrowLeft')
    await assertSelected('Back')
    assert.equal(await mirror.count(), 0)
    for (const [key, name] of [['End', 'Spine'], ['ArrowRight', 'Front'], ['ArrowLeft', 'Spine'], ['Home', 'Front']]) {
      await page.keyboard.press(key)
      await assertSelected(name)
    }
    await reveal(page, 'Template')
    const metrics = page.locator('.template-metrics')
    assert.match(await metrics.innerText(), /Cover Sheet/)
    assert.equal(await metrics.locator('xpath=ancestor::details[1]').getByRole('combobox').count(), 0)
    await tab('Spine').click()
    assert.match(await metrics.innerText(), /Tray Card/)
    await page.locator('.case-insert-sidebar').hover()
    await page.mouse.wheel(0, 560)
    await page.waitForFunction(() => document.querySelector('.case-insert-sidebar').scrollTop > 80)
    const pinned = await list.evaluate(node => {
      const row = node.parentElement.getBoundingClientRect()
      const sidebar = node.closest('aside').getBoundingClientRect()
      return Math.abs(row.top - sidebar.top)
    })
    assert.ok(pinned <= 1, 'Scrolled content should not peek above the tab row')
    await tab('Back').click()
    await assertSelected('Back')

  } finally { await page.close() }
})

test('paired spine developer logos add one history entry and preserve earlier edits', { timeout: 75_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-case-insert"]').click()
    await page.getByRole('tab', { name: 'Back', exact: true }).click()
    await reveal(page, 'Export Options')
    await page.getByRole('checkbox', { name: 'Show trim bounds', exact: true }).check()
    await page.getByRole('tab', { name: 'Spine', exact: true }).click()
    await revealInspectorRole(page, 'Company Logo')
    const read = () => page.evaluate(() => {
      const { project, past } = window.readCaseSteamDiagnostic()
      const { left, right, mirrored } = project.caseInsert.spine
      return { past, mirrored, guides: project.caseInsert.export.guideIds,
        slots: [left, right].map(side => side.logoSlots.map(s => ({ id: s.id, label: s.label, enabled: s.enabled }))) }
    })
    const guide = await read()
    assert.equal(guide.mirrored, true)
    const developer = page.getByRole('checkbox', { name: 'Show developer logo', exact: true })
    assert.equal(await developer.isChecked(), false)
    await developer.check()
    await drain(page)
    const enabled = await read()
    const section = page.getByRole('region', { name: 'Additional developer logos', exact: true })
    await section.getByRole('button', { name: 'Add additional logo', exact: true }).click()
    await drain(page)
    const added = await read()
    assert.deepEqual(added.guides, guide.guides)
    for (const [i, slots] of added.slots.entries()) {
      assert.ok(enabled.slots[i].some(s => s.enabled && s.label === 'Developer logo'))
      assert.equal(slots.length, enabled.slots[i].length + 1)
    }
    assert.notEqual(added.slots[0].at(-1).id, added.slots[1].at(-1).id)
    assert.deepEqual([guide.past, enabled.past, added.past], [1, 2, 3])
    for (const prior of [enabled, guide]) {
      assert.equal(await page.evaluate(() => window.stepCaseHistoryDiagnostic('undo')), 'committed')
      await page.waitForFunction(() => !window.readCaseSteamDiagnostic().pending)
      assert.deepEqual(await read(), prior)
    }
    for (const prior of [enabled, added]) {
      assert.equal(await page.evaluate(() => window.stepCaseHistoryDiagnostic('redo')), 'committed')
      await page.waitForFunction(() => !window.readCaseSteamDiagnostic().pending)
      assert.deepEqual(await read(), prior)
    }
    const pair = () => page.evaluate(() => {
      const { project, past, revision } = window.readCaseSteamDiagnostic()
      const { left, right } = project.caseInsert.spine
      return { past, revision, logos: [left, right].map(s => s.logoSlots.find(slot => slot.label === 'Developer logo')) }
    })
    const before = await pair()
    await page.locator('#left-spine-developer-logo-upload-alignment-preset').selectOption({ label: 'Stacked right upper' })
    const aligned = await pair()
    assert.equal(aligned.past, before.past + 1)
    for (const logo of aligned.logos) assert.deepEqual([logo.layout.x, logo.layout.y], [80, 72])
    await page.locator('#left-spine-developer-logo-upload').setInputFiles({ name: 'linked.png', mimeType: 'image/png', buffer: Buffer.from(newer.bytes) })
    await page.waitForFunction(expected => window.readCaseSteamDiagnostic().project.caseInsert.spine.right.logoSlots
      .some(slot => slot.label === 'Developer logo' && slot.imageDataUrl === expected), newer.dataUrl)
    const loaded = await pair()
    for (const logo of loaded.logos) assert.deepEqual(logo.imageSize.contentBounds, newer.bounds)
    await reveal(page, 'Project File')
    const slider = page.locator('#left-spine-developer-logo-upload-scale')
    await slider.scrollIntoViewIfNeeded()
    const box = await slider.boundingBox()
    assert.ok(box)
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width * 0.7, box.y + box.height / 2, { steps: 4 })
    const shown = Number(await slider.inputValue())
    assert.notEqual(shown, loaded.logos[0].layout.scale)
    assert.deepEqual(await pair(), loaded)
    await page.evaluate(() => window.armDiscHistoryOutput('before'))
    await page.getByRole('button', { name: 'Save Project', exact: true }).press('Enter')
    await page.waitForFunction(() => !!window.readDiscHistoryOutput('before')?.project)
    await page.mouse.up()
    await page.getByRole('button', { name: 'Export PNG', exact: true }).press('Enter')
    await page.waitForFunction(() => !!window.readDiscHistoryOutput('before')?.png)
    const saved = await page.evaluate(() => {
      window.finishDiscHistoryOutput('before')
      return window.readDiscHistoryOutput('before').project.project.caseInsert.spine
    })
    for (const side of ['left', 'right']) assert.equal(saved[side].logoSlots.find(s => s.label === 'Developer logo').layout.scale, shown)
    assert.equal((await pair()).revision, loaded.revision + 1)
  } finally { await page.close() }
})

test('Tray company logos preserve the guide Undo through a primary toggle and an additional developer logo', { timeout: 75_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-case-insert"]').click()
    await page.getByRole('tab', { name: 'Back', exact: true }).click()
    await reveal(page, 'Export Options')
    await page.getByRole('checkbox', { name: 'Show trim bounds', exact: true }).check()
    await revealInspectorRole(page, 'Company Logos')
    const read = () => page.evaluate(() => {
      const { project, past } = window.readCaseSteamDiagnostic()
      return { past, guides: project.caseInsert.export.guideIds, slots: project.caseInsert.templates.tray.logoSlots.map(s => ({ id: s.id, enabled: s.enabled })) }
    })
    const guide = await read()
    const developer = page.getByRole('checkbox', { name: 'Show developer logo', exact: true })
    assert.equal(await developer.isChecked(), false)
    await developer.check()
    await drain(page)
    const enabled = await read()
    const section = page.getByRole('region', { name: 'Additional developer logos', exact: true })
    await section.getByRole('button', { name: 'Add additional logo', exact: true }).click()
    await drain(page)
    const added = await read()
    assert.deepEqual(added.guides, guide.guides)
    assert.notDeepEqual(enabled.slots, guide.slots)
    assert.equal(added.slots.length, enabled.slots.length + 1)
    assert.deepEqual([guide.past, enabled.past, added.past], [1, 2, 3])
    for (const prior of [enabled, guide]) {
      assert.equal(await page.evaluate(() => window.stepCaseHistoryDiagnostic('undo')), 'committed')
      await page.waitForFunction(() => !window.readCaseSteamDiagnostic().pending)
      assert.deepEqual(await read(), prior)
    }
    for (const prior of [enabled, added]) {
      assert.equal(await page.evaluate(() => window.stepCaseHistoryDiagnostic('redo')), 'committed')
      await page.waitForFunction(() => !window.readCaseSteamDiagnostic().pending)
      assert.deepEqual(await read(), prior)
    }
    const getLogo = () => page.evaluate(() => {
      const { project, revision, past } = window.readCaseSteamDiagnostic()
      return { primary: project.caseInsert.templates.tray.logoSlots.find(s => s.label === 'Developer logo'), revision, past }
    })
    const alignedBefore = await getLogo()
    await page.locator('#tray-developer-logo-upload-alignment-preset').selectOption({ label: 'Stacked right upper' })
    const aligned = await getLogo()
    assert.deepEqual([aligned.primary.layout.x, aligned.primary.layout.y], [80, 72])
    assert.equal(aligned.past, alignedBefore.past + 1)
    await page.locator('#tray-developer-logo-upload').setInputFiles({ name: 'developer.png', mimeType: 'image/png', buffer: Buffer.from(newer.bytes) })
    await page.waitForFunction(expected => window.readCaseSteamDiagnostic().project.caseInsert.templates.tray.logoSlots
      .some(slot => slot.label === 'Developer logo' && slot.imageDataUrl === expected), newer.dataUrl)
    const loaded = await getLogo()
    assert.equal(loaded.primary.imageDataUrl, newer.dataUrl)
    assert.deepEqual(loaded.primary.imageSize.contentBounds, newer.bounds)
    await reveal(page, 'Project File')
    const slider = page.locator('input[type="range"]#tray-developer-logo-upload-scale')
    await slider.scrollIntoViewIfNeeded()
    const box = await slider.boundingBox()
    assert.ok(box)
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width * 0.7, box.y + box.height / 2, { steps: 4 })
    const shown = Number(await slider.inputValue())
    assert.notEqual(shown, loaded.primary.layout.scale)
    assert.deepEqual(await getLogo(), loaded)
    await page.evaluate(() => window.armDiscHistoryOutput('before'))
    await page.getByRole('button', { name: 'Save Project', exact: true }).press('Enter')
    await page.waitForFunction(() => !!window.readDiscHistoryOutput('before')?.project)
    await page.mouse.up()
    await page.getByRole('button', { name: 'Export PNG', exact: true }).press('Enter')
    await page.waitForFunction(() => !!window.readDiscHistoryOutput('before')?.png)
    const saved = await page.evaluate(() => {
      window.finishDiscHistoryOutput('before')
      return window.readDiscHistoryOutput('before').project.project.caseInsert.templates.tray.logoSlots
    })
    assert.equal(saved.find(s => s.id === loaded.primary.id).layout.scale, shown)
    assert.equal((await getLogo()).revision, loaded.revision + 1)
  } finally { await page.close() }
})

test('linked spine background and logo visibility are independent undoable edits', { timeout: 75_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-case-insert"]').click()
    await page.getByRole('tab', { name: 'Back', exact: true }).click()
    await reveal(page, 'Export Options')
    await page.getByRole('checkbox', { name: 'Show trim bounds', exact: true }).check()
    await page.getByRole('tab', { name: 'Spine', exact: true }).click()
    const read = () => page.evaluate(() => {
      const { project, past } = window.readCaseSteamDiagnostic()
      const { left, right } = project.caseInsert.spine
      return { past, guides: project.caseInsert.export.guideIds, background: [left.background.enabled, right.background.enabled],
        logo: [left.titleArtwork.enabled, right.titleArtwork.enabled], captures: window.discLegacyCaptureCount }
    })
    const guide = await read()
    await revealInspectorRole(page, 'Background Image')
    await page.getByRole('checkbox', { name: 'Show background image', exact: true }).setChecked(!guide.background[0])
    await drain(page)
    const background = await read()
    await revealInspectorRole(page, 'Vertical Game Logo or Game Title')
    await page.getByRole('checkbox', { name: 'Show game logo', exact: true }).setChecked(!guide.logo[0])
    await drain(page)
    const logo = await read()
    assert.deepEqual(background.background, guide.background.map(value => !value))
    assert.deepEqual(logo.logo, guide.logo.map(value => !value))
    assert.deepEqual(logo.guides, guide.guides)
    assert.deepEqual([guide.past, background.past, logo.past], [1, 2, 3])
    assert.equal(logo.captures, guide.captures)
    for (const prior of [background, guide]) {
      assert.equal(await page.evaluate(() => window.stepCaseHistoryDiagnostic('undo')), 'committed')
      await page.waitForFunction(() => !window.readCaseSteamDiagnostic().pending)
      const restored = await read()
      assert.deepEqual([restored.past, restored.guides, restored.background, restored.logo], [prior.past, prior.guides, prior.background, prior.logo])
    }
  } finally { await page.close() }
})

test('mirrored spine artwork preserves the guide and both side-specific slot IDs in Undo', { timeout: 75_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-case-insert"]').click()
    await page.getByRole('tab', { name: 'Back', exact: true }).click()
    await reveal(page, 'Export Options')
    await page.getByRole('checkbox', { name: 'Show trim bounds', exact: true }).check()
    await page.getByRole('tab', { name: 'Spine', exact: true }).click()
    await revealInspectorRole(page, 'Additional Artwork')
    const read = () => page.evaluate(() => {
      const { past, project } = window.readCaseSteamDiagnostic()
      const spine = project.caseInsert.spine
      return { past, guides: project.caseInsert.export.guideIds, mirrored: spine.mirrored,
        sides: [spine.left, spine.right].map(side => ({ enabled: side.additionalArtworkEnabled, ids: side.artworkSlots.map(slot => slot.id) })) }
    })
    const guide = await read()
    assert.equal(guide.mirrored, true)
    assert.ok(guide.sides.every(side => !side.enabled))
    await page.getByRole('checkbox', { name: 'Show additional artwork', exact: true }).check()
    await drain(page)
    const enabled = await read()
    await page.getByRole('button', { name: 'Add artwork element', exact: true }).click()
    await drain(page)
    const added = await read()
    assert.ok(enabled.sides.every(side => side.enabled))
    assert.ok(added.sides.every((side, i) => side.ids.length === guide.sides[i].ids.length + 1))
    assert.notEqual(added.sides[0].ids.at(-1), added.sides[1].ids.at(-1))
    assert.deepEqual(added.guides, guide.guides)
    assert.deepEqual([guide.past, enabled.past, added.past], [1, 2, 3])
    assert.equal(await page.evaluate(() => window.stepCaseHistoryDiagnostic('undo')), 'committed')
    await page.waitForFunction(() => !window.readCaseSteamDiagnostic().pending)
    assert.deepEqual(await read(), enabled)
    assert.equal(await page.evaluate(() => window.stepCaseHistoryDiagnostic('redo')), 'committed')
    await page.waitForFunction(() => !window.readCaseSteamDiagnostic().pending)
    assert.deepEqual(await read(), added)

    const section = page.getByRole('heading', { name: 'Additional Artwork', level: 2 }).locator('xpath=ancestor::details[1]')
    const upload = section.locator('input[type="file"][id^="left-spine-artwork-"]')
    await upload.setInputFiles({ name: 'spines.png', mimeType: 'image/png', buffer: Buffer.from(newer.bytes) })
    await page.waitForFunction(() => window.readCaseArtworkImport()?.status === 'success')
    const current = () => page.evaluate(() => {
      const { project, revision, past } = window.readCaseSteamDiagnostic()
      const { left, right } = project.caseInsert.spine
      return { left: left.artworkSlots.at(-1), right: right.artworkSlots.at(-1), past, revision }
    })
    const loaded = await current()
    assert.equal(loaded.past, 4)
    for (const slot of [loaded.left, loaded.right]) {
      assert.equal(slot.imageDataUrl, newer.dataUrl)
      assert.deepEqual(slot.imageSize.contentBounds, newer.bounds)
    }
    await reveal(page, 'Project File')
    const slider = section.locator('input[type="range"][id$="-local-file-scale"]')
    await slider.scrollIntoViewIfNeeded()
    const box = await slider.boundingBox()
    assert.ok(box)
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width * 0.7, box.y + box.height / 2, { steps: 5 })
    const previewScale = Number(await slider.inputValue())
    assert.notEqual(previewScale, loaded.left.layout.scale)
    assert.deepEqual(await current(), loaded)
    await page.evaluate(() => window.armDiscHistoryOutput('before'))
    await page.getByRole('button', { name: 'Save Project', exact: true }).press('Enter')
    await page.waitForFunction(() => !!window.readDiscHistoryOutput('before')?.project)
    await page.mouse.up()
    await page.getByRole('button', { name: 'Export PNG', exact: true }).press('Enter')
    await page.waitForFunction(() => !!window.readDiscHistoryOutput('before')?.png)
    const saved = await page.evaluate(() => {
      window.finishDiscHistoryOutput('before')
      return window.readDiscHistoryOutput('before').project.project.caseInsert.spine
    })
    for (const side of ['left', 'right']) assert.equal(saved[side].artworkSlots.at(-1).layout.scale, previewScale)
    assert.equal((await current()).revision, loaded.revision + 1)
    const both = await captureProjectAndPng(page, 'applied')
    await revealInspectorRole(page, 'Vertical Game Logo or Game Title')
    await page.locator('[data-smoke-id="case-spine-mirror-toggle"]').click()
    const groups = section.getByRole('checkbox', { name: 'Show additional artwork', exact: true })
    assert.equal(await groups.count(), 2)
    await groups.nth(1).uncheck()
    const oneSide = await read()
    assert.deepEqual(oneSide.sides.map(side => side.enabled), [true, false])
    const hidden = await captureProjectAndPng(page, 'hidden')
    assert.notEqual(hidden.png.pixels, both.png.pixels)
    assert.equal((await current()).right.imageDataUrl, newer.dataUrl)
    assert.equal(await page.evaluate(() => window.stepCaseHistoryDiagnostic('undo')), 'committed')
    await page.waitForFunction(() => !window.readCaseSteamDiagnostic().pending)
    assert.deepEqual((await captureProjectAndPng(page, 'shown')).png, both.png)
    const leftScale = section.locator('input[type="range"][id^="left-spine-artwork-"][id$="-local-file-scale"]')
    const beforeReset = await current()
    await leftScale.locator('xpath=ancestor::fieldset[1]').getByRole('button', { name: 'Reset layout', exact: true }).click()
    await drain(page)
    const reset = await current()
    assert.equal(reset.left.layout.scale, loaded.left.layout.scale)
    assert.deepEqual(reset.right, beforeReset.right)
    assert.equal(reset.past, beforeReset.past + 1)
    assert.equal(await page.evaluate(() => window.stepCaseHistoryDiagnostic('undo')), 'committed')
    await page.waitForFunction(() => !window.readCaseSteamDiagnostic().pending)
    assert.deepEqual((await current()).left, beforeReset.left)
  } finally { await page.close() }
})

test('Case background and title visibility preserve an earlier trim guide', { timeout: 90_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-case-insert"]').click()
    await page.getByRole('tab', { name: 'Back', exact: true }).click()
    await reveal(page, 'Export Options')
    await page.getByRole('checkbox', { name: 'Show trim bounds', exact: true }).check()
    const read = () => page.evaluate(() => {
      const { past, revision, project } = window.readCaseSteamDiagnostic()
      const { background, titleArtwork } = project.caseInsert.templates.tray
      return { past, revision, background: background.enabled, title: titleArtwork.enabled,
        guides: project.caseInsert.export.guideIds, captures: window.discLegacyCaptureCount }
    })
    const original = await read()
    await revealInspectorRole(page, 'Background Image')
    await page.getByRole('checkbox', { name: 'Show background image', exact: true }).setChecked(!original.background)
    await drain(page)
    const background = await read()
    await revealInspectorRole(page, 'Game Title')
    await page.getByRole('checkbox', { name: 'Show game logo', exact: true }).setChecked(!original.title)
    await drain(page)
    const title = await read()
    assert.equal(background.background, !original.background)
    assert.equal(title.title, !original.title)
    assert.deepEqual(title.guides, original.guides)
    assert.deepEqual([original.past, background.past, title.past], [1, 2, 3])
    assert.equal(title.captures, original.captures)
    for (const expected of [background, original]) {
      assert.equal(await page.evaluate(() => window.stepCaseHistoryDiagnostic('undo')), 'committed')
      await page.waitForFunction(() => !window.readCaseSteamDiagnostic().pending)
      const restored = await read()
      assert.deepEqual([restored.background, restored.title, restored.guides],
        [expected.background, expected.title, expected.guides])
    }
  } finally { await page.close() }
})

test('Tray screenshot controls preserve the preceding guide edit and slot identity', { timeout: 90_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-case-insert"]').click()
    await page.getByRole('tab', { name: 'Back', exact: true }).click()
    await reveal(page, 'Export Options')
    await page.getByRole('checkbox', { name: 'Show trim bounds', exact: true }).check()
    await revealInspectorRole(page, 'Screenshots')
    const enabled = page.getByRole('checkbox', { name: 'Show screenshots', exact: true })
    const read = () => page.evaluate(() => {
      const { past, revision, project } = window.readCaseSteamDiagnostic()
      const tray = project.caseInsert.templates.tray
      return { past, revision, enabled: tray.additionalArtworkEnabled, ids: tray.artworkSlots.map(slot => slot.id) }
    })
    const guide = await read()
    const initialCaptures = await page.evaluate(() => window.discLegacyCaptureCount)
    assert.equal(guide.past, 1)
    if (guide.enabled) await enabled.uncheck()
    else await enabled.check()
    await drain(page)
    const toggled = await read()
    if (!toggled.enabled) await enabled.check()
    await drain(page)
    const beforeAdd = await read()
    await page.getByRole('button', { name: 'Add screenshot/supporting art', exact: true }).click()
    await drain(page)
    const added = await read()
    assert.equal(toggled.enabled, !guide.enabled)
    assert.deepEqual(added.ids.slice(0, -1), beforeAdd.ids)
    assert.equal(added.ids.length, beforeAdd.ids.length + 1)
    assert.deepEqual([guide.past, toggled.past, added.past], [1, 2, guide.enabled ? 4 : 3])
    const captureCount = () => page.evaluate(() => window.discLegacyCaptureCount)
    assert.equal(await captureCount(), initialCaptures)
    const slotId = added.ids.at(-1)
    const section = page.getByRole('heading', { name: 'Screenshots', level: 2 }).locator('xpath=ancestor::details[1]')
    const card = section.locator('details.repeated-visual-card').last()
    const slot = () => page.evaluate(id => window.readCaseSteamDiagnostic().project.caseInsert.templates.tray
      .artworkSlots.find(item => item.id === id), slotId)
    await card.locator('input.repeated-visual-card-label-input').fill('Portable screenshot')
    assert.equal((await slot()).label, 'Portable screenshot')
    await card.locator('input[type="file"]').setInputFiles({ name: 'screenshot.png', mimeType: 'image/png', buffer: Buffer.from(newer.bytes) })
    await page.waitForFunction(id => !!window.readCaseSteamDiagnostic().project.caseInsert.templates.tray
      .artworkSlots.find(item => item.id === id)?.imageDataUrl, slotId)
    await page.waitForFunction(() => window.readCaseArtworkImport()?.status === 'success')
    const uploaded = await slot()
    assert.equal(uploaded.imageDataUrl, newer.dataUrl)
    assert.deepEqual(uploaded.imageSize.contentBounds, newer.bounds)
    await card.getByLabel('Fit within frame', { exact: true }).selectOption('crop')
    await card.getByRole('spinbutton', { name: 'Crop zoom value', exact: true }).fill('2')
    const cropSlider = card.getByRole('slider', { name: 'Crop center X', exact: true })
    await cropSlider.scrollIntoViewIfNeeded()
    const track = await cropSlider.boundingBox()
    const beforeCrop = await read()
    await page.mouse.move(track.x + track.width / 2, track.y + track.height / 2)
    await page.mouse.down()
    await page.mouse.move(track.x + track.width * .75, track.y + track.height / 2, { steps: 3 })
    assert.equal((await read()).revision, beforeCrop.revision)
    await page.mouse.up()
    await drain(page)
    assert.equal((await read()).revision, beforeCrop.revision + 1)
    assert.equal((await slot()).reservedArtworkViewport.zoom, 2)
    assert.ok((await slot()).reservedArtworkViewport.focalPosition.xPercent > 50)
    await reveal(page, 'Project File')
    const original = await captureProjectAndPng(page, 'before')
    const beforeDrag = await read()
    const image = page.locator(`[data-preview-editable-id="case:tray:artworkSlots:${slotId}"]`)
    await image.scrollIntoViewIfNeeded()
    const bounds = await image.boundingBox()
    const x = bounds.x + bounds.width / 2, y = bounds.y + bounds.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 22, y + 8, { steps: 4 })
    await drain(page)
    assert.deepEqual((await slot()).layout, uploaded.layout)
    assert.equal((await read()).revision, beforeDrag.revision)
    await page.mouse.up()
    await drain(page)
    assert.notDeepEqual((await slot()).layout, uploaded.layout)
    assert.equal((await read()).revision, beforeDrag.revision + 1)
    const moved = await captureProjectAndPng(page, 'applied')
    assert.notEqual(moved.png.pixels, original.png.pixels)

    await enabled.uncheck()
    assert.deepEqual((await slot()).imageDataUrl, newer.dataUrl)
    const hidden = await captureProjectAndPng(page, 'hidden')
    assert.notEqual(hidden.png.pixels, moved.png.pixels)
    await enabled.check()
    const restored = await captureProjectAndPng(page, 'shown')
    assert.deepEqual(restored.png, moved.png)
    const beforeDelete = await read()
    await card.getByRole('button', { name: 'Delete portable screenshot' }).click()
    assert.equal(await slot(), undefined)
    assert.equal((await read()).revision, beforeDelete.revision + 1)
    assert.equal(await captureCount(), initialCaptures)
    assert.equal(await page.evaluate(() => window.stepCaseHistoryDiagnostic('undo')), 'committed')
    await page.waitForFunction(() => !window.readCaseSteamDiagnostic().pending)
    assert.equal((await slot()).imageDataUrl, newer.dataUrl)
    assert.equal((await slot()).id, slotId)
    assert.deepEqual((await captureProjectAndPng(page, 'undo')).png, moved.png)
    assert.equal(await page.evaluate(() => window.stepCaseHistoryDiagnostic('redo')), 'committed')
    await page.waitForFunction(() => !window.readCaseSteamDiagnostic().pending)
    assert.equal(await slot(), undefined)
    assert.deepEqual((await captureProjectAndPng(page, 'redo')).png, hidden.png)

  } finally { await page.close() }
})

for (const target of ['screenshot', 'game logo']) {
test(`Save and export finish a held ${target} slider once and cancellation discards the next draft`, { timeout: 120_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-case-insert"]').click()
    await page.getByRole('tab', { name: 'Back', exact: true }).click()
    const screenshot = target === 'screenshot'
    const role = screenshot ? 'Screenshots' : 'Game Title'
    await revealInspectorRole(page, role)
    await page.getByRole('checkbox', { name: screenshot ? 'Show screenshots' : 'Show game logo', exact: true }).check()
    const section = page.getByRole('heading', { name: role, level: 2 }).locator('xpath=ancestor::details[1]')
    if (screenshot) await section.getByRole('button', { name: 'Add screenshot/supporting art' }).click()
    const card = section.locator(screenshot ? 'details.repeated-visual-card' : '.case-insert-title-artwork-control')
    await card.locator('input[type="file"]').setInputFiles({ name: 'held.png', mimeType: 'image/png', buffer: Buffer.from(newer.bytes) })
    const slider = card.locator(screenshot ? 'input[type="range"][id$="-local-file-x"]' : 'input[type="range"][id$="-x"]')
    await page.waitForFunction(grouped => {
      const tray = window.readCaseSteamDiagnostic().project.caseInsert.templates.tray
      return !!(grouped ? tray.artworkSlots[0] : tray.titleArtwork).imageDataUrl
    }, screenshot)
    await reveal(page, 'Project File')
    const read = () => page.evaluate(grouped => {
      const { project, revision } = window.readCaseSteamDiagnostic()
      const tray = project.caseInsert.templates.tray
      return { x: (grouped ? tray.artworkSlots[0] : tray.titleArtwork).layout.x, revision }
    }, screenshot)
    const savedSlot = output => {
      const tray = output.project.project.caseInsert.templates.tray
      return screenshot ? tray.artworkSlots[0] : tray.titleArtwork
    }
    async function hold(fraction) {
      await slider.scrollIntoViewIfNeeded()
      const box = await slider.boundingBox()
      const start = box.x + box.width / 2, y = box.y + box.height / 2
      await page.mouse.move(start, y)
      await page.mouse.down()
      await page.mouse.move(box.x + box.width * fraction, y, { steps: 5 })
      await drain(page)
      return Number(await slider.inputValue())
    }
    const before = await read()
    const live = await hold(0.77)
    assert.notEqual(live, before.x)
    assert.deepEqual(await read(), before)
    await page.evaluate(() => window.armDiscHistoryOutput('before'))
    await page.getByRole('button', { name: 'Export PNG', exact: true }).press('Enter')
    await page.waitForFunction(() => !!window.readDiscHistoryOutput('before')?.png)
    assert.deepEqual(await read(), { x: live, revision: before.revision + 1 })
    await page.getByRole('button', { name: 'Save Project', exact: true }).press('Enter')
    await page.waitForFunction(() => !!window.readDiscHistoryOutput('before')?.project)
    await page.mouse.up()
    const exported = await page.evaluate(() => { window.finishDiscHistoryOutput('before'); return window.readDiscHistoryOutput('before') })
    assert.equal(savedSlot(exported).layout.x, live)
    assert.deepEqual((await captureProjectAndPng(page, 'shown')).png, exported.png)
    const prior = await read()
    const next = await hold(0.25)
    assert.notEqual(next, live)
    await page.evaluate(() => window.armDiscHistoryOutput('applied'))
    await page.getByRole('button', { name: 'Save Project', exact: true }).press('Enter')
    await page.waitForFunction(() => !!window.readDiscHistoryOutput('applied')?.project)
    assert.deepEqual(await read(), { x: next, revision: prior.revision + 1 })
    await page.getByRole('button', { name: 'Export PNG', exact: true }).press('Enter')
    await page.waitForFunction(() => !!window.readDiscHistoryOutput('applied')?.png)
    await page.mouse.up()
    const saved = await page.evaluate(() => { window.finishDiscHistoryOutput('applied'); return window.readDiscHistoryOutput('applied') })
    assert.equal(savedSlot(saved).layout.x, next)
    assert.notEqual(saved.png.pixels, exported.png.pixels)
    const committed = await read()
    await slider.evaluate(node => node.addEventListener('pointerdown', event => { node.dataset.activePointer = String(event.pointerId) }, { once: true }))
    assert.notEqual(await hold(0.61), committed.x)
    assert.deepEqual(await read(), committed)
    // Chromium captures on its internal thumb. Deliver cancellation with the observed pointer ID.
    await slider.evaluate(node => {
      const pointerId = Number(node.dataset.activePointer)
      if (!Number.isInteger(pointerId) || pointerId <= 0) throw Error('Expected the real gesture pointer ID')
      node.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId }))
    })
    await drain(page)
    assert.deepEqual(await read(), committed)
    assert.equal(Number(await slider.inputValue()), committed.x)
    await page.mouse.up()
  } finally { await page.close() }
})
}

test('removed or replaced screenshot slots reject an older decoded upload', { timeout: 90_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-case-insert"]').click()
    await page.getByRole('tab', { name: 'Back', exact: true }).click()
    await revealInspectorRole(page, 'Screenshots')
    await page.getByRole('checkbox', { name: 'Show screenshots' }).check()
    const add = page.getByRole('button', { name: 'Add screenshot/supporting art' })
    await add.click()
    const section = page.getByRole('heading', { name: 'Screenshots', level: 2 }).locator('xpath=ancestor::details[1]')
    const read = () => page.evaluate(() => {
      const { revision, project } = window.readCaseSteamDiagnostic()
      return { revision, slots: project.caseInsert.templates.tray.artworkSlots }
    })
    const original = await read()
    await page.evaluate(() => { window.screenshotValidationGate = new Promise(resolve => { window.releaseScreenshotValidation = resolve }) })
    await section.locator('input[type="file"]').setInputFiles({ name: 'stale.png', mimeType: 'image/png', buffer: Buffer.from(newer.bytes) })
    await page.waitForFunction(() => window.readDiscSteamImageValidation().length === 1)
    await section.getByRole('button', { name: /^Delete / }).click()
    await add.click()
    const replacement = await read()
    assert.equal(replacement.slots[0].id, original.slots[0].id)
    await page.evaluate(() => window.releaseScreenshotValidation())
    await page.waitForFunction(() => window.readCaseArtworkImport()?.status === 'cancelled')
    assert.deepEqual(await read(), replacement)
  } finally { await page.close() }
})

test('Tray feature bullets preserve the preceding guide edit and remain undoable', { timeout: 120_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-case-insert"]').click()
    await page.getByRole('tab', { name: 'Back', exact: true }).click()
    await reveal(page, 'Export Options')
    const trim = page.getByRole('checkbox', { name: 'Show trim bounds', exact: true })
    await trim.check()
    await revealInspectorRole(page, 'Feature Bullets / Callouts')
    const list = page.locator('[data-smoke-id="case-sidebar-text-list-tray-tray-feature-bullets"]')
    const enabled = list.getByRole('checkbox', { name: 'Feature bullets', exact: true })
    const read = () => page.evaluate(() => {
      const state = window.readCaseSteamDiagnostic()
      const field = state.project.caseInsert.templates.tray.textLists.find(value => value.id === 'tray-feature-bullets')
      return { revision: state.revision, past: state.past, enabled: field.enabled, items: field.items, captures: window.discLegacyCaptureCount }
    })
    const seed = await read()
    assert.equal(seed.past, 1)
    await enabled.check()
    await drain(page)
    const checked = await read()
    await list.getByRole('button', { name: 'Add item', exact: true }).click()
    await drain(page)
    const added = await read()
    assert.deepEqual(added.items, ['New item'])
    assert.deepEqual([checked.revision, added.revision], [seed.revision + 1, seed.revision + 2])
    assert.deepEqual([checked.past, added.past], [2, 3])
    assert.deepEqual([checked.captures, added.captures], [seed.captures, seed.captures])
    await list.getByRole('button', { name: 'Edit in preview' }).click()
    const input = page.locator('[data-smoke-id="inline-text-input"]')
    await input.fill('Portable feature', { timeout: 5_000 })
    await page.locator('[data-smoke-id="inline-text-done"]').click({ timeout: 5_000 })
    const typed = await read()
    assert.deepEqual(typed.items, ['Portable feature'])
    assert.equal(typed.past, added.past + 1)
    assert.equal(typed.captures, seed.captures)
    await reveal(page, 'Project File')
    const saved = await captureProjectAndPng(page, 'applied')
    const savedList = saved.project.project.caseInsert.templates.tray.textLists.find(entry => entry.id === 'tray-feature-bullets')
    assert.deepEqual(savedList.items, typed.items)
    for (const expected of [added, checked, seed]) {
      assert.equal(await page.evaluate(() => window.stepCaseHistoryDiagnostic('undo')), 'committed')
      await page.waitForFunction(() => !window.readCaseSteamDiagnostic().pending)
      const restored = await read()
      assert.deepEqual(restored.items, expected.items)
      assert.equal(restored.enabled, expected.enabled)
      assert.equal(await trim.isChecked(), true)
    }
    const undone = await captureProjectAndPng(page, 'undo')
    assert.notEqual(undone.png.pixels, saved.png.pixels)
    for (const expected of [checked, added, typed]) {
      assert.equal(await page.evaluate(() => window.stepCaseHistoryDiagnostic('redo')), 'committed')
      await page.waitForFunction(() => !window.readCaseSteamDiagnostic().pending)
      assert.deepEqual((await read()).items, expected.items)
    }
    const redone = await captureProjectAndPng(page, 'redo')
    assert.deepEqual(redone.png, saved.png)
  } finally { await page.close() }
})

test('typing in an empty Tray list preserves spaces and starts a second item', { timeout: 90_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-case-insert"]').click()
    await page.getByRole('tab', { name: 'Back', exact: true }).click()
    await revealInspectorRole(page, 'Feature Bullets / Callouts')
    const list = page.locator('[data-smoke-id="case-sidebar-text-list-tray-tray-feature-bullets"]')
    await list.getByRole('checkbox', { name: 'Feature bullets', exact: true }).check()
    await list.getByRole('button', { name: 'Add item' }).click()
    await list.getByRole('button', { name: 'Edit in preview' }).click()
    const input = page.locator('[data-smoke-id="inline-text-input"]')
    await input.fill('')
    await input.pressSequentially('Portable feature', { timeout: 5_000 })
    assert.match(await input.inputValue(), /Portable feature$/)
    const plainItems = await page.evaluate(() => window.readCaseSteamDiagnostic().project.caseInsert.templates.tray.textLists
      .find(entry => entry.id === 'tray-feature-bullets').items)
    assert.deepEqual(plainItems, ['Portable feature'])
    await input.press('Enter')
    await input.pressSequentially('Second item')
    await page.locator('[data-smoke-id="inline-text-done"]').click()
    await reveal(page, 'Project File')
    const saved = await captureProjectAndPng(page, 'applied')
    const savedList = saved.project.project.caseInsert.templates.tray.textLists.find(entry => entry.id === 'tray-feature-bullets')
    assert.equal(savedList.contentMode, 'html')
    assert.deepEqual(savedList.items, ['\u2022 Portable feature', '\u2022 Second item'])
  } finally { await page.close() }
})

for (const pane of ['cover', 'tray']) {
  test('Case ' + pane + ' game-title edits preserve the prior guide and metadata source', { timeout: 90_000 }, async () => {
    const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
    try {
      await page.goto(origin + route)
      await page.locator('[data-smoke-id="home-new-case-insert"]').click()
      await page.getByRole('tab', { name: 'Back', exact: true }).click()
      await reveal(page, 'Export Options')
      await page.getByRole('checkbox', { name: 'Show trim bounds', exact: true }).check()
      await page.getByRole('tab', { name: pane === 'cover' ? 'Front' : 'Back', exact: true }).click()
      await revealInspectorRole(page, 'Game Title')
      const card = page.locator('[data-smoke-id="case-sidebar-text-block-' + pane + '-' + pane + '-title-text"]')
      const enabled = card.getByRole('checkbox', { name: 'Show Game Title Text', exact: true })
      const read = () => page.evaluate(p => {
        const state = window.readCaseSteamDiagnostic()
        const block = state.project.caseInsert.templates[p].textBlocks.find(b => b.id === p + '-title-text')
        return { text: block.value, source: block.source, enabled: block.enabled, past: state.past, captures: window.discLegacyCaptureCount }
      }, pane)
      const seed = await read()
      assert.equal(seed.past, 1)
      await enabled.check()
      await drain(page)
      const shown = await read()
      await card.getByRole('button', { name: 'Edit in preview' }).click()
      await page.locator('[data-smoke-id="inline-text-input"]').fill('Authored ' + pane)
      await page.locator('[data-smoke-id="inline-text-done"]').click()
      await drain(page)
      const typed = await read()
      assert.deepEqual([typed.text, typed.source], ['Authored ' + pane, 'manual'])
      assert.deepEqual([shown.past, typed.past], [2, 3])
      assert.deepEqual([shown.captures, typed.captures], [seed.captures, seed.captures])
      await reveal(page, 'Project File')
      const saved = await captureProjectAndPng(page, 'applied')
      for (const expected of [shown, seed]) {
        assert.equal(await page.evaluate(() => window.stepCaseHistoryDiagnostic('undo')), 'committed')
        await page.waitForFunction(() => !window.readCaseSteamDiagnostic().pending)
        const actual = await read()
        assert.deepEqual([actual.enabled, actual.source, actual.text], [expected.enabled, expected.source, expected.text])
      }
      for (let i = 0; i < 2; i++) {
        assert.equal(await page.evaluate(() => window.stepCaseHistoryDiagnostic('redo')), 'committed')
        await page.waitForFunction(() => !window.readCaseSteamDiagnostic().pending)
      }
      const restored = await captureProjectAndPng(page, 'redo')
      assert.deepEqual(restored.png, saved.png)
      await card.getByRole('button', { name: 'Edit in preview' }).click()
      await page.locator('[data-smoke-id="inline-text-tab-utilities"]').click({ timeout: 5_000 })
      await page.locator('[data-smoke-id="inline-text-use-metadata-source"]').click({ timeout: 5_000 })
      await page.locator('[data-smoke-id="inline-text-done"]').click()
      const rebound = await read()
      assert.equal(rebound.source, 'metadata')
      assert.equal(rebound.past, typed.past + 1)
      assert.equal(await page.evaluate(() => window.stepCaseHistoryDiagnostic('undo')), 'committed')
      await page.waitForFunction(() => !window.readCaseSteamDiagnostic().pending)
      assert.deepEqual((await read()).text, typed.text)
    } finally { await page.close() }
  })
}

test('mirrored and independent spine edits preserve the earlier guide and opposite title', { timeout: 120_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-case-insert"]').click()
    await page.getByRole('tab', { name: 'Back', exact: true }).click()
    await reveal(page, 'Export Options')
    await page.getByRole('checkbox', { name: 'Show trim bounds', exact: true }).check()
    await page.getByRole('tab', { name: 'Spine', exact: true }).click()
    await revealInspectorRole(page, 'Vertical Game Logo or Game Title')
    const mirror = page.locator('[data-smoke-id="case-spine-mirror-toggle"]')
    assert.equal(await mirror.getAttribute('aria-pressed'), 'true')
    const read = () => page.evaluate(() => {
      const { project, past } = window.readCaseSteamDiagnostic()
      const { left, right, mirrored } = project.caseInsert.spine
      return { mirrored, left: left.title.value, right: right.title.value, past, captures: window.discLegacyCaptureCount }
    })
    const seed = await read()
    const typeTitle = async (side, value) => {
      await page.locator('[data-smoke-id="case-sidebar-edit-spine-title-' + side + '"]').click()
      await page.locator('[data-smoke-id="inline-text-input"]').fill(value)
      await page.locator('[data-smoke-id="inline-text-done"]').click()
      await drain(page)
    }
    await typeTitle('left', 'Both spines')
    const both = await read()
    await mirror.click()
    const separate = await read()
    await typeTitle('right', 'Right only')
    const split = await read()
    assert.deepEqual([both.left, both.right, split.left, split.right], ['Both spines', 'Both spines', 'Both spines', 'Right only'])
    assert.deepEqual([seed.past, both.past, separate.past, split.past], [1, 2, 3, 4])
    assert.deepEqual([both.captures, separate.captures, split.captures], [seed.captures, seed.captures, seed.captures])
    await reveal(page, 'Project File')
    const saved = await captureProjectAndPng(page, 'applied')
    for (const expected of [separate, both, seed]) {
      assert.equal(await page.evaluate(() => window.stepCaseHistoryDiagnostic('undo')), 'committed')
      await page.waitForFunction(() => !window.readCaseSteamDiagnostic().pending)
      const actual = await read()
      assert.deepEqual([actual.left, actual.right, actual.mirrored], [expected.left, expected.right, expected.mirrored])
    }
    for (const expected of [both, separate, split]) {
      assert.equal(await page.evaluate(() => window.stepCaseHistoryDiagnostic('redo')), 'committed')
      await page.waitForFunction(() => !window.readCaseSteamDiagnostic().pending)
      const actual = await read()
      assert.deepEqual([actual.left, actual.right, actual.mirrored], [expected.left, expected.right, expected.mirrored])
    }
    assert.deepEqual((await captureProjectAndPng(page, 'redo')).png, saved.png)
  } finally { await page.close() }
})

test('Case Game fields retain earlier guide history through title, subtitle and developer edits', { timeout: 90_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-case-insert"]').click()
    await reveal(page, 'Export Options')
    const trim = page.getByRole('checkbox', { name: 'Show trim bounds', exact: true })
    await trim.check()
    await reveal(page, 'Game')
    await reveal(page, 'Additional metadata')
    await reveal(page, 'Project File')
    const read = () => page.evaluate(() => {
      const { project, past, revision } = window.readCaseSteamDiagnostic()
      return { title: project.game.manualTitle, subtitle: project.metadata.subtitle, developer: project.metadata.developer,
        captures: window.discLegacyCaptureCount, past, revision }
    })
    const seed = await read()
    assert.equal(seed.past, 1)
    const states = [seed]
    for (const [selector, field, value] of [
      ['#game-title', 'title', 'Portable Archive'],
      ['#game-subtitle', 'subtitle', 'First edition'],
      ['#game-metadata-developer', 'developer', 'Archive Studio'],
    ]) {
      await page.locator(selector).fill(value)
      await drain(page)
      const edited = await read()
      assert.equal(edited[field], value)
      states.push(edited)
    }
    assert.deepEqual(states.map(state => state.past), [1, 2, 3, 4])
    assert.deepEqual(states.map(state => state.captures), states.map(() => seed.captures))
    assert.deepEqual(states.map(state => state.revision), states.map((_, index) => seed.revision + index))
    const saved = await captureProjectAndPng(page, 'applied')
    assert.equal(saved.project.project.metadata.developer, 'Archive Studio')
    for (const expected of states.slice(0, -1).reverse()) {
      assert.equal(await page.evaluate(() => window.stepCaseHistoryDiagnostic('undo')), 'committed')
      await page.waitForFunction(() => !window.readCaseSteamDiagnostic().pending)
      assert.equal(await page.locator('#game-title').inputValue(), expected.title)
      assert.equal(await page.locator('#game-subtitle').inputValue(), expected.subtitle)
      assert.equal(await page.locator('#game-metadata-developer').inputValue(), expected.developer)
      assert.equal(await trim.isChecked(), true)
    }
  } finally { await page.close() }
})

test('Case tray guide pair commits as one edit and survives Save, PNG and history', { timeout: 120_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-case-insert"]').click()
    await page.getByRole('tab', { name: 'Back', exact: true }).click()
    await reveal(page, 'Export Options')
    await reveal(page, 'Project File')
    const trim = page.getByRole('checkbox', { name: 'Show trim bounds', exact: true })
    assert.equal(await trim.isChecked(), false)
    const before = await captureProjectAndPng(page, 'before')
    assert.equal(before.project.project.editor?.activeCaseInsertTemplatePane, 'tray', 'the saved package must reopen on the selected Tray Card')
    const read = () => page.evaluate(() => ({ history: window.readCaseSteamDiagnostic(), captures: window.discLegacyCaptureCount }))
    const start = await read()
    await trim.check()
    await drain(page)
    const changed = await read()
    assert.equal(start.captures, 0)
    assert.equal(changed.captures, start.captures)
    assert.equal(changed.history.revision, start.history.revision + 1)
    assert.equal(changed.history.past, start.history.past + 1)
    assert.equal(changed.history.applicationRevision, start.history.applicationRevision + 1)
    const applied = await captureProjectAndPng(page, 'applied')
    assert.deepEqual(applied.project.project.caseInsert.export.guideIds, ['backTrimBounds', 'backPanelBounds'])
    assert.notEqual(applied.png.pixels, before.png.pixels)
    for (const [direction, checked, expected] of [['undo', false, before], ['redo', true, applied]]) {
      assert.equal(await page.evaluate(d => window.stepCaseHistoryDiagnostic(d), direction), 'committed')
      await page.waitForFunction(() => !window.readCaseSteamDiagnostic().pending)
      assert.equal(await trim.isChecked(), checked)
      const actual = await captureProjectAndPng(page, direction)
      const persisted = actual.project.project.caseInsertLayoutPreset
      const expectedRevision = changed.history.applicationRevision + (direction === 'undo' ? 1 : 2)
      assert.equal(persisted.applicationRevision, expectedRevision)
      const sameContent = structuredClone(expected.project)
      sameContent.project.caseInsertLayoutPreset.applicationRevision = expectedRevision
      assert.deepEqual(actual.project, sameContent)
      assert.equal(actual.png.pixels, expected.png.pixels)
    }
  } finally { await page.close() }
})

test('Case Steam import publishes game, artwork, and back-cover in one accepted revision', { timeout: 90_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.route('**/*', request => {
      const url = request.request().url()
      return url.startsWith(origin + '/') || url.startsWith('data:') || url.startsWith('blob:')
        ? request.continue() : request.abort('blockedbyclient')
    })
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-case-insert"]').click()
    await reveal(page, 'Game')
    await reveal(page, 'Additional metadata')
    const title = page.getByRole('textbox', { name: 'Label title', exact: true })
    await title.waitFor({ timeout: 5_000 })
    const visibleBefore = await title.inputValue()
    const before = await page.evaluate(() => window.readCaseSteamDiagnostic())
    const captures = () => page.evaluate(() => window.discLegacyCaptureCount)
    const initialCaptures = await captures()
    const importCard = page.getByRole('heading', { name: 'Incoming Fixture Game', exact: true })
    await start(page, newer.id)
    assert.deepEqual(await page.evaluate(() => window.readCaseSteamDiagnostic()), before,
      'external artwork has not yet completed, so no project owner changes')
    await page.evaluate(id => window.discSteamTransportFixture.resolveLogo(id), newer.id)
    await page.waitForFunction(({ appId, prior }) => {
      const state = window.readCaseSteamDiagnostic()
      return state && !state.pending && state.revision === prior + 1 && state.project.game.selectedSteamGame?.appId === appId
    }, { appId: newer.id, prior: before.revision }, { timeout: 12_000 })
    const guidance = page.locator('.preview-toast-stack .preview-toast-description')
      .filter({ hasText: /Steam back-cover text: 0 enabled, 1 hidden\. Choose Back/ })
    await guidance.waitFor({ timeout: 5_000 })
    const width = await guidance.evaluate(el => ({ visible: el.clientWidth, content: el.scrollWidth }))
    assert.ok(width.content <= width.visible + 1,
      `Case import guidance needs ${width.content}px in a ${width.visible}px toast`)
    await drain(page)
    const after = await page.evaluate(() => window.readCaseSteamDiagnostic())
    assert.equal(after.revision, before.revision + 1)
    assert.equal(after.sessionId, before.sessionId)
    assert.equal(after.project.metadata.steamAppId, String(newer.id))
    assert.equal(after.project.caseInsert.templates.cover.titleArtwork.imageDataUrl, newer.dataUrl)
    assert.equal(after.project.caseInsert.templates.tray.titleArtwork.defaultSteamLogo.imageDataUrl, newer.dataUrl)
    const legalBlock = after.project.caseInsert.templates.tray.textBlocks.find(block => block.id === 'tray-copyright-text')
    assert.equal(legalBlock?.value, legal)
    assert.deepEqual(after.project.caseInsert.export, before.project.caseInsert.export)
    assert.equal(await title.inputValue(), 'Incoming Fixture Game')
    assert.equal(await importCard.count(), 1)
    const importCaptures = await captures()
    const historyCaptures = []
    const step = async (direction, expected, revision, past, future, visibleTitle) => {
      assert.equal(await page.evaluate(direction => window.stepCaseHistoryDiagnostic(direction), direction), 'committed')
      await page.waitForFunction(revision => {
        const settled = window.readCaseSteamDiagnostic()
        return settled && !settled.pending && settled.revision === revision
      }, revision, { timeout: 8_000 })
      const observed = await page.evaluate(() => window.readCaseSteamDiagnostic())
      assert.deepEqual(observed.project, expected.project)
      assert.equal(observed.past, past)
      assert.equal(observed.future, future)
      assert.equal(observed.applicationRevision, after.applicationRevision + revision - after.revision)
      assert.equal(await title.inputValue(), visibleTitle)
      assert.equal(await importCard.count(), expected.project.game.selectedSteamGame ? 1 : 0)
      historyCaptures.push(await captures())
    }
    await step('undo', before, after.revision + 1, 0, 1, visibleBefore)
    await step('redo', after, after.revision + 2, 1, 0, 'Incoming Fixture Game')

    assert.deepEqual([importCaptures, ...historyCaptures], Array(3).fill(initialCaptures),
      'Case imports and history can select the committed document without recapturing artwork')
    await page.getByRole('button', { name: 'Find rating/legal candidates' }).click()
    const applyLegal = page.getByRole('button', { name: 'Apply to legal text', exact: true })
    await applyLegal.waitFor({ timeout: 5_000 })
    await page.locator('#game-metadata-copyright').fill('Earlier legal metadata')
    await drain(page)
    const prior = await page.evaluate(() => window.readCaseSteamDiagnostic())
    assert.equal(prior.project.metadata.copyrightText, 'Earlier legal metadata')
    await applyLegal.click()
    await drain(page)
    const applied = await page.evaluate(() => window.readCaseSteamDiagnostic())
    assert.equal(applied.revision, prior.revision + 1)
    assert.equal(applied.past, prior.past + 1)
    const appliedLegal = applied.project.caseInsert.templates.tray.textBlocks.find(b => b.id === 'tray-copyright-text')
    assert.equal(appliedLegal.enabled, true)
    assert.equal(appliedLegal.source, 'steam')
    assert.equal(appliedLegal.value, applied.project.metadata.copyrightText)
    assert.notEqual(appliedLegal.value, 'Earlier legal metadata')
    assert.equal(await page.evaluate(() => window.stepCaseHistoryDiagnostic('undo')), 'committed')
    await page.waitForFunction(() => !window.readCaseSteamDiagnostic().pending)
    const restoredLegal = await page.evaluate(() => window.readCaseSteamDiagnostic())
    assert.deepEqual(restoredLegal.project, prior.project)
  } finally { await page.close() }
})

test('Case preset Apply is one history step and repeat preserves the accepted revision', { timeout: 120_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.route('**/*', request => {
      const url = request.request().url()
      return url.startsWith(origin + '/') || url.startsWith('data:') || url.startsWith('blob:')
        ? request.continue() : request.abort('blockedbyclient')
    })
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-case-insert"]').click()
    await reveal(page, 'Case Layout Presets')
    const read = () => page.evaluate(() => window.readCaseSteamDiagnostic())
    const settle = (past, future, attached) => page.waitForFunction(({ past, future, attached }) => {
      const item = window.readCaseSteamDiagnostic()
      return item && !item.pending && item.past === past && item.future === future && item.attached === attached
    }, { past, future, attached }, { timeout: 12_000 })
    await settle(0, 0, false)
    const before = await read()
    const selector = page.locator('#case-layout-preset-selector')
    await selector.selectOption({ label: 'Jewel Case Essentials (revision 2)' })
    const button = page.getByRole('button', {name:'Apply', exact:true})
    await button.click()
    await settle(1, 0, false)
    const applied = await read()
    assert.equal(applied.revision, before.revision + 1)
    assert.notDeepEqual(applied.project.caseInsert, before.project.caseInsert)
    assert.equal(await page.getByRole('button', {name:/Review|Reapply|Detach/}).count(),0)
    await button.click()
    await page.getByText('The layout already matches this preset.', {exact:true}).waitFor()
    await settle(1,0,false)
    assert.equal((await read()).revision,applied.revision)
    for (const [direction,expected,past,future] of [['undo',before,0,1],['redo',applied,1,0]]) {
      assert.equal(await page.evaluate(dir=>window.stepCaseHistoryDiagnostic(dir),direction),'committed')
      await settle(past,future,false)
      assert.deepEqual((await read()).project,expected.project)
    }
  } finally { await page.close() }
})

for (const [editor, panel] of [['disc', 'Layout Presets'], ['case-insert', 'Case Layout Presets']]) {
  test(editor + ' preset naming puts Save immediately before Cancel', async () => {
    const page = await browser.newPage({ viewport: { width: 900, height: 650 } })
    try {
      await page.goto(origin + route)
      await page.locator(`[data-smoke-id="home-new-${editor}"]`).click()
      await reveal(page, panel)
      await page.getByRole('button', { name: 'Save current layout as preset' }).click()
      const dialog = page.getByRole('dialog')
      const cancel = dialog.getByRole('button', { name: 'Cancel' })
      const save = dialog.getByRole('button', { name: 'Save', exact: true })
      const [left, right] = await Promise.all([save.boundingBox(), cancel.boundingBox()])
      assert.equal(left.y, right.y)
      const gap = right.x - (left.x + left.width)
      assert.ok(gap > 0 && gap <= 12)
      const rgb = button => button.evaluate(node => getComputedStyle(node).backgroundColor.match(/\d+/g).map(Number))
      const [neutral, red] = await Promise.all([rgb(save), rgb(cancel)])
      assert.ok(Math.max(...neutral) - Math.min(...neutral) < 32)
      assert.ok(red[0] > red[1] && red[0] > red[2])
      const name = dialog.getByLabel('Preset name')
      await name.press('Tab')
      assert.ok(await save.evaluate(node => node === document.activeElement))
      await page.keyboard.press('Tab')
      assert.ok(await cancel.evaluate(node => node === document.activeElement))
      await name.fill('  ')
      assert.ok(await save.isDisabled())
      await cancel.click()
      assert.equal(await dialog.count(), 0)
    } finally { await page.close() }
  })
}

test('Disc preview inspector switches between an uploaded logo, repeat artwork and the number badge', async () => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 720 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await reveal(page, 'Game')
    await reveal(page, 'Additional metadata')
    await page.locator('#game-metadata-disc-number').fill('3')
    await revealInspectorRole(page, 'Additional Text')
    await page.locator('[data-smoke-id="disc-sidebar-text-discNumber"] input[type="checkbox"]').first().check()
    await page.locator('#disc-number-artwork-mode').selectOption('badge')
    await openDiscArtworkGestureTarget(page, 'title')
    await openDiscArtworkGestureTarget(page, 'additional', older)
    const label = page.locator('.preview-selection')
    await page.locator('.disc-title-artwork').click()
    assert.equal(await label.innerText(), 'Disc › Game logo')
    await page.locator('.disc-additional-artwork').click({ timeout: 3000 })
    assert.match(await label.innerText(), /^Disc › Artwork 1/)
    assert.equal(await page.locator('.preview-header button').count(), 0)
    await page.locator('.disc-number-badge-layer').click({ timeout: 3000 })
    assert.equal(await label.innerText(), 'Disc › Disc number badge')
    assert.equal(await page.locator('.preview-header button').count(), 0)
    await page.keyboard.press('Escape')
    assert.equal(await label.count(), 0)
  } finally { await page.close() }
})

for (const disc of [true, false]) {
  test((disc ? 'Disc' : 'Case') + ' preview inspector keeps actions in the sidebar and shows held snap guides without extra history', { timeout: 60_000 }, async () => {
    const page = await browser.newPage({ viewport: { width: 900, height: 650 } })
    try {
      await page.goto(origin + route)
      await page.locator(disc ? '[data-smoke-id="home-new-disc"]' : '[data-smoke-id="home-new-case-insert"]').click()
      if (disc) {
        await openDiscArtworkGestureTarget(page, 'title')
      } else {
        await reveal(page, 'Game')
        await start(page, newer.id)
        await page.evaluate(id => window.discSteamTransportFixture.resolveLogo(id), newer.id)
        await page.waitForFunction(id => {
          const state = window.readCaseSteamDiagnostic()
          return state && !state.pending && state.project.game.selectedSteamGame?.appId === id
        }, newer.id)
      }
      const read = async () => {
        await drain(page)
        return page.evaluate(disc => disc
          ? window.readDiscHistoryProject().titleArtwork
          : window.readCaseSteamDiagnostic().project.caseInsert.templates.cover.titleArtwork, disc)
      }
      const step = async direction => {
        assert.equal(await page.evaluate(([disc, dir]) => disc
          ? window.stepDiscHistoryDiagnostic(dir) : window.stepCaseHistoryDiagnostic(dir), [disc, direction]), 'committed')
        return read()
      }
      const logo = page.locator(disc ? '.disc-title-artwork' : '.case-insert-template-titleArtwork')
      const inspector = page.locator('.preview-selection')
      const reset = page.getByRole('button', { name: 'Reset game logo layout', exact: true })
      const before = await read()
      const box = await logo.boundingBox()
      await logo.click()
      await inspector.waitFor({ timeout: 3000 })
      assert.equal(await inspector.innerText(), (disc ? 'Disc' : 'Front') + ' › Game logo')
      assert.deepEqual(await logo.boundingBox(), box)
      assert.deepEqual(await read(), before)
      await page.keyboard.press('Shift+ArrowRight')
      const moved = await read()
      assert.ok(Math.abs(moved.layout.x - before.layout.x - 1) < 0.001)
      assert.equal(await page.locator('.preview-header button').count(), 0)
      await page.keyboard.press('Tab')
      assert.equal(await inspector.count(), 0)
      assert.equal(await page.evaluate(() => !!document.activeElement.closest('.preview-header')), false)
      assert.deepEqual(await read(), moved)
      await revealInspectorRole(page, 'Game Title')
      const visibility = page.getByLabel('Show game logo', { exact: true })
      await visibility.uncheck()
      const hidden = await read()
      assert.equal(disc ? hidden.layout.enabled : hidden.enabled, false)
      assert.equal(hidden.imageDataUrl, before.imageDataUrl)
      assert.equal(await logo.count(), 0)
      assert.equal(await inspector.count(), 0)
      assert.deepEqual(await step('undo'), moved)
      assert.deepEqual(await step('redo'), hidden)
      await visibility.check({ timeout: 3000 })
      assert.deepEqual(await read(), moved)
      await reset.click()
      const restored = await read()
      assert.notEqual(restored.layout.x, moved.layout.x)
      assert.equal(restored.imageDataUrl, before.imageDataUrl)
      assert.deepEqual(await step('undo'), moved)
      assert.deepEqual(await step('redo'), restored)
      await logo.click()
      await page.keyboard.press('Escape')
      assert.equal(await inspector.count(), 0)

      // Approach center from outside the tolerance and inspect the held drag.
      const snap = page.getByLabel('Snap', { exact: true })
      await snap.check()
      await logo.click()
      for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+ArrowRight')
      const offset = await read()
      const movedBox = await logo.boundingBox()
      const line = page.locator('.preview-snap-line-x')
      const label = page.locator('.preview-snap-feedback')
      const center = box.x + box.width / 2
      const y = movedBox.y + movedBox.height / 2
      await page.mouse.move(movedBox.x + movedBox.width / 2, y)
      await page.mouse.down()
      await page.mouse.move(center + 1, y)
      await line.waitFor({ timeout: 3000 })
      assert.equal(await label.innerText(), 'X · Center')
      const guide = await line.boundingBox()
      assert.ok(Math.abs(guide.x + guide.width / 2 - center) < 1)
      assert.equal(await line.evaluate(node => getComputedStyle(node).pointerEvents), 'none')
      await page.mouse.move(center + 12, y)
      assert.equal(await line.count(), 0)
      await page.mouse.move(center + 1, y)
      await page.mouse.up()
      assert.equal(await line.count(), 0)
      assert.equal(await label.count(), 0)
      const landed = await read()
      assert.equal(landed.layout.x, 50)
      assert.deepEqual(await step('undo'), offset)
      assert.deepEqual(await step('redo'), landed)
      await snap.uncheck()
      await page.mouse.move(center, y)
      await page.mouse.down()
      await page.mouse.move(center + 2, y)
      assert.equal(await line.count(), 0)
      await page.mouse.up()
      assert.ok((await read()).layout.x > 50)
      await logo.click()
      if (disc) {
        await page.getByLabel('Snap', { exact: true }).click()
      } else {
        await page.getByRole('tab', { name: 'Back', exact: true }).click()
      }
      assert.equal(await inspector.count(), 0)
    } finally { await page.close() }
  })
}

for (const kind of ['Disc logo', 'Disc text', 'Case logo']) {
  test(kind + ' preview nudges use the selected owner and existing history', { timeout: 60_000 }, async () => {
    const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
    const disc = kind !== 'Case logo'
    const text = kind === 'Disc text'
    try {
      await page.goto(origin + route)
      await page.locator(disc ? '[data-smoke-id="home-new-disc"]' : '[data-smoke-id="home-new-case-insert"]').click()
      if (text) {
        await reveal(page, 'Game')
        await reveal(page, 'Additional metadata')
        await page.locator('#game-title').fill('Archive Studio')
        await revealInspectorRole(page, 'Game Title')
        const row = page.locator('[data-smoke-id="disc-sidebar-text-title"]')
        await row.getByRole('checkbox').check()
        await row.getByRole('button', { name: 'Edit in preview' }).click()
      } else if (disc) {
        await openDiscArtworkGestureTarget(page, 'title')
      } else {
        await reveal(page, 'Game')
        await start(page, newer.id)
        await page.evaluate(id => window.discSteamTransportFixture.resolveLogo(id), newer.id)
        await page.waitForFunction(id => {
          const state = window.readCaseSteamDiagnostic()
          return state && !state.pending && state.project.game.selectedSteamGame?.appId === id
        }, newer.id)
      }
      const read = async () => {
        await drain(page)
        return page.evaluate(({ disc, text }) => {
          if (!disc) return window.readCaseSteamDiagnostic().project.caseInsert.templates.cover.titleArtwork.layout
          const project = window.readDiscHistoryProject()
          return text ? project.discText.layout.title : project.titleArtwork.layout
        }, { disc, text })
      }
      const target = page.locator(text ? '[data-smoke-id="inline-text-move-handle"]'
        : disc ? '.disc-title-artwork' : '.case-insert-template-titleArtwork')
      const initial = await read()
      if (text) {
        assert.match(await page.locator('.preview-selection').innerText(), /^Disc › .*title/i)
        await page.keyboard.press('ArrowRight')
        assert.deepEqual(await read(), initial)
      } else {
        const snap = page.getByLabel('Snap', { exact: true })
        assert.equal(await snap.isChecked(), false)
        await snap.check()
        assert.deepEqual(await read(), initial)
      }
      await target.click()
      assert.deepEqual(await read(), initial)
      await page.keyboard.press('ArrowRight')
      const small = await read()
      assert.ok(Math.abs(small.x - initial.x - 0.1) < 0.00001, JSON.stringify({
        initial, small, active: await page.evaluate(() => [document.activeElement.className, document.activeElement.id]),
      }))
      await page.keyboard.press('Shift+ArrowLeft')
      const large = await read()
      assert.ok(Math.abs(large.x - small.x + 1) < 0.00001, JSON.stringify({ small, large }))
      for (const direction of ['undo', 'redo']) {
        assert.equal(await page.evaluate(([disc, dir]) => disc
          ? window.stepDiscHistoryDiagnostic(dir) : window.stepCaseHistoryDiagnostic(dir), [disc, direction]), 'committed')
        assert.deepEqual(await read(), direction === 'undo' ? small : large)
      }
      if (!text) {
        if (disc) {
          const drag = async dx => {
            const box = await target.boundingBox()
            const x = box.x + box.width / 2, y = box.y + box.height / 2
            await page.mouse.move(x, y)
            await page.mouse.down()
            await page.mouse.move(x + dx, y)
            await page.mouse.up()
            return read()
          }
          const snapped = await drag(2)
          assert.equal(snapped.x, 50)
          await page.getByLabel('Snap', { exact: true }).uncheck()
          const free = await drag(2)
          assert.ok(free.x > 50 && free.x < 51)
          const slider = page.locator('#title-artwork-x')
          await slider.press('ArrowRight')
          assert.ok((await read()).x > free.x)
          const beforeDialog = await read()
          await reveal(page, 'Layout Presets')
          await target.click()
          await page.getByRole('button', { name: 'Save current layout as preset' }).click()
          await page.locator('#disc-preset-name').press('ArrowLeft')
          await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
          assert.deepEqual(await read(), beforeDialog)
        }
        const previous = await read()
        await page.getByLabel('Snap', { exact: true }).focus()
        await page.keyboard.press('ArrowLeft')
        assert.deepEqual(await read(), previous)
      }
    } finally { await page.close() }
  })
}

test('Case cover artwork settles at the release point without replaying it', { timeout: 65_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.route('**/*', request => {
      const url = request.request().url()
      return url.startsWith(origin + '/') || url.startsWith('data:') || url.startsWith('blob:')
        ? request.continue() : request.abort('blockedbyclient')
    })
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-case-insert"]').click()
    await reveal(page, 'Game')
    await start(page, newer.id)
    await page.evaluate(id => window.discSteamTransportFixture.resolveLogo(id), newer.id)
    await page.waitForFunction(id => {
      const state = window.readCaseSteamDiagnostic()
      return state && !state.pending && state.project.game.selectedSteamGame?.appId === id
    }, newer.id, { timeout: 12_000 })
    const read = () => page.evaluate(() => window.readCaseSteamDiagnostic())
    const layout = state => state.project.caseInsert.templates.cover.titleArtwork.layout
    const initial = layout(await read())
    const artwork = page.locator('.case-insert-template-titleArtwork')
    await artwork.waitFor({ timeout: 6_000 })
    const bounds = await artwork.boundingBox()
    assert.ok(bounds && bounds.width > 0 && bounds.height > 0)
    const x = Math.round(bounds.x + bounds.width / 2)
    const y = Math.round(bounds.y + bounds.height / 2)
    await artwork.evaluate(element => {
      element.addEventListener('pointerdown', event => {
        element.dataset.releaseProbePointer = String(event.pointerId)
      }, { once: true })
    })
    await page.mouse.move(x, y)
    await page.mouse.down()
    const pointerId = Number(await artwork.getAttribute('data-release-probe-pointer'))
    assert.ok(pointerId > 0)
    await page.mouse.move(x + 12, y + 6)
    await page.waitForFunction(({ oldX, oldY }) => {
      const box = document.querySelector('.case-insert-template-titleArtwork').getBoundingClientRect()
      return box.x > oldX + 1 && box.y > oldY + 1
    }, { oldX: bounds.x, oldY: bounds.y }, { timeout: 4_000 })
    const moved = await artwork.boundingBox()
    assert.ok(moved)
    assert.deepEqual(layout(await read()), initial, 'pointer movement previews without committing')
    await artwork.dispatchEvent('pointerup', { pointerId, clientX: x + 24, clientY: y + 12,
      pointerType: 'mouse', isPrimary: true, button: 0, buttons: 0 })
    await drain(page)
    const final = await read()
    const released = await artwork.boundingBox()
    assert.ok(released && layout(final).x > initial.x && layout(final).y > initial.y)
    assert.ok(Math.abs(released.x - bounds.x - 2 * (moved.x - bounds.x)) < 1,
      'the release X coordinate advances the preview twice as far as the first move')
    assert.ok(Math.abs(released.y - bounds.y - 2 * (moved.y - bounds.y)) < 1,
      'the release Y coordinate advances the preview twice as far as the first move')
    await page.mouse.up()
    await drain(page)
    assert.deepEqual(await read(), final, 'release and lost capture must not publish again')

    // Remove the real capture target through its owning feature control while the
    // pointer stays down. The extra release must not alter the hidden artwork.
    await revealInspectorRole(page, 'Game Title')
    await requireInspectorSection(page, 'Game Logo')
    const visibility = page.getByRole('checkbox', { name: 'Show game logo', exact: true })
    await visibility.waitFor({ state: 'visible', timeout: 5_000 })
    assert.equal(await visibility.isChecked(), true)
    const originalNode = await artwork.elementHandle()
    assert.ok(originalNode)
    const shifted = await artwork.boundingBox()
    assert.ok(shifted)
    const heldX = Math.round(shifted.x + shifted.width / 2)
    const heldY = Math.round(shifted.y + shifted.height / 2)
    await page.mouse.move(heldX, heldY)
    await page.mouse.down()
    assert.equal(await artwork.evaluate((node, id) => node.hasPointerCapture(id), pointerId), true)
    await visibility.evaluate(control => control.click())
    await artwork.waitFor({ state: 'detached', timeout: 5_000 })
    assert.equal(await originalNode.evaluate(node => node.isConnected), false)
    await drain(page)
    const hidden = await read()
    assert.deepEqual(layout(hidden), layout(final), 'hiding artwork preserves accepted placement')
    await page.mouse.move(heldX + 14, heldY + 8)
    await page.mouse.up()
    await drain(page)
    assert.deepEqual(await read(), hidden, 'no stale pointer gesture may publish after target removal')

    await visibility.evaluate(control => control.click())
    await artwork.waitFor({ state: 'visible', timeout: 5_000 })
    const restored = await read()
    assert.deepEqual(layout(restored), layout(final), 'restoring artwork keeps its position')
    const restoredBox = await artwork.boundingBox()
    assert.ok(restoredBox)
    const restoredX = Math.round(restoredBox.x + restoredBox.width / 2)
    const restoredY = Math.round(restoredBox.y + restoredBox.height / 2)
    await page.mouse.move(restoredX, restoredY)
    await page.mouse.down()
    assert.equal(await artwork.evaluate((node, id) => node.hasPointerCapture(id), pointerId), true)
    await page.mouse.move(restoredX - 12, restoredY - 6)
    await page.mouse.up()
    await page.waitForFunction(previous => {
      const current = window.readCaseSteamDiagnostic().project.caseInsert.templates.cover.titleArtwork.layout
      return current.x < previous.x && current.y < previous.y
    }, layout(restored), { timeout: 4_000 })
  } finally { await page.close() }
})

for (const surface of ['cover', 'spine']) {
  test('Case Steam banner history preserves the guide on ' + surface, { timeout: 75_000 }, async () => {
    const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
    try {
      await page.goto(origin + route)
      await page.locator('[data-smoke-id="home-new-case-insert"]').click()
      await reveal(page, 'Export Options')
      await page.getByRole('checkbox', { name: 'Show trim bounds', exact: true }).check()
      if (surface === 'spine') {
        await page.getByRole('tab', { name: 'Spine', exact: true }).click()
      }
      await reveal(page, 'Steam Branding')
      const read = () => page.evaluate(target => {
        const { project, past } = window.readCaseSteamDiagnostic()
        const state = project.caseInsert
        const banners = target === 'cover' ? [state.templates.cover.steamBanner]
          : [state.spine.left.steamBanner, state.spine.right.steamBanner]
        return { past, guides: state.export.guideIds, flags: banners.map(b => b.useTextFallback) }
      }, surface)
      const before = await read()
      assert.ok(before.past > 0)
      const fallback = page.getByRole('checkbox', { name: 'Use text fallback for lockup', exact: true })
      assert.equal(await fallback.count(), 1)
      await fallback.first().check()
      await drain(page)
      const enabled = await read()
      await fallback.first().uncheck()
      await drain(page)
      const restored = await read()
      assert.deepEqual(enabled.flags, before.flags.map(() => true))
      assert.deepEqual(restored.flags, before.flags)
      assert.deepEqual(restored.guides, before.guides)
      assert.deepEqual([before.past, enabled.past, restored.past], [before.past, before.past + 1, before.past + 2])
      for (const expected of [enabled, before]) {
        assert.equal(await page.evaluate(() => window.stepCaseHistoryDiagnostic('undo')), 'committed')
        await page.waitForFunction(() => !window.readCaseSteamDiagnostic().pending)
        assert.deepEqual(await read(), expected)
      }
      const prefix = surface === 'cover' ? 'cover-steam-banner' : 'left-spine-steam-banner'
      await page.locator('#' + prefix + '-lockup-upload').setInputFiles({ name: 'banner.png', mimeType: 'image/png', buffer: Buffer.from(newer.bytes) })
      await page.waitForFunction(({ surface, image }) => {
        const state = window.readCaseSteamDiagnostic().project.caseInsert
        const banners = surface === 'cover' ? [state.templates.cover.steamBanner] : [state.spine.left.steamBanner, state.spine.right.steamBanner]
        return banners.every(b => b.lockupImageDataUrl === image)
      }, { surface, image: newer.dataUrl })
      await reveal(page, 'Project File')
      const snapshot = () => page.evaluate(surface => {
        const { project, past, revision } = window.readCaseSteamDiagnostic()
        const state = project.caseInsert
        const banners = surface === 'cover' ? [state.templates.cover.steamBanner] : [state.spine.left.steamBanner, state.spine.right.steamBanner]
        return { past, revision, scales: banners.map(b => b.lockupLayout.scale), bounds: banners.map(b => b.lockupImageSize.contentBounds) }
      }, surface)
      const imported = await snapshot()
      for (const bounds of imported.bounds) assert.deepEqual(bounds, newer.bounds)
      const slider = page.locator('#' + prefix + '-scale')
      await slider.scrollIntoViewIfNeeded()
      const box = await slider.boundingBox()
      assert.ok(box)
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await page.mouse.down()
      await page.mouse.move(box.x + box.width * 0.74, box.y + box.height / 2, { steps: 4 })
      const displayed = Number(await slider.inputValue())
      assert.notEqual(displayed, imported.scales[0])
      assert.deepEqual(await snapshot(), imported)
      await page.evaluate(() => window.armDiscHistoryOutput('before'))
      await page.getByRole('button', { name: 'Save Project', exact: true }).press('Enter')
      await page.waitForFunction(() => !!window.readDiscHistoryOutput('before')?.project)
      await page.mouse.up()
      await page.getByRole('button', { name: 'Export PNG', exact: true }).press('Enter')
      await page.waitForFunction(() => !!window.readDiscHistoryOutput('before')?.png)
      const scales = await page.evaluate(surface => {
        window.finishDiscHistoryOutput('before')
        const state = window.readDiscHistoryOutput('before').project.project.caseInsert
        const banners = surface === 'cover' ? [state.templates.cover.steamBanner] : [state.spine.left.steamBanner, state.spine.right.steamBanner]
        return banners.map(b => b.lockupLayout.scale)
      }, surface)
      assert.deepEqual(scales, imported.scales.map(() => displayed))
      assert.equal((await snapshot()).revision, imported.revision + 1)
    } finally { await page.close() }
  })
}

for (const surface of ['cover', 'tray', 'spine']) {
  test('Case media mark history preserves the guide on ' + surface, { timeout: 75_000 }, async () => {
    const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
    try {
      await page.goto(origin + route)
      await page.locator('[data-smoke-id="home-new-case-insert"]').click()
      if (surface !== 'cover') {
        await page.getByRole('tab', { name: surface === 'spine' ? 'Spine' : 'Back', exact: true }).click()
      }
      await reveal(page, 'Export Options')
      await page.getByRole('checkbox', { name: 'Show trim bounds', exact: true }).check()
      await revealInspectorRole(page, surface === 'spine' ? 'Optional Media Format Type' : 'Game Info Logos')
      const toggle = page.getByRole('checkbox', { name: 'Show media format mark', exact: true })
      assert.equal(await toggle.count(), 1)
      const read = () => page.evaluate(target => {
        const { project, past } = window.readCaseSteamDiagnostic()
        const state = project.caseInsert
        const records = target === 'spine' ? [state.spine.left, state.spine.right] : [state.templates[target]]
        return { past, guides: state.export.guideIds, slots: records.map(r => r.markSlots.map(s => ({ id: s.id, enabled: s.enabled }))) }
      }, surface)
      const before = await read()
      const checked = await toggle.isChecked()
      await toggle.setChecked(!checked)
      await drain(page)
      const changed = await read()
      await toggle.setChecked(checked)
      await drain(page)
      const restored = await read()
      assert.deepEqual(restored.guides, before.guides)
      for (let i = 0; i < changed.slots.length; i++) assert.notDeepEqual(changed.slots[i], before.slots[i])
      assert.notDeepEqual(restored.slots, changed.slots)
      assert.deepEqual([before.past, changed.past, restored.past], [1, 2, 3])
      for (const expected of [changed, before]) {
        assert.equal(await page.evaluate(() => window.stepCaseHistoryDiagnostic('undo')), 'committed')
        await page.waitForFunction(() => !window.readCaseSteamDiagnostic().pending)
        assert.deepEqual(await read(), expected)
      }
      await toggle.check()
      await drain(page)
      const active = await read()
      const prefix = surface === 'spine' ? 'left-spine' : surface
      await page.locator('#' + prefix + '-media-media-mark-source').selectOption('custom')
      await page.locator('#' + prefix + '-media-media-mark-upload').setInputFiles({ name: 'mark.png', mimeType: 'image/png', buffer: Buffer.from(newer.bytes) })
      await page.waitForFunction(({ surface, image }) => {
        const state = window.readCaseSteamDiagnostic().project.caseInsert
        const records = surface === 'spine' ? [state.spine.left, state.spine.right] : [state.templates[surface]]
        return records.every(r => r.markSlots.some(s => s.enabled && s.imageDataUrl === image))
      }, { surface, image: newer.dataUrl })
      const markState = () => page.evaluate(({ surface, image }) => {
        const { project, revision, past } = window.readCaseSteamDiagnostic()
        const state = project.caseInsert
        const records = surface === 'spine' ? [state.spine.left, state.spine.right] : [state.templates[surface]]
        const slots = records.map(r => r.markSlots.find(s => s.enabled && s.imageDataUrl === image))
        return { revision, past, scales: slots.map(s => s.layout.scale), ids: slots.map(s => s.id), bounds: slots.map(s => s.imageSize.contentBounds) }
      }, { surface, image: newer.dataUrl })
      const imported = await markState()
      assert.ok(imported.past > active.past)
      for (const bounds of imported.bounds) assert.deepEqual(bounds, newer.bounds)
      if (surface === 'spine') assert.notEqual(imported.ids[0], imported.ids[1])
      await reveal(page, 'Project File')
      const slider = page.locator('#' + prefix + '-media-mark-scale')
      await slider.scrollIntoViewIfNeeded()
      const box = await slider.boundingBox()
      assert.ok(box)
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await page.mouse.down()
      await page.mouse.move(box.x + box.width * 0.72, box.y + box.height / 2, { steps: 4 })
      const displayed = Number(await slider.inputValue())
      assert.notEqual(displayed, imported.scales[0])
      assert.deepEqual(await markState(), imported)
      await page.evaluate(() => window.armDiscHistoryOutput('before'))
      await page.getByRole('button', { name: 'Save Project', exact: true }).press('Enter')
      await page.waitForFunction(() => !!window.readDiscHistoryOutput('before')?.project)
      await page.mouse.up()
      await page.getByRole('button', { name: 'Export PNG', exact: true }).press('Enter')
      await page.waitForFunction(() => !!window.readDiscHistoryOutput('before')?.png)
      const scales = await page.evaluate(({ surface, ids }) => {
        window.finishDiscHistoryOutput('before')
        const state = window.readDiscHistoryOutput('before').project.project.caseInsert
        const records = surface === 'spine' ? [state.spine.left, state.spine.right] : [state.templates[surface]]
        return records.map((r, i) => r.markSlots.find(s => s.id === ids[i]).layout.scale)
      }, { surface, ids: imported.ids })
      assert.deepEqual(scales, imported.scales.map(() => displayed))
      assert.equal((await markState()).revision, imported.revision + 1)
    } finally { await page.close() }
  })
}

test('Case rating setup and a placement preset preserve the earlier guide', { timeout: 75_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-case-insert"]').click()
    await reveal(page, 'Export Options')
    await page.getByRole('checkbox', { name: 'Show trim bounds', exact: true }).check()
    await revealInspectorRole(page, 'Game Info Logos')
    const read = () => page.evaluate(() => {
      const { project, past } = window.readCaseSteamDiagnostic()
      const slot = project.caseInsert.templates.cover.markSlots.find(s => s.enabled && s.imageSource?.sourceId?.startsWith('case-rating:'))
      return { past, guides: project.caseInsert.export.guideIds, metadata: project.metadata,
        slot: slot ? { id: slot.id, layout: slot.layout } : null }
    })
    const before = await read()
    await page.getByRole('checkbox', { name: 'Show rating badge', exact: true }).check()
    await drain(page)
    const enabled = await read()
    assert.ok(enabled.slot)
    await page.locator('#cover-rating-badge-layout-preset').selectOption('top-left')
    await drain(page)
    const positioned = await read()
    assert.deepEqual([positioned.slot.layout.x, positioned.slot.layout.y, positioned.slot.layout.scale], [22, 24, 1])
    assert.deepEqual(positioned.guides, before.guides)
    assert.deepEqual([before.past, enabled.past, positioned.past], [1, 2, 3])
    await page.locator('#cover-rating-branding-rating-value').selectOption('T')
    await drain(page)
    const classified = await read()
    assert.equal(classified.metadata.ratingValue, 'T')
    assert.equal(classified.past, positioned.past + 1)
    assert.equal(classified.slot.id, positioned.slot.id)
    for (const expected of [positioned, enabled, before]) {
      assert.equal(await page.evaluate(() => window.stepCaseHistoryDiagnostic('undo')), 'committed')
      await page.waitForFunction(() => !window.readCaseSteamDiagnostic().pending)
      assert.deepEqual(await read(), expected)
    }
  } finally { await page.close() }
})

test('linked and independent spine title orientations retain guide history', { timeout: 75_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-case-insert"]').click()
    await page.getByRole('tab', { name: 'Back', exact: true }).click()
    await reveal(page, 'Export Options')
    await page.getByRole('checkbox', { name: 'Show trim bounds', exact: true }).check()
    await page.getByRole('tab', { name: 'Spine', exact: true }).click()
    await revealInspectorRole(page, 'Vertical Game Logo or Game Title')
    const read = () => page.evaluate(() => {
      const { project, past } = window.readCaseSteamDiagnostic()
      const { left, right, mirrored } = project.caseInsert.spine
      return { past, mirrored, rotations: [left.title.layout.rotation, right.title.layout.rotation], guides: project.caseInsert.export.guideIds }
    })
    const guide = await read()
    const next = guide.rotations[0] === 90 ? -90 : 90
    await page.locator('#left-spine-title-orientation').selectOption(String(next))
    await drain(page)
    const linked = await read()
    assert.deepEqual(linked.rotations, [next, next])
    await page.locator('[data-smoke-id="case-spine-mirror-toggle"]').click()
    await drain(page)
    const independent = await read()
    await page.locator('#right-spine-title-orientation').selectOption(String(-next))
    await drain(page)
    const right = await read()
    assert.equal(independent.mirrored, false)
    assert.deepEqual(right.rotations, [next, -next])
    assert.deepEqual(right.guides, guide.guides)
    assert.deepEqual([guide.past, linked.past, independent.past, right.past], [1, 2, 3, 4])
    for (const expected of [independent, linked, guide]) {
      assert.equal(await page.evaluate(() => window.stepCaseHistoryDiagnostic('undo')), 'committed')
      await page.waitForFunction(() => !window.readCaseSteamDiagnostic().pending)
      assert.deepEqual(await read(), expected)
    }
    await reveal(page, 'Project File')
    await page.locator('[data-smoke-id="case-sidebar-edit-spine-title-left"]').click()
    const handle = page.locator('[data-smoke-id="inline-text-move-handle"]')
    const position = () => page.evaluate(() => {
      const { project, revision, past } = window.readCaseSteamDiagnostic()
      const { left, right } = project.caseInsert.spine
      return { revision, past, layouts: [left.title.layout, right.title.layout] }
    })
    const beforeDrag = await position()
    await handle.scrollIntoViewIfNeeded()
    const bounds = await handle.boundingBox()
    assert.ok(bounds)
    const x = bounds.x + bounds.width / 2, y = bounds.y + bounds.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 8, y + 16, { steps: 4 })
    assert.deepEqual(await position(), beforeDrag)
    await page.evaluate(() => window.armDiscHistoryOutput('before'))
    await page.getByRole('button', { name: 'Save Project', exact: true }).press('Enter')
    await page.waitForFunction(() => !!window.readDiscHistoryOutput('before')?.project)
    await page.mouse.up()
    await drain(page)
    const afterDrag = await position()
    assert.equal(afterDrag.revision, beforeDrag.revision + 1)
    assert.equal(afterDrag.past, beforeDrag.past + 1)
    assert.notEqual(afterDrag.layouts[0].y, beforeDrag.layouts[0].y)
    assert.equal(afterDrag.layouts[0].y, afterDrag.layouts[1].y)
    await page.getByRole('button', { name: 'Export PNG', exact: true }).press('Enter')
    await page.waitForFunction(() => !!window.readDiscHistoryOutput('before')?.png)
    const saved = await page.evaluate(() => {
      const { spine } = window.readDiscHistoryOutput('before').project.project.caseInsert
      window.finishDiscHistoryOutput('before')
      return [spine.left.title.layout, spine.right.title.layout]
    })
    assert.deepEqual(saved, afterDrag.layouts)
    await page.locator('[data-smoke-id="case-sidebar-edit-spine-title-left"]').click()
    await page.locator('[data-smoke-id="inline-text-tab-utilities"]').click()
    const cross = page.locator('[data-smoke-id="inline-text-range-cross"]')
    await cross.scrollIntoViewIfNeeded()
    const box = await cross.boundingBox()
    assert.ok(box)
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width * 0.3, box.y + box.height / 2, { steps: 4 })
    const displayed = Number(await cross.inputValue())
    assert.notEqual(displayed, afterDrag.layouts[0].x)
    assert.deepEqual(await position(), afterDrag)
    await page.mouse.up()
    await drain(page)
    const afterRange = await position()
    assert.equal(afterRange.revision, afterDrag.revision + 1)
    assert.deepEqual(afterRange.layouts.map(layout => layout.x), [displayed, displayed])
  } finally { await page.close() }
})

async function openCaseTextHistoryTarget(page, target) {
  await page.goto(origin + route)
  await page.locator('[data-smoke-id="home-new-case-insert"]').click()
  if (target !== 'cover') {
    await page.getByRole('tab', { name: 'Back', exact: true }).click()
  }
  await reveal(page, 'Project File')
  await reveal(page, 'Export Options')
  await page.getByRole('checkbox', { name: 'Show trim bounds', exact: true }).check()
  if (target === 'spineBlock') {
    await page.getByRole('tab', { name: 'Spine', exact: true }).click()
    const card = page.locator('[data-smoke-id="case-sidebar-spine-text-block-left-left-spine-subtitle-text"]')
    const closed = card.locator('xpath=ancestor::details[not(@open)]')
    while (await closed.count()) await closed.first().locator(':scope > summary').click()
    await card.getByRole('checkbox', { name: 'Subtitle / edition', exact: true }).check()
    await card.getByRole('button', { name: 'Edit in preview' }).click()
    return
  }
  if (target === 'spine') {
    await page.getByRole('tab', { name: 'Spine', exact: true }).click()
    await revealInspectorRole(page, 'Vertical Game Logo or Game Title')
    await page.locator('[data-smoke-id="case-sidebar-edit-spine-title-left"]').click()
  } else {
    const list = target === 'list'
    await revealInspectorRole(page, list ? 'Feature Bullets / Callouts' : 'Game Title')
    const card = page.locator(list ? '[data-smoke-id="case-sidebar-text-list-tray-tray-feature-bullets"]'
      : '[data-smoke-id="case-sidebar-text-block-' + target + '-' + target + '-title-text"]')
    await card.getByRole('checkbox', { name: list ? 'Feature bullets' : 'Show Game Title Text', exact: true }).check()
    if (list) await card.getByRole('button', { name: 'Add item', exact: true }).click()
    await card.getByRole('button', { name: 'Edit in preview' }).click()
  }
}

for (const setting of [
  { name: 'visual avoidance', tab: 'utilities', label: 'Respect visual elements', field: 'avoidVisualElements' },
  { name: 'background', tab: 'art', label: 'Enable background', field: 'backgroundEnabled' },
]) {
  for (const target of ['cover', 'tray', 'spine', 'list']) {
    test('Case text ' + setting.name + ' preserves history for ' + target, { timeout: 75_000 }, async () => {
      const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
      try {
        await openCaseTextHistoryTarget(page, target)
        await page.locator('[data-smoke-id="inline-text-tab-' + setting.tab + '"]').click()
        const toggle = page.getByRole('checkbox', { name: setting.label, exact: true })
        const read = () => page.evaluate(({ target, field }) => {
          const { project, past, revision } = window.readCaseSteamDiagnostic()
          const state = project.caseInsert
          const blocks = target === 'spine' ? [state.spine.left.title, state.spine.right.title]
            : target === 'list' ? [state.templates.tray.textLists.find(x => x.id === 'tray-feature-bullets')]
              : [state.templates[target].textBlocks.find(x => x.id === target + '-title-text')]
          return { past, revision, values: blocks.map(x => field === 'avoidVisualElements' ? x.avoidVisualElements : x.style.backgroundEnabled), guides: state.export.guideIds }
        }, { target, field: setting.field })
        const before = await read()
        await toggle.setChecked(!before.values[0])
        await drain(page)
        const changed = await read()
        await toggle.setChecked(before.values[0])
        await drain(page)
        const restored = await read()
        assert.deepEqual(changed.values, before.values.map(() => !before.values[0]))
        assert.deepEqual(restored.values, before.values)
        assert.deepEqual(restored.guides, before.guides)
        assert.deepEqual([changed.revision, restored.revision], [before.revision + 1, before.revision + 2])
        assert.deepEqual([changed.past, restored.past], [Math.min(4, before.past + 1), Math.min(4, before.past + 2)])
        for (const expected of [changed, before]) {
          assert.equal(await page.evaluate(() => window.stepCaseHistoryDiagnostic('undo')), 'committed')
          await page.waitForFunction(() => !window.readCaseSteamDiagnostic().pending)
          const actual = await read()
          assert.deepEqual(actual.values, expected.values)
          assert.deepEqual(actual.guides, expected.guides)
        }
      } finally { await page.close() }
    })
  }
}

for (const target of ['cover', 'tray', 'list', 'spine', 'spineBlock']) {
  test('Case wrap width keeps prior Undo and commits a held range once on ' + target, { timeout: 60_000 }, async () => {
    const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
    try {
      await openCaseTextHistoryTarget(page, target)
      await page.locator('[data-smoke-id="inline-text-tab-utilities"]').click()
      const slider = page.locator('[data-smoke-id="inline-text-range-wrap-width"]')
      const read = () => page.evaluate(target => {
        const { project, past, revision } = window.readCaseSteamDiagnostic()
        const state = project.caseInsert
        const blocks = target === 'spine' ? [state.spine.left.title, state.spine.right.title]
          : target === 'spineBlock' ? ['left', 'right'].map(side =>
              state.spine[side].textBlocks.find(block => block.id === side + '-spine-subtitle-text'))
          : target === 'list' ? [state.templates.tray.textLists.find(list => list.id === 'tray-feature-bullets')]
          : [state.templates[target].textBlocks.find(block => block.id === target + '-title-text')]
        return { revision, past, widths: blocks.map(block => block.layout.width), guides: state.export.guideIds }
      }, target)
      const original = await read()
      const originalWidth = Number(await slider.inputValue())
      const keyboardStep = originalWidth > 50 ? 'ArrowLeft' : 'ArrowRight'
      await slider.press(keyboardStep)
      await drain(page)
      const keyed = await read()
      assert.notEqual(keyed.widths[0], originalWidth)
      assert.equal(keyed.past, Math.min(4, original.past + 1))
      assert.equal(keyed.revision, original.revision + 1)
      await slider.scrollIntoViewIfNeeded()
      const box = await slider.boundingBox()
      assert.ok(box)
      const x = box.x + box.width * 0.48, y = box.y + box.height / 2
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(box.x + box.width * 0.25, y, { steps: 4 })
      const shownWidth = Number(await slider.inputValue())
      assert.notEqual(shownWidth, keyed.widths[0])
      assert.deepEqual(await read(), keyed)
      const saveWhileHeld = target === 'cover' || target === 'spineBlock'
      if (saveWhileHeld) {
        await page.evaluate(() => window.armDiscHistoryOutput('before'))
        await page.getByRole('button', { name: 'Save Project', exact: true }).press('Enter')
        await page.waitForFunction(() => !!window.readDiscHistoryOutput('before')?.project)
      }
      await page.mouse.up()
      await drain(page)
      const released = await read()
      assert.deepEqual(released.widths, keyed.widths.map(() => shownWidth))
      assert.equal(released.revision, keyed.revision + 1)
      if (saveWhileHeld) {
        await page.getByRole('button', { name: 'Export PNG', exact: true }).press('Enter')
        await page.waitForFunction(() => !!window.readDiscHistoryOutput('before')?.png)
        const savedWidths = await page.evaluate(target => {
          const state = window.readDiscHistoryOutput('before').project.project.caseInsert
          const blocks = target === 'cover' ? state.templates.cover.textBlocks.filter(block => block.id === 'cover-title-text')
            : ['left', 'right'].map(side => state.spine[side].textBlocks.find(block => block.id === side + '-spine-subtitle-text'))
          window.finishDiscHistoryOutput('before')
          return blocks.map(block => block.layout.width)
        }, target)
        assert.deepEqual(savedWidths, released.widths)
      }
      for (const expected of [keyed, original]) {
        assert.equal(await page.evaluate(() => window.stepCaseHistoryDiagnostic('undo')), 'committed')
        await page.waitForFunction(() => !window.readCaseSteamDiagnostic().pending)
        const undone = await read()
        assert.deepEqual(undone.widths, expected.widths)
        assert.deepEqual(undone.guides, original.guides)
      }
    } finally { await page.close() }
  })
}

for (const workspace of ['disc', 'case']) {
  for (const outcome of ['success', 'failure', 'during-cancel']) {
    const during = outcome === 'during-cancel'
    const scenario = during ? 'cancelling a held placement cannot revive an upload started during it'
      : 'held placement retires an older upload ' + outcome
    test(workspace + ' ' + scenario, { timeout: 90_000 }, async () => {
      const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } })
      try {
        await page.goto(origin + route)
        const disc = workspace === 'disc'
        await page.locator(disc ? '[data-smoke-id="home-new-disc"]' : '[data-smoke-id="home-new-case-insert"]').click()
        await revealInspectorRole(page, 'Game Title')
        await page.getByLabel('Show game logo', { exact: true }).check()
        const input = page.locator(disc ? '#title-artwork-upload' : '#cover-title-artwork-upload')
        const slider = disc ? page.locator('#title-artwork-scale') : page.locator('#cover-title-artwork-upload-scale')
        const setImage = (bytes, name) => input.setInputFiles({ name, mimeType: 'image/png', buffer: Buffer.from(bytes) })
        const workflow = disc ? 'image.disc-title-import' : 'image.case-artwork-import'
        const read = () => page.evaluate(disc => {
          const state = disc ? window.readDiscHistoryDiagnostic() : window.readCaseSteamDiagnostic()
          const logo = disc ? window.readDiscHistoryProject().titleArtwork : state.project.caseInsert.templates.cover.titleArtwork
          return { revision: state.revision, past: state.past, data: logo.imageDataUrl, scale: logo.layout.scale }
        }, disc)
        await setImage(newer.bytes, 'original.png')
        await page.waitForFunction(id => window.readArtworkOutcomes(id).includes('success'), workflow)
        const before = await read()
        await page.evaluate(() => {
          window.screenshotValidationGate = new Promise((resolve, reject) => {
            window.releaseHeldUpload = success => success ? resolve() : reject(new Error('Invalid fixture image'))
          })
        })
        const selectPending = async () => {
          await setImage(older.bytes, 'pending.png')
          await page.waitForFunction(() => window.readDiscSteamImageValidation().length === 2)
        }
        if (during) {
          await slider.evaluate(node => node.addEventListener('pointerdown', event => {
            node.dataset.activePointer = String(event.pointerId)
          }, { once: true }))
        } else await selectPending()
        await slider.scrollIntoViewIfNeeded()
        const box = await slider.boundingBox()
        const y = box.y + box.height / 2
        await page.mouse.move(box.x + box.width / 2, y)
        await page.mouse.down()
        await page.mouse.move(box.x + box.width * 0.74, y, { steps: 4 })
        const edited = Number(await slider.inputValue())
        assert.notEqual(edited, before.scale)
        assert.deepEqual(await read(), before)
        const feedback = () => page.locator('.preview-toast-stack .preview-toast-description').allTextContents()
        const priorMessages = await feedback()
        if (during) {
          await selectPending()
          await slider.evaluate(node => {
            const pointerId = Number(node.dataset.activePointer)
            if (!(pointerId > 0)) throw Error('Expected the active slider pointer')
            node.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId }))
          })
          await page.mouse.up()
          await drain(page)
          assert.equal(Number(await slider.inputValue()), before.scale)
        }
        await page.evaluate(ok => window.releaseHeldUpload(ok), outcome !== 'failure')
        await page.waitForFunction(id => {
          const outcomes = window.readArtworkOutcomes(id)
          return outcomes.length === 2 && outcomes.at(-1) !== 'running'
        }, workflow)
        assert.equal((await page.evaluate(id => window.readArtworkOutcomes(id), workflow)).at(-1), 'cancelled')
        assert.deepEqual(await read(), before)
        assert((await feedback()).every(message => priorMessages.includes(message)))
        if (!during) {
          await page.mouse.up()
          await drain(page)
          assert.deepEqual(await read(), { ...before, scale: edited, revision: before.revision + 1, past: before.past + 1 })
        }
      } finally { await page.close() }
    })
  }
}

for (const face of ['Disc', 'Front', 'Back', 'left', 'right']) {
  test('preview quick menu routes a single note and artwork edit on ' + face, { timeout: 45000 }, async () => {
    const page = await browser.newPage({ viewport: { width: 900, height: 650 } })
    const disc = face === 'Disc'
    const spine = face === 'left' || face === 'right'
    try {
      await page.goto(origin + route)
      await page.locator(disc ? '[data-smoke-id=home-new-disc]' : '[data-smoke-id=home-new-case-insert]').click()
      page.setDefaultTimeout(4000)
      const tab = name => page.getByRole('tab', { name, exact: true })
      if (spine) {
        await tab('Spine').click()
        const mirror = page.locator('[data-smoke-id=case-spine-mirror-toggle]')
        if (await mirror.getAttribute('aria-pressed') === 'true') await mirror.click()
      } else if (face === 'Back') await tab(face).click()
      const preview = page.locator(disc ? '.disc-preview' : '.case-insert-preview')
      const read = async () => {
        await drain(page)
        return page.evaluate(disc => disc
          ? window.readDiscHistoryProject()
          : window.readCaseSteamDiagnostic().project.caseInsert, disc)
      }
      const step = async direction => {
        assert.equal(await page.evaluate(([disc, dir]) => disc
          ? window.stepDiscHistoryDiagnostic(dir) : window.stepCaseHistoryDiagnostic(dir), [disc, direction]), 'committed')
        return read()
      }
      const menu = page.getByRole('menu', { name: 'Preview actions' })
      const item = name => menu.getByRole('menuitem', { name: name + (spine ? ' (' + face + ' spine)' : ''), exact: true })
      async function rightClick() {
        const b = await preview.boundingBox()
        await page.mouse.click(b.x + b.width * (spine ? face === 'left' ? .018 : .982 : .5),
          b.y + b.height * .65, { button: 'right' })
        await menu.waitFor()
      }
      const before = await read()
      await preview.focus()
      await page.keyboard.press('Shift+F10')
      await menu.waitFor()
      assert.ok(await menu.evaluate(node => node.firstElementChild === document.activeElement))
      await page.keyboard.press('ArrowUp')
      assert.ok(await menu.evaluate(node => node.lastElementChild === document.activeElement))
      await page.keyboard.press('Escape')
      assert.ok(await preview.evaluate(node => node === document.activeElement))
      assert.deepEqual(await read(), before)
      await rightClick()
      const box = await menu.boundingBox()
      assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= 900 && box.y + box.height <= 650)
      await item(face === 'Back' ? 'Add screenshot' : 'Add artwork').click()
      const added = await read()
      const slots = s => disc ? s.additionalArtwork.elements : s.artworkSlots
      const surface = s => disc ? s : spine ? s.spine[face] : s.templates[face === 'Front' ? 'cover' : 'tray']
      assert.equal(slots(surface(added)).length, slots(surface(before)).length + 1)
      if (spine) assert.deepEqual(added.spine[face === 'left' ? 'right' : 'left'], before.spine[face === 'left' ? 'right' : 'left'])
      const active = await page.evaluate(() => document.activeElement.id)
      assert.match(active, disc ? /^additional-artwork-upload-/ : /-upload-label$/)
      assert.deepEqual(await step('undo'), before)
      assert.deepEqual(await step('redo'), added)
      await rightClick()
      await item('Add text').click()
      const input = page.locator('[data-smoke-id=inline-text-input]').first()
      await input.waitFor({ state: 'attached' })
      const note = await read()
      if (disc) assert.equal(note.discText.settings.customNote, true)
      else assert.ok(surface(note).textBlocks.some(b => b.id.endsWith('-custom-note') && b.enabled))
      if (spine) assert.deepEqual(note.spine[face === 'left' ? 'right' : 'left'], added.spine[face === 'left' ? 'right' : 'left'])
      await page.locator('[data-smoke-id=inline-text-done]').click()
      assert.deepEqual(await step('undo'), added)
      assert.deepEqual(await step('redo'), note)
      await rightClick()
      await item('Edit custom note').click()
      await input.waitFor({ state: 'attached' })
      await input.fill('Test note')
      await input.selectText()
      await page.keyboard.press('Shift+F10')
      assert.equal(await menu.count(), 0)
      assert.deepEqual(await input.evaluate(e => [e.selectionStart, e.selectionEnd]), [0, 9])
    } finally { await page.close() }
  })
}

test('preview quick menu uses the clicked Disc owner and keeps unfilled guides in setup', async () => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 720 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id=home-new-disc]').click()
    page.setDefaultTimeout(5000)
    const preview = page.locator('.disc-preview')
    const menu = page.getByRole('menu', { name: 'Preview actions' })
    const read = () => page.evaluate(() => [window.readDiscHistoryProject(), window.readDiscHistoryDiagnostic()])
    await openDiscArtworkGestureTarget(page, 'title')
    const logo = page.locator('.disc-title-artwork')
    await drain(page)
    const before = await read()
    await logo.click()
    await page.keyboard.press('Shift+F10')
    assert.equal(await menu.getByRole('menuitem').first().innerText(), 'Settings')
    await page.keyboard.press('Escape')
    await logo.click({ button: 'right' })
    await menu.getByRole('menuitem', { name: 'Settings' }).click()
    const enabled = page.getByLabel('Show game logo', { exact: true })
    assert.ok(await enabled.evaluate(el => el === document.activeElement))
    await logo.click()
    const b = await preview.boundingBox()
    await page.mouse.click(b.x + b.width / 2, b.y + b.height * .78, { button: 'right' })
    await menu.waitFor()
    assert.equal(await menu.getByText('Settings').count(), 0)
    await page.keyboard.press('Escape')
    assert.deepEqual(await read(), before)
    await logo.click({ button: 'right' })
    await menu.getByRole('menuitem', { name: 'Delete', exact: true }).click()
    await drain(page)
    const deleted = await read()
    assert.equal(deleted[1].revision, before[1].revision + 1)
    assert.equal(deleted[0].titleArtwork.imageDataUrl, null)
    assert.equal(await enabled.isChecked(), false)
    assert.equal(await page.evaluate(() => window.stepDiscHistoryDiagnostic('undo')), 'committed')
    await drain(page)
    assert.deepEqual((await read())[0], before[0])
    await reveal(page, 'Layout Presets')
    await page.locator('#disc-layout-preset').selectOption('classic-top-title')
    await page.locator('[data-smoke-id=disc-layout-preset-apply]').click()
    const guide = page.getByRole('button', { name: 'Background Image', exact: true })
    await guide.waitFor()
    await drain(page)
    const applied = await read()
    await guide.click({ button: 'right' })
    const setup = page.getByRole('menuitem', { name: 'Set up Background Image' })
    await setup.waitFor()
    assert.equal(await menu.count(), 0)
    await page.keyboard.press('Escape')
    assert.ok(await guide.evaluate(el => el === document.activeElement))
    await page.keyboard.press('Shift+F10')
    await setup.waitFor()
    await page.keyboard.press('Escape')
    assert.deepEqual(await read(), applied)
  } finally { await page.close() }
})

test('preview quick menu reuses Case artwork cards and leaves stale targets behind on tab changes', async () => {
  const page = await browser.newPage({ viewport: { width: 900, height: 650 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id=home-new-case-insert]').click()
    page.setDefaultTimeout(5000)
    const preview = page.locator('.case-insert-preview')
    const menu = page.getByRole('menu', { name: 'Preview actions' })
    const read = () => page.evaluate(() => window.readCaseSteamDiagnostic().project.caseInsert)
    const tab = name => page.getByRole('tab', { name, exact: true })
    await preview.focus()
    await page.keyboard.press('ContextMenu')
    await menu.getByRole('menuitem', { name: 'Add artwork' }).click()
    const upload = page.locator('input[id^="cover-artworkSlots-"][type=file]')
    await upload.setInputFiles({ name: 'first.png', mimeType: 'image/png', buffer: Buffer.from(older.bytes) })
    const image = page.locator('[data-preview-editable-id^="case:cover:artworkSlots:"]').first()
    await image.waitFor()
    const before = await read()
    await image.click({ button: 'right' })
    await menu.getByRole('menuitem', { name: 'Settings' }).click()
    assert.equal(await page.evaluate(() => document.activeElement.id), (await upload.getAttribute('id')) + '-label')
    await image.click({ button: 'right' })
    await tab('Back').click()
    assert.equal(await menu.count(), 0)
    assert.deepEqual((await read()).templates, before.templates)
    await tab('Spine').click()
    const mirrored = page.locator('[data-smoke-id=case-spine-mirror-toggle]')
    if (await mirrored.getAttribute('aria-pressed') !== 'true') await mirrored.click()
    const b = await preview.boundingBox()
    await page.mouse.click(b.x + b.width * .985, b.y + b.height * .4, { button: 'right' })
    await menu.getByRole('menuitem', { name: 'Add artwork (both spines)' }).click()
    const state = await read()
    for (const side of ['left', 'right']) assert.equal(state.spine[side].artworkSlots.length, 1)
    assert.equal(await page.evaluate(() => window.stepCaseHistoryDiagnostic('undo')), 'committed')
    assert.deepEqual((await read()).spine, before.spine)
  } finally { await page.close() }
})

async function previewSettings(page, image, expected, key) {
  const menu = page.getByRole('menu', { name: 'Preview actions' })
  if (key) {
    await image.click()
    await page.keyboard.press(key)
  } else await image.click({ button: 'right' })
  await menu.waitFor()
  assert.equal(await menu.getByRole('menuitem').first().innerText(), 'Settings')
  await page.keyboard.press('Enter')
  await page.waitForFunction(id => document.activeElement.id === id, expected, { timeout: 4500 })
  const result = await page.evaluate(() => {
    const active = document.activeElement
    const r = active.getBoundingClientRect()
    const top = document.querySelector('[role=tablist]')?.getBoundingClientRect().bottom ?? 0
    return {
      inView: r.top >= Math.max(top, 0) && r.bottom <= innerHeight && active.closest('aside.sidebar') !== null,
      focused: active.matches(':focus-visible'),
      collapsed: !!active.closest('details:not([open])'),
    }
  })
  assert.deepEqual(result, { inView: true, focused: true, collapsed: false })
}

for (const [kind, selector, expected] of [
  ['technical', '[data-preview-editable-id="disc:technical-mark:audio"]', 'technical-mark-label-audio'],
  ['repeatLogo', '[data-preview-editable-id^="disc:logo:developer:"]', 'developer-additional-logo-1-label'],
  ['platform', '[data-preview-editable-id="disc:platform-mark:pc"]', 'platform-mark-source-pc'],
  ['usk', '[data-preview-editable-id="disc:rating-badge:usk"]', 'branding-usk-rating-value'],
]) {
  test('preview Settings focuses the exact Disc control without creating history for ' + kind, async () => {
    const page = await browser.newPage({ viewport: { width: 900, height: 650 } })
    try {
      await page.goto(origin + route)
      await page.locator('[data-smoke-id=home-new-disc]').click()
      const panel = await openDiscArtworkGestureTarget(page, kind)
      if (await panel.evaluate(node => node.open)) await panel.locator(':scope > summary').click()
      await drain(page)
      const read = () => page.evaluate(() => [window.readDiscHistoryProject(), window.readDiscHistoryDiagnostic()])
      const before = await read()
      await previewSettings(page, page.locator(selector), expected, 'Shift+F10')
      assert.deepEqual(await read(), before)
    } finally { await page.close() }
  })
}

async function caseSettingsSnapshot(page) {
  await drain(page)
  return page.evaluate(() => {
    const { project, revision, past } = window.readCaseSteamDiagnostic()
    return { caseInsert: project.caseInsert, revision, past }
  })
}

test('preview Settings targets the Front logo and second Back screenshot by identity', { timeout: 45000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 900, height: 650 } })
  const upload = async input => input.setInputFiles({ name: 'art.png', mimeType: 'image/png', buffer: Buffer.from(newer.bytes) })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id=home-new-case-insert]').click()
    page.setDefaultTimeout(5500)
    await revealInspectorRole(page, 'Game Title')
    await page.getByLabel('Show game logo', { exact: true }).check()
    await upload(page.locator('#cover-title-artwork-upload'))
    const logo = page.locator('[data-preview-editable-id="case:cover:titleArtwork"]')
    await logo.waitFor()
    const front = await caseSettingsSnapshot(page)
    await previewSettings(page, logo, 'cover-title-artwork-upload-enabled', 'ContextMenu')
    assert.deepEqual(await caseSettingsSnapshot(page), front)
    await page.getByRole('tab', { name: 'Back' }).click()
    await revealInspectorRole(page, 'Screenshots')
    await page.getByLabel('Show screenshots', { exact: true }).check()
    const add = page.getByRole('button', { name: 'Add screenshot/supporting art' })
    await add.click()
    await add.click()
    const files = page.locator('input[type=file][id^="tray-artworkSlots-"]')
    const second = files.nth(1)
    await second.setInputFiles({ name: 'second.png', mimeType: 'image/png', buffer: Buffer.from(older.bytes) })
    await page.waitForFunction(() => !!window.readCaseSteamDiagnostic().project.caseInsert.templates.tray.artworkSlots[1].imageDataUrl,
      undefined, { timeout: 4500 })
    const image = page.locator('[data-preview-editable-id^="case:tray:artworkSlots:"]')
    await image.waitFor()
    const expected = (await second.getAttribute('id')) + '-label'
    const before = await caseSettingsSnapshot(page)
    assert.equal(await image.getAttribute('data-preview-editable-id'),
      'case:tray:artworkSlots:' + before.caseInsert.templates.tray.artworkSlots[1].id)
    for (const file of [files.first(), second]) {
      const card = file.locator('xpath=ancestor::details[1]')
      if (await card.evaluate(node => node.open)) await card.locator(':scope > summary').click()
    }
    await page.getByRole('tab', { name: 'Spine' }).click()
    await previewSettings(page, image, expected, 'Shift+F10')
    assert.equal(await page.getByRole('tab', { name: 'Back' }).getAttribute('aria-selected'), 'true')
    assert.deepEqual(await caseSettingsSnapshot(page), before)
    await previewSettings(page, image, expected)
    assert.deepEqual(await caseSettingsSnapshot(page), before)
  } finally { await page.close() }
})

test('preview Settings follows independent and mirrored spine title controls without starting an edit', async () => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 720 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id=home-new-case-insert]').click()
    page.setDefaultTimeout(4500)
    const tab = name => page.getByRole('tab', { name, exact: true })
    await tab('Spine').click()
    const mirror = page.locator('[data-smoke-id=case-spine-mirror-toggle]')
    for (const mirrored of [true, false]) {
      if ((await mirror.getAttribute('aria-pressed') === 'true') !== mirrored) await mirror.click()
      for (const side of ['right', 'left']) {
        await tab('Back').click()
        const before = await caseSettingsSnapshot(page)
        await previewSettings(page, page.locator('[data-smoke-id="case-spine-title-' + side + '"]'),
          'case-settings:' + (mirrored ? 'left' : side) + ':title')
        assert.equal(await tab('Spine').getAttribute('aria-selected'), 'true')
        assert.equal(await page.locator('[data-smoke-id=inline-text-input]').count(), 0)
        assert.deepEqual(await caseSettingsSnapshot(page), before)
      }
    }
  } finally { await page.close() }
})

test('short desktop keeps Home commands and focused controls reachable', async () => {
  const page = await browser.newPage()
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-disc"]').waitFor()
    for (const [width, height] of [[630, 280], [858, 390], [900, 430], [947, 437], [1000, 514], [1000, 650], [1280, 720]]) {
      await page.setViewportSize({ width, height })
      const shell = page.locator('.home-shell')
      const { top, bottom, widthFits } = await shell.evaluate(e => {
        const box = e.getBoundingClientRect()
        return { top: box.top, bottom: box.bottom, widthFits: e.scrollWidth <= e.clientWidth }
      })
      assert.ok(top >= 0 && bottom <= height && widthFits, JSON.stringify({ width, height, top, bottom, widthFits }))
      await page.locator('#home-title').focus()
      for (const command of await page.locator('.home-shell button:enabled').all()) {
        await page.keyboard.press('Tab')
        assert.ok(await command.evaluate(el => el === document.activeElement))
        await drain(page)
        const rect = await command.boundingBox()
        assert.ok(rect && rect.y >= 0 && rect.y + rect.height <= height, JSON.stringify({ width, height, rect }))
      }
    }
  } finally { await page.close() }
})

test('fitted Disc range leaves a real track, exact saved scale and one undoable change', { timeout: 90000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 701 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id=home-new-disc]').click()
    page.setDefaultTimeout(6000)
    await revealInspectorRole(page, 'Background Image')
    await page.locator('#background-upload').setInputFiles({
      name: 'wide.png', mimeType: 'image/png', buffer: Buffer.from(wide.bytes),
    })
    const slider = page.locator('#local-file-background-scale')
    const number = page.locator('#local-file-background-scale-number')
    await slider.waitFor()
    await slider.press('ArrowRight')
    await page.locator('fieldset').filter({ has: slider })
      .getByRole('button', { name: 'Fit between Steam banner and disc edge' }).click()
    await drain(page)
    const scale = '0.8468595624558928'
    assert.equal(await number.inputValue(), scale)
    const history = () => page.evaluate(() => window.readDiscHistoryDiagnostic())
    await reveal(page, 'Project File')
    const original = await captureProjectAndPng(page, 'shown')
    const authored = await page.locator('.disc-preview').evaluate(el => el.offsetWidth)
    assert.equal(original.project.project.background.offset.coordinateSize, authored)
    const before = await history()
    for (const [width, height] of [[1000, 701], [900, 430], [947, 437], [1000, 514], [900, 650], [1500, 930]]) {
      await number.focus()
      await page.setViewportSize({ width, height })
      await page.keyboard.press('Shift+Tab')
      await drain(page)
      assert.equal(await number.inputValue(), scale)
      for (const range of await page.locator('input[id^=local-file-background-][type=range]').all()) {
        const box = await range.evaluate(el => {
          el.scrollIntoView({ block: 'center' })
          const a = el.getBoundingClientRect()
          const b = document.getElementById(el.id + '-number').getBoundingClientRect()
          const sidebar = el.closest('aside')
          return {
            id: el.id, width: a.width,
            clear: a.right <= b.left || b.bottom <= a.top || b.right <= a.left || a.bottom <= b.top,
            hit: document.elementFromPoint(a.x + a.width / 2, a.y + a.height / 2) === el,
            contained: b.right <= sidebar.clientWidth && a.right <= sidebar.clientWidth,
          }
        })
        assert.ok(box.width >= 48 && box.clear && box.hit && box.contained, JSON.stringify(box))
      }
    }
    assert.deepEqual(await history(), before)
    const first = await captureProjectAndPng(page, 'before')
    assert.notEqual(await page.locator('.disc-preview').evaluate(el => el.offsetWidth), authored)
    assert.deepEqual(first.project, original.project)
    assert.equal(first.png.pixels, original.png.pixels)
    assert.equal(first.project.project.background.scale, Number(scale))
    await slider.click()
    await drain(page)
    assert.equal((await history()).past, before.past + 1)
    const changed = await captureProjectAndPng(page, 'applied')
    assert.notEqual(changed.project.project.background.scale, Number(scale))
    assert.notEqual(changed.png.pixels, first.png.pixels)
    for (const [step, expected] of [['undo', first], ['redo', changed]]) {
      assert.equal(await page.evaluate(d => window.stepDiscHistoryDiagnostic(d), step), 'committed')
      await page.waitForFunction(() => !window.readDiscHistoryDiagnostic().pending)
      const output = await captureProjectAndPng(page, step)
      assert.deepEqual(output.project, expected.project)
      assert.equal(output.png.pixels, expected.png.pixels)
    }
  } finally { await page.close() }
})

for (const project of ['disc', 'case-insert']) {
  test('short desktop preserves ' + project + ' scrolling, keyboard focus and preview fit', async () => {
    const page = await browser.newPage({ viewport: { width: 900, height: 430 } })
    try {
      await page.goto(origin + route)
      await page.locator('[data-smoke-id="home-new-' + project + '"]').click()
      page.setDefaultTimeout(6000)
      const viewport = page.locator('.preview-viewport')
      const sidebar = page.locator('aside.sidebar')
      const checkFit = async () => {
        await page.waitForFunction(() => {
          const sheet = document.querySelector('.case-insert-preview, .disc-preview')?.getBoundingClientRect()
          const stage = document.querySelector('.preview-viewport-stage')?.getBoundingClientRect()
          return sheet && stage && sheet.height > 0 && sheet.left >= stage.left - 1 &&
            sheet.top >= stage.top - 1 && sheet.right <= stage.right + 1 && sheet.bottom <= stage.bottom + 1
        })
        assert.equal(await viewport.getAttribute('data-preview-viewport-zoom'), '100')
      }
      for (const surface of project === 'disc' ? ['Disc'] : ['Front', 'Back', 'Spine']) {
        if (surface !== 'Disc') await page.getByRole('tab', { name: surface, exact: true }).click()
        const heading = {
          Disc: 'Background Image', Front: 'Game Title',
          Back: 'Screenshots', Spine: 'Vertical Game Logo or Game Title',
        }[surface]
        await revealInspectorRole(page, heading)
        const summary = sidebar.locator('summary').filter({ has: page.getByRole('heading', { name: heading, level: 2, exact: true }) })
        await summary.focus()
        await page.keyboard.press('Tab')
        await drain(page)
        const focus = await sidebar.evaluate(e => {
          const active = document.activeElement
          const r = active.getBoundingClientRect()
          const top = e.querySelector('.case-insert-surface-tabs-shell')?.getBoundingClientRect().bottom ?? 0
          return e.contains(active) && active.matches(':focus-visible') && r.top >= top && r.bottom <= innerHeight
        })
        assert.ok(focus, surface)
        for (const [width, height] of [[630, 280], [858, 390], [900, 430], [947, 437], [1000, 514], [1000, 650], [1280, 720]]) {
          await page.setViewportSize({ width, height })
          await drain(page)
          await checkFit()
          assert.ok(await sidebar.evaluate(e => e.scrollWidth <= e.clientWidth && e.clientHeight <= innerHeight))
        }
        const zoom = page.getByRole('button', { name: /^Zoom in / })
        await zoom.focus()
        await page.keyboard.press('Enter')
        await page.waitForFunction(() => Number(document.querySelector('.preview-viewport').dataset.previewViewportZoom) > 100)
        await page.setViewportSize({ width: 900, height: 430 })
        await page.locator('.preview-viewport-fit-button').focus()
        await page.keyboard.press('Enter')
        await checkFit()
      }
    } finally { await page.close() }
  })
}

test('Fix readability uses the straight Disc ribbon, one history entry and the existing PNG renderer', { timeout: 120_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 720 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await revealInspectorRole(page, 'Additional Text')
    const row = page.locator('[data-smoke-id="disc-sidebar-text-customNote"]')
    await row.getByRole('checkbox').check()
    const edit = row.getByRole('button', { name: 'Edit in preview' })
    await edit.click()
    await page.locator('[data-smoke-id="inline-text-input"]').fill('My archive')
    const done = page.locator('[data-smoke-id="inline-text-done"]')
    await done.click()
    await reveal(page, 'Project File')
    const before = await captureProjectAndPng(page, 'before')
    await edit.click()
    const artistic = page.locator('[data-smoke-id="inline-text-tab-art"]')
    await artistic.click()
    const fix = page.getByRole('button', { name: 'Fix readability' })
    const history = () => page.evaluate(() => window.readDiscHistoryDiagnostic())
    const start = await history()
    await fix.focus()
    await fix.press('Enter')
    await page.waitForFunction(rev => window.readDiscHistoryDiagnostic().revision > rev, start.revision)
    assert.equal((await history()).past, start.past + 1)
    assert.equal(await fix.evaluate(node => document.activeElement === node), true)
    assert.equal(await artistic.getAttribute('aria-pressed'), 'true')
    assert.equal(await page.locator('[data-ribbon-group="text-color"] input').inputValue(), '#000000')
    await fix.press('Space')
    await page.getByText('Text already has good contrast.', { exact: true }).first().waitFor()
    assert.equal((await history()).revision, start.revision + 1)
    await done.click()
    const changed = await captureProjectAndPng(page, 'applied')
    const original = before.project.project.discText
    const applied = changed.project.project.discText
    assert.equal(applied.styles.customNote.color, '#000000')
    assert.deepEqual(applied.values, original.values)
    assert.deepEqual(applied.layout, original.layout)
    assert.notEqual(changed.png.pixels, before.png.pixels)
    for (const [direction, expected] of [['undo', before], ['redo', changed]]) {
      assert.equal(await page.evaluate(d => window.stepDiscHistoryDiagnostic(d), direction), 'committed')
      await page.waitForFunction(() => !window.readDiscHistoryDiagnostic().pending)
      const output = await captureProjectAndPng(page, direction)
      assert.deepEqual(output.project, expected.project)
      assert.equal(output.png.pixels, expected.png.pixels)
    }
  } finally { await page.close() }
})

test('Fix readability drops stale selection and style completions and reports a current failed sample without writing', { timeout: 60_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 720 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await revealInspectorRole(page, 'Additional Text')
    const row = page.locator('[data-smoke-id="disc-sidebar-text-customNote"]')
    await row.getByRole('checkbox').check()
    const edit = row.getByRole('button', { name: 'Edit in preview' })
    await edit.click()
    await page.locator('[data-smoke-id="inline-text-input"]').fill('Do not overwrite')
    const history = () => page.evaluate(() => window.readDiscHistoryDiagnostic())
    const initial = await history()
    const fix = page.getByRole('button', { name: 'Fix readability' })
    const pause = async () => {
      await page.locator('[data-smoke-id="inline-text-tab-art"]').click()
      await page.evaluate(() => {
        window.releaseSample = null
        window.delayArtworkSample = () => new Promise(resolve => { window.releaseSample = resolve })
      })
      await fix.click()
      await page.waitForFunction(() => !!window.releaseSample)
    }
    const release = async expected => {
      await page.evaluate(() => window.releaseSample())
      await drain(page)
      assert.deepEqual(await history(), expected)
      assert.equal(await page.getByText('Updated text color for contrast.').count(), 0)
    }
    await pause()
    await page.locator('[data-smoke-id="inline-text-done"]').click()
    await edit.click()
    await release(initial)
    await pause()
    await page.locator('[data-ribbon-group="contrast"] select').selectOption('none')
    const manual = await history()
    assert.equal(manual.revision, initial.revision + 1)
    await release(manual)
    await page.evaluate(() => { window.delayArtworkSample = () => { throw Error('image unavailable') } })
    await fix.click()
    await page.getByText(/Could not check the artwork/).first().waitFor()
    assert.deepEqual(await history(), manual)
  } finally { await page.close() }
})

test('Disc sampling follows the rendered footprint through a crop and excludes lettering, guides and the hub', { timeout: 60_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 720 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await revealInspectorRole(page, 'Additional Text')
    const row = page.locator('[data-smoke-id="disc-sidebar-text-customNote"]')
    await row.getByRole('checkbox').check()
    await row.getByRole('button', { name: 'Edit in preview' }).click()
    await page.locator('[data-smoke-id="inline-text-input"]').fill('Bright label')
    await page.locator('[data-smoke-id="inline-text-tab-art"]').click()
    await page.evaluate(() => { window.observeReadabilityInput = input => { window.sampleInput = input } })
    await page.getByRole('button', { name: 'Fix readability' }).click()
    await page.waitForFunction(() => !!window.sampleInput)
    const results = await page.evaluate(async () => {
      const { planDiscReadability } = await import('/src/discText/readability.ts')
      const canvas = document.createElement('canvas')
      canvas.width = 400
      canvas.height = 200
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, 400, 200)
      ctx.fillStyle = '#fff'
      ctx.fillRect(200, 0, 200, 200)
      const input = { ...window.sampleInput, backgroundImageUrl: canvas.toDataURL(),
        backgroundImageSize: { width: 400, height: 200 }, backgroundScale: 1,
        backgroundOffset: { x: 0, y: 0 }, previewSize: 500 }
      const assess = (x, y, width, overrides = {}) => planDiscReadability(
        { ...input, ...overrides }, 'customNote',
        { lineHeight: 2, textAnchor: 'middle', lines: [{ x, y, width, text: 'Bright label' }] },
      )
      const left = await assess(32, 75, 8)
      const right = await assess(68, 75, 8)
      const mixed = await assess(50, 78, 22)
      const resized = await assess(50, 78, 22, { previewSize: 970 })
      const hub = await assess(50, 50, 3)
      return [left, right, mixed, resized, hub]
    })
    assert.equal(results[0].kind, 'unchanged')
    assert.deepEqual(results[1], { kind: 'fill', color: '#000000' })
    assert.equal(results[2].kind, 'plate')
    assert.deepEqual(results[3], results[2])
    assert.equal(results[4].kind, 'unavailable')
  } finally { await page.close() }
})

test('Artwork palette applies only the requested Disc field with one Undo per click', { timeout: 90_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 720 } })
  try {
    await page.goto(origin + route + '#extendedDiscHistory')
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await openDiscArtworkGestureTarget(page, 'title')
    await reveal(page, 'Steam Branding')
    await page.getByRole('checkbox', { name: 'Show Steam banner', exact: true }).check()
    const history = () => page.evaluate(() => window.readDiscHistoryDiagnostic())
    const project = () => page.evaluate(() => window.readDiscHistoryProject())
    const banner = page.locator('.sidebar .artwork-palette')
    const prior = await project()
    const start = await history()
    // Native Windows clipped "Gradient start" when both selects shared a row.
    for (const [width, height] of [[900, 650], [1000, 720]]) {
      await page.setViewportSize({ width, height })
      const fits = await banner.evaluate(root => {
        const [source, target] = root.querySelectorAll('select')
        const ctx = document.createElement('canvas').getContext('2d')
        ctx.font = getComputedStyle(target).font
        const longest = Math.max(...Array.from(target.options, o => ctx.measureText(o.text).width))
        return target.getBoundingClientRect().top >= source.getBoundingClientRect().bottom
          && target.clientWidth >= longest + 32 && root.scrollWidth <= root.clientWidth
      })
      assert.ok(fits, 'Show the full banner destination at ' + width)
    }
    await banner.getByLabel('Sample colors from artwork').selectOption('Title art')
    await banner.getByLabel('Apply swatch to').selectOption('Accent strip')
    const accent = banner.getByRole('button', { name: 'Apply Vivid #2999cb to Accent strip' })
    await accent.waitFor()
    assert.deepEqual(await history(), start)
    await accent.click()
    await drain(page)
    assert.equal((await history()).past, start.past + 1)
    assert.equal(await page.locator('#steam-banner-accent').inputValue(), '#2999cb')
    const painted = await project()
    assert.deepEqual(painted.discText, prior.discText)
    assert.deepEqual(painted.titleArtwork, prior.titleArtwork)
    assert.equal(await page.evaluate(() => window.stepDiscHistoryDiagnostic('undo')), 'committed')
    await drain(page)
    assert.deepEqual(await project(), prior)

    await revealInspectorRole(page, 'Additional Text')
    const row = page.locator('[data-smoke-id="disc-sidebar-text-customNote"]')
    await row.getByRole('checkbox').check()
    const edit = row.getByRole('button', { name: 'Edit in preview' })
    const done = page.locator('[data-smoke-id="inline-text-done"]')
    await edit.click()
    await page.locator('[data-smoke-id="inline-text-input"]').fill('My archive')
    await done.click()
    await reveal(page, 'Project File')
    const before = await captureProjectAndPng(page, 'before')
    await edit.click()
    await page.locator('[data-smoke-id="inline-text-tab-art"]').click()
    const card = page.locator('[data-ribbon-group="artwork-colors"]')
    const rev = await history()
    await card.getByLabel('Sample colors from artwork').selectOption('Title art')
    const paint = card.getByRole('button', { name: 'Apply Vivid #2999cb to Text' })
    await paint.focus()
    assert.deepEqual(await history(), rev)
    await paint.press('Enter')
    await drain(page)
    assert.equal((await history()).revision, rev.revision + 1)
    assert.equal((await history()).past, rev.past + 1)
    assert.equal(await page.locator('[data-ribbon-group="text-color"] input').inputValue(), '#2999cb')
    await done.click()
    const after = await captureProjectAndPng(page, 'applied')
    const expected = structuredClone(before.project)
    expected.project.discText.styles.customNote.color = '#2999cb'
    assert.deepEqual(after.project, expected)
    assert.notEqual(after.png.pixels, before.png.pixels)
    for (const [direction, output] of [['undo', before], ['redo', after]]) {
      assert.equal(await page.evaluate(d => window.stepDiscHistoryDiagnostic(d), direction), 'committed')
      await page.waitForFunction(() => !window.readDiscHistoryDiagnostic().pending)
      const result = await captureProjectAndPng(page, direction)
      assert.deepEqual(result.project, output.project)
      assert.equal(result.png.pixels, output.png.pixels)
    }
  } finally { await page.close() }
})

test('Disc style profile survives reload, reviews changes and commits as one reversible edit', { timeout: 90_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 720 } })
  try {
    const button = name => page.getByRole('button', { name, exact: true })
    const fresh = async () => {
      await page.goto(origin + route)
      await page.locator('[data-smoke-id="home-new-disc"]').click()
      await reveal(page, 'Template')
      await reveal(page, 'Export Options')
      await reveal(page, 'Layout Presets')
    }
    const read = async () => {
      await drain(page)
      return page.evaluate(() => ({ history: window.readDiscHistoryDiagnostic(), project: window.readDiscHistoryProject() }))
    }
    await fresh()
    const stock = page.getByLabel('Disc type', { exact: true })
    const guide = page.getByLabel('Safe zone guide', { exact: true })
    await stock.selectOption('custom')
    await page.locator('#disc-custom-physicalCenterHoleDiameterMm').fill('16')
    await guide.check()
    const source = await read()
    await button('Save current layout as preset').click()
    await page.locator('#disc-preset-name').fill('Test shelf')
    const profile = page.getByLabel('Save as a Disc style profile instead')
    await page.keyboard.press('Shift+Tab')
    assert.ok(await profile.evaluate(node => node === document.activeElement))
    await page.keyboard.press('Space')
    assert.ok(await profile.isChecked())
    await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click()
    await page.getByRole('dialog').waitFor({ state: 'detached' })
    assert.deepEqual(await read(), source)
    await fresh()
    const original = await read()
    assert.equal(await stock.inputValue(), 'standardPrintableDisc')
    assert.equal(await guide.isChecked(), false)
    const select = page.locator('#disc-layout-preset')
    await select.selectOption({ label: 'Test shelf' })
    await button('Apply profile').click()
    await button('Confirm changes').waitFor()
    assert.equal(await page.locator('#disc-profile-summary').evaluate(el => el === document.activeElement), true)
    await button('Cancel').click()
    assert.deepEqual(await read(), original)
    await button('Apply profile').click()
    await guide.check()
    await button('Confirm changes').waitFor({ state: 'detached' })
    await button('Apply profile').click()
    const stockOnly = await read()
    assert.equal(stockOnly.history.revision, original.history.revision + 2)
    assert.equal(await stock.inputValue(), 'custom', 'no-move stock change commits directly')
    await fresh()
    await select.selectOption({ label: 'Test shelf' })
    await button('Apply profile').click()
    await button('Confirm changes').click()
    const applied = await read()
    assert.equal(applied.history.revision, original.history.revision + 1)
    assert.equal(applied.history.pending, false)
    assert.equal(await stock.inputValue(), 'custom')
    assert.equal(await page.locator('#disc-custom-physicalCenterHoleDiameterMm').inputValue(), '16')
    assert.equal(await guide.isChecked(), true)
    assert.doesNotMatch(JSON.stringify(applied.project), /Test shelf|user:disc-preset:/)
    await button('Restore previous layout').click()
    assert.deepEqual((await read()).project, original.project)
    assert.equal(await stock.inputValue(), 'standardPrintableDisc')
    assert.equal(await guide.isChecked(), false)
    await button('Redo preset').click()
    assert.deepEqual((await read()).project, applied.project)
    assert.equal(await stock.inputValue(), 'custom')
    assert.equal(await guide.isChecked(), true)
  } finally { await page.close() }
})

test('Disc catalog prints each themed SVG inside its measured preview box', { timeout: 150_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 720 } })
  try {
    const outputs = new Set()
    for (const value of ['compactDisc', 'cdDa', 'cdText', 'cdG', 'cdMidi', 'cdExtra', 'dvdVideo', 'bdRom', 'bluRayPlain']) {
      // Each document owns one before/applied pair of output checkpoints.
      await page.goto('about:blank')
      await page.goto(origin + route + '#extendedDiscHistory')
      await page.locator('[data-smoke-id="home-new-disc"]').click()
      await revealInspectorRole(page, 'Game Info Logos')
      await requireInspectorSection(page, 'Media format mark')
      await reveal(page, 'Project File')
      await page.getByLabel('Show media format mark', { exact: true }).check()
      await page.locator('#media-mark-value').selectOption(value)
      for (const theme of ['light', 'dark']) {
        await page.locator('#media-mark-theme').selectOption(theme)
        const image = page.locator('[aria-label="Media mark layer"] img')
        const samples = await image.evaluate(async img => {
          await img.decode()
          const box = img.getBoundingClientRect()
          const disc = document.querySelector('[data-smoke-id="disc-preview"]').getBoundingClientRect()
          const canvas = document.createElement('canvas')
          canvas.width = 300
          canvas.height = 120
          const ctx = canvas.getContext('2d')
          ctx.drawImage(img, 0, 0)
          const pixels = ctx.getImageData(0, 0, 300, 120).data
          const result = []
          for (let y = 2; y < 118; y += 2) for (let x = 2; x < 298; x += 2) {
            const i = (y * 300 + x) * 4
            if ([0, -4, 4, -1200, 1200].every(offset => pixels[i + offset + 3] === 255)) {
              result.push([(box.x - disc.x + box.width * (x + 0.5) / 300) / disc.width,
                (box.y - disc.y + box.height * (y + 0.5) / 120) / disc.height, pixels[i]])
            }
          }
          return result
        })
        const output = await captureProjectAndPng(page, theme === 'light' ? 'before' : 'applied', true)
        const mark = output.project.project.mediaMark
        assert.equal(mark.value, value)
        assert.equal(mark.theme, theme)
        outputs.add(output.png.pixels)
        const { width, height, data } = decodePngRgba(Buffer.from(output.pngBase64, 'base64'))
        assert.ok(samples.length > 100)
        const matches = samples.filter(([x, y, red]) => {
          // The PNG reserves a three-pixel outline outside the design surface.
          const px = 3 + Math.floor(x * (width - 6))
          const py = 3 + Math.floor(y * (height - 6))
          const i = (py * width + px) * 4
          return data[i + 3] > 200 && Math.abs(data[i] - red) < 35
        })
        assert.ok(matches.length / samples.length > 0.8, JSON.stringify({ value, theme, matches: matches.length, total: samples.length }))
      }
    }
    assert.equal(outputs.size, 18)
  } finally { await page.close() }
})

test('Disc catalog labels preserve uploaded art, repeat identity and independent platform choices', { timeout: 90_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 720 } })
  try {
    await page.goto(origin + route + '#extendedDiscHistory')
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await openDiscArtworkGestureTarget(page, 'technical')
    await reveal(page, 'Project File')
    const before = await captureProjectAndPng(page, 'before')
    const state = () => page.evaluate(() => window.readDiscHistoryProject())
    await page.getByLabel('Label suggestions for Audio technical mark', { exact: true }).selectOption('Dolby Digital')
    const after = await captureProjectAndPng(page, 'applied')
    assert.equal(after.png.pixels, before.png.pixels)
    assert.equal((await state()).technicalMarks.assets.audio.customImageDataUrl, newer.dataUrl)
    const history = async direction => {
      assert.equal(await page.evaluate(d => window.stepDiscHistoryDiagnostic(d), direction), 'committed')
      await drain(page)
    }
    await history('undo')
    assert.equal((await state()).technicalMarks.assets.audio.label, 'audio')
    await history('redo')
    assert.equal((await state()).technicalMarks.assets.audio.label, 'Dolby Digital')
    await page.locator('#disc-technical-add-audio').click()
    await page.getByLabel('Label suggestions for Audio technical mark 2').selectOption('DTS')
    await page.getByLabel('Show audio technical mark 2').uncheck()
    await page.locator('#disc-technical-add-audio').click()
    const marks = (await state()).technicalMarks
    assert.equal(marks.additionalAssets.audio.length, 2)
    assert.equal(marks.additionalAssets.audio[0].label, 'DTS')
    assert.equal(marks.additionalAssets.audio[0].layout.enabled, false)
    assert.equal(await page.locator('.disc-technical-mark-layer').count(), 2)
    await page.locator('#disc-technical-enable-technology').check()
    await page.getByLabel('Label suggestions for Technology technical mark').selectOption('Games for Windows')
    assert.equal((await state()).technicalMarks.assets.technology.label, 'Games for Windows')
    assert.deepEqual((await state()).platformMarks, before.project.project.platformMarks)
    assert.equal((await state()).technicalMarks.assets.audio.customImageDataUrl, newer.dataUrl)
  } finally { await page.close() }
})

test('Disc catalog starters require a decision, preserve metadata and undo rich text replacement', { timeout: 90_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 720 } })
  try {
    await page.goto(origin + route + '#extendedDiscHistory')
    await page.locator('[data-smoke-id="home-new-disc"]').click()
    await revealInspectorRole(page, 'Additional Text')
    await reveal(page, 'Project File')
    const state = () => page.evaluate(() => window.readDiscHistoryProject())
    const note = page.locator('[data-smoke-id="disc-sidebar-text-customNote"]')
    const install = page.locator('[data-smoke-id="disc-sidebar-text-installNotes"]')
    assert.equal(await page.locator('select[aria-label^="Steam notice"]').count(), 0)
    await install.getByRole('checkbox').check()
    const before = await state()
    await install.getByRole('combobox').selectOption('Steam activation')
    assert.deepEqual(await state(), before)
    await install.getByRole('button', { name: 'Use starter text' }).click()
    assert.equal((await state()).discText.values.installNotes, 'Requires activation on Steam.')
    assert.deepEqual((await state()).metadata, before.metadata)
    await note.getByRole('checkbox').check()
    await note.getByRole('button', { name: 'Edit in preview' }).click()
    await page.locator('[data-smoke-id="inline-text-tab-html"]').click()
    await page.locator('[data-smoke-id="inline-text-html-source"]').fill('<b>My</b> copy')
    await page.locator('[data-smoke-id="inline-text-done"]').click()
    const original = await captureProjectAndPng(page, 'before')
    await note.getByRole('combobox').selectOption('Attribution')
    await note.getByRole('button', { name: 'Cancel' }).click()
    assert.equal((await state()).discText.values.customNote, 'My copy')
    await note.getByRole('combobox').selectOption('Early Access')
    await note.getByRole('button', { name: 'Confirm replacement of Custom note' }).click()
    const updated = await captureProjectAndPng(page, 'applied')
    assert.match(updated.project.project.discText.values.customNote, /Steam Early Access/)
    assert.equal(updated.project.project.discText.htmlSources?.customNote, undefined)
    assert.notEqual(updated.png.pixels, original.png.pixels)
    assert.deepEqual(updated.project.project.metadata, before.metadata)
    for (const [direction, expected] of [['undo', original], ['redo', updated]]) {
      assert.equal(await page.evaluate(d => window.stepDiscHistoryDiagnostic(d), direction), 'committed')
      const output = await captureProjectAndPng(page, direction)
      assert.deepEqual(output.project, expected.project)
      assert.equal(output.png.pixels, expected.png.pixels)
    }
  } finally { await page.close() }
})

test('Case archive codes use one Tray owner and independently decode from the real exported PNG', { timeout: 90_000 }, async () => {
  const page = await browser.newPage({ viewport: { width: 1000, height: 720 } })
  try {
    await page.goto(origin + route)
    await page.locator('[data-smoke-id="home-new-case-insert"]').click()
    await reveal(page, 'Game')
    await reveal(page, 'Additional metadata')
    await page.locator('#game-metadata-app-id').fill('620')
    await reveal(page, 'Project File')
    await revealInspectorRole(page, 'Game Info Logos')
    const panel = page.getByRole('region', { name: 'Archive code', exact: true })
    const show = panel.getByRole('checkbox', { name: 'Show archive code' })
    const style = panel.getByLabel('Code style', { exact: true })
    const checkHidden = async () => {
      assert.equal(await show.count(), 1, 'Archive code must start with its Show checkbox')
      assert.equal(await show.isChecked(), false)
      assert.equal(await panel.locator('input, select, button').count(), 1)
      assert.equal(await panel.getByRole('status').count(), 0)
      assert.equal(await symbol.count(), 0)
    }
    const symbol = page.locator('.case-insert-archive-code')
    const back = page.getByRole('tab', { name: 'Back', exact: true })
    const read = () => page.evaluate(() => {
      const { project, past } = window.readCaseSteamDiagnostic()
      return { code: project.caseInsert.templates.tray.archiveCode, past }
    })
    const step = async direction => {
      assert.equal(await page.evaluate(d => window.stepCaseHistoryDiagnostic(d), direction), 'committed')
      await page.waitForFunction(() => !window.readCaseSteamDiagnostic().pending)
    }
    const check = async (label, reader, payload) => {
      const preview = await symbol.evaluate(async svg => {
        const rect = svg.querySelector('rect')
        const [x, y, width, height] = ['x', 'y', 'width', 'height'].map(name => Number(rect.getAttribute(name)))
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const image = new Image()
        image.src = 'data:image/svg+xml,' + encodeURIComponent(new XMLSerializer().serializeToString(svg))
        await image.decode()
        const ctx = canvas.getContext('2d')
        ctx.drawImage(image, -x, -y, svg.viewBox.baseVal.width, svg.viewBox.baseVal.height)
        const rgba = ctx.getImageData(0, 0, width, height).data
        return { x, y, width, height, red: Array.from(rgba.filter((_, i) => i % 4 === 0)) }
      })
      const output = await captureProjectAndPng(page, label, true)
      assert.deepEqual(output.project.project.caseInsert.templates.tray.archiveCode, (await read()).code)
      const png = decodePngRgba(Buffer.from(output.pngBase64, 'base64'))
      const { x, y, width, height, red } = preview
      const pixels = new Uint8ClampedArray(width * height)
      for (let i = 0; i < pixels.length; i++) {
        pixels[i] = png.data[((y + Math.floor(i / width)) * png.width + x + i % width) * 4]
      }
      assert.ok(pixels.every((value, i) => value === red[i]), 'the rasterized preview must match every printed module')
      const source = new RGBLuminanceSource(pixels, width, height)
      assert.equal(reader.decode(new BinaryBitmap(new HybridBinarizer(source))).getText(), payload)
    }

    await checkHidden()
    const initial = await read()
    await show.press('Space')
    assert.equal(await show.isChecked(), true)
    await page.keyboard.press('Tab')
    assert.equal(await style.evaluate(el => el === document.activeElement), true)
    assert.deepEqual(await style.locator('option').allTextContents(), ['QR Code', 'Scanner Code'])
    assert.equal(await style.inputValue(), 'qr')
    assert.equal(await panel.locator('#case-archive-source').count(), 0)
    assert.equal(await symbol.count(), 0)
    const enabled = await read()
    assert.equal(enabled.past, initial.past + 1)
    await step('undo')
    assert.deepEqual(await read(), initial)
    await step('redo')
    assert.deepEqual(await read(), enabled)
    await page.getByRole('button', { name: 'Place on Back' }).press('Enter')
    await page.waitForFunction(() => document.activeElement?.id === 'case-archive-x')
    assert.equal(await back.getAttribute('aria-selected'), 'true')
    await check('before', new QRCodeReader(), 'https://store.steampowered.com/app/620/')
    await page.getByRole('tab', { name: 'Spine', exact: true }).click()
    await revealInspectorRole(page, 'Game Info Logos')
    assert.equal(await style.inputValue(), 'qr')
    await style.selectOption('scanner')
    await page.locator('#case-archive-source').selectOption('archive')
    assert.equal(await symbol.count(), 0)
    await page.locator('#case-archive-id').fill('Arc-007')
    await page.getByRole('button', { name: 'Place on Back' }).click()
    const slider = page.locator('#case-archive-x')
    await slider.scrollIntoViewIfNeeded()
    const box = await slider.boundingBox()
    const position = await read()
    const revision = () => page.evaluate(() => window.readCaseSteamDiagnostic().revision)
    const start = await revision()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 4, box.y + box.height / 2, { steps: 4 })
    assert.deepEqual(await read(), position)
    await page.mouse.up()
    const moved = await read()
    assert.equal(await revision(), start + 1)
    assert.notEqual(moved.code.x, position.code.x)
    await show.uncheck()
    await checkHidden()
    const hidden = await read()
    assert.deepEqual(hidden.code, { ...moved.code, mode: 'off', hiddenStyle: 'scanner' })
    await step('undo')
    assert.deepEqual((await read()).code, moved.code)
    await step('redo')
    await checkHidden()
    await show.check()
    assert.equal(await style.inputValue(), 'scanner')
    assert.deepEqual((await read()).code, moved.code)
    await check('applied', new Code128Reader(), 'Arc-007')
    await page.getByRole('button', { name: 'Reset archive code layout' }).click()
    assert.deepEqual((await read()).code, position.code)
    await step('undo')
    assert.deepEqual((await read()).code, moved.code)
  } finally { await page.close() }
})
