import test from 'node:test'
import assert from 'node:assert/strict'
import { chooseReadablePaint, type RGB } from './readability.ts'

const black: RGB = [0, 0, 0]
const white: RGB = [255, 255, 255]
const paint = { color: '#f9fafb', backgroundEnabled: false, backgroundColor: '#111827', backgroundOpacity: 0.68 }
const mixed = [{ pixels: [white, black, white, black] }]

test('Readability leaves a legible manual choice alone and checks any existing plate', () => {
  assert.equal(chooseReadablePaint(paint, [{ pixels: [black] }]).kind, 'unchanged')
  assert.equal(chooseReadablePaint({ ...paint, backgroundEnabled: true }, mixed).kind, 'unchanged')
})

test('Readability prefers a single fill change for dark and light solids, including bare Disc gray', () => {
  assert.deepEqual(chooseReadablePaint(paint, [{ pixels: [white, [229, 231, 235]] }]), { kind: 'fill', color: '#000000' })
  assert.deepEqual(chooseReadablePaint({ ...paint, color: '#111111' }, [{ pixels: [black] }]), { kind: 'fill', color: '#ffffff' })
})

test('Readability checks each span, keeps explicit word ink and stabilizes after one application', () => {
  for (const spans of [mixed, [{ pixels: Array(60).fill(black) }, { pixels: [white], fixedColor: '#fefefe' }]]) {
    const result = chooseReadablePaint(paint, spans)
    assert.equal(result.kind, 'plate')
    assert.equal(result.color, paint.color)
    assert.equal(result.backgroundEnabled, true)
    assert.equal(chooseReadablePaint(result, spans).kind, 'unchanged')
  }
})

test('Readability does not guess for missing samples or rewrite incompatible authored colors', () => {
  for (const spans of [[], [{ pixels: [] }], [{ pixels: [white], fixedColor: 'unknown' }]]) {
    assert.equal(chooseReadablePaint(paint, spans).kind, 'unavailable')
  }
  assert.equal(chooseReadablePaint(paint, [
    { fixedColor: '#000000', pixels: [black] }, { fixedColor: '#ffffff', pixels: [white] },
  ]).kind, 'manual')
})

test('Readability reserves the renderer outline for occasional highlights under light text', () => {
  const highlights = [{ pixels: [black, black, white, black] }]
  const outline = { enabled: false, opacity: 0.58 }
  assert.equal(chooseReadablePaint(paint, highlights, outline).kind, 'outline')
  assert.equal(chooseReadablePaint(paint, highlights, { ...outline, enabled: true }).kind, 'unchanged')
  assert.equal(chooseReadablePaint(paint, mixed, outline).kind, 'plate')
})
