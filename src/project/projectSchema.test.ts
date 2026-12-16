import assert from 'node:assert/strict'
import test from 'node:test'
import { createCaseInsertProjectSnapshot } from './caseInsertProjectAdapters.ts'
import { normalizeParsedProject } from './normalizeProject.ts'
import {
  CURRENT_PROJECT_SCHEMA_VERSION,
  LEGACY_PROJECT_SCHEMA_VERSION,
  PREVIOUS_PROJECT_SCHEMA_VERSION,
  PROJECT_SCHEMA_VERSION_0_2_0,
  ProjectSchemaError,
  getAcceptedProjectSchemaVersions,
  getSavedProjectSchemaIssues,
  migrateProjectSchemaRecord,
  parseProjectJsonRecord,
  parseSavedProjectContents,
  validateSavedProjectSchema,
} from './projectSchema.ts'

function createDiscProjectFixture(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: CURRENT_PROJECT_SCHEMA_VERSION,
    projectType: 'disc',
    title: 'Saved Disc',
    savedAt: '2026-06-03T12:00:00.000Z',
    game: {
      manualTitle: 'Saved Disc',
      selectedSteamGame: null,
    },
    template: {
      type: 'disc',
      variant: 'standardPrintableDisc',
      customDimensions: null,
    },
    steamBackupLogo: {
      placement: 'top',
    },
    background: {
      scale: 1,
      offset: { x: 0, y: 0 },
      imageDataUrl: null,
      note: 'schema parse fixture',
    },
    ...overrides,
  }
}

test('case insert snapshots use the shared current project schema version', () => {
  const project = createCaseInsertProjectSnapshot({
    manualGameTitle: 'Schema Fixture Case',
    activeCaseInsertTemplatePane: 'tray',
    savedAt: '2026-06-03T12:00:00.000Z',
  })

  assert.equal(project.schemaVersion, CURRENT_PROJECT_SCHEMA_VERSION)
  assert.equal(project.editor?.activeCaseInsertTemplatePane, 'tray')
  assert.deepEqual(getSavedProjectSchemaIssues(project), [])
  assert.doesNotThrow(() => validateSavedProjectSchema(project))
  const serialized = JSON.stringify(project)
  for (const sessionOnlyField of [
    'caseInsertPresetApplication',
    'applicationStateIdentity',
    'attachmentIdentity',
    'snapshotIdentity',
  ]) {
    assert.equal(serialized.includes(sessionOnlyField), false)
  }
})

test('Disc offset units round trip without rewriting old projects or accepting invalid sizes', () => {
  const { background } = createDiscProjectFixture()
  for (const offset of [{ x: 0, y: 38.1319689484827 }, { x: 0, y: 38.1319689484827, coordinateSize: 498 }]) {
    const project = createDiscProjectFixture({ background: { ...background, offset } })
    const parsed = parseSavedProjectContents(JSON.stringify(project))
    assert.ok(parsed.projectType === 'disc')
    assert.deepEqual(parsed.background.offset, offset)
  }
  for (const coordinateSize of [0, -1, 8.5, null, '498', Number.MAX_VALUE]) {
    const offset = { ...background.offset, coordinateSize }
    const project = createDiscProjectFixture({ background: { ...background, offset } })
    assert.throws(() => parseSavedProjectContents(JSON.stringify(project)), /coordinateSize/)
  }
})

test('project parse adapters preserve saved project payload compatibility', () => {
  const contents = JSON.stringify(createDiscProjectFixture())

  const parsedProject = parseSavedProjectContents(contents)

  assert.equal(parsedProject.schemaVersion, CURRENT_PROJECT_SCHEMA_VERSION)
  assert.deepEqual(normalizeParsedProject(contents), parsedProject)
})

