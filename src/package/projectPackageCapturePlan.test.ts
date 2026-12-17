import { getMediaMarkPlaceholderImageUrl, getRatingBadgePlaceholderImageUrl } from '../assets/assetManifest.ts'
import assert from 'node:assert/strict'
import test from 'node:test'

import { DISC_MEDIA_MARK_OPTIONS, MEDIA_MARK_OPTIONS } from '../project/mediaMarkCatalog.ts'
import { normalizeProjectMediaMark } from '../project/projectMediaMark.ts'
import { addTechnicalMarkAsset, updateTechnicalMarkToggle } from '../project/projectTechnicalMarks.ts'
import { restoreCaseInsertProjectState } from '../project/projectCaseInsert.ts'
import { createBlankDiscSavedProject } from '../project/blankDiscProject.ts'
import { createProjectSnapshot } from '../project/createProjectSnapshot.ts'
import {
  createBlankJewelCaseSavedProject,
} from '../project/caseInsertProjectAdapters.ts'
import { CURRENT_PROJECT_SCHEMA_VERSION } from '../project/projectSchema.ts'
import { ProjectArtworkReference } from '../image/projectArtworkReference.ts'
import { captureLifecycleProjectSnapshot, createCanonicalProjectComparisonValue,
  isCommittedDiscProject, materializeDiscProject } from '../lifecycle/canonicalProject.ts'
import type {
  ProjectCaseInsertImageSlot,
  SavedCaseInsertProject,
  SavedDiscProject,
} from '../project/projectTypes.ts'
import {
  createProjectPackageCapturePlan as createPlan,
  locateProjectPackageCaptures,
  type ProjectPackageAssetCapture,
} from './projectPackageCapturePlan.ts'

const DATA_URL = 'data:image/png;base64,iVBORw0KGgo='

// Every populated source fixture also checks the transport location against
// the independently resolved closed path, including repeated array owners.
function createProjectPackageCapturePlan(project: SavedDiscProject | SavedCaseInsertProject) {
  for (const { container, key, path } of locateProjectPackageCaptures(project)) {
    const resolved = path.slice(1).split('/').reduce(
      (value, segment) => value?.[segment], project,
    )
    assert.equal(resolved, container?.[key], path)
  }
  return createPlan(project)
}


function byOwner(
  captures: readonly ProjectPackageAssetCapture[],
  ownerId: ProjectPackageAssetCapture['ownerId'],
) {
  return captures.find((capture) => capture.ownerId === ownerId)
}

function createDiscProject(title: string): SavedDiscProject {
  return {
    schemaVersion: CURRENT_PROJECT_SCHEMA_VERSION,
    projectType: 'disc',
    title,
    savedAt: '2026-07-29T00:00:00.000Z',
    game: { manualTitle: title, selectedSteamGame: null },
    template: {
      type: 'disc',
      variant: 'standardPrintableDisc',
      customDimensions: null,
    },
    steamBackupLogo: {
      placement: 'top',
      lockupImageDataUrl: null,
      lockupImageSize: null,
    },
    background: {
      enabled: true,
      scale: 1,
      offset: { x: 0, y: 0 },
      imageDataUrl: null,
      imageSize: null,
      note: 'package planner fixture',
    },
    logoAssets: {
      additionalDeveloperLogos: [],
      additionalPublisherLogos: [],
    },
    titleArtwork: {},
    additionalArtwork: { enabled: false, elements: [] },
    platformMarks: { values: [], assets: {} },
    technicalMarks: { values: [], assets: {}, additionalAssets: {} },
  }
}

function surfaces(project: SavedCaseInsertProject) {
  return [
    project.caseInsert.templates.cover,
    project.caseInsert.templates.tray,
    project.caseInsert.spine.left,
    project.caseInsert.spine.right,
  ] as const
}

function customSlot(
  source: ProjectCaseInsertImageSlot,
  id: string,
  enabled: boolean,
): ProjectCaseInsertImageSlot {
  return {
    ...structuredClone(source),
    id,
    enabled,
    imageDataUrl: DATA_URL,
    imageSource: { source: 'uploaded', sourceId: `${id}:source` },
    imageSize: { width: 1, height: 1 },
  }
}

