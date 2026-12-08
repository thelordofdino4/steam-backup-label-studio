import assert from 'node:assert/strict'
import test from 'node:test'
import { loadFrontendApplication, startApplication } from './frontendStartupDiagnostics.ts'

function fixture(hasRoot: boolean) {
  class Node {
    id = ''
    className = ''
    textContent = ''
    tabIndex = 0
    type = ''
    focused = false
    children: Node[] = []
    attributes = new Map<string, string>()
    listener?: () => void
    constructor() {}
    append(...nodes: Node[]) { this.children.push(...nodes) }
    replaceChildren(...nodes: Node[]) { this.children = nodes }
    setAttribute(key: string, value: string) { this.attributes.set(key, value) }
    addEventListener(_event: string, listener: () => void) { this.listener = listener }
    focus() { this.focused = true }
  }
  const body = new Node()
  const root = hasRoot ? new Node() : null
  let reloads = 0
  const document = {
    body,
    getElementById: () => root,
    createElement: () => new Node(),
    defaultView: { location: { reload: () => { reloads++ } } },
  } as unknown as Document
  const read = () => {
    const [panel] = body.children
    const [heading, message, details, reload] = panel.children
    return { panel, heading, message, details, reload, report: JSON.parse(details.textContent) }
  }
  return { document, body, root, read, reloadCount: () => reloads }
}

test('a missing root blocks initialization and displays a local accessible report', () => {
  const f = fixture(false)
  const ticks = [100, 112.9]
  startApplication(f.document, () => assert.fail('runtime must not initialize'), () => ticks.shift()!)
  const { panel, heading, details, reload, report } = f.read()
  assert.equal(panel.attributes.get('aria-labelledby'), heading.id)
  assert.equal(heading.focused, true)
  assert.equal(details.tabIndex, 0)
  assert.deepEqual(report, {
    format: 'sbls-frontend-startup-diagnostics',
    version: 1,
    stage: 'mount-root',
    failureCode: 'startup.frontend-root-missing',
    elapsedMs: 12,
    elapsedCapped: false,
    userMessage: 'A required startup element is missing. Try reloading SBLS. If it keeps happening, reinstall it.',
  })
  assert.equal(f.reloadCount(), 0)
  reload.listener?.()
  assert.equal(f.reloadCount(), 1)
})

test('failed startup stages redact thrown details and bound elapsed time', () => {
  for (const [stage, code] of [
    ['lifecycle-initialization', 'startup.frontend-lifecycle-failed'],
    ['menu-initialization', 'startup.frontend-menu-failed'],
    ['react-mount', 'startup.frontend-mount-failed'],
  ] as const) {
    const f = fixture(true)
    let t = 0
    startApplication(f.document, (_r, setStage) => {
      if (stage !== 'lifecycle-initialization') setStage(stage)
      t = 90_000_000
      throw new Error('private path and raw startup cause')
    }, () => t)
    const { report, details } = f.read()
    assert.equal(report.stage, stage)
    assert.equal(report.failureCode, code)
    assert.equal(report.elapsedMs, 86_400_000)
    assert.equal(report.elapsedCapped, true)
    assert.doesNotMatch(details.textContent, /private path|raw startup cause/)
  }
})

test('healthy startup receives the real root and leaves the document untouched', () => {
  const f = fixture(true)
  let mounts = 0
  startApplication(f.document, root => {
    assert.equal(root, f.root)
    mounts++
  })
  assert.equal(mounts, 1)
  assert.deepEqual(f.body.children, [])
})

test('a rejected module load reports its own stage without forwarding the error', async () => {
  const f = fixture(true)
  const ticks = [100, 127.7]
  await loadFrontendApplication(f.document, async () => {
    throw new Error('secret session capture C:/private/fixture-project.sbls')
  }, () => ticks.shift()!)
  const { report, details } = f.read()
  assert.equal(report.stage, 'module-load')
  assert.equal(report.failureCode, 'startup.frontend-module-load-failed')
  assert.equal(report.elapsedMs, 27)
  assert.doesNotMatch(details.textContent, /secret|private|fixture-project/)
})

test('bootstrap time includes module loading and preserves subsequent mount failure provenance', async () => {
  const f = fixture(true)
  let ticks = 10
  await loadFrontendApplication(f.document, async () => {
    ticks = 100
    return {
      mountFrontendApplication(_root, setStage) {
        setStage('menu-initialization')
        ticks = 120
        throw new Error('private dependency failure')
      },
    }
  }, () => ticks)
  assert.equal(f.read().report.elapsedMs, 110)
  assert.equal(f.read().report.stage, 'menu-initialization')
})

test('async initial rendering failures are classified before a late readiness signal', () => {
  const f = fixture(true)
  let ticks = 0
  let finishFailure: (() => void) | undefined
  startApplication(f.document, (_root, setStage, observe) => {
    setStage('react-mount')
    finishFailure = observe.renderFailed()
    observe.rendered()
  }, () => ticks)
  assert.deepEqual(f.body.children, [])
  ticks = 17
  finishFailure?.()
  const firstPanel = f.read().panel
  assert.equal(f.read().report.stage, 'react-initial-render')
  assert.equal(f.read().report.failureCode, 'startup.frontend-initial-render-failed')
  ticks = 25
  finishFailure?.()
  assert.strictEqual(f.read().panel, firstPanel)
  assert.equal(f.read().report.elapsedMs, 17)
})

test('a fatal update after React has rendered is not misclassified as startup failure', () => {
  const f = fixture(true)
  startApplication(f.document, (_root, _stage, observe) => {
    observe.rendered()
    observe.renderFailed()()
  })
  assert.equal(f.read().report.stage, 'react-runtime-render')
  assert.equal(f.read().report.failureCode, 'startup.frontend-runtime-render-failed')
  assert.doesNotMatch(f.read().heading.textContent, /couldn’t start/)
})
