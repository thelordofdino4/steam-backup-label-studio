import assert from 'node:assert/strict'
import test from 'node:test'
import { createDefaultProjectJewelCaseState } from '../caseInsert/defaults.ts'
import { getSpineInlineTextEditorGeometryLines } from '../caseInsert/spineInlineEditorGeometry.ts'
import { drawComputedTextLayout } from '../export/caseInsertPngText.ts'
import { createJewelCasePreviewLayout } from './caseInsertPreviewLayout.ts'
import { getJewelCaseSpineTitlePreviewLayout } from './jewelCaseSpineLayout.ts'
import { assertApproximatelyEqual } from './jewelCaseSpineTextLayoutTestGeometry.ts'

const project = createDefaultProjectJewelCaseState('Spine parity')
const tray = createJewelCasePreviewLayout('jewelCase', 'back')

for (const side of ['left', 'right'] as const) {
  for (const align of ['left', 'center', 'right'] as const) {
    test(`${side} spine, ${align} alignment: preview lines, caret and PNG share run positions`, () => {
      const title = {
        ...project.spine[side].title,
        align,
        contentMode: 'html' as const,
        htmlSource: '<b>AB</b><i>CD</i><br><b>EF</b>',
        value: 'ABCD\nEF',
      }
      const layout = getJewelCaseSpineTitlePreviewLayout(side, title, tray)
      assert.ok(layout)
      assert.equal(layout.rotationDegrees, side === 'left' ? -90 : 90)
      assert.deepEqual(layout.lines.map(line => line.text), ['ABCD', 'EF'])

      const painted: { text: string; x: number; y: number }[] = []
      const context = {
        save() {},
        restore() {},
        fillText(text: string, x: number, y: number) {
          painted.push({ text, x, y })
        },
      } as unknown as CanvasRenderingContext2D
      drawComputedTextLayout(context, { ...layout, bounds: layout.textBounds }, { align })
      const editorLines = getSpineInlineTextEditorGeometryLines({
        ...layout,
        baseFontFamily: 'Arial',
        baseFontSizePx: layout.fontSizePx,
        baseFontStyle: 'normal',
        baseFontWeight: 800,
      })

      for (const [index, line] of layout.lines.entries()) {
        const caret = editorLines[index].caretXRatios
        let x = line.left
        let offset = 0
        assert.ok(line.runs?.length)
        for (const run of line.runs) {
          const paint = painted.shift()
          assert.ok(paint)
          assert.equal(paint.text, run.text)
          assertApproximatelyEqual(paint.y, line.y)
          assertApproximatelyEqual(paint.x, x)
          assertApproximatelyEqual(layout.textBounds.x + caret[offset] * layout.textBounds.width, x)
          x += run.width
          offset += run.text.length
        }
        assertApproximatelyEqual(x, line.right)
      }
      assert.equal(painted.length, 0)
    })
  }
}
