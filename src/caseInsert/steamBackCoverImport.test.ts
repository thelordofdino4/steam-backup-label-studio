import assert from 'node:assert/strict'
import { makeDiscSteamPngFixtures } from '../app/testing/discSteamPngFixtures.mjs'
import { createApplicationLifecycleCompositionRoot } from '../lifecycle/applicationLifecycleCompositionRoot.ts'
import { applyCaseSteamDocumentImport, readCaseSteamDocumentBasis } from '../app/appCaseSteamDocumentCommand.ts'
import { prepareCaseSteamImport } from '../lifecycle/caseSteamOperation.ts'
import { createLoadedProjectSession, selectIsActiveProjectDirty, updateLastEditorRoute } from '../lifecycle/projectSession.ts'
import { planCaseSteamDocumentImport } from '../app/appCaseSteamDocumentPlan.ts'
import { acceptTrayCopy, reviewTrayCopy } from './trayCopyChoice.ts'
import { caseInsertDocumentView } from './documentView.ts'
import { buildCaseInsertExportPreflightSummary } from '../export/caseInsertExportPreflight.ts'
import { updateCaseInsertPreviewTextDraftValue } from './previewTextEditing.ts'
import test from 'node:test'
import {
  createDefaultCaseInsertImageSlot,
  createDefaultProjectJewelCaseState,
} from './defaults.ts'
import {
  applyCaseInsertBackCoverLegalText,
  applySteamBackCoverImportToCaseInsert,
  getSteamBackCoverImportStatus,
} from './steamBackCoverImport.ts'
import {
  applyCaseInsertSteamImportBrandingDefaults,
  getCaseInsertRatingBadgeForSteamImport,
} from './steamImportBrandingDefaults.ts'
import {
  applySteamImportDefaultsToCaseInsert,
} from './steamImportDefaults.ts'
import {
  createCaseInsertProjectSnapshot,
  restoreCaseInsertProjectStateFromContents,
} from '../project/caseInsertProjectAdapters.ts'
import type {
  CaseInsertTitleArtworkImportSeed,
} from './titleArtwork.ts'
import {
  getImportedTrayTextLayout,
} from './defaultImportLayouts.ts'
import {
  getEnabledCaseInsertMarkSlotForKind,
} from './brandingMarkPlacement.ts'
import {
  syncProjectJewelCaseBrandingMarkSlots,
} from './brandingMarkSlots.ts'
import { createDefaultProjectLogoAssets } from '../project/projectLogoAssets.ts'
import { createDefaultProjectMediaMark } from '../project/projectMediaMark.ts'
import { createDefaultProjectMetadata } from '../project/projectMetadata.ts'
import {
  createDefaultProjectPlatformMarks,
} from '../project/projectPlatformMarks.ts'
import {
  createDefaultProjectRatingBadge,
} from '../project/projectRatingBadge.ts'
import {
  createDefaultProjectTechnicalMarks,
} from '../project/projectTechnicalMarks.ts'
import type {
  CaseInsertBrandingSourceCatalog,
} from './brandingSlotSources.ts'
import type { SteamImportedGame } from '../steam/steamApi.ts'
import type { RatingBoardCandidate } from '../steam/steamMetadataCandidates.ts'

function createSteamGame(
  overrides: Partial<SteamImportedGame> = {},
): SteamImportedGame {
  return {
    appId: 620,
    title: 'Portal 2',
    developer: ['Valve'],
    publisher: ['Valve'],
    releaseDate: '2011',
    shortDescription: 'The sequel to the acclaimed puzzle game.',
    detailedDescription: '',
    genres: ['Puzzle', 'Action'],
    categories: ['Single-player', 'Co-op', 'Steam Achievements'],
    minimumRequirements: '<strong>Minimum:</strong><br>OS: Windows XP',
    recommendedRequirements:
      '<strong>Recommended:</strong><br>OS: Windows 7<br>Memory: 2 GB RAM',
    legalNotice: '&copy; Valve Corporation. All rights reserved.',
    ratings: undefined,
    platforms: { windows: true, mac: true, linux: true },
    website: undefined,
    storeUrl: 'https://store.steampowered.com/app/620',
    artwork: [],
    ...overrides,
  }
}

function createEsrbRatingCandidate(
  overrides: Partial<RatingBoardCandidate> = {},
): RatingBoardCandidate {
  return {
    id: 'rating-steam-appdetails-esrb-m',
    boardId: 'esrb',
    boardLabel: 'ESRB',
    rawRating: 'm',
    displayRating: 'M',
    ratingSystem: 'ESRB',
    ratingValue: 'M',
    applyKind: 'rating',
    canApply: true,
    confidence: 'high',
    source: 'steam-appdetails',
    sourceLabel: 'Steam appdetails',
    sourceUrl: null,
    descriptors: [],
    reasons: ['Steam appdetails includes ESRB rating data.'],
    ...overrides,
  }
}

function createBrandingSources(
  overrides: Partial<CaseInsertBrandingSourceCatalog> = {},
): CaseInsertBrandingSourceCatalog {
  return {
    projectMetadata: createDefaultProjectMetadata(),
    projectLogoAssets: createDefaultProjectLogoAssets(),
    projectRatingBadge: createDefaultProjectRatingBadge(),
    projectMediaMark: createDefaultProjectMediaMark(),
    projectPlatformMarks: createDefaultProjectPlatformMarks(),
    projectTechnicalMarks: createDefaultProjectTechnicalMarks(),
    ...overrides,
  }
}