test('registered 0.2.0 migration preserves Disc content without inventing editor state', () => {
  const legacyProject = createDiscProjectFixture({
    schemaVersion: PROJECT_SCHEMA_VERSION_0_2_0,
    title: 'Legacy Disc',
    logoAssets: {
      publisherLogoDataUrl: 'data:image/png;base64,cHVibGlzaGVy',
    },
  })
  const migratedProject = migrateProjectSchemaRecord(legacyProject)
  const { schemaVersion: legacyVersion, ...legacyContent } = legacyProject
  const { schemaVersion: migratedVersion, ...migratedContent } = migratedProject

  assert.equal(legacyVersion, PROJECT_SCHEMA_VERSION_0_2_0)
  assert.equal(migratedVersion, CURRENT_PROJECT_SCHEMA_VERSION)
  assert.deepEqual(migratedContent, legacyContent)
  assert.equal(migratedProject.editor, undefined)
  assert.equal(
    JSON.stringify(migratedProject).includes('completedSlotIds'),
    false,
  )
  assert.deepEqual(getSavedProjectSchemaIssues(migratedProject), [])
  assert.deepEqual(getAcceptedProjectSchemaVersions(), [
    CURRENT_PROJECT_SCHEMA_VERSION,
    PREVIOUS_PROJECT_SCHEMA_VERSION,
    PROJECT_SCHEMA_VERSION_0_2_0,
    LEGACY_PROJECT_SCHEMA_VERSION,
  ])
})

test('registered 0.3.0 migration advances only the schema version', () => {
  const previousProject = createDiscProjectFixture({
    schemaVersion: PREVIOUS_PROJECT_SCHEMA_VERSION,
    title: 'Schema 0.3 Disc',
  })
  const before = structuredClone(previousProject)
  const migratedProject = migrateProjectSchemaRecord(previousProject)
  const { schemaVersion: previousVersion, ...previousContent } = previousProject
  const { schemaVersion: migratedVersion, ...migratedContent } = migratedProject

  assert.equal(previousVersion, PREVIOUS_PROJECT_SCHEMA_VERSION)
  assert.equal(migratedVersion, CURRENT_PROJECT_SCHEMA_VERSION)
  assert.deepEqual(migratedContent, previousContent)
  assert.deepEqual(previousProject, before)
})

test('schema 0.3.0 Case migration does not infer a reserved artwork viewport', () => {
  const previousProject = structuredClone(createCaseInsertProjectSnapshot({
    manualGameTitle: 'No Inferred Viewport',
  })) as unknown as Record<string, unknown>
  previousProject.schemaVersion = PREVIOUS_PROJECT_SCHEMA_VERSION
  const serializedPrevious = JSON.stringify(
    previousProject,
    (key, value: unknown) => key === 'reservedArtworkViewport'
      ? undefined
      : value,
  )
  const withoutViewport = JSON.parse(serializedPrevious) as Record<string, unknown>
  const before = structuredClone(withoutViewport)

  const migratedProject = migrateProjectSchemaRecord(withoutViewport)

  assert.equal(migratedProject.schemaVersion, CURRENT_PROJECT_SCHEMA_VERSION)
  assert.equal(
    JSON.stringify(migratedProject).includes('reservedArtworkViewport'),
    false,
  )
  assert.deepEqual(withoutViewport, before)
})

test('older Case schemas migrate to explicit unattached preset state without inference', () => {
  const legacy = createCaseInsertProjectSnapshot({
    manualGameTitle: 'Matching Geometry Is Not Attachment',
  }) as unknown as Record<string, unknown>
  legacy.schemaVersion = LEGACY_PROJECT_SCHEMA_VERSION
  delete legacy.caseInsertLayoutPreset

  const migrated = migrateProjectSchemaRecord(legacy)

  assert.equal(migrated.schemaVersion, CURRENT_PROJECT_SCHEMA_VERSION)
  assert.deepEqual(migrated.caseInsertLayoutPreset, {
    kind: 'sbls/case-insert-layout-preset-project-state',
    formatVersion: 1,
    applicationRevision: 0,
    attachment: { status: 'unattached' },
  })
  assert.equal(legacy.schemaVersion, LEGACY_PROJECT_SCHEMA_VERSION)
  assert.equal('caseInsertLayoutPreset' in legacy, false)
  assert.deepEqual(getSavedProjectSchemaIssues(migrated), [])
})

test('malformed optional guided editor metadata does not block project parsing', () => {
  for (const editor of [
    'malformed',
    { guidedLayout: null },
    {
      guidedLayout: {
        id: 'disc:guided-layout:future',
        version: 'future',
        omittedSlotIds: [42],
        completedSlotIds: [42],
      },
    },
  ]) {
    const project = createDiscProjectFixture({ editor })
    assert.deepEqual(getSavedProjectSchemaIssues(project), [])
    assert.doesNotThrow(() => parseSavedProjectContents(JSON.stringify(project)))
  }
})

