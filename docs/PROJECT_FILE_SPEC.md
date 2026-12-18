# Project File Specification
> Status: Authoritative save/load schema reference.
> Purpose: Hydrated `SavedProject` schema, current/legacy JSON compatibility, validation, normalization, and migrations.
> Read when: Save/load, schema, migration, project-file, or package-format work.
> Authoritative source: This document for hydrated saved-project fields and migrations; `PROJECT_PACKAGE_FORMAT_CONTRACT.md` for target package/container behavior; SDD for architecture boundaries.
> Last reviewed against `origin/main` at `dde67fac36de8f473c4ca7082e123ef801810a95` plus the focused Case reserved-artwork viewport runtime and Jewel Case Essentials revision-2 checkpoints documented below.


Last refreshed: 2026-08-22.

## Purpose

Project files let users save and reopen disc-label designs. The same JSON
project format also stores active jewel case insert projects for the current
case insert editor surface.

A project file should store enough state to restore the current editor state
without depending on the original local files after reload when assets have been
embedded.

Application-session metadata is outside this schema. A native current path,
`legacy-json`/`sbls-package-v1` persistence identity, in-memory session ID,
clean baseline, persisted-content revision, derived dirty state, lifecycle
busy state, feedback, focus, and dialog state must not become serialized merely
to implement the draft target lifecycle in
[`APPLICATION_COMMAND_AND_PROJECT_LIFECYCLE_CONTRACT.md`](APPLICATION_COMMAND_AND_PROJECT_LIFECYCLE_CONTRACT.md).
That contract owns target command/session semantics; this specification remains
authoritative for every persisted field and migration, including current
case-editor metadata.

The active `ProjectSession` model has one Case-only
`caseInsertPresetApplication` companion. It contains canonical attachment
state, a distinct application revision, assignment/context identity, recovery
status, and the deterministic application-state identity. It deliberately
contains no second Case aggregate: authoritative visual content remains solely
at `ProjectSession.project.caseInsert`. Schema `0.4.0` persists a narrow
projection of that companion as `caseInsertLayoutPreset`; the lifecycle owner
reconstructs transient assignment/session identity from the complete recovered
aggregate. The persisted companion projection and application revision are not
clean-baseline or canonical dirty-comparison inputs. Adoption receipts, busy
ownership, store generations, authorization snapshots, and transient CAS data
remain session-only.

The source adoption owner now retains one validated, versioned,
operation-discriminated success bundle. A pure lifecycle preparer binds that
bundle to the exact source `ProjectSession` in a complete deterministic
successor-authorization envelope, and the corresponding pure commit performs a
full-session compare-and-swap before returning the complete successor session
and existing adoption receipt together. `ProjectSession` has no version
discriminator; the adapter validates its exact Case-session shape and the
separately versioned envelope. The adoption model's historically named
`projectRevision` is the application revision, not the persisted-content
`ProjectSession.revision`. Aggregate-changing adoption advances the latter once;
attachment-only adoption retains it while the application revision advances
once. There is no exact application-domain adoption no-op. These pure owners do
not install the successor themselves. The focused lifecycle command/store
bridge can install the complete authorized session in memory. Save/Open now
project and recover its explicit attachment/configuration state, and the
existing Case workflow presentation invokes those semantic owners. Jewel Case
Essentials revision 1 does not emit reserved-artwork viewport actions. The pure
compatible-owner adoption adapter can populate the ordinary owner field, and
Save/Open preserve it; ordinary revision-1 Apply/Reapply does not populate it.

The draft target
[`PROJECT_PACKAGE_FORMAT_CONTRACT.md`](PROJECT_PACKAGE_FORMAT_CONTRACT.md)
owns the package manifest, projection, bindings, hydration, and container
rules. Those are transport-only codec artifacts. Only a fully hydrated,
schema-accepted, normalized `SavedProject` is editor content and the lifecycle
project/baseline authority. Package v1 transports current schema `0.4.0` and
continues to decode registered `0.1.0`, `0.2.0`, and `0.3.0` payloads before
migration.
The package contract's target canonical data-URL spelling is a package-snapshot
normalization rule shared with canonical dirty comparison, not a new field or a
claim about current plain-JSON normalization. Implementing it must preserve
legacy reads and cannot mutate live editor content merely because Save ran.

Game search queries, result sets, candidates, request generations, busy state,
and immutable import plans are also session-only or ephemeral and are not added
to this schema by the draft target
[`GAME_SEARCH_IMPORT_AND_METADATA_WORKFLOW_CONTRACT.md`](GAME_SEARCH_IMPORT_AND_METADATA_WORKFLOW_CONTRACT.md).
Only accepted atomic Game workflow changes flow into the existing persisted
project fields owned by this specification; any future new persisted field still
requires an explicit schema and migration decision here.