function getTrayTextBlock(
  caseInsert: ReturnType<typeof createDefaultProjectJewelCaseState>,
  id: string,
) {
  const textBlock = caseInsert.templates.tray.textBlocks.find(
    (candidate) => candidate.id === id,
  )

  assert.ok(textBlock)

  return textBlock
}

function getTrayTextList(
  caseInsert: ReturnType<typeof createDefaultProjectJewelCaseState>,
  id: string,
) {
  const textList = caseInsert.templates.tray.textLists.find(
    (candidate) => candidate.id === id,
  )

  assert.ok(textList)

  return textList
}

function prepareImport(caseInsert = createDefaultProjectJewelCaseState(), game = createSteamGame()) {
  const prepared = applySteamImportDefaultsToCaseInsert({
    caseInsert, importedGame: game, legalText: game.legalNotice ?? '',
    replaceExisting: false, titleArtworkSeed: null, ratingCandidate: null,
    brandingSources: createBrandingSources(),
  })
  return { caseInsert: prepared, statusMessage: getSteamBackCoverImportStatus(prepared) }
}

for (const enabled of [false, true]) {
  test(`Case import preserves ${enabled ? 'enabled' : 'disabled'} text and describes the exact prepared after-state`, () => {
    const source = createDefaultProjectJewelCaseState()
    source.templates.tray.textBlocks.forEach((block) => { block.enabled = enabled })
    source.templates.tray.textLists.forEach((list) => { list.enabled = enabled })
    const before = structuredClone(source)
    const result = prepareImport(source)
    assert.deepEqual(source, before)
    assert.ok(result.caseInsert.templates.tray.textBlocks.every((block) => block.enabled === enabled))
    assert.ok(result.caseInsert.templates.tray.textLists.every((list) => list.enabled === enabled))
    assert.equal(result.statusMessage, getSteamBackCoverImportStatus(result.caseInsert))
    if (enabled) {
      assert.equal(result.statusMessage, 'Steam back-cover text: 5 enabled, 0 hidden. Existing visibility settings were preserved.')
    } else {
      assert.equal(result.statusMessage, 'Steam back-cover text: 0 enabled, 5 hidden. Choose Tray Card in Template, then Back. Enable text under Game Description Text, Feature Bullets / Callouts, System Requirements, Legal Info.')
    }
    const repeated = prepareImport(result.caseInsert)
    assert.deepEqual(repeated.caseInsert, result.caseInsert)
    assert.equal(repeated.statusMessage, result.statusMessage)
  })
}

test('fresh-default import truthfully reports hidden text without enabling unrelated content', () => {
  const result = prepareImport()
  assert.match(result.statusMessage, /0 enabled, 5 hidden/)
  assert.equal(getTrayTextBlock(result.caseInsert, 'tray-description').enabled, false)
  assert.equal(getTrayTextBlock(result.caseInsert, 'tray-description').source, 'steam')
})

test('mixed visibility guides only to sections with non-empty hidden Steam text', () => {
  const source = createDefaultProjectJewelCaseState()
  getTrayTextBlock(source, 'tray-description').enabled = true
  getTrayTextList(source, 'tray-feature-bullets').enabled = true
  const result = prepareImport(source)
  assert.equal(result.statusMessage, 'Steam back-cover text: 2 enabled, 3 hidden. Choose Tray Card in Template, then Back. Enable text under System Requirements, Legal Info.')
})

test('preserved manual overrides are not falsely reported as imported hidden content', () => {
  const source = createDefaultProjectJewelCaseState()
  const description = getTrayTextBlock(source, 'tray-description')
  description.source = 'manual'
  description.value = 'My own description.'
  description.enabled = true
  const result = prepareImport(source)
  assert.deepEqual(getTrayTextBlock(result.caseInsert, 'tray-description'), description)
  assert.match(result.statusMessage, /0 enabled, 4 hidden/)
  assert.doesNotMatch(result.statusMessage, /Game Description Text/)
})

test('empty import does not invent available or visible text', () => {
  const result = prepareImport(undefined, createSteamGame({
    shortDescription: '', detailedDescription: '', minimumRequirements: '',
    recommendedRequirements: '', legalNotice: '', categories: [], genres: [],
  }))
  assert.equal(result.statusMessage, 'No non-empty Steam back-cover text is available. Text visibility settings were preserved.')
})

test('Case save/load retains imported hidden copy, enabled copy, and manual override choices', () => {
  const source = createDefaultProjectJewelCaseState()
  const description = getTrayTextBlock(source, 'tray-description')
  description.value = 'Manual description'
  description.source = 'manual'
  description.enabled = false
  getTrayTextBlock(source, 'tray-minimum-requirements').enabled = true
  const result = prepareImport(source)
  const saved = createCaseInsertProjectSnapshot({ caseInsert: result.caseInsert, manualGameTitle: 'Portal 2' })
  const restored = restoreCaseInsertProjectStateFromContents(JSON.stringify(saved)).caseInsert
  assert.deepEqual(restored.templates.tray.textBlocks, result.caseInsert.templates.tray.textBlocks)
  assert.deepEqual(restored.templates.tray.textLists, result.caseInsert.templates.tray.textLists)
  assert.equal(getSteamBackCoverImportStatus(restored), result.statusMessage)
})

