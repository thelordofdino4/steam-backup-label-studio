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
  await requireFocus(page, 'guided-heading')
  await page.locator('.guided-fields #game-search').waitFor()
  assert.equal(await page.locator('aside.sidebar, [role=dialog]').count(), 0)
}

async function jump(page, index) {
  await page.getByLabel('Jump to step').selectOption(String(index))
  await requireFocus(page, 'guided-heading')
}

async function tabToLocalFile(page, upload) {
  for (let count = 0; count < 12; count++) {
    await page.keyboard.press('Tab')
    if (await page.evaluate(id => document.activeElement?.id === id, upload)) break
  }
  await requireFocus(page, upload)
  const bounds = await page.evaluate(id => {
    const label = document.getElementById(id).labels[0]
    const rect = label.getBoundingClientRect()
    const column = label.closest('.guided-fields').getBoundingClientRect()
    return { scrollY, top: rect.top, bottom: rect.bottom, start: column.top, end: column.bottom }
  }, upload)
  assert.ok(bounds.scrollY === 0 && bounds.top >= bounds.start && bounds.bottom <= bounds.end,
    'visible focused upload label in its column ' + JSON.stringify(bounds))
}

async function review(page) {
  await button(page, 'Review').press('Enter')
  await page.locator('.guided-fields .preview-design-check-status').waitFor()
  await requireFocus(page, 'guided-heading')
}

async function pickGame(page, image) {
  const search = page.locator('.guided-fields #game-search')
  await search.fill(String(image.id))
  await search.press('Enter')
  const result = page.getByRole('button', { name: new RegExp('App ID ' + image.id) })
  await result.waitFor()
  assert.equal(await page.evaluate(() => window.discSteamTransportFixture.requested()), 0)
  await result.press('Enter')
  await page.waitForFunction(id => window.discSteamTransportFixture.pending(id), image.id)
  assert.ok(await button(page, 'Next').isDisabled())
  await page.evaluate(id => window.discSteamTransportFixture.resolveLogo(id), image.id)
  await page.locator('.guided-fields .selected-game-card').waitFor()
  assert.equal(await page.locator('aside.sidebar, [role=dialog]').count(), 0)
}

