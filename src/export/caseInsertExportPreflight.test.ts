import assert from 'node:assert/strict'
import test from 'node:test'
import type {
  CaseInsertBrandingSourceCatalog,
} from '../caseInsert/brandingSlotSources.ts'
import { createDefaultCaseInsertImageSlot } from '../caseInsert/defaults.ts'
import { getCaseInsertLogoSlotRenderInfo } from '../caseInsert/brandingLogoSlots.ts'
import { createDefaultProjectLogoAssets } from '../project/projectLogoAssets.ts'
import {
  createDefaultProjectMediaMark,
  updateMediaMarkLayoutField,
  updateMediaMarkValue,
} from '../project/projectMediaMark.ts'
import { createDefaultProjectMetadata } from '../project/projectMetadata.ts'
import {
  createDefaultProjectPlatformMarks,
  updatePlatformMarkToggle,
} from '../project/projectPlatformMarks.ts'
import { createDefaultProjectRatingBadge } from '../project/projectRatingBadge.ts'
import {
  createDefaultProjectTechnicalMarks,
  updateTechnicalMarkToggle,
} from '../project/projectTechnicalMarks.ts'
import { createDefaultProjectJewelCaseState } from '../project/projectCaseInsert.ts'
import type {
  BackgroundImageSize,
  ProjectCaseInsertImageSlot,
  ProjectImageAssetProvenance,
  ProjectJewelCaseState,
} from '../project/projectTypes.ts'
import { createCaseInsertPngExportLayout } from '../caseInsert/exportLayout.ts'
import {
  resolveCaseInsertArtworkViewportRenderArtifact,
} from '../render/caseInsertArtworkViewportRenderArtifact.ts'
import { buildCaseInsertExportPreflightSummary } from './caseInsertExportPreflight.ts'
import {
  buildUpscaleWarnings,
  GUIDE_MARKS_EXPORT_WARNING,
} from './preflightWarnings.ts'

function createDefaultBrandingSources(): CaseInsertBrandingSourceCatalog {
  return {
    projectMetadata: createDefaultProjectMetadata(),
    projectLogoAssets: createDefaultProjectLogoAssets(),
    projectRatingBadge: createDefaultProjectRatingBadge(),
    projectMediaMark: createDefaultProjectMediaMark(),
    projectPlatformMarks: createDefaultProjectPlatformMarks(),
    projectTechnicalMarks: createDefaultProjectTechnicalMarks(),
  }
}

function createEnabledBundledMarkBrandingSources(): CaseInsertBrandingSourceCatalog {
  const ratingBadge = createDefaultProjectRatingBadge()
  const mediaMark = updateMediaMarkValue(
    updateMediaMarkLayoutField(createDefaultProjectMediaMark(), 'enabled', true),
    'dvd',
  )

  return {
    projectMetadata: {
      ...createDefaultProjectMetadata(),
      ratingSystem: 'ESRB',
      ratingValue: 'E',
    },
    projectLogoAssets: createDefaultProjectLogoAssets(),
    projectRatingBadge: {
      ...ratingBadge,
      layout: {
        ...ratingBadge.layout,
        enabled: true,
      },
    },
    projectMediaMark: mediaMark,
    projectPlatformMarks: updatePlatformMarkToggle(
      createDefaultProjectPlatformMarks(),
      'windows',
      true,
    ),
    projectTechnicalMarks: updateTechnicalMarkToggle(
      createDefaultProjectTechnicalMarks(),
      'audio',
      true,
    ),
  }
}

function createImageSlot(
  slot: ProjectCaseInsertImageSlot,
  size: BackgroundImageSize,
  imageSource: ProjectImageAssetProvenance | null = null,
): ProjectCaseInsertImageSlot {
  return {
    ...slot,
    enabled: true,
    imageDataUrl: `data:image/png;base64,${slot.id}`,
    imageSize: size,
    imageSource,
  }
}

function createBundledSlot(
  id: string,
  label: string,
  sourceId: string,
): ProjectCaseInsertImageSlot {
  return createImageSlot(
    createDefaultCaseInsertImageSlot(id, label, { enabled: true }),
    { width: 1000, height: 1000 },
    {
      source: 'placeholder',
      sourceId,
      sourceLabel: `${label} built-in default`,
    },
  )
}

