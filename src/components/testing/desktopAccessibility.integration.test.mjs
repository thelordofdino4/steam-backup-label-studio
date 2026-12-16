// Keyboard and computed-style regression checks against the real mounted editor.
// This cannot verify Windows dialogs, desktop text scaling, or speech output.
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { chromium } from 'playwright'
import { createServer } from 'vite'

let server, browser
before(async () => {
  server = await createServer({
    configFile: false, logLevel: 'error', esbuild: { jsx: 'automatic' },
    server: { port: 0, host: '127.0.0.1', hmr: false },
  })
  await server.listen()
  browser = await chromium.launch({ chromiumSandbox: true })
})
after(async () => {
  await browser?.close()
  await server?.close()
})

async function home(t, width = 900, height = 650, colorScheme = 'light') {
  const page = await browser.newPage({ viewport: { width, height }, colorScheme, reducedMotion: 'reduce' })
  t.after(() => page.close())
  await page.goto(server.resolvedUrls.local[0])
  await page.locator('#home-title').waitFor()
  return page
}

async function reach(page, selector, maximum = 48) {
  for (let count = 0; count < maximum; count++) {
    if (await page.locator(selector + ':focus').count()) {
      await page.waitForFunction(() => {
        const e = document.activeElement, r = e.getBoundingClientRect()
        return e.matches(':focus-visible') && r.top >= -1 && r.bottom <= innerHeight + 1 &&
          r.left >= -1 && r.right <= innerWidth + 1 &&
          e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
      }, undefined, { timeout: 2000 })
      return
    }
    await page.keyboard.press('Tab')
  }
  assert.fail('Keyboard could not reach ' + selector)
}

