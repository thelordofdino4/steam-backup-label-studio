import assert from 'node:assert/strict'
import test from 'node:test'
import { createDefaultCaseInsertImageSlot } from '../caseInsert/defaults.ts'
import { createApplicationLifecycleCompositionRoot } from '../lifecycle/applicationLifecycleCompositionRoot.ts'
import { createNewProjectSession } from '../lifecycle/projectSession.ts'
import { createBlankJewelCaseSavedProject } from '../project/caseInsertProjectAdapters.ts'
import { createEmbeddedProjectImageAssetProvenance } from '../project/projectAssetStatus.ts'
import type { ProjectCaseInsertReservedArtworkViewport } from '../project/projectTypes.ts'
import { JEWEL_CASE_ESSENTIALS_CASE_PRESET_ID as id } from '../presets/builtins/jewelCaseEssentialsCasePreset.ts'
import { casePresetControls } from './appCaseInsertPresetWorkflow.ts'

const SAMPLE_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAF/gL+XMRdAAAAAElFTkSuQmCC'

const CUSTOM_ARTWORK_VIEWPORT: ProjectCaseInsertReservedArtworkViewport = {
  kind: 'sbls/case-insert-artwork-viewport',
  formatVersion: 1,
  templateId: 'jewelCase',
  templateRevision: null,
  coordinateBasis: 'backPanelSafe',
  widthPercent: 24,
  heightPercent: 16,
  focalPosition: { xPercent: 43, yPercent: 57 },
  zoom: 1.3,
}

function createRepresentativeProject() {
  const project = createBlankJewelCaseSavedProject('Workflow Essentials')
  const cover = project.caseInsert.templates.cover
  const tray = project.caseInsert.templates.tray
  cover.background.imageDataUrl = SAMPLE_PNG
  cover.background.imageSource =
    createEmbeddedProjectImageAssetProvenance('Front background')
  cover.background.imageSize = { width: 1, height: 1 }
  cover.background.fit = 'contain'
  cover.titleArtwork.imageDataUrl = SAMPLE_PNG
  cover.titleArtwork.imageSource =
    createEmbeddedProjectImageAssetProvenance('Title artwork')
  cover.titleArtwork.imageSize = { width: 1, height: 1 }
  cover.titleArtwork.enabled = false

  const description = tray.textBlocks.find(
    ({ id }) => id === 'tray-description',
  )!
  description.enabled = true
  description.value = 'Rich description'
  description.contentMode = 'html'
  description.htmlSource = '<p><strong>Rich description</strong></p>'
  description.source = 'steam'
  description.align = 'right'
  description.style.color = '#123456'

  tray.additionalArtworkEnabled = true
  tray.artworkSlots = [3, 1, 2].map((slotNumber) => {
    const slot = createDefaultCaseInsertImageSlot(
      `tray-artwork-${slotNumber}`,
      `Renamed screenshot ${4 - slotNumber}`,
      {
        enabled: slotNumber !== 2,
        fit: slotNumber === 1 ? 'cover' : 'contain',
        layout: { x: slotNumber * 9, y: slotNumber * 11, scale: 0.7 },
      },
    )
    slot.imageDataUrl = SAMPLE_PNG
    slot.imageSource = createEmbeddedProjectImageAssetProvenance(slot.label)
    slot.imageSize = { width: 1, height: 1 }
    return slot
  })
  const customArtwork = createDefaultCaseInsertImageSlot(
    'tray-artwork-custom',
    'Untargeted user artwork',
    { enabled: true, layout: { x: 91, y: 9, scale: 0.42 } },
  )
  customArtwork.reservedArtworkViewport =
    structuredClone(CUSTOM_ARTWORK_VIEWPORT)
  tray.artworkSlots.splice(1, 0, customArtwork)
  return project
}