function createViewportArtworkSlot(
  id: string,
  label: string,
  coordinateBasis: 'backPanelSafe' | 'leftSpineSafe',
  fit: 'contain' | 'cover' | 'crop',
  imageSize: BackgroundImageSize,
): ProjectCaseInsertImageSlot {
  const slot = createImageSlot(
    createDefaultCaseInsertImageSlot(id, label, { enabled: true, fit }),
    imageSize,
  )

  return {
    ...slot,
    layout: {
      ...slot.layout,
      x: 50,
      y: 50,
      rotation: coordinateBasis === 'leftSpineSafe' ? 90 : 0,
    },
    reservedArtworkViewport: {
      kind: 'sbls/case-insert-artwork-viewport',
      formatVersion: 1,
      templateId: 'jewelCase',
      templateRevision: null,
      coordinateBasis,
      widthPercent: 26,
      heightPercent: 16,
      focalPosition: { xPercent: 70, yPercent: 30 },
      zoom: fit === 'crop' ? 2 : 1,
    },
  }
}

function createCleanCoverProject(): ProjectJewelCaseState {
  const project = createDefaultProjectJewelCaseState('Test Game')

  return {
    ...project,
    templates: {
      ...project.templates,
      cover: {
        ...project.templates.cover,
        background: createImageSlot(
          project.templates.cover.background,
          { width: 1414, height: 1414 },
        ),
      },
    },
  }
}

for (const face of ['cover', 'tray', 'left', 'right'] as const) {
  test(`preflight measures bundled ${face} company logos like the equivalent explicit image`, () => {
    const project = createDefaultProjectJewelCaseState('Fixture')
    const pane = face === 'cover' ? 'cover' : 'tray'
    const surface = face === 'cover' || face === 'tray'
      ? project.templates[face] : project.spine[face]
    const slot = createDefaultCaseInsertImageSlot('legacy-company', 'Developer logo', { enabled: true })
    slot.layout.scale = 3
    surface.logoSlots = [slot]
    const warnings = () => buildCaseInsertExportPreflightSummary({
      caseInsert: project, activeTemplatePane: pane, brandingSources: createDefaultBrandingSources(),
      dpi: 1200,
    }).warnings
    const bundled = warnings()
    const image = getCaseInsertLogoSlotRenderInfo(slot)
    assert.ok(image?.isBundledFallback)
    surface.logoSlots = [{ ...slot, imageDataUrl: image.imageDataUrl, imageSize: image.imageSize }]
    assert.deepEqual(bundled, warnings())
    assert.ok(bundled.some(warning => /Developer logo.*soft in print/i.test(warning)))
    assert.ok(!bundled.some(warning => /Developer logo.*could not resolve/i.test(warning)))
  })
}

test('clean cover sheet case preflight has no warnings', () => {
  const summary = buildCaseInsertExportPreflightSummary({
    caseInsert: createCleanCoverProject(),
    activeTemplatePane: 'cover',
    brandingSources: createDefaultBrandingSources(),
    dpi: 300,
  })

  assert.equal(summary.hasWarnings, false)
  assert.deepEqual(summary.warnings, [])
  assert.match(summary.message, /Template: Cover Sheet/)
  assert.match(summary.message, /PNG output: 1414 x 1414 px at 300 DPI/)
  assert.match(summary.message, /Spine regions: Not applicable/)
})

test('cover sheet preflight warns about guides and blank cover without spine warnings', () => {
  const project = createDefaultProjectJewelCaseState('Test Game')
  const summary = buildCaseInsertExportPreflightSummary({
    caseInsert: {
      ...project,
      export: {
        ...project.export,
        guideIds: ['frontSafeBounds'],
      },
    },
    activeTemplatePane: 'cover',
    brandingSources: createDefaultBrandingSources(),
    dpi: 300,
  })

  assert.equal(summary.hasWarnings, true)
  assert.ok(summary.warnings.includes(GUIDE_MARKS_EXPORT_WARNING))
  assert.ok(summary.warnings.includes(
    'Cover Sheet has no background image; uncovered areas will export as blank white.',
  ))
  assert.ok(summary.warnings.every((warning) => !/spine/i.test(warning)))
  assert.match(summary.message, /Continue with export\?/)
})

