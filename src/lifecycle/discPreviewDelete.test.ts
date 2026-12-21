import test from 'node:test'
import assert from 'node:assert/strict'
import { createBlankDiscSavedProject } from '../project/blankDiscProject.ts'
import { captureLifecycleProjectSnapshot, isCommittedDiscProject } from './canonicalProject.ts'
import { deleteDiscPreviewItem } from './discPreviewDelete.ts'
import { createDiscTextPreviewEditableElementId } from '../editor/previewEditableRegistry.ts'
import { addTechnicalMarkAsset, createDefaultProjectTechnicalMarks, updateTechnicalMarkToggle } from '../project/projectTechnicalMarks.ts'

test('Disc Delete clears printed text and its rich source without touching game metadata', () => {
  const saved = createBlankDiscSavedProject()
  const project = captureLifecycleProjectSnapshot({ ...saved, discText: { ...saved.discText,
    settings: { ...saved.discText?.settings, copyright: true },
    values: { ...saved.discText?.values, copyright: 'Manual' },
    htmlSources: { copyright: '<b>Manual</b>' },
  } })
  assert.ok(isCommittedDiscProject(project))
  const id = createDiscTextPreviewEditableElementId('copyright')
  const next = deleteDiscPreviewItem(project, id)
  assert.ok(next)
  assert.equal(next.discText?.settings?.copyright, false)
  assert.equal(next.discText?.values?.copyright, '')
  assert.equal(next.discText?.htmlSources?.copyright, undefined)
  assert.equal(next.game, project.game)
  assert.equal(next.metadata, project.metadata)
  assert.equal(deleteDiscPreviewItem(next, id), undefined)
  assert.equal(project.discText?.values?.copyright, 'Manual')
})

test('Disc Delete resolves separate technical mark identities, preserving siblings and ignoring stale IDs', () => {
  const marks = addTechnicalMarkAsset(updateTechnicalMarkToggle(createDefaultProjectTechnicalMarks(), 'middleware', true), 'middleware')
  const project = captureLifecycleProjectSnapshot({ ...createBlankDiscSavedProject(), technicalMarks: marks })
  assert.ok(isCommittedDiscProject(project))
  const repeat = marks.additionalAssets!.middleware![0]
  const primary = deleteDiscPreviewItem(project, 'disc:technical-mark:middleware')
  assert.ok(primary)
  assert.equal(primary.technicalMarks?.assets?.middleware?.layout?.enabled, false)
  assert.deepEqual(primary.technicalMarks?.additionalAssets?.middleware, [repeat])
  const id = 'disc:technical-mark:' + repeat.id
  const next = deleteDiscPreviewItem(project, id)
  assert.ok(next)
  assert.equal(next.technicalMarks?.additionalAssets?.middleware?.length, 0)
  assert.deepEqual(next.technicalMarks?.assets, project.technicalMarks?.assets)
  assert.equal(deleteDiscPreviewItem(next, id), undefined)
})