async function report(page, error, errors = []) {
  const context = await page.evaluate(() => ({
    text: document.body.innerText.slice(0, 450),
    remaining: document.body.innerText.slice(-200),
    focus: document.activeElement?.id,
  }))
  throw new Error(JSON.stringify({ context, errors }), { cause: error })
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
    for (const source of ['direct', 'local', 'steam']) {
      await page.goto(url)
      if (source === 'direct') {
        await page.locator(disc ? '[data-smoke-id=home-new-disc]' : '[data-smoke-id=home-new-case-insert]').click()
      } else {
        await guide(page, disc)
        if (source === 'steam') {
          await pickGame(page, image)
          await button(page, 'Next').click()
          const selector = page.locator(disc ? '#disc-layout-preset' : '#case-layout-preset-selector')
          if (disc) await selector.selectOption('classic-top-title')
          else await selector.selectOption({ label: 'Jewel Case Essentials (revision 2)' })
          await button(page, disc ? 'Apply preset' : 'Apply').click()
          await drain(page)
          await button(page, 'Back').click()
          await page.locator('.guided-fields .selected-game-card').waitFor()
          for (let index = 2; index < (disc ? 8 : 11); index++) {
            await jump(page, index)
            await page.locator('.guided-controls :is(button, input, summary, select)').first().waitFor({ state: 'attached' })
            await drain(page)
            const bounds = await page.locator('.guided-proof :is(.disc-preview, .case-insert-preview)').evaluate(node => {
              const rect = node.getBoundingClientRect()
              const proof = node.closest('.guided-proof').getBoundingClientRect()
              const fields = document.querySelector('.guided-fields')
              return { width: rect.width, height: rect.height,
                fits: rect.left >= proof.left - 1 && rect.right <= proof.right + 1 &&
                  rect.top >= proof.top - 1 && rect.bottom <= proof.bottom + 1,
                overflow: fields.scrollWidth - fields.clientWidth }
            })
            assert.ok(bounds.width > 150 && bounds.height > 150 && bounds.fits && !bounds.overflow, JSON.stringify({ index, bounds }))
            assert.ok((await page.locator('.guided-controls').innerText()).length > 10, 'empty step ' + index)
            if (index === 6) {
              const field = page.locator(disc ? '[data-smoke-id=disc-sidebar-text-copyright]' :
                '[data-smoke-id=case-sidebar-text-block-tray-tray-description]')
              await field.getByRole('checkbox').check()
              await field.getByRole('button', { name: 'Edit in preview' }).click()
              const editor = page.locator('[data-smoke-id=inline-text-input]')
              await editor.waitFor({ state: 'attached' })
              await editor.press('Control+a')
              await page.keyboard.insertText('Written during setup')
              await drain(page)
              assert.equal(await editor.inputValue(), 'Written during setup')
              await page.getByLabel('Jump to step').focus()
              await drain(page)
            }
          }
        } else {
          await jump(page, 2)
          await tabToLocalFile(page, upload)
          await page.locator('#' + upload).setInputFiles(file(image))
          await page.getByText(/embedded in project/i).first().waitFor()
        }
        await review(page)
        if (!disc) {
          await button(page, 'Back & spines').click()
          await page.locator('[data-smoke-id="case-preview-tray"]').waitFor()
          await button(page, 'Front').click()
          await page.locator('[data-smoke-id="case-preview-cover"]').waitFor()
        }
        await button(page, 'Open editor').press('Enter')
      }
      await page.locator('aside.sidebar').waitFor()
      await drain(page)
      const state = await page.evaluate(disc => disc ? window.readDiscHistoryDiagnostic() : window.readCaseSteamDiagnostic(), disc)
      assert.equal(state.revision, 0, source)
      assert.equal(state.past, 0, source)
      assert.equal(await page.evaluate(() => window.discSteamTransportFixture.searches()), source === 'steam' ? 1 : 0)
      if (source === 'direct') {
        await page.locator('#' + upload).setInputFiles(file(image))
        await page.waitForFunction(disc => (disc ? window.readDiscHistoryDiagnostic() : window.readCaseSteamDiagnostic()).revision === 1, disc)
      }
      await reveal(page, 'Project File')
      const output = await captureProjectAndPng(page, 'before')
      assert.ok(output.project.assetUrls.length > 0)
      if (source === 'steam') {
        assert.equal(output.project.project.game.selectedSteamGame.appId, image.id)
        if (disc) {
          assert.equal(output.project.project.editor.guidedLayout.id, 'disc:guided-layout:classic-top-title')
          assert.equal(output.project.project.discText.values.copyright, 'Written during setup')
        } else {
          const tray = output.project.project.caseInsert.templates.tray
          assert.equal(output.project.project.caseInsertLayoutPreset.attachment.status, 'unattached')
          assert.equal(tray.artworkSlots.filter(slot => slot.reservedArtworkViewport?.widthPercent === 26).length, 3)
          assert.equal(tray.textBlocks.find(block => block.id === 'tray-description').value, 'Written during setup')
        }
      } else if (direct) {
        assert.deepEqual(output.project.project, direct.project.project)
        assert.deepEqual(output.project.assetUrls, direct.project.assetUrls)
        assert.equal(output.png.pixels, direct.png.pixels)
      } else direct = output
    }
    assert.deepEqual(errors, [])
  } catch (error) { await report(page, error, errors) } finally { await page.close() }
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
      await button(page, 'Next').press('Enter')
      await requireFocus(page, 'guided-heading')
      for (const name of ['Back', 'Cancel', 'Next', 'Review']) {
        assert.ok(await button(page, name).evaluate(node => {
          const rect = node.getBoundingClientRect()
          const shell = node.closest('.guided-board')
          return rect.top >= 0 && rect.bottom <= innerHeight && rect.right <= innerWidth &&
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
    await page.locator('#game-search').fill('Discarded draft')
    await button(page, 'Next').click()
    await button(page, 'Back').click()
    await button(page, 'Cancel').click()
    await requireFocus(page, 'home-guided-start')
    await guide(page, false)
    assert.equal(await page.locator('#game-search').inputValue(), '')
    await review(page)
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
    await review(page)
    await button(page, 'Open editor').click()
    await button(page, 'Discard Changes').click()
    await page.locator('aside.sidebar').waitFor()
    await drain(page)
    assert.equal(await page.locator('#game-search').inputValue(), '')
    assert.equal(await result.count(), 0)
    assert.equal(await page.evaluate(() => window.discSteamTransportFixture.searches()), 1)
  } catch (error) { await report(page, error) } finally { await page.close() }
}