test('case preflight ignores additional artwork slots when globally hidden', () => {
  const project = createCleanCoverProject()
  const enabledEmptySlot = createDefaultCaseInsertImageSlot(
    'cover-artwork-1',
    'Artwork 1',
    { enabled: true },
  )
  const hiddenSummary = buildCaseInsertExportPreflightSummary({
    caseInsert: {
      ...project,
      templates: {
        ...project.templates,
        cover: {
          ...project.templates.cover,
          additionalArtworkEnabled: false,
          artworkSlots: [enabledEmptySlot],
        },
      },
    },
    activeTemplatePane: 'cover',
    brandingSources: createDefaultBrandingSources(),
    dpi: 300,
  })
  const visibleSummary = buildCaseInsertExportPreflightSummary({
    caseInsert: {
      ...project,
      templates: {
        ...project.templates,
        cover: {
          ...project.templates.cover,
          additionalArtworkEnabled: true,
          artworkSlots: [enabledEmptySlot],
        },
      },
    },
    activeTemplatePane: 'cover',
    brandingSources: createDefaultBrandingSources(),
    dpi: 300,
  })

  assert.equal(hiddenSummary.hasWarnings, false)
  assert.ok(!hiddenSummary.warnings.some((warning) =>
    /^Artwork /.test(warning)))
  assert.ok(visibleSummary.warnings.includes(
    'Artwork 1 is enabled, but no image is selected; it will not render.',
  ))
})

test('case preflight ignores spine additional artwork slots when globally hidden', () => {
  const project = createDefaultProjectJewelCaseState('Test Game')
  const enabledEmptySlot = createDefaultCaseInsertImageSlot(
    'left-spine-artwork-1',
    'Artwork 1',
    { enabled: true },
  )
  const summary = buildCaseInsertExportPreflightSummary({
    caseInsert: {
      ...project,
      spine: {
        ...project.spine,
        left: {
          ...project.spine.left,
          additionalArtworkEnabled: false,
          artworkSlots: [enabledEmptySlot],
        },
      },
    },
    activeTemplatePane: 'tray',
    brandingSources: createDefaultBrandingSources(),
    dpi: 300,
  })

  assert.ok(!summary.warnings.some((warning) =>
    /Left spine Artwork 1/.test(warning)))
})

test('tray card preflight catches guide, image, text, and spine risks', () => {
  const project = createDefaultProjectJewelCaseState('Test Game')
  const trayLogo = createDefaultCaseInsertImageSlot(
    'tray-logo-1',
    'Tray logo',
    { enabled: true },
  )
  const longDescription = Array.from(
    { length: 18 },
    (_, index) => `Long description sentence ${index + 1} with print-risk detail.`,
  ).join(' ')
  const summary = buildCaseInsertExportPreflightSummary({
    caseInsert: {
      ...project,
      templates: {
        ...project.templates,
        tray: {
          ...project.templates.tray,
          background: createImageSlot(
            project.templates.tray.background,
            { width: 100, height: 100 },
          ),
          logoSlots: [trayLogo],
          textBlocks: project.templates.tray.textBlocks.map((textBlock) =>
            textBlock.id === 'tray-description'
              ? {
                  ...textBlock,
                  enabled: true,
                  value: longDescription,
                }
              : textBlock),
        },
      },
      spine: {
        ...project.spine,
        left: {
          ...project.spine.left,
          title: {
            ...project.spine.left.title,
            layout: {
              ...project.spine.left.title.layout,
              scale: 0.2,
            },
          },
        },
      },
      export: {
        ...project.export,
        guideIds: ['leftSpineBounds'],
      },
    },
    activeTemplatePane: 'tray',
    brandingSources: createDefaultBrandingSources(),
    dpi: 300,
  })

  assert.equal(summary.hasWarnings, true)
  assert.ok(summary.warnings.includes(GUIDE_MARKS_EXPORT_WARNING))
  assert.ok(summary.warnings.some((warning) =>
    /Tray Card background is 100 x 100px/.test(warning)))
  assert.ok(summary.warnings.includes(
    'Tray logo is enabled, but no image is selected; it will not render.',
  ))
  assert.ok(summary.warnings.some((warning) =>
    /Description may overflow its text box/.test(warning)))
  assert.match(summary.message, /Spine regions: Included/)
})

