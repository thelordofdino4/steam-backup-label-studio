import assert from 'node:assert/strict'
import test from 'node:test'
import { createApplicationLifecycleCompositionRoot } from '../lifecycle/applicationLifecycleCompositionRoot.ts'
import { createLoadedProjectSession } from '../lifecycle/projectSession.ts'
import { resolveArchiveCode } from '../layout/caseArchiveCode.ts'
import { createBlankJewelCaseSavedProject, normalizeSavedCaseInsertProject } from '../project/caseInsertProjectAdapters.ts'
import { archivePayload, archiveVisibilityChange, DEFAULT_ARCHIVE_CODE, readArchiveCode } from './archiveCode.ts'
import { getCaseInsertGuideLineWidth } from './guideStyles.ts'
import { createCaseInsertPngExportLayout } from './exportLayout.ts'
import { validateCapturedCasePresetAggregate } from './presetAggregateIdentity.ts'

const qr = { ...DEFAULT_ARCHIVE_CODE, mode: 'qr' } as const
const scanner = { ...qr, mode: 'scanner' } as const
const custom = { ...scanner, source: 'archive', archiveId: 'Jp-0007' } as const

test('only an absent legacy App ID can inherit the imported ID for a Case archive code', () => {
  const blank = createBlankJewelCaseSavedProject()
  const game = { ...blank.game, selectedSteamGame: { appId: 620 } }
  const load = (metadata: unknown) => normalizeSavedCaseInsertProject({ ...blank, game, metadata })
  assert.equal(load({}).caseInsert.templates.tray.archiveCode, undefined)
  assert.equal(load({}).metadata?.steamAppId, '620')
  for (const steamAppId of [null, false, 620, ' 620', '620 ', '0', '002', '4e6', '', '-1', '4294967296']) {
    const id = load({ steamAppId }).metadata!.steamAppId
    assert.ok(archivePayload(qr, id)?.warning)
    assert.ok(archivePayload(scanner, id)?.warning)
  }
  const id = load({ steamAppId: '400' }).metadata!.steamAppId
  assert.equal(archivePayload(qr, id)?.value, 'https://store.steampowered.com/app/400/')
  assert.equal(archivePayload(scanner, id)?.value, '400')
  assert.equal(archivePayload(custom, id)?.value, custom.archiveId)
  assert.equal(archivePayload({ ...custom, mode: 'qr' }, id)?.value, 'https://store.steampowered.com/app/400/')
  for (const archiveId of ['', ' ', 'id 7', 'x\n', 'A'.repeat(25), '\u00e9']) {
    assert.ok(archivePayload({ ...custom, archiveId }, id)?.warning)
  }
})

test('Show archive code restores the exact style independently of the retained Scanner source', () => {
  const legacy = readArchiveCode(DEFAULT_ARCHIVE_CODE)!
  assert.equal(archiveVisibilityChange(legacy, true).mode, 'qr')
  for (const choice of [qr, scanner, custom, { ...custom, mode: 'qr' } as const]) {
    const visible = { ...choice, x: 17.2, y: 53.1 }
    const hidden = readArchiveCode({ ...visible, ...archiveVisibilityChange(visible, false) })!
    assert.equal(hidden.mode, 'off')
    assert.equal(hidden.hiddenStyle, choice.mode)
    assert.equal(archivePayload(hidden, '620'), null)
    const saved = readArchiveCode(JSON.parse(JSON.stringify(hidden)))!
    assert.deepEqual(readArchiveCode({ ...saved, ...archiveVisibilityChange(saved, true) }), visible)
  }
  assert.deepEqual(readArchiveCode({ ...legacy, hiddenStyle: 'invalid' }), legacy)
})

test('archive quiet zones, extremes and deterministic sizing stay inside the safe Back Panel', () => {
  const { caseInsert } = createBlankJewelCaseSavedProject()
  assert.equal(resolveArchiveCode(qr, '620', createCaseInsertPngExportLayout(caseInsert, 'cover')), null)
  for (const dpi of [300, 600]) {
    const layout = createCaseInsertPngExportLayout(caseInsert, 'tray', { dpi })
    const safe = layout.regions.find(region => region.regionId === 'backPanelSafe')!.bounds
    for (const mode of [qr, scanner, { ...custom, archiveId: 'a'.repeat(24) }]) {
      for (const position of [0, 100]) {
        const code = { ...mode, x: position, y: position }
        const result = resolveArchiveCode(code, '4294967295', layout)
        assert.ok(result && 'symbol' in result)
        assert.deepEqual(resolveArchiveCode(code, '4294967295', layout), result)
        const { ink, paper } = result.symbol
        const stroke = getCaseInsertGuideLineWidth(layout)
        assert.ok(paper.x >= safe.x + stroke && paper.y >= safe.y + stroke)
        assert.ok(paper.x + paper.width <= safe.x + safe.width - stroke)
        assert.ok(paper.y + paper.height <= safe.y + safe.height - stroke)
        const pitch = Math.min(...ink.map(rect => rect.width))
        const padding = pitch * (code.mode === 'qr' ? 4 : 10)
        assert.ok(pitch >= 3)
        for (const rect of ink) {
          assert.ok(rect.x >= paper.x + padding && rect.x + rect.width <= paper.x + paper.width - padding)
          assert.ok(rect.y > paper.y && rect.y + rect.height < paper.y + paper.height)
        }
      }
    }
  }
})

test('Case archive changes are checked Tray-only edits and survive normalization while off', () => {
  const project = createBlankJewelCaseSavedProject()
  const root = createApplicationLifecycleCompositionRoot({
    initialState: createLoadedProjectSession({ sessionId: 'archive', currentPath: 'archive.sbls',
      persistenceFormat: 'sbls-package-v1', project }), caseHistoryLimit: 4,
  })
  const read = () => {
    const session = root.getLifecycleState().activeSession
    assert.ok(session?.kind === 'caseInsert')
    return session
  }
  const before = read()
  const basis = { sessionId: before.id, expectedRevision: before.revision }
  assert.equal(root.commitCaseArchiveCode({ ...basis, code: DEFAULT_ARCHIVE_CODE }), 'no-op')
  assert.equal(root.commitCaseArchiveCode({ ...basis, code: { ...custom, x: NaN } }), 'invalid')
  assert.equal(root.commitCaseArchiveCode({ ...basis, code: custom }), 'committed')
  assert.equal(root.commitCaseArchiveCode({ ...basis, code: qr }), 'stale')
  assert.equal(root.getStateSnapshot().caseHistory?.past.length, 1)
  const after = read()
  assert.ok(validateCapturedCasePresetAggregate(after.project).ok)
  assert.equal(after.project.caseInsert.templates.cover, before.project.caseInsert.templates.cover)
  assert.equal(after.project.caseInsert.spine, before.project.caseInsert.spine)
  const code = { ...custom, mode: 'off', hiddenStyle: 'scanner', x: 30 } as const
  assert.equal(root.commitCaseArchiveCode({ ...basis, expectedRevision: after.revision, code }), 'committed')
  const reopened = normalizeSavedCaseInsertProject(JSON.parse(JSON.stringify(read().project)))
  assert.deepEqual(reopened.caseInsert.templates.tray.archiveCode, code)
  assert.equal(resolveArchiveCode(code, '620', createCaseInsertPngExportLayout(reopened.caseInsert, 'tray')), null)
})
