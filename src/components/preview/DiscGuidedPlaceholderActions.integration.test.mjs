import assert from 'node:assert/strict'
import test from 'node:test'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const HARNESS_PATH =
  '/src/components/preview/testing/disc-guided-navigation-integration.html'

const routes = [
  ['disc:guided:game-title:primary', 'Game Title', 'Image', 'game-title', 'disc:game-title:artwork-upload', 'integration-title-artwork-enable'],
  ['disc:guided:background-image:primary', 'Background Image', 'Set up Background Image', 'background-artwork', 'disc:background-image:enable', 'integration-background-enable'],
  ['disc:guided:rating-badge:primary', 'Rating Badge', 'Set up Rating Badge', 'game-info-logos', 'disc:rating:system', 'integration-rating-enable'],
  ['disc:guided:media-format-mark:primary', 'Media Format Mark', 'Set up Media Format Mark', 'game-info-logos', 'disc:media-format-mark:format', 'integration-media-enable'],
  ['disc:guided:operating-system-marks:group', 'Operating System Marks', 'Set up Operating System Marks', 'game-info-logos', 'disc:operating-system-marks:enable', 'integration-operating-system-enable'],
  ['disc:guided:developer-logo:primary', 'Developer Logo', 'Set up Developer Logo', 'company-logos', 'disc:company-logo:developer-upload', 'integration-developer-enable'],
  ['disc:guided:publisher-logo:primary', 'Publisher Logo', 'Set up Publisher Logo', 'company-logos', 'disc:company-logo:publisher-upload', 'integration-publisher-enable'],
  ['disc:guided:legal-text:copyright', 'Copyright / Legal Text', 'Set up Copyright / Legal Text', 'legal-info', 'disc:legal-text:copyright', 'integration-copyright-enable'],
].map(([slotId, label, setupLabel, roleId, destination, activeId]) => ({
  slotId, label, setupLabel, roleId, destination, activeId,
}))

function removeMenuItemName(route) {
  return `Remove ${route.label} from layout`
}

let browser
let page
let server
let harnessUrl

test.before(async () => {
  server = await createServer({
    logLevel: 'silent',
    server: { host: '127.0.0.1', port: 0 },
  })
  await server.listen()
  const address = server.httpServer?.address()
  if (!address || typeof address === 'string') {
    throw new Error('Vite did not expose the guided integration test port.')
  }
  harnessUrl = `http://127.0.0.1:${address.port}${HARNESS_PATH}`
  browser = await chromium.launch({ headless: true })
  page = await browser.newPage()
})
test.after(async () => {
  await page?.close()
  await browser?.close()
  await server?.close()
})
async function openHarness() {
  await page.goto(harnessUrl)
  await page.waitForFunction(() => Boolean(window.__discGuidedNavigationHarness))
}

function slotButton(slotId) {
  return page.locator(`[data-guided-slot-id="${slotId}"]`).last()
}

async function activateSlot(route, mode = 'click') {
  const button = slotButton(route.slotId)
  if (mode === 'click') await button.click()
  else {
    await button.focus()
    await button.press(mode)
  }
  return page.getByRole('menu', { name: `${route.label} setup menu` })
}

async function featureSnapshot() {
  return page.evaluate(() =>
    window.__discGuidedNavigationHarness.getFeatureSnapshot())
}

async function workflowSnapshot() {
  return page.evaluate(() =>
    window.__discGuidedNavigationHarness.getWorkflowSnapshot())
}

async function completeSlots(slotIds) {
  await page.evaluate((ids) =>
    window.__discGuidedNavigationHarness.completeSlots(ids), slotIds)
}

async function requestLog() {
  return page.evaluate(() => structuredClone(
    window.__discGuidedNavigationHarness.requestLog,
  ))
}

function layoutPresetPanel() {
  return page.locator('details').filter({
    has: page.locator('#disc-layout-preset'),
  })
}

async function openLayoutPresetPanel() {
  const panel = layoutPresetPanel()
  if (!await panel.evaluate((element) => element.open)) {
    await panel.locator(':scope > summary').click()
  }
  return panel
}

async function omitSlots(slotIds) {
  await page.evaluate((ids) =>
    window.__discGuidedNavigationHarness.omitSlots(ids), slotIds)
  await page.waitForFunction((ids) => ids.every((id) =>
    window.__discGuidedNavigationHarness
      .getWorkflowSnapshot().omittedSlotIds.includes(id)), slotIds)
}

async function savedEditor() {
  return page.evaluate(() => structuredClone(
    window.__discGuidedNavigationHarness.getSavedEditor(),
  ))
}