test('blank Disc and Case projects use only closed, safe package-v1 decisions', () => {
  const disc = createProjectSnapshot({
    manualGameTitle: 'Blank Disc',
    savedAt: '2026-07-29T00:00:00.000Z',
  })
  const discPlan = createProjectPackageCapturePlan(disc)
  assert.equal(discPlan.version, 1)
  assert.equal(discPlan.captures.length, 18)
  assert.equal(
    discPlan.captures.some(
      ({ decision }) => decision.kind === 'unsupported-nonportable-asset',
    ),
    false,
  )
  assert.deepEqual(byOwner(discPlan.captures, 'disc.steam-banner')?.decision, {
    kind: 'qualified-built-in',
    compatibilityId: 'steam-banner:banner-lockup',
  })
  assert.deepEqual(byOwner(discPlan.captures, 'disc.logo.developer')?.decision, {
    kind: 'qualified-built-in',
    compatibilityId: 'logo:developer',
  })
  assert.deepEqual(byOwner(discPlan.captures, 'disc.logo.publisher')?.decision, {
    kind: 'qualified-built-in',
    compatibilityId: 'logo:publisher',
  })

  const caseProject = createBlankJewelCaseSavedProject('Blank Case')
  const casePlan = createProjectPackageCapturePlan(caseProject)
  assert.equal(
    casePlan.captures.some(
      ({ decision }) => decision.kind === 'unsupported-nonportable-asset',
    ),
    false,
  )
  assert.deepEqual(
    casePlan.captures
      .filter(({ ownerId }) => ownerId.endsWith('.banner'))
      .map(({ ownerId, decision }) => [ownerId, decision]),
    [
      ['case.cover.banner', {
        kind: 'qualified-built-in',
        compatibilityId: 'steam-banner:banner-lockup',
      }],
      ['case.tray.banner', {
        kind: 'qualified-built-in',
        compatibilityId: 'steam-banner:banner-lockup',
      }],
      ['case.spine-left.banner', {
        kind: 'qualified-built-in',
        compatibilityId: 'steam-banner:spine-icon',
      }],
      ['case.spine-right.banner', {
        kind: 'qualified-built-in',
        compatibilityId: 'steam-banner:spine-icon',
      }],
    ],
  )
})

test('every package artwork binding has an exact revision reference and a lossless portable projection', () => {
  let count = 0
  for (const project of [createBlankDiscSavedProject(), createBlankJewelCaseSavedProject('Registry coverage')]) {
    if (project.projectType === 'caseInsert') {
      for (const surface of surfaces(project)) {
        surface.titleArtwork.defaultSteamLogo = {
          imageDataUrl: DATA_URL, imageSize: { width: 1, height: 1 },
          steamArtworkAssetId: 'remembered', sourceLabel: 'Fixture',
        }
        surface.artworkSlots = [customSlot(surface.background, 'art', false)]
        surface.logoSlots = [customSlot(surface.background, 'logo', false)]
        surface.markSlots = [customSlot(surface.background, 'mark', false)]
      }
    }
    // Populate every container this canonical default exposes, independent of
    // the reference path matcher. The package registry provides the oracle.
    const supplied = locateProjectPackageCaptures(project).filter(({ container }) => container)
    for (const { container, key } of supplied) Object.defineProperty(container, key, {
      value: DATA_URL, writable: true, enumerable: true, configurable: true,
    })
    const captured = captureLifecycleProjectSnapshot(project)
    assert.ok(!createCanonicalProjectComparisonValue(captured).includes(DATA_URL))
    const portable = isCommittedDiscProject(captured) ? materializeDiscProject(captured) :
      structuredClone(captured) as typeof project
    // Case preset attachment data has its own Save projection; the artwork
    // plan only depends on editor content, not the attachment companion.
    assert.deepEqual(createPlan(portable), createPlan(project))
    const bindings = locateProjectPackageCaptures(captured as unknown as typeof project)
    for (const { capture, container, key } of bindings) {
      if (capture.decision.kind !== 'project-owned-data-url') continue
      assert.ok(container)
      assert.ok(ProjectArtworkReference.forProperty(container, key), capture.ownerId)
      count++
    }
  }
  assert.ok(count >= 28)
})

