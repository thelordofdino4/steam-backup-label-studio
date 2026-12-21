# Role-Based Preset Model
> Status: Current architecture and extension contract for GitHub issues #269, #270, #289, #292, #293, and #296.
> Purpose: Define the implemented generic Disc preset/application model, its guided-workflow boundary, and future role-based extensions.
> Read when: Working on role-based layout presets, Disc preset application, guided preset behavior, preset save/load design, or preset application behavior.
> Authoritative source: Current source for implemented behavior; `PACKAGING_ROLE_MODEL.md` for semantic roles; `DISC_LAYOUT_PRESET_WORKFLOW_CONTRACT.md` and `CASE_INSERT_LAYOUT_PRESET_WORKFLOW_CONTRACT.md` for editor-specific target application-level Select/Plan/Review/Apply/Reapply/Detach and persistent-configuration semantics; `PROJECT_FILE_SPEC.md` for saved-project schema; `SOFTWARE_DESIGN_DOCUMENT.md` for architecture contracts.
> Last reviewed against PR #353 merge commit `dde67fac36de8f473c4ca7082e123ef801810a95` plus the focused Case reserved-artwork viewport adoption/schema/render and Jewel Case Essentials revision-2 checkpoints on 2026-08-22.

This document began as the design output for #269 and now records both that
contract and the implemented Disc-first foundation delivered through #270,
#292, #293, and #296. It does not introduce broader generic role/preset
persistence or move existing controls; the Case-specific contract remains the
authority for the focused viewport schema and renderer/export integration now
recorded here.

The draft target application workflow in
[`DISC_LAYOUT_PRESET_WORKFLOW_CONTRACT.md`](DISC_LAYOUT_PRESET_WORKFLOW_CONTRACT.md)
consumes this definition/role/placement vocabulary. It supersedes this
document only for future application-level selection, immutable review
planning, atomic commit, applied/customized/detached configuration, Reapply,
and Detach semantics; implemented behavior remains described here and in source.

The Case-specific target sibling in
[`CASE_INSERT_LAYOUT_PRESET_WORKFLOW_CONTRACT.md`](CASE_INSERT_LAYOUT_PRESET_WORKFLOW_CONTRACT.md)
now settles the future Case section, concrete-region, coordinate-basis,
left/right-spine, multi-region atomicity, preservation, and recovery semantics.
Pure Case definition-through-Detach, strengthened transition evidence, atomic
application adoption, passive `ProjectSession` application-unit foundations,
source-owned validated adoption-success bundles, a pure lifecycle-owned full-
session adoption-commit adapter, store installation, schema `0.4.0` recovery,
one production definition, presentation-neutral workflow orchestration, and an
accessible panel/invocation path now exist. The reserved-artwork viewport path
now includes a separate pure planner, pure ordinary repeated-artwork adoption,
schema persistence, and shared preview/export/text/preflight render geometry.
It remains unconnected to definition v1 and production workflow controls. The
Case workflow contract records those exact connected and unconnected
boundaries.
This document remains the neutral/Disc-first model and current implementation
record.

## 1. Purpose And Scope

Role-based layout presets should apply coordinated placement, sizing, defaults,
and enablement behavior to semantic packaging roles instead of storing only raw
coordinates from one project.

The implemented Disc target is the named Classic Top Title preset. Case now has
the separately governed Jewel Case Essentials exact revisions 1 and 2 described
by the Case contract; this neutral model does not supersede their exact
semantics.

This document covers:

- preset identity and naming;
- supported target surfaces;
- role placement, sizing, layer, and fit/default data;
- text defaults for fixed text roles;
- repeatable role behavior;
- enablement and disabled-state preservation;
- manual fine-tuning, reapply, and reset expectations;
- save/load normalization expectations;
- disc-first implementation guidance for #270.

This document does not define:

- a marketplace or arbitrary user-authored preset editor;
- renderer or export-layer ownership beyond the focused current Case viewport
  facts delegated to the Case workflow contract and SDD;
- broader saved role/preset identity beyond schema `0.4.0`'s focused Disc
  guided state and explicit Case applied-configuration envelope;
- additional Case definitions, revision-2 viewport action consumption, or
  interactive viewport/framing controls;
- UI control placement or visible panel migration.

## 2. Relationship To Packaging Role Model

`PACKAGING_ROLE_MODEL.md` defines the semantic packaging roles and current
object-role mapping. This document defines how future presets should target
those roles.

The current role IDs in `src/editor/editorNavigationShell.ts` are UI shell IDs.
They are useful evidence for current navigation and labels, but they are not
persisted preset-domain IDs yet. A future preset implementation should either
promote stable role IDs intentionally or introduce a separate preset-domain role
ID set with explicit adapters back to current feature owners.

The role model remains descriptive until implementation. Existing source owners
continue to own the actual state, preview, export, save/load, reset, clear,
upload, import, and drag behavior.

## 3. Current Implementation Baseline

### Generic Disc Preset Definition Foundation

Issue #289 introduces a generic, JSON-compatible Disc preset-definition domain
under `src/presets/`. `discPresetDefinition.ts` owns the strict V1 contract,
validation, normalization, semantic placement-target allowlists, and immutable
trusted result. `discPresetRegistry.ts` owns pure built-in/user-ready lookup,
summaries, ordering, revision selection, and compatibility aliases. Neither
module reads files or browser storage, mutates project state, or depends on
React, renderers, export, Case Insert, or project-schema code.

Preset definitions use stable identities. Built-ins use
`builtin:disc-preset:<slug>` and future user definitions reserve
`user:disc-preset:<uuid>`. `formatVersion` versions the serialized V1 contract;
`revision` versions one preset definition. These values are independent from
project schema versions, application versions, and guided slot IDs.

Classic Top Title is the first built-in definition at
`src/presets/builtins/classicTopTitleDiscPreset.ts`. Its eight ordered semantic
slots own content regions, optional action regions, visual layers, and
serializable placement intents. The existing `classic-top-title` menu ID and
`disc:guided-layout:classic-top-title` guided ID are compatibility aliases for
the canonical `builtin:disc-preset:classic-top-title` identity. Alias lookup is
centralized; aliases do not own geometry or independent slot catalogs.

Issue #293 provides the pure runtime application foundation and its focused
production compatibility route. `discPresetResolution.ts` distinguishes the
validated nominal definition from one transient resolved definition for the
active Disc template. Resolution retains nominal and resolved content/action
regions, preserves slot order, checks template compatibility and safe-annulus
intersection, and reports structured adjusted, unsupported, incompatible, or
invalid-template warnings. Template resolution does not inspect owner content;
content-aware adapters may subsequently refine only their matching resolved
slot through a validated slot patch.

`discPresetPlacementAdapters.ts` owns the trusted semantic target registry
contract. Adapters are application code, never parsed preset data. The immutable
registry rejects duplicate targets, reports missing coverage, and returns
adapters only by the allowlisted target vocabulary exported by
`discPresetDefinition.ts`. `discPresetApplication.ts` walks resolved slots and
placement intents in deterministic order, invokes compatible adapters, and
returns an immutable `applied`, `partial`, or `rejected` plan with structured
warnings. Semantic targets are not state paths, and the pure engine contains no
React, DOM, schema, renderer, export, Case Insert, storage, or network behavior.

Issues #293 and #296 add concrete immutable placement adapters for title
artwork, title text, Background, primary Rating, primary Media Format Mark,
primary Developer and Publisher Logos, and copyright text. Focused read-only
owner slices expose only the existing layout and identity fields an adapter
needs. Typed updates contain only preset-owned layout fields, so dormant
disabled owners receive placement without enabling them or copying content,
source, theme, selected values, provenance, metadata, or repeated assets.

Point adapters retain deterministic positive `fixed-scale` support and add one
canonical serializable `contain-region` policy. The strict parser requires a
boolean `allowUpscale`, accepts only optional finite `maximumScale` within the
shared owner-scale ceiling and finite `insetPercent` in `[0, 50)`, treats an
absent inset as zero, rejects unknown fields and the retired `fit-region`
spelling, and fails closed for unsupported future policies. Definitions remain
JSON-compatible and immutable.

`fitVisualBoundsToDiscPresetRegion.ts` owns two pure normalized calculations.
`fitVisualBoundsToDiscPresetRectangle` is authoritative for Classic preset
placement: it uniformly scales canonical visual bounds until width or height
reaches the inset resolved-rectangle boundary, then applies a declared
no-upscale or maximum-scale cap. It compensates for a canonical-bounds center
offset so the rendered-bounds center, rather than merely the owner anchor,
equals the resolved region center. It returns exact fitted bounds and a
horizontal, vertical, both, or capped limiting-axis result. The complete fitted
rectangle remains inside the resolved rectangle, and no safe-annulus or
center-hole pass may shrink or translate it afterward. Invalid regions or
bounds return a structured unsupported result. The older
`fitVisualBoundsToDiscPresetRegion` composition remains as a separately tested
legacy-compatible annulus/inner-hole calculation; Classic adapters do not call
it.

