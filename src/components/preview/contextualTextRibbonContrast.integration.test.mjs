import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { createServer } from 'vite'

// Headless source/CSS diagnostics, not native DPI or visual acceptance.
const route = '/__ribbon-contrast'
const html = `<!doctype html><div id="root"></div><script type="module">
import { act, createElement as h, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArtworkColorSources } from '/src/components/editor/artworkColorSources.ts'
import { ContextualTextRibbonHost } from '/src/components/preview/ContextualTextRibbon.tsx'
import { InlinePreviewTextEditorRibbon } from '/src/components/preview/inlinePreviewTextEditorRibbon.tsx'
import { DISC_TEXT_CONTRAST_OPTIONS, DISC_TEXT_FONT_OPTIONS } from '/src/discText/styles.ts'
import { CASE_INSERT_TEXT_CONTRAST_OPTIONS } from '/src/caseInsert/textStyles.ts'
import { createDefaultDiscTextLayout } from '/src/discText/index.ts'
import { createDefaultDiscTextStyle } from '/src/discText/styles.ts'
import { createDiscInlineTextEditorControls, createCurvedDiscTextEditorControls } from '/src/components/preview/discInlineTextEditorControls.ts'
import { createDefaultCaseInsertTextStyle } from '/src/caseInsert/textStyles.ts'
import { getCaseInsertTextBlockLayoutPresets, getCaseInsertTextListLayoutPresets } from '/src/caseInsert/textLayout.ts'
import { createCaseInsertInlineTextEditorControls } from '/src/components/preview/caseInsertInlineTextEditorControls.ts'
import '/src/styles/App.css'
const selection = { start: 0, end: 4 }
const noop = () => {}
function targetControls(kind) {
  const callbacks = Object.fromEntries(['onApplyDiscTextStylePreset', 'onDiscTextAlignmentChange', 'onDiscTextArcSideChange',
    'onDiscTextContentModeChange', 'onDiscTextEnabledChange', 'onDiscTextLayoutChange', 'onDiscTextStyleChange',
    'onDiscTextRichTextCommand', 'onDiscTextVisualAvoidanceChange', 'onResetDiscTextLayout', 'onResetDiscTextStyle',
    'onSelectedDiscTextKeyChange'].map(name => [name, noop]))
  const metadataSource = { label: 'Game metadata', status: 'manual', statusLabel: 'Manual override', actionLabel: 'Use Game metadata value', onAction: noop }
  if (kind.startsWith('disc')) {
    const curved = kind === 'disc-curved', key = curved ? 'copyright' : 'title'
    return (curved ? createCurvedDiscTextEditorControls : createDiscInlineTextEditorControls)({
      ...callbacks, fixReadability: noop, key, layout: { ...createDefaultDiscTextLayout('top')[key], mode: curved ? 'curved' : 'straight' },
      style: { ...createDefaultDiscTextStyle(key), backgroundEnabled: true, borderEnabled: true },
      metadataSource, isHtmlSourceEnabled: true,
    })
  }
  const spine = kind.includes('spine'), list = kind.endsWith('list'), paneId = kind.includes('tray') ? 'tray' : 'cover'
  const target = spine ? { scope: 'spineTextBlock', side: kind.includes('left') ? 'left' : 'right', textBlockId: 'test-note' }
    : list ? { scope: 'templateTextList', paneId, textListId: 'test-list' } : { scope: 'templateTextBlock', paneId, textBlockId: 'test-title' }
  const layout = { scale: 1, fontSizePt: 28, width: 64, x: 35, y: 42, rotation: spine ? 90 : 0 }
  const style = { ...createDefaultCaseInsertTextStyle(spine ? 'spine' : list ? 'features' : 'title'), backgroundEnabled: true, borderEnabled: true }
  const handlers = Object.fromEntries(['onEnabledChange', 'onStyleChange', 'onApplyStylePreset', 'onApplyLayoutPreset',
    'onResetStyle', 'onResetLayout', 'onLayoutChange', 'onAlignChange', 'onAvoidVisualElementsChange', 'onContentModeChange',
    'onRichTextCommand'].map(name => [name, noop]))
  const block = { id: 'test-title', label: 'Title', enabled: true, value: 'Title', source: 'manual', align: 'center', avoidVisualElements: true, layout, style }
  return createCaseInsertInlineTextEditorControls({ target, layout, style, handlers, label: 'Title', align: 'center',
    avoidVisualElements: true, contentMode: 'html', metadataSource, onDeleteComplete: noop, onResetLayout: noop,
    layoutPresets: list ? getCaseInsertTextListLayoutPresets(paneId) : getCaseInsertTextBlockLayoutPresets(spine ? 'spine' : paneId, block),
    ...(spine ? { xLabel: 'Cross', xMin: -18, xMax: 18, xStep: 0.1, yLabel: 'Length', yMin: -10, yMax: 110, yStep: 0.1 } : {}),
  })
}
function Fixture() {
  const [artwork, setArtwork] = useState({scope: 'none', images: []})
  const [targetKind, setTargetKind] = useState('synthetic')
  const [value, setValue] = useState('strokeShadow')
  const [mixed, setMixed] = useState(false)
  const [width, setWidth] = useState(720)
  const [expanded, setExpanded] = useState(false)
  const [enabled, setEnabled] = useState(true)
  const [opacity, setOpacity] = useState(0.75)
  const [sizeValue, setSizeValue] = useState(32)
  const [textColor, setTextColor] = useState('#ffffff')
  const [tab, setTab] = useState('art')
  const [curved, setCurved] = useState(false)
  const [measurementsOnly, setMeasurementsOnly] = useState(false)
  const [spacing, setSpacing] = useState(1.25)
  const [sourceDraft, setSourceDraft] = useState('<p>Example text</p>')
  window.__contrast = {
    setArtwork, setTargetKind, setMeasurementsOnly, setSpacing, setWidth, setMixed, setExpanded, setEnabled, setOpacity, setTab, setCurved, options: DISC_TEXT_CONTRAST_OPTIONS,
    fonts: DISC_TEXT_FONT_OPTIONS, caseOptions: CASE_INSERT_TEXT_CONTRAST_OPTIONS, value: () => value,
    calls: window.__calls ??= [],
  }
  const selectControl = (label, values) => ({ label, value: values[0], options: values.map(value => ({ value, label: value })), onChange: noop })
  const rangeControl = (label, min, max, value, step = 0.01) => ({ label, min, max, value, step, onChange: noop })
  const toggleControl = label => ({ label, pressed: false, onChange: noop })
  const controls = {
    presets: { style: selectControl('Style preset', ['High contrast', 'Clean']), layout: selectControl('Layout preset', ['Centered', 'Bottom']), onReset: noop },
    text: { fontFamily: selectControl('Font family', ['Times New Roman', 'Arial']),
      size: { label: 'Font size', min: 6, max: 480, value: sizeValue, step: 1, options: [12, 24, 32, 48], onChange: setSizeValue },
      alignment: selectControl('Alignment', ['Center', 'Justified']), bold: toggleControl('Bold'), italic: toggleControl('Italic'), underline: toggleControl('Underline'), bulletedList: toggleControl('Bulleted list') },
    utilities: { x: rangeControl('X', -1000, 1000, 0), y: rangeControl('Y', -1000, 1000, 0),
      ...(curved ? { lineSpacing: rangeControl('Line spacing', -100, 100, spacing), arcDegrees: rangeControl('Arc', 0, 360, 180) }
        : { width: rangeControl('Width', 0, 1000, 100) }),
      ...(!measurementsOnly ? { respectVisualElements: { label: 'Respect visual elements', checked: true, onChange: noop } } : {}),
      mode: selectControl('Layout mode', ['Automatic', 'Manual']), arcSide: selectControl('Arc side', ['Inside', 'Outside']),
      metadataSource: { label: 'Text source', status: 'manual', statusLabel: 'Manual text', actionLabel: 'Use metadata', onAction: noop } },
    html: { source: { label: 'Edit HTML source', checked: true, onChange: noop } },
    art: {
    ...(expanded ? {
      backgroundEnabled: { label: 'Background', checked: enabled, onChange: setEnabled },
      backgroundColor: { label: 'Background color', value: '#ffffff', onChange: hex => window.__calls.push({fill: hex}), disabled: !enabled },
      backgroundPadding: { label: 'Padding', value: 4, min: 0, max: 100, step: 0.1, onChange: noop },
      backgroundOpacity: { label: 'Opacity', value: opacity, min: 0, max: 1, step: 0.01, onChange: setOpacity, disabled: !enabled },
      borderEnabled: { label: 'Border', checked: enabled, onChange: setEnabled },
      borderColor: { label: 'Border color', value: '#ffffff', onChange: hex => window.__calls.push({border: hex}), disabled: !enabled },
      borderRadius: { label: 'Radius', value: 5, min: 0, max: 100, step: 1, unit: 'px', onChange: noop, disabled: !enabled },
    } : {}),
    color: { label: 'Text color', value: textColor, onChange: setTextColor },
    contrast: { label: 'Contrast', value, options: DISC_TEXT_CONTRAST_OPTIONS,
      getSelectionValue: () => mixed ? { state: 'mixed' } : { state: 'active', value },
      onChange: (next, range) => { window.__calls.push({ value: next, selection: range }); setValue(next); setMixed(false) } },
  } }
  return h('div', { className: 'preview-area', style: { display: 'block', width: width + 110, padding: 0 } },
    h('div', { className: 'preview-header', style: { gridTemplateColumns: '110px minmax(0, 1fr)' } },
      h('div', { className: 'preview-pane-label', style: { width: 110 } }, 'Live Preview'),
      h(ArtworkColorSources.Provider, { value: artwork }, h(ContextualTextRibbonHost, { active: true }, h(InlinePreviewTextEditorRibbon, {
        activeTab: tab, controls: targetKind === 'synthetic' ? controls : targetControls(targetKind), selection, getCommandSelection: () => selection,
        isCurvedText: curved, sourceDraft, tabsRef: null, onDone: noop,
        onRibbonControlInteraction: noop, onRibbonKeyboardInteraction: noop, onRibbonMenuRef: noop,
        onRibbonPointerDown: noop, onRetainTextareaSelectionForCommands: noop, onSelectionChange: noop,
        onSourceDraftChange: setSourceDraft, onTabChange: setTab,
      })))), h('div', { id: 'preview-sentinel' }, 'Preview'))
}
await act(() => createRoot(document.getElementById('root')).render(h(Fixture)))
</script>`
let server, browser, page, cacheDir, url
const errors = []
test.before(async () => {
  cacheDir = await mkdtemp(join(tmpdir(), 'sbls-contrast-vite-'))
  server = await createServer({ cacheDir, optimizeDeps: { noDiscovery: true, include: ['react', 'react-dom/client'] }, logLevel: 'silent', server: { host: '127.0.0.1', port: 0 }, plugins: [{ name: 'ribbon-contrast', configureServer(vite) {
    vite.middlewares.use(async (request, response, next) => {
      if (request.url !== route) return next()
      try { response.setHeader('Content-Type', 'text/html'); response.end(await vite.transformIndexHtml(route, html)) }
      catch (error) { next(error) }
    })
  } }] })
  await server.listen()
  url = `http://127.0.0.1:${server.httpServer.address().port}${route}`
  browser = await chromium.launch({ headless: true, chromiumSandbox: true })
  page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(url)
  try { await page.waitForFunction(() => Boolean(window.__contrast)) }
  catch (error) { throw new Error(`Contrast fixture failed: ${errors.join('; ')}`, { cause: error }) }
})
test.after(async () => { await page?.close(); await browser?.close(); await server?.close(); if (cacheDir) await rm(cacheDir, { recursive: true, force: true }) })
const select = () => page.getByRole('combobox', { name: 'Contrast', exact: true })
async function bounds() {
  return select().evaluate(element => {
    const style = getComputedStyle(element)
    const card = element.closest('[data-ribbon-group="contrast"]')
    const colorCard = document.querySelector('[data-ribbon-group="text-color"]')
    const header = card.querySelector('.contextual-text-ribbon-group-header').getBoundingClientRect()
    const box = element.getBoundingClientRect()
    const cardBox = card.getBoundingClientRect()
    const ctx = document.createElement('canvas').getContext('2d')
    ctx.font = style.font
    return {
      text: element.selectedOptions[0].textContent,
      color: style.color,
      textWidth: ctx.measureText(element.selectedOptions[0].textContent).width
        + Math.max(0, element.selectedOptions[0].textContent.length - 1) * (parseFloat(style.letterSpacing) || 0),
      usableWidth: box.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - parseFloat(style.borderLeftWidth) - parseFloat(style.borderRightWidth),
      fits: box.left >= header.right && box.right <= cardBox.right && box.top >= cardBox.top && box.bottom <= cardBox.bottom,
      cardWidth: cardBox.width, colorWidth: colorCard.getBoundingClientRect().width,
      previewY: document.getElementById('preview-sentinel').getBoundingClientRect().top,
    }
  })
}
for (const width of [320, 519, 719, 1200]) {
  test(`all shared Disc/Case contrast values remain readable at ${width} ribbon pixels`, async () => {
    await page.evaluate(width => window.__contrast.setWidth(width), width)
    await page.waitForFunction(width => Math.abs(document.querySelector('.contextual-text-ribbon-host').getBoundingClientRect().width - width) < 2, width)
    const { options, caseOptions } = await page.evaluate(() => window.__contrast)
    assert.deepEqual(caseOptions, options)
    let first
    for (const option of options) {
      await select().selectOption(option.value)
      const box = await bounds()
      assert.notEqual(box.color, 'rgba(0, 0, 0, 0)', JSON.stringify(box))
      assert.equal(box.text, option.label)
      assert.ok(box.usableWidth >= box.textWidth, JSON.stringify(box))
      assert.equal(box.fits, true, JSON.stringify(box))
      assert.equal(box.cardWidth, box.colorWidth)
      if (first) assert.deepEqual([box.cardWidth, box.previewY], [first.cardWidth, first.previewY])
      first = box
    }
  })
}