test('Steam Case defaults preserve Tray artwork and never provision preset screenshot slots', () => {
  const source = createDefaultProjectJewelCaseState('Portal 2')
  const customArtwork = createDefaultCaseInsertImageSlot(
    'tray-artwork-custom',
    'Custom supporting art',
    { enabled: true },
  )
  source.templates.tray.additionalArtworkEnabled = true
  source.templates.tray.artworkSlots = [customArtwork]
  const sourceSlots = source.templates.tray.artworkSlots
  const before = structuredClone(sourceSlots)

  const state = applySteamImportDefaultsToCaseInsert({
    caseInsert: source,
    importedGame: createSteamGame(),
    legalText: 'Copyright Valve Corporation.',
    replaceExisting: true,
    titleArtworkSeed: null,
    ratingCandidate: null,
    brandingSources: createBrandingSources(),
  })

  assert.strictEqual(state.templates.tray.artworkSlots, sourceSlots)
  assert.deepEqual(state.templates.tray.artworkSlots, before)
  assert.deepEqual(
    state.templates.tray.artworkSlots
      .filter(({ id }) => /^tray-artwork-[123]$/.test(id)),
    [],
  )
})

test('Steam import seeds tray card back-cover text fields', () => {
  const state = applySteamBackCoverImportToCaseInsert(
    createDefaultProjectJewelCaseState(),
    createSteamGame(),
  )
  const tray = state.templates.tray

  assert.equal(
    getTrayTextBlock(state, 'tray-description').value,
    'The sequel to the acclaimed puzzle game.',
  )
  assert.equal(getTrayTextBlock(state, 'tray-description').enabled, false)
  assert.equal(getTrayTextBlock(state, 'tray-description').source, 'steam')
  assert.equal(getTrayTextBlock(state, 'tray-description').align, 'left')
  assert.deepEqual(
    getTrayTextBlock(state, 'tray-description').layout,
    getImportedTrayTextLayout('tray-description')?.layout,
  )
  assert.equal(
    getTrayTextBlock(state, 'tray-minimum-requirements').value,
    'Minimum:\nOS: Windows XP',
  )
  assert.deepEqual(
    getTrayTextBlock(state, 'tray-minimum-requirements').layout,
    getImportedTrayTextLayout('tray-minimum-requirements')?.layout,
  )
  assert.equal(
    getTrayTextBlock(state, 'tray-recommended-requirements').value,
    'Recommended:\nOS: Windows 7\nMemory: 2 GB RAM',
  )
  assert.deepEqual(
    getTrayTextBlock(state, 'tray-recommended-requirements').layout,
    getImportedTrayTextLayout('tray-recommended-requirements')?.layout,
  )
  assert.equal(
    getTrayTextBlock(state, 'tray-copyright-text').value,
    '(c) Valve Corporation. All rights reserved.',
  )
  assert.deepEqual(
    getTrayTextBlock(state, 'tray-copyright-text').layout,
    getImportedTrayTextLayout('tray-copyright-text')?.layout,
  )
  assert.deepEqual(tray.textLists[0]?.items, [
    'Single-player',
    'Co-op',
    'Puzzle',
    'Action',
    'Steam Achievements',
  ])
  assert.equal(tray.textLists[0]?.enabled, false)
  assert.equal(tray.textLists[0]?.source, 'steam')
  assert.deepEqual(
    getTrayTextList(state, 'tray-feature-bullets').layout,
    getImportedTrayTextLayout('tray-feature-bullets')?.layout,
  )
})

test('Steam import preserves enabled tray text fields while updating game text', () => {
  const state = createDefaultProjectJewelCaseState()
  const enabledDescription = state.templates.tray.textBlocks.map((textBlock) =>
    textBlock.id === 'tray-description'
      ? { ...textBlock, enabled: true, value: '', source: 'steam' as const }
      : textBlock,
  )
  const updated = applySteamBackCoverImportToCaseInsert(
    {
      ...state,
      templates: {
        ...state.templates,
        tray: {
          ...state.templates.tray,
          textBlocks: enabledDescription,
        },
      },
    },
    createSteamGame({ shortDescription: 'Updated Steam copy.' }),
  )

  assert.equal(getTrayTextBlock(updated, 'tray-description').enabled, true)
  assert.equal(
    getTrayTextBlock(updated, 'tray-description').value,
    'Updated Steam copy.',
  )
})

test('Steam import preserves user-edited tray card text by default', () => {
  const state = createDefaultProjectJewelCaseState()
  const customDescription = state.templates.tray.textBlocks.map((textBlock) =>
    textBlock.id === 'tray-description'
      ? {
          ...textBlock,
          enabled: true,
          value: 'Custom back-cover copy',
          source: 'manual' as const,
          layout: {
            ...textBlock.layout,
            scale: 1.2,
            x: 12,
            y: 88,
          },
        }
      : textBlock,
  )
  const updated = applySteamBackCoverImportToCaseInsert(
    {
      ...state,
      templates: {
        ...state.templates,
        tray: {
          ...state.templates.tray,
          textBlocks: customDescription,
        },
      },
    },
    createSteamGame({ shortDescription: 'Steam copy.' }),
  )

  assert.equal(
    getTrayTextBlock(updated, 'tray-description').value,
    'Custom back-cover copy',
  )
  assert.equal(getTrayTextBlock(updated, 'tray-description').source, 'manual')
  assert.equal(getTrayTextBlock(updated, 'tray-description').layout.scale, 1.2)
  assert.equal(getTrayTextBlock(updated, 'tray-description').layout.x, 12)
  assert.equal(getTrayTextBlock(updated, 'tray-description').layout.y, 88)
})

