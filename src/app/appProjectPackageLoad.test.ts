import { getRatingBadgePlaceholderImageUrl } from '../assets/assetManifest.ts'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

import {
  createBrandingSources,
} from '../caseInsert/brandingMarkTargetSourcesFixtures.ts'
import { createDefaultCaseInsertImageSlot } from '../caseInsert/defaults.ts'
import {
  createBlankJewelCaseSavedProject,
} from '../project/caseInsertProjectAdapters.ts'
import { CURRENT_PROJECT_SCHEMA_VERSION } from '../project/projectSchema.ts'
import type {
  ProjectCaseInsertReservedArtworkViewport,
} from '../project/projectTypes.ts'
import {
  PROJECT_PACKAGE_FAILURE_REGISTRY,
  createProjectPackageCommandFailure,
} from '../tauri/packageProjectFile.ts'
import {
  createProjectFileCommandFailure,
} from '../tauri/binaryProjectFile.ts'
import {
  stageAppProjectOpen,
  stageProjectPackageOpen,
  type ProjectOpenRestorationDependencies,
  type StageProjectPackageOpenParams,
} from './appProjectLoad.ts'

function restorationDependencies(): ProjectOpenRestorationDependencies {
  return {
    defaultSteamBannerLockupImageUrl: 'default-lockup.png',
    resolveBackgroundImageSize: async () => ({ width: 320, height: 200 }),
    caseInsertBrandingSources: createBrandingSources(),
  }
}

function productionPackageParams(
  contents: string,
  path = 'C:\\projects\\production.sbls',
) {
  return {
    ...restorationDependencies(),
    openDialog: async () => path,
    recognizeProjectFileFormatCommand: async () => 'sbls-package-v1' as const,
    readProjectFileCommand: async () => {
      throw new Error('Legacy reader must not receive package content.')
    },
    decodeProjectPackageFileCommand: async (decodedPath: string) => {
      assert.equal(decodedPath, path)
      return new TextEncoder().encode(contents)
    },
  }
}

function packageParams(
  hydratedBytes: Uint8Array,
  overrides: Partial<StageProjectPackageOpenParams> = {},
): StageProjectPackageOpenParams {
  return {
    ...restorationDependencies(),
    selectedPath: 'C:\\projects\\candidate.sbls',
    decodeProjectPackageFileCommand: async () => hydratedBytes,
    ...overrides,
  }
}

function discProjectWithBackground(imageDataUrl: string): string {
  return JSON.stringify({
    schemaVersion: CURRENT_PROJECT_SCHEMA_VERSION,
    projectType: 'disc',
    title: 'Packaged Disc',
    savedAt: '2026-07-28T12:00:00.000Z',
    game: {
      manualTitle: 'Packaged Disc',
      selectedSteamGame: null,
    },
    template: {
      type: 'disc',
      variant: 'standardPrintableDisc',
      customDimensions: null,
    },
    steamBackupLogo: { placement: 'top' },
    background: {
      scale: 1,
      offset: { x: 0, y: 0 },
      imageDataUrl,
    },
  })
}

const PACKAGE_CASE_VIEWPORT: ProjectCaseInsertReservedArtworkViewport = {
  kind: 'sbls/case-insert-artwork-viewport',
  formatVersion: 1,
  templateId: 'jewelCase',
  templateRevision: null,
  coordinateBasis: 'frontSafe',
  widthPercent: 32,
  heightPercent: 24,
  focalPosition: { xPercent: 40, yPercent: 60 },
  zoom: 1.4,
}

test('package staging accepts current and migrated Disc JSON through the shared owner', async () => {
  for (const fixturePath of [
    'fixtures/projects/full-branding.sbls.json',
    'fixtures/projects/legacy-minimal-0.1.0.sbls.json',
  ]) {
    const contents = await readFile(fixturePath, 'utf8')
    const bytes = new TextEncoder().encode(contents)
    const before = bytes.slice()
    let decodedPath = ''
    const result = await stageProjectPackageOpen(packageParams(bytes, {
      selectedPath: 'D:\\packages\\disc-project.sbls',
      decodeProjectPackageFileCommand: async (path) => {
        decodedPath = path
        return bytes
      },
    }))

    assert.equal(result.status, 'success', fixturePath)
    assert.equal(decodedPath, 'D:\\packages\\disc-project.sbls')
    assert.deepEqual(bytes, before)
    if (result.status !== 'success') continue
    assert.equal(result.value.projectType, 'disc')
    assert.equal(result.value.persistenceFormat, 'sbls-package-v1')
    assert.equal(result.value.selectedPath, decodedPath)
    assert.equal(
      result.value.normalizedProject.schemaVersion,
      CURRENT_PROJECT_SCHEMA_VERSION,
    )
    assert.equal(Object.isFrozen(result.value), true)
    assert.equal(Object.isFrozen(result.value.normalizedProject), true)
    assert.equal(Object.isFrozen(result.value.restoredProject), true)
  }
})