test('contrast reserves the full option catalog under wider font metrics', async () => {
  const style = await page.addStyleTag({ content: '[data-ribbon-group="contrast"] select { font-family: monospace; font-size: 18px; letter-spacing: 0.7px; }' })
  try {
    await page.evaluate(() => { document.activeElement.blur(); window.__contrast.setWidth(1210) })
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    const { options } = await page.evaluate(() => window.__contrast)
    let first
    for (const option of options) {
      await select().selectOption(option.value)
      const box = await bounds()
      assert.ok(box.usableWidth >= box.textWidth, JSON.stringify(box))
      assert.equal(box.fits, true, JSON.stringify(box))
      assert.equal(box.cardWidth, box.colorWidth)
      if (first) assert.deepEqual([box.cardWidth, box.previewY], [first.cardWidth, first.previewY])
      first = box
    }
  } finally {
    await style.evaluate(node => node.remove())
    await page.evaluate(() => { document.activeElement.blur(); window.__contrast.setWidth(720) })
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  }
})

test('opacity slider uses domain units while the percent field converts display units', async () => {
  await page.evaluate(() => {
    document.activeElement.blur()
    window.__contrast.setTargetKind('synthetic')
    window.__contrast.setTab('art')
    window.__contrast.setExpanded(true)
    window.__contrast.setEnabled(true)
    window.__contrast.setOpacity(0.2)
    window.__contrast.setWidth(1200)
  })
  const slider = page.getByRole('slider', { name: 'Opacity', exact: true })
  const field = page.getByRole('spinbutton', { name: /^Opacity:/ })
  await slider.scrollIntoViewIfNeeded()
  const rect = await slider.boundingBox()
  assert.ok(rect)
  const y = rect.y + rect.height / 2
  await page.mouse.move(rect.x + rect.width * 0.25, y)
  await page.mouse.down()
  await page.mouse.move(rect.x + rect.width * 0.8, y, { steps: 6 })
  await page.mouse.up()
  const dragged = Number(await slider.inputValue())
  assert.ok(dragged > 0.6 && dragged < 0.95, String(dragged))
  assert.equal(Number(await field.inputValue()), Math.round(dragged * 100))
  await field.fill('64')
  assert.equal(await slider.inputValue(), '0.64')
  assert.equal(await slider.getAttribute('aria-valuetext'), '64 percent opacity')
  await field.press('ArrowUp')
  assert.equal(await slider.inputValue(), '0.65')
  await field.blur()
  await page.evaluate(() => { window.__contrast.setExpanded(false); window.__contrast.setWidth(720) })
})