Raw custom-dimension drafts, field diagnostics, immutable geometry plans,
last-valid session drafts, review state, recovery tokens, and transient
template-resolved preset geometry are likewise session-only or ephemeral under
the draft target
[`DISC_TEMPLATE_AND_PHYSICAL_GEOMETRY_WORKFLOW_CONTRACT.md`](DISC_TEMPLATE_AND_PHYSICAL_GEOMETRY_WORKFLOW_CONTRACT.md).
Only a successful atomic geometry apply changes the existing persisted selected
template/custom-dimension and feature-owner layout fields. Any future attempt to
persist draft or recovery state requires an explicit schema and migration
decision in this specification.

The draft target
[`DISC_LAYOUT_PRESET_WORKFLOW_CONTRACT.md`](DISC_LAYOUT_PRESET_WORKFLOW_CONTRACT.md)
defines which applied/customized/detached Disc preset configuration semantics
would affect later editing. This specification still owns any eventual JSON
shape, schema version, validation, normalization, and migration. No such
generic Disc preset configuration is present in schema `0.4.0`, and a migration must
never infer it from owner coordinates or Guided progress.

The Case-specific sibling,
[`CASE_INSERT_LAYOUT_PRESET_WORKFLOW_CONTRACT.md`](CASE_INSERT_LAYOUT_PRESET_WORKFLOW_CONTRACT.md),
defines exact preset references, explicit Front Cover/complete Tray/Back
Panel/left/right-spine assignments, accepted scopes, stable owner/object
bindings, and attached/customized/detached semantics. Schema `0.4.0` stores one
explicit `caseInsertLayoutPreset` envelope beside the authoritative Case
content. Save captures both from one validated lifecycle application snapshot;
Open validates and reconstructs both before installing one complete successor
session. New Case remains canonically unattached at application revision zero.
Loading never infers or reapplies a preset from coordinates, field equality,
configuration provenance, generated elements, visual similarity, mirror state,
navigation, or current catalog defaults.

## Current Format

Production Save and Save As now write ZIP-compatible package-v1 bytes only to
an exact user-selected filename ending in `.sbls` under ASCII
case-insensitive comparison. Plain `.json` and `.sbls.json` files remain
readable legacy imports; no production command creates a new JSON project.

The current source-of-truth type is `SavedProject` in `src/project/projectTypes.ts`.
It is a union of `SavedDiscProject` and `SavedCaseInsertProject`.

Schema/version constants and JSON parsing live in
`src/project/projectSchema.ts`. The older `src/project/normalizeProject.ts`
entry point remains as a compatibility adapter for callers that already import
`normalizeParsedProject`.

Disc snapshot creation lives in `src/project/createProjectSnapshot.ts`, and disc
restoration/normalization lives in `src/project/restoreProjectState.ts` plus
related project modules. Case insert saved-project adapters remain available
through `src/project/projectCaseInsert.ts`, while case-owned defaults,
normalization, state transitions, source helpers, and focused action modules
live under `src/caseInsert/`.

The bounded package-domain codec exists as a Rust workspace member. Production
Open first calls a focused native recognizer that returns only `legacy-json` or
`sbls-package-v1`. The package branch composes the dedicated bounded binary
project reader with that codec and returns only hydrated JSON bytes; its strict
TypeScript port performs fatal UTF-8 decoding and delegates to the same
mutation-free parse/migrate/normalize/route/restore staging owner as legacy
Open. Raw package bytes remain native-owned.

The Tauri application now also links the codec encoder to one production native
`encode_and_write_project_package_file` composition. Lifecycle-owned Save and
Save As capture one immutable normalized project plus a closed owner-aware
asset plan, send the bounded raw request once, encode complete package bytes in
native Rust, and atomically commit through the existing project writer. A
successful write adopts the `.sbls` path, `sbls-package-v1` identity, and exact
written baseline while preserving newer edits as dirty. Legacy Open establishes
`legacy-json`; Save from that session routes through package Save As and native
same-file checks protect the source.

Production Open now exposes `.sbls` and `.json` chooser affordances, recognizes
the selected file by bounded native content inspection rather than suffix, and
commits a truthful `legacy-json` or `sbls-package-v1` session only after shared
immutable staging and lifecycle compare-and-swap succeed. This source-connected
checkpoint is not native Tauri workflow acceptance. Exact behavior is defined by
[`PROJECT_PACKAGE_FORMAT_CONTRACT.md`](PROJECT_PACKAGE_FORMAT_CONTRACT.md); the
closed #56 rationale is preserved in
[`PROJECT_PACKAGE_FORMAT_DECISION.md`](PROJECT_PACKAGE_FORMAT_DECISION.md).

