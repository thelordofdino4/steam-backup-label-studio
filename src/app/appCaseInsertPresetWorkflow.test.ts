import test from 'node:test'
import assert from 'node:assert/strict'
import { createBlankJewelCaseSavedProject } from '../project/caseInsertProjectAdapters.ts'
import { createNewProjectSession } from '../lifecycle/projectSession.ts'
import { createApplicationLifecycleCompositionRoot } from '../lifecycle/applicationLifecycleCompositionRoot.ts'
import { CASE_INSERT_PRESET_CATALOG } from '../presets/caseInsertPresetCatalog.ts'
import { casePresetControls } from './appCaseInsertPresetWorkflow.ts'

test('an unavailable exact revision returns an actionable failure and preserves document and history', async () => {
  const root = createApplicationLifecycleCompositionRoot({initialState:createNewProjectSession({
    sessionId:'on-case', project:createBlankJewelCaseSavedProject('Archive'),
  }),caseHistoryLimit:10})
  const before = root.getStateSnapshot()
  const feedback: unknown[] = []
  const controls = casePresetControls(root, result => feedback.push(result))
  const result = await controls.apply({id:CASE_INSERT_PRESET_CATALOG.list()[0].id, revision:99})
  assert.equal(result.status,'blocked')
  if (result.status === 'blocked') assert.match(result.message,/revision is unavailable/)
  assert.equal(root.getStateSnapshot(),before)
  assert.equal(feedback.length,1)
})