test('mixed selection stays visible and choosing a mode dispatches the original selection', async () => {
  await page.evaluate(() => window.__contrast.setMixed(true))
  // React schedules the fixture state update; wait for its actual commit.
  await select().locator('option:checked').filter({ hasText: /^Mixed$/ }).waitFor({ state: 'attached' })
  assert.equal((await bounds()).text, 'Mixed')
  await select().selectOption('stroke')
  assert.deepEqual(await page.evaluate(() => window.__calls.at(-1)), { value: 'stroke', selection: { start: 0, end: 4 } })
  assert.equal(await page.evaluate(() => window.__contrast.value()), 'stroke')
  assert.deepEqual(errors, [])
})


async function cardGeometry() {
  return page.evaluate(() => {
    const row = document.querySelector('.contextual-text-ribbon-control-row')
    const cards = [...row.querySelectorAll(':scope > [data-ribbon-group]')].map(card => {
      const rect = card.getBoundingClientRect()
      const body = card.querySelector('.contextual-text-ribbon-group-body').getBoundingClientRect()
      return { id: card.dataset.ribbonGroup, column: card.dataset.ribbonColumnIndex,
        width: rect.width, x: rect.x, y: rect.y, height: rect.height, bodyWidth: body.width }
    })
    const rowBox = row.getBoundingClientRect()
    const actions = row.parentElement.querySelector('.contextual-text-ribbon-actions')
    const expectedRight = actions.getBoundingClientRect().left - parseFloat(getComputedStyle(row.parentElement).columnGap)
    return { cards, available: row.clientWidth, scroll: row.scrollLeft,
      scrollWidth: row.scrollWidth, edgeGap: expectedRight - rowBox.right,
      previewY: document.getElementById('preview-sentinel').getBoundingClientRect().top }
  })
}
test('peer columns fill available width while stacked cards and control caps remain stable', async () => {
  await page.evaluate(() => { document.activeElement.blur(); window.__contrast.setExpanded(true); window.__contrast.setWidth(1200) })
  await page.waitForFunction(() => document.querySelectorAll('[data-ribbon-column-index]').length === 4)
  await page.waitForFunction(() => document.querySelector('[data-ribbon-group="border"]').style.width !== '')
  await page.waitForFunction(() => Math.abs(document.querySelector('.contextual-text-ribbon-host').getBoundingClientRect().width - 1200) < 2)
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  const first = await cardGeometry()
  assert.equal(new Set(first.cards.map(card => card.width)).size, 1, JSON.stringify(first))
  assert.ok(Math.abs(first.cards[0].width * 3 + 8 - first.available) < 1, JSON.stringify(first))
  assert.equal(first.cards[0].x, first.cards[1].x)
  await page.evaluate(() => window.__contrast.setWidth(1600))
  await page.waitForFunction(() => document.querySelector('.contextual-text-ribbon-host').getBoundingClientRect().width > 1598)
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  const wide = await cardGeometry()
  assert.ok(wide.cards[0].width > first.cards[0].width, JSON.stringify({ first, wide }))
  assert.deepEqual(wide.cards.map(card => card.bodyWidth), first.cards.map(card => card.bodyWidth))
  assert.equal(wide.previewY, first.previewY)
  await page.evaluate(() => { window.__contrast.setEnabled(false); window.__contrast.setOpacity(1) })
  assert.deepEqual(await cardGeometry(), wide)
})
test('active numeric editing freezes geometry and scroll until focus leaves the control', async () => {
  await page.evaluate(() => { window.__contrast.setEnabled(true); window.__contrast.setWidth(1200) })
  await page.waitForFunction(() => document.querySelector('.contextual-text-ribbon-host').getBoundingClientRect().width < 1202)
  await page.waitForFunction(() => parseFloat(document.querySelector('[data-ribbon-group="contrast"]').style.width) < 400)
  const number = page.getByRole('spinbutton', { name: /^Opacity:/ })
  await number.focus()
  await number.press('ArrowDown')
  await page.waitForFunction(() => document.querySelector('[data-ribbon-layout-frozen="true"]'))
  const frozen = await cardGeometry()
  await page.evaluate(() => { window.__contrast.setWidth(1600); window.__contrast.setOpacity(0.42) })
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  const during = await cardGeometry()
  assert.deepEqual(during.cards.map(card => [card.width, card.bodyWidth, card.column]), frozen.cards.map(card => [card.width, card.bodyWidth, card.column]))
  assert.equal(during.scroll, frozen.scroll)
  await page.getByRole('button', { name: 'Done', exact: true }).focus()
  await page.waitForFunction(() => document.querySelector('.contextual-text-ribbon-host').getBoundingClientRect().width > 1598)
  await page.waitForFunction(width => document.querySelector('[data-ribbon-group="contrast"]').getBoundingClientRect().width > width, frozen.cards[0].width)
  assert.ok((await cardGeometry()).cards[0].width > frozen.cards[0].width)
  assert.deepEqual(errors, [])
})