test('Disc traversal includes retained custom alternatives and deterministic arrays', () => {
  const project = createDiscProject('Full Disc')
  project.background.enabled = false
  project.background.imageDataUrl = DATA_URL
  project.background.imageSource = { source: 'uploaded', sourceId: 'background' }
  project.background.imageSize = { width: 1, height: 1 }
  project.titleArtwork!.imageDataUrl = DATA_URL
  project.titleArtwork!.imageSize = { width: 1, height: 1 }
  project.titleArtwork!.defaultSteamLogo = {
    imageDataUrl: DATA_URL,
    imageSize: { width: 1, height: 1 },
    steamArtworkAssetId: 'retained-default',
  }
  project.logoAssets!.additionalDeveloperLogos = [
    {
      id: 'developer-retained',
      imageDataUrl: DATA_URL,
      imageSource: { source: 'uploaded', sourceId: 'developer-retained' },
      imageSize: { width: 1, height: 1 },
    },
  ]
  project.additionalArtwork!.elements = [
    {
      id: 'first',
      imageDataUrl: DATA_URL,
      imageSize: { width: 1, height: 1 },
      sourceId: 'retained-first',
      layout: { enabled: false, scale: 1, x: 0, y: 0 },
    },
    {
      id: 'second',
      imageDataUrl: DATA_URL,
      imageSize: { width: 1, height: 1 },
      sourceId: 'selected-second',
      layout: { enabled: true, scale: 1, x: 0, y: 0 },
    },
  ]
  project.platformMarks!.assets.windows = {
    source: 'custom',
    theme: 'windows11',
    customImageDataUrl: DATA_URL,
    customImageSize: { width: 1, height: 1 },
    layout: { enabled: false, scale: 1, x: 0, y: 0 },
  }
  project.technicalMarks!.additionalAssets.audio = [
    {
      id: 'remembered-audio',
      source: 'custom',
      customImageDataUrl: DATA_URL,
      customImageSize: { width: 1, height: 1 },
    },
  ]

  const plan = createProjectPackageCapturePlan(project)
  const customOwners = plan.captures
    .filter(({ decision }) => decision.kind === 'project-owned-data-url')
    .map(({ ownerId }) => ownerId)
  assert.deepEqual(customOwners, [
    'disc.background',
    'disc.logo.developer.additional.0',
    'disc.title.current',
    'disc.title.default',
    'disc.artwork.additional.0',
    'disc.artwork.additional.1',
    'disc.platform.windows',
    'disc.technical.audio.additional.0',
  ])
})

test('Case traversal covers all four surfaces and disabled remembered arrays', () => {
  const project = createBlankJewelCaseSavedProject('Full Case')
  const expectedOwners: string[] = []
  surfaces(project).forEach((surface, index) => {
    surface.background = customSlot(surface.background, `background-${index}`, false)
    surface.titleArtwork = customSlot(surface.titleArtwork, `title-${index}`, true)
    surface.titleArtwork.defaultSteamLogo = {
      imageDataUrl: DATA_URL,
      imageSize: { width: 1, height: 1 },
      steamArtworkAssetId: `default-${index}`,
    }
    surface.artworkSlots = [customSlot(surface.background, `art-${index}`, false)]
    surface.logoSlots = [customSlot(surface.background, `logo-${index}`, false)]
    surface.markSlots = [customSlot(surface.background, `mark-${index}`, false)]
    const surfaceId = ['cover', 'tray', 'spine-left', 'spine-right'][index]
    expectedOwners.push(
      `case.${surfaceId}.background`,
      `case.${surfaceId}.title.current`,
      `case.${surfaceId}.title.default`,
      `case.${surfaceId}.artwork.0`,
      `case.${surfaceId}.logo.0`,
      `case.${surfaceId}.mark.0`,
    )
  })

  const plan = createProjectPackageCapturePlan(project)
  assert.deepEqual(
    plan.captures
      .filter(({ decision }) => decision.kind === 'project-owned-data-url')
      .map(({ ownerId }) => ownerId),
    expectedOwners,
  )
})

test('Case rating capture keeps the registered badge portable and preserves custom bytes', () => {
  const project = createBlankJewelCaseSavedProject('Case rating')
  const cover = project.caseInsert.templates.cover
  const slot = customSlot(cover.background, 'cover-badge', true)
  slot.imageSource = { source: 'placeholder', sourceId: 'case-rating:ESRB:T' }
  cover.markSlots = [slot]
  const decision = () =>
    byOwner(createPlan(project).captures, 'case.cover.mark.0')?.decision

  slot.imageDataUrl = getRatingBadgePlaceholderImageUrl({
    ratingSystem: 'ESRB', ratingValue: 'T',
  })
  assert.deepEqual(decision(), {
    kind: 'qualified-built-in', compatibilityId: 'rating:ESRB:T',
  })
  slot.imageDataUrl = DATA_URL
  assert.deepEqual(decision(), { kind: 'project-owned-data-url' })
  slot.imageSource.source = 'custom'
  assert.deepEqual(decision(), { kind: 'project-owned-data-url' })
  slot.imageSource = { source: 'placeholder', sourceId: 'case-rating:ESRB:T:extra' }
  slot.imageDataUrl = null
  assert.deepEqual(decision(), { kind: 'unsupported-nonportable-asset' })
})