The authoritative rectangular calculation is
`min(availableWidth / canonicalWidth, availableHeight / canonicalHeight)`, where
each available dimension is the resolved region dimension multiplied by
`1 - 2 * insetPercent / 100`. `allowUpscale: false` caps that result at one and
`maximumScale` supplies the other optional cap. An uncapped result reaches at
least one inset boundary; a declared cap reports `capped`.

Canonical bounds come from the same content-aware inputs used by preview and
export: alpha/content-trimmed title-artwork and uploaded primary-logo bounds,
the renderable built-in primary-logo fallback placeholders, the primary Rating
render model, and the primary Media render model. Supplemental USK is excluded
from the primary Rating fit, and additional/repeated logos are excluded from the
primary Developer and Publisher fits. When a point owner has no valid renderable
dimensions, the adapter seeds the resolved region center, preserves its dormant
scale, reports that canonical bounds were unavailable, and invents no
dimensions. A later first valid asset invokes only that semantic target and
performs the measured contain fit. Feature-specific providers live with
`projectTitleArtwork.ts`, `projectLogoAssets.ts`,
`ratingBadgeRenderModel.ts`, and `mediaMarkRenderModel.ts`; the generic helper
contains no Classic-ID or owner-type switch.
Applicable Disc preview images omit non-exported drop shadows outside their
canonical bounds, so the visible zero-inset boundary agrees with PNG output.

The target-specific canonical-bounds mapping is:

- Game Title artwork: the actual custom/restored image's alpha-trimmed Title
  render bounds at scale one;
- primary Rating: the primary generated or custom badge render model at scale
  one, excluding supplemental USK;
- primary Media Format Mark: the resolved built-in/custom Media render model's
  unscaled bounds; and
- primary Developer/Publisher Logos: each uploaded primary asset's
  alpha/content-trimmed logo bounds or its renderable built-in fallback
  placeholder dimensions, independently, excluding additional logos.

Disc text adapters convert center-based preset X to the current center-relative
text contract with `text x = resolved center X - 50`; they seed straight mode,
width, alignment, and an explicitly owned point size. Title text region fitting
uses the template-aware default Title point size at scale one as its preferred
size, an 8pt minimum, and deterministic 0.25pt steps. Its canonical painted
bounds include
the renderer-shared SVG stroke, directional shadow halo, italic overhang, and
optional text box. The persisted wrap width reserves those paint insets inside
the resolved region, and the text anchor compensates for asymmetric paint so
the painted center remains on the slot center. Contrast and other
paint-geometry style changes trigger targeted refitting for both fitted text
owners. Title never enlarges merely to touch a boundary, truncates, or
ellipsizes content. Copyright `fit: region` retains its existing preferred 7pt,
3pt minimum, and 0.25pt steps while fitting its complete rendered box and paint
bounds. Resolved rich-run font sizes participate in line height for both owners.
Both use the injected text-measurement service, remain centered, and use the
exact resolved rectangle as their preset containment boundary. No later
safe-annulus or center-hole pass reduces the measured fit. Blank or disabled
text receives dormant preferred placement. Successful fitting returns exact
owner geometry as a focused update;
Legal additionally refines its dedicated slot-local content/action geometry.
Adjusted and minimum-size outcomes report structured warnings. A genuinely
impossible fit emits no false owner update and leaves overall application
partial. Legal can mark its dedicated slot unsupported; Title reports the
target-specific failure without suppressing the Game Title slot it shares with
artwork. Production measurement is browser-canvas backed and injected at the
app boundary; the generic application engine and fitting helpers have no
browser dependency.

Background V1 retains centered `cover` for compatibility and also supports a
strict `contain-region` intent. Classic uses contain: its content-aware
full-disc source draw bounds at scale one pass through the shared rectangular contain
primitive, then persist the resulting uniform scale and canonical zero pixel
offset. This makes the actual Background stop on whichever resolved-region axis
limits first in preview and export. Like every Classic guided owner, it receives
no secondary annulus/hole reduction; its layer also legitimately spans beneath
the center cutout, which both renderers clip to the Disc. Non-centered
Background regions remain unsupported rather than becoming preview-pixel
translation instructions.

The Operating System Marks adapter consumes the resolved slot content region,
a focused platform-mark state slice, and the active canonical Disc template.
Its serializable contain policy delegates ordering, implicit built-in
materialization, common-scale fitting, one-row/two-row evaluation,
rectangle-authoritative centered-union validation, and non-overlap to
`placeGroupedPlatformMarks`. The largest valid common scale wins; each mark
retains its own aspect ratio, and configured fixed gaps are reserved before the
common scale is calculated rather than being scaled with the artwork. The group
is never moved away from the resolved region center. Preset contain mode does
not shrink for the Disc annulus or center hole. The helper's legacy non-preset
mode keeps its earlier offset/clamp behavior for existing callers. The adapter
emits one typed `platform-mark-layout` update per eligible selected, enabled,
renderable mark, identified by stable `PlatformMarkValue`, and preserves
selections, enablement, sources, themes, custom assets, and inference metadata.
Missing/unrenderable
assets, invalid layouts, invalid regions, and impossible placement use
structured warnings.

`discPresetTargetedApplication.ts` adds exact-target application for an active
canonical `{ id, revision }` reference. It performs exact registry lookup,
template resolution, unambiguous target-slot lookup, and one adapter invocation.
Missing presets/revisions, absent or ambiguous targets, unsupported slots,
missing adapters, and intent mismatches return structured no-update results.
Warnings and updates from unrelated slots are not processed.

`discPresetProductionAdapterRegistry.ts` is exhaustive for all nine Classic
placement targets. `appRegisteredDiscPresetApplication.ts` now provides the
React-free production compatibility boundary: the legacy
`classic-top-title` menu ID resolves through the central alias registry, the
canonical definition resolves for the active Disc template, and the generic
application planner emits typed updates from a focused immutable owner-state
snapshot. The wrapper translates those updates into normal feature-owner state
without changing enablement or content. `appDiscRolePresetApplication.ts`
dispatches each touched owner family once and does not run the legacy broad
post-application clamp path for Classic. The other two built-in Disc presets
remain on their existing legacy update plans.

Normal Classic application is now `applied`, including blank/disabled Legal and
short or realistic enabled Legal content. Only genuine fitting or other
placement failures keep the result `partial`; valid updates still apply and
guided workflow activation remains allowed. A successful or accepted partial
application records one transient canonical preset ID/revision together with
its latest resolved runtime definition in `useActiveDiscPreset`. Failed
application preserves the previous state, legacy preset application replaces it
with `null`, and the existing reset, workspace-exit, and project-load lifecycle
clears it. Neither the active identity nor resolved definition is persisted.

Late semantic changes now use that active state to re-resolve only the affected
target against its authoritative next owner state before one state commit.
Title artwork, Rating, Media Format Mark, and the primary Developer/Publisher
Logo owners invoke focused targeted contain-fit when enablement, asset, value,
system, source, theme, provenance, or canonical dimensions can change rendered
bounds through `appActiveDiscPresetPointOwners.ts`. Title text invokes its
target through `appActiveDiscPresetTitleText.ts` for canonical content or
fit-geometry-relevant style changes. Operating System Mark membership and asset
changes target only its group, and Legal retains its existing content/style
target. Direct `x`, `y`, scale, width, or point-size edits do not invoke
targeted application, so manual layout remains user-authored until another
semantic replacement or explicit preset reapplication. Each targeted result
replaces only its matching slot in the active resolved definition, so point,
Title, OS, and Legal refinements coexist. Guided
placeholder projection consumes that same active resolved definition and hides
unsupported slots instead of falling back to nominal geometry.

### Named Disc layouts from the editor (#516)

Jp expanded #168 to require saving and reusing a layout from the ordinary editor.
#516 owns the first Disc slice. Its capture reads the existing feature owners.
The product gate also requires a named library entry that survives restart and
one checked Apply to a second project. The original built-ins retain their
existing definitions and behavior.

