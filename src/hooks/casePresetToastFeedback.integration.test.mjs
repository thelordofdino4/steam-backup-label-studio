import assert from 'node:assert/strict'
import test from 'node:test'
import { chromium } from 'playwright'
import { createServer } from 'vite'

// Fresh headless fixture with the real Apply adapter, panel, shared
// feedback adapter, toast hook, and live-region renderer. Not native acceptance.
const route = '/__case-preset-toast-feedback'
const html = `<!doctype html><div id="root"></div><script type="module">
import { act, createElement, StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { useStatusToasts } from '/src/hooks/useStatusToasts.ts'
import { usePresetHistory } from '/src/hooks/usePresetHistory.ts'
import { publishApplicationCommandFeedback } from '/src/app/appApplicationCommandFeedback.ts'
import { casePresetControls } from '/src/app/appCaseInsertPresetWorkflow.ts'
import { CaseInsertLayoutPresetsPanel } from '/src/components/caseInsert/CaseInsertLayoutPresetsPanel.tsx'
import { PreviewToastStack } from '/src/components/preview/PreviewToastStack.tsx'
globalThis.IS_REACT_ACT_ENVIRONMENT = true
const timers = [], originalSetTimeout = window.setTimeout.bind(window)
window.setTimeout = (callback, delay, ...args) => delay === 3600
  ? timers.push(() => callback(...args))
  : originalSetTimeout(callback, delay, ...args)
let api, outcome = 'success', revision = 0, lastDispatch
const session = {id:'case-one', kind:'caseInsert', revision:0,
  caseInsertPresetApplication:{attachment:{status:'unattached'}, recoveryStatus:{status:'not-applicable'}}}
const root = {
  getSnapshot:()=>({lifecycle:{activeSession:session},capabilities:{'case.layoutPreset.apply':{canExecute:true}}}),
  getLifecycleState:()=>({activeSession:session}),
  async dispatch(commandId) {
    const result = outcome==='failure'
      ? {status:'failure',error:{code:'case.layoutPreset.apply.failed',userMessage:'Preset failed.',recoverable:true}}
      : outcome==='no-op' ? {status:'success',value:'no-op'}
      : {status:'success',value:'applied',feedback:{kind:'success',message:'Case layout preset applied.',deduplicationKey:'apply:'+ ++revision}}
    lastDispatch = {commandId,disposition:'executed',result}
    return lastDispatch
  },
}
function Owner() {
  const status=useStatusToasts()
  const [home,setHomeStatusMessage]=useState('')
  const controller=casePresetControls(root,result=>publishApplicationCommandFeedback(result,{announceStatus:status.announceStatus,setHomeStatusMessage}))
  const history=usePresetHistory(controller.head)
  api={status,home,setHomeStatusMessage}
  return createElement('div',null,
    createElement(CaseInsertLayoutPresetsPanel,{controller,history}),
    createElement('p',{id:'persistent-project'},status.projectStatus),
    createElement('p',{id:'persistent-home'},home),
    createElement(PreviewToastStack,{statusToasts:status.statusToasts}))
}
await act(async()=>createRoot(document.getElementById('root')).render(createElement(StrictMode,null,createElement(Owner))))
document.querySelector('details').open = true
window.toastHarness = {
  async apply(nextOutcome='success') {
    outcome=nextOutcome
    const selector=document.querySelector('select')
    if (!selector.value) await act(async()=>{selector.selectedIndex=1;selector.dispatchEvent(new Event('change',{bubbles:true}))})
    await act(async()=>document.querySelector('details button').click())
  },
  async duplicate() { await act(async()=>publishApplicationCommandFeedback(lastDispatch,{announceStatus:api.status.announceStatus,setHomeStatusMessage:api.setHomeStatusMessage})) },
  async expire() { await act(async()=>{for(const callback of timers.splice(0))callback()}) },
  snapshot() {return {project:api.status.projectStatus,home:api.home,toasts:api.status.statusToasts,notice:document.querySelector('.case-layout-preset-error')?{kind:'error'}:null,selected:document.querySelector('select').value,focus:document.activeElement.id,focusRole:document.activeElement.getAttribute('role')}},
}
</script>`
let server, browser, page, url
const pageErrors = []

