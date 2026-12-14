import { normalizeProjectJewelCaseState } from '../caseInsert/normalization.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { createBlankJewelCaseSavedProject } from '../project/caseInsertProjectAdapters.ts'
import { createNewProjectSession } from '../lifecycle/projectSession.ts'
import { createApplicationLifecycleCompositionRoot } from '../lifecycle/applicationLifecycleCompositionRoot.ts'
import { casePresetControls } from './appCaseInsertPresetWorkflow.ts'
import type { NamedCaseLayout } from '../presets/caseUserLayout.ts'
import { isNamedCaseLayout } from '../presets/caseUserPresetLibrary.ts'
import type { ProjectJewelCaseState } from '../project/projectTypes.ts'

function create(name: string, count: number, x: number) {
  const project = createBlankJewelCaseSavedProject(name)
  const state = project.caseInsert as ProjectJewelCaseState
  for (const surface of [state.templates.cover, state.templates.tray, state.spine.left, state.spine.right]) {
    surface.additionalArtworkEnabled = true
    surface.artworkSlots = Array.from({length: count}, (_, i) => ({...surface.background,
      id: surface.background.id + '-' + name + i, enabled: true, imageDataUrl: 'data:image/png;base64,' + (name === 'A' ? 'AA==' : 'AQ=='), imageSize: { width: 2, height: 2 },
      layout: { ...surface.background.layout, x: x + i } }))
    const row = 'title' in surface ? surface.title : surface.textBlocks[0]
    Object.assign(row, { enabled: true, value: name, contentMode: 'html', source: 'manual', htmlSource: '<strong>' + name + '</strong>' })
    row.style = { ...row.style, color: name === 'A' ? '#224466' : '#884422' }
  }
  const cover = state.templates.cover
  const platforms = name === 'A' ? ['linux','windows'] : ['windows','linux']
  cover.markSlots = platforms.map((platform, i) => ({
    ...cover.artworkSlots[0], id: 'cover-mark-' + platform, layout: { ...cover.artworkSlots[0].layout, x: x + i * 5 },
    imageSource: { source: 'embedded', sourceId: 'case-platform:' + platform + ':light', sourceLabel: platform, sourceUrl: null },
  }))
  project.caseInsert = normalizeProjectJewelCaseState(state,name)
  const root = createApplicationLifecycleCompositionRoot({ initialState: createNewProjectSession({ sessionId: name, project }), caseHistoryLimit: 8 })
  const controls = () => casePresetControls(root, () => {})
  return {root, controls}
}
test('Case layouts match included slots on all four faces, leave content at its destination, and commit one reversible revision', async () => {
  const a = create('A',2,63), b = create('B',1,29)
  const before = b.controls().head!
  const source = a.controls().head
  const layout: NamedCaseLayout = { version: 1, template: 'jewelCase', id: 'user:case-preset:a6084ad4-78af-490a-bc64-decb3bc21102',
    name: 'Box', slots: a.controls().capture() }
  assert.ok(isNamedCaseLayout(layout))
  assert.equal(a.controls().head, source)
  const encoded = JSON.stringify(layout)
  assert.doesNotMatch(encoded,/base64|strong|subtitle|A0|A1/)
  const apply = () => b.controls().apply({ id: layout.id, revision: 1 },layout)
  assert.equal((await apply()).status,'applied')
  const after = b.controls().head!
  assert.equal(after.revision,before.revision + 1)
  const state = after.project.caseInsert
  for (const face of [state.templates.cover,state.templates.tray,state.spine.left,state.spine.right]) {
    assert.equal(face.artworkSlots.length,1)
    assert.ok(face.artworkSlots[0].id.endsWith('-B0'))
    assert.equal(face.artworkSlots[0].layout.x,63)
    assert.equal(face.artworkSlots[0].imageDataUrl,'data:image/png;base64,AQ==')
    const row = 'title' in face ? face.title : face.textBlocks[0]
    assert.equal(row.style.color,'#224466')
    assert.equal(row.htmlSource,'<p><strong>B</strong></p>')
  }
  assert.deepEqual(state.templates.cover.markSlots.map(m => [m.id,m.layout.x]), [
    ['cover-mark-windows',68], ['cover-mark-linux',63],
  ])
  assert.equal((await apply()).status,'no-op')
  for (const [direction,target] of [['undo',before],['redo',after]] as const) {
    assert.equal(b.root.stepCaseDocumentHistory({sessionId:before.id,expectedGeneration:b.root.getStateSnapshot().generation,direction}),'committed')
    assert.deepEqual(b.controls().head!.project,target.project)
    const s = b.root.getStateSnapshot()
    if (s.caseSteamProjectionPending) b.root.acknowledgeCaseSteamProjection({sessionId:before.id,expectedGeneration:s.generation,document:b.controls().head!.project})
  }
  const current = b.controls().head
  const invalid = { ...layout, template: 'unknown' } as unknown as NamedCaseLayout
  assert.equal((await b.controls().apply({id:layout.id,revision:1},invalid)).status,'blocked')
  assert.equal(b.controls().head,current)
  const injected = structuredClone(layout)
  Object.assign(injected.slots[0].fields,{imageDataUrl:'foreign'})
  assert.equal(isNamedCaseLayout(injected),false)
})