| Source control | Reusable layout fields in the Disc capture |
| --- | --- |
| Background and fixed artwork/mark roles | Background scale and offset. Title artwork, rating, supplemental USK, media and company logo positions and scale. Media and platform mark themes. |
| Additional artwork and logos | Per-slot position and scale. Artwork frame enablement, color, width, rectangle/circle shape, solid/rocky style, lumpiness, jaggedness and roughness offset. Platform and technical roles use their known mark kind. Additional items retain their order inside each role. |
| Disc text rows | Position, width, scale, point size, alignment, straight/curved mode, arc angle and side, and visual avoidance. Whole-row font family, color, bold, italic, underline, contrast, backplate color/opacity/padding and border color/radius/thickness, with their enable switches. |
| Disc number and Steam branding | Disc number display mode and badge set. Banner placement, gradient and accent colors, lockup scale and offsets. |

The Disc artwork owner stores source image dimensions and a display scale.
Rectangle frames follow the image aspect; circle frames have their own shape.
Image dimensions and active-content bounds belong to the destination artwork.
The Disc owner has no separately authored rectangular viewport ratio to capture.
The Case reserved viewport is a separate owner.

Only included source roles contribute slots. A disabled subtitle contributes no text slot. Each included additional artwork contributes one slot with its own placement and frame. Destinations retain their item visibility, text, images and identifiers. Repeated artwork and logos match existing usable items by role and order. On Disc, Apply fits matching destination items immediately and shows a labeled canvas guide for each remaining captured slot. Choose a guide to reach its owner control or remove it from the layout. A fresh Disc with captured additional artwork enables that role and lists each missing image in the Additional Artwork panel. Sidebar and canvas address the same slot. A file becomes an artwork item after successful import. Adding content fits the newly populated item once. Extra destination items keep their own layout. The named library lives on the device and survives restarting the app.

The capture copies the scalar layout values into fresh slots. The source
project's names, object IDs, text, HTML, metadata, source bindings and image
payloads stay in the project. Character-range formatting lives in that HTML.
Whole-role styles transfer. Word-level formatting remains attached to the destination text. Missing repeated slots are skipped. Apply requires matching physical Disc dimensions and uses the existing checked document transaction. Restore previous layout restores the entire previous layout in one step. Redo preset reapplies it. These controls belong to the current project and expire after an intervening edit.
Marketplace, sharing and independent layer creation are outside #516.

### Disc style profiles (#180)

The Disc naming dialog offers a settings-only entry in the same local catalog.
It shares name uniqueness and storage with named layouts. A profile has no
automatic effect on New or Open. Case keeps its existing named layouts.
Case-specific style defaults are a follow-up.

| Captured setting | Effect on the destination |
| --- | --- |
| Disc stock, including five custom dimensions | Plan through the Template owners and check any position changes. Resolve pending named layout guides before changing stock. |
| Steam side or hidden, gradient endpoints and accent | Keep the destination lockup, image, offsets and fallback copy. |
| Enabled text roles | Reuse whole-row style and point size. Preserve visibility, words, bindings, inline formatting, alignment and placement subject to normal fit. |
| Media, operating system and technical mark group visibility | Keep the destination mark choices and assets. Show selected operating systems only when available. An empty technical group can be enabled without adding Audio. |
| Center hole, outer edge, printable area and safe zone export guides | Set the four PNG output options independently of preview guides. |

Apply presents the stock, reviews movement and changed appearance or output
settings, then records one checked document edit. A stock-only change without
movement stays immediate. Cancel, a stale review and a matching profile leave
history alone. Restore previous layout and Redo preset operate on this edit. Project files
carry the resulting settings without a catalog reference, name or dependency.
The profile stores no source game fields, images, identifiers or HTML.

Current role/navigation definitions live in:

- `src/editor/editorNavigationShell.ts`

Current disc layout/default helpers live primarily in:

- `src/layout/discTemplateLayoutDefaults.ts`
- `src/layout/presets.ts`

Current feature-local layout presets exist, but they are not coordinated
role-based packaging presets:

- `DISC_TEXT_LAYOUT_PRESETS` applies to individual disc text rows.
- `RATING_BADGE_LAYOUT_PRESETS` applies to rating-badge placement.
- Case insert text controls reuse/adapt text-layout presets for case text.

Current saved projects use schema version `0.4.0`. The schema retains the Disc
guided layout ID/version plus independent canonical omitted/completed slot IDs
and the focused explicit Case applied-configuration envelope. It additionally
persists source-independent reserved-artwork viewport state on ordinary Case
repeated artwork slots, never the pure plan. `PROJECT_FILE_SPEC.md` remains
authoritative, and broader role or preset persistence must go through explicit
schema and migration work.

Current optional-feature behavior is state-preserving. Helpers such as
`setOptionalVisualFeatureEnabled` and `setOptionalLayoutFeatureEnabled` toggle
only `enabled` while preserving payload and layout fields. Tests cover this
contract for optional visual helpers, title artwork, logo assets, rating
badges, platform marks, technical marks, additional artwork, and case insert
image/logo/mark slots.

## 4. Definitions

**Role-based layout preset**: A named design recipe that targets semantic
packaging roles, such as Game Title, Background Image, Company Logos, Legal
Info, and Additional Artwork, and applies coordinated defaults to their current
feature-owned state.

**Preset identity**: A stable identifier for a built-in named preset. Future
saved projects may store it for display or reapply behavior only after explicit
schema work.

**Preset label**: User-facing name for a preset. Labels may change more easily
than preset IDs and should not be used as saved identity.

**Target surface**: The packaging surface a preset applies to: Disc Label, Case
Front, Case Back, or Spine.

**Role target**: The semantic role addressed by a preset on a target surface.
For #270, role targets should be disc roles only.

**Preset slot**: A role sub-target used when a role is repeatable or has known
sub-parts, such as developer logo, publisher logo, additional logo 1, media
mark, platform mark, or additional artwork 1.

**Placement defaults**: Position data applied through current feature owners.
Disc visual roles generally use percent-ish `x`/`y` fields or background
`offset` fields, interpreted by existing render/export paths.

**Size defaults**: Scale, width, font size, arc, or fit values applied through
the current feature model for the target object.

**Layer defaults**: Desired design ordering. Current render/export layer order
remains authoritative; presets must not change renderer order unless a later
renderer-specific issue explicitly changes that contract.

**Fit/default contract**: Artwork-specific defaults such as contain, cover,
crop, focal offset, or source selection. Disc currently exposes different
fields per artwork family; a preset adapter must map only to fields the current
owner supports.

**Artwork viewport**: An exact preset-assignment frame resolved through one
physical template coordinate basis. It is separate from the assignment's
declarative region, the browser/preview viewport, and current source aspect.

**Source content bounds**: Existing stored active-content geometry used as
read-only source-shape evidence; it is not a user-authored crop.

**Fitting intent and visible source rectangle**: A separately versioned
Contain, Cover, or exact non-destructive source-window request and its derived
immutable source-space result. The visible rectangle is not a duplicate
editable crop owner, and destructive source cropping remains unsupported.

**Enablement defaults**: Whether applying the preset should turn a targeted role
or slot on. Enabling must not erase preserved disabled-state data.

**Manual fine-tuning**: User edits made after applying a preset, through drag,
sliders, manual numeric controls, text controls, upload/source controls, or
reset/clear actions.

**Reapply**: A future explicit action that applies the preset recipe again to
current state. Reapply should be separate from ordinary editing and loading.

**Reset**: Existing feature-level reset/default behavior. Resetting a feature
after applying a preset should remain feature-owned unless #270 intentionally
adds a preset-specific reset action.

## 5. Supported Target Surfaces

The model recognizes these target surfaces:

| Surface | Current navigation id | Preset implementation status |
| --- | --- | --- |
| Disc Label | `disc-label` | First implementation target for #270. |
| Case Front | `front` | Conceptual only for #269; defer implementation. |
| Case Back | `back` | Conceptual only for #269; defer implementation. |
| Spine | `spine` | Conceptual only for #269; defer implementation. |

Disc-first work should keep the shared types neutral enough for future adapters,
but it should not force case/spine preset behavior before the case surfaces have
settled.

## 6. Disc Role-To-State Mapping

For #270, presets should target the current Disc Label roles. The table below
uses current UI shell IDs for orientation, but those IDs are not automatically
the future persisted preset IDs.

