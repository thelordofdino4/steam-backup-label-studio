import assert from 'node:assert/strict'
import test from 'node:test'
import { DEFAULT_ADDITIONAL_ARTWORK_FRAME } from '../project/additionalArtworkFrame.ts'
import { createBlankDiscSavedProject } from '../project/blankDiscProject.ts'
import { restoreSavedProjectState } from '../project/restoreProjectState.ts'
import { createDefaultProjectTechnicalMarkAsset } from '../project/projectTechnicalMarks.ts'
import { createDefaultProjectPlatformMarkAsset } from '../project/projectPlatformMarks.ts'
import { planDiscUserPreset } from '../app/appDiscUserPresetPlan.ts'
import { captureDiscUserPresetLayout } from './discUserPresetLayout.ts'

async function disc(source: string, imageWidth: number) {
  const project = await restoreSavedProjectState(createBlankDiscSavedProject())
  project.discTextSettings.title = true
  project.discTextSettings.subtitle = false
  project.projectAdditionalArtwork.enabled = true
  project.manualGameTitle = source
  project.projectMetadata.title = source
  project.discTextHtmlSources.title = '<b>' + source + '</b>'
  project.steamBannerFallbackText = source
  project.projectTitleArtwork.imageDataUrl = 'data:image/png;base64,' + source
  project.projectTitleArtwork.imageSize = { width: imageWidth, height: 110 }
  const stamp = {
    id: source, label: source, imageDataUrl: 'data:image/png;base64,' + source,
    imageSize: { width: imageWidth, height: 223 }, layout: { enabled: true, scale: 1.2, x: 23, y: 68 },
  }
  project.projectAdditionalArtwork.elements = [{
    ...stamp, source: 'local-steam-screenshot', sourceId: source, sourceLabel: source,
    frame: { ...DEFAULT_ADDITIONAL_ARTWORK_FRAME, enabled: true, shape: 'circle', style: 'rocky',
      width: 3, color: '#224466', lumpiness: 72, jaggedness: 34, roughnessOffset: 21 },
  }]
  project.projectLogoAssets.additionalPublisherLogos = [stamp]
  project.discTextLayout.title = { ...project.discTextLayout.title, x: 12, y: 29,
    width: 62, scale: 1.3, fontSizePt: 19, align: 'right', mode: 'curved', arcDegrees: 54, arcSide: 'bottom' }
  project.discTextStyles.title = { ...project.discTextStyles.title, fontFamily: 'georgia', color: '#662277',
    bold: true, italic: true, underline: true, contrast: 'strokeShadow',
    backgroundEnabled: true, backgroundColor: '#113355', backgroundOpacity: 0.42, backgroundPadding: 3,
    borderEnabled: true, borderColor: '#aa22ff', borderRadius: 2, borderThicknessPercent: 3 }
  return project
}

test('reusable Disc layout includes role styles and frames and omits all source content and identities', async () => {
  const a = await disc('SourceGameA', 463)
  const b = await disc('OtherGameB', 713)
  const before = structuredClone(a)
  const layout = captureDiscUserPresetLayout(a, a.template.selectedDiscTemplate)
  assert.deepEqual(a, before)
  assert.deepEqual(layout, captureDiscUserPresetLayout(b, b.template.selectedDiscTemplate))
  assert.doesNotMatch(JSON.stringify(layout), /SourceGameA|data:image|imageSize|sourceId|htmlSources|metadata/i)
  assert.ok(layout.text.some(item => item.role === 'title'))
  assert.ok(!layout.text.some(item => item.role === 'subtitle'))
  const title = layout.text.find(item => item.role === 'title')!
  assert.deepEqual(title.layout, a.discTextLayout.title)
  assert.deepEqual(title.style, a.discTextStyles.title)
  assert.deepEqual(layout.additionalPublisherLogos, [{ x: 23, y: 68, scale: 1.2 }])
  assert.deepEqual(layout.additionalArtwork[0].frame, a.projectAdditionalArtwork.elements[0].frame)
  assert.deepEqual(layout.additionalArtwork[0].layout, { x: 23, y: 68, scale: 1.2 })
  a.projectAdditionalArtwork.elements[0].frame.color = '#ffffff'
  a.discTextLayout.title.width = 78
  a.discTextStyles.title.color = '#333333'
  assert.equal(layout.additionalArtwork[0].frame.color, '#224466')
  assert.equal(title.layout.width, 62)
  assert.equal(title.style.color, '#662277')
})

test('excluded marks and disabled repeated items produce no preset slots', async () => {
  const project = await disc('distinct source', 480)
  const template = project.template.selectedDiscTemplate
  const windows = createDefaultProjectPlatformMarkAsset('windows', template)
  project.projectPlatformMarks = { values: [], assets: { windows: {
    ...windows, theme: 'dark', layout: { enabled: false, scale: 0.7, x: 6, y: 8 },
  } } }
  const audio = createDefaultProjectTechnicalMarkAsset('audio', template)
  project.projectTechnicalMarks = {
    values: ['audio'], assets: { audio }, additionalAssets: { audio: [
      { ...audio, id: 'project-a-3', label: 'third', layout: { enabled: false, x: 3, y: 12, scale: 1.2 } },
      { ...audio, id: 'project-a-1', label: 'first', layout: { enabled: true, x: 1, y: 35, scale: 0.9 } },
    ] },
  }
  const layout = captureDiscUserPresetLayout(project, template)
  assert.deepEqual(layout.platformMarks, [])
  assert.deepEqual(layout.technicalMarks.map(mark => mark.role), ['audio'])
  assert.deepEqual(layout.technicalMarks[0].additional, [{ x: 1, y: 35, scale: 0.9 }])
  assert.doesNotMatch(JSON.stringify(layout), /project-a-|third|first/)
  project.projectTechnicalMarks.groupEnabled = false
  assert.deepEqual(captureDiscUserPresetLayout(project, template).technicalMarks, [])
})

test('Disc layouts transfer placements without replacing destination media or named technical uploads', async () => {
  const source = await disc('A', 400)
  const dest = await disc('B', 500)
  const template = source.template.selectedDiscTemplate
  for (const [project, name, x] of [[source, 'Dolby Digital', 25], [dest, 'DTS', 70]] as const) {
    const audio = createDefaultProjectTechnicalMarkAsset('audio', template)
    const image = { source: 'custom' as const, customImageDataUrl: 'data:image/png;base64,' + project.manualGameTitle,
      customImageSize: { width: 50, height: 10 } }
    const layout = { enabled: true, x, y: 25, scale: 1 }
    project.projectMediaMark = { ...project.projectMediaMark, ...image, layout,
      value: project === dest ? 'bdRom' : 'cdText' }
    project.projectTechnicalMarks = {
      values: ['audio'], assets: { audio: { ...audio, ...image, label: name, layout } },
      additionalAssets: { audio: [{ ...audio, ...image, label: name, id: name, layout: { ...layout, y: 75 } }] },
    }
  }
  const layout = captureDiscUserPresetLayout(source, template)
  assert.doesNotMatch(JSON.stringify(layout), /Dolby|cdText|data:image/)
  const plan = planDiscUserPreset(layout, dest, template, undefined)
  assert.ok(plan.ok)
  assert.deepEqual(plan.fields.mediaMark, { ...dest.projectMediaMark, layout: source.projectMediaMark.layout })
  const expected = structuredClone(dest.projectTechnicalMarks)
  expected.assets.audio!.layout.x = 25
  expected.additionalAssets.audio![0].layout.x = 25
  assert.deepEqual(plan.fields.technicalMarks, expected)
})