test('Changing games preserves authored tray copy and its placement', () => {
  const state = createDefaultProjectJewelCaseState()
  const customDescription = state.templates.tray.textBlocks.map((textBlock) =>
    textBlock.id === 'tray-description'
      ? {
          ...textBlock,
          enabled: true,
          value: 'Previous game copy',
          source: 'manual' as const,
        }
      : textBlock,
  )
  const updated = applySteamBackCoverImportToCaseInsert(
    {
      ...state,
      templates: {
        ...state.templates,
        tray: {
          ...state.templates.tray,
          textBlocks: customDescription,
        },
      },
    },
    createSteamGame({ shortDescription: 'Next game copy.' }),
    { replaceExisting: true },
  )

  assert.equal(getTrayTextBlock(updated, 'tray-description').value, 'Previous game copy')
  assert.equal(getTrayTextBlock(updated, 'tray-description').source, 'manual')
  assert.deepEqual(
    getTrayTextBlock(updated, 'tray-description').layout,
    customDescription.find(block => block.id === 'tray-description')?.layout,
  )
})

test('case insert legal candidate applies to the tray card legal text', () => {
  const state = applyCaseInsertBackCoverLegalText(
    createDefaultProjectJewelCaseState(),
    '<p>&copy; Example Studio. All rights reserved.</p>',
  )
  const legalText = getTrayTextBlock(state, 'tray-copyright-text')

  assert.equal(legalText.enabled, true)
  assert.equal(legalText.source, 'steam')
  assert.equal(legalText.value, '(c) Example Studio. All rights reserved.')
})

test('Steam import branding defaults enable the cover ESRB rating badge', () => {
  const ratingCandidate = createEsrbRatingCandidate()
  const projectMetadata = {
    ...createDefaultProjectMetadata(),
    ratingSystem: 'ESRB' as const,
    ratingValue: 'M',
  }
  const projectRatingBadge = getCaseInsertRatingBadgeForSteamImport({
    projectMetadata,
    projectRatingBadge: createDefaultProjectRatingBadge(),
    ratingCandidate,
  })
  const state = applyCaseInsertSteamImportBrandingDefaults({
    caseInsert: createDefaultProjectJewelCaseState('Portal 2'),
    ratingCandidate,
    brandingSources: createBrandingSources({
      projectMetadata,
      projectRatingBadge,
    }),
  })
  const coverRatingSlot = getEnabledCaseInsertMarkSlotForKind(
    state.templates.cover.markSlots,
    'rating',
  )

  assert.equal(projectRatingBadge.layout.enabled, true)
  assert.equal(coverRatingSlot?.enabled, true)
  assert.equal(coverRatingSlot?.imageSource?.sourceId, 'case-rating:ESRB:M')
  assert.match(coverRatingSlot?.imageDataUrl ?? '', /rating-badge-esrb-m\.svg/)
  assert.equal(state.templates.tray.markSlots.length, 0)
  assert.equal(state.spine.left.markSlots.length, 0)
  assert.equal(state.spine.right.markSlots.length, 0)
})

test('Steam import branding broad sync does not create tray or spine ESRB badges', () => {
  const ratingCandidate = createEsrbRatingCandidate()
  const projectMetadata = {
    ...createDefaultProjectMetadata(),
    ratingSystem: 'ESRB' as const,
    ratingValue: 'M',
  }
  const projectRatingBadge = getCaseInsertRatingBadgeForSteamImport({
    projectMetadata,
    projectRatingBadge: createDefaultProjectRatingBadge(),
    ratingCandidate,
  })
  const brandingSources = createBrandingSources({
    projectMetadata,
    projectRatingBadge,
  })
  const importDefaultState = applyCaseInsertSteamImportBrandingDefaults({
    caseInsert: createDefaultProjectJewelCaseState('Portal 2'),
    ratingCandidate,
    brandingSources,
  })
  const syncedState = syncProjectJewelCaseBrandingMarkSlots(
    importDefaultState,
    brandingSources,
  )

  assert.equal(
    getEnabledCaseInsertMarkSlotForKind(
      syncedState.templates.cover.markSlots,
      'rating',
    )?.imageSource?.sourceId,
    'case-rating:ESRB:M',
  )
  assert.equal(syncedState.templates.tray.markSlots.length, 0)
  assert.equal(syncedState.spine.left.markSlots.length, 0)
  assert.equal(syncedState.spine.right.markSlots.length, 0)
})