test('overflow fills the lane, reveals the next column, and preserves numeric editing scroll', async () => {
  const style = await page.addStyleTag({ content: '[data-ribbon-group="contrast"] select { font-family: monospace; font-size: 18px; letter-spacing: 0.7px; }' })
  try {
    await page.evaluate(() => { document.activeElement.blur(); window.__contrast.setExpanded(true); window.__contrast.setWidth(650) })
    await page.waitForFunction(() => Math.abs(document.querySelector('.contextual-text-ribbon-host').getBoundingClientRect().width - 650) < 2)
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    const row = await cardGeometry()
    assert.equal(row.cards.length, 4)
    assert.equal(new Set(row.cards.map(card => card.width)).size, 1)
    const columnWidth = row.cards[0].width
    assert.ok(columnWidth >= 220)
    const visibleColumns = (row.available + 4) / (columnWidth + 4)
    assert.ok(visibleColumns >= 1 && visibleColumns < 3)
    assert.ok(Math.abs(row.edgeGap) < 1, JSON.stringify(row))
    assert.ok(row.scrollWidth > row.available, JSON.stringify(row))
    assert.ok(Math.abs(visibleColumns - Math.round(visibleColumns)) > 0.01, JSON.stringify(row))
    await page.evaluate(() => {
      const row = document.querySelector('.contextual-text-ribbon-control-row')
      row.scrollLeft = row.scrollWidth
    })
    const end = await cardGeometry()
    assert.ok(Math.abs(end.scroll - (end.scrollWidth - end.available)) <= 1, JSON.stringify(end))
    await page.evaluate(() => { document.querySelector('.contextual-text-ribbon-control-row').scrollLeft = 0 })
    await select().selectOption('strokeShadow')
    const contrast = await bounds()
    assert.ok(contrast.usableWidth >= contrast.textWidth, JSON.stringify(contrast))
    await page.evaluate(() => {
      const input = document.querySelector('[data-smoke-id="inline-text-value-opacity"]')
      input.focus()
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    })
    const locked = await cardGeometry()
    await page.evaluate(() => { document.querySelector('.contextual-text-ribbon-control-row').scrollLeft += 80 })
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    assert.equal((await cardGeometry()).scroll, locked.scroll)
    await page.getByRole('button', { name: 'Done', exact: true }).focus()
  } finally { await style.evaluate(node => node.remove()) }
})


for (const width of [519, 719, 1200, 1600]) {
for (const [tab, curved] of [['presets', false], ['text', false], ['art', false], ['utilities', false], ['utilities', true], ['html', false]]) {
  test(`complete ${tab} controls (${curved ? 'curved' : 'straight'}) retain usable card bounds at ${width}`, async () => {
    await page.evaluate(({ tab, curved, width }) => { document.activeElement.blur(); window.__contrast.setExpanded(true); window.__contrast.setTab(tab); window.__contrast.setCurved(curved); window.__contrast.setWidth(width) }, { tab, curved, width })
    await page.waitForFunction(tab => document.querySelector(`.contextual-text-ribbon-control-row--${tab === 'art' ? 'artistic' : tab}`), tab)
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    const geometry = await page.evaluate(() => [...document.querySelectorAll('[data-ribbon-group]')].map(card => {
      const box = card.getBoundingClientRect()
      const body = card.querySelector('.contextual-text-ribbon-group-body')
      const controls = [...card.querySelectorAll('input,select,button,textarea')].filter(node => getComputedStyle(node).display !== 'none' && !node.dataset.smokeId?.startsWith('inline-text-number-options-'))
      const overlaps = controls.flatMap((first, index) => controls.slice(index + 1).filter(second => {
        const a = first.getBoundingClientRect(), b = second.getBoundingClientRect()
        return Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
      }).map(second => [first.dataset.smokeId, second.dataset.smokeId]))
      return { id: card.dataset.ribbonGroup, overlaps, width: box.width, bodyWidth: body?.getBoundingClientRect().width,
        groups: body ? [...body.children].map(node => ({ classes: node.className, width: node.getBoundingClientRect().width, height: node.getBoundingClientRect().height, top: node.getBoundingClientRect().top - box.top, scroll: node.scrollWidth })) : [],
        outside: controls.filter(node => { const r = node.getBoundingClientRect(); return r.width > 0 && (r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1) }).map(node => ({ name: node.getAttribute('aria-label') ?? node.dataset.smokeId, width: node.getBoundingClientRect().width, top: node.getBoundingClientRect().top - box.top, bottom: node.getBoundingClientRect().bottom - box.bottom, cardHeight: box.height, bodyHeight: body?.getBoundingClientRect().height })) }
    }))
    assert.deepEqual(geometry.flatMap(card => card.outside), [], JSON.stringify(geometry))
    assert.deepEqual(geometry.flatMap(card => card.overlaps), [], JSON.stringify(geometry))
    assert.deepEqual(errors, [])
  })
}

}