test('Case package Open restores qualified media marks on all surfaces and preserves custom or hidden choices', () => {
  const project = createBlankJewelCaseSavedProject('Case media')
  const { templates, spine } = project.caseInsert
  const surfaces = [templates.cover, templates.tray, spine.left, spine.right]
  const targets = ['cover', 'tray', 'spine-left', 'spine-right'] as const
  for (const [index, surface] of surfaces.entries()) {
    const theme = index === 0 ? 'light' : 'dark'
    surface.markSlots = [{
      ...templates.tray.background,
      id: 'manual-media-placement',
      enabled: index !== 0,
      layout: { x: 32, y: 68, rotation: 90, scale: 0.7 },
      imageSource: { source: 'placeholder', sourceId: `case-media:dataDisc:${theme}` },
      imageDataUrl: getMediaMarkPlaceholderImageUrl('dataDisc', theme),
    }]
    assert.deepEqual(byOwner(createPlan(project).captures, `case.${targets[index]}.mark.0`)?.decision,
      { kind: 'qualified-built-in', compatibilityId: `media:dataDisc:${theme}` })
    // A package registry reference hydrates as provenance plus a null byte leaf.
    surface.markSlots[0].imageDataUrl = null
  }
  const opened = restoreCaseInsertProjectState(project).caseInsert
  for (const [index, surface] of [opened.templates.cover, opened.templates.tray, opened.spine.left, opened.spine.right].entries()) {
    const slot = surface.markSlots[0]
    assert.equal(slot.imageDataUrl, getMediaMarkPlaceholderImageUrl('dataDisc', index === 0 ? 'light' : 'dark'))
    assert.equal(slot.enabled, index !== 0)
    assert.deepEqual(slot.layout, surfaces[index].markSlots[0].layout)
  }

  const slot = templates.tray.markSlots[0]
  slot.imageSource = { source: 'custom', sourceId: 'case-media:dataDisc:dark' }
  assert.equal(restoreCaseInsertProjectState(project).caseInsert.templates.tray.markSlots[0].imageDataUrl, null)
  slot.imageDataUrl = DATA_URL
  assert.equal(restoreCaseInsertProjectState(project).caseInsert.templates.tray.markSlots[0].imageDataUrl, DATA_URL)
  assert.deepEqual(byOwner(createPlan(project).captures, 'case.tray.mark.0')?.decision, { kind: 'project-owned-data-url' })
})

test('Case reserved artwork viewport remains non-asset state beside its captured image', () => {
  const withoutViewport = createBlankJewelCaseSavedProject('Viewport Case')
  withoutViewport.caseInsert.templates.tray.artworkSlots = [
    customSlot(
      withoutViewport.caseInsert.templates.tray.background,
      'reserved-back-panel-artwork',
      true,
    ),
  ]
  const withViewport = structuredClone(withoutViewport)
  withViewport.caseInsert.templates.tray.artworkSlots[0].reservedArtworkViewport = {
    kind: 'sbls/case-insert-artwork-viewport',
    formatVersion: 1,
    templateId: 'jewelCase',
    templateRevision: null,
    coordinateBasis: 'backPanelSafe',
    widthPercent: 26,
    heightPercent: 16,
    focalPosition: {
      xPercent: 50,
      yPercent: 50,
    },
    zoom: 1,
  }

  const withoutPlan = createProjectPackageCapturePlan(withoutViewport)
  const withPlan = createProjectPackageCapturePlan(withViewport)
  assert.deepEqual(withPlan, withoutPlan)
  assert.deepEqual(
    byOwner(withPlan.captures, 'case.tray.artwork.0')?.decision,
    { kind: 'project-owned-data-url' },
  )
  assert.equal(JSON.stringify(withPlan).includes('reservedArtworkViewport'), false)
  assert.equal(JSON.stringify(withPlan).includes('backPanelSafe'), false)
})

