import assert from 'node:assert/strict'
import test from 'node:test'
import {
  getCurvedLinePathWidth,
  getCurvedRichLineBoundaryProgresses,
  getCurvedRichLines,
  wrapCurvedTextBlock,
} from './curvedTextWrapping.ts'
import { getResolvedDiscTextRenderStyle } from './styles.ts'
import type { RichTextDocument } from '../text/htmlText.ts'

function measureAsCharacters(text: string) {
  return Array.from(text).length
}

const renderStyle = getResolvedDiscTextRenderStyle('copyright')

test('curved text wrapping uses measured arc length and splits long tokens', () => {
  const result = wrapCurvedTextBlock(
    'alpha beta superlongtoken',
    4,
    1,
    90,
    '1px Arial',
    1,
    0,
    true,
    measureAsCharacters,
  )

  assert.ok(result.lines.length > 3)
  assert.ok(result.lines.every((line) => line.length > 0))
  assert.ok(result.blockWindowDegrees > 0)
})

test('curved rich line mapping slices fallback lines back to their source runs', () => {
  const document: RichTextDocument = {
    plainText: 'Alpha beta',
    source: '<p><strong>Alpha</strong> <em>beta</em></p>',
    lines: [{
      text: 'Alpha beta',
      runs: [
        { bold: true, text: 'Alpha' },
        { text: ' ' },
        { italic: true, text: 'beta' },
      ],
    }],
  }
  const richLines = getCurvedRichLines({
    baseFontSize: 1,
    document,
    fallbackLines: ['Alpha', 'beta'],
    letterSpacing: 0,
    measureText: measureAsCharacters,
    renderStyle,
  })

  assert.equal(richLines[0].text, 'Alpha')
  assert.equal(richLines[0].runs[0].text, 'Alpha')
  assert.equal(richLines[0].runs[0].bold, true)
  assert.equal(richLines[1].text, 'beta')
  assert.equal(richLines[1].runs[0].text, 'beta')
  assert.equal(richLines[1].runs[0].italic, true)
})

test('curved rich boundary progress keeps UTF-16 offsets at grapheme edges', () => {
  const boundaries = getCurvedRichLineBoundaryProgresses({
    baseFontSize: 1,
    letterSpacing: 0.5,
    line: {
      text: 'A🙂B',
      width: 4,
      runs: [
        { text: 'A🙂', width: 2 },
        { text: 'B', width: 1 },
      ],
    },
    linePathLength: 10,
    measureText: measureAsCharacters,
    renderStyle,
  })

  assert.deepEqual(
    boundaries.map((boundary) => boundary.offset),
    [0, 1, 3, 4],
  )
  assert.ok(boundaries.every((boundary, index) =>
    index === 0 || boundary.progress >= boundaries[index - 1].progress))
  assert.ok(boundaries.every((boundary) =>
    boundary.progress >= 0 && boundary.progress <= 1))
})

test('typing on either arc keeps every fitting prefix on the original line', () => {
  const text = 'Notice to all owners of this game. '.repeat(6)
  const radius = 140 / 3
  const fontSize = 3.1 * 25.4 / 72 / 120 * 100
  const measure = (value: string) => value.length * 0.43
  const arc = 210
  const available = radius * arc * Math.PI / 180
  for (const top of [false, true]) {
    for (let end = 1; end <= text.length; end++) {
      const typed = text.slice(0, end).trimEnd()
      const width = getCurvedLinePathWidth(typed, '1px Arial', fontSize, 0.14, measure)
      assert.ok(width < available)
      const { lines, blockWindowDegrees } = wrapCurvedTextBlock(
        typed, radius, 2.2, arc, '1px Arial', fontSize, 0.14, top, measure,
      )
      assert.deepEqual(lines, [typed], 'unexpected wrap at length ' + end)
      assert.ok(Math.abs(blockWindowDegrees - width / radius * 180 / Math.PI) < 1e-10)
    }
  }
})

test('exactly fitting paint padding is preserved and real excess still wraps', () => {
  const radius = 40
  const text = 'One two'
  const width = getCurvedLinePathWidth(text, '1px Arial', 1, 0, measureAsCharacters)
  for (const top of [false, true]) {
    const wrap = (space: number) => wrapCurvedTextBlock(text, radius, 2.2,
      space / radius * 180 / Math.PI, '1px Arial', 1, 0, top, measureAsCharacters)
    assert.deepEqual(wrap(width).lines, [text])
    assert.ok(wrap(width - 0.00001).lines.length > 1)
  }
})