test('the current schema accepts guided completion and payloads without it', () => {
  const guidedLayout = {
    id: 'disc:guided-layout:classic-top-title',
    version: 1,
    omittedSlotIds: ['disc:guided:rating-badge:primary'],
    completedSlotIds: ['disc:guided:game-title:primary'],
  }

  for (const editor of [
    { guidedLayout },
    { guidedLayout: { ...guidedLayout, completedSlotIds: undefined } },
  ]) {
    const project = createDiscProjectFixture({ editor })
    assert.deepEqual(getSavedProjectSchemaIssues(project), [])
    assert.doesNotThrow(() => parseSavedProjectContents(JSON.stringify(project)))
  }
})

test('project parser rejects malformed JSON and non-object roots', () => {
  assert.throws(
    () => parseProjectJsonRecord('{not-json'),
    (error) =>
      error instanceof ProjectSchemaError &&
      /not valid JSON/.test(error.message),
  )

  assert.throws(
    () => parseSavedProjectContents('[]'),
    (error) =>
      error instanceof ProjectSchemaError &&
      /root must be a JSON object/.test(error.message),
  )
})

test('project parser rejects unsupported schema versions before restore', () => {
  const contents = JSON.stringify(createDiscProjectFixture({
    schemaVersion: '9.9.9',
    title: 'Future Project',
  }))

  assert.throws(
    () => parseSavedProjectContents(contents),
    (error) =>
      error instanceof ProjectSchemaError &&
      /Unsupported project schema version 9\.9\.9/.test(error.message),
  )
})

test('project validation rejects invalid optional route metadata', () => {
  const issues = getSavedProjectSchemaIssues(createDiscProjectFixture({
    projectType: 'poster',
    editor: {
      projectType: 'poster',
      workspace: 'home',
    },
  }))

  assert.ok(
    issues.includes('projectType must be "disc" or "caseInsert" when present.'),
  )
  assert.ok(
    issues.includes(
      'editor.projectType must be "disc" or "caseInsert" when present.',
    ),
  )
  assert.ok(
    issues.includes(
      'editor.workspace must be "disc" or "caseInsert" when present.',
    ),
  )
})

test('project schema migrations apply before current validation', () => {
  const legacyProject = createDiscProjectFixture({
    schemaVersion: '0.0.9',
    title: 'Legacy Disc',
  })

  const migratedProject = migrateProjectSchemaRecord(legacyProject, [
    {
      from: '0.0.9',
      to: CURRENT_PROJECT_SCHEMA_VERSION,
      migrate: (project) => ({
        ...project,
        schemaVersion: CURRENT_PROJECT_SCHEMA_VERSION,
      }),
    },
  ])

  assert.equal(migratedProject.schemaVersion, CURRENT_PROJECT_SCHEMA_VERSION)
  assert.deepEqual(getSavedProjectSchemaIssues(migratedProject), [])
})

test('project schema migrations must return the declared target version', () => {
  assert.throws(
    () =>
      migrateProjectSchemaRecord({ schemaVersion: '0.0.1' }, [
        {
          from: '0.0.1',
          to: '0.0.2',
          migrate: (project) => ({
            ...project,
            schemaVersion: '0.0.1',
          }),
        },
      ]),
    (error) =>
      error instanceof ProjectSchemaError &&
      /produced schemaVersion 0\.0\.1/.test(error.message),
  )
})

test('project validation catches malformed case insert state', () => {
  const issues = getSavedProjectSchemaIssues({
    ...createCaseInsertProjectSnapshot({
      manualGameTitle: 'Broken Case',
      savedAt: '2026-06-12T12:00:00.000Z',
    }),
    caseInsert: {
      templateType: 'posterCase',
      templates: [],
      export: {
        surfaces: ['front', 42],
      },
    },
  })

  assert.ok(
    issues.includes(
      'caseInsert.templateType must be a supported case insert template type.',
    ),
  )
  assert.ok(issues.includes('caseInsert.templates must be an object when present.'))
  assert.ok(
    issues.includes(
      'caseInsert.export.surfaces must be an array of strings when present.',
    ),
  )
})

test('project validation catches missing required disc save sections', () => {
  const issues = getSavedProjectSchemaIssues({
    schemaVersion: CURRENT_PROJECT_SCHEMA_VERSION,
    title: 'Broken Disc',
    savedAt: '2026-06-12T12:00:00.000Z',
    game: {
      manualTitle: 'Broken Disc',
      selectedSteamGame: null,
    },
    template: {
      type: 'disc',
      variant: 'standardPrintableDisc',
    },
    steamBackupLogo: {
      placement: 'top',
    },
  })

  assert.ok(issues.includes('background must be an object for disc projects.'))
})