async function assertRequest(route) {
  await page.waitForFunction((activeId) =>
    document.activeElement?.id === activeId &&
      window.__discGuidedNavigationHarness.getPendingRequest() === null,
  route.activeId)
  assert.ok(await page.evaluate(() => document.getAnimations().some(animation =>
    animation.effect.getTiming().duration === 1800 && animation.effect.getTiming().iterations === 2)))
  const requests = await requestLog()
  assert.equal(requests.length, 1)
  delete requests[0].requestId
  const sectionAlignmentTarget = {
    'disc:media-format-mark:format': 'disc:media-format-mark:section',
    'disc:operating-system-marks:enable':
      'disc:operating-system-marks:section',
    'disc:company-logo:developer-upload':
      'disc:company-logo:developer-section',
    'disc:company-logo:publisher-upload':
      'disc:company-logo:publisher-section',
  }[route.destination] ?? null
  assert.deepEqual(requests[0], {
    surfaceId: 'disc-label',
    behavior: 'focus',
    scrollAlignment: sectionAlignmentTarget
      ? 'section-start'
      : 'role-start',
    destination: {
      roleId: route.roleId,
      focusTarget: route.destination,
      ...(sectionAlignmentTarget ? { sectionAlignmentTarget } : {}),
    },
  })
}

test('all eight placeholders open one exact menu by pointer, Enter, and Space without navigation', async () => {
  for (const route of routes) {
    for (const mode of ['click', 'Enter', 'Space']) {
      await openHarness()
      const before = await featureSnapshot()
      const menu = await activateSlot(route, mode)
      await menu.waitFor()
      assert.equal(await page.getByRole('menu').count(), 1)
      assert.equal(await menu.getByRole('menuitem', { name: route.setupLabel, exact: true }).count(), 1)
      assert.equal(await menu.getByText('Remove from layout', { exact: true }).count(), 1)
      assert.equal(await menu.getByRole('menuitem', {
        name: removeMenuItemName(route),
        exact: true,
      }).count(), 1)
      assert.equal((await requestLog()).length, 0)
      assert.deepEqual(await featureSnapshot(), before)
      assert.equal(await menu.getByRole('menuitem').first().evaluate((element) =>
        element === document.activeElement), true)
    }
  }
})

test('Game Title exposes Image and Text while every setup action dispatches its exact route', async () => {
  for (const route of routes) {
    await openHarness()
    const before = await featureSnapshot()
    const menu = await activateSlot(route)
    if (route.slotId.includes('game-title')) {
      assert.equal(await menu.getByRole('menuitem', { name: 'Text', exact: true }).count(), 1)
    }
    await menu.getByRole('menuitem', { name: route.setupLabel, exact: true }).click()
    await assertRequest(route)
    assert.equal(await page.getByRole('menu').count(), 0)
    assert.deepEqual(await featureSnapshot(), before)
  }

  await openHarness()
  const title = routes[0]
  const menu = await activateSlot(title, 'Enter')
  await menu.getByRole('menuitem', { name: 'Text', exact: true }).press('Space')
  await assertRequest({
    ...title,
    destination: 'disc:game-title:text-fallback',
    activeId: 'integration-title-text-enable',
  })
})

test('opening another placeholder replaces the menu and Escape returns focus to its origin', async () => {
  await openHarness()
  await activateSlot(routes[0])
  const secondMenu = await activateSlot(routes[1])
  assert.equal(await page.getByRole('menu').count(), 1)
  assert.equal(await secondMenu.count(), 1)
  await secondMenu.press('Escape')
  assert.equal(await page.getByRole('menu').count(), 0)
  assert.equal(await slotButton(routes[1].slotId).evaluate((element) =>
    element === document.activeElement), true)
})

test('Remove from layout omits only the exact slot, preserves owner state, and focuses next then previous', async () => {
  await openHarness()
  const before = await featureSnapshot()
  const rating = routes[2]
  const menu = await activateSlot(rating)
  await menu.getByRole('menuitem', { name: removeMenuItemName(rating) }).click()
  await slotButton(routes[3].slotId).waitFor()
  assert.equal(await slotButton(rating.slotId).count(), 0)
  assert.equal(await slotButton(routes[3].slotId).evaluate((element) =>
    element === document.activeElement), true)
  assert.deepEqual((await workflowSnapshot()).omittedSlotIds, [rating.slotId])
  assert.deepEqual(await featureSnapshot(), before)
  assert.equal((await requestLog()).length, 0)

  await openHarness()
  const legal = routes.at(-1)
  const legalMenu = await activateSlot(legal)
  await legalMenu.getByRole('menuitem', { name: removeMenuItemName(legal) }).click()
  assert.equal(await slotButton(routes.at(-2).slotId).evaluate((element) =>
    element === document.activeElement), true)
})