test('Steam import defaults apply tray copy, title artwork seed, and cover rating defaults together', () => {
  const ratingCandidate = createEsrbRatingCandidate()
  const projectMetadata = {
    ...createDefaultProjectMetadata(),
    ratingSystem: 'ESRB' as const,
    ratingValue: 'M',
    copyrightText: 'Copyright 2011 Valve Corporation.',
  }
  const projectRatingBadge = getCaseInsertRatingBadgeForSteamImport({
    projectMetadata,
    projectRatingBadge: createDefaultProjectRatingBadge(),
    ratingCandidate,
  })
  const titleArtworkSeed: CaseInsertTitleArtworkImportSeed = {
    status: 'seeded',
    statusMessage: 'Using Steam logo as the case insert game logo.',
    image: {
      imageDataUrl: 'data:image/png;base64,title-logo',
      imageSize: { width: 320, height: 120 },
    },
    steamArtworkAsset: {
      id: 'steam-logo',
      label: 'Steam logo',
      url: 'https://cdn.example.test/logo.png',
      kind: 'logo',
    },
  }
  const state = applySteamImportDefaultsToCaseInsert({
    caseInsert: createDefaultProjectJewelCaseState('Portal 2'),
    importedGame: createSteamGame(),
    legalText: projectMetadata.copyrightText,
    replaceExisting: true,
    titleArtworkSeed,
    ratingCandidate,
    brandingSources: createBrandingSources({
      projectMetadata,
      projectRatingBadge,
    }),
  })
  const coverRatingSlot = getEnabledCaseInsertMarkSlotForKind(
    state.templates.cover.markSlots,
    'rating',
  )

  assert.equal(getTrayTextBlock(state, 'tray-description').source, 'steam')
  assert.equal(
    getTrayTextBlock(state, 'tray-copyright-text').value,
    'Copyright 2011 Valve Corporation.',
  )
  assert.equal(
    state.templates.cover.titleArtwork.imageDataUrl,
    'data:image/png;base64,title-logo',
  )
  assert.equal(
    state.templates.tray.titleArtwork.imageSource?.sourceId,
    'steam-logo',
  )
  assert.equal(state.spine.left.title.enabled, false)
  assert.equal(state.spine.right.title.enabled, false)
  assert.equal(coverRatingSlot?.enabled, true)
  assert.equal(coverRatingSlot?.imageSource?.sourceId, 'case-rating:ESRB:M')
  assert.equal(state.templates.tray.markSlots.length, 0)
  assert.equal(state.spine.left.markSlots.length, 0)
  assert.equal(state.spine.right.markSlots.length, 0)
})

