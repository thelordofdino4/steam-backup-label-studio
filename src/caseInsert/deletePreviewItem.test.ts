import test from 'node:test'
import assert from 'node:assert/strict'
import { caseDeleteCommand, type CaseDeleteOwners } from './deletePreviewItem.ts'
import { createDefaultProjectJewelCaseState } from './defaults.ts'

for (const mirrored of [true, false]) {
  test('Delete from the right spine uses the existing title owner once, mirrored ' + mirrored, () => {
    const state = createDefaultProjectJewelCaseState('Fixture')
    state.spine.mirrored = mirrored
    for (const side of ['left', 'right'] as const) {
      state.spine[side].title = { ...state.spine[side].title, value: 'Fixture', enabled: true }
    }
    let edits = 0
    const owners: CaseDeleteOwners = {
      editTemplateArtwork: () => assert.fail(), editTemplateTextContent: () => assert.fail(),
      editSpineArtwork: () => assert.fail(),
      editSpineText(target, update) {
        edits++
        assert.equal(target.side, 'right')
        const next = typeof update === 'function' ? update(state) : update
        assert.equal(next.spine.right.title.enabled, false)
        assert.equal(next.spine.right.title.value, '')
        assert.equal(next.spine.left.title.value, mirrored ? '' : 'Fixture')
        assert.equal(next.templates, state.templates)
      },
    }
    const remove = caseDeleteCommand(owners, state, 'right', 'case:spine:right:title')
    assert.ok(remove)
    remove()
    assert.equal(edits, 1)
    assert.equal(state.spine.right.title.value, 'Fixture')
    assert.equal(caseDeleteCommand(owners, state, 'left', 'case:spine:right:title'), undefined)
  })
}
