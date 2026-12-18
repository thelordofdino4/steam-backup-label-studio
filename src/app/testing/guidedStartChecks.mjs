import assert from 'node:assert/strict'

const button = (page, name) => page.getByRole('button', { name, exact: true })
const file = image => ({ name: 'background.png', mimeType: 'image/png', buffer: Buffer.from(image.bytes) })

async function requireFocus(page, id) {
  await page.waitForFunction(id => document.activeElement?.id === id, id, { timeout: 3000 }).catch(async () => {
    assert.fail(JSON.stringify(await page.evaluate(id => ({
      expected: id, focused: document.activeElement?.tagName, field: document.getElementById(id)?.outerHTML.slice(0, 220),
      status: document.querySelector('[role=status]')?.textContent, text: document.body.innerText.slice(-300),
    }), id)))
  })
  assert.ok(await page.evaluate(id => document.activeElement?.id === id, id))
}

async function guide(page, disc) {
  await page.locator('#home-guided-start').press('Enter')
  await requireFocus(page, 'home-title')
  await page.keyboard.press('Tab')
  if (!disc) await page.keyboard.press('Tab')
  await page.keyboard.press('Space')
  await requireFocus(page, 'home-title')
  await page.getByRole('heading', { name: disc ? 'Start a disc label' : 'Start a jewel case insert' }).waitFor()
  await page.keyboard.press('Tab')
  assert.ok(await page.getByRole('radio', { name: /Find a Steam game/ }).isChecked())
}

