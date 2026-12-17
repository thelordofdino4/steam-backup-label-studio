import assert from 'node:assert/strict'
import test from 'node:test'
import { createDefaultProjectJewelCaseState } from '../../caseInsert/defaults.ts'
import { caseColorSources } from './artworkColorSources.ts'

test('Artwork palette follows the current Case sheet, visible sources, session and selected item', () => {
  const project = createDefaultProjectJewelCaseState()
  for (const [id, surface] of Object.entries({ ...project.templates, ...project.spine })) {
    if (typeof surface === 'boolean') continue
    Object.assign(surface.background, { enabled: true, imageDataUrl: id })
    Object.assign(surface.titleArtwork, { enabled: false, imageDataUrl: 'hidden' })
  }
  Object.assign(project.templates.cover.titleArtwork, { enabled: true, imageDataUrl: 'front art' })
  const cover = caseColorSources('A', null, project, 'cover')
  assert.deepEqual(cover.images.map(source => source.url), ['cover', 'front art'])
  const tray = caseColorSources('A', null, project, 'tray')
  assert.deepEqual(tray.images.map(source => source.url), ['tray', 'left', 'right'])
  const left = { scope: 'spineTitle', side: 'left' } as const
  const right = { scope: 'spineTitle', side: 'right' } as const
  assert.equal(new Set([
    cover.scope, tray.scope,
    caseColorSources('B', null, project, 'tray').scope,
    caseColorSources('A', left, project, 'tray').scope,
    caseColorSources('A', right, project, 'tray').scope,
  ]).size, 5)
})
