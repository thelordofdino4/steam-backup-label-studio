import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { chromium } from 'playwright'
import { build, preview } from 'vite'

// The production graph is built through the real HTML/main entry. Only this
// disposable browser fixture adds a controllable component fault.
const privateText = 'C:/synthetic-private/project.sbls?token=not-a-real-token'
const renderFaultPlugin = {
  name: 'frontend-startup-render-fault-fixture',
  enforce: 'pre',
  transform(source, id) {
    if (!/[\\/]src[\\/]app[\\/]App\.tsx$/.test(id)) return
    assert.match(source, /export default App\b/)
    return source.replace(/export default App\b/, "")
      + '\nimport { useState as useFixtureState } from "react"\n'
      + 'export default function StartupFixture(props: Parameters<typeof App>[0]) {\n'
      + '  const [fail, setFail] = useFixtureState(false)\n'
      + '  if (fail || location.hash === "#fault-first-render") throw new Error('
      + JSON.stringify(privateText) + ')\n'
      + '  return <><App {...props} />{location.hash === "#fault-later-render" && '
      + '    <button onClick={() => setFail(true)}>Trigger fixture update</button>}</>\n'
      + '}\n'
  },
}

let outDir, server, browser, origin, applicationChunk
test.before(async () => {
  outDir = await mkdtemp(join(tmpdir(), 'sbls-startup-build-'))
  const built = await build({
    logLevel: 'silent',
    plugins: [renderFaultPlugin],
    build: { outDir },
  })
  applicationChunk = [built].flat().flatMap(result => result.output)
    .find(chunk => chunk.type === 'chunk' && chunk.isDynamicEntry &&
      /[\\/]src[\\/]main\.tsx$/.test(chunk.facadeModuleId ?? ''))?.fileName
  assert.ok(applicationChunk, 'application graph must be a separate, dynamically loaded chunk')
  server = await preview({ logLevel: 'silent', build: { outDir }, preview: { host: '127.0.0.1', port: 0 } })
  origin = 'http://127.0.0.1:' + server.httpServer.address().port
  browser = await chromium.launch()
})
test.after(async () => {
  await browser?.close()
  await server?.close()
  if (outDir) await rm(outDir, { recursive: true, force: true })
})
async function withPage(run) {
  const page = await browser.newPage()
  try { await run(page) } finally { await page.close() }
}
async function assertReport(page, stage, failureCode) {
  const report = page.getByLabel('Local startup diagnostic report')
  await report.waitFor({ state: 'visible' })
  const raw = await report.textContent()
  const observed = JSON.parse(raw)
  assert.equal(observed.stage, stage)
  assert.equal(observed.failureCode, failureCode)
  assert.equal(observed.format, 'sbls-frontend-startup-diagnostics')
  assert.ok(Number.isInteger(observed.elapsedMs) && observed.elapsedMs >= 0)
  assert.doesNotMatch(raw, /synthetic-private|project\.sbls|not-a-real-token|stack|https?:\/\//)
  assert.equal(await page.getByRole('button', {name: 'Reload SBLS'}).isVisible(), true)
  assert.equal(await page.locator(':focus').getAttribute('id'), 'frontend-startup-failure-heading')
}

test('built entry still reaches healthy Home', () => withPage(async page => {
  await page.goto(origin)
  await page.getByRole('heading', {name: 'Start a project'}).waitFor()
  assert.equal(await page.getByLabel('Local startup diagnostic report').count(), 0)
}))

test('a missing application chunk produces a safe pre-entry diagnostic', () => withPage(async page => {
  await page.route('**/' + applicationChunk, route => route.abort())
  await page.goto(origin)
  await assertReport(page, 'module-load', 'startup.frontend-module-load-failed')
}))

test('an application module evaluation error is reported without its cause', () => withPage(async page => {
  await page.route('**/' + applicationChunk, route => route.fulfill({
    contentType: 'text/javascript',
    body: 'throw new Error(' + JSON.stringify(privateText) + '); export const mountFrontendApplication = null',
  }))
  await page.goto(origin)
  await assertReport(page, 'module-load', 'startup.frontend-module-load-failed')
}))

test('an uncaught error in React’s first asynchronous render has its own stage', () => withPage(async page => {
  await page.goto(origin + '/#fault-first-render')
  await assertReport(page, 'react-initial-render', 'startup.frontend-initial-render-failed')
}))

test('a fatal render after Home appeared is categorized as a runtime failure', () => withPage(async page => {
  await page.goto(origin + '/#fault-later-render')
  await page.getByRole('heading', {name: 'Start a project'}).waitFor()
  await page.getByRole('button', {name: 'Trigger fixture update'}).click()
  await assertReport(page, 'react-runtime-render', 'startup.frontend-runtime-render-failed')
}))