export async function exerciseGuidedStart({ browser, url, kind, image, reveal, captureProjectAndPng, drain }) {
  const disc = kind === 'disc'
  const upload = disc ? 'background-upload' : 'cover-background-upload'
  const page = await browser.newPage({ viewport: { width: 900, height: 650 } })
  page.setDefaultTimeout(8000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  let direct
  try {
    for (const source of ['direct', 'steam', 'preset', 'local']) {
      await page.goto(url)
      if (source === 'direct') {
        await page.locator(disc ? '[data-smoke-id=home-new-disc]' : '[data-smoke-id=home-new-case-insert]').click()
      } else {
        await guide(page, disc)
        if (source === 'steam') {
          await page.keyboard.press('Tab')
          await page.keyboard.type('  ' + image.id + '  ')
        } else {
          await page.keyboard.press('ArrowDown')
          if (source === 'preset') await page.keyboard.press('ArrowDown')
        }
        await button(page, 'Open editor').press('Enter')
      }
      await page.locator('aside.sidebar').waitFor()
      await drain(page)
      const state = await page.evaluate(disc => disc ? window.readDiscHistoryDiagnostic() : window.readCaseSteamDiagnostic(), disc)
      assert.equal(state.revision, 0, source)
      assert.equal(state.past, 0, source)
      assert.equal(await page.evaluate(() => window.discSteamTransportFixture.searches()), 0)
      if (source === 'steam') {
        await requireFocus(page, 'game-search')
        assert.equal(await page.locator('#game-search').inputValue(), String(image.id))
        await page.keyboard.press('Enter')
        await page.getByRole('button', { name: new RegExp('App ID ' + image.id) }).waitFor()
        assert.equal(await page.evaluate(() => window.discSteamTransportFixture.requested()), 0)
      } else if (source === 'preset') {
        await requireFocus(page, disc ? 'disc-layout-preset' : 'case-layout-preset-selector')
      } else {
        if (source === 'local') {
          await requireFocus(page, upload)
          const label = page.locator('label[for="' + upload + '"]')
          assert.ok(await label.isVisible())
          assert.ok(await label.evaluate(node => {
            const rect = node.getBoundingClientRect()
            return rect.top >= 0 && rect.bottom <= innerHeight && node.matches(':has(+ input:focus-visible)')
          }), 'the keyboard user can see the focused upload label')
        }
        await page.locator('#' + upload).setInputFiles(file(image))
        await page.waitForFunction(disc => (disc ? window.readDiscHistoryDiagnostic() : window.readCaseSteamDiagnostic()).revision === 1, disc)
        await reveal(page, 'Project File')
        const output = await captureProjectAndPng(page, 'before')
        assert.ok(output.project.assetUrls.length > 0)
        if (direct) {
          assert.deepEqual(output.project.project, direct.project.project)
          assert.deepEqual(output.project.assetUrls, direct.project.assetUrls)
          assert.equal(output.png.pixels, direct.png.pixels)
        } else direct = output
      }
    }
    assert.deepEqual(errors, [])
  } finally { await page.close() }
}

export async function exerciseGuidedCancellation({ browser, url, image, reveal, drain }) {
  const page = await browser.newPage({ viewport: { width: 900, height: 650 } })
  page.setDefaultTimeout(8000)
  try {
    await page.goto(url)
    const entry = page.locator('#home-guided-start')
    for (const [width, height] of [[1000, 720], [800, 540], [900, 650]]) {
      await page.setViewportSize({ width, height })
      await guide(page, true)
      for (const name of ['Back', 'Cancel', 'Open editor']) {
        await page.keyboard.press('Tab')
        if (name === 'Back') await page.keyboard.press('Tab')
        assert.ok(await button(page, name).evaluate(node => {
          const rect = node.getBoundingClientRect()
          const shell = node.closest('.home-shell')
          return node.matches(':focus-visible') && rect.top >= 0 && rect.bottom <= innerHeight &&
            shell.scrollWidth <= shell.clientWidth
        }), 'visible ' + name + ' at ' + width)
      }
      await page.keyboard.press('Escape')
      await requireFocus(page, 'home-guided-start')
    }
    await entry.press('Enter')
    await page.keyboard.press('Escape')
    await requireFocus(page, 'home-guided-start')
    await page.locator('[data-smoke-id=home-new-disc]').click()
    await page.locator('#background-upload').setInputFiles(file(image))
    await page.waitForFunction(() => window.readDiscHistoryDiagnostic().past === 1)
    const read = () => page.evaluate(() => [window.readDiscHistoryDiagnostic(), window.readDiscHistoryProject()])
    const retained = await read()
    await reveal(page, 'Game')
    await page.locator('#game-search').fill(String(image.id))
    await button(page, 'Search Steam').click()
    const result = page.getByRole('button', { name: new RegExp('App ID ' + image.id) })
    await result.waitFor()
    await reveal(page, 'Project File')
    await button(page, 'Main Menu').click()
    await guide(page, false)
    await page.getByRole('textbox').fill('Discarded draft')
    await button(page, 'Back').click()
    await button(page, 'Cancel').click()
    await requireFocus(page, 'home-guided-start')
    await guide(page, false)
    assert.equal(await page.getByRole('textbox').inputValue(), '')
    await page.getByRole('textbox').fill('Test query')
    await button(page, 'Open editor').click()
    await page.getByRole('dialog').waitFor()
    await page.keyboard.press('Escape')
    await drain(page)
    assert.ok(await button(page, 'Open editor').evaluate(node => node === document.activeElement))
    assert.deepEqual(await read(), retained)
    await page.keyboard.press('Escape')
    await requireFocus(page, 'home-guided-start')
    await page.locator('#home-resume-project').press('Enter')
    await page.locator('#disc-editor-heading').waitFor()
    await drain(page)
    assert.deepEqual(await read(), retained)
    assert.equal(await page.locator('#game-search').inputValue(), String(image.id))
    await reveal(page, 'Game')
    assert.ok(await result.isVisible())
    await reveal(page, 'Project File')
    await button(page, 'Main Menu').click()
    await guide(page, false)
    await button(page, 'Open editor').click()
    await button(page, 'Discard Changes').click()
    await page.locator('aside.sidebar').waitFor()
    await drain(page)
    await requireFocus(page, 'game-search')
    assert.equal(await page.locator('#game-search').inputValue(), '')
    assert.equal(await result.count(), 0)
    assert.equal(await page.evaluate(() => window.discSteamTransportFixture.searches()), 1)
  } finally { await page.close() }
}
