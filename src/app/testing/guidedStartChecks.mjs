import assert from 'node:assert/strict'

const button = (page, name) => page.getByRole('button', { name, exact: true })
const file = image => ({ name: 'background.png', mimeType: 'image/png', buffer: Buffer.from(image.bytes) })

async function measureCopyrightArc(page) {
  // Drag commits replace the SVG. Sample the connected lettering and handle together.
  const sample = await page.waitForFunction(() => {
    const el = document.querySelector('[data-smoke-id=disc-text-layer-hit-target] text[data-disc-text-key=copyright]')
    const r = document.querySelector('[data-smoke-id=inline-text-move-handle]')?.getBoundingClientRect()
    const matrix = el?.getScreenCTM()
    const count = el?.getNumberOfChars()
    if (!count || !matrix || !r?.width || !r.height) return false
    const position = i => el.getStartPositionOfChar(i).matrixTransform(matrix)
    const { x, y } = position(Math.floor(count / 2))
    const margin = parseFloat(getComputedStyle(el).fontSize) * Math.hypot(matrix.a, matrix.b)
    let clear = true
    for (let i = 0; i < count; i++) {
      const p = position(i)
      if (p.x > r.left - margin && p.x < r.right + margin && p.y > r.top - margin && p.y < r.bottom + margin) clear = false
    }
    return { x, y, clear, handle: r.toJSON() }
  })
  try {
    return await sample.jsonValue()
  } finally {
    await sample.dispose()
  }
}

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
  await search.fill('quoted fixture')
  await search.press('Enter')
  const result = page.getByRole('button', { name: new RegExp('App ID ' + image.id) })
  await result.waitFor()
  assert.ok((await result.innerText()).includes('A "quoted" game'))
  assert.equal(await page.evaluate(() => window.discSteamTransportFixture.requested()), 0)
  await result.press('Enter')
  await page.waitForFunction(id => window.discSteamTransportFixture.pending(id), image.id)
  assert.ok(await button(page, 'Next').isDisabled())
  await page.evaluate(id => window.discSteamTransportFixture.resolveLogo(id), image.id)
  await page.locator('.guided-fields .selected-game-card').waitFor()
  assert.equal(await page.locator('.selected-game-card p').first().innerText(), 'A "quoted" description & more')
  assert.ok((await page.locator('.guided-fields .selected-game-card').innerText()).includes('A "quoted" game'))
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

