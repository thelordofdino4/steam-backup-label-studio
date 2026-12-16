# Resolved Layout Inputs

> Status: Integrated Disc background layout and Case artwork viewports, with a shared line/run coordinate space for rotated Case text.
> Purpose: Track #371's shared physical-layout boundary without introducing a universal renderer.
> Authority: The SDD owns architecture; source owns current behavior. This document does not complete #363/#365 or change saved schemas.

## Owner inventory

| Element / concern | Existing authoritative inputs | Adapters and remaining boundary |
| --- | --- | --- |
| Disc background | `image/backgroundImage.ts`: active-content cover fit, resolved content/interaction rectangles, disc clip, offset limits | `useBackgroundImage`, `BackgroundLayer`, `drawBackgroundArtwork`, pointer clamps and measured selection outlines now share this geometry. The old CSS-percent size derivation and canvas centering/offset formulas are removed. |
| Other Disc images and marks | `render/imageRenderArtifact.ts`, mark render models, `layout/discElementSafeZone*`, focused project image owners | Percent bounds/source visibility are shared; individual JSX and canvas adapters remain. Future migrations must inventory each owner rather than infer that every image already uses the background contract. |
| Adopted Case artwork viewports | `caseInsert/artworkViewportRenderArtifact.ts`, exposed through the `render/` facade | Already resolves basis, transformed box, source crop, destination/clip rectangles and content visibility for preview/export/interaction. Preserve this owner and its existing integration contracts; do not add a competing Case geometry model. |
| Legacy Case images / physical regions | `layout/jewelCaseLayout.ts`, `jewelCaseFrontLayout.ts`, `jewelCaseBackLayout.ts`, `jewelCaseSpineLayout.ts`, Case safe-zone helpers | Shared millimetre regions and fitting remain authoritative. Legacy and adopted viewport paths are intentionally distinct compatibility cases. |
| Disc text | `discText` layout/SVG owners and `layout/discTextOccupiedRegions.ts` | Visible SVG remains authoritative for straight/curved content and caret/selection adapters. No text, hidden-input, or measurement replacement in this slice. |
| Case text / rotated spines | `jewelCaseBackLayout.ts`, `jewelCaseSpineLayout.ts`, `jewelCaseSpineTransform.ts`, existing text render/input adapters | Retain rich runs, wrapping and transformed caret semantics. Separate DOM/Canvas painting is allowed; final resolved-input parity still requires its focused evidence. |
| Layer order | `editor/layerOrder.ts` | Existing Disc and Case preview/export arrays remain the only semantic ordering policy. No background slice reordering. |
| Viewport / selection | `PreviewViewport`, pointer adapters, `editor/previewElementOverlay.ts` | Pan/zoom is transient. Selection measures the visible registered element and removes viewport scale. It does not invent an independent image-fit rectangle. |

## Disc background contract

`resolveBackgroundImageLayout` returns a frozen numeric artifact in local Disc
preview pixels. It carries the active-content destination rectangle, the full
Disc interaction rectangle, and the circular surface clip. It does not contain
React state, viewport pan/zoom, image bytes, or serialized project fields.
`projectBackgroundImageLayout` converts that artifact uniformly into output
pixels plus the export outline origin; it does not refit the image.

The existing background owner still chooses enabled state, image metadata,
scale and offset. `getBackgroundDrawSize` remains the sole active-pixel cover
fit calculation. Offset limits derive from the resolved content/interaction
extents, with the existing 0.1-step rounding and final-edge travel preserved.
Background artwork intentionally is not safe-zone-clamped like a logo: its
image can travel until its last edge touches the opposite disc edge.

