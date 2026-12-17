# `.sbls` Project Package Format Contract

> Status: Draft target-state normative contract.
> Purpose: Define the implementation-ready version 1 `.sbls` package, its portability and security invariants, and its integration with the existing project schema and application lifecycle.
> Read when: Implementing or reviewing project package encoding, decoding, asset collection, binary persistence, legacy conversion, Open, Save, or Save As.
> Authoritative source: This contract for target package/container behavior; [`PROJECT_FILE_SPEC.md`](PROJECT_FILE_SPEC.md) for hydrated saved-project fields and migrations; [`APPLICATION_COMMAND_AND_PROJECT_LIFECYCLE_CONTRACT.md`](APPLICATION_COMMAND_AND_PROJECT_LIFECYCLE_CONTRACT.md) for session, command, path, baseline, revision, dirty, and commit semantics.
> Current implementation: The Rust-owned `sbls-package-codec` implements the protocol-bounded in-memory v1 encoder/decoder, including crate-private vendored native JPEG/WebP validation shims. Lifecycle-owned production Save and Save As capture one closed asset plan from authoritative current snapshot `R`, call a native borrowed-input encoder, atomically write only `.sbls` package-v1 bytes, protect an active legacy source by native file identity, and adopt truthful package format/path/baseline `R` only after commit without post-write editor recapture. Production Open exposes `.sbls` and `.json`, recognizes content through a bounded native adapter, keeps raw package bytes native-owned, reuses the immutable Disc/Case staging and lifecycle compare-and-swap owners, and shares the dirty-aware New/Open replacement guard. Package version 1 now reads registered project schemas `0.1.0` through `0.4.0` and writes only current schema `0.4.0`; the Case reserved-artwork viewport is ordinary project JSON and adds no package binding.
> Evidence baseline: PR #326 merged to `main` at `4db227266695ee0b35d33e1f88e82cd88ad85034`, later merged architecture through PR #353 at `dde67fac36de8f473c4ca7082e123ef801810a95`, and the focused Case reserved-artwork viewport runtime checkpoint reviewed on 2026-08-21.

## 1. Status, purpose, authority, and document relationships

**TARGET REQUIREMENT.** This document is the normative contract for the version
1 `.sbls` container. It specifies the package identity, archive layout,
manifest, asset projection and hydration, resource budgets, compatibility,
failure taxonomy, and package-specific persistence boundary. Current-fact
annotations identify the implemented codec and source-connected production
Open/Save/Save As checkpoints without claiming native Tauri workflow
acceptance.