test('package staging accepts Case JSON through the same route and restore owner', async () => {
  const project = createBlankJewelCaseSavedProject('Packaged Case')
  project.editor = { activeCaseInsertTemplatePane: 'tray' }
  const bytes = new TextEncoder().encode(JSON.stringify(project))

  const result = await stageProjectPackageOpen(packageParams(bytes))

  assert.equal(result.status, 'success')
  if (result.status !== 'success') return
  assert.equal(result.value.projectType, 'caseInsert')
  assert.equal(result.value.persistenceFormat, 'sbls-package-v1')
  assert.equal(result.value.editorRoute.surface, 'back')
  assert.equal(result.value.restoredProject.activeCaseInsertTemplatePane, 'tray')
  assert.deepEqual(
    result.value.normalizedProject.caseInsert,
    result.value.restoredProject.caseInsert,
  )
  assert.equal(Object.isFrozen(result.value.normalizedProject), true)
})

test('hydrated Case package JSON restores exact viewport state with its artwork', async () => {
  const project = createBlankJewelCaseSavedProject('Packaged Viewport Case')
  project.caseInsert.templates.cover.artworkSlots = [{
    ...createDefaultCaseInsertImageSlot('cover-artwork-1', 'Artwork 1', {
      enabled: true,
      fit: 'contain',
    }),
    imageDataUrl: 'data:image/png;base64,cGFja2FnZS12aWV3cG9ydA==',
    imageSource: {
      source: 'embedded',
      sourceId: null,
      sourceLabel: 'Hydrated package artwork',
      sourceUrl: null,
    },
    imageSize: { width: 1200, height: 900 },
    reservedArtworkViewport: structuredClone(PACKAGE_CASE_VIEWPORT),
  }]

  const result = await stageProjectPackageOpen(packageParams(
    new TextEncoder().encode(JSON.stringify(project)),
  ))

  assert.equal(result.status, 'success')
  if (result.status !== 'success') return
  assert.equal(result.value.projectType, 'caseInsert')
  const normalizedSlot = result.value.normalizedProject.caseInsert
    .templates.cover.artworkSlots[0]
  const restoredSlot = result.value.restoredProject.caseInsert
    .templates.cover.artworkSlots[0]
  assert.deepEqual(
    normalizedSlot?.reservedArtworkViewport,
    PACKAGE_CASE_VIEWPORT,
  )
  assert.deepEqual(
    restoredSlot?.reservedArtworkViewport,
    PACKAGE_CASE_VIEWPORT,
  )
  assert.equal(
    restoredSlot?.imageDataUrl,
    'data:image/png;base64,cGFja2FnZS12aWV3cG9ydA==',
  )
  assert.equal(
    restoredSlot?.imageSource?.sourceLabel,
    'Hydrated package artwork',
  )
  assert.deepEqual(
    result.value.caseInsertPresetRecovery?.persistedState.attachment,
    { status: 'unattached' },
  )
})

test('production composition restores representative full Disc package state immutably', async () => {
  const contents = await readFile('fixtures/projects/full-branding.sbls.json', 'utf8')
  const result = await stageAppProjectOpen(productionPackageParams(contents))

  assert.equal(result.status, 'success')
  if (result.status !== 'success') return
  assert.equal(result.value.projectType, 'disc')
  assert.equal(result.value.persistenceFormat, 'sbls-package-v1')
  assert.equal(Object.isFrozen(result.value), true)
  assert.equal(Object.isFrozen(result.value.normalizedProject), true)
  assert.equal(Object.isFrozen(result.value.restoredProject), true)
  assert.doesNotMatch(
    JSON.stringify(result.value.normalizedProject),
    // Match package metadata keys, not the valid hydrated steamArtworkAssetId.
    /"(?:packageVersion|manifest\.json|bindings|archiveEntry|assetId)"\s*:/i,
  )
})