| Disc role | Current role id | Source-of-truth state | Layout fields | Enablement fields | Notes |
| --- | --- | --- | --- | --- | --- |
| Background Image | `background-artwork` | Disc background state from `useBackgroundArtwork` and project snapshot/restore helpers. | `scale`, `offset.x`, `offset.y`; image size/source data. | `background.enabled`. | Single primary artwork role. Presets may set fit/scale/offset, but should not erase selected image source. |
| Game Title | `game-title` | Title/logo artwork state plus disc text row `title`. | Title artwork `layout.x`, `layout.y`, `layout.scale`; text layout `x`, `y`, `width`, `scale`, `fontSizePt`, `align`, `mode`. | Title artwork `layout.enabled`; disc text setting `title.enabled`. | Presets need an explicit decision for artwork-vs-text fallback. They should not require a user to have imported title artwork. |
| Game Info Logos | `game-info-logos` | Rating badge, media mark, platform marks, technical marks. | Mark-specific `layout.x`, `layout.y`, `layout.scale`, plus related supplemental layouts. | Mostly `layout.enabled` per mark asset; platform/technical enabled values also depend on selected value arrays. | Multi-family role. Presets should target sub-slots such as rating badge, media mark, platform marks, and technical marks. |
| Company Logos | `company-logos` | `ProjectLogoAssets`, including developer, publisher, and additional logo assets. | Primary logo layouts and additional logo `layout.x`, `layout.y`, `layout.scale`. | Primary/additional logo `layout.enabled`. | Repeatable through additional logo arrays; presets should distinguish developer, publisher, and additional slots. |
| Legal Info | `legal-info` | Disc text row `copyright` and legal metadata source/default behavior. | Text layout `x`, `y`, `width`, `scale`, `fontSizePt`, `align`, `mode`, `arcDegrees`, `arcSide`. | Disc text setting `copyright.enabled`. | Fixed-row role. Presets may choose curved or straight layout while preserving text content/source. |
| Additional Artwork | `additional-artwork` | `ProjectAdditionalArtwork` and `elements[]`. | Global feature plus per-element `layout.x`, `layout.y`, `layout.scale`, frame fields. | Global `additionalArtwork.enabled`; per-element `layout.enabled`; frame `enabled`. | Repeatable bounded role. Presets should apply to existing elements or create/use only implementation-approved slots. |
| Additional Text | `additional-text` | Disc text rows other than title/legal: subtitle, disc number, backup date, App ID, developer, publisher, install notes, custom note. | Text layout `x`, `y`, `width`, `scale`, `fontSizePt`, `align`, `mode`, plus style fields where applicable. | Per-row disc text setting `enabled`. | Fixed known rows, not arbitrary user-authored text layers. |

Other current disc output, especially Steam-style banner branding, remains a
setup/branding system outside the current Disc Label role list. #270 should not
silently fold it into role presets unless the issue scope is expanded.

## 7. Placement, Sizing, And Layer Contract

Preset placement and sizing data should be declarative and role-oriented, then
translated by editor-specific adapters into current feature-owned state.

Disc placement/sizing should map to current fields:

- visual logos/artwork/marks: `layout.x`, `layout.y`, `layout.scale`;
- background artwork: `scale`, `offset.x`, `offset.y`;
- text rows: `x`, `y`, `width`, `scale`, `fontSizePt`, `align`, `mode`,
  `arcDegrees`, and `arcSide` as supported by the row;
- repeated artwork/extra logos: the same per-slot fields used by the existing
  feature owners.

Preset coordinates should remain template-aware. #270 should prefer existing
helpers in `src/layout/discTemplateLayoutDefaults.ts` where they express the
desired default, and add focused preset helpers only when the role preset needs
coordinated geometry beyond those feature defaults.

Layer/default data should document design intent, but renderer order remains
owned by current preview/export layers. A role preset must not introduce a
parallel layer ordering system that diverges from `DISC_EDITOR_LAYER_ORDER.md`
or current render/export behavior.

## 8. Artwork Fit/Default Contract

Artwork roles need fit/default semantics because different artwork families are
not interchangeable:

- Background Image may need cover/contain-like behavior, scale, and offset.
- Game Title artwork needs foreground placement and scale, with text fallback
  available when artwork is missing or disabled.
- Company Logos and Game Info Logos need scale/placement without destroying
  selected/custom image sources.
- Additional Artwork needs per-element scale/placement and optional frame
  preservation.

Current persisted owner `fit` values must not be silently redefined. The Case
foundation uses a separately versioned preset-facing action
model for a physical reserved viewport plus Contain, centered Cover, or exact
non-destructive source-window framing. Pure adoption maps the accepted mode to
ordinary `slot.fit`; schema `0.4.0` stores source-independent focal position and
zoom with the viewport, while bytes, provenance, and stored content bounds
remain unchanged. Exact target capability evidence is mandatory. One shared
numeric artifact now drives preview/export, drag/slider bounds, text occupied
regions, and preflight; definition-v1 consumption and UI framing controls remain
later focused work.

Applying an artwork preset should not replace user-selected images. It may set
layout, fit, and enablement fields for intended visible roles. Source changes
should require explicit implementation scope, because source ownership is
feature-specific and save/load-sensitive.

## 9. Text Defaults Contract

Text role presets should apply layout and presentation defaults while preserving
text content and metadata-source behavior unless a future issue explicitly
defines content defaults.

Disc text roles divide into:

- Game Title: fixed title row plus title/logo artwork fallback decisions.
- Legal Info: fixed copyright/legal row, currently often curved.
- Additional Text: fixed rows for subtitle, disc number, backup date, App ID,
  developer, publisher, install notes, and custom note.

For future case work, text roles also include Game Description Text, Feature
Bullets / Callouts, System Requirements, spine title, spine legal rows, and
surface-specific additional text rows.

Existing feature-local text layout presets are allowed inputs to a role preset,
but they are not role presets by themselves. A role preset coordinates multiple
semantic roles; a text layout preset changes one row or row family.

## 10. Repeatable Role Behavior

Repeatable roles need explicit slot targeting. The current repeatable or
multi-slot roles include:

- Company Logos: developer, publisher, and additional developer/publisher
  logos.
- Game Info Logos: rating badge, media mark, platform marks, technical marks,
  supplemental USK badge, and technical additional assets.
- Additional Artwork: bounded `elements[]`.
- Future Case Back Screenshots: semantic screenshot use of tray/back artwork
  slots.

For #270, repeatable-role rules should be conservative:

- Target known primary slots by semantic name where they exist.
- Target additional/repeated slots by stable preset slot index only when the
  current feature owner already supports that slot shape.
- Preserve extra user-created slots that the preset does not target.
- Do not delete or clear images, text, sources, or frame styling as part of
  applying a preset.
- Do not disable unrelated repeatable slots unless the preset model has an
  explicit, reviewed `disableUntargeted`-style behavior.

Open generic/Disc design decision: whether another preset may create missing
repeated slots, reuse existing empty slots, or only modify existing slots. The
Case-specific contract settles only one closed capability: Jewel Case
Essentials revision 2 may create the three exact reviewed Tray screenshot IDs;
it never reuses by label/index or grants generic creation. For disc-first #270,
prefer the smallest rule that implements the starter presets without surprising
existing projects.

## 11. Enablement And Disabled-State Preservation

Applying a preset may enable intended visible roles. It must preserve disabled
state data even when it changes an `enabled` flag.

Required rules:

- Untargeted roles remain unchanged.
- Targeted roles may be enabled only when the preset explicitly says they are
  intended visible elements.
- Disabling a role as part of a preset should be avoided for #270 unless the
  behavior is explicit, documented, and tested.
- Toggling enablement must preserve payload, image source, custom uploads,
  selected values, layout, scale, frame settings, text content, and metadata
  source state.
- Disabled features must continue to hide dependent controls, omit preview
  rendering, and omit PNG export rendering.

This mirrors current optional visual feature behavior and the existing tests
around disabled-state preservation.

## 12. Application Contract

The following is the implemented/foundation application model. Future
application-level workflow semantics defer to
[`DISC_LAYOUT_PRESET_WORKFLOW_CONTRACT.md`](DISC_LAYOUT_PRESET_WORKFLOW_CONTRACT.md).

Preset application should be an explicit command that updates normal project
state through existing feature owners or focused domain helpers. It should not
create renderer-specific state, export-only state, or App-level layout logic.

Application rules:

- Resolve the target surface first.
- Resolve each preset role target to the current feature owner for that
  surface.
- Apply only fields declared by the preset and supported by the current owner.
- Keep role adapters editor-specific: disc, case front, case back, and spine
  can share neutral preset definitions, but state updates must respect each
  surface's actual state shape.
- Preserve preview/edit/export parity by changing the same state that current
  preview, export, and save/load paths already consume.
- Keep orchestration thin in `App.tsx`; substantive mapping, layout, and state
  transitions belong in focused modules or hooks.
- Treat unsupported role targets as no-ops with testable diagnostics or
  developer-visible validation, not as silent schema mutation.

A future implementation may use a shape like this as a conceptual guide:

