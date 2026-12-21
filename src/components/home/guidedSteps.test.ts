import assert from 'node:assert/strict'
import test from 'node:test'
import { getEditorNavigationShellRoleSections } from '../../editor/editorNavigationShell.ts'
import { guidedSteps } from './guidedSteps.ts'

for (const kind of ['disc', 'caseInsert'] as const) {
  test(`Guided Start covers each ${kind} role once on the right sheet before review`, () => {
    const steps = guidedSteps(kind)
    assert.deepEqual(steps[0].panels, ['game'])
    assert.deepEqual(steps.at(-2)?.panels, ['template', 'layoutPresets'])
    assert.equal(steps.at(-1)?.review, true)
    assert.equal(steps.filter(step => step.review).length, 1)
    for (const surface of ['disc-label', 'front', 'back', 'spine'] as const) {
      if ((surface === 'disc-label') !== (kind === 'disc')) continue
      const panels = steps.filter(step =>
        (step.surface ?? (kind === 'disc' ? 'disc-label' : 'front')) === surface)
        .flatMap(step => step.panels)
        .filter(id => !['game', 'template', 'layoutPresets', 'branding'].includes(id))
      assert.deepEqual(panels.sort(), getEditorNavigationShellRoleSections(surface).map(row => row.id).sort())
    }
  })
}