test('production composition restores cover, tray, and both Case spines including disabled remembered assets', async () => {
  const project = createBlankJewelCaseSavedProject('Full Package Case')
  const rememberedAsset = 'data:image/png;base64,remembered'
  project.caseInsert.templates.cover.background = {
    ...project.caseInsert.templates.cover.background,
    enabled: false,
    imageDataUrl: rememberedAsset,
    imageSize: { width: 640, height: 480 },
  }
  project.caseInsert.templates.tray.textBlocks[0] = {
    ...project.caseInsert.templates.tray.textBlocks[0],
    value: 'Hydrated tray text',
  }
  project.caseInsert.spine.left.title = {
    ...project.caseInsert.spine.left.title,
    value: 'Hydrated left spine',
  }
  project.caseInsert.spine.right.title = {
    ...project.caseInsert.spine.right.title,
    value: 'Hydrated right spine',
  }

  const result = await stageAppProjectOpen(
    productionPackageParams(JSON.stringify(project)),
  )

  assert.equal(result.status, 'success')
  if (result.status !== 'success') return
  assert.equal(result.value.projectType, 'caseInsert')
  assert.equal(result.value.persistenceFormat, 'sbls-package-v1')
  const restored = result.value.restoredProject.caseInsert
  assert.equal(restored.templates.cover.background.enabled, false)
  assert.equal(restored.templates.cover.background.imageDataUrl, rememberedAsset)
  assert.equal(restored.templates.tray.textBlocks[0]?.value, 'Hydrated tray text')
  assert.equal(restored.spine.left.title.value, 'Hydrated left spine')
  assert.equal(restored.spine.right.title.value, 'Hydrated right spine')
  assert.equal(Object.isFrozen(restored.templates.cover), true)
  assert.equal(Object.isFrozen(restored.templates.tray), true)
  assert.equal(Object.isFrozen(restored.spine.left), true)
  assert.equal(Object.isFrozen(restored.spine.right), true)
})

test('hydrated asset data reaches existing background inspection without package metadata', async () => {
  const asset = 'data:image/bmp;base64,Qk0='
  const inspected: string[] = []
  const result = await stageProjectPackageOpen(packageParams(
    new TextEncoder().encode(discProjectWithBackground(asset)),
    {
      resolveBackgroundImageSize: async (imageDataUrl) => {
        inspected.push(imageDataUrl)
        return { width: 1, height: 1 }
      },
    },
  ))

  assert.equal(result.status, 'success')
  assert.deepEqual(inspected, [asset])
  if (result.status !== 'success') return
  assert.equal(result.value.restoredProject.backgroundImageUrl, asset)
  const candidateText = JSON.stringify(result.value)
  assert.doesNotMatch(candidateText, /packageVersion|manifest\.json|bindings/i)
})

test('strict UTF-8 failure is typed and does not mutate caller-owned bytes', async () => {
  const bytes = new Uint8Array([0xc3, 0x28])
  const before = bytes.slice()

  const result = await stageProjectPackageOpen(packageParams(bytes))

  assert.equal(result.status, 'failure')
  assert.deepEqual(bytes, before)
  if (result.status !== 'failure') return
  assert.equal(result.error.code, 'project.package.hydrated-json-invalid')
  assert.equal(result.error.recoverable, true)
  assert.deepEqual(result.error.cause, { stage: 'binding-hydration' })
  assert.equal(
    result.error.userMessage,
    PROJECT_PACKAGE_FAILURE_REGISTRY[
      'project.package.hydrated-json-invalid'
    ].message,
  )
})

test('package staging preserves all 27 exact package failure mappings', async () => {
  for (const [code, definition] of Object.entries(
    PROJECT_PACKAGE_FAILURE_REGISTRY,
  )) {
    const expected = createProjectPackageCommandFailure(
      code as keyof typeof PROJECT_PACKAGE_FAILURE_REGISTRY,
      'asset-validation',
    )
    const result = await stageProjectPackageOpen(packageParams(
      new Uint8Array(),
      {
        decodeProjectPackageFileCommand: async () => { throw expected },
      },
    ))

    assert.equal(result.status, 'failure', code)
    if (result.status !== 'failure') continue
    assert.equal(result.error.code, code)
    assert.equal(result.error.userMessage, definition.message)
    assert.equal(result.error.recoverable, definition.recoverable)
    assert.deepEqual(result.error.cause, { stage: 'asset-validation' })
    assert.doesNotMatch(result.error.userMessage, /private|path|decoder/i)
  }
})