## Current Native Project Persistence Boundaries

The Tauri `write_project_file(path: String, contents: String)` command preserves
its existing frontend interface and treats `contents.as_bytes()` as opaque
UTF-8 bytes. It does not parse, normalize, migrate, or otherwise change Disc or
Case Insert JSON. Schema and load compatibility therefore remain owned by the
TypeScript project adapters described above.

Native text-project writes now route through `src-tauri/src/project_file.rs`.
The writer validates the destination filename, creates a uniquely named file in
the destination directory with exclusive create semantics and bounded collision
retries, then performs `write_all`, `flush`, and `sync_all`. It closes the
temporary handle before one namespace commit. Every handled creation, partial
write, flush, sync, close, or replacement failure leaves an existing destination
unchanged (or an absent destination absent) and attempts to remove only the
temporary file created by that operation. A cleanup failure is appended to the
primary phase error instead of replacing it. Colliding files are neither opened
for overwrite nor removed.

On Windows, the commit uses the documented Unicode
[`MoveFileExW`](https://learn.microsoft.com/en-us/windows/win32/api/winbase/nf-winbase-movefileexw)
primitive with `MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH`. The
temporary file is adjacent, so the move remains on the same volume, and
`MOVEFILE_COPY_ALLOWED` is deliberately not used. Windows tests exercise
existing and absent destinations, Unicode paths, and a real sharing-lock
replacement failure that preserves the previous bytes. Linux and macOS use
their same-filesystem rename primitive through `std::fs::rename`; unsupported
non-Windows/non-Unix targets fail explicitly rather than falling back to a
non-atomic copy or direct overwrite.

The durability boundary is intentionally narrow: all temporary-file content and
metadata supported by `File::sync_all` are synchronized before the namespace
commit, and Windows requests write-through for the move. The implementation does
not perform a fallible parent-directory synchronization after commit and does
not claim power-loss durability for the directory entry beyond the operating
system and filesystem guarantees. A successful replacement is the last fallible
operation. Handled failures clean their owned temporary file when the filesystem
allows it; process termination and a filesystem that rejects cleanup can still
leave an identifiable adjacent temporary artifact.

The dedicated `read_binary_project_file` and `write_binary_project_file`
commands form a separate dormant project-byte boundary. They carry one
canonical percent-encoded UTF-8 path in the bounded
`x-sbls-project-path-v1` request header. Read accepts only an empty raw request
body and returns Tauri's raw octet-stream response; write accepts only a raw
body and returns a small structured success object. Both native and frontend
adapters enforce the exact 268,435,456-byte raw-project cap. The reader uses
metadata only as an early rejection hint, reads through a fixed-size scratch
buffer with fallible checked `Vec` growth, and probes through cap + 1 so stale or
lying metadata cannot bypass the observed limit. The writer rejects over-limit
input before path processing or temporary-file creation and then delegates the
borrowed exact bytes to the same `project_file::write` primitive described
above.

Command failures are structured safe objects. They preserve
`project.file-too-large`, `project.read-failed`, `project.write-failed`, and
each exact `project.atomic-write.*` phase code without parsing display text.
Optional causes contain only stable categories, operations, numeric platform
codes, and safe secondary cleanup categories; paths, payloads, and raw OS error
strings are excluded.

The legacy UTF-8 JSON read command remains the production read owner only after
native recognition selects `legacy-json`. Its text write command remains
registered for compatibility, but production Save and Save As no longer call
it. The generic raw binary TypeScript ports remain dormant and have no
production application, lifecycle, dialog, menu, or export caller. Production
package Open calls the focused native decode adapter, which shares the bounded
Rust reader owner directly and returns hydrated JSON rather than package bytes.
The production native encode/write adapter accepts one
narrowly framed raw request containing capture metadata plus canonical project
JSON and passes its complete owned package buffer directly to the atomic
writer. The package codec does not consume TypeScript ports or filesystem paths.
The separate PNG export adapter uses `write_export_png` and the shared atomic
writer, without entering this project-format boundary. These infrastructure boundaries add no
schema fields. Lifecycle replacement, Resume, menu, shortcut, and history
behavior is owned by the lifecycle and menu contracts; this project-schema
checkpoint does not redefine it.

## Current Saved State

Current disc project files use schema version `0.4.0` and include:

- top-level title and saved timestamp
- selected Steam game data and manual title
- project-owned metadata
- background artwork enabled state, embedded image data, source/provenance, size, scale, and offset
- template type, selected built-in template, or custom disc dimensions
- Steam banner placement, colors, lockup image data/source/size, lockup layout, and optional text fallback
- export guide settings
- developer/publisher/additional logo assets
- title/logo artwork state
- disc-number artwork state
- additional artwork elements
- rating badge state
- media mark state, including the built-in light/dark theme where supported
- operating-system mark state, including platform-specific built-in styles where supported, and inference metadata
- technical mark state
- disc text enabled state, values, metadata/manual value sources, title override, layout, and styles
- optional Disc guided-layout identity/version plus independent canonical
  omitted and completed slot IDs

### Disc background coordinates

In schema `0.4.0`, `background.offset` holds local pixel `x` and `y` and may
carry `coordinateSize`, a positive safe integer recording the unzoomed Disc
width for those units. Non-centered placements made with Fit, drag or
transform controls retain that basis. Reset and centered placements need
only the coordinates. The scale and offsets retain their numeric precision.

Older offsets lack a recorded basis. Interpret them at the first measured
Disc width of that session, including after resizing. Opening, resizing,
zooming or saving alone does not rewrite the placement. The original author's
window size cannot be recovered from a legacy file. A later placement edit
can establish portable units. No viewport, monitor or session data is saved.

## Asset Embedding And Provenance

Current saved projects generally embed image data as data URLs for assets that need to reload without the original source file.

Where supported, image assets also store provenance/status metadata:

- source kind, such as built-in, placeholder/generic, Steam artwork, web artwork, logo candidate, local Steam screenshot, uploaded, custom, or embedded
- source ID where safe/useful
- sanitized source label
- source URL for remote candidates where safe/useful

Local path details should not be stored as the durable identity for uploaded/local Steam screenshot assets. The project should be reloadable from embedded data without requiring the original local path.

## Current Disc Schema Sketch

This sketch is intentionally descriptive. `src/project/projectTypes.ts` remains the exact source of truth.

```ts
type SavedDiscProject = {
  schemaVersion: '0.4.0'
  title: string
  savedAt: string
  game: {
    manualTitle: string
    selectedSteamGame: SteamImportedGame | null
  }
  metadata?: ProjectMetadata
  editor?: {
    guidedLayout?: {
      id: string
      version: number
      omittedSlotIds: string[]
      completedSlotIds: string[]
    }
  }
  logoAssets?: ProjectLogoAssetsInput
  titleArtwork?: Partial<ProjectTitleArtwork>
  discNumberArtwork?: Partial<ProjectDiscNumberArtwork>
  additionalArtwork?: ProjectAdditionalArtworkInput
  ratingBadge?: ProjectRatingBadge
  mediaMark?: ProjectMediaMark
  platformMarks?: ProjectPlatformMarks
  technicalMarks?: ProjectTechnicalMarksInput
  template: {
    type: 'disc'
    variant: SelectedDiscTemplateId
    customDimensions?: DiscTemplate | null
  }
  steamBackupLogo: {
    placement: SteamLogoPlacement
    bannerColors?: SteamBannerColors
    lockupImageDataUrl?: string | null
    lockupImageSource?: ProjectImageAssetProvenance | null
    lockupImageSize?: BackgroundImageSize | null
    lockupLayout?: SteamBannerLockupLayout
    useTextFallback?: boolean
    fallbackText?: string
  }
  export?: {
    guideMode?: ExportGuideMode
    guides?: ExportGuideSelection
  }
  background: {
    enabled?: boolean
    scale: number
    offset: BackgroundOffset
    imageDataUrl: string | null
    imageSource?: ProjectImageAssetProvenance | null
    imageSize?: BackgroundImageSize | null
    note: string
  }
  discText?: {
    settings?: Partial<DiscTextSettings>
    values?: Partial<DiscTextValues>
    valueSources?: Partial<DiscTextValueSources>
    titleValue?: string
    layout?: Partial<Record<DiscTextKey, Partial<DiscTextLayout>>>
    styles?: Partial<Record<DiscTextKey, Partial<DiscTextStyle>>>
  }
}
```

### Disc mark catalog (#125)

The existing `mediaMark.value` in schema `0.4.0` also accepts `compactDisc`,
`cdDa`, `cdText`, `cdG`, `cdMidi`, `cdExtra`, `dvdVideo`, `bdRom` and
`bluRayPlain`. Each uses the existing light/dark theme, defaulting to light
when absent. The original `bluRay` retains its single historical identity.
All earlier values remain valid. Case keeps its original format list.
Older readers may default or reject an unfamiliar value. Use a reader
with the expanded registry to reopen these files.

Historical [card suggestions](EDITOR_INSPECTOR_STRUCTURE.md#disc-mark-catalog-125)
only set the existing technical asset label. The category, additional
asset ID, source, image, enabled state and placement remain independent.
The generic artwork remains category-specific. A label never selects a
logo or infers platform support. No new technical fields or migration.
Named layouts match roles and order, carrying placement and the media
theme while keeping destination format, labels, identity and artwork.

### Disc technical mark visibility

The optional boolean `technicalMarks.groupEnabled` controls the entire Disc group. When true, the choices remain available even if `values` is empty. Showing an empty group neither selects a type nor supplies an asset. When false, render and preset capture exclude the group. Keep the selected types, assets, order, individual layout visibility and placements intact. Removing a type is a separate action.

Without this flag, derive visibility from the individual layouts. For old files with selected types and every item hidden, Show restores their primaries as before. An older file cannot tell which repeats were previously visible. Earlier readers that ignore the flag can display individually enabled marks from a hidden group.

## Current Case Insert State

Jewel case projects are active current JSON projects in the same `0.4.0`
project family. The case insert editor supports cover, tray, left spine, and
right spine state, preview, save/load, guide settings, and PNG export paths.
This does not mean jewel case alpha is complete; #126 and #149 still track the
broader finish-line and structured layout work.

Current case insert project files use `projectType: 'caseInsert'` and normalize
to `template.type: 'caseInsert'` plus `template.variant: 'jewelCase'`. Older
or sparse shells that used `template.type: 'jewelCase'` are routed and
normalized as jewel case projects.

The optional Case Archive Code (#177) belongs to
`caseInsert.templates.tray.archiveCode`. Older projects omit it and open Off.
The object stores `mode` (off, qr, scanner), the Scanner Code `source` (steam
or archive), the exact `archiveId` string and numeric `x` and `y` percentages
of travel inside the Back Panel safe area. Both axes range from 0 to 100.
Unchecking Show archive code sets mode to off and stores the last style
(qr or scanner) in the optional `hiddenStyle` field. Source, identifier
and position stay intact. Older off records without a remembered style
start with QR Code when first enabled. Enabled records use mode alone.
Reset archive code layout changes only the two percentages. The generated
pixels and store URL are derived.

The Steam source reads `metadata.steamAppId` as a positive decimal uint32
without leading zeroes. A missing key may inherit the imported game's ID
during legacy normalization. An explicit blank or malformed ID suppresses
Steam output. A different valid saved ID takes precedence. Archive IDs use
1 to 24 printable ASCII characters excluding spaces. Invalid input stays
editable and preflight explains why the symbol is absent.

Case template text blocks and lists accept optional `style.paragraphSpacingPt` (#178).
Supported positive values are 2, 4, 6, 8 and 12 points. Zero, missing and
unrecognized values normalize to no extra space and the field is omitted.
Paragraphs and list items keep their existing plain or sanitized rich source.
Soft wraps, including hanging list continuations, carry no extra characters.
The shared Disc and Case font catalog adds the keys `tahoma`, `cambria`,
`consolas`, `impact` and `palatino`. CSS and Canvas resolve the same local
fallback stacks. Files contain font identifiers only and glyph metrics may
differ with installed fonts.

The jewel case state stores:

- front surface background, title artwork, artwork slots, callout text, logo slots, mark slots, and text blocks
- back surface background, title artwork, additional artwork slots, description, feature bullets, minimum/recommended requirements, legal text, logo slots, mark slots, and text blocks
- left and right spine settings, including background, title text, logo slots, and mark slots
- case export settings, including selected surfaces and guide IDs
- editor-only state, including the active case insert pane, so reopening returns
  to Cover Sheet or Tray Card without changing saved design content
- image asset data, image size, fit/layout settings, and provenance where present
- a canonical reserved-artwork viewport on repeated Cover, Tray, left-spine,
  and right-spine artwork slots when that ordinary artwork owner has adopted
  preset viewport/fitting state
- update helpers that can disable optional visual/text elements without dropping their remembered values or uploaded assets
- focused cover/tray/spine action state covered by
  `src/project/projectCaseInsert*.test.ts`,
  `src/project/restoreProject*.test.ts`, and
  `src/diagnostics/projectParityHarness*.test.ts`

The current descriptive shape is:

```ts
type SavedCaseInsertProject = {
  schemaVersion: '0.4.0'
  projectType: 'caseInsert'
  title: string
  savedAt: string
  game: {
    manualTitle: string
    selectedSteamGame: SteamImportedGame | null
  }
  metadata?: ProjectMetadata
  template: {
    type: 'caseInsert'
    variant: 'jewelCase'
  }
  editor?: {
    activeCaseInsertTemplatePane?: 'cover' | 'tray'
  }
  caseInsert: {
    templateType: 'jewelCase'
    front: ProjectJewelCaseFrontState
    back: ProjectJewelCaseBackState
    spine: ProjectJewelCaseSpineState
    export: ProjectJewelCaseExportSettings
  }
  caseInsertLayoutPreset: {
    kind: 'sbls/case-insert-layout-preset-project-state'
    formatVersion: 1
    applicationRevision: number
    attachment:
      | { status: 'unattached' }
      | {
          status: 'attached'
          configuration: SavedCaseInsertAppliedPresetConfiguration
        }
  }
}
```

`SavedCaseInsertAppliedPresetConfiguration` is a closed projection of exact
domain configuration versions 1, 2, and 3. Versions 1 and 2 retain their
historical numeric-layout representation exactly. Version 3 adds only the typed
owned-value vocabulary required by viewport-aware preset application:

```ts
type SavedCaseInsertAppliedPresetOwnedValue =
  | { kind: 'object-presence'; value: 'present' }
  | { kind: 'layout-number'; value: number }
  | {
      kind: 'image-fit'
      value: 'cover' | 'contain' | 'scale' | 'crop'
    }
  | {
      kind: 'reserved-artwork-viewport'
      value: ProjectCaseInsertReservedArtworkViewport
    }

type SavedCaseInsertAppliedPresetOwnedFieldV3 = {
  address: {
    region: SavedCaseInsertPresetConcreteRegionId
    featureOwnerId: string
    bindingKind: 'fixed' | 'repeated'
    bindingId: string
    runtimeObjectId: string
    fieldId:
      | 'object-presence'
      | 'layout-x' | 'layout-y' | 'layout-scale' | 'layout-width'
      | 'image-fit'
      | 'reserved-artwork-viewport'
  }
  lastAppliedValue: SavedCaseInsertAppliedPresetOwnedValue
  sources: SavedCaseInsertPresetSourceAssignment[]
}
```

The complete configuration stores the exact stable preset ID/revision and
source, first-Apply facts, optional Reapply lineage, accepted scope and resolved
regions, template compatibility identity, reviewed-plan identity, the complete
exact-address owned-field footprint and coalesced assignment provenance,
reviewed warning IDs, and accepted material-consent IDs. Format-3 source
provenance distinguishes the closed policies
`normalized-content-region-direct-layout-v1`,
`create-empty-repeated-artwork-slot-v1`, and
`reserved-artwork-viewport-v1`.

For Jewel Case Essentials revision 2, object presence is persisted only for a
slot created by preset Apply. X, Y, outer-frame scale, image fit, and the exact
reserved viewport are persisted as owned values for each targeted screenshot
slot. Its unchanged non-screenshot direct-layout assignments are persisted as
tagged `layout-number` values. Rotation is not owned because revision 2 does not write it. Image bytes,
provenance, dimensions, source selection, label, enabled state,
`additionalArtworkEnabled`, frame/material state, user content, and array
position are not applied-configuration ownership. The configuration does not
store the canonical initial-slot object as transition evidence, derived visible
source rectangles, planner/renderer objects, derived configuration/attachment/
application identities, transient assignment snapshot, session ID, adoption
receipt, authorization/CAS data, busy ownership, store generation, or catalog
definition.

Save and Save As project this envelope from the same validated Case lifecycle
snapshot as the authoritative `caseInsert` aggregate. A mismatched aggregate
and application snapshot fails before package encoding. The clean baseline and
dirty comparison continue to use content only; attachment/application-revision
changes do not dirty a project.

Open first validates the schema envelope, then reconstructs and validates the
domain configuration against the staged normalized Case aggregate with a fresh
session-scoped assignment identity. It does not run Plan, Apply, Reapply,
Detach, adoption, UI commands, or catalog lookup to rediscover attachment.
Installation creates one coherent aggregate-plus-application session or changes
nothing. Explicit `unattached` remains unattached even when geometry, field
values, or generated elements match a known preset.

Catalog comparison is status-only. Exact saved identity and configuration are
retained. Exact compatible definitions produce `current`; a newer revision with
the exact saved revision still available produces `stale`; incompatible owner
bindings produce `incompatible`; and missing exact definitions or unavailable
catalog access produce `unavailable`. None substitutes a different definition,
reruns a transition, blocks faithful owner-value recovery merely because a
catalog entry is missing, or mutates the recovered configuration.

The production catalog retains Jewel Case Essentials exact revisions 1 and 2
under one canonical identity. A saved revision-1 attachment therefore restores
its exact historical numeric configuration, reports `stale` while revision 2
is latest, and Reapplies revision 1 without slot creation or viewport writes. A
saved revision-2 attachment restores format-3 object-presence/layout/fit/
viewport ownership and reports `current` when compatible. Open does not create
a missing owned slot, run a viewport plan, or upgrade revision 1. The only
supported path between revisions is Detach followed by explicit revision-2
selection, review, and Apply.

### Case Reserved-Artwork Viewport State

Schema `0.4.0` adds one optional `reservedArtworkViewport` field to the
ordinary Case image-slot shape. Only repeated `artworkSlots` on Cover, Tray,
left spine, and right spine may retain a present value. Background, title,
logo, and mark owners omit the field after normalization; the field does not
add a second visual owner or a preset-specific asset binding.

The exact present representation is:

```ts
type ProjectCaseInsertReservedArtworkViewport = {
  kind: 'sbls/case-insert-artwork-viewport'
  formatVersion: 1
  templateId: 'jewelCase'
  templateRevision: null
  coordinateBasis:
    | 'front'
    | 'frontSafe'
    | 'backPanel'
    | 'backPanelSafe'
    | 'leftSpine'
    | 'leftSpineSafe'
    | 'rightSpine'
    | 'rightSpineSafe'
  widthPercent: number
  heightPercent: number
  focalPosition: {
    xPercent: number
    yPercent: number
  }
  zoom: number
}
```

The value is a closed format-1 record. `templateId`/`templateRevision` bind it
to the current Jewel Case geometry contract; `coordinateBasis` must match the
owning repeated-artwork surface; width and height are finite percentages in
`[0.01, 100]`; focal coordinates are finite percentages in `[0, 100]`; and zoom
is finite in `[1, 1000]`. The slot's existing `fit` field remains the fitting
mode owner. Its existing `layout.x`/`layout.y` own the viewport center,
`layout.scale` owns the outer-frame scale, and `layout.rotation` owns rotation.
The new value owns only the reserved frame's basis, normalized size, focal
position, and zoom; it does not replace source bytes or content bounds.

An omitted property, explicit `null` input, malformed record, out-of-profile
width, height, or zoom, unsupported format/template identity, or
owner-incompatible coordinate basis normalizes deterministically to canonical
property omission. That tolerant omission rule applies only to this
repeated-artwork metadata:
normal project validation and normalization still govern every other image
slot field. Loading never infers a viewport from geometry, `fit`, source
aspect, visual similarity, preset attachment, or catalog data. Canonical
omission therefore preserves the exact legacy rendering path.

## Normalization Rules

Project loading now has a small schema validation and migration gate before
editor restoration. The parser checks that the file is valid JSON, that the root
is an object, that the schema version is either current or has a registered
migration path to the current version, and that the top-level saved project shape
has the required current sections for its editor type. It remains intentionally
shallow; feature-specific normalization still belongs to the existing
project/domain modules so sparse migrated data can be restored safely.

Loader normalization should:

- tolerate sparse legacy `0.1.0` project data
- apply safe defaults for missing current fields
- preserve user-provided assets and layout state where possible
- clamp visual element layouts to the selected template safe zone where required
- infer legacy embedded asset provenance safely
- avoid treating missing future fields as fatal
- route case insert projects away from the disc restore path
- normalize sparse jewel case data to safe front/back/spine defaults
- preserve case image asset provenance and embedded data where present
- preserve optional case image, text, artwork, logo, mark, and export state when controls are toggled off

### Guided Workflow Metadata

Disc projects may store `editor.guidedLayout`. The compact persisted contract is
the stable guided layout ID, its positive contract version, stable omitted slot
IDs, and stable completed slot IDs in canonical layout order. The two arrays are
independent and may contain the same semantic slot ID. An inactive workflow
omits `editor` rather than writing an empty no-op object. An active supported
layout remains active when both progress arrays are empty. A valid `0.2.0`,
`0.3.0`, or `0.4.0`
payload that predates completion and omits `completedSlotIds` normalizes it to
an empty array.

A named Disc layout with unfinished slots embeds its validated, content-free
`namedLayout` in the same guided envelope. Its ID identifies the named preset,
and its stable slot IDs include the role and captured ordinal. Completed and
omitted IDs determine which guides remain after Open, even on a device without
the named preset in its library. Background images, artwork bytes, metadata
and authored text remain with the destination document owners.

Loading translates persistence-boundary strings through the pure Disc guided
workflow normalizer. Unknown layout IDs, unsupported future versions, and
malformed guided metadata deactivate guidance without rejecting the project.
Unknown, duplicate, removed, cross-layout, and non-omittable slot IDs are
discarded from omission; surviving IDs are ordered by the supported layout
definition. Completion is normalized separately: non-array and non-string
values are ignored, duplicates and IDs outside the active catalog are removed,
and surviving IDs are canonically ordered without requiring `omittable`.
Runtime support status does not erase either stored flag.

Omission and completion suppress guidance only. Completion records that a user
handled a setup prompt; it is not inferred from owner coordinates or duplicated
owner content. Neither flag disables an owner, removes content, changes
geometry, or alters preview/render/export behavior. Real owner state continues
to save, restore, render, and export through its existing feature contract.
Canonical preset identity/revision, template-resolved definitions, setup menus,
selected/focused placeholders, role-focus requests, open panels, hover state,
labels, copied geometry, DOM IDs, and array indexes are never stored in
`editor.guidedLayout`.

After load, valid guided identity is mapped back to the canonical reusable
preset and resolved transiently for the restored Disc template and owner state.
That reconstruction restores guidance and targeted OS/Legal behavior without
reapplying placement to any restored owner. The resulting preset reference and
resolved geometry remain runtime-only.

### Schema 0.1.0 Through 0.4.0 Migration

`src/project/projectSchema.ts` registers pure one-step migrations `0.1.0 ->
0.2.0 -> 0.3.0 -> 0.4.0`. The first preserves all existing project fields and
changes only `schemaVersion`; it does not add `editor`, infer Classic Top Title
from current coordinates, create omissions or completions, enable owners, or
change rendering/export. The second advances every project to `0.3.0` and adds
only an explicit unattached revision-zero `caseInsertLayoutPreset` envelope to
Case projects. The third is likewise pure and changes only `schemaVersion`;
current Case normalization then preserves canonical omission of
`reservedArtworkViewport` for repeated artwork that predates the field.
Disc projects receive no new content field. No step mutates the decoded input
or infers Case preset attachment or viewport state from legacy content,
geometry, field values, or visual similarity.

Legacy `0.1.0`, `0.2.0`, and `0.3.0` JSON remain accepted through this chain;
new snapshots use `0.4.0`.

## Package Container Boundary

Production Open and Save use the ZIP-compatible single-file package specified by
[`PROJECT_PACKAGE_FORMAT_CONTRACT.md`](PROJECT_PACKAGE_FORMAT_CONTRACT.md).
That contract owns the exact layout, content-addressed asset paths, mandatory
digests, manifest bindings, hydration, security limits, legacy conversion, and
binary persistence boundary. The decision rationale remains in
[`PROJECT_PACKAGE_FORMAT_DECISION.md`](PROJECT_PACKAGE_FORMAT_DECISION.md).

Existing `.json` and `.sbls.json` data-URL projects remain readable legacy
imports. A package projection with null asset leaves is not a new saved-project
schema: package loading must hydrate those leaves before this specification's
parser and migrations run. Any future typed package reference that reaches a
hydrated `SavedProject` would require a new schema version and migration here;
package v1 authorizes no such union.

## Future Schema Work

- The semantic packaging role taxonomy is documented in [`PACKAGING_ROLE_MODEL.md`](PACKAGING_ROLE_MODEL.md), the role-based preset definition/model vocabulary is documented in [`ROLE_BASED_PRESET_MODEL.md`](ROLE_BASED_PRESET_MODEL.md), and application-level configuration semantics are documented in the editor-specific [`DISC_LAYOUT_PRESET_WORKFLOW_CONTRACT.md`](DISC_LAYOUT_PRESET_WORKFLOW_CONTRACT.md) and [`CASE_INSERT_LAYOUT_PRESET_WORKFLOW_CONTRACT.md`](CASE_INSERT_LAYOUT_PRESET_WORKFLOW_CONTRACT.md). Schema `0.4.0` retains the focused Case preset persistence envelope and adds only the ordinary repeated-artwork viewport metadata described above; it does not add generic Disc preset configuration, copy a catalog definition, or change package format 1.
- Register focused project schema migrations in `src/project/projectSchema.ts`
  before changing saved-project semantics.
- Keep migrations one version step at a time and make each migration produce the
  declared target `schemaVersion`; the loader rejects missing, looping, or
  mismatched migration chains before editor restoration.
- Keep explicit schema validation limited to raw JSON safety and current
  top-level saved-project contracts. Feature-specific defaults, sparse restore
  behavior, and layout clamping should remain in the existing project/domain
  normalizers.
- Keep backward compatibility for current fixed systems during any future flexible visual-element migration.
- Keep user-facing documentation clear that the active jewel case project path
  exists, while jewel case alpha remains incomplete until #126/#149 finish-line
  work is explicitly completed.

Case Tray description and feature text can use the source `steam-selected` for copy explicitly accepted in Back. The existing value/items fields store the exact accepted wording. The original Steam aggregate remains in `game.selectedSteamGame`. Ordinary imports keep `steam` and authored overrides use `manual`. Review choices and fit estimates are transient.

### Disc named guide measurements

A named Disc layout can carry an optional `guideBounds` list in its v1 layout,
including in an unfinished project's `editor.guidedLayout.namedLayout`. Each
entry contains only a known unique slot ID and numeric center x, center y,
width and height in percent of the Disc preview. The preview measures the
selection bounds when saving the preset. These measurements never drive
placement, content, export or selection. Layouts without measurements use
the available render bounds as estimates. Save a new preset from the original
populated project to capture exact dimensions for an older layout.