test('Apply and repeat use the same checked Case history and preserve user content by exact object identity', async () => {
  const root = createApplicationLifecycleCompositionRoot({
    initialState: createNewProjectSession({ sessionId: 'portable', project: createRepresentativeProject() }),
    caseHistoryLimit: 10,
  })
  const read = () => {
    const session = root.getLifecycleState().activeSession
    if (session?.kind !== 'caseInsert') throw new Error('Expected Case')
    return session
  }
  const apply = () => casePresetControls(root, () => {}).apply({ id, revision: 2 })
  const before = read()
  const controls = casePresetControls(root, () => {})
  assert.deepEqual(await apply(), { status: 'applied' })
  const applied = read()
  assert.equal(applied.revision, before.revision + 1)
  assert.equal(applied.caseInsertPresetApplication.attachment.status, 'unattached')
  assert.deepEqual(await apply(), { status: 'no-op' })
  assert.equal(read(), applied)
  assert.equal((await controls.apply({ id, revision: 2 })).status, 'blocked')
  assert.equal(read(), applied)
  const rows = applied.project.caseInsert.templates
  const original = before.project.caseInsert.templates
  assert.notDeepEqual(rows.cover.titleArtwork.layout, original.cover.titleArtwork.layout)
  for (const k of ['imageDataUrl','imageSource','imageSize','enabled'] as const)
    assert.deepEqual(rows.cover.titleArtwork[k], original.cover.titleArtwork[k])
  const desc = rows.tray.textBlocks.find(b=>b.id==='tray-description')!
  assert.equal(desc.htmlSource, '<p><strong>Rich description</strong></p>')
  assert.equal(desc.style.color, '#123456')
  assert.deepEqual(rows.tray.artworkSlots.map(s=>s.id), original.tray.artworkSlots.map(s=>s.id))
  for (const slot of rows.tray.artworkSlots) {
    const old = original.tray.artworkSlots.find(s=>s.id===slot.id)!
    if (slot.id === 'tray-artwork-custom') { assert.deepEqual(slot, old); continue }
    assert.equal(slot.reservedArtworkViewport?.widthPercent,26)
    assert.equal(slot.reservedArtworkViewport?.heightPercent,16)
    for (const k of ['label','imageDataUrl','imageSource','imageSize','enabled','frame'] as const)
      assert.deepEqual(slot[k],old[k])
  }
  const history = () => root.getStateSnapshot().caseHistory!
  assert.equal(history().past.length, 1)
  for (const [direction, expected] of [['undo',before],['redo',applied]] as const) {
    assert.equal(root.stepCaseDocumentHistory({ sessionId: before.id, expectedGeneration: root.getStateSnapshot().generation, direction }),'committed')
    assert.deepEqual(read().project, expected.project)
    const s = root.getStateSnapshot()
    if (s.caseSteamProjectionPending) root.acknowledgeCaseSteamProjection({ sessionId: before.id, expectedGeneration:s.generation, document:read().project })
  }
  const old = read()
  const slot = { ...old.project.caseInsert.templates.cover.titleArtwork,
    layout: { ...old.project.caseInsert.templates.cover.titleArtwork.layout, x: 63 } }
  assert.equal(root.commitCasePrimaryArtwork({sessionId:old.id,expectedRevision:old.revision,pane:'cover',key:'titleArtwork',slot}), 'committed')
  assert.equal(read().project.caseInsert.templates.cover.titleArtwork.layout.x, 63)
  assert.deepEqual(await apply(), {status:'applied'})
  assert.deepEqual(read().project.caseInsert,applied.project.caseInsert)
  assert.equal(history().past.length,3)
})

test('rev1 skips absent Tray objects and rev2 reserves exactly three empty slots', async () => {
  const root = createApplicationLifecycleCompositionRoot({initialState:createNewProjectSession({
    sessionId:'blank',project:createBlankJewelCaseSavedProject('Blank'),
  })})
  for (const revision of [1,2]) {
    const result = await casePresetControls(root, () => {}).apply({id,revision})
    assert.equal(result.status,'applied')
    const s=root.getLifecycleState().activeSession
    if(s?.kind!=='caseInsert')throw Error('Expected Case')
    const slots=s.project.caseInsert.templates.tray.artworkSlots
    assert.equal(slots.length,revision===1?0:3)
    for (const [i,slot] of slots.entries()) {
      assert.equal(slot.id,'tray-artwork-'+(i+1))
      assert.equal(slot.enabled,false)
      assert.equal(slot.imageDataUrl,null)
      assert.equal(slot.reservedArtworkViewport?.zoom,1)
    }
  }
})
