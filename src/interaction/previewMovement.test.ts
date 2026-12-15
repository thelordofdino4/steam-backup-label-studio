import assert from 'node:assert/strict'
import test from 'node:test'
import { previewNudgeDelta, snapPreviewDrag } from './previewMovement.ts'

test('preview nudges decline IME, commands, handled input and unrelated keys', () => {
  const event = { key: 'ArrowUp', shiftKey: false, ctrlKey: false, altKey: false,
    metaKey: false, isComposing: false, defaultPrevented: false }
  assert.deepEqual(previewNudgeDelta(event), { x: 0, y: -0.1 })
  assert.deepEqual(previewNudgeDelta({ ...event, shiftKey: true, key: 'ArrowDown' }), { x: 0, y: 1 })
  for (const modifier of ['ctrlKey', 'altKey', 'metaKey', 'isComposing', 'defaultPrevented'])
    assert.equal(previewNudgeDelta({ ...event, [modifier]: true }), null)
  assert.equal(previewNudgeDelta({ ...event, key: 'Delete' }), null)
})

test('preview snapping respects movement, nearest visible guide and allowed extents', () => {
  const ranges = { x: { min: 6, max: 94 }, y: { min: 8, max: 32 } }
  const origin = { startX: 49.7, startY: 8.2 }
  assert.deepEqual(snapPreviewDrag({ x: 49.7, y: 8.2 }, origin, ranges), { x: 49.7, y: 8.2 })
  assert.deepEqual(snapPreviewDrag({ x: 49.8, y: 8.2 }, origin, ranges), { x: 50, y: 8.2 })
  assert.deepEqual(snapPreviewDrag({ x: 93.6, y: 31.4 }, origin, ranges), { x: 94, y: 32 })
  assert.deepEqual(snapPreviewDrag({ x: 49.5, y: 31.7 }, origin, ranges, { x: 49.4, y: 32.1 }), { x: 49.4, y: 32 })
  assert.deepEqual(snapPreviewDrag({ x: 33, y: 21 }, origin, ranges), { x: 33, y: 21 })
})

test('Disc text uses a center-relative X and a sheet-relative Y', () => {
  const ranges = { x: { min: -25, max: 25 }, y: { min: 12, max: 90 } }
  const origin = { startX: 5, startY: 72 }
  assert.deepEqual(snapPreviewDrag({ x: 0.4, y: 49.3 }, origin, ranges, undefined, 0), { x: 0, y: 50 })
})
