import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const guidedCss = readFileSync(
  new URL('../../styles/app-guided-placeholders.css', import.meta.url),
  'utf8',
)
const previewCss = readFileSync(
  new URL('../../styles/app-preview-shell.css', import.meta.url),
  'utf8',
)
const discTextCss = readFileSync(
  new URL('../../styles/app-disc-text.css', import.meta.url),
  'utf8',
)
const discVisualCss = readFileSync(
  new URL('../../styles/app-disc-visual-layers.css', import.meta.url),
  'utf8',
)
const canonicalOwnerPreviewSources = [
  'TitleArtworkLayer.tsx',
  'LogoAssetLayer.tsx',
  'RatingBadgeLayer.tsx',
  'MediaMarkLayer.tsx',
  'PlatformMarksLayer.tsx',
].map((fileName) => readFileSync(
  new URL(fileName, import.meta.url),
  'utf8',
))

test('guided layers sit behind real owner content and selection feedback', () => {
  assert.match(
    guidedCss,
    /\.disc-guided-placeholder-overlay--background\s*\{[\s\S]*z-index:\s*0/,
  )
  assert.match(
    guidedCss,
    /\.disc-guided-placeholder-overlay--foreground\s*\{[\s\S]*z-index:\s*6/,
  )
  assert.match(
    discTextCss,
    /\.disc-text-layer\s*\{[\s\S]*z-index:\s*7/,
  )
  assert.match(
    discVisualCss,
    /\.disc-logo-asset-layer\s*\{[\s\S]*z-index:\s*3/,
  )
  assert.match(
    discVisualCss,
    /\.disc-title-artwork-layer\s*\{[\s\S]*z-index:\s*3/,
  )
  assert.match(
    discVisualCss,
    /\.disc-rating-badge-layer\s*\{[\s\S]*z-index:\s*4/,
  )
  assert.match(
    previewCss,
    /\.preview-element-overlay-layer\s*\{[\s\S]*z-index:\s*24/,
  )
})

test('quiet dashed guides retain hover and keyboard focus without a continuous pulse', () => {
  assert.match(guidedCss, /stroke-width:\s*1px/)
  assert.match(guidedCss, /stroke-dasharray:\s*4 3/)
  assert.match(guidedCss, /vector-effect:\s*non-scaling-stroke/)
  assert.match(guidedCss, /action:hover/)
  assert.match(guidedCss, /action:focus-visible/)
  assert.doesNotMatch(guidedCss, /animation:|infinite/)
})

test('superseded amber and opaque gray placeholder theme is absent', () => {
  assert.doesNotMatch(guidedCss, /#fbbf24|#fff7dd/i)
  assert.doesNotMatch(guidedCss, /rgba\(17, 24, 39, 0\.62\)/)
  assert.doesNotMatch(guidedCss, /background:\s*(?:rgb\([^)]*\)|#[0-9a-f]{3,8})\s*;/i)
})

test('visual guidance exposes no handles, movement cursor, or pointer behavior', () => {
  const visualCss = guidedCss.slice(
    0,
    guidedCss.indexOf('.disc-guided-placeholder-action-layer'),
  )

  for (const forbidden of [
    'cursor:',
    'grab',
    'resize',
    'handle',
    'pointer-events: auto',
    'pointer-events: all',
  ]) {
    assert.equal(visualCss.includes(forbidden), false, `unexpected style: ${forbidden}`)
  }
})

test('built-in content-bounded marks do not paint beyond canonical guide bounds', () => {
  assert.match(
    discVisualCss,
    /\.disc-placeholder-svg-image\.content-bounded-image\s+\.content-bounded-image-source\s*\{[\s\S]*?filter:\s*none/,
  )
})

test('contain-fit owner previews exclude non-exported paint outside canonical bounds', () => {
  const finalDropShadowIndex = discVisualCss.lastIndexOf('filter: drop-shadow')
  const canonicalBoundsOverrideIndex = discVisualCss.indexOf(
    '.disc-canonical-visual-bounds-image,',
  )

  assert.ok(finalDropShadowIndex >= 0)
  assert.ok(canonicalBoundsOverrideIndex > finalDropShadowIndex)
  assert.match(
    discVisualCss,
    /\.disc-canonical-visual-bounds-image,\s*\.disc-canonical-visual-bounds-image\.content-bounded-image\s+\.content-bounded-image-source\s*\{[\s\S]*?filter:\s*none/,
  )
  canonicalOwnerPreviewSources.forEach((source) => {
    assert.match(source, /disc-canonical-visual-bounds-image/)
  })
  assert.match(
    canonicalOwnerPreviewSources[1],
    /additionalLogoId\s*\?\s*''\s*:\s*'disc-canonical-visual-bounds-image'/,
  )
  assert.match(
    canonicalOwnerPreviewSources[2],
    /badgeKey === 'primary'[\s\S]*?'disc-canonical-visual-bounds-image'/,
  )
})