```ts
type RoleBasedPreset = {
  id: string
  label: string
  targetSurface: 'disc-label' | 'front' | 'back' | 'spine'
  roleTargets: readonly RolePresetTarget[]
}
```

This is illustrative only. #269 does not add this type to source.

### Guided Layout Identity And Versioning

Guided layouts add project-specific workflow state beside the reusable generic
preset definition. Their stable compatibility identity is the pair of guided
layout ID and positive safe-integer version. The version is declared and is not
inferred from coordinates, slot order, or slot count. Classic Top Title begins
at version `1`; its compatibility ID resolves to the canonical
`builtin:disc-preset:classic-top-title` definition instead of owning another
copy of Classic geometry.

Reapplying the same guided ID/version preserves valid omission and completion
progress. Changing guided layout ID starts a new workflow, clears unrelated
progress, and seeds slots already satisfied by the new preset application's
authoritative next owner state. Moving to another supported version of the same
ID preserves omitted and completed semantic slot IDs that still exist and
discards removed or unknown IDs; newly introduced slots begin included and
incomplete. Unsupported IDs or versions fail safely. Schema `0.2.0` persists
this active identity plus independent canonical `omittedSlotIds` and
`completedSlotIds` under `editor.guidedLayout`; it does not persist preset
geometry, a resolved definition, owner state, labels, focus, or menu state.

### Implemented Generic Disc V1 Contract

The implemented Disc V1 definition refines this earlier sketch. A definition
contains only JSON-compatible identity, compatibility, ordered slots, normalized
content/action regions, visual layers, and allowlisted placement intents. The
runtime registry returns immutable definitions and small menu summaries. Project
workflow state, project omissions, feature-owner content, and future storage
library metadata remain separate domains.

V1 placement intents support point-centered fixed or `contain-region` owners,
straight Disc text, Background legacy-cover or `contain-region` placement, and
the enabled operating-system-mark group. The size-policy parser is strict and
immutable:
`fixed-scale` retains one finite positive scale, while `contain-region` requires
`allowUpscale` and permits only validated `maximumScale` and `insetPercent`
optionals. There is no synonymous `fit-region` size policy. V1
does not serialize callbacks, owner property paths, DOM identifiers, project
object IDs, curved text approximations, or unimplemented repeatable placement
kinds. Repeatable screenshots, Additional Artwork, and additional logos require
a later validated format/intent extension paired with real owner adapters.

```ts
type DiscPresetSizePolicyV1 =
  | Readonly<{ mode: 'fixed-scale'; scale: number }>
  | Readonly<{
      mode: 'contain-region'
      allowUpscale: boolean
      maximumScale?: number
      insetPercent?: number
    }>
```

An absent `insetPercent` means zero. `maximumScale`, when present, is finite,
positive, and no greater than `DISC_PRESET_OWNER_SCALE_MAX`; `insetPercent` is
finite, at least zero, and less than 50. The parser reconstructs frozen values
from `unknown`, rejects extra keys, and round-trips through JSON without adding
defaults that were omitted.

The nominal definition is reusable serialized data. A resolved Disc preset is
transient template-specific data: it records the source preset ID/revision,
active template ID, nominal and resolved regions, per-slot resolution status,
placement intents, and structured warnings. Template-level resolution may clip
a region to normalized Disc bounds or reject/mark a region that cannot intersect
the safe annulus. A content-aware adapter may return one exact slot patch after
owner-specific fitting; the engine validates slot identity and merges at most
one patch per invocation without changing nominal geometry or slot order. No
resolved preset is saved to the project schema. This template-compatibility
intersection check does not authorize a second annulus/hole shrink after a
Classic owner has been fitted to its resolved rectangle.

Application planning consumes a resolution result plus a trusted adapter
registry and focused semantic owner-state slices. Unsupported slots are skipped.
A missing adapter or intent mismatch produces a structured warning and a partial
plan while other valid placements continue. A rejected resolution produces no
updates. Concrete adapters now emit immutable discriminated layout updates for
title artwork, Rating, Media Format Mark, primary logos, Disc text, and
Background. Each variant contains only placement-owned fields; arbitrary object
patches, enablement changes, payload copies, and dynamic property paths are
forbidden. Classic now consumes this plan through the focused app-domain
compatibility wrapper. Disabled title artwork/text, Rating, Media, primary
Developer/Publisher Logos, and copyright receive dormant layout while remaining
disabled. A missing point-owner asset receives only region-center seeding and
its existing dormant scale; the later first valid asset is the event that
supplies canonical bounds and completes the target-specific contain fit.
Background content and enablement are likewise preserved. Only
already selected, enabled, renderable OS marks receive grouped layout updates.
The two non-Classic built-ins remain transitional legacy callers.

Successful or accepted-partial Classic application retains a transient
canonical preset ID/revision and latest template-resolved definition for
guidance plus targeted point-owner, Title-text, OS, and Legal application. That
state is deliberately not
serialized. Project load restores schema `0.2.0` guided workflow metadata and a
focused post-restore boundary maps its valid layout identity to the canonical
preset, resolves the restored template, performs content-aware Legal slot
refinement, and records the transient active preset state. Title owner geometry
is not reapplied during reconstruction; the restored transient policy enables a
later semantic Title change to target-refit. The reconstruction
does not dispatch its planned owner updates, infer identity from coordinates,
or duplicate resolved geometry into the project file. It preserves targeted
late contain fitting, Title-text fitting, OS grouping, and Legal refitting after
load.

Persistent completed/claimed slot progress is recorded only by explicit owner
domain events and one-time activation seeding. It stays independent from live
owner-filled and omission state; clearing or disabling an owner does not
resurrect a completed guide. `Include again`, `Show guide again`, and `Reset
guided progress` affect only workflow presentation. Contain-fit application
never reads or mutates omission/completion state, and workflow actions never
change fitted owner placement.

## 13. Manual Fine-Tuning And Reset Contract

A preset is a starting point, not a lock. After applying a preset, users must be
able to fine-tune layout through the same controls that work today.

Manual edits after preset application should:

- update normal feature-owned project state;
- remain visible in preview;
- export the same way they preview;
- save and load normally;
- not be overwritten unless the user explicitly reapplies a preset or chooses a
  reset action.

Operating System Marks are the deliberate grouped-slot exception. Selecting,
deselecting, enabling, or disabling a mark, or changing an asset/source/theme
in a way that can affect renderability or bounds, reflows every currently
eligible OS mark inside the active preset's resolved group region. This may
replace manual OS positions. It never moves another preset target, and ordinary
unrelated project edits do not trigger regrouping.

Point/image owners are the targeted contain-fit exception. A successful first
asset, replacement, retained-asset enablement, or semantic source/theme/value
change that can alter canonical bounds refits only its matching active-preset
target. Direct point-owner `x`, `y`, and scale edits remain normal owner state
and do not refit. Title artwork, primary Rating, primary Media Format Mark, and
primary Developer and Publisher Logo changes are independent; supplemental USK
and additional logos never participate.

Title text follows the same event boundary. Canonical content and
fit-geometry-relevant style changes may refit only `game-title.text`, while
direct layout edits do not. Its straight, centered, template-aware preferred
size may shrink to 8pt in 0.25pt steps, with no border-seeking enlargement of
short titles.

Legal text is the focused content-fit exception. Direct Legal `x`, `y`, width,
point-size, and other layout edits remain normal owner state and do not trigger
an immediate refit. While a compatible preset remains active, changing Legal
enablement, canonical resolved content, rich-text source, font family, bold, or
italic refits only `legal.copyright` and may replace its manual placement.
Style reset/preset actions also refit. Explicit full preset reapplication
restores the preset Legal center and fit. No effect watches owner coordinates,
and no unrelated text row is reapplied.

Reset behavior should remain feature-owned for #270. Existing actions such as
reset title artwork layout, reset rating badge layout, reset logo layout, reset
additional artwork element layout, and reset disc text layout should continue
to reset to their feature defaults unless #270 intentionally introduces a
preset-scoped reset command.

Open design decision: whether a future generic Disc preset model stores "last
applied preset" or "dirty since preset" metadata. Case is no longer evidence
for that open question: schema `0.4.0` explicitly persists the focused Case
attachment/configuration projection while excluding it from content-only dirty
comparison.

## 14. Save/Load Normalization Expectations

Current schema `0.4.0` does not store generic role-preset identity or resolved
preset geometry. It stores resulting feature-owned state, retains the focused
Disc guided-workflow metadata introduced in schema `0.2.0`, and adds one narrow
Case `caseInsertLayoutPreset` persistence envelope. It also stores one exact
format-1 `reservedArtworkViewport` on supported Case repeated-artwork slots;
that value is ordinary owner state, not a catalog definition or plan.

