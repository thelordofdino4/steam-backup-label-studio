import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const panelSource = await readFile(
  new URL('./CaseInsertLayoutPresetsPanel.tsx', import.meta.url),
  'utf8',
)
const shellSource = await readFile(
  new URL('./CaseInsertEditorShell.tsx', import.meta.url),
  'utf8',
)
test('one independent EditorPanel registers the exact Case workflow destination', () => {
  assert.equal((panelSource.match(/<EditorPanel/g) ?? []).length, 1)
  assert.match(panelSource, /title="Case Layout Presets"/)
  assert.match(panelSource, /workflowId: 'workflow\.case-layout-presets'/)
  assert.match(panelSource, /ownerId: 'owner\.case-layout-presets'/)
  assert.match(panelSource, /controlId: 'control\.case-layout-presets\.selector'/)
  assert.match(
    shellSource,
    /<WorkflowPresentationOutlet[\s\S]*workflowId="workflow\.case-layout-presets"[\s\S]*<CaseInsertLayoutPresetsPanel/,
  )
  assert.equal(
    (shellSource.match(/workflowId="workflow\.case-layout-presets"/g) ?? [])
      .length,
    1,
  )
})

test('the workflow has one Apply action and an unselected preset chooser', () => {
  assert.match(panelSource, /Choose a preset/)
  assert.equal((panelSource.match(/>Apply<\/button>/g) ?? []).length, 1)
  assert.match(panelSource, />Apply<\/button>/)
})