test('Case Steam document plan keeps authored owners and matches the current defaults-plus-sync sequence', () => {
  const source = createDefaultProjectJewelCaseState('Previous title')
  source.templates.tray.additionalArtworkEnabled = true
  source.templates.tray.artworkSlots = [createDefaultCaseInsertImageSlot(
    'tray-artwork-author', 'Authored supporting art', { enabled: true },
  )]
  const current = createCaseInsertProjectSnapshot({
    caseInsert: source, savedAt: '2020-01-01T00:00:00.000Z', activeCaseInsertTemplatePane: 'tray',
    projectMetadata: { ...createDefaultProjectMetadata(), subtitle: 'Keep this edition' },
  })
  const before = structuredClone(current)
  const currentSources = createBrandingSources()
  const importedGame = createSteamGame()
  const autoRatingCandidate = createEsrbRatingCandidate()
  const { newer: png } = makeDiscSteamPngFixtures(1, importedGame.appId)
  const titleArtworkSeed: CaseInsertTitleArtworkImportSeed = {
    status: 'seeded', statusMessage: 'Imported test PNG',
    image: { imageDataUrl: png.dataUrl, imageSize: { width: png.width, height: png.height, contentBounds: png.bounds } },
    steamArtworkAsset: { id: 'fixture-logo', label: 'Fixture Steam logo',
      url: 'https://example.invalid/fixture.png', kind: 'logo' },
  }
  const projectMetadata = { ...current.metadata!, title: importedGame.title, steamAppId: '620',
    ratingSystem: 'ESRB' as const, ratingValue: 'M', copyrightText: 'Copyright Valve.' }
  const metadataPlan = {
    isDifferentSelectedSteamGame: true, autoRatingCandidate, autoLegalCandidate: null,
    nextProjectMetadata: projectMetadata, shouldResetGameScopedRating: true,
    shouldResetGameScopedLegal: true, shouldUpdateCopyrightDiscTextSource: false,
  }
  const result = planCaseSteamDocumentImport({
    current, importedGame, titleArtworkSeed, metadataPlan, brandingSources: currentSources,
  })
  assert.deepEqual(current, before)
  const sources = { ...currentSources, projectMetadata, projectRatingBadge: result.ratingBadge }
  const expected = syncProjectJewelCaseBrandingMarkSlots(applySteamImportDefaultsToCaseInsert({
    caseInsert: current.caseInsert, importedGame, legalText: projectMetadata.copyrightText,
    replaceExisting: true, titleArtworkSeed, ratingCandidate: autoRatingCandidate, brandingSources: sources,
  }), sources)
  const expectedSnapshot = createCaseInsertProjectSnapshot({
    caseInsert: expected, activeCaseInsertTemplatePane: 'tray', savedAt: current.savedAt,
    manualGameTitle: importedGame.title, selectedSteamGame: importedGame, projectMetadata,
  })
  assert.deepEqual(result.project, expectedSnapshot)
  assert.equal(result.project.editor?.activeCaseInsertTemplatePane, 'tray')
  assert.equal(result.project.metadata?.subtitle, 'Keep this edition')
  assert.equal(result.project.game.selectedSteamGame?.appId, 620)
  assert.deepEqual(result.project.caseInsert.templates.tray.artworkSlots, before.caseInsert.templates.tray.artworkSlots)
  assert.strictEqual(result.project.caseInsertLayoutPreset, current.caseInsertLayoutPreset)

  const state = updateLastEditorRoute(createLoadedProjectSession({
    sessionId: 'case-fixture', project: current, currentPath: 'saved.sbls',
    persistenceFormat: 'sbls-package-v1',
  }), { workspace: 'caseInsert', surface: 'spine' })
  const session = state.activeSession
  assert.equal(session?.kind, 'caseInsert')
  const input = { sessionId: 'case-fixture', expectedRevision: session.revision, proposed: result.project }
  assert.deepEqual(prepareCaseSteamImport(state, { ...input, expectedRevision: session.revision + 1 }), { status: 'stale' })
  assert.deepEqual(prepareCaseSteamImport(state, { ...input, proposed: {
    ...result.project, metadata: { ...projectMetadata, subtitle: 'Denied rewrite' },
  } }), { status: 'invalid' })
  assert.deepEqual(prepareCaseSteamImport(state, { ...input, proposed: {
    ...result.project, caseInsert: { ...result.project.caseInsert, export: { ...current.caseInsert.export, guideIds: ['frontSafe'] } },
  } }), { status: 'invalid' })
  assert.deepEqual(prepareCaseSteamImport(state, { ...input, proposed: {
    ...result.project, game: { ...result.project.game, selectedSteamGame: { ...importedGame, appId: 621 } },
  } }), { status: 'invalid' })
  const tray = result.project.caseInsert.templates.tray
  assert.deepEqual(prepareCaseSteamImport(state, { ...input, proposed: { ...result.project, caseInsert: {
    ...result.project.caseInsert, templates: {
      ...result.project.caseInsert.templates, tray: { ...tray, artworkSlots: [] },
    },
  } } }), { status: 'invalid' })
  const spine = result.project.caseInsert.spine
  assert.deepEqual(prepareCaseSteamImport(state, { ...input, proposed: {
    ...result.project, caseInsert: { ...result.project.caseInsert, spine: {
      ...spine, left: { ...spine.left, title: {
        ...spine.left.title, layout: { ...spine.left.title.layout, y: 81 },
      } },
    } },
  } }), { status: 'invalid' })
  const prepared = prepareCaseSteamImport(state, {
    ...input, proposed: { ...input.proposed, editor: { activeCaseInsertTemplatePane: 'cover' } },
  })
  assert.equal(prepared.status, 'prepared')
  const next = prepared.state.activeSession
  assert.equal(next?.kind, 'caseInsert')
  assert.equal(next.revision, session.revision + 1)
  assert.equal(next.currentPath, session.currentPath)
  assert.equal(next.cleanBaseline, session.cleanBaseline)
  assert.deepEqual(next.lastEditorRoute, session.lastEditorRoute)
  assert.deepEqual(next.project.editor, session.project.editor)
  assert.deepEqual(next.project.caseInsert, expectedSnapshot.caseInsert)
  assert.equal(next.project.game.selectedSteamGame?.appId, 620)
  for (const surface of [next.project.caseInsert.templates.cover, next.project.caseInsert.templates.tray,
    next.project.caseInsert.spine.left, next.project.caseInsert.spine.right]) {
    assert.equal(surface.titleArtwork.imageDataUrl, png.dataUrl)
    assert.equal(surface.titleArtwork.defaultSteamLogo?.imageDataUrl, png.dataUrl)
  }
  assert.equal(next.caseInsertPresetApplication.applicationRevision, session.caseInsertPresetApplication.applicationRevision + 1)
  assert.equal(selectIsActiveProjectDirty(state), false)
  assert.equal(selectIsActiveProjectDirty(prepared.state), true)
  assert.deepEqual(prepareCaseSteamImport(prepared.state, input), { status: 'stale' })
  assert.deepEqual(prepareCaseSteamImport(prepared.state, { ...input, expectedRevision: next.revision }), { status: 'no-op' })

  const root = createApplicationLifecycleCompositionRoot({ initialState: state, caseHistoryLimit: 2 })
  const basis = readCaseSteamDocumentBasis(root, session.project)
  assert.ok(basis)
  assert.equal(readCaseSteamDocumentBasis(root, next.project), null)
  const observed: unknown[] = []
  const stop = root.subscribe(({ lifecycle, capabilities }) => {
    if (!root.getStateSnapshot().caseSteamProjectionPending) return
    const session = lifecycle.activeSession
    assert.equal(session?.kind, 'caseInsert')
    observed.push(session.revision, session.project.game.selectedSteamGame?.appId,
      capabilities['export.png'].reasonCode, capabilities['case.layoutPreset.apply'].reasonCode,
      root.synchronizeCurrentProject({ sessionId: session.id, kind: 'caseInsert', project: current }))
    observed.push(root.acknowledgeCaseSteamProjection({
      sessionId: session.id, expectedGeneration: root.getStateSnapshot().generation, document: basis.current.project,
    }))
  })
  assert.equal(applyCaseSteamDocumentImport(root, { ...input, expectedGeneration: basis.expectedGeneration },
    run => run(), changed => { assert.equal(changed, true); observed.push('mirrored') }), true)
  stop()
  assert.deepEqual(observed, [next.revision, 620, 'export.case-steam-projection-pending',
    'case.layoutPreset.projection-pending', 'stale-session', 'invalid', 'mirrored'])
  const committedSession = root.getLifecycleState().activeSession
  assert.equal(committedSession?.kind, 'caseInsert')
  assert.equal(root.acknowledgeCaseSteamProjection({
    sessionId: next.id, expectedGeneration: root.getStateSnapshot().generation, document: committedSession.project,
  }), 'committed')
  assert.equal(root.getStateSnapshot().caseSteamProjectionPending, undefined)
  assert.ok(readCaseSteamDocumentBasis(root, committedSession.project))
  assert.deepEqual(root.getStateSnapshot().caseHistory?.past, [session.project])
  const step = (direction: 'undo' | 'redo', document: typeof session.project) => {
    assert.equal(root.stepCaseDocumentHistory({
      sessionId: session.id, expectedGeneration: root.getStateSnapshot().generation, direction,
    }), 'committed')
    assert.equal(root.getStateSnapshot().caseSteamProjectionPending, true)
    assert.equal(root.acknowledgeCaseSteamProjection({
      sessionId: session.id, expectedGeneration: root.getStateSnapshot().generation, document,
    }), 'committed')
    const accepted = root.getLifecycleState().activeSession
    assert.equal(accepted?.kind, 'caseInsert')
    assert.equal(accepted.currentPath, session.currentPath)
    assert.deepEqual(accepted.cleanBaseline, session.cleanBaseline)
    assert.deepEqual(accepted.lastEditorRoute, session.lastEditorRoute)
    assert.equal(accepted.caseInsertPresetApplication.attachment.status, 'unattached')
    return accepted
  }
  const undone = step('undo', session.project)
  assert.equal(undone.project, session.project)
  assert.equal(undone.revision, committedSession.revision + 1)
  assert.equal(undone.caseInsertPresetApplication.applicationRevision,
    committedSession.caseInsertPresetApplication.applicationRevision + 1)
  assert.equal(selectIsActiveProjectDirty(root.getLifecycleState()), false)
  const redone = step('redo', committedSession.project)
  assert.equal(redone.project, committedSession.project)
  assert.equal(redone.revision, undone.revision + 1)
  assert.equal(redone.caseInsertPresetApplication.applicationRevision,
    undone.caseInsertPresetApplication.applicationRevision + 1)
  assert.equal(selectIsActiveProjectDirty(root.getLifecycleState()), true)
  root.dispose()
})

