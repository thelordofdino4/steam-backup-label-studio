import assert from 'node:assert/strict'
import test from 'node:test'
import { canQuickAddArtwork, caseQuickSurfaces, discSettingsTarget, noteCommandLabel } from './previewQuickActions.ts'
import { createJewelCasePreviewLayout } from '../layout/caseInsertPreviewLayout.ts'
import { addAdditionalArtworkElement, createDefaultProjectAdditionalArtwork } from '../project/projectAdditionalArtwork.ts'

test('preview quick menu distinguishes empty, hidden and editable content', () => {
  assert.equal(noteCommandLabel(false, ''), 'Add text')
  assert.equal(noteCommandLabel(false, 'Existing'), 'Show custom note')
  assert.equal(noteCommandLabel(true, 'Existing'), 'Edit custom note')
  assert.equal(canQuickAddArtwork(false, 0), true)
  assert.equal(canQuickAddArtwork(false, 2), false)
  assert.equal(canQuickAddArtwork(true, 2), true)
  const group = addAdditionalArtworkElement(createDefaultProjectAdditionalArtwork())
  group.elements[0].id = 'one:two'
  assert.equal(discSettingsTarget('disc:additional-artwork:one', group), undefined)
  assert.deepEqual(discSettingsTarget('disc:additional-artwork:one:two', group), {
    roleId: 'additional-artwork', focusTarget: 'disc:additional-artwork:item-enable', elementId: 'one:two',
  })
  assert.equal(discSettingsTarget(undefined, group), undefined)
})

test('preview quick menu uses real sheet regions and preserves the clicked owner across a fold', () => {
  const layout = createJewelCasePreviewLayout('jewelCase', 'back')
  const hit = { x: .015, y: .5, keyboard: false }
  assert.deepEqual(caseQuickSurfaces(hit, 'cover', layout, false, false), ['cover'])
  assert.deepEqual(caseQuickSurfaces(hit, 'tray', layout, false, false), ['left'])
  assert.deepEqual(caseQuickSurfaces({ ...hit, id: 'case:tray:background' }, 'tray', layout, false, false), ['tray'])
  assert.deepEqual(caseQuickSurfaces({ ...hit, id: 'case:spine:right:title' }, 'tray', layout, true, false), ['right'])
  const key = { ...hit, keyboard: true }
  assert.deepEqual(caseQuickSurfaces(key, 'tray', layout, true, false), ['left', 'right'])
  assert.deepEqual(caseQuickSurfaces(key, 'tray', layout, true, true), ['left'])
  assert.deepEqual(caseQuickSurfaces(key, 'tray', { ...layout, regions: [] }, true, false), ['tray'])
})
