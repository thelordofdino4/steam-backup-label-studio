import test from 'node:test'
import assert from 'node:assert/strict'
import { createApplicationLifecycleCompositionRoot } from './applicationLifecycleCompositionRoot.ts'
import { createNewProjectSession } from './projectSession.ts'
import { createBlankDiscSavedProject } from '../project/blankDiscProject.ts'
import { createBlankJewelCaseSavedProject } from '../project/caseInsertProjectAdapters.ts'

test('only Apply is registered and it is unavailable on Disc or with no active Case', async () => {
  for (const initialState of [undefined,createNewProjectSession({sessionId:'disc',project:createBlankDiscSavedProject()})]) {
    const root=createApplicationLifecycleCompositionRoot({initialState})
    assert.deepEqual(root.listRegisteredCommandIds().filter(id=>id.startsWith('case.layoutPreset.')),['case.layoutPreset.apply'])
    assert.equal((await root.dispatch('case.layoutPreset.apply',{})).disposition,'not-executed')
  }
})

test('stale, malformed and old review receipts cannot install a document', async () => {
  const root=createApplicationLifecycleCompositionRoot({initialState:createNewProjectSession({
    sessionId:'case',project:createBlankJewelCaseSavedProject('Archive'),
  })})
  const before=root.getStateSnapshot()
  for (const input of [null, {operation:'detach'}, {sessionId:'retired',expectedRevision:0,preset:{id:'x',revision:1}},
    {sessionId:'case',expectedRevision:7,preset:{id:'x',revision:1}}]) {
    const result=await root.dispatch('case.layoutPreset.apply',input)
    assert.equal(result.disposition==='executed' && result.result.status,'failure')
    assert.equal(root.getStateSnapshot(),before)
  }
})