test('utility subgroups grow smaller-first, cap, and center; bound-based number capacity is stable', async () => {
  await page.evaluate(() => { document.activeElement.blur(); window.__contrast.setTab('utilities'); window.__contrast.setCurved(false); window.__contrast.setMeasurementsOnly(true) })
  const snapshots = []
  for (const width of [1360, 1390, 1430, 1600, 1840]) {
    await page.evaluate(width => window.__contrast.setWidth(width), width)
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    snapshots.push(await page.evaluate(() => {
      const card = document.querySelector('[data-ribbon-group="layout"]')
      const body = card.querySelector('.contextual-text-ribbon-group-body').getBoundingClientRect()
      const groups = [...card.querySelectorAll('[data-ribbon-inner-allocated]')].map(group => {
        const rect = group.getBoundingClientRect()
        return { width: rect.width, min: Number(group.dataset.ribbonInnerMin), max: Number(group.dataset.ribbonInnerMax), x: rect.x, right: rect.right }
      })
      return { groups, leftSpace: groups[0].x - body.x, rightSpace: body.right - groups.at(-1).right }
    }))
  }
  for (const snapshot of snapshots) {
    const [ranges, options] = snapshot.groups
    for (const group of snapshot.groups) assert.ok(group.width >= group.min - 0.1 && group.width <= group.max + 0.1, JSON.stringify(snapshot))
    // An eligible larger group cannot grow while the smaller one trails it.
    if (ranges.width > ranges.min + 0.1 && options.width < options.max - 0.1) assert.ok(options.width >= ranges.width - 0.1, JSON.stringify(snapshot))
    assert.ok(Math.abs(snapshot.leftSpace - snapshot.rightSpace) < 1, JSON.stringify(snapshot))
  }
  assert.ok(snapshots[0].groups[1].width < snapshots.at(-1).groups[1].width)
  for (const group of snapshots.at(-1).groups) {
    assert.ok(Math.abs(group.width - group.max) < 0.1, JSON.stringify(snapshots))
  }
  await page.evaluate(() => { window.__contrast.setCurved(true); window.__contrast.setMeasurementsOnly(false) })
  await page.waitForFunction(() => document.querySelector('.contextual-text-ribbon-control-stack--utility-curved-layout-ranges'))
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  const field = page.locator('[data-smoke-id="inline-text-value-line-spacing"]')
  const initialWidth = await field.evaluate(node => node.getBoundingClientRect().width)
  for (const value of [-99.99, 0, 99.99, 100]) {
    await page.evaluate(value => window.__contrast.setSpacing(value), value)
    assert.equal(await field.evaluate(node => node.getBoundingClientRect().width), initialWidth)
    assert.ok(await field.evaluate(node => {
      const style = getComputedStyle(node), context = document.createElement('canvas').getContext('2d')
      context.font = style.font
      return context.measureText(node.value).width <= node.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
    }))
  }
})


for (const target of ['disc-straight', 'disc-curved', 'case-cover', 'case-tray', 'case-cover-list', 'case-tray-list', 'case-left-spine', 'case-right-spine']) {
  test(`production ${target} control factory keeps all tabs within cards`, async () => {
    for (const width of [519, 1200, 1600]) {
      for (const tab of ['presets', 'text', 'art', 'utilities', 'html']) {
        await page.evaluate(({ target, tab, width }) => { document.activeElement.blur(); window.__contrast.setTargetKind(target); window.__contrast.setTab(tab); window.__contrast.setCurved(target === 'disc-curved'); window.__contrast.setWidth(width) }, { target, tab, width })
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
        const fix = page.getByRole('button', { name: 'Fix readability' })
        assert.equal(await fix.count(), target === 'disc-straight' && tab === 'art' ? 1 : 0)
        if (await fix.count()) {
          assert.equal(await fix.evaluate(node => node.scrollWidth <= node.clientWidth &&
            node.getBoundingClientRect().height >= 24), true)
        }
        const errors = await page.evaluate(() => [...document.querySelectorAll('[data-ribbon-group]')].flatMap(card => {
          const box = card.getBoundingClientRect()
          return [...card.querySelectorAll('input,select,button,textarea')].filter(node => {
            const r = node.getBoundingClientRect()
            return r.width > 0 && (r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1)
          }).map(node => ({ card: card.dataset.ribbonGroup, control: node.dataset.smokeId ?? node.getAttribute('aria-label') }))
        }))
        assert.deepEqual(errors, [], JSON.stringify({ target, tab, width, errors }))
        const lane = await page.evaluate(() => {
          const row = document.querySelector('.contextual-text-ribbon-control-row')
          const actions = row.parentElement.querySelector('.contextual-text-ribbon-actions')
          const expectedRight = actions.getBoundingClientRect().left - parseFloat(getComputedStyle(row.parentElement).columnGap)
          const original = row.scrollLeft
          row.scrollLeft = row.scrollWidth
          const last = row.scrollLeft
          row.scrollLeft = original
          return { edgeGap: expectedRight - row.getBoundingClientRect().right, last,
            max: row.scrollWidth - row.clientWidth }
        })
        assert.ok(Math.abs(lane.edgeGap) < 1, JSON.stringify({ target, tab, width, lane }))
        assert.ok(Math.abs(lane.last - lane.max) <= 1, JSON.stringify({ target, tab, width, lane }))
      }
    }
    assert.deepEqual(errors, [])
  })
}


test('production curved Layout reaches subgroup caps while preserving intrinsic Reset space', async () => {
  await page.evaluate(() => { document.activeElement.blur(); window.__contrast.setTargetKind('disc-curved'); window.__contrast.setTab('utilities'); window.__contrast.setWidth(2400) })
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  const groups = await page.evaluate(() => [...document.querySelectorAll('[data-ribbon-group="layout"] [data-ribbon-inner-allocated]')].map(group => ({ width: group.getBoundingClientRect().width, max: Number(group.dataset.ribbonInnerMax) })))
  assert.equal(groups.length, 3)
  for (const group of groups) assert.ok(Math.abs(group.width - group.max) < 0.1, JSON.stringify(groups))
})

