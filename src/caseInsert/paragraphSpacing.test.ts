import assert from 'node:assert/strict'
import test from 'node:test'
import { createBlankJewelCaseSavedProject, normalizeSavedCaseInsertProject } from '../project/caseInsertProjectAdapters.ts'
import { createBlankDiscSavedProject } from '../project/blankDiscProject.ts'
import { normalizeParsedProject } from '../project/normalizeProject.ts'
import { DISC_TEXT_FONT_OPTIONS, normalizeDiscTextStyle } from '../discText/styles.ts'
import { normalizeCaseInsertTextStyle, updateCaseInsertTextStyleField } from './textStyles.ts'
import { caseInsertParagraphSpacingPx } from './textSizing.ts'

test('Case gap is optional, bounded and resettable without changing existing styles', () => {
  const base = normalizeCaseInsertTextStyle('description')
  for (const value of [0, -1, NaN, Infinity, 7, 14, '6', null]) {
    assert.deepEqual(normalizeCaseInsertTextStyle('description', { paragraphSpacingPt: value as number }), base)
  }
  const spaced = updateCaseInsertTextStyleField('description', base, 'paragraphSpacingPt', 6)
  assert.deepEqual(spaced, { ...base, paragraphSpacingPt: 6 })
  assert.deepEqual(updateCaseInsertTextStyleField('description', spaced, 'paragraphSpacingPt', 0), base)
  assert.equal(caseInsertParagraphSpacingPx(6), 25)
})

test('existing plain projects and shared font stacks survive normalization', () => {
  const disc = createBlankDiscSavedProject()
  disc.discText.values.customNote = 'old disc'
  const loaded = normalizeParsedProject(JSON.stringify(disc))
  assert.ok('discText' in loaded)
  assert.equal(loaded.discText.values.customNote, 'old disc')
  const project = createBlankJewelCaseSavedProject()
  const { cover, tray } = project.caseInsert.templates
  cover.textBlocks[0].value = 'old case'
  assert.equal(normalizeSavedCaseInsertProject(project).caseInsert.templates.cover.textBlocks[0].value, 'old case')
  const block = tray.textBlocks.find(block => block.id === 'tray-description')!
  const list = tray.textLists[0]
  Object.assign(block, { enabled: true, contentMode: 'html', htmlSource: '<p><strong>Head</strong></p><p>Body</p><ul><li>Go</li></ul>' })
  for (const { value, cssFamily, canvasFamily } of DISC_TEXT_FONT_OPTIONS) {
    assert.equal(cssFamily, canvasFamily)
    assert.match(cssFamily, /(?:sans-serif|serif|monospace)$/)
    assert.equal(normalizeDiscTextStyle('title', { fontFamily: value }).fontFamily, value)
    block.style = { ...block.style, fontFamily: value, paragraphSpacingPt: 2 }
    list.style = { ...list.style, fontFamily: value, paragraphSpacingPt: 12 }
    const result = normalizeSavedCaseInsertProject(JSON.parse(JSON.stringify(project))).caseInsert.templates.tray
    const restored = result.textBlocks.find(b => b.id === block.id)!
    assert.equal(restored.htmlSource, block.htmlSource)
    assert.deepEqual(restored.style, block.style)
    assert.deepEqual(result.textLists[0].style, list.style)
  }
})