test('a single imported requirements section uses the full row without moving an authored companion', () => {
  const game = createSteamGame({ recommendedRequirements: '' })
  const initial = createDefaultProjectJewelCaseState(game.title)
  const imported = applySteamBackCoverImportToCaseInsert(initial, game)
  const full = getTrayTextBlock(imported, 'tray-minimum-requirements')
  assert.equal(full.layout.width, 90)
  assert.equal(full.layout.x, 50)
  const authored = getTrayTextBlock(initial, 'tray-recommended-requirements')
  authored.value = 'Custom compatibility notes'
  const paired = applySteamBackCoverImportToCaseInsert(initial, game)
  assert.equal(getTrayTextBlock(paired, 'tray-minimum-requirements').layout.width, 43)
  assert.deepEqual(getTrayTextBlock(paired, 'tray-recommended-requirements'), authored)
})

test('explicit shorter copy improves actual Tray preflight, preserves source and survives reopening and reimport', () => {
  const game = createSteamGame({
    shortDescription: 'Travel through an abandoned research station and recover its lost records. '.repeat(24).trim(),
    categories: Array.from({ length: 14 }, (_, i) => `Mission ${i + 1}: navigate the research station and recover missing supplies`),
  })
  const sources = createBrandingSources()
  const state = applySteamBackCoverImportToCaseInsert(createDefaultProjectJewelCaseState(), game)
  const description = getTrayTextBlock(state, 'tray-description')
  const features = getTrayTextList(state, 'tray-feature-bullets')
  for (const target of [description, features]) target.enabled = true
  assert.equal(description.value, game.shortDescription)
  assert.ok(features.items.length > 5)
  const project = createCaseInsertProjectSnapshot({ caseInsert: state, selectedSteamGame: game })
  const root = createApplicationLifecycleCompositionRoot({ initialState: createLoadedProjectSession({
    sessionId: 'tray-fit', currentPath: 'tray.sbls', persistenceFormat: 'sbls-package-v1', project,
  }), caseHistoryLimit: 4 })
  const read = () => {
    const session = root.getLifecycleState().activeSession
    assert.ok(session?.kind === 'caseInsert')
    return session
  }
  const warnings = () => buildCaseInsertExportPreflightSummary({
    activeTemplatePane: 'tray', caseInsert: caseInsertDocumentView(read().project.caseInsert), brandingSources: sources,
  }).warnings.filter(line => /overflow|crowded/.test(line) && /^(Description|Feature bullets)/.test(line))
  const before = warnings()
  assert.equal(before.length, 2, JSON.stringify(before))
  const first = reviewTrayCopy(read(), description.id, sources)!
  const oldList = reviewTrayCopy(read(), features.id, sources)!
  assert.deepEqual(first.choices.slice(0, 3).map(option => option.label), ['Short', 'Medium', 'Full'])
  const selected = first.choices.find(option => option.id === 'short')!
  assert.equal(acceptTrayCopy(root, first, 'missing'), 'invalid')
  assert.equal(acceptTrayCopy(root, first, 'short'), 'committed')
  assert.equal(acceptTrayCopy(root, oldList, '1'), 'stale')
  const nextList = reviewTrayCopy(read(), features.id, sources)!
  assert.ok(nextList.choices.some(option => option.id === '6'))
  assert.ok(nextList.suggested)
  assert.equal(acceptTrayCopy(root, nextList, '1'), 'committed')
  assert.deepEqual(warnings(), [])
  assert.equal(acceptTrayCopy(root, reviewTrayCopy(read(), features.id, sources)!, '1'), 'no-op')
  for (const direction of ['undo', 'redo'] as const) {
    assert.equal(root.stepCaseDocumentHistory({ sessionId: read().id, expectedGeneration: root.getStateSnapshot().generation, direction }), 'committed')
    assert.equal(root.acknowledgeCaseSteamProjection({ sessionId: read().id, expectedGeneration: root.getStateSnapshot().generation, document: read().project }), 'committed')
    assert.equal(warnings().length, direction === 'undo' ? 1 : 0)
    assert.equal(getTrayTextBlock(caseInsertDocumentView(read().project.caseInsert), description.id).value, selected.text)
  }
  const saved = createCaseInsertProjectSnapshot({
    caseInsert: caseInsertDocumentView(read().project.caseInsert), selectedSteamGame: read().project.game.selectedSteamGame,
  })
  const opened = restoreCaseInsertProjectStateFromContents(JSON.stringify(saved))
  assert.deepEqual(opened.selectedSteamGame, JSON.parse(JSON.stringify(game)))
  const reopened = applySteamBackCoverImportToCaseInsert(opened.caseInsert, game)
  assert.equal(getTrayTextBlock(reopened, description.id).value, selected.text)
  assert.deepEqual(getTrayTextList(reopened, features.id).items, [features.items[0]])
  for (const target of [getTrayTextBlock(reopened, description.id), getTrayTextList(reopened, features.id)]) {
    assert.equal(target.source, 'steam-selected')
    assert.equal(target.enabled, true)
  }
  assert.deepEqual(getTrayTextBlock(reopened, description.id).layout, description.layout)
  assert.deepEqual(getTrayTextList(reopened, features.id).layout, features.layout)
  const manual = updateCaseInsertPreviewTextDraftValue(reopened, {
    scope: 'templateTextList', paneId: 'tray', textListId: features.id,
  }, 'Handwritten feature')
  const repeated = applySteamBackCoverImportToCaseInsert(manual, game)
  assert.deepEqual(getTrayTextList(repeated, features.id).items, ['Handwritten feature'])
  assert.equal(getTrayTextList(repeated, features.id).source, 'manual')
})