The Case lifecycle companion contains canonical attachment state and an
application revision but no shadow aggregate. Save captures its validated
persisted projection coherently with the authoritative Case aggregate at
`ProjectSession.project.caseInsert`; derived identities, authorization/CAS
data, and adoption evidence remain session-only. Opening legacy schema `0.1.0`
or `0.2.0` creates an explicit unattached revision-zero Case application unit
without inferring attachment from saved values. Opening either schema `0.3.0`
or `0.4.0` validates and reconstructs the explicit envelope without running planning,
Apply, Reapply, Detach, adoption, or catalog rediscovery. Attachment and its
application revision remain excluded from content-only dirty comparison.
The pure `0.3.0 -> 0.4.0` migration changes only the version; Case normalization
supplies canonical omitted viewport state and never infers it from geometry,
`fit`, source aspect, attachment, or catalog data.

The implemented Disc preset application writes normal existing
layout/enablement fields. In the current model:

- the generic selected preset identity and resolved definition are not
  persisted;
- save/load persists the resulting role layout through existing project fields;
- schema `0.2.0` introduced, and schema `0.4.0` retains, active guided layout
  identity/version and independent canonical `omittedSlotIds` and
  `completedSlotIds`;
- a missing completion array in an otherwise valid `0.2.0` project normalizes
  to empty, while `0.1.0 -> 0.2.0` invents no workflow or completion history;
- project load reconstructs transient generic preset state from the explicit
  guided layout mapping after restored template/owner state is available,
  without applying owner placement;
- before that reconstruction, the exact guided layout ID/version and canonical
  preset revision authorize normalized saved placement to replace the ordinary
  safety-clamped value only for resolved/adjusted guided slot owners; unknown,
  rejected, and unsupported mappings keep the clamp, and adjacent additional
  logos, supplemental USK, technical/additional artwork, and unrelated text
  remain clamp-owned;
- completion is seeded from satisfied owners only when a new/different layout
  activates and is otherwise recorded only by semantic user events;
- the reusable `contain-region` policy and transient resolved fitting result
  remain definition/runtime data rather than new project-schema fields; and
- fitted `x`, `y`, scale, and text layout persist through their existing feature
  owners, preserving preview, export, and save/load parity under current schema
  `0.4.0`.

Any future generic Disc persistence or Case persistence beyond the focused
schema `0.4.0` envelope and repeated-artwork viewport field must:

- update `PROJECT_FILE_SPEC.md`;
- register schema/version/migration behavior in the project schema layer;
- tolerate migrated `0.1.0` projects with no guided workflow fields;
- tolerate unknown or removed preset IDs;
- never block loading a project just because a preset ID is missing;
- preserve user-provided assets, text, disabled state, selected sources,
  placement, scale, and export options where possible.

If preset identity is added later, it should be informational and useful for
explicit reapply or UI display. The saved feature-owned project state remains
the source of truth for preview, editing, export, and compatibility.

## 15. Grouped Platform-Mark Placement

Disc layout code exposes a pure grouped platform-mark placement capability for
presets that need to arrange existing operating-system marks inside one
normalized region. The helper uses `PlatformMarkValue` as stable identity and
the canonical platform-mark option order. Selected assets are materialized
through the existing project accessor, and built-in fallback artwork counts as
renderable only where the normal platform-mark owner also treats it as valid.

The helper positions only marks that are already selected, enabled, and
renderable. It never selects, enables, disables, imports, or substitutes a
mark. Returned immutable updates contain only identity, `x`, `y`, and `scale`,
so source, theme, custom images, inference metadata, and every unrelated field
remain owner state.

Preset contain placement uses normalized Disc coordinates, the declared inset,
a stable fixed gap, and the canonical mark order. It evaluates centered one-row
and balanced two-row candidates. Each candidate reserves its fixed horizontal
and vertical gaps before deriving the common scale, chooses the valid
arrangement with the largest common scale, and preserves each mark's aspect
ratio. The final union remains centered on and fully contained by the requested
region, uses the nearest limiting rectangle edge unless policy-capped, and
remains pairwise non-overlapping. The resolved rectangle is authoritative, so
preset contain placement neither shrinks nor offsets the group for the safe
annulus or center hole. Invalid rectangles or fixed-gap arrangements that cannot
fit return a typed no-op failure without mutating owner state. Existing
non-preset callers may continue through the legacy preferred-scale and
offset/clamp path.

Classic Top Title now adopts this capability for its Operating System Marks
slot at normalized region `50, 73, 28, 10`. The preset applies only returned
`x`, `y`, and `scale` values to already selected, enabled, renderable marks.
It never selects or enables marks. A typed no-op or impossible result preserves
the complete owner state unchanged.

The same grouping runs after later selection, per-mark enablement, custom asset
upload/removal, and source/theme changes while the exact compatible preset
revision remains active. It receives the already-computed next platform state,
uses the resolved region rather than copied Classic coordinates, and merges
only `x`, `y`, and `scale`. Direct x/y/scale edits and layout reset do not invoke
targeted placement, which prevents placement-update recursion. Explicit preset
reapplication still runs the full application engine.

## 15.1 Classic Top Title Exact Guided Contract

Classic Top Title exposes eight expected-content slots: Game Title, Background
Image, Rating Badge, Media Format Mark, Operating System Marks, Developer Logo,
Publisher Logo, and Copyright / Legal Text. Game Info Logos and Company Logos
remain sidebar groupings rather than guided slots.

Rating, Media, and OS validity resolve independently. Developer and Publisher
also resolve independently. The preset no longer auto-enables Media Format and
does not enable Rating, OS marks, either primary logo, or Copyright. Existing
enabled/renderable content is repositioned while text/assets, selected values,
sources, themes, custom images, and disabled state remain feature-owner data.
Classic's Title artwork, primary Rating, primary Media, primary Developer, and
primary Publisher point intents use uncapped zero-inset `contain-region` with
upscaling allowed. Their canonical preview/export bounds stay centered
inside their unchanged exact slot regions and stop at whichever X or Y edge
limits uniform scaling first. Primary Developer/Publisher built-in fallback
placeholders supply valid renderable dimensions and follow that same rule;
truly dimensionless targets preserve scale until valid bounds arrive. Operating
System Marks use the same rectangle-authoritative policy through strict centered
common-scale grouping after reserving their fixed gaps. Title text uses its
template-aware preferred point size, 8pt minimum, and 0.25pt steps. Legal's
nominal `50, 85, 46, 8` region is measured against its canonical
manual, metadata, or rich content; the same final resolved region/status drives
its guided placeholder and retains 7pt/3pt/0.25pt behavior. Neither text owner
receives a post-fit annulus/hole reduction. Background is centered uniform
contain, not cover: its final scale stops when the first X or Y rectangle edge
is reached without stretching or preset-driven cropping. Generic preset
identity, resolved runtime definitions, geometry, and derived live owner-filled
lifecycle facts are not persisted. Schema `0.2.0` introduced, and current
schema `0.4.0` retains, the focused Disc guided-workflow layout ID/version plus
independent omitted and completed slot IDs.

## 16. Disc-First Implementation Guidance For #270

#270 should start with explicit named Disc Label presets.

Recommended disc-first scope:

- define built-in preset identities and labels;
- target only Disc Label roles;
- update existing feature-owned disc state through focused helpers;
- use current layout defaults where appropriate;
- add focused unit tests for role-to-state application;
- prove disabled-state preservation for any preset that changes enablement;
- avoid save/load schema changes unless the issue scope explicitly changes.

Recommended initial role coverage:

- Background Image;
- Game Title;
- Game Info Logos;
- Company Logos;
- Legal Info;
- Additional Artwork, bounded to current `elements[]` behavior;
- Additional Text, bounded to fixed disc text rows.

Recommended exclusions for #270:

- case front/back/spine presets;
- marketplace/user-authored preset editing;
- arbitrary role/layer authoring;
- renderer/export changes;
- Steam Branding preset targeting unless explicitly added;
- new crop/focal-point schema;
- saved preset identity unless paired with schema/migration work.

Validation for #270 implementation should include source tests around preset
application, disabled-state preservation, save/load round trips when state
changes are persisted through existing project fields, preview/export parity
tests where practical, and manual Tauri verification for user-visible editor
behavior when UI is added.

## 17. Case/Spine Pure Apply, Reapply, Detach, And Adoption Checkpoints