test('Title, Rating, OS, and Publisher omissions each preserve owner state independently', async () => {
  for (const route of [routes[0], routes[2], routes[4], routes[6]]) {
    await openHarness()
    const before = await featureSnapshot()
    const menu = await activateSlot(route)
    await menu.getByRole('menuitem', { name: removeMenuItemName(route) }).click()
    assert.equal(await slotButton(route.slotId).count(), 0)
    assert.deepEqual((await workflowSnapshot()).omittedSlotIds, [route.slotId])
    assert.deepEqual(await featureSnapshot(), before)
    assert.equal((await requestLog()).length, 0)
  }
})

test('removing every slot uses canonical order and ends on the stable preview fallback', async () => {
  await openHarness()
  for (const route of routes) {
    const menu = await activateSlot(route)
    await menu.getByRole('menuitem', { name: removeMenuItemName(route) }).click()
  }
  assert.equal(await page.locator('[data-guided-slot-id]').count(), 0)
  assert.deepEqual((await workflowSnapshot()).omittedSlotIds, routes.map(({ slotId }) => slotId))
  assert.equal(await page.locator('[data-guided-preview-fallback]').evaluate((element) =>
    element === document.activeElement), true)
})

test('suggested guidance keeps the same menu and can be omitted without accepting content', async () => {
  await openHarness()
  const publisher = routes[6]
  const before = await featureSnapshot()
  await page.evaluate((slotId) =>
    window.__discGuidedNavigationHarness.setSuggestedSlotId(slotId),
  publisher.slotId)
  await page.waitForFunction((slotId) =>
    document.querySelector(`[data-guided-slot-id="${slotId}"]`)
      ?.getAttribute('data-guided-lifecycle') === 'suggested',
  publisher.slotId)
  assert.equal(await slotButton(publisher.slotId).getAttribute('data-guided-lifecycle'), 'suggested')
  assert.match(await slotButton(publisher.slotId).getAttribute('aria-describedby'), /suggested/)
  const menu = await activateSlot(publisher)
  await menu.getByRole('menuitem', { name: removeMenuItemName(publisher) }).click()
  assert.equal(await slotButton(publisher.slotId).count(), 0)
  assert.deepEqual(await featureSnapshot(), before)
  assert.equal((await requestLog()).length, 0)
})

test('saved omissions and completions survive without a duplicate progress panel', async () => {
  await openHarness()
  await omitSlots([routes[2].slotId])
  await completeSlots([routes[6].slotId])
  const saved = await savedEditor()
  await page.evaluate(() => window.__discGuidedNavigationHarness.resetGuidedWorkflow())
  await page.evaluate(editor => window.__discGuidedNavigationHarness.loadSavedEditor(editor), saved)
  const panel = await openLayoutPresetPanel()
  assert.doesNotMatch(await panel.innerText(), /Guided progress|Include again|Show guide again/i)
  assert.deepEqual((await workflowSnapshot()).omittedSlotIds, [routes[2].slotId])
  assert.deepEqual((await workflowSnapshot()).completedSlotIds, [routes[6].slotId])
  assert.deepEqual(await savedEditor(), saved)
})

test('setup uses a steady highlight with reduced motion', async () => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  try {
    await openHarness()
    const menu = await activateSlot(routes[2])
    await menu.getByRole('menuitem', { name: routes[2].setupLabel }).click()
    await assertRequest(routes[2])
    const frames = await page.evaluate(() => document.getAnimations().find(animation =>
      animation.effect.getTiming().duration === 1800).effect.getKeyframes().map(frame => frame.boxShadow))
    assert.equal(new Set(frames).size, 1)
  } finally { await page.emulateMedia({ reducedMotion: 'no-preference' }) }
})

test('preset naming accepts a nonblank name and keeps an error open until dismissed', async () => {
  await openHarness()
  await openLayoutPresetPanel()
  const trigger = page.getByRole('button', { name: 'Save current layout as preset' })
  const name = page.getByLabel('Preset name')
  assert.equal(await name.count(), 0)
  await trigger.click()
  assert.equal(await name.inputValue(), 'Untitled preset 1')
  await name.fill('   ')
  const save = page.getByRole('button', { name: 'Save', exact: true })
  assert.equal(await save.isDisabled(), true)
  await name.fill('My layout')
  await save.click()
  assert.match(await page.getByRole('dialog').getByRole('alert').innerText(), /guided navigation only/)
  await name.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  assert.ok(await trigger.evaluate(node => node === document.activeElement))
  await trigger.click()
  await page.getByRole('button', { name: 'Cancel' }).click()
  assert.equal(await name.count(), 0)
})

