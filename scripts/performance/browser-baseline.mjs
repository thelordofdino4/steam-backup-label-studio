import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { fixtureIds, fixtureSizes } from './fixtures.mjs'

if (process.argv.length !== 3) throw new Error('Usage: node --experimental-strip-types scripts/performance/browser-baseline.mjs <generated-run-directory>')
const directory = resolve(process.argv[2])
let server, browser
try {
  server = await createServer({
    logLevel: 'silent', server: { host: '127.0.0.1', port: 0 },
    plugins: [{ name: 'performance-fixture', configureServer(vite) {
      vite.middlewares.use(async (request, response, next) => {
        const id = fixtureIds.find(id => request.url === `/__performance/${id}.json`)
        if (request.url === '/__performance') {
          response.setHeader('Content-Type', 'text/html')
          response.end('<!doctype html><title>Headless benchmark fixture</title>')
        } else if (id) {
          try {
            response.setHeader('Content-Type', 'application/json')
            response.end(await readFile(join(directory, id, 'project.json')))
          } catch (error) { next(error) }
        } else next()
      })
    } }],
  })
  await server.listen()
  const address = server.httpServer?.address()
  if (!address || typeof address === 'string') throw new Error('Missing benchmark port')
  browser = await chromium.launch({ headless: true })
  const results = []
  for (const id of fixtureIds) {
    const page = await browser.newPage()
    await page.goto(`http://127.0.0.1:${address.port}/__performance`)
    const result = await page.evaluate(async id => {
      const [canvas, bounds, restore, blank, discExport, caseExport] = await Promise.all([
        import('/src/export/canvasImage.ts'), import('/src/image/imageContentBounds.ts'),
        import('/src/project/restoreProjectState.ts'), import('/src/project/blankDiscProject.ts'),
        import('/src/export/exportPng.ts'), import('/src/export/exportCaseInsertPng.ts'),
      ])
      const project = await (await fetch(`/__performance/${id}.json`)).json()
      const isDisc = project.projectType === 'disc'
      const background = isDisc ? project.background : project.caseInsert.templates.cover.background
      async function measure(run) {
        const durations = []
        let last
        for (let i = 0; i <= 5; i++) {
          const start = performance.now()
          last = await run()
          if (i) durations.push(performance.now() - start)
        }
        return { durations, last }
      }
      const decoded = await measure(() => canvas.loadImage(background.imageDataUrl))
      const analyzed = await measure(() => bounds.createImageSizeWithDetectedContentBounds(decoded.last))
      const { inspectArtwork } = await import('/src/image/inspectArtwork.ts')
      async function measureHandoff(run, verify) {
        const totals = [], queuedTask = []
        for (let i = 0; i <= 5; i++) {
          const channel = new MessageChannel()
          const start = performance.now()
          const handoff = new Promise(resolve => { channel.port1.onmessage = () => resolve(performance.now() - start) })
          channel.port2.postMessage(null)
          const result = await run()
          const total = performance.now() - start, delay = await handoff
          channel.port1.close(); channel.port2.close()
          verify(result)
          if (i) { totals.push(total); queuedTask.push(delay) }
        }
        return { totalMs: totals, queuedTaskMs: queuedTask }
      }
      const verifyMetadata = result => {
        if (JSON.stringify(result) !== JSON.stringify(analyzed.last)) throw Error('Artwork metadata changed')
      }
      const inspection = {
        synchronous: await measureHandoff(() => bounds.createImageSizeWithDetectedContentBounds(decoded.last), verifyMetadata),
        current: await measureHandoff(() => inspectArtwork(decoded.last), verifyMetadata),
      }
      const { bytesToBase64 } = await import('/src/utils/bytesToBase64.ts')
      const expected = background.imageDataUrl.slice(background.imageDataUrl.indexOf(',') + 1)
      const bytes = Uint8Array.from(atob(expected), c => c.charCodeAt(0))
      const verifyEncoding = result => {
        if (result !== expected) throw Error('Artwork encoding changed')
      }
      const encoding = await measureHandoff(() => bytesToBase64(bytes), verifyEncoding)
      const state = await restore.restoreProjectStateFromContents(JSON.stringify(
        isDisc ? project : blank.createBlankDiscSavedProject()))
      const exportResults = {}
      const targets = isDisc ? ['disc'] : ['cover', 'tray']
      for (const target of targets) {
        const rendered = await measure(async () => {
          if (isDisc) return discExport.exportDiscLabelPngBytes({ ...state,
            selectedDiscTemplate: state.template.selectedDiscTemplate, previewSize: 600,
            exportGuides: { centerHole: false, outerEdge: false, printableArea: false, safeZone: false },
          })
          project.caseInsert.export.guideIds = []
          return caseExport.exportCaseInsertPngBytes({ caseInsert: project.caseInsert,
            activeTemplatePane: target, brandingSources: state })
        })
        // Validate bytes outside the measured exporter boundary.
        const bytes = Uint8Array.from(rendered.last.bytes)
        const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
        const signature = [...bytes.slice(0, 8)]
        let ihdr, physical
        for (let offset = 8; offset + 12 <= bytes.length;) {
          const length = view.getUint32(offset)
          if (offset + 12 + length > bytes.length) throw new Error('Truncated PNG chunk')
          const type = String.fromCharCode(...bytes.slice(offset + 4, offset + 8))
          if (type === 'IHDR') ihdr = [view.getUint32(offset + 8), view.getUint32(offset + 12)]
          if (type === 'pHYs') physical = [view.getUint32(offset + 8), view.getUint32(offset + 12), bytes[offset + 16]]
          offset += length + 12
        }
        exportResults[target] = { durationMs: rendered.durations, signature, ihdr, physical,
          width: rendered.last.width, height: rendered.last.height,
          pngBytes: rendered.last.bytes.length }
      }
      return { id, inspection, encoding, imageDecodeMs: decoded.durations, activePixelAnalysisMs: analyzed.durations,
        decodedDimensions: [decoded.last.naturalWidth, decoded.last.naturalHeight],
        analyzedDimensions: [analyzed.last.width, analyzed.last.height],
        // Stored metadata omits full-image bounds by design. Check the raw
        // analysis separately; dimensions-only fallback is not an oracle.
        contentBounds: bounds.getImageContentBoundsFromLoadedImage(decoded.last), exportResults }
    }, id)
    assert.deepEqual(result.decodedDimensions, result.analyzedDimensions)
    const dimension = fixtureSizes[id.split('-')[1]]
    assert.deepEqual(result.decodedDimensions, [dimension, dimension])
    assert.deepEqual(result.contentBounds, { x: 0, y: 0, width: dimension, height: dimension })
    for (const exported of Object.values(result.exportResults)) {
      assert.deepEqual(exported.signature, [137, 80, 78, 71, 13, 10, 26, 10])
      assert.deepEqual(exported.ihdr, [exported.width, exported.height])
      assert.deepEqual(exported.physical, [11811, 11811, 1])
    }
    results.push(result)
    await page.close()
  }
  await writeFile(join(directory, 'browser-baseline.json'), JSON.stringify({
    formatVersion: 1, browserVersion: browser.version(), warmup: 1, samples: 5, results,
    limitations: ['Headless Chromium diagnostics only; not native Tauri/WebView acceptance',
      'Warm URL/image caches; no cold decoder claim', 'No UI input or whole-app memory measurement',
      'Wall time includes awaited image/PNG work; not a main-thread CPU profile'],
  }, null, 2), { flag: 'wx' })
  console.log('Measured browser image decode, active-pixel analysis and real Disc/Cover/Tray export paths for six fixtures.')
} finally {
  await browser?.close()
  await server?.close()
}