async function frozenLayout() {
  return page.evaluate(() => ({
    width: document.querySelector('.contextual-text-ribbon-host').getBoundingClientRect().width,
    columns: [...document.querySelectorAll('[data-ribbon-column-index]')].map(card => [card.getBoundingClientRect().width, card.dataset.ribbonColumnIndex]),
    groups: [...document.querySelectorAll('[data-ribbon-inner-allocated]')].map(group => group.getBoundingClientRect().width),
    scroll: document.querySelector('.contextual-text-ribbon-control-row').scrollLeft,
    previewY: document.getElementById('preview-sentinel').getBoundingClientRect().top,
  }))
}
for (const [tab, selector, interaction] of [
  ['html', '[data-smoke-id="inline-text-html-source"]', 'keyboard'],
  ['art', '[data-ribbon-group="contrast"] select', 'select'],
  ['art', '[data-ribbon-group="text-color"] input[type="color"]', 'color'],
  ['text', '[data-smoke-id="inline-text-number-font-size"]', 'keyboard'],
  ['art', '[data-smoke-id="inline-text-range-opacity"]', 'pointer'],
  ['art', 'input[type="checkbox"]', 'pointer'],
  ['text', 'button[aria-label="Increase Font size"]', 'pointer'],
]) {
  test(`${selector} retains layout through its active ${interaction} interaction`, async () => {
    await page.evaluate(tab => { document.activeElement.blur(); window.__contrast.setTargetKind('synthetic'); window.__contrast.setExpanded(true); window.__contrast.setEnabled(true); window.__contrast.setTab(tab); window.__contrast.setWidth(1200) }, tab)
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    const control = page.locator(selector).first()
    await control.scrollIntoViewIfNeeded()
    if (interaction === 'keyboard' || interaction === 'select' || interaction === 'color') {
      await control.focus()
      // Exercise the application-side focus/geometry path. Do not open or
      // claim coverage of the OS-owned popup in this headless fixture.
      await control.press(interaction === 'select' ? 'ArrowDown' : 'ArrowLeft')
      if (interaction === 'color') {
        await control.fill('#123456')
        assert.equal(await control.inputValue(), '#123456')
      }
    } else {
      const box = await control.boundingBox()
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await page.mouse.down()
    }
    await page.waitForFunction(() => document.querySelector('[data-ribbon-layout-frozen="true"]'))
    const before = await frozenLayout()
    await page.evaluate(() => window.__contrast.setWidth(1600))
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    assert.deepEqual(await frozenLayout(), before)
    if (interaction === 'pointer') await page.mouse.up()
    await page.getByRole('button', { name: 'Done', exact: true }).focus()
    await page.waitForFunction(() => !document.querySelector('[data-ribbon-layout-frozen="true"]'))
    await page.waitForFunction(() => document.querySelector('.contextual-text-ribbon-host').getBoundingClientRect().width > 1598)
  })
}


test('curved range tracks reserve the numeric field in its own font metrics', async () => {
  const style = await page.addStyleTag({ content: '.contextual-text-ribbon-control-stack--utility-curved-layout-ranges .contextual-text-ribbon-range-control { font-size: 8px; }' })
  try {
    await page.evaluate(() => { document.activeElement.blur(); window.__contrast.setTargetKind('synthetic'); window.__contrast.setExpanded(true); window.__contrast.setTab('utilities'); window.__contrast.setCurved(true); window.__contrast.setMeasurementsOnly(true); window.__contrast.setWidth(1600) })
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    const geometry = await page.evaluate(() => [...document.querySelectorAll('.contextual-text-ribbon-control-stack--utility-curved-layout-ranges .contextual-text-ribbon-range-control')].map(row => {
      const slider = row.querySelector('input[type="range"]').getBoundingClientRect()
      const number = row.querySelector('input[type="number"]').getBoundingClientRect()
      const group = row.parentElement.getBoundingClientRect()
      return { gap: number.left - slider.right, numberRight: number.right, groupRight: group.right }
    }))
    assert.equal(geometry.length, 2)
    for (const row of geometry) {
      assert.ok(row.gap >= 3.9, JSON.stringify(row))
      assert.ok(row.numberRight <= row.groupRight + 0.1, JSON.stringify(row))
    }
  } finally { await style.evaluate(node => node.remove()) }
})


test('production Artistic fields reserve the same number and suffix space across widths', async () => {
  for (const target of ['disc-straight', 'case-cover']) {
    for (const width of [519, 1200, 1600]) {
      await page.evaluate(({ target, width }) => {
        document.activeElement.blur()
        window.__contrast.setTargetKind(target)
        window.__contrast.setTab('art')
        window.__contrast.setCurved(false)
        window.__contrast.setWidth(width)
      }, { target, width })
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      const fields = await page.evaluate(() => Object.fromEntries(['opacity', 'padding', 'line-thickness', 'radius'].map(id => {
        const input = document.querySelector('[data-smoke-id="inline-text-value-' + id + '"]')
        const unit = input.parentElement.querySelector('.contextual-text-ribbon-range-unit')
        const card = input.closest('[data-ribbon-group]').getBoundingClientRect()
        const field = input.getBoundingClientRect()
        const style = getComputedStyle(input)
        const text = document.createElement('canvas').getContext('2d')
        text.font = style.font
        const ink = text.measureText(id === 'padding' || id === 'radius' ? '3.99' : '100').width
        return [id, { width: field.width, unitWidth: unit.getBoundingClientRect().width,
          max: Number(input.max), gap: unit.getBoundingClientRect().left - field.right,
          room: input.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - 16,
          ink, fitsCard: unit.getBoundingClientRect().right <= card.right + 0.1 }]
      })))
      for (const [id, field] of Object.entries(fields)) {
        assert.equal(field.max, id === 'padding' || id === 'radius' ? 4 : 100)
        assert.equal(field.width, 54)
        assert.equal(field.unitWidth, 26)
        assert.ok(field.gap >= 2 && field.room >= field.ink && field.fitsCard, JSON.stringify({ target, width, id, field }))
      }
    }
  }
})