test('case preflight accepts built-in visual assets without asset-origin warnings', () => {
  const project = createCleanCoverProject()
  const summary = buildCaseInsertExportPreflightSummary({
    caseInsert: {
      ...project,
      templates: {
        ...project.templates,
        cover: {
          ...project.templates.cover,
          logoSlots: [
            createBundledSlot('cover-logo-1', 'Developer logo', 'case-logo:developer'),
          ],
          markSlots: [
            createBundledSlot('cover-rating-1', 'ESRB E', 'case-rating:ESRB:E'),
            createBundledSlot('cover-media-1', 'DVD', 'case-media:dvd:light'),
            createBundledSlot(
              'cover-platform-1',
              'Windows',
              'case-platform:windows:color',
            ),
            createBundledSlot('cover-technical-1', 'Audio', 'case-technical:audio'),
          ],
        },
      },
    },
    activeTemplatePane: 'cover',
    brandingSources: createEnabledBundledMarkBrandingSources(),
    dpi: 300,
  })

  assert.ok(!summary.warnings.some((warning) =>
    /bundled|generic artwork|built-in .*artwork/i.test(warning)))
})

test('case preflight routes Tray and Spine artwork through shared viewport sampling evidence', () => {
  const project = createDefaultProjectJewelCaseState('Test Game')
  const trayArtwork = createViewportArtworkSlot(
    'tray-viewport-artwork',
    'Viewport screenshot',
    'backPanelSafe',
    'crop',
    {
      width: 100,
      height: 100,
      contentBounds: { x: 10, y: 20, width: 80, height: 60 },
    },
  )
  const spineArtwork = createViewportArtworkSlot(
    'left-spine-viewport-artwork',
    'Viewport spine art',
    'leftSpineSafe',
    'cover',
    { width: 20, height: 20 },
  )
  const caseInsert: ProjectJewelCaseState = {
    ...project,
    templates: {
      ...project.templates,
      tray: {
        ...project.templates.tray,
        additionalArtworkEnabled: true,
        artworkSlots: [trayArtwork],
      },
    },
    spine: {
      ...project.spine,
      left: {
        ...project.spine.left,
        additionalArtworkEnabled: true,
        artworkSlots: [spineArtwork],
      },
    },
  }
  const layout = createCaseInsertPngExportLayout(caseInsert, 'tray', { dpi: 300 })
  const trayResult = resolveCaseInsertArtworkViewportRenderArtifact({
    owner: 'tray',
    slot: trayArtwork,
    layout,
  })
  const spineResult = resolveCaseInsertArtworkViewportRenderArtifact({
    owner: 'left-spine',
    slot: spineArtwork,
    layout,
  })
  assert.equal(trayResult.status, 'resolved')
  assert.equal(spineResult.status, 'resolved')
  if (trayResult.status !== 'resolved' || spineResult.status !== 'resolved') {
    return
  }

  const summary = buildCaseInsertExportPreflightSummary({
    caseInsert,
    activeTemplatePane: 'tray',
    brandingSources: createDefaultBrandingSources(),
    dpi: 300,
  })
  const expectedTrayWarning = buildUpscaleWarnings(
    trayArtwork.label,
    trayResult.artifact.visibleSourceRect,
    trayResult.artifact.destinationRect,
  )[0]
  const expectedSpineWarning = buildUpscaleWarnings(
    `Left spine ${spineArtwork.label}`,
    spineResult.artifact.visibleSourceRect,
    spineResult.artifact.destinationRect,
  )[0]

  assert.ok(expectedTrayWarning)
  assert.ok(expectedSpineWarning)
  assert.ok(summary.warnings.includes(expectedTrayWarning))
  assert.ok(summary.warnings.includes(expectedSpineWarning))
  assert.ok(!summary.warnings.some((warning) =>
    warning.startsWith(`${trayArtwork.label} is 100 x 100px`)))
})

test('Archive Code warnings and printable payload belong only to the Back Panel', () => {
  const caseInsert = createDefaultProjectJewelCaseState()
  const brandingSources = createDefaultBrandingSources()
  const tray = caseInsert.templates.tray
  tray.archiveCode = { mode: 'scanner', source: 'archive', archiveId: '', x: 100, y: 100 }
  const summary = (activeTemplatePane: 'cover' | 'tray') =>
    buildCaseInsertExportPreflightSummary({ caseInsert, activeTemplatePane, brandingSources })
  assert.match(summary('tray').message, /Archive Code will not print.*archive ID/)
  assert.doesNotMatch(summary('cover').message, /archive code/i)
  tray.archiveCode.archiveId = 'ARC-1'
  assert.match(summary('tray').message, /Back Panel archive code: ARC-1/)
  assert.doesNotMatch(summary('tray').message, /Tray Card has no visible/)
  tray.archiveCode.mode = 'qr'
  assert.match(summary('tray').message, /Archive Code will not print.*Steam App ID/)
  tray.archiveCode.mode = 'off'
  assert.doesNotMatch(summary('tray').message, /archive code/i)
})