export async function exerciseGuidedStart({ browser, url, kind, image, firstImage, reveal, captureProjectAndPng, drain }) {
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
      let reviewPixels
      if (source === 'direct') {
        await page.locator(disc ? '[data-smoke-id=home-new-disc]' : '[data-smoke-id=home-new-case-insert]').click()
      } else {
        await guide(page, disc)
        if (source === 'steam') {
          await pickGame(page, image)
          await jump(page, disc ? 7 : 10)
          assert.equal(await page.getByRole('button', { name: /Save current layout/i }).count(), 0)
          const selector = page.locator(disc ? '#disc-layout-preset' : '#case-layout-preset-selector')
          if (disc) {
            const type = page.getByLabel('Disc type', { exact: true })
            await type.selectOption('stickyLabelDisc')
            const apply = page.getByRole('region', { name: 'Review disc placement changes' }).getByRole('button', { name: 'Apply' })
            assert.equal(await apply.count(), 0)
            assert.equal(await type.inputValue(), 'stickyLabelDisc')
            assert.equal(await button(page, 'Restore previous layout').count(), 0)
            await type.selectOption('custom')
            assert.equal(await button(page, 'Restore previous layout').count(), 0)
            await type.selectOption('standardPrintableDisc')
            await drain(page)
            assert.equal(await type.inputValue(), 'standardPrintableDisc')
          }
          const preset = disc ? selector.locator('[value="classic-top-title"]') : selector.locator('option').filter({ hasText: 'Jewel Case Essentials (revision 2)' })
          const proof = page.locator('.guided-proof :is(.disc-preview, .case-insert-preview)')
          // Mask IDs are allocated on mount. Keep the layer name and all fitted geometry.
          const contents = () => proof.evaluate(node => node.innerHTML.replace(/(disc-guided-placeholder-[\w-]+-mask-)_r_\w+_/g, '$1'))
          const baseline = await contents()
          await preset.hover()
          await drain(page)
          assert.ok((await contents()) !== baseline, 'hover projects the pending layout onto the design')
          await page.locator('#guided-heading').hover()
          await drain(page)
          assert.equal(await selector.inputValue(), '')
          assert.ok((await contents()) === baseline, 'hover out restores the original preview')
          await selector.focus()
          await selector.press('ArrowDown')
          await drain(page)
          assert.ok(await selector.inputValue(), 'arrow-key selection survives the preview update')
          assert.ok((await contents()) !== baseline)
          await selector.press('Escape')
          await drain(page)
          assert.ok((await contents()) === baseline, 'Escape dismisses only the pending preview')
          if (disc) await selector.selectOption('classic-top-title')
          else await selector.selectOption({ label: 'Jewel Case Essentials (revision 2)' })
          await button(page, disc ? 'Apply preset' : 'Apply').click()
          await drain(page)
          const applied = await contents()
          assert.ok(applied !== baseline)
          await jump(page, 0)
          await jump(page, disc ? 7 : 10)
          assert.equal(await button(page, 'Restore previous layout').count(), 1, 'Unedited preset survives step navigation')
          await button(page, 'Restore previous layout').click()
          await drain(page)
          assert.ok(await contents() === baseline, 'Restore must match the pre-preset design')
          await button(page, 'Redo preset').click()
          await drain(page)
          assert.ok(await contents() === applied, 'Redo must restore the applied design')
          await jump(page, 0)
          await page.locator('.guided-fields .selected-game-card').waitFor()
          for (let index = 1; index < (disc ? 7 : 10); index++) {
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
            if (disc && index === 3) {
              assert.equal(await page.getByText(/operating system marks were manually edited/i).count(), 0)
            }
            if (index === 5) {
              const field = page.locator(disc ? '[data-smoke-id=disc-sidebar-text-copyright]' :
                '[data-smoke-id=case-sidebar-text-block-tray-tray-description]')
              await field.getByRole('checkbox').check()
              if (disc) await field.locator('[data-smoke-id=disc-sidebar-mode-copyright]').selectOption('curved')
              await field.getByRole('button', { name: 'Edit in preview' }).click()
              const editor = page.locator('[data-smoke-id=inline-text-input]')
              await editor.waitFor({ state: 'attached' })
              await editor.press('Control+a')
              await page.keyboard.insertText('Written during setup')
              await drain(page)
              assert.equal(await editor.inputValue(), 'Written during setup')
              if (disc) {
                await page.locator('[data-smoke-id=inline-text-tab-presets]').click()
                const layout = page.locator('[data-smoke-id=inline-text-select-layout-preset]')
                await page.waitForFunction(() => {
                  const a = document.querySelector('.contextual-text-ribbon-group--preset-layout select')?.getBoundingClientRect()
                  const b = document.querySelector('.contextual-text-ribbon-group--preset-style select')?.getBoundingClientRect()
                  return a?.width && b?.width && Math.abs(a.x - b.x) < 1 && Math.abs(a.width - b.width) < 1
                })
                for (const side of ['top', 'bottom']) {
                  await layout.selectOption(side + '-arc')
                  await drain(page)
                  await page.locator('.steam-brand-banner.' + (side === 'top' ? 'bottom' : 'top')).waitFor()
                  const handle = page.locator('[data-smoke-id=inline-text-move-handle]')
                  assert.ok(await handle.evaluate(node => {
                    const r = node.getBoundingClientRect()
                    return [r.left + 2, r.right - 2].every(x => [r.top + 6, r.bottom - 6].every(y =>
                      document.elementFromPoint(x, y) === node))
                  }), 'Move must remain hit-testable on ' + side)
                  assert.equal(await layout.inputValue(), side + '-arc')
                  const before = await measureCopyrightArc(page)
                  assert.ok(before.clear, 'Move overlaps the ' + side + ' arc')
                  const box = before.handle
                  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
                  await page.mouse.down()
                  await page.mouse.move(box.x + box.width / 2 + 12, box.y + box.height / 2 + 10, { steps: 5 })
                  await page.mouse.up()
                  await drain(page)
                  const after = await measureCopyrightArc(page)
                  assert.equal(await layout.inputValue(), 'custom')
                  assert.ok(after.clear, 'Move overlaps the dragged ' + side + ' arc')
                  assert.ok(after.x > before.x && after.y > before.y, JSON.stringify({ side, before, after }))
                }
              }
              await page.getByLabel('Jump to step').focus()
              await drain(page)
            }
          }
        } else {
          await jump(page, 1)
          await tabToLocalFile(page, upload)
          await page.locator('#' + upload).setInputFiles(file(firstImage))
          await page.getByText(/embedded in project/i).first().waitFor()
          const bg = page.locator(disc ? '[data-preview-editable-id="disc:background"]' : '[data-preview-editable-id="case:cover:background"]').first()
          await bg.waitFor()
          const rect = await page.locator('.guided-proof :is(.disc-preview,.case-insert-preview)').boundingBox()
          await page.mouse.click(rect.x + rect.width * .29, rect.y + rect.height * .54, { button: 'right' })
          await page.getByRole('menuitem', { name: 'Delete', exact: true }).click()
          await bg.waitFor({ state: 'detached' })
          const enable = page.locator('.guided-fields').getByRole('checkbox', { name: /Show background/i }).first()
          if (await enable.count()) {
            assert.equal(await enable.isChecked(), false)
          }
          await page.locator('#' + upload).setInputFiles(file(image))
          await bg.waitFor()
          assert.deepEqual(await page.evaluate(() => window.readDiscSteamImageValidation()), [firstImage.id, image.id])
        }
        await review(page)
        if (!disc) {
          await button(page, 'Back & spines').click()
          await page.locator('[data-smoke-id="case-preview-tray"]').waitFor()
          await button(page, 'Front').click()
          await page.locator('[data-smoke-id="case-preview-cover"]').waitFor()
        }
        await page.evaluate(() => window.armDiscHistoryOutput('guided', false))
        const png = button(page, 'Save as PNG')
        assert.ok(await png.evaluate(node => {
          const next = node.nextElementSibling
          return !!node.closest('.guided-footer') && next?.textContent === 'Open editor' &&
            Math.abs(node.getBoundingClientRect().top - next.getBoundingClientRect().top) < 1
        }), 'Save as PNG is next to Open editor')
        await png.click()
        await page.waitForFunction(() => !!window.readDiscHistoryOutput('guided')?.png)
        await drain(page)
        reviewPixels = await page.evaluate(() => {
          window.finishDiscHistoryOutput('guided')
          return window.readDiscHistoryOutput('guided').png.pixels
        })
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
      if (source !== 'direct') assert.equal(output.png.pixels, reviewPixels)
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
        const expected = structuredClone(direct.project.project)
        if (!disc) expected.caseInsertLayoutPreset.applicationRevision += 2 // Delete and re-upload
        assert.deepEqual(output.project.project, expected)
        assert.deepEqual(output.project.assetUrls, direct.project.assetUrls)
        assert.equal(output.png.pixels, direct.png.pixels)
      } else {
        direct = output
        const panel = disc ? 'Layout Presets' : 'Case Layout Presets'
        await reveal(page, panel)
        if (disc) await page.locator('#disc-layout-preset').selectOption('classic-top-title')
        else await page.locator('#case-layout-preset-selector').selectOption({ label: 'Jewel Case Essentials (revision 2)' })
        await button(page, disc ? 'Apply preset' : 'Apply').click()
        const restore = button(page, 'Restore previous layout')
        await restore.waitFor()
        await reveal(page, 'Project File')
        await button(page, 'Main Menu').click()
        await guide(page, !disc)
        await button(page, 'Cancel').click()
        await requireFocus(page, 'home-guided-start')
        await page.locator('#home-resume-project').press('Enter')
        await page.locator('aside.sidebar').waitFor()
        await reveal(page, panel)
        await drain(page)
        assert.equal(await restore.count(), 1, 'Resume keeps Restore for the retained revision')
        await restore.click()
        await button(page, 'Redo preset').waitFor()
        await reveal(page, 'Project File')
        const recovered = await captureProjectAndPng(page, 'undo')
        assert.equal(recovered.png.pixels, direct.png.pixels)
        assert.deepEqual(recovered.project.assetUrls, direct.project.assetUrls)
      }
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