test('package staging preserves file failures and sanitizes unknown decode rejection', async () => {
  const fileFailure = createProjectFileCommandFailure(
    'project.read-failed',
    'permission-denied',
    'project-binary-read-open',
  )
  const known = await stageProjectPackageOpen(packageParams(
    new Uint8Array(),
    { decodeProjectPackageFileCommand: async () => { throw fileFailure } },
  ))
  assert.equal(known.status, 'failure')
  if (known.status === 'failure') {
    assert.equal(known.error.code, 'project.read-failed')
    assert.equal(known.error.userMessage, fileFailure.message)
    assert.deepEqual(known.error.cause, fileFailure.cause)
  }

  const unknown = await stageProjectPackageOpen(packageParams(
    new Uint8Array(),
    {
      decodeProjectPackageFileCommand: async () => {
        throw new Error('SECRET decode rejection')
      },
    },
  ))
  assert.equal(unknown.status, 'failure')
  if (unknown.status === 'failure') {
    assert.equal(unknown.error.code, 'project.read-failed')
    assert.doesNotMatch(JSON.stringify(unknown.error), /SECRET/)
  }
})

test('shared schema taxonomy is unchanged for package-hydrated JSON', async () => {
  const cases = [
    ['{not-json', 'project.parse-failed'],
    [
      JSON.stringify({ schemaVersion: CURRENT_PROJECT_SCHEMA_VERSION }),
      'project.validation-failed',
    ],
    [JSON.stringify({ schemaVersion: '9.9.9' }), 'project.migration-failed'],
  ] as const

  for (const [contents, expectedCode] of cases) {
    const result = await stageProjectPackageOpen(packageParams(
      new TextEncoder().encode(contents),
    ))
    assert.equal(result.status, 'failure')
    if (result.status === 'failure') {
      assert.equal(result.error.code, expectedCode)
    }
  }
})

test('existing background inspection failure remains typed and mutation-free', async () => {
  const result = await stageProjectPackageOpen(packageParams(
    new TextEncoder().encode(
      discProjectWithBackground('data:image/png;base64,bad'),
    ),
    {
      resolveBackgroundImageSize: async () => {
        throw new Error('private decoder detail')
      },
    },
  ))

  assert.equal(result.status, 'failure')
  if (result.status === 'failure') {
    assert.equal(
      result.error.code,
      'project.background-image-resolution-failed',
    )
    assert.doesNotMatch(result.error.userMessage, /private/)
  }
})

test('fresh Case Open restores registered rating art on each surface and retains custom and hidden slots', async () => {
  const project = createBlankJewelCaseSavedProject('Packaged Case rating')
  const { templates, spine } = project.caseInsert
  project.metadata = { ...project.metadata!, ratingSystem: 'ESRB', ratingValue: 'T' }
  const surfaceIds = ['cover', 'tray', 'left', 'right']
  const expectedUrl = getRatingBadgePlaceholderImageUrl({ ratingSystem: 'ESRB', ratingValue: 'T' })
  for (const [index, surface] of [templates.cover, templates.tray, spine.left, spine.right].entries()) {
    const id = surfaceIds[index] + '-rating'
    surface.markSlots = [{
      ...createDefaultCaseInsertImageSlot(id, 'Teen badge'),
      enabled: index !== 1, imageDataUrl: null,
      imageSource: { source: 'placeholder', sourceId: 'case-rating:ESRB:T' },
      imageSize: { width: 60, height: 91 },
      layout: { x: 22, y: 24, scale: 1, rotation: 0 },
    }]
  }
  const uploaded = { ...spine.left.markSlots[0], id: 'custom-rating', imageDataUrl: 'data:image/png;base64,dXBsb2Fk',
    imageSource: { source: 'custom' as const, sourceId: 'case-rating:ESRB:T' } }
  spine.left.markSlots.push(uploaded)
  const result = await stageProjectPackageOpen(packageParams(new TextEncoder().encode(JSON.stringify(project))))
  assert.equal(result.status, 'success')
  if (result.status !== 'success' || result.value.projectType !== 'caseInsert') return
  for (const state of [result.value.normalizedProject.caseInsert, result.value.restoredProject.caseInsert]) {
    const sides = [state.templates.cover, state.templates.tray, state.spine.left, state.spine.right]
    for (const [index, side] of sides.entries()) {
      const slot = side.markSlots[0]
      assert.equal(slot.id, surfaceIds[index] + '-rating')
      assert.equal(slot.enabled, index !== 1)
      assert.deepEqual(slot.layout, { x: 22, y: 24, scale: 1, rotation: 0 })
      assert.equal(slot.imageDataUrl, expectedUrl)
    }
    assert.equal(state.spine.left.markSlots[1].imageDataUrl, uploaded.imageDataUrl)
  }
})
