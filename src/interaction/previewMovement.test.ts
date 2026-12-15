import assert from 'node:assert/strict'
import test from 'node:test'
import { previewNudgeDelta, previewSnapGuides, snapPreviewDrag } from './previewMovement.ts'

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
  assert.deepEqual(snapPreviewDrag({ x: 49.7, y: 8.2 }, origin, ranges).point, { x: 49.7, y: 8.2 })
  assert.deepEqual(snapPreviewDrag({ x: 49.8, y: 8.2 }, origin, ranges).point, { x: 50, y: 8.2 })
  assert.deepEqual(snapPreviewDrag({ x: 93.6, y: 31.4 }, origin, ranges).point, { x: 94, y: 32 })
  assert.deepEqual(snapPreviewDrag({ x: 49.5, y: 31.7 }, origin, ranges, { x: 49.4, y: 32.1 }).point, { x: 49.4, y: 32 })
  assert.deepEqual(snapPreviewDrag({ x: 33, y: 21 }, origin, ranges).point, { x: 33, y: 21 })
})

test('Disc text uses a center-relative X and a sheet-relative Y', () => {
  const ranges = { x: { min: -25, max: 25 }, y: { min: 12, max: 90 } }
  const origin = { startX: 5, startY: 72 }
  assert.deepEqual(snapPreviewDrag({ x: 0.4, y: 49.3 }, origin, ranges, undefined, 0).point, { x: 0, y: 50 })
})

test('only accepted moving axes get a preview guide and the one-point boundary stays free', () => {
  const ranges = { x: { min: -30, max: 30 }, y: { min: 15, max: 40 } }
  const origin = { startX: 3.3, startY: 19.5 }
  const near = snapPreviewDrag({ x: 0.49, y: 19.5 }, origin, ranges, undefined, 0)
  assert.deepEqual(previewSnapGuides(near, near.point, { offsetX: 50 }),
    { x: { percent: 50, label: 'Center' }, y: undefined })
  assert.equal(previewSnapGuides(near, { x: 0.2, y: 19.5 }), undefined)
  const free = snapPreviewDrag({ x: 1, y: 19.5 }, origin, ranges, undefined, 0)
  assert.equal(previewSnapGuides(free, free.point), undefined)
  const pair = snapPreviewDrag({ x: -4.4, y: 39.6 }, origin, ranges, { x: -4, y: 70 }, 0)
  assert.deepEqual(previewSnapGuides(pair, pair.point, { offsetX: 50, neighbor: 'Game logo' }),
    { x: { percent: 46, label: 'Game logo' }, y: { percent: 40, label: 'Bottom limit' } })
})

test('Case guides use the placement region, including its offset on a sheet', () => {
  const result = snapPreviewDrag({ x: 63.5, y: 49.6 }, { startX: 52, startY: 25 },
    { x: { min: 36, max: 64 }, y: { min: 12, max: 88 } })
  assert.deepEqual(previewSnapGuides(result, result.point,
    { region: { x: 10, y: 2, width: 80, height: 90 } }),
    { x: { percent: 61.2, label: 'Right limit' }, y: { percent: 47, label: 'Center' } })
})