test('same preset reapplication preserves omissions while another preset clears them', async () => {
  await openHarness()
  await omitSlots([routes[6].slotId])
  await openLayoutPresetPanel()
  const select = page.locator('#disc-layout-preset')

  await select.selectOption('classic-top-title')
  await page.getByRole('button', { name: 'Apply preset' }).click()
  assert.deepEqual((await workflowSnapshot()).omittedSlotIds, [routes[6].slotId])
  assert.equal(await slotButton(routes[6].slotId).count(), 0)

  await select.selectOption('centered-logo-archive')
  await page.getByRole('button', { name: 'Apply preset' }).click()
  assert.deepEqual(await workflowSnapshot(), {
    activeLayout: null,
    omittedSlotIds: [],
    completedSlotIds: [],
  })
  assert.equal(await page.getByRole('region', { name: 'Removed layout items' }).count(), 0)
})


const registeredSemanticTargets = [
  {
    feature: 'rating',
    activeId: 'integration-rating-system',
    roleId: 'game-info-logos',
    destination: 'disc:rating:system',
  },
  {
    feature: 'media',
    activeId: 'integration-media-format',
    roleId: 'game-info-logos',
    destination: 'disc:media-format-mark:format',
    sectionAlignmentTarget: 'disc:media-format-mark:section',
  },
  {
    feature: 'developer',
    activeId: 'integration-developer-upload',
    roleId: 'company-logos',
    destination: 'disc:company-logo:developer-upload',
    sectionAlignmentTarget: 'disc:company-logo:developer-section',
  },
  {
    feature: 'publisher',
    activeId: 'integration-publisher-upload',
    roleId: 'company-logos',
    destination: 'disc:company-logo:publisher-upload',
    sectionAlignmentTarget: 'disc:company-logo:publisher-section',
  },
]

test('enabled semantic targets stay registered and focus without guide dispatch or owner mutation', async () => {
  for (const route of registeredSemanticTargets) {
    await openHarness()
    await page.evaluate(({ feature }) =>
      window.__discGuidedNavigationHarness.setFeatureEnabled(feature, true),
    route)
    await page.locator(`#${route.activeId}`).waitFor({ state: 'attached' })
    const before = await featureSnapshot()

    await page.evaluate((target) => {
      window.__discGuidedNavigationHarness.requestRoleFocus({
        surfaceId: 'disc-label',
        behavior: 'focus',
        scrollAlignment: target.sectionAlignmentTarget
          ? 'section-start'
          : 'role-start',
        destination: {
          roleId: target.roleId,
          focusTarget: target.destination,
          ...(target.sectionAlignmentTarget
            ? { sectionAlignmentTarget: target.sectionAlignmentTarget }
            : {}),
        },
      })
    }, route)

    await page.waitForFunction((activeId) =>
      document.activeElement?.id === activeId &&
        window.__discGuidedNavigationHarness.getPendingRequest() === null,
    route.activeId)

    const requests = await requestLog()
    assert.equal(requests.length, 1)
    delete requests[0].requestId
    assert.deepEqual(requests[0], {
      surfaceId: 'disc-label',
      behavior: 'focus',
      scrollAlignment: route.sectionAlignmentTarget
        ? 'section-start'
        : 'role-start',
      destination: {
        roleId: route.roleId,
        focusTarget: route.destination,
        ...(route.sectionAlignmentTarget
          ? { sectionAlignmentTarget: route.sectionAlignmentTarget }
          : {}),
      },
    })
    assert.deepEqual(await featureSnapshot(), before)
  }
})

test('Explicit local upload navigation reveals the pulsing file label in a tall role without opening a picker', async () => {
  await openHarness()
  await page.addStyleTag({ content: [
    'aside { height: 300px; overflow: auto; }',
    '[data-nested-panel="background-local-file"] { margin-top: 1200px; }',
  ].join(' ') })
  const route = { ...routes[1], destination: 'disc:background-image:local-upload', activeId: 'integration-background-upload' }
  await page.evaluate(({ roleId, destination }) =>
    window.__discGuidedNavigationHarness.requestRoleFocus({
      surfaceId: 'disc-label',
      behavior: 'focus',
      scrollAlignment: 'role-start',
      destination: { roleId, focusTarget: destination },
    }), route)
  await assertRequest(route)
  const visible = await page.evaluate(() => {
    const input = document.activeElement
    const label = input.labels[0]
    const box = label.getBoundingClientRect()
    const viewport = label.closest('aside').getBoundingClientRect()
    return label.getAnimations().length > 0 && box.top >= viewport.top && box.bottom <= viewport.bottom &&
      label.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2))
  })
  assert.ok(visible, 'the actual pulsing label must be visible and clickable')
})