test('point size keeps its numeric capacity and preset chrome as the Font card grows', async () => {
  const widths = []
  for (const width of [519, 1200, 1600]) {
    await page.evaluate(width => {
      document.activeElement.blur()
      window.__contrast.setTargetKind('case-cover')
      window.__contrast.setTab('text')
      window.__contrast.setWidth(width)
    }, width)
    const size = page.locator('[data-smoke-id="inline-text-number-font-size-pt"]')
    await size.waitFor()
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    widths.push(await size.evaluate(input => {
      const style = getComputedStyle(input)
      const text = document.createElement('canvas').getContext('2d')
      text.font = style.font
      const available = input.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
      return { width: input.getBoundingClientRect().width, ink: text.measureText('95.99').width,
        available, preset: input.parentElement.querySelector('.contextual-text-ribbon-point-size-chevron-hit').getBoundingClientRect().width }
    }))
  }
  assert.ok(widths.every(row => row.available >= row.ink && row.preset === 24), JSON.stringify(widths))
  assert.ok(widths.every(row => Math.abs(row.width - widths[0].width) < 0.1), JSON.stringify(widths))
})


test('straight utility fields hold signed decimal capacity at both ends of ribbon resizing', async () => {
  for (const target of ['disc-straight', 'case-left-spine']) {
    const snapshots = []
    for (const width of [519, 1600]) {
      await page.evaluate(({ target, width }) => {
        document.activeElement.blur()
        window.__contrast.setTargetKind(target)
        window.__contrast.setCurved(false)
        window.__contrast.setTab('utilities')
        window.__contrast.setWidth(width)
      }, { target, width })
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      const measures = await page.evaluate(() => [...document.querySelectorAll(
        '[data-ribbon-group="position"] input[type="number"], [data-ribbon-group="layout"] input[type="number"]',
      )].map(input => {
        const css = getComputedStyle(input)
        const context = document.createElement('canvas').getContext('2d')
        context.font = css.font
        const ink = Math.max(...[input.min, input.max].map(value => context.measureText(Number(value).toFixed(2)).width))
        const rect = input.getBoundingClientRect()
        const card = input.closest('[data-ribbon-group]').getBoundingClientRect()
        return { width: rect.width, ink, room: input.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight) - 16,
          inside: rect.right <= card.right + 0.1 }
      }))
      assert.ok(measures.length >= 3, JSON.stringify({ target, measures }))
      assert.ok(measures.every(row => row.inside && row.room >= row.ink), JSON.stringify({ target, width, measures }))
      snapshots.push(measures.map(row => row.width))
    }
    assert.deepEqual(snapshots[0], snapshots[1])
  }
})


test('remaining catalog labels and action boundaries fit across the logical-width batch', async () => {
  const issues = []
  let optionCount = 0
  const targets = ['disc-straight', 'disc-curved', 'case-cover', 'case-tray', 'case-cover-list', 'case-tray-list', 'case-left-spine', 'case-right-spine']
  for (const width of [319, 420, 519, 680, 1200, 1600]) {
    for (const target of targets) {
      for (const tab of ['presets', 'text', 'art', 'utilities', 'html']) {
        await page.evaluate(({ target, tab, width }) => {
          document.activeElement.blur()
          window.__contrast.setTargetKind(target)
          window.__contrast.setCurved(target === 'disc-curved')
          window.__contrast.setTab(tab)
          window.__contrast.setWidth(width)
        }, { target, tab, width })
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
        const report = await page.evaluate(() => {
          const host = document.querySelector('.contextual-text-ribbon-host').getBoundingClientRect()
          const previewLabel = document.querySelector('.preview-pane-label').getBoundingClientRect()
          const row = document.querySelector('.contextual-text-ribbon-control-row')
          const actions = document.querySelector('.contextual-text-ribbon-actions')?.getBoundingClientRect()
          const rowBox = row.getBoundingClientRect()
          // Points shows the selected value in its adjacent text input; the
          // intentionally transparent native select is only a popup trigger.
          const fields = [...row.querySelectorAll('select:not(.contextual-text-ribbon-point-size-presets)')]
            .filter(select => select.getBoundingClientRect().width)
          const canvas = document.createElement('canvas').getContext('2d')
          const clipped = []
          for (const field of fields) {
            const style = getComputedStyle(field)
            canvas.font = style.font
            if ('letterSpacing' in canvas) canvas.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing
            const space = field.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
            const card = field.closest('[data-ribbon-group]')?.dataset.ribbonGroup
            for (const option of field.options) {
              const label = option.label.trim()
              const ink = canvas.measureText(label).width
              if (label && (ink > space + 1 || style.color === 'rgba(0, 0, 0, 0)' || style.color === 'transparent')) {
                clipped.push({ card, label, space: Math.round(space), ink: Math.round(ink) })
              }
            }
          }
          return { total: fields.reduce((count, field) => count + field.options.length, 0),
            clipped, crossesLabel: host.left < previewLabel.right - 1,
            crossesActions: Boolean(actions && rowBox.right > actions.left + 1) }
        })
        optionCount += report.total
        if (report.crossesLabel || report.crossesActions || report.clipped.length) issues.push({ width, target, tab, ...report })
      }
    }
  }
  assert.ok(optionCount >= 900, 'The batch must exercise the production option catalogs')
  const failuresByCard = Object.fromEntries(issues
    .flatMap(issue => issue.clipped)
    .reduce((counts, failure) => counts.set(failure.card, (counts.get(failure.card) ?? 0) + 1), new Map()))
  assert.equal(issues.length, 0, JSON.stringify({ optionCount, affectedJourneys: issues.length,
    labelCrossings: issues.filter(issue => issue.crossesLabel).length,
    actionCrossings: issues.filter(issue => issue.crossesActions).length,
    failuresByCard, examples: issues.slice(0, 8) }))
})


test('point preset popup trigger commits through the visible number field', async () => {
  await page.evaluate(() => {
    document.activeElement.blur()
    window.__contrast.setTargetKind('synthetic')
    window.__contrast.setTab('text')
    window.__contrast.setWidth(519)
  })
  const popup = page.locator('.contextual-text-ribbon-point-size-presets')
  const readout = page.locator('[data-smoke-id="inline-text-number-font-size"]')
  for (const value of ['12', '48']) {
    await popup.selectOption(value)
    await page.getByRole('button', { name: 'Done', exact: true }).focus()
    assert.equal(await readout.inputValue(), value)
    assert.equal(await readout.evaluate(node => getComputedStyle(node).color === 'rgba(0, 0, 0, 0)'), false)
  }
})