| Claim | Authority | Boundary |
| --- | --- | --- |
| TARGET REQUIREMENT | This contract | Package bytes, ZIP profile, manifest, bindings, asset inclusion, package recognition, package validation, and package failure codes. |
| CURRENT FACT | [`PROJECT_FILE_SPEC.md`](PROJECT_FILE_SPEC.md), the SDD, and current source | Hydrated project representation, legacy JSON imports, production package Save/Save As, and fields accepted by the current application. |
| TARGET REQUIREMENT | [`PROJECT_FILE_SPEC.md`](PROJECT_FILE_SPEC.md) | Hydrated `SavedProject` schema, schema versions, normalization, and migrations. This package contract must not become a second editor schema. |
| TARGET REQUIREMENT | [`APPLICATION_COMMAND_AND_PROJECT_LIFECYCLE_CONTRACT.md`](APPLICATION_COMMAND_AND_PROJECT_LIFECYCLE_CONTRACT.md) | Session identity, current path, persistence-format identity, canonical baseline, revision, derived dirty state, busy scopes, replacement authorization, and atomic application commit. |
| CURRENT FACT / TARGET REQUIREMENT | Native persistence owner, [issue #312](https://github.com/thelordofdino4/steam-backup-label-studio/issues/312), and [`project_file.rs`](../src-tauri/src/project_file.rs) | Atomic filesystem commit mechanics and platform guarantees; the package contract constrains the required binary project boundary but does not move package semantics into filesystem code. |
| TARGET REQUIREMENT | [`APPLICATION_MENU_BAR_CONTRACT.md`](APPLICATION_MENU_BAR_CONTRACT.md) | Native File-menu presentation and invocation adapters; menu items consume lifecycle commands and never own package decisions. |
| CURRENT FACT / TARGET REQUIREMENT | [`SOFTWARE_DESIGN_DOCUMENT.md`](SOFTWARE_DESIGN_DOCUMENT.md) | As-built architecture and continuing preview/edit/export/save/load parity boundaries. |
| CURRENT FACT | [`PROJECT_PACKAGE_FORMAT_DECISION.md`](PROJECT_PACKAGE_FORMAT_DECISION.md) | Historical rationale that selected a ZIP-compatible single-file package. This contract supersedes its conceptual paths, optional integrity metadata, and unresolved target details. |
| TARGET REQUIREMENT | [`AGENTS.md`](../AGENTS.md) | Agent safety, preservation, and validation rules remain controlling. |

**TARGET REQUIREMENT.** If these documents appear to conflict, package transport
defers to this contract, hydrated persisted content defers to the project-file
specification, lifecycle effects defer to the lifecycle contract, atomic
filesystem mechanics defer to the native persistence owner under both
contracts, menu presentation defers to the menu contract, current behavior
defers to source, and agent behavior defers to `AGENTS.md`.

**TARGET REQUIREMENT.** Scope includes Disc and Case projects, enabled content,
disabled remembered content, legacy JSON import, package Save/Save As, and the
native binary persistence boundary. It excludes editor feature redesign,
project-schema changes, production runtime integration in the package-domain codec slice,
and removal of legacy reads.

## 2. Terminology and claim classifications

| Claim | Meaning in this contract |
| --- | --- |
| CURRENT FACT | Verified behavior or repository state at the evidence baseline. |
| TARGET REQUIREMENT | Mandatory behavior for a conforming implementation. |
| FUTURE EXTENSION | Deliberately excluded from version 1 and unimplemented. |
| OPEN QUESTION | A narrow implementation choice that may vary without changing product semantics or safety invariants. |

| Term | Claim | Exact meaning |
| --- | --- | --- |
| package | TARGET REQUIREMENT | One ZIP-compatible file whose filename normally ends in `.sbls` and whose contents conform to this contract. |
| package version | TARGET REQUIREMENT | The integer version of this container protocol. It is independent of project schema and application version. |
| projection | TARGET REQUIREMENT | A copy of one canonical `SavedProject` snapshot in which every externalized asset-bearing leaf is exactly `null`. It is stored as `project.json` and is not editor state. |
| binding | TARGET REQUIREMENT | A manifest record that maps one approved RFC 6901 JSON Pointer in the projection to one content-addressed package asset. |
| hydration | TARGET REQUIREMENT | Validated reconstruction of canonical data URLs into a projection before the existing schema parser, migrator, normalizer, router, or editor restore path runs. |
| package asset | TARGET REQUIREMENT | Validated raster bytes stored once under `assets/sha256/` and referenced by one or more bindings. |
| project-owned asset | TARGET REQUIREMENT | Accepted, persistent image bytes required to reproduce persisted enabled or remembered owner state without the original file, cache, URL, account, or network. |
| built-in asset | TARGET REQUIREMENT | Application-supplied bytes that may be omitted only through a stable, versioned compatibility identity guaranteed for the supported schema. |
| legacy JSON | CURRENT FACT | A UTF-8 plain-JSON project, normally named `.json` or `.sbls.json`, parsed through the current schema and migration path. |
| canonical baseline | TARGET REQUIREMENT | The normalized hydrated `SavedProject` used by the lifecycle owner for dirty comparison; never the ZIP bytes, manifest, projection, compression, or package buffers. |

**TARGET REQUIREMENT.** “Open,” “Save,” “package,” and “asset” below use these
definitions. File extension, provenance ID, source URL, record ID, Steam artwork
ID, and package asset ID are distinct concepts.

## 3. Evidence-backed current-state baseline

| Claim | Current behavior at the evidence baseline | Evidence |
| --- | --- | --- |
| CURRENT FACT | Frontend package metadata, Tauri configuration, and Rust crate metadata report application version `0.1.0`; this value is diagnostic and independent of package/project schema versions. | [`package.json`](../package.json), [`tauri.conf.json`](../src-tauri/tauri.conf.json), [`Cargo.toml`](../src-tauri/Cargo.toml) |
| CURRENT FACT | Projects use schema `0.4.0`; package v1 recognizes project schemas `0.1.0`, `0.2.0`, `0.3.0`, and `0.4.0`, while the encoder accepts only current `0.4.0`. The pure TypeScript migration chain advances older hydrated projects to `0.4.0`. | [`projectSchema.ts`](../src/project/projectSchema.ts), [`registry.rs`](../src-tauri/crates/sbls-package-codec/src/registry.rs), [`encode.rs`](../src-tauri/crates/sbls-package-codec/src/encode.rs) |
| CURRENT FACT | Production Open exposes `.sbls` and `.json`, recognizes content natively, then dispatches to legacy text staging or native package decode/hydration. Production Save/Save As exposes only `.sbls`, validates the exact suffix, and never creates new JSON projects. | [`project_format_recognition.rs`](../src-tauri/src/project_format_recognition.rs), [`projectFileFormat.ts`](../src/tauri/projectFileFormat.ts), [`appProjectSaveCommand.ts`](../src/app/appProjectSaveCommand.ts), [`appProjectLoad.ts`](../src/app/appProjectLoad.ts), [`fileSystem.ts`](../src/tauri/fileSystem.ts) |
| CURRENT FACT | Two-phase Open stages file selection, read, parse, migrate, normalize, route, and restore before the lifecycle compare-and-swap/apply step. | [`appProjectLoad.ts`](../src/app/appProjectLoad.ts), [`applicationLifecycleStateStore.ts`](../src/lifecycle/applicationLifecycleStateStore.ts) |
| CURRENT FACT | The legacy `write_project_file` command accepts a UTF-8 `String` and `read_project_file` uses text decoding. Separate dormant generic `read_binary_project_file` and `write_binary_project_file` commands carry arbitrary bounded bytes. `recognize_project_file_format` returns only a strict two-value format DTO; `decode_project_package_file` reuses the bounded read/path/body owner, borrows its owned package buffer into the codec, and returns only moved hydrated JSON bytes as a raw response. None changes either legacy command. | [`files.rs`](../src-tauri/src/commands/files.rs), [`project_files.rs`](../src-tauri/src/commands/project_files.rs), [`project_format_recognition.rs`](../src-tauri/src/project_format_recognition.rs), [`project_packages.rs`](../src-tauri/src/commands/project_packages.rs), [`project_binary_io.rs`](../src-tauri/src/project_binary_io.rs) |
| CURRENT FACT | The internal Rust `project_file::write` accepts arbitrary byte slices and atomically commits through an adjacent exclusive temporary file. Production package Save/Save As fully encodes first and delegates its owned package buffer directly to this writer; the registered legacy text command remains separate. | [`project_file.rs`](../src-tauri/src/project_file.rs), [`project_packages.rs`](../src-tauri/src/commands/project_packages.rs), [`appProjectSaveCommand.ts`](../src/app/appProjectSaveCommand.ts) |
| CURRENT FACT | `write_export_png` is a separate raw PNG adapter that shares the atomic writer without adopting project-format semantics. The dedicated project-byte commands retain their own bounded reader and IPC contracts. | [`files.rs`](../src-tauri/src/commands/files.rs), [`project_files.rs`](../src-tauri/src/commands/project_files.rs), [`appPngExport.ts`](../src/app/appPngExport.ts) |
| CURRENT FACT | Saved visual payload fields are nullable strings, normally data URLs; no current field carries a package asset ID, package path, byte length, digest, or independently validated MIME. | [`projectTypes.ts`](../src/project/projectTypes.ts), [`savedProjectNormalization.ts`](../src/project/savedProjectNormalization.ts) |
| CURRENT FACT | Ordinary local, Steam and web image adoption validates JPEG, PNG, WebP, GIF and BMP through the shared package codec before browser decoding. Unsupported formats/profiles fail with replacement guidance; legacy Open remains compatible with an explicit unsupported-image conversion notice. See [image acceptance policy](IMAGE_ASSET_ACCEPTANCE_POLICY.md). | [`local_images.rs`](../src-tauri/src/commands/local_images.rs), [`importedImageAsset.ts`](../src/utils/importedImageAsset.ts), [`steam.rs`](../src-tauri/src/commands/steam.rs) |
| CURRENT FACT | The Rust workspace member `sbls-package-codec` owns strict ZIP32 Store writing and Store/Deflate reading, SHA-256 identity, RFC 8785 canonical JSON, duplicate-key-rejecting bounded JSON, typed registry/projection/hydration, raster validation, and package budgets. The Tauri application crate calls it through production decode and encode/write adapters; the codec itself still has no Tauri, path, filesystem, dialog, or lifecycle dependency. | [`Cargo.toml`](../src-tauri/crates/sbls-package-codec/Cargo.toml), [`lib.rs`](../src-tauri/crates/sbls-package-codec/src/lib.rs), [`src-tauri/Cargo.toml`](../src-tauri/Cargo.toml), [`project_packages.rs`](../src-tauri/src/commands/project_packages.rs) |
| CURRENT FACT | Package-grade JPEG and WebP decoding is contained behind a narrow Rust-consumed native boundary built from pinned source archives. Operation-scoped allocation accounting, one-active-validator leasing, checked allocation arithmetic, deterministic cleanup, and contained JPEG fatal-error jumps prevent native decoder failures from crossing the Rust boundary. | [`sbls_codec_shim.h`](../src-tauri/crates/sbls-package-codec/native/include/sbls_codec_shim.h), [`PROVENANCE.md`](../src-tauri/crates/sbls-package-codec/vendor/PROVENANCE.md), [`PATCHES.md`](../src-tauri/crates/sbls-package-codec/vendor/patches/PATCHES.md) |
| CURRENT FACT | Application sessions own a non-serialized `legacy-json`/`sbls-package-v1`/null discriminator plus the continuously synchronized normalized current project and exact editor route. Content-recognized Open, package Save/Save As, New Disc/New Case, Return Home, and Resume are dispatcher-owned; New/Open and native Close Window/Quit use the shared dirty-aware guard. Native termination acceptance remains tracked by #360. | [`projectSession.ts`](../src/lifecycle/projectSession.ts), [`appProjectLoad.ts`](../src/app/appProjectLoad.ts), [`appProjectNewCommand.ts`](../src/app/appProjectNewCommand.ts), [`appProjectOpenCommand.ts`](../src/app/appProjectOpenCommand.ts), [`appProjectReplacementGuard.ts`](../src/app/appProjectReplacementGuard.ts), [`appProjectSaveCommand.ts`](../src/app/appProjectSaveCommand.ts), [`appWorkspaceNavigationCommand.ts`](../src/app/appWorkspaceNavigationCommand.ts) |

### Current-versus-target behavior matrix

| Concern | Claim | Current | Target |
| --- | --- | --- | --- |
| container | CURRENT FACT / TARGET REQUIREMENT | New Save/Save As writes strict ZIP-compatible `.sbls` v1; legacy JSON remains import-only | Keep `.sbls` v1 as the only new project output |
| package-domain codec | CURRENT FACT | Implemented as a protocol-bounded in-memory Rust API with borrowed encode/decode input and owned output; native adapters call it for production encode/write and read/decode | Remains the package-domain owner; native and TypeScript layers remain transport/staging adapters |
| production package connection | CURRENT FACT / TARGET REQUIREMENT | Lifecycle-owned content-recognized Open and Save/Save As are connected. Native package bytes never enter TypeScript; immutable staging precedes path/format/route/baseline adoption; encode/write remains atomic with built-in qualification and legacy-source protection. | Preserve the implemented New/Open replacement guard and Home Return/Resume while completing Close/Quit guarding and native workflow acceptance |
| asset storage | CURRENT FACT / TARGET REQUIREMENT | Data URLs in JSON; selected built-ins app-routed | Content-addressed package bytes plus reversible bindings; qualified built-ins remain app-routed |
| recognition | CURRENT FACT / TARGET REQUIREMENT | `.sbls`/`.json` chooser plus bounded native exact-signature/BOM-whitespace recognition; suffix does not select the decoder | Preserve content recognition and strict no-fallback package dispatch |
| native read | CURRENT FACT | Legacy UTF-8 string command after legacy recognition, a dormant generic 256 MiB-capped raw reader, and production native-owned bounded package read/decode that returns hydrated JSON bytes only | Keep native read/decode composition as the package staging port without changing legacy JSON compatibility |
| native write | CURRENT FACT | `encode_and_write_project_package_file` validates one bounded raw request, fully encodes a package, and passes its owned bytes directly to the atomic writer. The legacy string and generic raw commands remain registered but are not production Save owners. | Preserve the focused composition and atomic-writer delegation |
| lifecycle format | CURRENT FACT / TARGET REQUIREMENT | Session-only `legacy-json`, `sbls-package-v1`, or null identity is implemented and excluded from `SavedProject` | Preserve recognized identity independently from extension eligibility |
| new saves | CURRENT FACT / TARGET REQUIREMENT | `.sbls` only | Preserve `.sbls` only |
| compatibility | CURRENT FACT / TARGET REQUIREMENT | JSON/package project schemas `0.1.0` through `0.4.0` read; package writes require current schema `0.4.0` | Preserve older reads; hydrate supported packages before schema migration; write only the current hydrated schema |

**CURRENT FACT.** Static audit also found two pre-existing fidelity risks that a
container cannot silently repair: deselected primary Platform/Technical custom
assets may be dropped by current restore normalization, and some Case mark
visibility consults shared state not fully represented by the saved Case
aggregate. A package implementation must resolve or explicitly gate those
owner-level parity cases before claiming full hidden-state round-trip coverage;
this contract does not add fields or change their owners.

## 4. Product decision and v1 invariants

**TARGET REQUIREMENT.** Version 1 is a portable single-file package. A conforming
package contains every non-reconstructible project-owned byte and opens without
the original upload, Steam cache, screenshot path, remote URL, user account, or
network.

**TARGET REQUIREMENT.** All of the following invariants are mandatory:

1. New Save and Save As operations write package bytes under an eligible `.sbls` path; they never write new transitional JSON.
2. Existing safety-eligible `.json` and `.sbls.json` projects remain readable alpha imports subject to section 10's bounded legacy gate; unsafe or over-budget inputs are rejected without mutation.
3. The package is not renamed JSON, a loose folder, an opaque custom binary, a file with sibling assets, or a ZIP that redundantly retains authoritative data URLs.
4. `SavedProject` remains the only persisted editor model. The manifest and projection are transport forms, not competing schema or domain owners.
5. One immutable normalized snapshot supplies the projection, bindings, package assets, write bytes, and post-commit baseline.
6. SHA-256 is computed over exact uncompressed asset bytes. Identical bytes have one ID and one archive path, even across different owners.
7. Enabled, disabled, hidden, fallback, and remembered accepted assets are collected from saved owner state rather than current rendering visibility.
8. A package never needs a source filename, absolute path, URL, credential, cache, or network fetch to restore accepted visual state.
9. Package parsing, hashing, image validation, hydration, schema migration, and candidate construction finish before lifecycle mutation begins.
10. Successful encoding is not successful Save. Save succeeds only after the native atomic commit, and only then may lifecycle path, format, and baseline change.
11. Package presentation state, buffers, bindings, archive order, current path, session ID, clean baseline, revision, dirty state, busy state, feedback, focus, dialog state, and menu state are never project content.
12. Unsupported or unsafe content is rejected with a stable typed result; required content is never silently dropped, flattened, fetched, or substituted.

**TARGET REQUIREMENT.** Version 1 guarantees structural self-consistency,
accidental-corruption detection, offline portability of accepted project-owned
bytes, supported-schema readability or migration, and the same preview/export
inputs as the accepted hydrated project. CRC-32 and in-package SHA-256 values do
not provide authenticity, trust, signatures, or tamper resistance because a
writer can recompute them. V1 also does not promise universal pixel identity
across application, browser, font, graphics, or operating-system versions.

## 5. Package identity and exact archive layout

**TARGET REQUIREMENT.** The exact manifest identity is
`sbls/project-package`, and the exact container version is integer `1`.

```text
<user-selected-name>.sbls
├── manifest.json
├── project.json
└── assets/
    └── sha256/
        └── <64-lowercase-hex-digest><canonical-extension>
```

**TARGET REQUIREMENT.** Directory nodes in the diagram are conceptual. Writers
emit no explicit directory entries. A zero-asset package contains exactly
`manifest.json` and `project.json`.

| Rule | Claim | Exact v1 behavior |
| --- | --- | --- |
| required roots | TARGET REQUIREMENT | Exactly one `manifest.json` and exactly one `project.json`, with this ASCII casing. |
| asset entries | TARGET REQUIREMENT | Zero or more regular files whose paths exactly match `assets/sha256/<digest><canonical-extension>`, where the canonical extension includes its leading dot, and whose manifest records match. |
| extra entries | TARGET REQUIREMENT | Rejected. Every archive entry is one of the two roots or one referenced asset; every asset entry is referenced by at least one binding. |
| path syntax | TARGET REQUIREMENT | ASCII, forward slashes, no leading slash, no trailing slash, and no empty, `.`, or `..` segment. Backslashes, drive prefixes, UNC-like names, NUL, and controls are rejected. |
| entry types | TARGET REQUIREMENT | Regular files only. Directory, symlink, hardlink, device, FIFO, socket, or other special entries are rejected. |
| archive profile | TARGET REQUIREMENT | Single-disk ZIP only; no encryption, comments, prepended bytes, data descriptors, or self-extracting prefix. No record or data may occur between the declared central directory and the sole EOCD, and no byte may follow that EOCD. |
| compression | TARGET REQUIREMENT | Writer uses Store method 0 for every entry. Reader accepts only Store 0 or Deflate 8 for permitted entries; all Deflate inputs remain subject to expansion budgets. |
| ZIP64 | TARGET REQUIREMENT | Prohibited. V1 byte/count budgets fit classic ZIP; ZIP64 markers or fields are rejected. |
| flags and versions | TARGET REQUIREMENT | Writer general-purpose flags are `0` and central-directory version-made-by is exactly `0x0014` (MS-DOS/FAT host `0`, ZIP 2.0). Reader permits only flags `0` or UTF-8-name bit `0x0800`, requires version-made-by `0x0014`, and requires local and central flags and version-needed fields to agree. Store requires version-needed `10` (1.0), Deflate requires `20` (2.0), and no record may advertise ZIP64. |
| extra fields | TARGET REQUIREMENT | Writer emits none and reader rejects archive/entry extra fields, including host-time and ZIP64 extensions. |
| metadata | TARGET REQUIREMENT | Writer and reader require empty archive/file comments, no source filenames, internal attributes `0`, external attributes `0`, disk-start `0`, DOS time `0x0000`, and DOS date `0x0021` (`1980-01-01 00:00:00`) for every entry. These exact values, together with the fixed MS-DOS/FAT host, classify entries as ordinary files without preserving host permissions or timestamps. |
| record agreement | TARGET REQUIREMENT | For every entry, local and central name, flags, version-needed, method, DOS time/date, CRC-32, compressed size, and uncompressed size agree. Checked spans do not overlap and have no unexplained gap. |
| end records | TARGET REQUIREMENT | Exactly one EOCD ends at EOF; its disk fields are zero. Central-directory archive-extra records, digital signatures, and any record outside the declared v1 sequence are rejected. |
| ordering | TARGET REQUIREMENT | Local records and central-directory records are ordered `manifest.json`, `project.json`, then asset paths in ascending Unicode code-point order. |
| duplicate policy | TARGET REQUIREMENT | Duplicate raw names, duplicate normalized names, duplicate required roots, duplicate asset paths, and case-only collisions are rejected. |
| JSON emission | TARGET REQUIREMENT | UTF-8 without BOM, compact RFC 8785 JSON Canonicalization Scheme form, and no trailing newline. |
| JSON reading | TARGET REQUIREMENT | Strict UTF-8 without BOM, no duplicate object keys, and bounded JSON. Insignificant whitespace is accepted; canonical input formatting is not required. |
| CRC and digest | TARGET REQUIREMENT | ZIP CRC-32 must validate. Manifest SHA-256 and byte lengths remain mandatory independent self-consistency and accidental-corruption checks over exact uncompressed bytes; they are not authenticity controls. |
| reproducibility | TARGET REQUIREMENT | Paths, JSON bytes, digests, ordering, and metadata are deterministic. Byte-identical ZIP output is not a cross-library or cross-application-version compatibility promise. |

**TARGET REQUIREMENT.** A `.sbls` extension is presentation metadata, not proof
of this identity. An arbitrary ZIP, even one containing similarly named files,
is not a project package unless every v1 rule validates.

## 6. Exact manifest v1 schema with complete JSON example

**TARGET REQUIREMENT.** `manifest.json` is one JSON object with exactly the seven
top-level fields shown below. Unknown fields are rejected at every object level.
All JSON integers are non-negative base-10 values represented as JSON numbers,
without fractions or exponent notation.

```json
{
  "assets": [
    {
      "byteLength": 245760,
      "height": 1200,
      "id": "sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      "mimeType": "image/png",
      "path": "assets/sha256/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.png",
      "sha256": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      "width": 1200
    }
  ],
  "bindings": [
    {
      "assetId": "sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      "pointer": "/background/imageDataUrl"
    }
  ],
  "createdBy": {
    "application": "steam-backup-label-studio",
    "version": "0.1.0"
  },
  "format": "sbls/project-package",
  "packageVersion": 1,
  "project": {
    "byteLength": 982,
    "path": "project.json",
    "sha256": "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"
  },
  "projectSchemaVersion": "0.4.0"
}
```

**TARGET REQUIREMENT.** The example is a complete logical manifest with one
asset; its illustrative lengths and digests do not describe a repository
fixture. The emitted representation uses the compact canonical policy in
section 5.

**TARGET REQUIREMENT.** After bounded ZIP structural checks have located exactly
one safe `manifest.json` entry, manifest decision precedence is fixed: perform
only its bounded duplicate-key-rejecting JSON parse; a parsed object whose
`format` is not exactly `sbls/project-package` is
`project.format.unsupported`; a recognized identity whose `packageVersion` is
not integer `1` is `project.package.version-unsupported`; only then apply the
complete closed v1 field schema. A ZIP candidate with no exact
`manifest.json` is `project.format.unsupported` at the safe entry-inventory
stage. Duplicate manifests and other structural violations remain archive/path
failures. This prevents a future-version field from being misreported as a v1
unknown-field failure.

### Manifest field registry

| Field | Required | Type and bound | Exact validation / authority |
| --- | --- | --- | --- |
| `/format` | yes | string | Must equal `sbls/project-package`. |
| `/packageVersion` | yes | integer | Must equal `1`. |
| `/projectSchemaVersion` | yes | string matching `[0-9A-Za-z][0-9A-Za-z._+-]{0,31}` | Must equal projection-level `/schemaVersion` before hydration and the hydrated top-level version afterward. Support is checked separately before binding/hydration; an unsupported value is `project.schema.unsupported`, not `project.package.manifest-invalid`. |
| `/createdBy` | yes | object | Exactly `application` and `version`; diagnostic only. |
| `/createdBy/application` | yes | string | Must equal `steam-backup-label-studio` for packages written by this application; readers accept 1-64 printable ASCII characters from other writers. |
| `/createdBy/version` | yes | string | 1-128 printable ASCII characters; never used to choose schema or package compatibility. |
| `/project` | yes | object | Exactly `path`, `byteLength`, and `sha256`. |
| `/project/path` | yes | string | Must equal `project.json`. |
| `/project/byteLength` | yes | integer, 2 to 16,777,216 | Exact uncompressed byte length. |
| `/project/sha256` | yes | string | Exactly 64 lowercase hexadecimal characters over exact `project.json` bytes. |
| `/assets` | yes | array, 0-512 records | Sorted by `path`; record IDs and paths are unique. |
| `/bindings` | yes | array, 0-4,096 records | Sorted first by `pointer`, then `assetId`; pointers are unique. |

### Asset-record registry

| Field | Required | Type and bound | Exact validation / authority |
| --- | --- | --- | --- |
| `id` | yes | string | Exactly `sha256:<digest>`, where `<digest>` is the record's lowercase `sha256`. |
| `path` | yes | string | Exactly `assets/sha256/<sha256><canonical-extension>`, where the section 9 extension includes its leading dot. |
| `mimeType` | yes | string enum | One of the five canonical MIME values in section 9. |
| `byteLength` | yes | integer, 1 to 67,108,864 | Exact uncompressed asset byte length. Empty image assets are invalid. |
| `sha256` | yes | string | Exactly 64 lowercase hexadecimal characters over exact uncompressed asset bytes. |
| `width` | yes | integer, 1 to 16,384 | Validated encoded canvas width; integrity metadata, not an editor-layout override. |
| `height` | yes | integer, 1 to 16,384 | Validated encoded canvas height; integrity metadata, not an editor-layout override. |

**TARGET REQUIREMENT.** Asset records contain no provenance. Provenance remains
with its hydrated project owner. Two records with the same digest are invalid,
even if the duplicated metadata is identical; two records with the same ID but
different metadata are also invalid.

### Binding-record registry

| Field | Required | Type and bound | Exact validation / authority |
| --- | --- | --- | --- |
| `pointer` | yes | RFC 6901 string, 1-1,024 UTF-8 bytes | Must be one exact concrete path admitted by section 7, resolve to an existing leaf in the projection, and find the value exactly `null`. |
| `assetId` | yes | string | Must resolve to exactly one manifest asset record. |

**TARGET REQUIREMENT.** A pointer may occur once only. One asset may be bound to
many pointers. Every asset must have at least one binding. Manifest metadata is
authoritative for package self-consistency; hydrated project fields remain
authoritative for feature provenance, layout, visibility, and editor meaning.

## 7. Project projection, asset bindings, and hydration

### Encoding projection

**TARGET REQUIREMENT.** Encoding performs this exact mutation-free sequence:

1. Capture one immutable normalized persistable Save snapshot under lifecycle revision authorization.
2. Traverse every concrete location admitted by the explicit typed registry below, including present `null` leaves, in deterministic owner and array order.
3. Require that location's schema/feature owner to classify it as exactly one of: no accepted asset, qualified built-in identity, or project-owned byte payload. A `null` value is not by itself evidence of absence because some current built-ins deliberately persist `null` plus a semantic discriminator. A missing owner classification is a contract/test failure.
4. For every project-owned payload, decode the owned data URL; for every qualified built-in, apply section 8's omission/capture policy. Complete all classification and capture before any write.
5. Validate MIME, signature, structure, dimensions, animation budgets, and bytes; compute SHA-256; after a digest match compare length and exact bytes before deduplicating. Different bytes with one digest fail `project.package.asset-hash-collision`.
6. Deep-copy the snapshot into a projection and replace every externalized leaf with JSON `null`.
7. Add one concrete pointer-to-asset binding for each replaced leaf.
8. Canonically serialize `project.json`; digest its exact bytes; build and validate the manifest.
9. Encode the complete archive in memory or another bounded owned staging representation. Do not invoke the native writer until the full write plan is valid.

**TARGET REQUIREMENT.** Asset capture uses the canonical normalized snapshot, not
piecemeal live React state. It must not change the source snapshot, editor,
history, current path, session format, revision, or baseline.

### Approved asset-bearing pointer registry

**TARGET REQUIREMENT.** `{i}` denotes a concrete zero-based decimal array index
without leading zeros. `{platform}` is exactly `pc`, `windows`, `linux`,
`steamDeck`, or `macos`. `{technical}` is exactly `audio`, `surround`, `codec`,
`middleware`, or `technology`. `{surface}` expands to exactly one of
`templates/cover`, `templates/tray`, `spine/left`, or `spine/right` under
`/caseInsert/`.

| Project kind | Owner | Approved pointer pattern |
| --- | --- | --- |
| Disc | Background | `/background/imageDataUrl` |
| Disc | Steam banner custom lockup | `/steamBackupLogo/lockupImageDataUrl` |
| Disc | Primary developer/publisher logos | `/logoAssets/developerLogoDataUrl`; `/logoAssets/publisherLogoDataUrl` |
| Disc | Additional developer/publisher logos | `/logoAssets/additionalDeveloperLogos/{i}/imageDataUrl`; `/logoAssets/additionalPublisherLogos/{i}/imageDataUrl` |
| Disc | Active and remembered title artwork | `/titleArtwork/imageDataUrl`; `/titleArtwork/defaultSteamLogo/imageDataUrl` |
| Disc | Additional artwork | `/additionalArtwork/elements/{i}/imageDataUrl` |
| Disc | Rating and media custom assets | `/ratingBadge/customImageDataUrl`; `/mediaMark/customImageDataUrl` |
| Disc | Platform custom assets | `/platformMarks/assets/{platform}/customImageDataUrl` |
| Disc | Technical custom assets | `/technicalMarks/assets/{technical}/customImageDataUrl`; `/technicalMarks/additionalAssets/{technical}/{i}/customImageDataUrl` |
| Case | Surface banner | `/caseInsert/{surface}/steamBanner/lockupImageDataUrl` |
| Case | Surface background and title | `/caseInsert/{surface}/background/imageDataUrl`; `/caseInsert/{surface}/titleArtwork/imageDataUrl`; `/caseInsert/{surface}/titleArtwork/defaultSteamLogo/imageDataUrl` |
| Case | Surface artwork slots | `/caseInsert/{surface}/artworkSlots/{i}/imageDataUrl` |
| Case | Surface logo slots | `/caseInsert/{surface}/logoSlots/{i}/imageDataUrl` |
| Case | Surface mark slots | `/caseInsert/{surface}/markSlots/{i}/imageDataUrl` |

**TARGET REQUIREMENT.** This registry is closed. A new saved asset-bearing field
requires an intentional registry update and traversal/round-trip/security tests;
generic recursion over names such as `imageDataUrl` is prohibited. Logical
record IDs, Steam artwork IDs, provenance source IDs, map keys, and array indices
must not be repurposed as package asset identities.

**TARGET REQUIREMENT.** Every concrete registered location is owner-classified
even when its current value is `null` or the optional leaf is absent. Only an
owner rule for the declared schema may classify that location as having no
accepted asset. A semantic built-in selector plus `null` leaf must enter the
built-in compatibility policy; it must never disappear through a generic
"null means absent" shortcut.

**CURRENT FACT / TARGET REQUIREMENT.** Package v1 applies this same registry to
declared schemas `0.1.0`, `0.2.0`, `0.3.0`, and `0.4.0`. Their migrations add
no alternate asset-bearing path; schema `0.4.0`'s viewport record is ordinary
JSON metadata with no asset leaf. V1 writers emit only current `0.4.0`.
Supporting any other schema requires an explicit schema-specific pointer/
built-in registry decision before that package can be accepted.

### Hydration

**TARGET REQUIREMENT.** Package load performs the inverse only after the archive,
manifest, project digest, assets, and bindings validate:

1. Parse `project.json` as a bounded JSON object and verify its top-level schema version agrees with the manifest.
2. Clone the projection into an isolated candidate.
3. Resolve each binding only through the closed pointer registry and RFC 6901 own-property traversal; require canonical `~0`/`~1` escaping and array indices, reject `__proto__`, `prototype`, and `constructor` segments, never create a container, and require that the concrete leaf exists and is exactly `null`.
4. Reconstruct `data:<canonical-mime>;base64,<canonical-padded-RFC4648-base64>` from the already validated exact asset bytes and assign it to that leaf.
5. Resolve every qualified built-in through the frozen compatibility registry to the exact canonical internal value expected by that supported schema/owner, including an owner-approved application URL only when that is the schema's canonical value, or retain `null` only where `null` is canonical. Then verify every manifest asset was consumed, every bound leaf is a canonical hydrated data URL, and every unbound registered built-in leaf is the registry's exact value or a valid canonical null/absent value.
6. Reject `sbls://`, `asset://`, filesystem paths, blob URLs, unresolved package references, and any placeholder token before calling the schema layer.
7. Pass the complete hydrated object to the existing parse, migrate, normalize, project-kind route, and restore-candidate path.
8. Use the accepted normalized hydrated `SavedProject` as the only content identity and clean baseline.

**TARGET REQUIREMENT.** Hydration never overwrites feature provenance, size,
layout, enablement, selection, or fallback metadata with manifest values.
Manifest width and height verify the bytes; the hydrated project owner's image
size remains subject to existing schema/normalization rules.

**TARGET REQUIREMENT.** The decoder rejects missing leaves, non-null projection
values at bound leaves, duplicate or conflicting pointers, out-of-registry
pointers, missing or unreferenced assets, digest mismatches, and any state in
which the schema parser could observe an unresolved package reference.

## 8. Asset inclusion/exclusion and ownership rules

**TARGET REQUIREMENT.** A byte sequence becomes project-owned when the user has
accepted it into a persisted visual owner and exact reopen depends on those
bytes. Acceptance, not current visibility or provenance label, controls
inclusion.

| Asset/state class | Claim | V1 rule |
| --- | --- | --- |
| uploaded and local images | TARGET REQUIREMENT | Include accepted data bytes; never re-read the original path. |
| accepted Steam store/library art and Steam screenshots | TARGET REQUIREMENT | Include the downloaded accepted bytes. Candidate URL inventories remain metadata, not package files. |
| accepted local Steam screenshots | TARGET REQUIREMENT | Include accepted bytes; omit cache paths and account identity. |
| accepted web/official-site images | TARGET REQUIREMENT | Include accepted bytes. A sanitized existing provenance URL may remain in project JSON but is never a load dependency. |
| custom banners, backgrounds, title art, additional art, logos, rating/media/platform/technical marks | TARGET REQUIREMENT | Include each non-null accepted payload, including hidden or disabled remembered state. |
| Case cover/tray/left-spine/right-spine owners | TARGET REQUIREMENT | Traverse every surface and include backgrounds, title/current default art, artwork/logo/mark slots, and custom banner bytes. |
| remembered alternatives and fallbacks | TARGET REQUIREMENT | Include accepted bytes even when another source currently renders; hash-deduplicate identical payloads. |
| disabled collections and deselected maps | TARGET REQUIREMENT | Include bytes retained in the normalized saved aggregate, whether or not preview/export currently selects them. |
| built-in assets | TARGET REQUIREMENT | Omit only when `{projectSchemaVersion, owner pointer pattern, persisted semantic discriminator}` resolves through an application compatibility registry that guarantees equivalent bytes for as long as that schema is supported. |
| built-in with no guaranteed identity | TARGET REQUIREMENT | Capture only if the current saved owner can truthfully accept a bound data URL without changing its semantic state; otherwise fail before write. Never silently omit or invent a binding. |
| selected-game artwork catalog | TARGET REQUIREMENT | Keep only owner-validated sanitized metadata in `project.json`; do not download or package unaccepted candidate URLs. Restored URL descriptors are network-inert and cannot be assigned to an image/source-fetching adapter until a later explicit user selection invokes the owning import workflow. |
| runtime preview/export caches, thumbnails, DOM/canvas output, generated text bitmaps | TARGET REQUIREMENT | Exclude. They are derived adapters, not project content. |
| unaccepted search/screenshot/web results | TARGET REQUIREMENT | Exclude. Search generations, candidates, plans, and caches remain ephemeral. |
| system fonts | TARGET REQUIREMENT | Exclude. Merely rendering a system font does not make it a project asset. |
| provenance paths, headers, tokens, cookies, Steam identity, machine data | TARGET REQUIREMENT | Exclude and reject if introduced as package metadata. |

**CURRENT FACT.** Disc/Case banners, generic Developer/Publisher fallbacks,
rating/media/platform/technical art, the Disc number badge, and the rocky frame
texture now have package-v1 compatibility identities. Qualification depends on
the closed owner plus exact persisted semantic discriminator; no filename, URL,
or source label alone qualifies an omission.

**Disc marks (#125).** The [Disc catalog](PROJECT_FILE_SPEC.md#disc-mark-catalog-125)
adds 18 file-backed identities to the media owner only. Keep every old
mapping and digest. A Disc media or primary/repeated technical mark with
Custom selected, no image and no image size uses its registered generic
fallback. Retain the Custom selection in the project. An accepted upload
still requires its own bytes, even while hidden. A recorded custom size
with missing bytes cannot qualify for the empty-slot exception.

### Built-in compatibility registry

**CURRENT FACT / TARGET REQUIREMENT.** The checked-in, versioned normative
[`PROJECT_PACKAGE_BUILT_IN_REGISTRY_V1.json`](PROJECT_PACKAGE_BUILT_IN_REGISTRY_V1.json)
publishes package-v1 identities, owner/discriminator rules, exact SHA-256
digests, reconstructible repository bytes, supported schemas, and the lifetime
guarantee. Focused tests compare every registry path and digest to
`assetManifest.ts`; codec conformance tests exercise the exact qualified IDs
and reject unknown selectors. No current filename, URL, source label, or
incidental asset availability is independently grandfathered. An owner without
a published mapping must bind accepted project-owned bytes when that preserves
semantics or fail before write with the applicable capture failure.
Third-party conforming readers must consume equivalent published registry data;
an implementation-private lookup alone is not a portability contract.

**TARGET REQUIREMENT.** A built-in compatibility key is the canonical tuple
`[projectSchemaVersion, projectKind, approvedOwnerPointerPattern,
persistedSemanticDiscriminator]`. The final element is an owner-specific
canonical object containing every persisted value that selects the bytes, such
as source/source ID, rating system/value, mark family/value/theme, badge set, or
frame style. The registry freezes that exact tuple to one SHA-256 digest and
equivalent application-owned bytes for the lifetime of schema support. A schema
version alone, a source label, or a current asset filename is not sufficient.

| Built-in owner family | Claim | Required discriminator input |
| --- | --- | --- |
| Disc/Case Steam banner | TARGET REQUIREMENT | Exact owner pointer plus persisted built-in source and source ID/fallback mode that selects the lockup. |
| primary Developer/Publisher fallback and Case built-in slots | TARGET REQUIREMENT | Exact owner/slot pointer plus persisted source/source ID and any owner role/value needed to select bytes. |
| rating, media, platform, and technical marks | TARGET REQUIREMENT | Exact owner pointer plus persisted system/family, value, theme, source, and source ID that participate in render selection. |
| Disc number badge | TARGET REQUIREMENT | Disc project, semantic owner, and persisted `badgeSet`; it has no asset binding because the schema already stores only the selector. |
| rocky artwork frame | TARGET REQUIREMENT | Disc project, frame owner, and persisted frame style; it has no asset binding while the versioned renderer contract supplies equivalent texture behavior. |

**TARGET REQUIREMENT.** During projection, a qualified app-owned asset leaf is
set to `null` without a binding while its semantic discriminator remains in
`project.json`; an app asset URL is never emitted into the package projection.
During hydration, the registered feature resolver must reconstruct the exact
canonical value expected by the supported schema/owner before the normalized
baseline is accepted, or preserve `null` only where `null` is itself that
owner's canonical built-in representation. A missing/mismatched registry entry
fails with `project.package.built-in-unavailable`. It never falls back to a
similar current asset.

**TARGET REQUIREMENT.** A non-null asset leaf that is neither a valid supported
data URL nor a qualified built-in identity is a nonportable required asset.
Save fails with `project.package.asset-capture-failed` before archive encoding;
it does not fetch a URL, dereference a path/blob, discard the value, or write an
incomplete package.

**TARGET REQUIREMENT.** Legacy and package Open must normalize through the
existing feature owners before a later Save traversal. Legacy aliases are not
added to the binding registry; package v1 is written only from the current
canonical schema.

**CURRENT FACT.** Schema `0.4.0`'s Case `reservedArtworkViewport` is bounded
ordinary JSON metadata on repeated artwork slots. It contains no asset bytes,
data URL, package pointer, digest, or built-in identity, so package format 1
preserves it inside `project.json` without a manifest asset or binding record.
The schema-registry update admits `0.4.0` for decode/hydration and makes it the
only writable schema. The package and built-in compatibility registries add
only equivalent schema-`0.4.0` support; the package identifier, package version,
archive layout, asset-owner/binding vocabulary, and binding traversal do not
change.

**FUTURE EXTENSION.** Custom fonts require a separate asset class, licensing
policy, schema representation, MIME validation, and renderer support. Future
external WebGL material textures are package assets only after their material
contract exists; procedural parameters belong in hydrated schema, while
shaders, caches, and generated bitmaps do not automatically become assets.

## 9. MIME/image validation and archive security budgets

### Raster allowlist

**TARGET REQUIREMENT.** V1 preserves exact validated raster bytes without
transcoding. Declared data-URL MIME, sniffed signature, full structural decode,
manifest MIME, canonical extension, byte length, digest, and dimensions must
agree.

| Canonical MIME | Canonical extension | Required signature/decoder class | Animation rule |
| --- | --- | --- | --- |
| `image/png` | `.png` | PNG signature and complete PNG structural decode | APNG frames count toward frame/pixel budgets. |
| `image/jpeg` | `.jpg` | JPEG SOI, strict marker/scan validation, and complete decode through the pinned bounded libjpeg-turbo shim | Static only by format. |
| `image/webp` | `.webp` | RIFF/WEBP structure validation and complete decode through the pinned bounded libwebp shim | Animated WebP is allowed only within all frame/pixel budgets. |
| `image/gif` | `.gif` | GIF87a/GIF89a signature and complete GIF decode | Animation is allowed only within all frame/pixel budgets. |
| `image/bmp` | `.bmp` | BMP signature and the exact Windows BMP v1 structural subprofile below | Static only by format. |

**TARGET REQUIREMENT.** `image/jpg` normalizes to `image/jpeg`; no other MIME
alias is emitted. The validator rejects MIME/signature polyglots, structurally
invalid images, unsupported trailing payloads, HTML, XML active content, script,
and packaged SVG. Current generic upload acceptance is not evidence of a
deliberate safe SVG package policy.

**TARGET REQUIREMENT.** Manifest `width` and `height` are the encoded raster or
animation logical-canvas dimensions before EXIF/display-orientation transforms.
For animation limits, decoded pixels equal
`canvasWidth × canvasHeight × frameCount`, not the sum of changed frame
rectangles. Checked arithmetic must reject overflow. These dimensions verify
bytes only and never replace owner `imageSize`, content bounds, layout, or
orientation semantics in the hydrated project.

**TARGET REQUIREMENT.** Before projection, canonical persistable-snapshot
normalization rewrites every valid externalizable leaf to exactly
`data:<canonical-mime>;base64,<canonical-padded-RFC4648-base64>`. Canonical dirty
comparison applies the same normalization, so this lexical normalization is not
an editor mutation and cannot make a just-saved project dirty. The package codec
accepts only that normalized form. It rejects MIME aliases such as `image/jpg`,
percent-encoded payloads, extra/ambiguous parameters, whitespace, URL-safe
base64, invalid padding, and decoded mismatch. Legacy parsing may accept older
spellings only when the shared normalization can deterministically produce this
canonical value before the package snapshot/baseline boundary.

#### Finalized JPEG v1 subprofile

**TARGET REQUIREMENT.** Package v1 accepts only 8-bit, Huffman-coded baseline
sequential DCT (`SOF0`) and progressive DCT (`SOF2`) JPEG. It accepts one
grayscale component with component ID `1`, `1x1` sampling, and quantization
table `0`; or three components with IDs `1`, `2`, and `3`, chroma sampling
`1x1`, luma sampling `1x1`, `2x1`, or `2x2`, and an absent Adobe transform or
transform `1`. One positive bounded frame, valid and complete tables/scans,
exact EOI termination, and no trailing payload are required.

**TARGET REQUIREMENT.** Arithmetic coding, lossless, differential,
hierarchical, 12-bit precision, four-component CMYK/YCCK, unsupported component
IDs or sampling layouts, malformed marker graphs, incomplete tables/scans, and
any image whose allocation cannot be bounded before decode are rejected. A
structurally well-formed JPEG that is outside only this closed subprofile is
`project.package.asset-jpeg-profile-unsupported`; malformed JPEG-family data is
`project.package.asset-type-invalid`. Digest, MIME/signature, dimensions, and
resource-limit failures keep their more-specific codes and precedence.

#### Finalized BMP v1 subprofile

**TARGET REQUIREMENT.** Package v1 accepts only Windows BMP with the exact
40-byte `BITMAPINFOHEADER`, one positive bottom-up image, `planes == 1`, 24-bit
BGR pixels, and uncompressed `BI_RGB`. The file header is canonical: both
reserved fields are zero, pixel data begins at byte `54`, `bfSize` equals the
exact input length, `biSizeImage` equals the checked padded-row-stride times
height, both pixels-per-meter fields and both color-count fields are zero, the
complete pixel span ends at EOF, and no region overlaps or trails another.

**TARGET REQUIREMENT.** Palettes/indexed color, RLE, bitfields, embedded
JPEG/PNG, top-down images, OS/2 or extended DIB variants, 16-bit or 32-bit
pixels, color profiles, malformed offsets, overlapping/truncated regions, and
unchecked size arithmetic are rejected. A structurally well-formed BMP that is
outside only this closed subprofile is
`project.package.asset-bmp-profile-unsupported`; malformed BMP-family data is
`project.package.asset-type-invalid`. Digest, MIME/signature, dimensions, and
resource-limit failures keep their more-specific codes and precedence.

**TARGET REQUIREMENT.** These two closed subprofiles deliberately trade broader
JPEG/BMP interoperability for enforceable memory accounting, deterministic
validation, and typed failure behavior in package version 1. A capability in
an underlying codec is not permission to accept it. Broadening either profile
requires a separately reviewed package-contract/version compatibility decision.

#### Implemented bounded native decoder boundary

**CURRENT FACT.** The package-domain codec pins libjpeg-turbo `3.1.4.1` at source-archive
SHA-256
`ecae8008e2cc9ade2f2c1bb9d5e6d4fb73e7c433866a056bd82980741571a022`
and libwebp `1.6.0` at source-archive SHA-256
`e4ab7009bf0629fd11982d4c2aa83964cf244cffba7347ecd39019a9e38c4564`.
The build verifies those archives, upstream patched-unit digests, overlay
digests, patch digests, and license notices; extracts only under Cargo
`OUT_DIR`; compiles explicit decoder-only translation-unit lists; and never
discovers, links, or substitutes a system codec. The libjpeg-turbo distribution
records IJG and Modified BSD licensing; its zlib-licensed SIMD source is not
compiled, and the required IJG attribution is preserved. libwebp is Modified
BSD with its upstream patent grant.
Exact provenance and notices live in [`vendor/PROVENANCE.md`](../src-tauri/crates/sbls-package-codec/vendor/PROVENANCE.md)
and [`vendor/LICENSES/`](../src-tauri/crates/sbls-package-codec/vendor/LICENSES/).
The vendor-local [`.gitattributes`](../src-tauri/crates/sbls-package-codec/vendor/.gitattributes)
keeps hashed text inputs LF-normalized and pinned archives binary so checkout
line-ending conversion cannot change a verified digest.

**CURRENT FACT.** The Rust-consumed production surface of the package-private
native boundary is byte-oriented JPEG/WebP validation only. It receives
immutable encoded bytes and bounded options, returns
dimensions/frame/allocation accounting plus a closed status, retains no decoded
buffer, performs no transcoding, and has no path, Tauri, dialog, lifecycle, or
network surface. The Rust owner converts every native result into the package
taxonomy. The private static archive also retains selected upstream,
ledger/allocator, and deterministic test-probe link symbols; Unix hidden
visibility and the MSVC static build prevent dynamic exports but do not rename
or localize that internal static-link namespace.

**CURRENT FACT.** The audited native shims and overlays route decoder
allocations and frees through one operation-owned ledger; the ledger also
implements and tests checked calloc and reallocation. Payload, ledger-header
overhead, and caller-declared live working bytes use checked arithmetic. Before
`realloc`, the ledger conservatively charges the still-live old allocation plus
the complete replacement allocation, including both headers, because a system
allocator may hold both blocks transiently; it releases the old receipt only
after replacement succeeds. Allocation/reallocation is rejected before that
transient or steady-state total would exceed 536,870,912 bytes. A process-wide
atomic lease and thread-local operation owner permit only one active validator
and reject nesting. Success and every failure path run codec destructors, drain
residual operation-owned allocations, clear the lease, and report zero live
allocation before another operation can start. Fault-injection probes cover
exact boundary allocation/reallocation, one-byte-over denial, nesting, and
cleanup/reuse without changing the production ceiling.

**CURRENT FACT.** libjpeg fatal errors and warnings jump only to a `setjmp`
target in the same C wrapper frame; no `longjmp` crosses Rust. Decoder builds
define `NDEBUG`, exclude process-aborting tools and unsupported precision paths,
and map libjpeg backing-store demand, CRT allocation failure, libwebp
out-of-memory status, ledger denial, and concurrent-validator denial to
`project.package.resource-limit-exceeded`. Native abort, process termination,
uncaught `longjmp`, and infallible native allocation are not accepted failure
paths. The reviewable overlays and exclusions are documented in
[`vendor/patches/PATCHES.md`](../src-tauri/crates/sbls-package-codec/vendor/patches/PATCHES.md).

**CURRENT FACT.** The libjpeg configuration defines `NO_GETENV`, so its memory
manager cannot consult `JPEGMEM` or other environment values. The verified
libwebp `src/dsp/cpu.h` overlay, selected under
`SBLS_WEBP_GENERIC_ONLY=1`, gates compiler- and target-driven SSE, AVX, NEON,
MIPS, and MSA enablement, including MSVC ARM/ARM64/ARM64EC definitions that
would otherwise be added after command-line undefines. The review overlay is
[`0003-libwebp-generic-c-only.patch`](../src-tauri/crates/sbls-package-codec/vendor/patches/0003-libwebp-generic-c-only.patch);
its exact pristine, overlay, and patch digests are recorded in
[`PROVENANCE.md`](../src-tauri/crates/sbls-package-codec/vendor/PROVENANCE.md).
Windows x64 compilation is directly exercised at this checkpoint. Windows ARM,
macOS, and Linux portability is supported by the reviewed source/configuration
path but still requires an executed cross-target build matrix before it may be
reported as compiled on those targets.

### V1 resource-limit registry

| Resource | Exact maximum | Claim | Rationale / enforcement |
| --- | ---: | --- | --- |
| raw archive bytes | 268,435,456 (256 MiB) | TARGET REQUIREMENT | Bound before ZIP parsing or allocation. Large enough for current raster-heavy projects while finite for desktop IPC. |
| total uncompressed entry bytes | 268,435,456 (256 MiB) | TARGET REQUIREMENT | Sum from checked 64-bit arithmetic and enforce again while streaming/decompressing. |
| archive entries | 514 | TARGET REQUIREMENT | Exactly two roots plus at most 512 assets; explicit directory entries are forbidden. |
| assets | 512 | TARGET REQUIREMENT | Bounds traversal, manifest, hashing, and decode work independently of ZIP count. |
| individual asset bytes | 67,108,864 (64 MiB) | TARGET REQUIREMENT | Applies to decoded data-URL payload, the manifest asset record's declared `byteLength`, and streamed archive output. |
| `manifest.json` bytes | 2,097,152 (2 MiB) | TARGET REQUIREMENT | Supports 512 assets and 4,096 bindings without unbounded metadata. |
| `project.json` bytes | 16,777,216 (16 MiB) | TARGET REQUIREMENT | Projection removes large asset payloads while leaving bounded project metadata/text. |
| bindings | 4,096 | TARGET REQUIREMENT | Permits extensive deduplication across repeated Disc/Case owners while bounding pointer work. |
| image width | 16,384 pixels | TARGET REQUIREMENT | Reject before full decode/allocation when headers permit. |
| image height | 16,384 pixels | TARGET REQUIREMENT | Reject before full decode/allocation when headers permit. |
| decoded pixels per asset across all frames | 67,108,864 | TARGET REQUIREMENT | Checked multiplication/sum; prevents large-canvas and animation bombs. |
| decoded pixels across all assets | 134,217,728 | TARGET REQUIREMENT | Decode sequentially where possible and cap aggregate validation work. |
| decoded sample bytes per asset | 268,435,456 (256 MiB) | TARGET REQUIREMENT | Checked sum of `canvasWidth × canvasHeight × frameCount × channelCount × ceil(bitDepth / 8)`, with a minimum charge of four bytes per pixel. At most four decoded color/alpha channels and 16 bits per channel are accepted. |
| decoded sample bytes across all assets | 536,870,912 (512 MiB) | TARGET REQUIREMENT | Aggregate validation-work budget; decoders should release per-asset sample buffers before validating the next asset. |
| expanded ancillary image metadata | 8,388,608 (8 MiB) per asset; 33,554,432 (32 MiB) aggregate | TARGET REQUIREMENT | Includes decompressed text, EXIF/XMP, ICC profiles, comments, thumbnails, and equivalent chunks/segments. Enforce during expansion, not after allocation. |
| image structural records | 16,384 per asset; 65,536 aggregate | TARGET REQUIREMENT | Count PNG/WebP chunks, JPEG marker segments, GIF blocks/sub-blocks, BMP profile/header records, and equivalent decoder-visible structures with checked addition before retaining metadata. |
| image-decoder owned working allocation and concurrency | 536,870,912 (512 MiB) aggregate per package operation; at most one active asset decode at a time | TARGET REQUIREMENT | Includes decoded samples, expanded ancillary metadata, codec tables, and scratch space, excluding the one immutable encoded input already bounded above. The next asset decode cannot start until the prior decoder releases its working allocation. A decoder that cannot enforce or demonstrate the aggregate ceiling and single-decode rule is not a conforming adapter. |
| hostile-JSON parse/retained-graph phase allocation | 536,870,912 (512 MiB) live within one decoder operation | CURRENT FACT / TARGET REQUIREMENT | A separate Rust ledger charges the currently owned Store/Deflate entry buffer that feeds parsing plus every retained manifest/project JSON root, array/object capacity, decoded string, object key, and number-token allocation. Collection growth precharges the complete replacement while the old capacity remains live. Rejected charges and every operation exit roll back to the entry receipt. Hydration-created data URLs, canonical output, raster/native working memory, caller-owned archive bytes, and allocator-private metadata are outside this phase ledger and retain their separate limits. This is not a whole-process 512 MiB claim. |
| animation frames per asset | 256 | TARGET REQUIREMENT | Additional bound for GIF/APNG/WebP metadata and timing tables. |
| Deflate expansion ratio | 200:1 per entry and aggregate | TARGET REQUIREMENT | Ratio is `uncompressed / max(compressed, 1)` using checked integers; reject when declared or observed values exceed the cap. Store entries have ratio 1 for nonempty v1 entries. |
| entry path | 83 ASCII bytes | TARGET REQUIREMENT | The longest valid v1 name is a `.webp` content-addressed asset path; any longer name is outside the closed grammar. |
| path segment | 69 ASCII bytes | TARGET REQUIREMENT | The longest valid segment is `<64-hex>.webp`; empty segments are forbidden. |
| binding pointer | 1,024 UTF-8 bytes | TARGET REQUIREMENT | Validate before RFC 6901 parsing/resolution. |
| JSON nesting depth | 64 | TARGET REQUIREMENT | Applies separately to manifest and projection during bounded parsing. |
| one parsed manifest/projection JSON string | 1,048,576 UTF-8 bytes | TARGET REQUIREMENT | Applies before materializing a decoded string from `manifest.json` or `project.json`. Asset data is not stored in the projection. |
| one constructed hydrated asset data URL | 89,478,511 ASCII bytes/code units | TARGET REQUIREMENT | Exact maximum for a 67,108,864-byte asset encoded as padded RFC 4648 base64 with the longest v1 canonical `data:<mime>;base64,` prefix. This constructed string is not subject to the 1 MiB parsed-string limit. |
| hydrated data-URL fan-out | 268,435,456 ASCII bytes/code units | TARGET REQUIREMENT | Before allocation, sum `canonicalPrefixLength + 4 × ceil(assetByteLength / 3)` once for every binding, including repeated bindings to one deduplicated asset. Reject if the checked sum exceeds this bound. |
| all strings in one hydrated project | 536,870,912 UTF-8 bytes and 268,435,456 UTF-16 code units | TARGET REQUIREMENT | Sum every string after hydration, counting repeated values separately. Non-asset strings retain the 1 MiB individual bound; reject before an assignment crosses either aggregate. |
| hydrated canonical JSON response | 671,096,832 bytes | CURRENT FACT / TARGET REQUIREMENT | Static TypeScript transport ceiling derived from the codec's per-operation canonical-output envelope: 16,777,216 project bytes + 268,435,456 data-URL fan-out bytes + two quote bytes for each of 4,096 bindings + up to 23 additional canonical bytes for at most one source number token per project byte. The codec preflights a tighter request-specific bound before output allocation; the TypeScript adapter rejects a response above this static ceiling before exposing it to schema staging. |
| one JSON array | 4,096 members | TARGET REQUIREMENT | Manifest arrays have stricter limits above; applies to all parsed arrays. |
| one JSON object | 4,096 properties | TARGET REQUIREMENT | Reject duplicate keys and excessive property maps. |

**TARGET REQUIREMENT.** These are protocol limits, not statements that current
permissive data-URL paths already enforce them. They deliberately bound a format
that otherwise handles in-memory images and archive expansion. Implementations
may use lower transient allocation thresholds only if they do not reject a
contract-valid package on a supported platform.

**TARGET REQUIREMENT.** All limits are conjunctive; their maxima need not be
simultaneously achievable. The pure codec must enforce budgets at compressed,
uncompressed, decoded-image, canonical-base64, and hydrated-JSON
representations and prove its owned phase lifetimes, checked counters,
allocation-boundary rejection, rollback, and reuse with deterministic fixtures.
Whole-process RSS also depends on the later caller, IPC representation,
webview/runtime copies, executable linkage, and platform allocator. Therefore
worst-case process-memory measurement belongs to the application/runtime and
platform-integration gate, where the final IPC design must be exercised with
representative conforming fixtures before a whole-process envelope is claimed.
A frontend/full-buffer design is nonconforming if duplicate archive, asset,
base64, and hydrated-project copies can exceed that supported platform's
measured envelope; it must stream or use an owned bounded staging area.

### Archive validation order

| Order | Claim | Validation stage | Failure boundary |
| ---: | --- | --- | --- |
| 1 | TARGET REQUIREMENT | Bound raw file length and sniff bytes. | No ZIP or JSON parser allocation before recognition. |
| 2 | TARGET REQUIREMENT | Parse end/central structures with checked offsets; reject multi-disk, ZIP64, encryption, comments, extras, unsupported flags/methods, and out-of-range spans. | No entry decompression. |
| 3 | TARGET REQUIREMENT | Validate raw/normalized names, entry types, counts, and uniqueness sufficiently to locate exactly one safe `manifest.json`; absence is `project.format.unsupported`, while a duplicate or forbidden manifest path is an archive/path failure. | No filesystem extraction; names are never joined to a user path. |
| 4 | TARGET REQUIREMENT | Stream/bound `manifest.json`; verify CRC, UTF-8, JSON budgets, duplicate keys, identity/version precedence, exact v1 schema, ordering, identifiers, internal uniqueness, permitted roots/assets, and absence of extra entries. | No project or asset trust. |
| 5 | TARGET REQUIREMENT | Stream/bound `project.json`; verify length, CRC, digest, UTF-8/JSON budgets, object shape, projection version, and manifest agreement. | No hydration. |
| 6 | TARGET REQUIREMENT | Stream each referenced asset once; enforce compressed/uncompressed limits, CRC, digest, MIME/signature, structure, dimensions, frames, and pixel budgets. | No lifecycle/editor mutation. |
| 7 | TARGET REQUIREMENT | Validate binding registry, placeholders, completeness, conflicts, and asset reachability; hydrate isolated JSON. | No schema parser sees unresolved state. |
| 8 | TARGET REQUIREMENT | Run existing parse/migrate/normalize/route/restore-candidate pipeline. | Still staging; active session unchanged. |
| 9 | TARGET REQUIREMENT | Re-read lifecycle authorization and perform one aggregate compare-and-swap/apply. | Only accepted candidate can mutate. |

**TARGET REQUIREMENT.** The decoder never extracts entries to arbitrary
filesystem locations. A bounded in-memory/streaming decoder or an owned
temporary area with explicit create/cleanup rules may be used, but archive names
never determine native output paths.

## 10. Package/legacy content sniffing

**TARGET REQUIREMENT.** Open recognizes content in this exact order:

1. Read at most 268,435,457 raw bytes through the bounded binary project reader; the extra byte exists only to detect an over-limit file and returns `project.file-too-large` before its format is trusted.
2. If the first four bytes are exactly `50 4b 03 04` (`PK\u0003\u0004`), treat the file as a package candidate and run all package validation. No fallback to JSON follows a package-parse failure.
3. Otherwise, for legacy recognition only, consume at most one UTF-8 BOM, then JSON whitespace (`0x20`, tab, CR, LF). If the next byte is `{`, require strict bounded UTF-8 and pass the result to the legacy JSON parser.
4. Reject every other sequence as `project.format.unsupported`. Empty ZIP signatures, spanned signatures, self-extracting prefixes, JSON arrays, UTF-16/UTF-32 text, and ambiguous content are unsupported.

**CURRENT FACT.** Production recognition implements this decision order in
`project_format_recognition.rs` with a file-handle length preflight against
268,435,456 bytes and fixed-size bounded prefix reads. It returns only
`legacy-json` or `sbls-package-v1`; `projectFileFormat.ts` rejects any other
success or failure shape. Exact package-like content is never retried as JSON,
and no selected file bytes cross this recognition IPC boundary.

**TARGET REQUIREMENT.** The legacy branch does not bypass resource safety. Before
the existing schema parser runs, a duplicate-key-rejecting bounded JSON reader
enforces the same 256 MiB raw-file, depth `64`, array-member `4,096`, and
object-property `4,096` limits; each non-asset string is at most 1,048,576 UTF-8
bytes. The schema-specific asset-pointer registry may classify at most 4,096
non-null asset leaves before that per-string rule. Each decoded legacy asset is
at most 67,108,864 bytes, no more than 512 distinct byte payloads are accepted,
their checked decoded-byte sum is at most 268,435,456, and every raster also
satisfies the dimensions, frame, pixel, sample, metadata, and decoder-work
budgets in section 9. A data-URL source string remains bounded by the raw-file
cap and is decoded incrementally; the reader never materializes an additional
unbounded copy. A violation is
`project.legacy.resource-limit-exceeded`, not a package-parse fallback.

**TARGET REQUIREMENT.** Legacy compatibility alone admits a passive SVG subset
needed by current checked-in fixtures: UTF-8 SVG with the standard SVG namespace;
only `svg`, `g`, `rect`, `circle`, `ellipse`, `line`, `polyline`, `polygon`,
`path`, `text`, and `tspan` elements; and only `xmlns`, `version`, `width`,
`height`, `viewBox`, `preserveAspectRatio`, `x`, `y`, `x1`, `y1`, `x2`, `y2`,
`cx`, `cy`, `r`, `rx`, `ry`, `dx`, `dy`, `d`, `points`, `transform`, `fill`,
`fill-opacity`, `fill-rule`, `stroke`, `stroke-width`, `stroke-linecap`,
`stroke-linejoin`, `stroke-miterlimit`, `stroke-dasharray`, `stroke-dashoffset`,
`stroke-opacity`, `opacity`, `font-family`, `font-size`, `font-style`,
`font-weight`, `text-anchor`, `dominant-baseline`, and `letter-spacing`
attributes. The `xmlns` value must be exactly `http://www.w3.org/2000/svg`;
numeric/path/transform values must parse completely as their SVG scalar/list
grammar; paint values are `none`, `currentColor`, or a literal color and never a
URL; font-family is bounded inert text, not a URL or font source.
DOCTYPEs, entities, processing instructions, comments, additional namespaces,
`script`, `style`, `foreignObject`, `use`, `image`, animation, event attributes,
`href`/`xlink:href`, `url(...)`, `@import`, external references, and unknown
elements or attributes are rejected as `project.legacy.asset-unsafe`. SVG depth,
element/property counts, decoded bytes, dimensions, and logical pixels use the
same numeric budgets above. This is not package SVG support: a passive legacy
SVG may open, but conversion remains visibly blocked by
`project.package.asset-type-unsupported` until the user replaces it with an
accepted v1 raster asset.

**TARGET REQUIREMENT.** Before either package or legacy candidate commit, every
persisted URL-bearing provenance or candidate record is validated by its owner
and restored as network-inert metadata. No restored URL may be assigned to
`src`, `href`, CSS, a preload, or a fetch adapter automatically. A later explicit
user selection may invoke the owner-backed import workflow and its URL/host
policy. Production package Open reuses the existing network-inert restore
owners and introduces no URL fetch adapter; an unsafe or auto-fetch-capable candidate fails
`project.restored-metadata-unsafe` before lifecycle commit.

**TARGET REQUIREMENT.** The extension never selects the decoder. A valid package
under `.json` or `.sbls.json` opens truthfully as package format but its current
path is not eligible for ordinary package overwrite; Save routes to Save As. A
valid legacy JSON file named `.sbls` opens truthfully as legacy format and also
routes Save to Save As.

| Selected suffix | Sniffed content | Claim | Open format identity | Ordinary Save eligibility |
| --- | --- | --- | --- | --- |
| `.sbls` (any ASCII case) | valid package v1 | CURRENT FACT / TARGET REQUIREMENT | `sbls-package-v1` | eligible |
| any other suffix | valid package v1 | CURRENT FACT / TARGET REQUIREMENT | `sbls-package-v1` | ineligible; Save As required |
| `.json`, `.sbls.json`, `.sbls`, or other | valid legacy JSON | CURRENT FACT / TARGET REQUIREMENT | `legacy-json` | ineligible; Save As required |
| any | arbitrary/invalid ZIP or unsupported bytes | TARGET REQUIREMENT | none | not applicable |

**TARGET REQUIREMENT.** An eligible package destination has a final filename
whose suffix is `.sbls` under ASCII case-insensitive comparison. User-selected
casing is preserved. The application never silently appends, replaces, or
changes a selected suffix; an ineligible destination produces a typed
validation result while the Save As workflow remains recoverable.

**CURRENT FACT / TARGET REQUIREMENT.** The Open chooser exposes `.sbls` and `.json`
inputs (`.json` includes legacy `.sbls.json` names), but content still decides
format. The target Save As chooser exposes only `.sbls`. Existing Disc/Case
basename ownership may choose the stem, but every generated default Disc and
Case project filename must end exactly in `.sbls` rather than `.json` or
`.sbls.json`.

## 11. Legacy JSON import and conversion behavior

**CURRENT FACT.** Plain `.json` and `.sbls.json` projects remain implemented
legacy imports, including the pure `0.1.0 -> 0.2.0 -> 0.3.0 -> 0.4.0` schema
migration chain. Production Open recognizes them by content rather than name.

**TARGET REQUIREMENT.** Legacy JSON remains a read-only import representation
during alpha. No command writes new legacy JSON, no “Export legacy JSON” command
is introduced, and no background conversion occurs.

| Event | Claim | Required result |
| --- | --- | --- |
| legacy Open succeeds | TARGET REQUIREMENT | Adopt the exact selected source path for diagnostics/UI, `legacy-json` format identity, a new root session identity, revision `0`, and a clean baseline equal to the accepted normalized project. Open itself does not edit content. |
| Save from legacy session | TARGET REQUIREMENT | Enter Save As for an eligible `.sbls` destination, even when the source path exists and the project is clean. |
| conversion Save As succeeds | TARGET REQUIREMENT | After atomic package commit only, adopt the new path, `sbls-package-v1`, and the exact written normalized snapshot as baseline. Preserve newer edits as dirty. |
| conversion dialog cancels | TARGET REQUIREMENT | Return typed cancellation; retain legacy source path, format identity, baseline, content, revision, route, and dirty state. |
| conversion fails | TARGET REQUIREMENT | Retain all existing session/editor state and the original JSON bytes; report the specific typed package/persistence failure. |
| source has `.sbls` suffix | TARGET REQUIREMENT | Content sniffing still marks it legacy; neither ordinary Save nor conversion Save As may overwrite that active legacy source with ZIP bytes. |

**TARGET REQUIREMENT.** Before conversion encoding, Save As must prove that the
candidate destination is not the active legacy source. Comparison uses the
platform's normalized path identity and, when the destination exists, native
same-file identity so case aliases, links, and alternate spellings cannot bypass
the guard. An equal, aliased, or indeterminate candidate fails
`project.legacy-conversion.destination-conflicts-source`; the writer is not
invoked and the user may choose another destination. The protected source
identity is rechecked at the native commit boundary so a path race cannot turn a
validated new destination into replacement of the active legacy file.

**TARGET REQUIREMENT.** File-format identity is session metadata and must not be
added to `SavedProject`, `project.json`, or the dirty comparison. The target
field is exactly
`persistenceFormat: 'legacy-json' | 'sbls-package-v1' | null`; `null` means a
pathless New project has not adopted a persistence format. Successful package
Save As adopts `sbls-package-v1`.

## 12. Two-phase Open integration

**TARGET REQUIREMENT.** Package support extends the existing mutation-free Open
staging boundary; it does not create a second Open sequence.

| Phase | Claim | Required operation | Active-session effect |
| --- | --- | --- | --- |
| selection | TARGET REQUIREMENT | Select exactly one candidate path; cancellation is a typed non-failure. | none |
| raw read | TARGET REQUIREMENT | Read bounded bytes without UTF-8 conversion. | none |
| recognition | TARGET REQUIREMENT | Sniff package versus legacy using section 10. | none |
| package decode | TARGET REQUIREMENT | Validate archive, manifest, projection, digests, images, budgets, and bindings; hydrate one JSON object. | none |
| legacy decode | TARGET REQUIREMENT | Strict bounded UTF-8 decode, with the legacy-only BOM policy. | none |
| shared project staging | TARGET REQUIREMENT | Existing parse, supported migration, normalization, project-kind route, and complete restore candidate from the same accepted source. | none |
| latest-state authorization | TARGET REQUIREMENT | Re-read lifecycle session/revision; run the replacement guard when required. | none unless authorized |
| aggregate commit | TARGET REQUIREMENT | One compare-and-swap/equivalent transition installs content, path, format, root session identity, revision `0`, route, and matching baseline. | one observable commit |
| feedback/focus | TARGET REQUIREMENT | Emit one typed result and route focus through the shared application owner. | no project-content mutation |

**TARGET REQUIREMENT.** All file reads, archive operations, hashes, image decodes,
schema migrations, normalization, and restore construction finish before commit
starts. Cancellation, invalid content, a stale compare-and-swap, declined guard,
or apply precondition failure preserves the complete prior lifecycle/editor
aggregate.

**TARGET REQUIREMENT.** The normalized project and the Disc/Case restore
candidate must derive from one accepted hydrated object. The implementation may
not validate one object but restore a separately reparsed or partially hydrated
object.

**TARGET REQUIREMENT.** Pure decoder and dormant staging integration may land
before package writing, but production Open filters, sniff dispatch, and session
adoption must not expose `.sbls` package Open until lifecycle-owned package Save
and Save As are enabled in the same releasable slice. This prevents the current
legacy JSON Save adapter from serializing a package-opened session back over a
package path. No temporary callback may bypass that activation gate.

**CURRENT FACT.** Production Open now implements native recognition followed by
native-owned package read/decode composition and returns hydrated JSON bytes only.
The strict TypeScript port validates the complete file/package failure DTO,
enforces the exact 671,096,832-byte static hydrated-response cap, and creates a
view over the raw response.
`stageProjectPackageOpen` performs fatal UTF-8 decoding and then delegates to the
same parse/migrate/normalize/route/restore/candidate-capture owner as legacy
Open. `stageAppProjectOpen` exposes `.sbls` and `.json`, dispatches to this entry
only after package recognition, and leaves path/format/route/baseline adoption
to the existing lifecycle compare-and-swap commit.

## 13. Save/Save As snapshot and baseline integration

**TARGET REQUIREMENT.** Save and Save As use the lifecycle owner and the exact
sequence below:

1. Authorize the command and capture session ID, revision `R`, current path/format, and one immutable normalized persistable snapshot.
2. Resolve whether ordinary Save is eligible: an adopted `sbls-package-v1` session with an eligible `.sbls` path. Otherwise enter Save As.
3. If Save As is needed, select and validate an eligible destination without adopting it.
4. Traverse and validate every required asset from the snapshot; build an immutable projection, asset set, bindings, manifest, and full archive byte plan.
5. Recheck the relevant lifecycle/busy authorization and atomically commit the exact archive bytes.
6. Only after the successful documented atomic commit boundary, adopt the destination and `sbls-package-v1` format if needed, and set the clean baseline to the exact snapshot written at revision `R`.
7. If current content advanced to `R+1` or later, preserve those edits and derive dirty against the written baseline; never mark newer unequal content clean.
8. Emit one shared result/feedback outcome and restore or move focus through the lifecycle workflow owner.

### Save behavior matrix

| Session state | Claim | Save | Save As |
| --- | --- | --- | --- |
| pathless new Disc/Case | TARGET REQUIREMENT | Routes to Save As | Prompts for eligible `.sbls`; adopts only after commit |
| package format + eligible path | CURRENT FACT / TARGET REQUIREMENT | Writes current path without dialog; an already-exact baseline adoption no-op is still a successful Save | Prompts for another eligible `.sbls` |
| package format + wrong-suffix path | TARGET REQUIREMENT | Routes to Save As | Prompts for eligible `.sbls` |
| legacy JSON format | TARGET REQUIREMENT | Routes to conversion Save As | Prompts for an eligible `.sbls` that is not the active legacy source; never overwrites that source |
| no active project | TARGET REQUIREMENT | Unavailable/safely rejected by lifecycle capability | Unavailable/safely rejected |
| busy/conflicting modal | TARGET REQUIREMENT | Central capability/busy policy disables or rejects; no local bypass | Same |
| encode/asset/limit/dialog/write failure | TARGET REQUIREMENT | The Save operation never mutates or rolls back live content/revision; preserve the latest content and revision, and leave Save-owned path, format, baseline, dirty derivation, and previous destination bytes unchanged | Same; do not adopt candidate path |

**TARGET REQUIREMENT.** No live React reads occur after the snapshot boundary.
No package buffer, projection, or manifest becomes a clean baseline. Package
encoding cannot itself emit success or update session state.

**TARGET REQUIREMENT.** The lifecycle owner must construct and validate the
complete post-write adoption transition before invoking the native writer. The
exclusive Save commit scope prevents session replacement between the final
same-session authorization, filesystem commit, and adoption; later content edits
within that same session may still advance beyond `R`. After the native commit
returns success, adoption is one synchronous, total, non-throwing lifecycle
transition that preserves the current content/revision, adopts path/format when
required, and installs the snapshot-at-`R` baseline. It performs no parsing,
I/O, resource acquisition, adapter callback, validation, or other externally
fallible work; ordinary immutable state construction remains internal to the
total transition. If the transition cannot be proven applicable before the
write, the writer is not invoked and the command returns
`project.commit-failed`. A design with a normal failure branch
after destination bytes commit is nonconforming.

## 14. Atomic binary persistence boundary

### Current and target boundary

| Concern | Claim | Current | Target requirement |
| --- | --- | --- | --- |
| project read IPC | CURRENT FACT | `recognize_project_file_format` accepts a bounded path header plus an empty raw request and returns only a strict format DTO; `read_binary_project_file` remains a dormant generic raw response; `decode_project_package_file` reuses the bounded validation/read seam, decodes natively, and returns hydrated JSON bytes only; legacy `read_project_file` remains UTF-8 text | Production Open consumes recognition and the focused package port; raw package bytes never enter the WebView or pass through `read_to_string` |
| project write IPC | CURRENT FACT | `write_binary_project_file` remains a dormant generic raw-byte port and legacy `write_project_file` is unchanged. Production package Save instead sends one bounded `SBLSPSV2` raw request to `encode_and_write_project_package_file`; the command encodes natively, returns no package bytes, and reports only structured success/failure. | Preserve the focused package command; do not route package output through the generic port or WebView. |
| native atomic primitive | CURRENT FACT | Both project-write commands delegate byte slices to `project_file::write`, preserving adjacent-temp atomic replacement and exposing typed phase accessors | Continue reusing it without weakening any create/write/flush/sync/close/replace/cleanup invariant |
| PNG write command | CURRENT FACT / TARGET REQUIREMENT | `write_export_png` accepts the dedicated raw PNG frame and delegates to the shared atomic writer | Package Save must not call it; PNG format and destination behavior stay unchanged |
| package semantics | CURRENT FACT / TARGET REQUIREMENT | `sbls-package-codec` owns manifest, registry, projection/hydration, budgets, compatibility, and typed package results; native adapters compose bounded read/borrowed decode/moved hydrated output for production Open and borrowed encode/owned package output/atomic write for production Save. | Native filesystem and IPC code must not acquire editor, schema, replacement, or lifecycle decisions; the focused native recognizer owns only byte classification. |

**CURRENT FACT / TARGET REQUIREMENT.** The binary project writer retains the #312 invariants:
exclusive adjacent temporary creation with bounded collisions, exact byte write,
flush, file synchronization, close, one same-volume namespace replacement,
Windows `MoveFileExW` replace-existing plus write-through flags, Unix
same-filesystem rename, no copy/delete fallback, previous-destination
preservation on every returned precommit/commit failure, and cleanup restricted
to the writer-owned temporary file.

**TARGET REQUIREMENT.** Package encoding/finalization completes before invoking
the atomic writer. Native success means the exact archive bytes reached the
successful documented atomic commit boundary. As in the lifecycle contract,
file synchronization and same-volume namespace replacement do not claim
parent-directory synchronization or absolute power-loss durability. Structured
IPC must preserve stable
`project.atomic-write.*` codes and safe causes; frontend code must not parse a
display string.

**CURRENT FACT / TARGET REQUIREMENT.** Byte transport enforces the section 9 raw
archive cap and must preserve the other section 9 budgets when package
integration is added. It does so without
avoidable duplicate full-archive copies. Base64 transport or JSON arrays of byte
numbers are prohibited. A non-raw Tauri fallback body is rejected rather than
accepted as an array of numbers.

**CURRENT FACT.** The package-domain slice is Rust-owned and uses a direct strict
ZIP32 parser/writer rather than delegating policy to a generic ZIP library. The
production Tauri command reads through the existing bounded file owner, borrows the
owned archive `Vec` into the codec, moves the codec-owned hydrated JSON `Vec`
into `ipc::Response`, and drops package metadata natively. No semantic/security
invariant moves into TypeScript, Tauri, or filesystem code.

### Selected Tauri 2.11 binary transport

**CURRENT FACT.** The selected desktop transport is evidenced by the exact
locked `tauri 2.11.2` Rust source and installed `@tauri-apps/api 2.11.0`
JavaScript source. JavaScript `invoke` accepts top-level `Uint8Array` or
`ArrayBuffer` payloads and `InvokeOptions.headers`; Tauri classifies those
top-level views as `application/octet-stream`. Rust exposes the already-owned
request bytes as borrowed `InvokeBody::Raw(Vec<u8>)` through `ipc::Request`.
`ipc::Response::new(Vec<u8>)` moves a successful read buffer into a raw response,
whose custom-protocol response is `application/octet-stream`; the JavaScript
bridge resolves it through `response.arrayBuffer()`. A command returning
`Result<Response, ProjectFileCommandFailure>` and the package command's untagged
file/package failure union therefore have a raw success path and a separately
JSON-serialized structured rejection path.

**CURRENT FACT.** The exactly-one path value is transported in
`x-sbls-project-path-v1`. The frontend encodes UTF-8 bytes canonically: ASCII
letters, digits, `-`, `.`, `_`, and `~` remain literal and every other byte is
uppercase percent-encoded. Both decoded UTF-8 and encoded header limits are
4,096 bytes; the encoded limit is the effective bound for non-ASCII-heavy
paths. Empty paths, NUL, unpaired JavaScript surrogates, malformed or lowercase
escapes, encoded unreserved bytes, non-UTF-8, oversized values, missing values,
and duplicate native headers are rejected deterministically. Spaces, Unicode,
punctuation, forward slashes, drive separators, and Windows backslashes round
trip. JavaScript paths are Unicode strings, so non-Unicode native paths are not
representable through this frontend boundary. Platform-invalid decoded paths
remain ordinary structured filesystem failures rather than being normalized or
rewritten by the adapter.

**CURRENT FACT.** Read validates an empty raw body, opens without text decoding,
uses metadata only for early over-limit rejection, fallibly reserves checked
capacity, reads through a 64 KiB stack scratch buffer, retries `Interrupted`,
and observes cap + 1. Exact 268,435,456-byte input and empty input are admitted;
the first observed byte above the cap returns `project.file-too-large`, and no
partial buffer escapes any error. Write validates the already-materialized raw
body at the frontend and native adapter, rejects cap + 1 before decoding the
path or creating a temporary file, and borrows the request slice into the #312
writer. Returned buffers and paths are operation-owned; no global byte buffer,
token registry, or shared mutable path state exists.

**CURRENT FACT.** Successful write returns `{ "status": "success" }`. Rejection
uses `{ status: "failure", code, recoverable, message, cause? }`. Safe causes
contain a stable category and operation, optional numeric platform code, and
optional safe secondary cleanup causes. The registry contains
`project.file-too-large`, `project.read-failed`, `project.write-failed`, and all
eight exact `project.atomic-write.*` phase codes. No path, payload, raw OS error
text, or parsed display string crosses the command boundary. The TypeScript
guard verifies the closed code/message/recoverability combinations and
preserves known structured objects without `String(error)` parsing.

**CURRENT FACT.** Package rejection uses the same top-level shape and requires
exactly `{ stage }` as its cause. The 27-code registry, safe messages, four
non-recoverable compatibility/collision codes, and nine stages are derived from
the codec failure owner. The TypeScript package guard rejects unknown codes,
message/recoverability drift, unknown stages, missing fields, and additional
path/source/raw-error fields before a failure can reach staging.

### Save capacity and versioned input framing

The `SBLSPSV2` request separates registered image strings from metadata; it does
not change package v1. The complete limit matrix, V1 compatibility behavior,
framing rules, executed regression fixtures, and remaining native measurement
gates are in [Project package save capacity](PROJECT_PACKAGE_SAVE_CAPACITY.md).

### Ownership and copy analysis

| Stage | Claim | Source-level ownership/copy result |
| --- | --- | --- |
| immutable save snapshot | CURRENT FACT | The lifecycle owner validates, JSON-normalizes, deep-clones, and freezes one complete current Disc/Case aggregate. That application-controlled snapshot `R` is the sole source for projection, asset decisions, and the later baseline. After commit, baseline `R` is adopted against the lifecycle store's latest current project without a second editor capture; an in-flight `R+1` therefore remains current and dirty. |
| JavaScript serialization | CURRENT FACT | The closed owner walk supplies registered leaf paths. `JSON.stringify` creates capture-plan and metadata strings while a path-aware replacer omits registered assets; it never creates a full hydrated-project string. Identical data URLs share an operation-local pool reference. After preflight, one final `Uint8Array` receives plan, metadata, and unique data-URL spans through `TextEncoder.encodeInto`. There is no intermediate full byte array, package base64 wrapper, JSON byte array, or package output buffer in TypeScript. |
| JavaScript/Tauri request preparation | CURRENT FACT | Pinned Tauri passes the one top-level request view as the fetch/custom-protocol body. The WebView/framework may copy while materializing the request; that full request copy is framework-controlled and occurs before the Rust handler can reject an oversized hostile renderer request. Frontend preflight prevents this for cooperative calls. No zero-copy IPC claim is made. |
| Rust encode request | CURRENT FACT | Tauri owns one request `Vec<u8>` before dispatch. V2 framing lends metadata JSON and unique data-URL spans; bounded DTO/owner tables contain references to the payloads. The codec parses only metadata, then resolves each project-owned capture to one borrowed payload and uses the existing raster/staging pipeline. V1 compatibility continues to lend its original hydrated JSON span. No second complete request buffer is created. |
| asset validation and package encode | CURRENT FACT | Codec-owned decoded/validation scratch, retained exact encoded assets, projection/manifest graphs, and the growing ZIP output follow the package and phase budgets in sections 9 and 13. Accepted encoded asset bytes are preserved, identical bytes deduplicate, validation is sequential, and operation-owned allocations release on success or failure. This is not zero-copy package encoding. |
| package output and atomic writer | CURRENT FACT | The codec returns one complete owned package `Vec<u8>` to the native command. The command lends that same slice directly to the existing atomic writer; it does not clone it, return it, or store it globally. The writer streams/copies the slice into one adjacent temporary file, flushes/synchronizes/closes it, runs the legacy-identity guard, and commits by namespace replacement. The package vector drops immediately after writer success or failure; filesystem/kernel buffers are platform-owned. |
| package-write response | CURRENT FACT | Only the small structured `{status:"success"}` or an exact safe failure DTO crosses back to TypeScript. Package bytes, manifest, projection, bindings, asset IDs, paths, and raw errors never cross the response boundary. |
| generic raw binary write | CURRENT FACT | The separate dormant binary wrapper still passes its caller's `Uint8Array` directly without `Array.from`, spread, base64, text decoding, or JSON serialization. It is not the package Save owner. |
| native read | CURRENT FACT | The bounded reader owns one fallibly grown result `Vec<u8>` plus a fixed 64 KiB stack scratch buffer. The scratch chunk is copied once into the result. No complete oversized file is retained. |
| native package decode | CURRENT FACT | The package command owns the reader result and lends only `&[u8]` to `decode_project_package`; it does not clone or serialize the archive for the WebView. On success, codec metadata is dropped and the hydrated JSON `Vec<u8>` is moved out of `DecodedProjectPackage`. |
| Rust response | CURRENT FACT | `Response::new` moves the result `Vec<u8>` into Tauri's raw response type. Tauri and the platform WebView may copy it while constructing/delivering the octet-stream response. |
| wrapper read result | CURRENT FACT | The custom-protocol bridge creates an `ArrayBuffer`; each binary/package wrapper creates a fresh `Uint8Array` view over that buffer, not another full byte copy. The package view contains hydrated JSON, never ZIP, manifest, or bindings. No native mutable buffer is retained or aliased after response delivery. |
| measurement boundary | CURRENT FACT | The application-controlled full-value copies above are source- and focused-test-proven. No real WebView IPC benchmark, cross-process copy count, or RSS measurement was run. Raw IPC and package encoding are not described as zero-copy, and neither codec 512 MiB phase ledger is described as a whole-process cap. |

**CURRENT FACT / FUTURE EXTENSION.** A bounded resource/handle protocol was not
selected: one request has deterministic lifetime and avoids cleanup, token,
concurrency, and unbounded-registry risks. Native-owned read/decode composition
is implemented and avoids returning the archive through the WebView.
Native-owned encode/write is also implemented and keeps package output native.
Neither adapter may expose
paths to the codec or move lifecycle, schema, asset ownership, format
recognition, replacement, or Save decisions into Rust.

**CURRENT FACT.** Pinned Tauri documents raw `InvokeBody` as unsupported on
Android but supports the selected custom-protocol route on the desktop targets
used here: Windows WebView2, macOS WKWebView, and Linux WebKitGTK. Its
postMessage fallback would JSON-serialize a nested typed array, so both commands
reject the resulting non-raw body instead of degrading to a forbidden byte
array. Windows x64 compilation and focused native tests are executed. macOS and
Linux compatibility is source-reviewed against the same Tauri API but not
runtime-executed in this checkpoint. The application manifest retains its
declared Rust `1.77.2` minimum. The application now has a local path dependency
on the codec and the workspace lockfile records that composition; no codec pin
or external dependency version changed. The adapter and workspace pass on the
active Rust `1.95.0` toolchain. A
supplemental locked workspace check with installed Rust/Cargo `1.77.2` stops
before app compilation because the pre-existing locked `serde_spanned 1.1.1`
manifest requires Cargo's edition-2024 support; strict current-toolchain Clippy
also identifies two untouched `official_site.rs` APIs stabilized in Rust 1.84.
The package-only `241/241` suite still passes under Rust `1.77.2`. Therefore
this checkpoint makes no new whole-application 1.77.2 compatibility claim.

## 15. Versioning, compatibility, and migration order

### Version authority matrix

| Version | Claim | Owner | V1 behavior |
| --- | --- | --- | --- |
| `packageVersion` | TARGET REQUIREMENT | This contract/package decoder | Exact integer `1`; any other value is `project.package.version-unsupported`. It is not derived from PR number or app semver. |
| `projectSchemaVersion` | TARGET REQUIREMENT | Project-file schema/migration owner | Must agree between manifest and hydrated project. Current or explicitly supported older versions proceed; unsupported future versions fail. |
| `createdBy.version` | TARGET REQUIREMENT | Build/application metadata | Diagnostic only; it neither authorizes nor rejects a package. |
| built-in compatibility identity | TARGET REQUIREMENT | Versioned app-asset compatibility registry | Keyed at least by supported project schema plus exact owner/discriminator; guarantees equivalent reconstructible bytes or prevents omission. |

### Compatibility decision matrix

| Input | Claim | Required behavior |
| --- | --- | --- |
| package v1 + current schema | TARGET REQUIREMENT | Validate package, hydrate, parse/normalize, stage, then lifecycle commit. |
| package v1 + supported older schema | TARGET REQUIREMENT | Validate/hydrate under that schema's approved binding/asset registry, then run existing schema migration and normalization. |
| package v1 + unsupported future schema | TARGET REQUIREMENT | Reject `project.schema.unsupported`; do not guess or partially restore. |
| unknown package version | TARGET REQUIREMENT | Reject before interpreting its manifest/project semantics. |
| safety-eligible legacy schemas `0.2.0` and `0.3.0` | TARGET REQUIREMENT | Preserve current legacy import behavior and migrate purely to `0.4.0` after section 10's bounded duplicate-key, resource, asset, and network-inertness gate. |
| legacy schema `0.1.0` | TARGET REQUIREMENT | Preserve the explicit `0.1.0 -> 0.2.0 -> 0.3.0 -> 0.4.0` migration chain; later Save converts through Save As to package v1. |
| package made by another app version | TARGET REQUIREMENT | Ignore creating version for gating; use package and project schema versions only. |
| unknown manifest field in v1 | TARGET REQUIREMENT | Reject; additive fields require a future package-version contract. |
| unsupported required future feature | TARGET REQUIREMENT | Reject with the version/manifest/schema-specific typed code; never ignore required semantics. |

**TARGET REQUIREMENT.** Load order is container recognition and v1 validation,
projection hydration under the declared supported schema, then project-schema
migration and normalization. Container migration and project-schema migration
are separate operations; v1 defines no container migration.

**TARGET REQUIREMENT.** A v1 re-save preserves normalized semantic content and
exact accepted asset bytes, not original ZIP order, compression bytes, comments,
timestamps, source data-URL spelling, or manifest formatting. Project digest is
always over exact emitted projection bytes, and asset identity is always over
exact uncompressed asset bytes.

## 16. Privacy/provenance/legal rules

| Rule | Claim | Required behavior |
| --- | --- | --- |
| native paths | TARGET REQUIREMENT | No absolute path, cache path, account directory, drive/UNC prefix, or original filename is written into archive metadata or package asset paths. Existing schema fields are sanitized through their current owner. |
| authentication | TARGET REQUIREMENT | No headers, cookies, tokens, credentials, Steam account IDs, or request state. |
| provenance labels | TARGET REQUIREMENT | Preserve only bounded sanitized labels already accepted by the project schema/owner; labels never determine asset paths. |
| provenance URLs | TARGET REQUIREMENT | Preserve only existing owner-approved sanitized HTTP(S) provenance. They are inert information: package/legacy Open and automatic post-commit rendering never bind or fetch them. |
| candidate data | TARGET REQUIREMENT | Do not bundle unaccepted search, Steam, screenshot, or web candidates merely because metadata can locate them. Any retained selected-game URL catalog is restored network-inert and becomes fetchable only after explicit user selection through its owner. |
| network | TARGET REQUIREMENT | Package Open and automatic restoration/rendering perform no network request. Valid package preview/export uses hydrated bytes or qualified built-ins and does not require one. |
| embedded image metadata | TARGET REQUIREMENT | V1 preserves accepted raster bytes exactly and therefore may preserve EXIF/XMP, ICC profiles, comments, thumbnails, GPS, author/device data, or filenames already embedded in those bytes. The encoder adds none, but v1 does not claim to scrub them; user-facing package guidance must disclose this privacy boundary. |
| third-party rights | TARGET REQUIREMENT | Packaging user-accepted bytes does not change ownership, trademark, copyright, or licensing status. The application makes no new redistribution-rights claim. |
| product role | TARGET REQUIREMENT | `.sbls` is a user project container, not an official artwork catalog, marketplace, redistribution channel, or asset exchange format. |

**TARGET REQUIREMENT.** ZIP-owned host metadata is normalized as section 5
specifies so the container itself adds no user names, machine names, source
timestamps, native permissions, or original filenames. This does not erase
metadata already inside exact preserved asset bytes. Diagnostic logs may retain
safe operation correlation data but must not put private paths or raw
parser/filesystem exceptions into user copy or package-owned metadata.

## 17. Stable failure taxonomy

**TARGET REQUIREMENT.** Package commands return typed status, stable code, safe
user copy, and an optional safe diagnostic cause. Raw archive, JSON, decoder, or
filesystem exception text is never user copy. Cancellation has status
`cancelled`, not `failure`.

**TARGET REQUIREMENT.** `recoverable: true` means the application/session remains
usable and the workflow may offer retry, another file/destination, or a
content-correction action; it does not promise that the unchanged artifact will
succeed. `false` suppresses an unchanged retry until a compatible application,
registry, or implementation correction exists. Every mapping below supplies the
literal boolean required by `ApplicationCommandError`.

### Shared lifecycle pass-through mappings

**TARGET REQUIREMENT.** Package adapters preserve these established application
codes rather than inventing package-local aliases. A lower-level native detail
may be retained only as the safe structured `cause` of the application code.

| Condition/stage | Stable code | Recoverable | Mapping and preservation rule |
| --- | --- | --- | --- |
| Open/Save As dialog port throws | `dialog.project-file-failed` | `true` | Preserve session and destination; retry may reopen the chooser. |
| Dialog returns a non-null value that is not one valid path | `dialog.project-file-invalid-selection` | `true` | Preserve session; do not read or write. |
| Bounded raw-byte project read fails | `project.read-failed` | `true` | Preserve session. Native binary-read detail is a cause, never a replacement public code. |
| Legacy candidate is malformed JSON | `project.parse-failed` | `true` | Preserve session; do not enter migration or restore. |
| Project-kind route resolution fails | `project.route-failed` | `true` | Preserve session; discard the staged candidate. |
| Disc restore staging fails | `project.disc-restore-failed` | `true` | Preserve session; apply no partial Disc state. |
| Case restore staging fails | `project.case-restore-failed` | `true` | Preserve session; apply no partial Case state. |
| Legacy Disc background inspection fails during staging | `project.background-image-resolution-failed` | `true` | Preserve session. Keep the current shared code during migration; package assets must already have completed bounded image validation and cannot introduce a late decoder dependency. |
| Immutable staged-candidate capture fails | `project.staging-capture-failed` | `true` | Preserve session; discard all isolated staged state before lifecycle authorization. |
| Immutable Save snapshot capture fails | `project.snapshot-failed` | `true` | Do not encode or invoke the writer. |
| Open lifecycle compare-and-swap is stale | `project.open-stale-state` | `true` | Preserve the latest aggregate; discard the staged candidate and allow a fresh Open. |
| Open aggregate commit throws | `project.open-commit-failed` | `true` | Preserve the prior aggregate; no staged editor setters run. |
| Open aggregate commit returns a non-committed, non-stale result | `project.open-commit-not-applied` | `true` | Preserve the prior aggregate and report the unexpected non-application. |
| Save cannot construct/authorize its total adoption transition before write | `project.commit-failed` | `true` | Do not invoke the writer; preserve path, format, baseline, and destination. |
| Native write fails without a recognized structured atomic code | `project.write-failed` | `true` | Preserve prior destination/session; retain the lower-level cause. Recognized atomic codes below take precedence. |
| Truly unexpected application exception outside a named boundary | `application.unexpected` | `false` | Preserve state where possible and do not collapse a known package/lifecycle code into this fallback. |

### Package, compatibility, and persistence mappings

| Stable code | Status | Recoverable | Stage/category | Safe meaning and preservation/retry rule |
| --- | --- | --- | --- | --- |
| `project.file-too-large` | failure | `true` | pre-recognition read | Selected file exceeds the 256 MiB raw-file cap before its format can be trusted. Preserve session; no parser allocation. |
| `project.format.unsupported` | failure | `true` | recognition | File is neither a supported package nor legacy JSON. Preserve session; choose another file. |
| `project.legacy.resource-limit-exceeded` | failure | `true` | legacy preflight | Legacy JSON, asset-leaf, decoded-byte, image, or structural budget is exceeded. Preserve session; do not invoke the existing schema parser. |
| `project.legacy.asset-unsafe` | failure | `true` | legacy asset preflight | A legacy asset contains active/external SVG content or otherwise violates the closed legacy compatibility gate. Preserve session and identify the owner safely. |
| `project.restored-metadata-unsafe` | failure | `true` | shared pre-restore safety | Package or legacy provenance/candidate metadata violates its owner policy or could trigger automatic external access. Preserve session; no URL is bound or fetched. |
| `project.package.version-unsupported` | failure | `false` | manifest/version | Package version is not 1. Preserve session; a compatible future application is required for that package. |
| `project.package.archive-too-large` | failure | `true` | ZIP structure | Recognized package structure declares or spans archive data beyond the v1 archive cap. Preserve session; do not decompress entries. |
| `project.package.resource-limit-exceeded` | failure | `true` | parse/decode/encode | A declared or observed count, byte, ratio, JSON, hydration, structural-record, frame, pixel, sample, metadata, decoder-work, or concurrency limit was exceeded. Preserve session/destination. |
| `project.package.archive-invalid` | failure | `true` | ZIP structure | ZIP header/offset/flag/method/profile or manifest-entry CRC is invalid. Project and asset entry CRC failures use their specialized digest-mismatch codes. Preserve session. |
| `project.package.entry-path-invalid` | failure | `true` | ZIP names | Entry path/type is forbidden, colliding, duplicate, or out of profile. Preserve session. |
| `project.package.manifest-invalid` | failure | `true` | manifest | A recognized v1 manifest has malformed, missing-required, duplicate-key, unknown-field, unsorted, or internally inconsistent non-specialized data. Preserve session. |
| `project.package.project-missing` | failure | `true` | projection | Exactly one permitted `project.json` is not present. Preserve session. |
| `project.package.project-digest-mismatch` | failure | `true` | projection self-consistency | Project length, CRC, or SHA-256 does not match. Preserve session. |
| `project.package.asset-missing` | failure | `true` | asset graph | Referenced asset/entry/record is absent or an entry is unreferenced. Preserve session. |
| `project.package.asset-digest-mismatch` | failure | `true` | asset self-consistency | Asset length, CRC, ID, path digest, or SHA-256 does not match exact bytes. Preserve session. |
| `project.package.asset-hash-collision` | failure | `false` | asset identity | Two captured byte sequences share a SHA-256 value but differ in length or exact bytes. Abort deterministically; never merge or write them. |
| `project.package.asset-type-invalid` | failure | `true` | asset validation | MIME, extension, signature, or decoded structure disagrees. Preserve session. |
| `project.package.asset-type-unsupported` | failure | `true` | capture/decode | Required payload is a type outside the v1 raster allowlist. Save/Open does not transcode it; replace it with an accepted raster. |
| `project.package.asset-jpeg-profile-unsupported` | failure | `true` | JPEG profile validation | Structurally well-formed JPEG uses a coding mode, precision, component model, or sampling layout outside the closed JPEG v1 subprofile. Preserve session/destination and exact bytes; replace the asset or re-encode it externally to the accepted profile. |
| `project.package.asset-bmp-profile-unsupported` | failure | `true` | BMP profile validation | Structurally well-formed BMP uses a DIB/header, orientation, pixel encoding, or canonical-file form outside the closed BMP v1 subprofile. Preserve session/destination and exact bytes; replace the asset or re-encode it externally to the accepted profile. |
| `project.package.asset-dimensions-invalid` | failure | `true` | asset validation | Width/height/frame/pixel metadata is invalid or disagrees with decoded bytes. Preserve session. |
| `project.package.binding-invalid` | failure | `true` | binding | Pointer syntax/path/placeholder/asset reference is invalid or outside registry. Preserve session. |
| `project.package.binding-conflict` | failure | `true` | binding | Multiple bindings target one pointer or otherwise disagree. Preserve session. |
| `project.package.binding-unresolved` | failure | `true` | hydration | Required asset/placeholder/reference remains unresolved. Schema parser is not invoked. |
| `project.package.built-in-unavailable` | failure | `false` | Open hydration | A package omitted a qualified built-in for which this application has no exact frozen compatibility-registry match. Never substitute; a compatible registry/application is required. |
| `project.package.built-in-capture-required` | failure | `true` | Save capture | The current owner has no frozen omission mapping and cannot truthfully accept a bound copy of the app-owned bytes. Do not write; the workflow may offer replacement with an accepted owned raster. |
| `project.package.hydrated-json-invalid` | failure | `true` | hydration/project parse | Projection or hydrated object cannot enter the schema pipeline as bounded JSON. Preserve session. |
| `project.schema.unsupported` | failure | `false` | project version | Manifest and projection agree on a schema with no supported parser/registry/migration. Preserve session; a compatible application is required. |
| `project.validation-failed` | failure | `true` | project validation | A syntactically valid current-schema hydrated or legacy object fails the existing field/schema validator. Preserve session. |
| `project.migration-failed` | failure | `true` | project migration | A declared supported migration could not produce a valid normalized candidate. Preserve session. |
| `project.package.asset-capture-failed` | failure | `true` | Save staging | Required owned bytes are missing, external-only, unreadable, or not safely reconstructible. Writer is not invoked. |
| `project.package.encode-failed` | failure | `true` | Save staging | Complete archive could not be built/validated. Writer is not invoked. |
| `project.package.destination-extension-invalid` | failure | `true` | Save As validation | Selected destination does not end in `.sbls`; do not alter/adopt it and allow retry. |
| `project.legacy-conversion.destination-conflicts-source` | failure | `true` | Save As validation/native commit guard | Candidate equals, aliases, or cannot be proven distinct from the active legacy source. Do not invoke/complete replacement; retain source and allow another destination. |
| `project.atomic-write.validate-destination` | failure | `true` | native write | Destination is invalid; preserve session and prior destination. |
| `project.atomic-write.create-temporary` | failure | `true` | native write | Owned adjacent temporary file could not be created; prior destination preserved. |
| `project.atomic-write.collision-exhausted` | failure | `true` | native write | Bounded temporary-name attempts were exhausted; prior destination preserved. |
| `project.atomic-write.write-temporary` | failure | `true` | native write | Exact bytes could not be written; prior destination preserved and owned temp cleaned when safe. |
| `project.atomic-write.flush-temporary` | failure | `true` | native write | Temporary data could not be flushed; prior destination preserved. |
| `project.atomic-write.sync-temporary` | failure | `true` | native write | Declared file synchronization failed; prior destination preserved. |
| `project.atomic-write.close-temporary` | failure | `true` | native write | Temporary file could not be closed before commit; prior destination preserved. |
| `project.atomic-write.replace-destination` | failure | `true` | native commit | Single namespace replacement failed; prior destination remains the authoritative file. |
| `project.legacy-conversion.failed` | failure | `true` | conversion orchestration | Conversion could not complete for a safely wrapped orchestration reason not covered by a more specific code; retain legacy session/source. |

### Deterministic validation precedence

**TARGET REQUIREMENT.** Validation reports the first failure in the normative
stage order from section 9. Within one stage or one record, the leftmost
applicable rule below wins. Budget enforcement happens before allocating or
retaining the over-limit value and therefore takes precedence at the stage where
the limit is observed.

| Scope | Within-stage precedence and exact mapping |
| --- | --- |
| raw input and recognition | dialog/read pass-through code, then `project.file-too-large`, then `project.format.unsupported`; a recognized package never falls back to legacy parsing. |
| ZIP end/central envelope | `project.package.archive-too-large` when a declared or planned compressed archive span/overall ZIP range exceeds 268,435,456 bytes; then `project.package.resource-limit-exceeded` for any other numeric envelope budget; then `project.package.archive-invalid` for headers, offsets, disk/ZIP64/encryption/flag/method/profile faults, overlap, gaps, or out-of-range spans. |
| ZIP safe inventory and entry content | `project.package.resource-limit-exceeded` for entry-count/name-length or observed stream budgets; then `project.package.entry-path-invalid` for raw/normalized name, duplicate-name, or forbidden entry-type faults. After safe inventory, a manifest-entry CRC/stream fault is `project.package.archive-invalid`; project-entry CRC is `project.package.project-digest-mismatch`; asset-entry CRC is `project.package.asset-digest-mismatch`. |
| manifest identity and shape | bounded-JSON excess is `project.package.resource-limit-exceeded`; then `project.format.unsupported`; then `project.package.version-unsupported`; then `project.package.manifest-invalid` for closed-object shape, required/unknown fields, duplicate keys, and ordering. A manifest asset `byteLength` or dimension over budget is `project.package.resource-limit-exceeded`; a well-formed but unsupported MIME is `project.package.asset-type-unsupported`; malformed or disagreeing MIME/extension is `project.package.asset-type-invalid`; a noninteger, zero, or internally disagreeing dimension is `project.package.asset-dimensions-invalid`; inconsistent ID/SHA/path digest is `project.package.asset-digest-mismatch`. These specialized conditions are never collapsed into `project.package.manifest-invalid`. |
| project entry and schema gate | `project.package.project-missing`; then `project.package.resource-limit-exceeded`; then `project.package.project-digest-mismatch` for length, project-entry CRC, or SHA; then `project.package.hydrated-json-invalid` for bounded projection JSON syntax/shape; then manifest/projection version disagreement is `project.package.manifest-invalid`; then an agreed unsupported schema is `project.schema.unsupported` before any schema-specific binding traversal. |
| asset records and bytes | `project.package.resource-limit-exceeded`; then `project.package.asset-missing` for absent referenced entry/record or any unreferenced asset; then `project.package.asset-digest-mismatch` for length, asset-entry CRC, ID/path digest, or SHA; then `project.package.asset-type-unsupported` for a non-allowlisted family; then `project.package.asset-type-invalid` for MIME/signature/extension disagreement or malformed accepted-family structure; then `project.package.asset-dimensions-invalid` for invalid or disagreeing dimensions; then the JPEG/BMP profile-specific code for a structurally valid accepted-family image outside only its finalized v1 subprofile. Encoder-only unequal-byte digest collision is `project.package.asset-hash-collision` before deduplication. Native allocation denial, working-memory exhaustion, or validator-concurrency rejection remains the stage-appropriate resource-limit code and never becomes a generic decoder error. |
| bindings and hydration | missing referenced asset remains `project.package.asset-missing`; then duplicate-pointer or multi-binding disagreement is `project.package.binding-conflict`; then syntax, forbidden/out-of-registry path, non-null placeholder, or invalid reference is `project.package.binding-invalid`; then missing Open-time built-in registry identity is `project.package.built-in-unavailable`; then any residual placeholder/reference is `project.package.binding-unresolved`; then hydrated aggregate-budget/shape failure is resource-limit or `project.package.hydrated-json-invalid`, respectively. Save-time missing built-in capture identity is `project.package.built-in-capture-required`. |
| shared schema and restore | `project.schema.unsupported`; then `project.migration-failed` for a declared supported older-schema migration; then `project.validation-failed` for current-schema field validation; then `project.route-failed`; then `project.restored-metadata-unsafe` before any URL-capable owner adapter runs; then `project.background-image-resolution-failed` for the current legacy Disc inspection path; then the project-kind-specific restore code; then `project.staging-capture-failed`. |
| lifecycle and persistence | the most specific package or atomic code wins; otherwise use the shared snapshot/read/write/commit pass-through code above. Stale Open CAS is `project.open-stale-state`; thrown and non-applied Open commits remain distinct. `application.unexpected` is last-resort only. |

**TARGET REQUIREMENT.** Record-local manifest asset validation in the manifest
row completes before later graph reachability checks. Once all records are
locally valid, binding-graph precedence is `project.package.asset-missing`, then
`project.package.binding-conflict`, then `project.package.binding-invalid`; a
later graph fault never masks an earlier condition in that order.

**TARGET REQUIREMENT.** A dismissed legacy-conversion Save As returns the shared
command result `{ status: 'cancelled', reason: 'file-dialog-dismissed' }`; it is
not assigned a failure code. More specific package or atomic codes take
precedence over `project.legacy-conversion.failed`. Cleanup failure may be
preserved as a secondary structured diagnostic but must not replace the primary
failure. A failure or cancellation emits no success feedback and never adopts a
path, format, or baseline.

## 18. Testable invariants and required implementation test layers

| Test layer | Claim | Required coverage |
| --- | --- | --- |
| package-domain codec/unit | TARGET REQUIREMENT | Disc and Case canonical round trips; exact hashes; identical-byte deduplication; unequal-byte separation; canonical paths/order/JSON; manifest rules; no unresolved placeholder at schema boundary; package metadata excluded from dirty comparison. |
| traversal registry | TARGET REQUIREMENT | Every Disc pointer; Case cover/tray/left/right pointers; deterministic arrays/maps; hidden/disabled/default assets included; every present-null or absent registered location receives an owner classification; only owner-confirmed absence, registry-qualified built-ins, and unaccepted candidates are omitted; test fails when a new asset field lacks an explicit registry decision. |
| MIME/image security | TARGET REQUIREMENT | Every allowed signature; aliases; exact bytes; malformed/polyglot/HTML/packaged-SVG rejection; passive legacy-SVG allowlist and active/external rejection; width/height/frame/pixel/sample/metadata/decoder-work bounds; at most one active asset decoder and aggregate working-allocation enforcement; decoder failure before lifecycle commit. |
| archive and allocation security | TARGET REQUIREMENT | Traversal, absolute/drive/UNC/backslash/control paths; normalized/case duplicates; symlinks/devices/directories; exact host/attribute/time metadata; encryption; multi-disk; ZIP64; unsupported compression; descriptors/extras/comments; extra/duplicate roots; malformed offsets/CRC/JSON; every byte/count/ratio/depth/string/array/object and hydrated fan-out budget. |
| binding/hydration | TARGET REQUIREMENT | Approved and forbidden pointers; exact-null placeholder; missing/conflicting/duplicate/unreferenced assets; digest/length/MIME/extension/dimension mismatch; canonical data URL; schema/version agreement. |
| compatibility | TARGET REQUIREMENT | `.json`/`.sbls.json` current fixtures; `0.1.0` migration; package v1/current schema; package v1/supported older schema hydrates then migrates; package/schema/version/field-validation failures remain distinct; conversion cancellation/failure preserves the legacy file and complete session; no new JSON writes. |
| lifecycle/Open integration | CURRENT FACT / TARGET REQUIREMENT | All package work finishes before mutation; normalized project and restore candidate share one source; cancellation/failure/stale authorization preserves the aggregate; successful Open uses the shared dirty-aware guard and installs exact path/format/root identity/revision `0`/route/baseline/complete Disc or Case state. Home Return/Resume and guarded native Close Window/Quit are source-connected. |
| lifecycle/Save integration | CURRENT FACT / TARGET REQUIREMENT | One snapshot supplies projection/assets/bindings/baseline; eligible Save has no dialog; pathless/legacy/wrong-suffix uses Save As; conversion rejects same-source/alias destinations at preflight and commit; cancellation/failure preserves the legacy file/session; write failure leaves live content/revision and Save-owned path/format/baseline unchanged; adoption occurs only after commit; `R+1` remains dirty; encoding failure never invokes writer. |
| Rust/native adapter | CURRENT FACT / TARGET REQUIREMENT | Focused tests cover bounded raw reads/writes, request framing and trailing/oversize rejection, safe errors, all atomic phase mappings, pre-commit cleanup, legacy same-file/hard-link/symlink/case/path aliases, deterministic commit-boundary race rejection, real minimal Disc/Case encode-write-decode, exact-byte deduplication, borrowed package input, native-owned package output, native package read/decode, every package failure mapping, concurrent request isolation, and command registration. Later native Tauri acceptance still covers real WebView transfer and platform dialogs. |
| application integration | TARGET REQUIREMENT | Typed results/feedback once; capability/busy/modal gating; retry/cancel; guard-nested Save; Home/editor path and format truth; restored provenance/candidate URLs remain network-inert until explicit owner action; no package transport state in project/history. |
| parity fixtures | CURRENT FACT / TARGET REQUIREMENT | The current `full-branding.sbls.json` remains a required legacy-Open fixture, but its percent-encoded SVG payloads are outside package v1 and conversion must reject them without mutation. A raster-v1-eligible fixture with the same full Disc feature coverage, plus a full Case fixture, must retain every v1-accepted asset and equivalent preview/export input state after package and legacy restore; current owner-specific hidden-state gaps are resolved or explicitly blocked before parity claim. |
| native Tauri manual acceptance | TARGET REQUIREMENT | Real native Open/Save/Save As dialogs, `.sbls` filters, wrong-suffix retry, legacy conversion, replacement preservation, and Windows/Linux filesystem behavior under `AGENTS.md`; browser-only evidence is insufficient. macOS joins this matrix only if it becomes a supported platform. |

**TARGET REQUIREMENT.** UI snapshots are not the principal codec strategy. Tests
compare normalized hydrated project state, exact asset bytes, package invariants,
lifecycle transitions, and preview/export inputs. Native/manual verification is
required for native Open/Save workflow acceptance; it is not evidence for or a
requirement of the pure package-domain codec or source-level application
composition tests.

**CURRENT FACT.** Focused Rust tests are colocated with the package modules and
the repository test runner invokes the package crate after its existing Node
test batches. The codec checkpoint includes independent ZIP mutation/build
fixtures, strict JSON/JCS fixtures, typed registry expansion, deterministic
exact public-facade round trips for a full current-schema Disc project and a
full all-four-surface Case project across all five raster families,
older-schema hydration without codec-owned migration, mutation isolation, and
an independently built valid Store package that matches the public writer and
passes the public reader. Raster-family fixtures, shared hostile-JSON ledger
boundary/rollback tests, native old-plus-replacement reallocation fault
injection, single-validator rejection, and cleanup/reuse checks exercise the
pure boundary only; they do not constitute production Open/Save or native Tauri
acceptance.

**CURRENT FACT.** The transport and composition suites cover the bounded
recognizer/reader/writer, structured file command, native package command,
application-handler registration, raw TypeScript ports, strict recognition and
package DTO registries, content dispatch, and shared mutation-free Disc/Case
staging. Compact injected limits exercise exact-boundary
behavior without committing 256 MiB fixtures; separate assertions pin the
production constant to exactly 268,435,456. The package staging tests cover
current and migrated Disc, representative full Disc and all-four-surface Case,
hydrated and disabled remembered assets, strict UTF-8, all 27 package failures,
existing file/schema taxonomy, immutability, lifecycle identity, and immediate
direct-Save eligibility. These remain source/native-adapter evidence, not real
WebView IPC or native package-workflow acceptance.

**CURRENT FACT.** At this checkpoint, the complete crate suite passes `241/241`
under Rust `1.77.2`; the focused raster module passes `23/23` and the focused
native boundary passes `7/7`. These counts describe the pure codec suite and are
not browser, Tauri, or user-visible package-support
evidence.

## 19. Issue/dependency mapping and bounded implementation sequence

### Implemented dependency decision

**CURRENT FACT.** The coherent package-domain implementation is Rust 2021 with
minimum Rust `1.77.2`. Dependencies are exact-pinned in the crate manifest and
locked in the existing Tauri workspace lockfile. The application/Tauri package
has one local path dependency on the codec member for production native decode
and encode/write adapters.

#### Evidence-based implementation decision matrix

| Decision axis | Claim | Selected v1 approach and evidence | Rejected/deferred alternative and tradeoff |
| --- | --- | --- | --- |
| package-domain owner | CURRENT FACT / TARGET REQUIREMENT | One Rust-owned package-domain crate owns the borrowed-input/owned-output byte API, archive policy, manifest, registry, raster gate, budgets, and failures. The Tauri application calls it from focused production read/decode and encode/write adapters; TypeScript receives hydrated JSON bytes and safe DTOs, not package policy or archive bytes. | A TypeScript/browser implementation or split TypeScript/Rust policy would duplicate security rules across runtimes and was not selected. |
| Rust/native boundary | CURRENT FACT / TARGET REQUIREMENT | Package, archive, JSON, hashing, registry, PNG/GIF/BMP, and orchestration logic are Rust. Exact-pinned libjpeg-turbo/libwebp C is the narrow Rust-consumed validation exception for JPEG/WebP. | An all-Rust JPEG/WebP route was not accepted because the audited candidates did not establish the required closed profiles, pre-allocation 512 MiB accounting, fatal containment, and deterministic cleanup without a materially broader decoder decision. Browser and system-codec substitution remain prohibited. |
| ZIP | CURRENT FACT / TARGET REQUIREMENT | Package-owned code writes deterministic Store-only ZIP32 and reads only the closed Store/Deflate ZIP32 profile while directly validating local/central records, spans, order, names, flags, methods, and forbidden structures. | A generic ZIP library was rejected as the policy owner because it would hide or normalize security-significant records. The tradeoff is maintaining a focused ZIP32 parser/writer and mutation suite. |
| SHA-256 | CURRENT FACT / TARGET REQUIREMENT | Exact-pinned `sha2 0.10.9` hashes project bytes, exact uncompressed asset bytes, and vendored build inputs. | Web Crypto, browser hashing, platform APIs, or non-cryptographic identity were rejected because the package owner must behave identically while runtime-disconnected. SHA-256 remains an identity/integrity check, not authenticity. |
| canonical JSON | CURRENT FACT / TARGET REQUIREMENT | A package-owned RFC 8785 writer plus exact-pinned `ryu-js 1.0.2` emits deterministic ECMAScript-compatible numbers and key ordering. | `JSON.stringify`, serde defaults, locale-sensitive formatting, and source-object insertion order are not package identity authorities. The tradeoff is a focused writer and independent canonical fixtures. |
| strict JSON | CURRENT FACT / TARGET REQUIREMENT | A package-owned bounded parser rejects duplicate keys, invalid UTF-8/escapes/numbers, excessive depth, excessive collections, and over-budget strings before manifest/projection use. | Browser `JSON.parse` and permissive/general-purpose parsing were rejected at the package security boundary because duplicate-key and resource policy must be observable and stable. |
| raster validation | CURRENT FACT / TARGET REQUIREMENT | Rust owns PNG/GIF/BMP structure checks and the JPEG/WebP pre-scan; pinned native shims complete JPEG/WebP decode validation. Accepted encoded bytes remain exact and are never transcoded. | Browser image decode, system codecs, MIME trust, and broader library profiles were rejected. Vendoring increases source/license/patch review cost but provides enforceable allocation and failure behavior. |
| Deflate | CURRENT FACT | `miniz_oxide 0.8.9` core APIs, without default features, decode raw ZIP Deflate and bounded PNG zlib streams into fallibly reserved package-owned output. `flate2 1.1.9` is build-only for verified source tarballs. | A runtime generic ZIP/Deflate stack and unbounded convenience decode were rejected. The selected route exposes exact consumption, termination, and output limits at the cost of lower-level adapter code. |
| allocation | CURRENT FACT / TARGET REQUIREMENT | Production allocations derived from caller/package data preflight checked bounds and use fallible reservation/copy/growth paths, including creator/captured-byte constructors, pointers, manifest writing, archive buffers, data URLs, and canonical output. Decoder JSON parsing additionally uses a distinct 536,870,912-byte live phase ledger for owned Store/Deflate entry buffers plus retained manifest/project graphs; it charges actual capacities, transient old-plus-replacement collection growth, and rolls outstanding receipts back after every success or failure. Native decoder allocation/free uses its separate 536,870,912-byte ledger, including payload, header overhead, external working bytes, and transient old-plus-replacement reallocation. | Infallible input-driven allocation, post-allocation accounting, codec-private untracked heaps, backing files, and environment-derived `JPEGMEM` limits are prohibited. Rust unwind containment is a last fallback, not an allocation strategy. The JSON and native ledgers bound their named phases; hydration/output and whole-process RSS remain separately analyzed rather than being silently charged to either ledger. |
| concurrency | CURRENT FACT / TARGET REQUIREMENT | A Rust nonblocking gate plus native process-wide lease/TLS owner permits one active native JPEG/WebP validator process-wide; `RasterBudget` separately admits one active raster validation per package operation. Busy/nested validation returns the stage-appropriate resource-limit failure and later operations recover after cleanup. | Parallel native validation was rejected because it would multiply peak working memory and weaken one-operation accounting. This deliberately trades decoder throughput for a provable ceiling. |
| Rust/native failure containment | CURRENT FACT / TARGET REQUIREMENT | Known typed failures pass through unchanged. Unexpected Rust encode unwind maps to `project.package.encode-failed` at encoding; unexpected decode unwind maps to `project.package.archive-invalid` at raw input. JPEG fatal jumps remain within one C frame; native abort/process termination is excluded. | Raw panics, uncaught `longjmp`, process termination, generic decoder errors, or allocator text crossing the public boundary are prohibited. Catching an unexpected Rust unwind is a last fallback, not normal control flow. |
| browser and Tauri IPC | CURRENT FACT / TARGET REQUIREMENT | Production recognition/read/decode uses a 4 KiB canonical path header, empty raw request, a strict two-value recognition DTO, raw hydrated `ipc::Response`, structured errors, and the exact 268,435,456-byte raw cap. Production encode/write uses one `SBLSPSV2` raw request containing a 2 MiB-capped capture-plan JSON, 16 MiB-capped metadata JSON, and a deduplicated borrowed data-URL pool capped by the existing 256 MiB fan-out budget plus destination and optional legacy-source headers. Native code returns only `{status:"success"}`; package output never enters TypeScript. | Base64, JSON byte arrays, output events, global buffer registries, unbounded handles, and silent postMessage degradation remain prohibited. |
| whole-operation memory envelope | CURRENT FACT / TARGET REQUIREMENT | The native command owns the bounded archive buffer and the codec borrows it. ZIP inventory records borrow names and compressed spans; manifest entry bytes release after parsing; the hostile-JSON ledger carries retained graph receipts; native/raster work is admitted one asset at a time; retained encoded assets release after hydration; the manifest transport graph is consumed before canonical output allocation; and only the moved hydrated output crosses IPC. The codec makes no measured whole-process peak claim. | Phase/lifetime proofs and deterministic tests satisfy the pure-codec and native-composition obligations. Neither 512 MiB phase ledger is a process-wide cap. Worst-case Windows x64 RSS, other-platform evidence, and real hydrated-response WebView measurements remain activation gates. |
| package and source footprint | CURRENT FACT / TARGET REQUIREMENT | V1 caps both raw archive and total uncompressed bytes at 268,435,456. Checked-in source archives are exactly 2,528,617 bytes for libjpeg-turbo and 4,296,070 bytes for libwebp, 6,824,687 bytes total; they are verified build inputs, never runtime-loaded codecs. The codec is linked into the application through a local path dependency for production encode/write and decode. | The integrated executable-size delta remains unmeasured; reducing size by substituting a system codec is not allowed. |
| direct and transitive dependencies | CURRENT FACT | Direct runtime/build pins are listed below. The exercised Windows x64 normal-dependency tree adds `cfg-if 1.0.4`, `adler2 2.0.1`, `cpufeatures 0.2.17`, `digest 0.10.7`, `block-buffer 0.10.4`, `generic-array 0.14.7`, `typenum 1.20.0`, and `crypto-common 0.1.7`; `generic-array` build adds `version_check 0.9.5`. The build-dependency tree additionally adds `find-msvc-tools 0.1.9`, `shlex 1.3.0`, `simd-adler32 0.3.9`, and `filetime 0.2.29`. | Unlocked ranges, runtime archive extractors, and a larger generic codec/ZIP graph were rejected. Other targets may activate target-specific locked packages, so this executed tree is not presented as a cross-target closure. |
| maintenance and provenance | CURRENT FACT / TARGET REQUIREMENT | Exact releases, archive/source/overlay/patch/notice digests, reproduction commands, build exclusions, and vendor-local line-ending rules are checked in. Updating either native codec requires an explicit pin, digest, patch, license, profile, and fault-test review. | Floating releases, dynamic discovery, and claims that these pins are the latest or currently maintained upstream versions are not made. The tradeoff is deliberate manual review for any upgrade. |
| license and attribution | CURRENT FACT / TARGET REQUIREMENT | The root `LICENSE` contains MIT text; the application manifest does not specify `license` metadata. Release metadata reconciliation remains tracked by #381/#376; this documentation does not change licensing policy. The unpublished codec manifest currently declares `MIT AND BSD-3-Clause AND IJG`, and direct Rust dependency licenses are recorded below. Vendored libjpeg-turbo IJG/Modified BSD notices and required attribution, plus the libwebp Modified BSD notice and patent grant, are checked in and digest-verified; excluded SIMD licensing is identified. | Repository-level first-party licensing requires a separate authoritative decision. System-library license substitution and silent notice omission are prohibited. Packaging user-accepted artwork does not grant redistribution rights and remains governed by section 16. |
| platform and security evidence | CURRENT FACT / TARGET REQUIREMENT | Windows x64 compilation and native tests are executed. Tauri 2.11.2 desktop raw IPC and installed JS 2.11.0 typed-array/header behavior are source-reviewed; path/header limits, non-raw rejection, bounded reads, stable failures, closed codec profiles, and no dynamic codec lookup form the current boundary. | Windows ARM/ARM64/ARM64EC and macOS/Linux remain source/configuration-reviewed but not compiled here. Real Windows WebView2, macOS WKWebView, Linux WebKitGTK transfer measurement, cross-target builds, and later native workflow acceptance remain required before platform-runtime claims. |

**CURRENT FACT.** The vendored byte counts above are the exact repository file
lengths at this checkpoint. The transitive list is the locked Windows x64 result
of `cargo tree` for package `sbls-package-codec` with `--locked` and
`--edges normal,build`; [`Cargo.lock`](../src-tauri/Cargo.lock) remains the
checked-in resolution authority.

| Dependency | Scope | Exact version | Purpose | Upstream license |
| --- | --- | --- | --- | --- |
| `base64` | runtime | `0.22.1` | Canonical padded RFC 4648 data-URL decode/encode | MIT OR Apache-2.0 |
| `crc32fast` | runtime | `1.5.0` | ZIP entry and PNG chunk CRC-32 | MIT OR Apache-2.0 |
| `miniz_oxide` without default features | runtime | `0.8.9` | Allocation-free core raw-Deflate entry decode and bounded PNG zlib validation into package-owned, fallibly reserved output | MIT OR Zlib OR Apache-2.0 |
| `ryu-js` | runtime | `1.0.2` | ECMAScript-compatible number rendering for RFC 8785 canonical JSON | Apache-2.0 OR BSL-1.0 |
| `sha2` | runtime and build | `0.10.9` | Asset/project SHA-256 and build-time source/overlay/notice verification | MIT OR Apache-2.0 |
| `cc` | build | `1.2.62` | Compile the explicit decoder-only native translation-unit lists and crate shims | MIT OR Apache-2.0 |
| `flate2` with `rust_backend` | build | `1.1.9` | Gzip decode of already-digest-verified pinned source archives into Cargo `OUT_DIR` | MIT OR Apache-2.0 |
| `tar` | build | `0.4.44` | Extract already-digest-verified upstream source archives into Cargo `OUT_DIR` | MIT OR Apache-2.0 |

**CURRENT FACT.** No generic ZIP library owns the format policy: the crate
parses/writes the closed ZIP32 profile directly so raw local/central metadata,
spans, order, duplicates, and forbidden records remain visible. The strict JSON
parser and RFC 8785 writer are package-owned; SHA-256, ZIP/PNG CRC-32, base64,
bounded Deflate, and PNG zlib validation use the exact dependencies above.
Pinned libjpeg-turbo and libwebp are build inputs with the provenance/license
controls in section 9, not system or dynamically selected runtime dependencies.

### Issue and authority matrix

| Issue/PR | Claim | Relationship |
| --- | --- | --- |
| [#56](https://github.com/thelordofdino4/steam-backup-label-studio/issues/56) | CURRENT FACT | Closed decision owner that selected a ZIP-compatible package; this contract supplies the normative details and the pure codec implements the first bounded package-domain slice. |
| [#58](https://github.com/thelordofdino4/steam-backup-label-studio/issues/58) | CURRENT FACT | Closed duplicate of #56; not a second format owner. |
| [#48](https://github.com/thelordofdino4/steam-backup-label-studio/issues/48) | CURRENT FACT | Closed schema-validation/migration work that established the initial `0.2.0` parser and `0.1.0` migration foundation consumed after hydration; current schema and the extended chain defer to `PROJECT_FILE_SPEC.md`. |
| [#308](https://github.com/thelordofdino4/steam-backup-label-studio/issues/308) | CURRENT FACT / TARGET REQUIREMENT | Closed lifecycle baseline for session/path/baseline, Open/Save/Save As, dirty-aware New/Open replacement, and Home Return/Resume. PR #417 subsequently integrated guarded native Close Window/Quit; bounded native evidence and open #360 acceptance remain separate. Package work consumes that owner. |
| [#312](https://github.com/thelordofdino4/steam-backup-label-studio/issues/312) | CURRENT FACT / TARGET REQUIREMENT | Issue is closed after #356 reconciliation; its atomic byte writer was merged by PR #317 and is now consumed by production package Save/Save As as well as the retained legacy/dormant adapters. Package work reuses rather than bypasses that primitive. |
| [PR #317](https://github.com/thelordofdino4/steam-backup-label-studio/pull/317) | CURRENT FACT | Merged #312 atomic byte writer reused by both legacy text-project and dormant binary-project writes. |
| [PR #320](https://github.com/thelordofdino4/steam-backup-label-studio/pull/320) | CURRENT FACT | Merged two-phase Open integration at the evidence baseline; package decoding extends its staging phase. |
| [PR #321](https://github.com/thelordofdino4/steam-backup-label-studio/pull/321) | CURRENT FACT | Merged package-format, lifecycle, and related contract baseline. |
| [PR #322](https://github.com/thelordofdino4/steam-backup-label-studio/pull/322) | CURRENT FACT | Merged runtime-disconnected pure package codec at merge commit `a040e72a6972d07c2cd72198fd8bcc835d9ea113`. |
| [PR #323](https://github.com/thelordofdino4/steam-backup-label-studio/pull/323) | CURRENT FACT | Merged dormant bounded binary project I/O at merge commit `42c58821ad355a0cbc3ee602c94ec67ac7345de0`; this native read/decode slice composes its bounded read owner without changing production flows. |
| [PR #324](https://github.com/thelordofdino4/steam-backup-label-studio/pull/324) | HISTORICAL CHECKPOINT | At merge commit `607ab5ffc73f22f71105ea7e5434c93f3de439ef`, native decode/staging was dormant and production Open was JSON-only. Subsequent production Open now consumes that owner; package bytes remain native. |
| [PR #325](https://github.com/thelordofdino4/steam-backup-label-studio/pull/325) | CURRENT FACT | Merged production package Save/Save As, format identity, asset capture, and native source protection at `b69ce9e905041796c318c059e55cc030a587d962`; this later focused checkpoint activates content-recognized package Open and corrects clean direct-Save no-op result handling without changing Save routing or persistence ownership. |

**CURRENT FACT.** Searches of open and closed issues and current pull requests on
2026-07-29 found no newer exact open or closed issue/PR owner for production
package Open after PR #325. Closed #56 remains the format decision, open
#312 remains atomic persistence context, and open #308 remains production
lifecycle integration. This
contract records relationships only and does not mutate issue state.

### Bounded implementation sequence

1. **CURRENT FACT:** The dependency-isolated `sbls-package-codec` implements the manifest, typed asset registry, budgets, strict JSON/JCS, ZIP32 Store/Deflate, data-URL handling, raster validation, projection/hydration, SHA-256/exact-byte deduplication, deterministic encoder/decoder ports, stable failures, and focused/adversarial tests without UI or lifecycle mutation.
2. **CURRENT FACT:** Dormant bounded binary project read/write remains registered and reuses the #312 primitive; legacy JSON read and PNG routes are unchanged.
3. **CURRENT FACT:** Native-owned bounded package read/decode, strict raw hydrated-response TypeScript transport, fatal UTF-8 decode, and shared mutation-free Disc/Case staging are implemented and tested.
4. **CURRENT FACT:** Session format identity, the closed capture planner, the versioned built-in registry, bounded `SBLSPSV2` request, native borrowed-input encode, complete-package atomic write, exact Save/Save As routing, post-commit baseline adoption, concurrent-edit preservation, and native legacy-source identity preflight/recheck are implemented. New project output is `.sbls` only.
5. **CURRENT FACT:** Bounded native content recognition, `.sbls`/`.json` Open filters, package-versus-legacy dispatch, and truthful atomic session adoption are production-connected without changing the Save foundation.
6. **CURRENT FACT:** Complete current-project synchronization and one dirty-aware Save/Discard/Cancel replacement guard are production-connected for New Disc, New Case, and Open.
7. **CURRENT FACT / TARGET REQUIREMENT:** Home Return/Resume, shared feedback, and native menu/shortcut adapters are connected through the lifecycle root. Guarded native Close Window/Quit is integrated by PR #417; remaining native acceptance is tracked in #360.
8. **TARGET REQUIREMENT:** Consider retiring alpha JSON reads only at a separately approved beta boundary after real compatibility evidence; no retirement is authorized here.

**TARGET REQUIREMENT.** The contract, pure codec, and native decode staging
precede portable Open; atomic binary commit precedes safe package Save; working
Open/Save/Save As precede the dirty guard; lifecycle semantic owners
precede menu presentation. Each remaining slice must be independently
reviewable and preserve Disc/Case schema, preview/export parity, and legacy
reads.

## 20. Non-goals, future extensions, and narrowly unresolved implementation questions

### Non-goals of the completed infrastructure checkpoints

**CURRENT FACT / TARGET REQUIREMENT.** The package-domain, binary-I/O, and
production Open/Save/Save As checkpoints do not independently define
`SavedProject`, add package bindings for ordinary metadata, remove
legacy/data-URL read compatibility, or alter preview/export pixels. The focused
Case viewport checkpoint advances the separately owned project schema to
`0.4.0`; package v1 merely adds that schema to its read registry and makes it
the sole writable schema. Open commits session
path/format/route/baseline only with the accepted candidate; Save mutates only
session path/format/baseline
after atomic commit. Native JPEG/WebP code is linked through production package
encode and decode only. Binary filesystem/IPC adapters do not own
package, schema, editor, replacement, or lifecycle decisions.

### Explicitly unimplemented future extensions

| Extension | Claim | V1 boundary |
| --- | --- | --- |
| thumbnails and previews | FUTURE EXTENSION | Derived caches are excluded. |
| custom fonts | FUTURE EXTENSION | Requires schema, licensing, MIME, and renderer contract. |
| audio and video | FUTURE EXTENSION | Not a v1 asset class. |
| WebGL textures and material versioning | FUTURE EXTENSION | Requires renderer/material compatibility authority. |
| shared in-memory content-addressed store | FUTURE EXTENSION | Optimization only; not required for correct traversal. |
| compaction and garbage collection | FUTURE EXTENSION | V1 writer already emits only reachable assets. |
| autosave and recovery packages | FUTURE EXTENSION | Requires separate lifecycle/storage policy. |
| cloud collaboration | FUTURE EXTENSION | Outside the single-user local package. |
| signatures, encryption, passwords, certificates | FUTURE EXTENSION | V1 explicitly rejects encryption and defines structural self-consistency/accidental-corruption detection, not authenticity, trust, or tamper resistance. |
| opt-in image-metadata scrubbing | FUTURE EXTENSION | Requires explicit user intent, format-aware transformation, preview/export parity tests, and a new byte-identity/baseline decision because v1 otherwise preserves accepted bytes exactly. |
| streaming beyond v1 limits | FUTURE EXTENSION | Requires a new bounded protocol/version decision. |
| lazy or partial Open | FUTURE EXTENSION | V1 validates and hydrates the complete candidate before commit. |
| editing assets inside ZIP | FUTURE EXTENSION | Editor operates on hydrated owner state, never an open archive. |
| marketplace behavior | FUTURE EXTENSION | Package is not a distribution catalog. |
| linked external assets | FUTURE EXTENSION | Contradicts v1 portability unless separately modeled and approved. |
| delta or incremental Save | FUTURE EXTENSION | V1 writes one complete atomic archive snapshot. |
| multi-document packages | FUTURE EXTENSION | V1 contains exactly one project. |

### Resolved and remaining narrow implementation questions

1. **CURRENT FACT:** The first slice uses one Rust-owned package-domain crate, a package-owned strict ZIP32 reader/writer, exact-pinned standard helpers, package-owned strict JSON/JCS policy, Rust PNG/GIF/BMP structure validation, and crate-private pinned native JPEG/WebP shims. The public codec is wholly in memory and never performs archive extraction to a caller path.
2. **CURRENT FACT:** Desktop transport uses bounded canonical path headers, top-level raw typed-array bodies, and structured rejection. Encode/write uses the narrow `SBLSPSV2` request and returns no package output; recognition returns a small format DTO and decode uses a raw hydrated response. The source-level copy analysis is fixed in section 14; actual WebView copy/RSS measurement remains unperformed.
3. **CURRENT FACT:** The production package-decode adapter uses native-owned read/decode composition, avoids a raw archive WebView round trip, returns only hydrated JSON, and preserves the existing mutation-free staging boundary. It introduces no application-owned temporary area or stateful resource registry.
4. **CURRENT FACT:** Production package Open/Save/Save As uses bounded content recognition, one shared immutable staging owner, one closed application capture plan, the published built-in registry, native borrowed-input encoding, the existing atomic writer, and native legacy-source identity protection.

**TARGET REQUIREMENT.** These questions cannot change the identifier, version,
layout, manifest, pointer registry, MIME allowlist, budgets, portability,
validation order, lifecycle semantics, failure preservation, or atomic-write
invariants. No speculative manifest field is reserved for a future consumer.

## 21. Evidence index

### Repository evidence

| Claim | Evidence |
| --- | --- |
| CURRENT FACT | Project types and all persisted Disc/Case visual leaves: [`projectTypes.ts`](../src/project/projectTypes.ts) |
| CURRENT FACT | Schema `0.4.0`, validation, and pure `0.1.0 -> 0.2.0 -> 0.3.0 -> 0.4.0` migration routing: [`projectSchema.ts`](../src/project/projectSchema.ts) |
| CURRENT FACT | Package-v1 project-schema and built-in compatibility registries support `0.1.0` through `0.4.0`, the encoder accepts only `0.4.0`, and Case viewport metadata adds no binding: [`registry.rs`](../src-tauri/crates/sbls-package-codec/src/registry.rs), [`encode.rs`](../src-tauri/crates/sbls-package-codec/src/encode.rs), [`PROJECT_PACKAGE_BUILT_IN_REGISTRY_V1.json`](PROJECT_PACKAGE_BUILT_IN_REGISTRY_V1.json), [`projectTypes.ts`](../src/project/projectTypes.ts) |
| CURRENT FACT | Canonical project normalization/baseline behavior: [`canonicalProject.ts`](../src/lifecycle/canonicalProject.ts), [`projectSession.ts`](../src/lifecycle/projectSession.ts) |
| CURRENT FACT | Snapshot and restore ownership: [`createProjectSnapshot.ts`](../src/project/createProjectSnapshot.ts), [`restoreProjectState.ts`](../src/project/restoreProjectState.ts), [`caseInsertProjectAdapters.ts`](../src/project/caseInsertProjectAdapters.ts) |
| CURRENT FACT | Disc visual owner normalization: [`projectLogoAssets.ts`](../src/project/projectLogoAssets.ts), [`projectTitleArtwork.ts`](../src/project/projectTitleArtwork.ts), [`projectAdditionalArtwork.ts`](../src/project/projectAdditionalArtwork.ts), [`projectPlatformMarks.ts`](../src/project/projectPlatformMarks.ts), [`projectTechnicalMarks.ts`](../src/project/projectTechnicalMarks.ts) |
| CURRENT FACT | Case surfaces and normalization: [`templateSurfaces.ts`](../src/caseInsert/templateSurfaces.ts), [`normalization.ts`](../src/caseInsert/normalization.ts) |
| CURRENT FACT | Built-in asset routing and package-v1 compatibility data: [`assetManifest.ts`](../src/assets/assetManifest.ts), [`PROJECT_PACKAGE_BUILT_IN_REGISTRY_V1.json`](PROJECT_PACKAGE_BUILT_IN_REGISTRY_V1.json) |
| CURRENT FACT | Current data-URL/import behavior: [`projectAssetStatus.ts`](../src/project/projectAssetStatus.ts), [`importedImageAsset.ts`](../src/utils/importedImageAsset.ts), [`local_images.rs`](../src-tauri/src/commands/local_images.rs), [`steam.rs`](../src-tauri/src/commands/steam.rs) |
| CURRENT FACT | Production lifecycle content-recognized Open/Save/Save As, closed capture planning, raw package-write transport, and two-phase Open staging: [`appProjectSaveCommand.ts`](../src/app/appProjectSaveCommand.ts), [`projectFileFormat.ts`](../src/tauri/projectFileFormat.ts), [`projectPackageCapturePlan.ts`](../src/package/projectPackageCapturePlan.ts), [`projectPackageWrite.ts`](../src/tauri/projectPackageWrite.ts), [`appProjectLoad.ts`](../src/app/appProjectLoad.ts) |
| CURRENT FACT | Legacy native IPC, dormant raw binary project ports, bounded reader, structured adapter, and atomic byte writer: [`fileSystem.ts`](../src/tauri/fileSystem.ts), [`binaryProjectFile.ts`](../src/tauri/binaryProjectFile.ts), [`binaryProjectFile.test.ts`](../src/tauri/binaryProjectFile.test.ts), [`files.rs`](../src-tauri/src/commands/files.rs), [`project_files.rs`](../src-tauri/src/commands/project_files.rs), [`project_binary_io.rs`](../src-tauri/src/project_binary_io.rs), [`project_file.rs`](../src-tauri/src/project_file.rs) |
| CURRENT FACT | Native content recognition, package decode/encode/write, and legacy-source identity guard: [`project_format_recognition.rs`](../src-tauri/src/project_format_recognition.rs), [`project_files.rs`](../src-tauri/src/commands/project_files.rs), [`project_packages.rs`](../src-tauri/src/commands/project_packages.rs), [`legacy_project_identity.rs`](../src-tauri/src/legacy_project_identity.rs) |
| CURRENT FACT | Current dependency declarations and lock: [`package.json`](../package.json), [`Cargo.toml`](../src-tauri/Cargo.toml), [`Cargo.lock`](../src-tauri/Cargo.lock), [`sbls-package-codec/Cargo.toml`](../src-tauri/crates/sbls-package-codec/Cargo.toml) |
| CURRENT FACT | Pure package codec public API, conformance suite, and owned modules: [`lib.rs`](../src-tauri/crates/sbls-package-codec/src/lib.rs), [`conformance_tests.rs`](../src-tauri/crates/sbls-package-codec/src/conformance_tests.rs), [`model.rs`](../src-tauri/crates/sbls-package-codec/src/model.rs), [`encode.rs`](../src-tauri/crates/sbls-package-codec/src/encode.rs), [`decode.rs`](../src-tauri/crates/sbls-package-codec/src/decode.rs) |
| CURRENT FACT | Strict package primitives and policies: [`archive.rs`](../src-tauri/crates/sbls-package-codec/src/archive.rs), [`json.rs`](../src-tauri/crates/sbls-package-codec/src/json.rs), [`manifest.rs`](../src-tauri/crates/sbls-package-codec/src/manifest.rs), [`registry.rs`](../src-tauri/crates/sbls-package-codec/src/registry.rs), [`assets.rs`](../src-tauri/crates/sbls-package-codec/src/assets.rs), [`raster.rs`](../src-tauri/crates/sbls-package-codec/src/raster.rs), [`limits.rs`](../src-tauri/crates/sbls-package-codec/src/limits.rs), [`error.rs`](../src-tauri/crates/sbls-package-codec/src/error.rs) |
| CURRENT FACT | Pinned native decoder build, ABI, provenance, licenses, and audited overlays: [`build.rs`](../src-tauri/crates/sbls-package-codec/build.rs), [`sbls_codec_shim.h`](../src-tauri/crates/sbls-package-codec/native/include/sbls_codec_shim.h), [`PROVENANCE.md`](../src-tauri/crates/sbls-package-codec/vendor/PROVENANCE.md), [`PATCHES.md`](../src-tauri/crates/sbls-package-codec/vendor/patches/PATCHES.md) |
| CURRENT FACT | Repository test-runner registration for the focused Rust crate: [`run-tests.mjs`](../scripts/run-tests.mjs), [`test-file-list.mjs`](../scripts/test-file-list.mjs) |

### Document and issue evidence

| Claim | Evidence |
| --- | --- |
| CURRENT FACT | Current schema authority: [`PROJECT_FILE_SPEC.md`](PROJECT_FILE_SPEC.md) |
| TARGET REQUIREMENT | Lifecycle/session/atomic command invariants: [`APPLICATION_COMMAND_AND_PROJECT_LIFECYCLE_CONTRACT.md`](APPLICATION_COMMAND_AND_PROJECT_LIFECYCLE_CONTRACT.md) |
| CURRENT FACT / TARGET REQUIREMENT | As-built package ownership, pure codec boundary, production decode integration, and remaining native acceptance boundary: [`SOFTWARE_DESIGN_DOCUMENT.md`](SOFTWARE_DESIGN_DOCUMENT.md) |
| CURRENT FACT | Historical package choice and rationale: [`PROJECT_PACKAGE_FORMAT_DECISION.md`](PROJECT_PACKAGE_FORMAT_DECISION.md), [issue #56](https://github.com/thelordofdino4/steam-backup-label-studio/issues/56) |
| CURRENT FACT | Schema work: [issue #48](https://github.com/thelordofdino4/steam-backup-label-studio/issues/48) |
| CURRENT FACT / TARGET REQUIREMENT | Lifecycle implementation parent: [issue #308](https://github.com/thelordofdino4/steam-backup-label-studio/issues/308) |
| CURRENT FACT / TARGET REQUIREMENT | Atomic persistence issue and implementation: [issue #312](https://github.com/thelordofdino4/steam-backup-label-studio/issues/312), [PR #317](https://github.com/thelordofdino4/steam-backup-label-studio/pull/317) |
| CURRENT FACT | Two-phase Open integration: [PR #320](https://github.com/thelordofdino4/steam-backup-label-studio/pull/320) |
| TARGET REQUIREMENT | ZIP record vocabulary and method/flag/version semantics: [PKWARE ZIP Application Note](https://pkware.cachefly.net/webdocs/casestudies/APPNOTE.TXT) |
| TARGET REQUIREMENT | Binding pointer syntax: [RFC 6901](https://www.rfc-editor.org/rfc/rfc6901) |
| TARGET REQUIREMENT | Canonical writer JSON: [RFC 8785](https://www.rfc-editor.org/rfc/rfc8785) |

**CURRENT FACT.** This implementation checkpoint was reviewed against its Rust,
TypeScript, and package-owned C source, focused/adversarial tests, dependency
lock, and vendored-source controls. Validation results belong to the
implementation handoff rather than the package format itself. Production
package Open/Save/Save As is source-connected; browser automation, screenshots,
and native Tauri runtime verification are not performed or claimed by this
slice.