async function contrast(locator, background) {
  const colors = await locator.evaluate((e, bg) => {
    const s = getComputedStyle(e)
    return [s.color, bg ? getComputedStyle(e.closest(bg)).backgroundColor : s.backgroundColor]
  }, background)
  const luminance = rgb => {
    assert.match(rgb, /^rgb\(/)
    const [r, g, b] = rgb.match(/\d+/g).map(n => n / 255)
      .map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
    return .2126 * r + .7152 * g + .0722 * b
  }
  const [light, dark] = colors.map(luminance).sort((a, b) => b - a)
  assert.ok((light + .05) / (dark + .05) >= 4.5, colors.join(' over '))
}

const smoke = id => '[data-smoke-id="' + id + '"]'
const title = name => 'summary:has(.panel-summary-title:has-text("' + name + '"))'
const keyboard = page => key => page.keyboard.press(key)
async function start(page, editor) {
  await reach(page, smoke('home-new-' + editor))
  await page.keyboard.press('Enter')
  await page.locator('aside.sidebar').waitFor()
}

for (const kind of ['disc', 'case-insert']) {
  test(kind + ' keyboard menu, inline editing, formatting and Done retain focus', async t => {
    const page = await home(t)
    const key = keyboard(page)
    await start(page, kind)
    await contrast(page.locator('aside.sidebar h1'), 'aside.sidebar')
    const preview = kind === 'disc' ? '.disc-preview' : '.case-insert-preview'
    await reach(page, preview)
    assert.equal(await page.locator(preview).getAttribute('role'), 'group')
    await key('Shift+F10')
    await reach(page, '[role=menuitem]', 2)
    await key('End')
    await key('Escape')
    await reach(page, preview, 1)
    await key('Shift+F10')
    await page.locator('[role=menuitem]:focus').waitFor()
    assert.equal(await page.locator('[role=menuitem]:focus').innerText(), 'Add text')
    await key('Enter')
    const input = page.locator(smoke('inline-text-input'))
    await input.waitFor({ state: 'attached' })
    await page.waitForFunction(() => document.activeElement.dataset.smokeId === 'inline-text-input')
    await key('Control+a')
    await page.keyboard.type('Access')
    await key('Control+a')
    await key('Tab')
    await reach(page, smoke('inline-text-tab-presets'), 1)
    await key('Shift+Tab')
    assert.deepEqual(await input.evaluate(e => [document.activeElement === e, e.selectionStart, e.selectionEnd]), [true, 0, 6])
    await key('Tab')
    await key('Tab')
    await key('Tab')
    await key('Space')
    const active = page.locator('.contextual-text-ribbon-tab[aria-pressed=true]')
    assert.equal(await active.count(), 1)
    assert.equal(await active.innerText(), 'Artistic')
    await contrast(active)
    assert.equal(await active.evaluate(e => getComputedStyle(e).textDecorationLine), 'underline')
    await reach(page, smoke('inline-text-done'), 72)
    await key('Enter')
    await input.waitFor({ state: 'detached' })
    await reach(page, preview, 1)
  })
}

test('small Case surface navigation, sticky keyboard targets and long UI copy', async t => {
  const page = await home(t, 787, 437, 'dark')
  const key = keyboard(page)
  // Presentation-only localization and filename stress, no editor state mutation.
  await page.locator('.home-menu-card-description').first().evaluate(e => {
    e.textContent = 'Projektsicherungsdateiname'.repeat(7) + '.sbls'
  })
  assert(await page.locator('.home-shell').evaluate(e => e.scrollWidth <= e.clientWidth))
  await start(page, 'case-insert')
  await contrast(page.locator('aside.sidebar h1'), 'aside.sidebar')
  await reach(page, '[role=tab]')
  for (const label of ['Front', 'Back', 'Spine']) {
    if (label !== 'Front') await key('ArrowRight')
    const active = page.locator('[role=tab][aria-selected=true]')
    assert.equal(await active.innerText(), label)
    assert(await active.evaluate(e => e.matches(':focus-visible')))
    await contrast(active, '.case-insert-surface-tabs-shell')
  }
  const mirror = page.locator(smoke('case-spine-mirror-toggle'))
  await key('Tab')
  await reach(page, smoke('case-spine-mirror-toggle'), 1)
  const pressed = await mirror.getAttribute('aria-pressed')
  await key('Space')
  assert.equal(await mirror.getAttribute('aria-pressed'), String(pressed === 'false'))
  await key('Shift+Tab')
  await key('Home')
  await reach(page, title('Company Logos'))
  await key('Space')
  await reach(page, '#cover-developer-logo-upload-enabled')
  const bounds = await page.locator('#cover-developer-logo-upload-enabled').boundingBox()
  assert(bounds.width >= 24 && bounds.height >= 24)
})

test('dirty replacement and naming dialogs keep visible keyboard focus and readable actions', async t => {
  const page = await home(t, 900, 430)
  const key = keyboard(page)
  await start(page, 'disc')
  await reach(page, title('Layout Presets'))
  await key('Enter')
  const save = 'button[aria-haspopup=dialog]:has-text("Save current layout as preset")'
  await reach(page, save)
  await key('Space')
  await reach(page, '#disc-preset-name', 1)
  await contrast(page.locator('#disc-preset-name-heading'), 'dialog')
  await key('Escape')
  await reach(page, save, 1)
  await reach(page, 'input[type=checkbox]:not([disabled])')
  await key('Space')
  await reach(page, title('Project File'))
  await key('Space')
  await reach(page, 'button:text-is("New Case Insert")')
  await key('Enter')
  await page.locator('#project-replacement-title').waitFor({timeout:2500})
  await contrast(page.locator('#project-replacement-title'), '[role=dialog]')
  await contrast(page.locator('.project-replacement-discard'))
  await reach(page, '[role=dialog] button:text-is("Save")', 1)
  await key('Shift+Tab')
  await reach(page, '[role=dialog] button:text-is("Cancel")', 1)
  await key('Tab')
  await reach(page, '[role=dialog] button:text-is("Save")', 1)
  await key('Escape')
  await reach(page, 'button:text-is("New Case Insert")', 1)
  assert.equal(await page.locator('.panel-summary').first().evaluate(e => getComputedStyle(e,'::after').transitionDuration), '0s')
})