test.before(async () => {
  server = await createServer({
    cacheDir: 'node_modules/.vite-case-preset-toast-main-feedback',
    logLevel: 'silent',
    server: { host: '127.0.0.1', port: 0 },
    plugins: [{
      name: 'case-preset-toast-feedback-fixture',
      configureServer(vite) {
        vite.middlewares.use(async (req, res, next) => {
          if (req.url !== route) return next()
          try {
            res.setHeader('Content-Type', 'text/html')
            res.end(await vite.transformIndexHtml(route, html))
          } catch (error) { next(error) }
        })
      },
    }],
  })
  await server.listen()
  url = 'http://127.0.0.1:' + server.httpServer.address().port + route
  browser = await chromium.launch({ headless: true })
})

test.beforeEach(async () => {
  pageErrors.length = 0
  page = await browser.newPage()
  page.on('pageerror', error => pageErrors.push(error.message))
  await page.goto(url)
  await page.waitForFunction(() => Boolean(window.toastHarness), null, { timeout: 10000 })
})
test.afterEach(async () => {
  await page?.close()
  assert.deepEqual(pageErrors, [])
})
test.after(async () => { await browser?.close(); await server?.close() })
const call = (method, ...args) => page.evaluate(
  ([method, args]) => window.toastHarness[method](...args), [method, args],
)

test('Apply success is one accessible expiring toast with no persistent success text', async () => {
  await call('apply')
  const state = await call('snapshot')
  assert.equal(state.toasts.length, 1)
  assert.equal(state.toasts[0].message, 'Case layout preset applied.')
  assert.equal(state.project, '')
  assert.equal(state.home, '')
  assert.equal(state.notice, null)
  assert.ok(state.selected.includes('jewel-case-essentials'))
  assert.equal(state.focus, 'case-layout-preset-selector')
  assert.equal(await page.locator('.preview-toast-stack').getAttribute('aria-live'), 'polite')
  assert.equal(await page.locator('.case-layout-preset-result').count(), 0)
  await call('duplicate')
  assert.equal((await call('snapshot')).toasts.length, 1)
  await call('expire')
  assert.equal((await call('snapshot')).toasts.length, 0)
  assert.equal(await page.locator('body').innerText().then(text => text.includes('preset applied.')), false)
})

test('failed Apply stays actionable and successful retry clears superseded failure text', async () => {
  await call('apply', 'failure')
  const failed = await call('snapshot')
  assert.equal(failed.project, 'Preset failed.')
  assert.equal(failed.home, 'Preset failed.')
  assert.equal(failed.notice.kind, 'error')
  assert.equal(failed.focusRole, 'alert')
  assert.equal(await page.locator('.case-layout-preset-error[role="alert"]').count(), 1)
  await call('expire')
  assert.equal((await call('snapshot')).project, 'Preset failed.')
  await call('apply')
  const succeeded = await call('snapshot')
  assert.equal(succeeded.project, '')
  assert.equal(succeeded.home, '')
  assert.equal(succeeded.notice, null)
  assert.equal(succeeded.toasts.length, 1)
  assert.equal(succeeded.focus, 'case-layout-preset-selector')
  await call('expire')
  assert.equal((await call('snapshot')).toasts.length, 0)
  await call('apply')
  assert.equal((await call('snapshot')).toasts.length, 1)
})

test('an unchanged repeat has inline status and no success toast', async () => {
  await call('apply','no-op')
  assert.equal((await call('snapshot')).toasts.length,0)
  assert.equal(await page.locator('.case-layout-preset-result').innerText(), 'The layout already matches this preset.')
})
