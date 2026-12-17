import assert from 'node:assert/strict'
import test from 'node:test'
import { artworkSwatches, sampleArtwork } from './artworkPalette.ts'

test('Artwork palette keeps real colors, collapses near duplicates and ignores transparent pixels', () => {
  const sample = new Uint8ClampedArray([
    20, 30, 40, 255, 23, 32, 41, 255, 246, 241, 238, 255,
    245, 125, 34, 255, 148, 149, 151, 255, 255, 0, 0, 0,
  ])
  assert.deepEqual(artworkSwatches(sample), [
    { tone: 'Vivid', hex: '#f57d22', ink: 'black' },
    { tone: 'Dark', hex: '#141e28', ink: 'white' },
    { tone: 'Light', hex: '#f6f1ee', ink: 'black' },
    { tone: 'Neutral', hex: '#949597', ink: 'black' },
  ])
  assert.deepEqual(artworkSwatches(new Uint8ClampedArray([0, 0, 0, 0])), [])
  assert.deepEqual(artworkSwatches(new Uint8ClampedArray([0, 0, 0, 255])), [
    { tone: 'Dark', hex: '#000000', ink: 'white' },
  ])
})

test('Artwork palette does not fetch remote URLs or circumvent unavailable pixels', async () => {
  for (const url of ['https://example.invalid/title.png', 'data:image/svg+xml;base64,AA==', '']) {
    assert.deepEqual(await sampleArtwork(url), [])
  }
})

test('Artwork palette retains distinct mid-tone hues without inventing light or dark colors', () => {
  const colors = artworkSwatches(new Uint8ClampedArray([255, 64, 0, 255, 0, 160, 255, 255]))
  assert.deepEqual(colors.map(c => c.hex), ['#ff4000', '#00a0ff'])
})