test('unsafe accepted-owner values fail closed while unrelated candidates are ignored', () => {
  const project = createProjectSnapshot({ manualGameTitle: 'Unsafe Disc' })
  project.background.imageDataUrl = 'blob:https://example.invalid/private'
  project.background.imageSource = { source: 'uploaded', sourceId: 'local-file' }
  project.ratingBadge = {
    source: 'placeholder',
    customImageDataUrl: 'blob:https://example.invalid/rating',
    customImageSize: null,
  }
  project.mediaMark = {
    value: 'dataDisc',
    source: 'placeholder',
    theme: 'light',
    customImageDataUrl: 'https://example.invalid/media.png',
    customImageSize: null,
  }
  project.platformMarks = {
    values: ['windows'],
    assets: {
      windows: {
        source: 'placeholder',
        theme: 'windows11',
        customImageDataUrl: 'blob:https://example.invalid/platform',
        customImageSize: null,
        layout: { enabled: true, scale: 1, x: 0, y: 0 },
      },
    },
  }
  project.technicalMarks = {
    values: ['audio'],
    assets: {
      audio: {
        source: 'placeholder',
        customImageDataUrl: 'https://example.invalid/audio.png',
        customImageSize: null,
        layout: { enabled: true, scale: 1, x: 0, y: 0 },
      },
    },
    additionalAssets: {},
  }
  Object.assign(project, {
    searchCandidates: [{ imageDataUrl: 'https://catalog.invalid/unaccepted.png' }],
  })

  const plan = createProjectPackageCapturePlan(project)
  for (const ownerId of [
    'disc.background',
    'disc.rating.custom',
    'disc.media.custom',
    'disc.platform.windows',
    'disc.technical.audio',
  ] as const) {
    assert.deepEqual(byOwner(plan.captures, ownerId)?.decision, {
      kind: 'unsupported-nonportable-asset',
    })
  }
  assert.equal(
    JSON.stringify(plan).includes('catalog.invalid'),
    false,
  )
})

test('built-in qualification is exact and rejects cross-platform theme aliases', () => {
  const project = createDiscProject('Theme Disc')
  project.platformMarks!.assets.linux = {
    source: 'placeholder',
    theme: 'windows11',
    customImageDataUrl: null,
    customImageSize: null,
    layout: { enabled: true, scale: 1, x: 0, y: 0 },
  }
  const plan = createProjectPackageCapturePlan(project)
  assert.deepEqual(byOwner(plan.captures, 'disc.platform.linux')?.decision, {
    kind: 'unsupported-nonportable-asset',
  })
  assert.deepEqual(byOwner(plan.captures, 'disc.media.custom')?.decision, {
    kind: 'no-accepted-asset',
  })
})

test('real blank Disc no-rating state does not invent an unsupported accepted image', () => {
  const project = createBlankDiscSavedProject()
  const ratingDecision = () => byOwner(
    createProjectPackageCapturePlan(project).captures,
    'disc.rating.custom',
  )?.decision
  assert.deepEqual(ratingDecision(), { kind: 'no-accepted-asset' })
  project.ratingBadge!.customImageSize = { width: 10, height: 10 }
  assert.deepEqual(ratingDecision(), { kind: 'unsupported-nonportable-asset' })
  project.ratingBadge!.customImageDataUrl = DATA_URL
  assert.deepEqual(ratingDecision(), { kind: 'project-owned-data-url' })
})

test('Disc catalog resolves exact built-in identities after restoration while Case stays unchanged', () => {
  assert.deepEqual(MEDIA_MARK_OPTIONS.map(({ value }) => value),
    ['bluRay', 'dvd', 'dvdRom', 'cdRom', 'dataDisc', 'installDisc'])
  assert.equal(new Set(DISC_MEDIA_MARK_OPTIONS.map(({ value }) => value)).size, 15)
  const project = createBlankDiscSavedProject()
  for (const { value } of DISC_MEDIA_MARK_OPTIONS) {
    for (const theme of ['light', 'dark'] as const) {
      project.mediaMark = normalizeProjectMediaMark({ value, theme })
      const plan = createProjectPackageCapturePlan(project)
      assert.deepEqual(byOwner(plan.captures, 'disc.media.custom')?.decision, {
        kind: 'qualified-built-in',
        compatibilityId: value === 'bluRay' ? 'media:bluRay' : `media:${value}:${theme}`,
      })
    }
  }
})

test('empty Custom preserves the fallback, while incomplete and accepted repeated assets remain protected', () => {
  const project = createBlankDiscSavedProject()
  const marks = addTechnicalMarkAsset(updateTechnicalMarkToggle(project.technicalMarks!, 'audio', true), 'audio')
  project.technicalMarks = marks
  const primary = marks.assets.audio!
  const repeat = marks.additionalAssets.audio![0]
  primary.source = repeat.source = project.mediaMark!.source = 'custom'
  const capture = () => createProjectPackageCapturePlan(project).captures
  for (const owner of ['disc.media.custom', 'disc.technical.audio', 'disc.technical.audio.additional.0'] as const) {
    assert.equal(byOwner(capture(), owner)?.decision.kind, 'qualified-built-in')
  }
  repeat.customImageSize = { width: 12, height: 12 }
  const repeated = () => byOwner(capture(), 'disc.technical.audio.additional.0')?.decision.kind
  assert.equal(repeated(), 'unsupported-nonportable-asset')
  repeat.customImageDataUrl = DATA_URL
  assert.equal(repeated(), 'project-owned-data-url')
})
