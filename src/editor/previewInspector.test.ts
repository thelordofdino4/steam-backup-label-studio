import assert from 'node:assert/strict'
import test from 'node:test'
import { createDefaultCaseInsertImageSlot, createDefaultProjectJewelCaseState } from '../caseInsert/defaults.ts'
import { addAdditionalArtworkElement } from '../project/projectAdditionalArtwork.ts'
import { createDefaultProjectTitleArtwork } from '../project/projectTitleArtwork.ts'
import { createPreviewEditableElementId } from './previewEditableRegistry.ts'
import { caseInspector, discInspector } from './previewInspector.ts'

test('Disc preview inspector identifies same-label items by whole ID and drops removed artwork', () => {
  const group = addAdditionalArtworkElement(addAdditionalArtworkElement({ enabled: true, elements: [] }))
  group.elements = group.elements.map((item, index) => ({
    ...item, layout: { ...item.layout, enabled: true }, id: 'art:repeat:' + index, label: 'Photo', imageDataUrl: 'data:image/png;base64,AA==',
  }))
  const id = createPreviewEditableElementId('disc', 'additional-artwork', 'art:repeat:1')
  const resolve = discInspector(createDefaultProjectTitleArtwork(), group, false)
  assert.equal(resolve(id), 'Disc › Artwork 2 · Photo')
  group.elements.reverse()
  assert.equal(resolve(id), 'Disc › Artwork 1 · Photo')
  group.enabled = false
  assert.equal(resolve(id), null)
  group.enabled = true
  group.elements.shift()
  assert.equal(resolve(id), null)
})

test('Case preview inspector scopes repeated artwork to the sheet, group and live slot', () => {
  const state = createDefaultProjectJewelCaseState()
  const sheet = state.templates.tray
  sheet.additionalArtworkEnabled = true
  sheet.artworkSlots = ['slot', 'slot:2'].map(id => ({
    ...createDefaultCaseInsertImageSlot(id, 'Scene'), enabled: true, imageDataUrl: 'data:image/png;base64,AA==',
  }))
  const id = createPreviewEditableElementId('case', 'tray', 'artworkSlots', 'slot:2')
  const resolve = caseInspector('tray', state)
  assert.equal(caseInspector('cover', state)(id), null)
  assert.equal(resolve(createPreviewEditableElementId('case', 'tray', 'logoSlots', 'slot:2')), null)
  assert.equal(resolve(id), 'Back › Screenshot 2 · Scene')
  sheet.artworkSlots[1].enabled = false
  assert.equal(resolve(id), null)
  sheet.artworkSlots[1].enabled = true
  sheet.artworkSlots[1].imageDataUrl = null
  assert.equal(resolve(id), null)
})