Reviewed Case Apply, Reapply, and Detach now reach the lifecycle store through
the separately governed Case workflow and accessible presentation; automatic
or import-driven application remains absent.
Pure first-time Apply planning, its atomic detached transition, the authoritative
detached applied-configuration domain, exact customization detection, and pure
same-preset Reapply planning/transition plus pure complete-footprint Detach
planning/transition, pure atomic application adoption, and pure lifecycle-owned
application-adoption preparation/commit are now implemented.
Their target workflow and ownership boundary is now defined by
[`CASE_INSERT_LAYOUT_PRESET_WORKFLOW_CONTRACT.md`](CASE_INSERT_LAYOUT_PRESET_WORKFLOW_CONTRACT.md),
and its strict definition-format-1/2 parser, one-identity/two-revision production
catalog, concrete-region/basis
validation, compatibility foundation, lifecycle-detached normalized Case
snapshot adapter, stable exact assignment resolution, immutable planner,
content-bound review/consent identity, pure atomic first-Apply transition,
candidate validation, customization detector, Reapply planner/transition, and
pure Detach planner/transition now exist. The
resolver expands region/Front/Back/Spine/complete scopes, preserves complete
Tray versus Back Panel and left/right identity, and distinguishes disabled,
missing optional/create-empty/required, ambiguous, stale, incompatible, invalid,
and unsupported bindings. The planner consumes only that frozen resolution and
emits deterministic typed direct layout proposals plus exact reviewed object-
creation and reserved-viewport actions, preservation, skip, deferred/clipping
warning, blocker, consent, no-op, source/presence precondition, and field-
footprint data. The transition consumes only one
reviewed, consent-complete, still-current frozen plan, preflights exact stable
addresses and current semantic values, then returns one detached deeply frozen
Case aggregate and uninstalled configuration candidate or neither on failure.
It does not resolve or plan again, install/commit, persist, render, or mutate
caller input. Candidate validation returns one deterministic deeply immutable
detached configuration only when its exact owned-field values agree with the
transition aggregate. Customization detection later compares only that
configuration's direct stable-address footprint, preserves ownership after
divergence, and treats source revision as historical while guarding session and
template continuity. Historical formats 1/2 own only numeric layout values;
format 3 adds tagged object-presence/layout/fit/viewport ownership while image
content/source/label/frame/enablement/order remain unowned. Unsupported format-1
action-region/creation and text-fitting work fail closed, so issue #181 remains
authoritative.

The separately versioned pure reserved-artwork viewport owner does not alter
that definition-v1 failure behavior. It can independently resolve an exact
assignment-bound physical frame through exact preset/revision-bound template compatibility
and template millimeters, then return source-deferred,
Contain, centered Cover, or exact non-destructive source-window evidence with
strict target capabilities and clipping/consent identities. A pure adapter can
now adopt canonical success into ordinary repeated-artwork fit/layout/viewport
state, schema `0.4.0` can persist it, and one shared artifact drives runtime
preview/export/text/preflight geometry. Jewel Case Essentials revision 1 remains
exact and emits no viewport or creation action. Strict revision 2 under the same
canonical ID is now the first production consumer: only the exact three Tray
screenshot assignments declare reviewed empty-slot creation and
`backPanelSafe` Cover viewports. UI fitting/focal/zoom controls remain separately
absent.

Revision 1 remains canonical JSON SHA-256
`895ec63485daea765bddcf00dadb13c397c1dd0b6c4ba0c29e8d542e9d36d3f1`;
revision 2 is
`b31f291e474f77c9c34ed3d71e1ab1d95807c7f8e05a9cfd64c17047d15347d0`.
The catalog retains both exact revisions under one ID but publishes one latest
revision-2 summary. Detached selection stays neutral until the user chooses
that option; an attached revision-1 project reports stale, Reapplies revision 1,
and never upgrades automatically.

Reapply planning consumes the
validated configuration and still-current report, one exact current normalized
aggregate/snapshot/context, one directly supplied same-canonical-ID exact
definition revision, and one explicit overwrite/preserve policy for every
retained customized field. It reuses shared resolution/layout-proposal owners
without invoking first-time Apply planning, rerunning detection, or consulting
the production catalog. Overwrite is consent-gated; preserve performs no write,
retains ownership/provenance/prior last-applied value, and stays customized.
New, retired, and moved addresses remain explicit, and its projected next
footprint is non-authoritative. Reapply execution consumes only that exact
reviewed plan plus its named configuration/report, exact review acceptance,
every exact declared material-consent acceptance, and the still-current Case
aggregate/context. It treats the plan as a strict compare-and-swap boundary,
rechecks every address/value/enablement fact without planner, detector,
compatibility, resolver, catalog, geometry, or renderer execution. Historical
definitions apply exact numeric layout writes through the shared immutable
aggregate-field owner; revision 2 additionally recomputes authentic viewport
evidence and may execute reviewed exact missing-slot recreation and fit/viewport
adoption. A presence-owned missing slot produces one actionable customization;
dependent owned values are unavailable observations, not separate policy
prompts. Overwrite may recreate it atomically. Preserve leaves it absent,
retains its complete footprint and prior baselines, and writes nothing.
Otherwise Preserve retains current
value, ownership, prior last-applied value, and historical provenance; new
claims may be configuration-only; retirement never writes; movement remains
retirement plus claim. Success returns one coherent deeply immutable detached
aggregate plus a validated authoritative domain configuration that remains
explicitly uninstalled and unpersisted; failure returns neither. Jewel Case
Essentials exact revisions 1 and 2 plus installed attachment/persistence now
exist through later focused owners. Detach planning consumes
only one validated authoritative configuration plus the exact still-current
normalized aggregate/snapshot/session/revision/template context. It performs
direct stable-address validation without selected definition, catalog,
resolver, compatibility, customization detector, report, or Reapply policy;
then emits one complete deterministic release footprint, one exact current-value
preservation per owned address, a configuration-level warning, future
compare-and-swap preconditions, review/plan identities, and a non-authoritative
no-ownership projection. Clean and customized values are preserved identically;
there are zero aggregate writes and no next configuration. Detach execution
consumes that exact deeply frozen reviewed plan, independently validates its
authoritative source configuration and exact review/empty-consent evidence, and
rechecks the complete session/revision/template/snapshot/address/value/
enablement compare-and-swap boundary before constructing output. Success
returns one deeply immutable unchanged-semantic aggregate plus deterministic
authoritative configuration-release evidence; it releases the complete
footprint, preserves present or absent created-slot state plus every current
content/source/label/frame/enablement/layout/fit/viewport/order value, performs
zero writes, returns no next applied configuration, and
explicitly remains unadopted by application/store state. Failure returns
neither. It runs no planner, detector, resolver, compatibility/catalog,
Apply/Reapply, writer, geometry, renderer, persistence, schema, UI, store, or
runtime owner. Back Panel and complete Tray remain distinct, left/right Spine
remain independent, mirror mode cannot redirect execution, and repeated objects
resolve by exact stable ID. The pure transition itself owns no store dispatch,
persistence/schema, UI, or runtime application. Separate later checkpoints now
provide lifecycle installation, persistence/recovery, presentation-neutral
workflow orchestration, and accessible Case invocation. Those adapters consume
the pure transition without moving its decisions into UI. The production
catalog contains one canonical Jewel Case Essentials identity, exact revisions
1 and 2, and one latest revision-2 summary. Exact attached revision, never
latest substitution, owns Reapply.

The pure configuration-attachment/application-adoption model is now also
implemented. It wraps the unchanged validated configuration in exactly one
application-level `attached` state or represents authoritative absence with one
canonical `unattached` state. `detached-uninstalled` remains configuration
artifact provenance and is not overloaded as installed state or a Detach
tombstone. One Case assignment snapshot and one attachment wrapper form the
pure atomic application unit; raw plans, reviews, configurations, and release
records are not adoption authority. The legal state edges are absence to exact
Apply configuration, exact Reapply source to exact successor configuration, and
exact Detach source to absence. A pure classifier rejects missing, different-
source, replayed, or tombstone attachment edges, while operation-discriminated
results and receipts prevent an operation from naming the wrong
attachment action or successor-state shape.

The antecedent transition-evidence amendment is now implemented. The assignment
snapshot keeps its session/revision/template context identity distinct from one
deterministic identity for the complete normalized Case aggregate. That content
identity covers every Cover, Tray, left/right Spine, mirror, export, owner,
enablement, stable-ID, payload/provenance, text/style, layout, and semantic array
fact; record key order is canonical while semantic array order is preserved.
Apply binds canonical source absence to one exact successor configuration.
Reapply binds exact source/result aggregates and source/successor configurations.
Detach proves its returned unchanged-semantic clone has the same complete
identity as the checked source, binds the exact source configuration/release,
and names canonical successor absence.

