import assert from 'node:assert/strict'
import test from 'node:test'
import { createDefaultCaseInsertImageSlot, createDefaultProjectJewelCaseState } from '../../caseInsert/defaults.ts'
import { casePreviewSettings } from './casePreviewSettings.ts'

const image = (id: string) => createDefaultCaseInsertImageSlot(id, 'Same label', { enabled: true })

test('preview Settings rejects unsupported or replaced targets and resolves repeated cards by stable ID', () => {
  const state = createDefaultProjectJewelCaseState()
  const tray = state.templates.tray
  tray.artworkSlots = [image('one'), image('one:two')]
  tray.additionalArtworkEnabled = true
  const target = 'case:tray:artworkSlots:one:two'
  const match = () => casePreviewSettings(state, 'tray', target)
  assert.equal(match(), 'tray-artworkSlots-one:two-2-upload-label')
  tray.artworkSlots.reverse()
  assert.equal(match(), 'tray-artworkSlots-one:two-1-upload-label')
  tray.additionalArtworkEnabled = false
  assert.equal(match(), undefined)
  tray.additionalArtworkEnabled = true
  tray.artworkSlots[0].enabled = false
  assert.equal(match(), undefined)
  tray.artworkSlots.shift()
  assert.equal(match(), undefined)
  assert.equal(casePreviewSettings(state, 'cover', target), undefined)
  assert.equal(casePreviewSettings(state, 'tray', 'case:tray:unknown'), undefined)
  assert.equal(casePreviewSettings(createDefaultProjectJewelCaseState(), 'tray', target), undefined)
})

test('preview Settings maps repeated marks, logos and spine artwork to the actual editing side', () => {
  const state = createDefaultProjectJewelCaseState()
  for (const side of ['left', 'right'] as const) {
    const owner = state.spine[side]
    owner.additionalArtworkEnabled = true
    for (const group of ['markSlots', 'logoSlots', 'artworkSlots'] as const)
      owner[group] = [image(side + '-spine-1'), image(side + '-spine-2')]
  }
  for (const mirrored of [true, false]) {
    state.spine.mirrored = mirrored
    const side = mirrored ? 'left' : 'right'
    for (const group of ['markSlots', 'logoSlots'] as const)
      assert.equal(casePreviewSettings(state, 'right', 'case:spine:right:' + group + ':right-spine-2'),
        'case-settings:' + side + ':' + group + ':' + side + '-spine-2')
    assert.equal(casePreviewSettings(state, 'right', 'case:spine:right:artworkSlots:right-spine-2'),
      side + '-spine-artwork-' + side + '-spine-2-2-upload-label')
  }
})