The background owner resolves authored local offsets against the optional
[coordinate size](PROJECT_FILE_SPEC.md#disc-background-coordinates). Both
preview and output project that layout to their own size. The drag adapter
converts pointer displacement from the displayed width into authored units
before using the same limits as the sliders. Neither moving a window nor
changing the zoom writes a document edit.

The preview hook derives the artifact; `BackgroundLayer` only maps its numeric
fields to CSS. The parent Disc surface clips the preview layer stack once;
the PNG adapter likewise preserves the existing stack clip without applying
its antialiased edge twice. Standalone background drawing consumes the
artifact's circle. The registered editable element remains the full disc surface,
including empty space around a scaled-down image. Dragging and selection must
not silently shrink to the visible image bounds. Disabled and fully transparent
backgrounds expose neither a rendered image nor an image hit target.

`getDiscPreviewCoordinateSize` reads the untransformed local border-box width,
matching the existing pixel drag basis. The sizing hook and PNG invocation use
this same boundary. Previously they read `getBoundingClientRect().width`, which
includes viewport zoom, while drag removed that zoom. The viewport must never
alter saved offsets or exported content coordinates. This change does not
redefine the legacy offset field or convert stored offsets to percentages.

The canvas adapter continues to use `drawImageContent` for source bounds,
including exact uncropped images and proportional stored-to-loaded crop
mapping. It must not introduce a second alpha-bound detector. Physical hole,
guide, outline and other layer behavior stays in the existing Disc exporter.

Legacy missing image metadata remains a compatibility boundary: preview keeps
its square/cover fallback; export retains its loaded-image-size fallback. The
resolved owner is reused for both, but they cannot share identical source
evidence until metadata is available. This slice does not silently change that
legacy behavior or claim its full parity. Empty explicit bounds still mean no
content, not missing metadata.

## Rotated Case text

The spine layout owner fits and clamps the visible text box, then translates
each line and its styled runs into that box's local coordinates. A run's
`left` and its containing line's `left` share an origin before the spine
rotation. The DOM paints spans from the line start, the inline editor measures
caret stops from each run, and the PNG painter uses the same run positions.
Underlines use the resolved line edges. The measured host remains the selection
and drag target. The visual layout, wrapping, active-pixel image fit and layer
order retain their existing owners.

The two-spine regression exercises left, center and right alignment, two
styled runs and a second line through the layout, caret and PNG adapters.
On the December 9 baseline, both noncentered alignments misplaced styled runs
on both spines. The centered controls passed.

## Rotated Case artwork

Legacy spine overlays use the active image's aspect ratio to size the local
box. Their safe-zone clamp, slider limits and avoidance bounds now use the
same rotated rectangle extent as adopted artwork viewports. The local image
keeps its scale and rotation. An oversized legacy box still centers on the
constrained axis. Exact quarter turns retain their original dimensions.
The corner test uses transparent padding, both spines, and five angles from
the one-degree rotation control. It compares the rotated corners at the
slider limits with the safe edges.

## Evidence and acceptance gates

- `backgroundImage.test.ts` checks explicit numeric fit, crop, projection,
  immutability, edge limits and viewport-independent coordinate measurement.
- `backgroundLayout.integration.test.mjs` mounts the real background painter,
  sizing hook, pointer hook and selection overlay, and exercises the real
  canvas painter. It checks active source crop/color/clip output, fitted DOM
  rectangles, transformed pointer deltas, disabled/empty handling, legacy
  fallback, and PNG byte equality across viewport zoom/pan settings.
- Classic Background preset behavioral assertions remain, including the
  limiting 92% contain boundary and alpha-content fit. Its old JSX/CSS/source
  spelling checks are replaced by the mounted consumer tests above.
- Run the complete discovered suite, build, lint and cycle checks for this
  slice. Existing curved text, rotated spine, image-source, preset and
  save/load tests must remain passing; unchanged code alone is not acceptance.

The headless browser tests are adapter diagnostics. Merged [PR #396](https://github.com/thelordofdino4/steam-backup-label-studio/pull/396)
records native Windows Disc background placement and exported PNG equality
across preview zoom, along with the owner's offline placement/crop check.
Its mid-drag cancellation evidence comes from the Windows browser lane.
Track native editor and export observations for other representative elements
on [issue #371](https://github.com/thelordofdino4/steam-backup-label-studio/issues/371).

Case spine artwork drag starts at the resolved visible center. Legacy active artwork and adopted viewports use the plotted rectangle and the banner-adjusted guide for its pointer delta and travel limits. Spine inspector placement uses that guide too. Rotated text move handles receive the ranges for the same avoidance regions used to lay out the visible lines.