All three successes now carry exact context/plan/review/consent lineage, an
operation-discriminated transition identity, one whole-success identity, and
`applicationAdoptionStatus: not-adopted`. Strict validators recompute complete
aggregates, endpoints, nested identities, and whole-success coherence and reject
aggregate/configuration substitution or authentic fragments mixed across
executions. The adoption model returns only opaque branded inert evidence that
remains `not-adopted`; it does not mutate application state.

The separate pure application-adoption transition consumes only that opaque
evidence plus one exact current immutable application snapshot. It safely
revalidates the complete operation/version/whole-success chain and every
project/session/revision/template, aggregate, attachment, configuration, and
release compare-and-swap fact. Apply returns the exact result aggregate with
the exact promoted configuration attached; Reapply returns the exact result
aggregate with its distinct successor configuration; Detach returns the exact
unchanged-semantic aggregate with canonical authoritative absence and no
tombstone. Every successful edge increments the application snapshot revision
exactly once and emits one deterministic deeply immutable receipt binding both
application identities, whole-success identity, both aggregate identities,
attachment/configuration/release identities, and source/successor context. A
failure returns no successor, receipt, adoption identity, or actionable
transition structure. The pure transition invokes no planner, operation
transition, detector, resolver, compatibility evaluator, catalog, aggregate
writer, lifecycle/store, persistence, schema, UI, or runtime owner.
Legacy/incomplete evidence remains `aggregate-evidence-insufficient`.

The source adoption owner also validates one complete versioned,
operation-discriminated adoption-success bundle for Apply, Reapply, or Detach.
The bundle retains the exact current application snapshot, opaque audited
`not-adopted` evidence, and adoption success. Its audit reconstructs the
canonical expected adoption result and requires the supplied success and
existing receipt to match exactly. This is the lifecycle preparer's only
adoption-success input; it does not accept loose receipt, aggregate, attachment,
configuration, revision, or raw-evidence fragments.

The lifecycle representation is implemented separately in
`src/lifecycle/caseInsertPresetSessionApplication.ts` and the discriminated
Case branch of `ProjectSession`. Persisted Case content remains the sole
aggregate at `ProjectSession.project.caseInsert`; the companion binds only one
canonical attachment, one distinct application revision, the exact assignment
snapshot context, and the deterministic application-state identity. Strict
capture reconstructs the complete application snapshot from those authorities
and rejects divergence rather than retaining a second mutable aggregate.

New and Open Case sessions initialize canonical authoritative `unattached` at
application revision zero. Committed Case editor synchronization preserves the
exact attachment, advances the existing project/content revision under its
current canonical-content rule, and advances application revision exactly once
only when the reconstructed Case application snapshot changes. Canonical
content no-op advances neither counter; content changes outside the Case
aggregate do not advance application revision. Lifecycle equality observes the
complete companion, while dirty comparison, baseline adoption, Save, and schema
projection remain content-only. The pure snapshot's existing
`projectRevision` spelling receives this distinct application revision at the
lifecycle projection boundary.

The same owner can represent exact Apply, Reapply, and Detach pure successor
application snapshots without incrementing their revision. The pure
`src/lifecycle/caseInsertPresetSessionApplicationCommit.ts` boundary consumes
one exact source Case `ProjectSession` plus the source-owned validated-success
bundle and prepares one deterministic, operation-discriminated authorization
envelope retaining the complete detached source session, complete detached
successor session, and bundle. Its commit function re-audits that entire
envelope and performs exact full-session compare-and-swap against one separately
supplied current session. Session identity, both revisions, template/assignment
context, aggregate, attachment/configuration, every unrelated project field,
path, format, baseline, route, display identity, and remaining session metadata
are therefore checked together.

Success returns exactly one complete successor `ProjectSession` and the
existing operation-discriminated adoption receipt atomically; failure returns
neither, and the adapter does not mint a second receipt. An aggregate-changing
operation advances persisted-content revision exactly once; aggregate-semantic
no-op Apply/Reapply and aggregate-unchanged Detach retain it. Every legal
attachment edge carries the adoption transition's already-advanced application
revision without incrementing it again. Consequently, there is no exact
application-domain no-op: attachment/application state changes even when
aggregate semantics do not. `detached-uninstalled` remains configuration
provenance, never attachment absence or a tombstone. This pure adapter itself
owns no store dispatch, persistence, schema, save/load recovery, UI, catalog,
workflow/busy/feedback/history, or runtime behavior. Separate later checkpoints
now provide lifecycle installation, persistence/recovery, a presentation-neutral
workflow owner, the one-identity/two-revision Jewel Case Essentials production
catalog, and
accessible Case presentation/invocation. Issues #168, #149, #181, and #281
remain open at baseline `923f7b7f`; #305 is closed after its exact-bound fix
merged in PR #383. Earlier checkpoint acceptance remains scoped to its own revision.

Remaining areas:

- Additional Case Front definitions for cover background, title, logos, legal
  info, additional artwork, and additional text.
- Additional Case Back definitions and structured composition for screenshots,
  description, feature bullets/callouts, requirements, legal info, logos, and
  additional text.
- The distinction between Case Back Screenshots and generic Additional Artwork.
- Additional Spine definitions for title/logo, background, company logo, media
  format, game info logos, legal info, and extra text/artwork.
- Spine mirroring/editing setup. Mirroring is an editing mode, not a packaging
  role target, unless a future issue explicitly designs editing-mode presets.
- Steam Backup branding on Spine. Current taxonomy notes it as a visible spine
  role but also a setup/branding output; future work should decide whether it
  is a preset target.

## 18. Non-Goals And Invariants

Non-goals:

- Do not implement presets in #269.
- Do not add UI controls in #269.
- Do not implement preset marketplace or arbitrary user-authored presets.
- Do not change save/load schema in #269.
- Do not change renderers or export behavior in #269.
- Do not move existing controls in #269.
- Do not add layout logic dumping grounds to `App.tsx`.

Invariants:

- Existing project files must load safely.
- Existing blank-project workflows remain valid.
- Preview, edit, export, and save/load parity must be preserved.
- Optional visual features must hide dependent controls while disabled,
  preserve disabled-state data, and omit disabled visuals from preview/export.
- Feature owners remain responsible for their own state, reset/clear behavior,
  source switching, upload/import behavior, rendering, export, and project
  normalization.
- Setup/workflow controls such as Project File, Export Options, Template,
  metadata import, and surface editing modes remain outside packaging role
  presets unless a future issue explicitly changes that boundary.

## 19. Unknowns And Decisions Needed

Open decisions before or during #270:

- Whether preset-domain role IDs should match current UI shell IDs or use a
  separate stable ID namespace.
- Whether future generic/Disc presets may create missing repeated slots. Case
  is settled only for the closed Jewel Case Essentials revision-2 targets.
- Whether a preset may disable untargeted visible roles, and how that would be
  surfaced to users.
- How to distinguish title artwork, title text fallback, and title text
  visibility in a preset.
- Whether Steam Branding belongs in disc role presets later.
- Whether broader Disc/generic role-preset identity and customization metadata
  should gain schema ownership beyond the focused schema `0.4.0` Case envelope.
- How future definitions beyond Jewel Case Essentials expose interactive
  fitting/focal/zoom behavior. Revision 2 now binds its exact three viewport
  actions and warning/consent evidence into Apply/Reapply configuration format
  3; revision 1 remains exact and is never reinterpreted or upgraded.
- How case back Screenshots and Additional Artwork should diverge in state and
  UI.
- How spine mirroring should interact with preset application if spine presets
  are added later.

## 20. Related Issues And Docs

Related issues:

- #168: parent layout preset and role-based editor hierarchy direction.
- #267: role hierarchy and object-role model.
- #269: this role-based preset model and application contract.
- #270: starter Disc Label layout presets.
- #271: role navigation shell design boundary.
- #272/#274: visible role-panel migration work and case/spine role-panel follow-up.
- #48: broader project schema validation/migration support.
- #126/#149: case insert finish-line and structured case/spine layout work.

Related documents:

- `PACKAGING_ROLE_MODEL.md`
- `CASE_INSERT_LAYOUT_PRESET_WORKFLOW_CONTRACT.md`
- `GUIDED_PRESET_SLOT_MODEL.md`
- `ISSUE_271_ROLE_NAVIGATION_SHELL.md`
- `SOFTWARE_DESIGN_DOCUMENT.md`
- `PROJECT_FILE_SPEC.md`
- `REPO_ARCHITECTURE_INVENTORY.md`
- `DISC_EDITOR_LAYER_ORDER.md`
- `CASE_INSERT_EDITOR_LAYER_ORDER.md`