test('Case paragraph selects stay separate and reachable inside the existing card', async () => {
  for (const width of [519, 1200, 1600]) {
    await page.evaluate(size => {
      window.__contrast.setTargetKind('case-tray')
      window.__contrast.setWidth(size)
      window.__contrast.setTab('text')
    }, width)
    const alignment = page.getByRole('combobox', { name: /^align$/i })
    const gap = page.getByRole('combobox', { name: 'Gap between paragraphs (pt)' })
    await alignment.focus({ timeout: 4000 })
    await page.keyboard.press('Tab')
    assert.ok(await gap.evaluate(el => document.activeElement === el))
    const first = await alignment.boundingBox(), second = await gap.boundingBox()
    assert.ok(first.y + first.height <= second.y)
    assert.equal(first.width, second.width)
    assert.ok(await gap.evaluate(el => {
      const group = el.closest('[data-ribbon-group]').getBoundingClientRect()
      const rect = el.getBoundingClientRect()
      return rect.bottom <= group.bottom + 1 && rect.right <= group.right + 1
    }))
  }
})

test('CSS and Canvas use matching advances with missing primary families', async () => {
  const results = await page.evaluate(() => {
    const ctx = document.createElement('canvas').getContext('2d')
    const span = document.createElement('span')
    span.style.cssText = 'position:absolute;white-space:pre;font:32px serif;letter-spacing:normal'
    span.textContent = 'Field Notes 037'
    document.body.appendChild(span)
    const rows = window.__contrast.fonts.map(({ cssFamily, canvasFamily, label }) => {
      const missing = '"SBLS unavailable test face", '
      span.style.fontFamily = missing + cssFamily
      ctx.font = '32px ' + missing + canvasFamily
      const fallback = ctx.measureText(span.textContent).width
      ctx.font = '32px ' + canvasFamily
      return { label, fallback, canvas: ctx.measureText(span.textContent).width, css: span.getBoundingClientRect().width }
    })
    span.remove()
    return rows
  })
  assert.ok(results.length >= 11)
  for (const row of results) {
    assert.equal(row.fallback, row.canvas, row.label)
    assert.ok(Math.abs(row.css - row.canvas) < 1, JSON.stringify(row))
  }
})

test('Artwork palette stays in its card, drops stale work and leaves manual colors usable', async () => {
  const fixture = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 4
    canvas.height = 1
    const ctx = canvas.getContext('2d')
    for (const [x, color] of ['#102030', '#ababab', '#ee4911', '#faf0ef'].entries()) {
      ctx.fillStyle = color
      ctx.fillRect(x, 0, 1, 1)
    }
    const value = { scope: 'A', images: [
      { label: 'Background', url: canvas.toDataURL() },
      { label: 'Title art', url: 'https://example.invalid/blocked.png' },
    ] }
    const api = window.__contrast
    api.setTab('art')
    api.setExpanded(true)
    api.setEnabled(true)
    api.setTargetKind('synthetic')
    api.setArtwork(value)
    api.calls.length = 0
    return value
  })
  const group = page.locator('[data-ribbon-group="artwork-colors"]')
  const source = group.getByLabel('Sample colors from artwork')
  const target = group.getByLabel('Apply swatch to')
  await source.selectOption('Background')
  await group.getByRole('button', { name: 'Apply Vivid #ee4911 to Text' }).waitFor()
  assert.equal(await group.getByRole('button').count(), 4)
  for (const width of [519, 1200, 1600]) {
    await page.evaluate(w => window.__contrast.setWidth(w), width)
    await page.waitForFunction(w => Math.abs(document.querySelector('.contextual-text-ribbon-host').getBoundingClientRect().width - w) < 2, width)
    await source.focus()
    await source.press('Tab')
    assert.ok(await target.evaluate(node => document.activeElement === node))
    await group.scrollIntoViewIfNeeded()
    assert.deepEqual(await group.evaluate(root => {
      const card = root.getBoundingClientRect()
      return Array.from(root.querySelectorAll('select, button')).filter(el => {
        const box = el.getBoundingClientRect()
        return box.top < card.top || box.left < card.left || box.bottom > card.bottom ||
          box.right > card.right || box.height < 24 || el.scrollWidth > el.clientWidth + 1
      }).map(el => el.getAttribute('aria-label'))
    }), [])
  }
  await target.selectOption('Backplate')
  await group.getByRole('button', { name: /Apply Dark .* to Backplate/ }).click()
  await target.selectOption('Border')
  await group.getByRole('button', { name: /Apply Light .* to Border/ }).click()
  assert.deepEqual(await page.evaluate(() => window.__calls), [{ fill: '#102030' }, { border: '#faf0ef' }])
  await page.evaluate(() => window.__contrast.setEnabled(false))
  await target.locator('option').filter({ hasText: 'Border' }).waitFor({ state: 'detached' })
  assert.ok(await group.getByRole('button').first().isDisabled())
  await source.selectOption('Title art')
  await group.getByText(/No colors available/).waitFor()
  assert.equal(await group.getByRole('button').count(), 0)
  const manual = page.locator('[data-ribbon-group="text-color"] input[type="color"]')
  await manual.fill('#445566')
  await page.waitForFunction(() => document.querySelector('[data-ribbon-group="text-color"] input').value === '#445566')
  await page.evaluate(() => {
    const original = CanvasRenderingContext2D.prototype.getImageData
    window.restorePixels = () => { CanvasRenderingContext2D.prototype.getImageData = original }
    CanvasRenderingContext2D.prototype.getImageData = () => { throw new DOMException('Tainted canvas', 'SecurityError') }
  })
  await source.selectOption('Background')
  await group.getByText(/No colors available/).waitFor()
  await page.evaluate(() => {
    window.restorePixels()
    const NativeImage = window.Image
    window.Image = class extends NativeImage {
      set src(url) {
        window.releasePalette = () => { super.src = url }
      }
    }
    window.restoreImage = () => { window.Image = NativeImage }
  })
  await source.selectOption('')
  await source.selectOption('Background')
  await page.waitForFunction(() => !!window.releasePalette)
  await page.evaluate(value => window.__contrast.setArtwork({ ...value, scope: 'B' }), fixture)
  await group.getByText('Choose artwork to see colors').waitFor()
  await page.evaluate(() => { window.restoreImage(); window.releasePalette() })
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  assert.equal(await source.inputValue(), '')
  assert.equal(await group.getByRole('button').count(), 0)
  assert.deepEqual(await page.evaluate(() => window.__calls), [{ fill: '#102030' }, { border: '#faf0ef' }])
})
