import assert from 'node:assert/strict'
import test from 'node:test'
import { createDefaultCaseInsertImageSlot, createDefaultProjectJewelCaseState } from '../caseInsert/defaults.ts'
import { addAdditionalArtworkElement } from '../project/projectAdditionalArtwork.ts'
import { createDefaultProjectTitleArtwork } from '../project/projectTitleArtwork.ts'
import { createPreviewEditableElementId } from './previewEditableRegistry.ts'
import { caseInspector, discInspector, type CaseInspectorOwner, type DiscInspectorOwner } from './previewInspector.ts'

test('Disc preview inspector routes same-label items by whole ID and drops removed artwork', () => {
  const calls: unknown[][] = []
  const group = addAdditionalArtworkElement(addAdditionalArtworkElement({ enabled: true, elements: [] }))
  group.elements = group.elements.map((item, index) => ({
    ...item, id: 'art:repeat:' + index, label: 'Photo', imageDataUrl: 'data:image/png;base64,AA==',
  }))
  const owner: DiscInspectorOwner = {
    projectTitleArtwork: createDefaultProjectTitleArtwork(),
    projectAdditionalArtwork: group,
    handleAdditionalArtworkLayoutChange: (...args) => { calls.push(args) },
    handleResetAdditionalArtworkElementLayout: (...args) => { calls.push(args) },
    handleTitleArtworkLayoutChange: () => assert.fail('not a title'),
    handleResetTitleArtworkLayout: () => assert.fail('not a title'),
  }
  const id = createPreviewEditableElementId('disc', 'additional-artwork', 'art:repeat:1')
  const resolve = discInspector(owner, null)
  assert.equal(resolve(id)?.breadcrumb, 'Disc › Artwork 2 · Photo')
  group.elements.reverse()
  assert.equal(resolve(id)?.breadcrumb, 'Disc › Artwork 1 · Photo')
  resolve(id)?.setVisible(false)
  resolve(id)?.reset?.()
  assert.deepEqual(calls, [['art:repeat:1', 'enabled', false], ['art:repeat:1']])
  group.enabled = false
  assert.equal(resolve(id), null)
  group.enabled = true
  group.elements.shift()
  assert.equal(resolve(id), null)
})

test('Case preview inspector scopes repeated artwork to the sheet, group and live slot', () => {
  const calls: unknown[][] = []
  const state = createDefaultProjectJewelCaseState()
  const owner: CaseInspectorOwner = {
    handleGroupedImageSlotEnabledChange: (...args) => { calls.push(args) },
    handleResetGroupedImageSlotLayout: (...args) => { calls.push(args) },
    handleImageSlotEnabledChange: () => assert.fail('not a primary image'),
    handleResetImageSlotLayout: () => assert.fail('not a primary image'),
  }
  const sheet = state.templates.tray
  sheet.additionalArtworkEnabled = true
  sheet.artworkSlots = ['slot', 'slot:2'].map(id => ({
    ...createDefaultCaseInsertImageSlot(id, 'Scene'), imageDataUrl: 'data:image/png;base64,AA==',
  }))
  const id = createPreviewEditableElementId('case', 'tray', 'artworkSlots', 'slot:2')
  const resolve = caseInspector('tray', state, owner)
  assert.equal(caseInspector('cover', state, owner)(id), null)
  assert.equal(resolve(createPreviewEditableElementId('case', 'tray', 'logoSlots', 'slot:2')), null)
  assert.equal(resolve(id)?.breadcrumb, 'Back › Screenshot 2 · Scene')
  assert.equal(resolve(id)?.visible, false)
  resolve(id)?.setVisible(true)
  resolve(id)?.reset?.()
  assert.deepEqual(calls, [['tray', 'artworkSlots', 'slot:2', true], ['tray', 'artworkSlots', 'slot:2']])
  sheet.artworkSlots[1].imageDataUrl = null
  assert.equal(resolve(id), null)
})