test('a legacy selection without prior copy can receive text while an authored blank stays blank', () => {
  const game = createSteamGame()
  const blank = createDefaultProjectJewelCaseState()
  const oldSelection = createSteamGame({ shortDescription: '', detailedDescription: '', categories: [], genres: [] })
  const imported = applySteamBackCoverImportToCaseInsert(blank, game, { previousGame: oldSelection })
  assert.equal(getTrayTextBlock(imported, 'tray-description').value, game.shortDescription)
  assert.equal(getTrayTextList(imported, 'tray-feature-bullets').source, 'steam')
  const cleared = updateCaseInsertPreviewTextDraftValue(imported, {
    scope: 'templateTextList', paneId: 'tray', textListId: 'tray-feature-bullets',
  }, '')
  const refreshed = applySteamBackCoverImportToCaseInsert(cleared, game, { previousGame: game })
  assert.deepEqual(getTrayTextList(refreshed, 'tray-feature-bullets').items, [])
  assert.equal(getTrayTextList(refreshed, 'tray-feature-bullets').source, 'manual')
})

test('dense requirements and legal copy give actionable advice without a replacement command', () => {
  const dense = 'Retain every line of this exact required wording. '.repeat(100).trim()
  const game = createSteamGame({ minimumRequirements: dense, legalNotice: dense })
  const state = applySteamBackCoverImportToCaseInsert(createDefaultProjectJewelCaseState(), game)
  for (const id of ['tray-minimum-requirements', 'tray-copyright-text']) getTrayTextBlock(state, id).enabled = true
  const project = createCaseInsertProjectSnapshot({ caseInsert: state, selectedSteamGame: game })
  const root = createApplicationLifecycleCompositionRoot({ initialState: createLoadedProjectSession({
    sessionId: 'tray-notices', currentPath: 'notices.sbls', persistenceFormat: 'sbls-package-v1', project,
  }) })
  const session = root.getLifecycleState().activeSession
  assert.ok(session?.kind === 'caseInsert')
  for (const id of ['tray-minimum-requirements', 'tray-copyright-text']) {
    const review = reviewTrayCopy(session, id, createBrandingSources())!
    assert.equal(review.current.text, dense)
    assert.match(review.advice, /feature/)
    assert.deepEqual(review.choices, [])
    assert.equal(acceptTrayCopy(root, review, 'short'), 'invalid')
    assert.equal(root.getLifecycleState().activeSession, session)
  }
})

test('repeat import recognizes legacy fitted values and protects older unmarked manual bullet edits', () => {
  const game = createSteamGame({ shortDescription: 'Read the research journal. '.repeat(42), categories: Array.from({ length: 9 }, (_, i) => 'Feature ' + i), genres: [] })
  const original = applySteamBackCoverImportToCaseInsert(createDefaultProjectJewelCaseState(), game, { descriptionVariant: 'medium' })
  const list = getTrayTextList(original, 'tray-feature-bullets')
  list.items = list.items.slice(0, 5)
  const repeated = applySteamBackCoverImportToCaseInsert(original, game, { previousGame: game })
  assert.deepEqual(getTrayTextBlock(repeated, 'tray-description'), getTrayTextBlock(original, 'tray-description'))
  assert.deepEqual(getTrayTextList(repeated, list.id), list)
  list.items[2] = 'Previously authored in preview'
  const refreshed = applySteamBackCoverImportToCaseInsert(original, game, { previousGame: game })
  const protectedList = getTrayTextList(refreshed, list.id)
  assert.deepEqual(protectedList.items, list.items)
  assert.equal(protectedList.source, 'manual')
})
