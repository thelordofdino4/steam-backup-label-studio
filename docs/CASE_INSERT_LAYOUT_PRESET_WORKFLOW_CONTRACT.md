# Case Insert layout preset workflow contract

> Status: Current product and compatibility contract for Case layout presets.
> Purpose: Define the user action, the document transaction, the retained historical metadata and their respective owners.
> Read when: Changing Case preset definitions, assignment resolution, application, persistence, controls or preview/export behavior.
> Authoritative source: This document for Case preset workflow. The project file specification owns serialized fields. The Case template owns physical geometry.
> Last reviewed against commit: `369dba951c391d52bf67ddebee00c48b351f9de2` and the #373 implementation.

## Using a preset

Open **Case Layout Presets** in the Case editor. Select a preset, then choose **Apply**. Selection and menu navigation leave the document alone. The editor keeps the selection for subsequent Apply clicks in that session. A changed Apply produces one success toast. An unchanged Apply reports that the layout already matches. An unavailable revision, incompatible layout, busy project or stale session gives the user a reason and leaves their document intact.

The user reviews the composed Cover and Tray directly in the preview. After Apply they can edit, reposition, save and export through the ordinary controls. Only another explicit Apply restores the selected recipe's declared layout and framing. Game updates, reopening a file and switching surfaces do not apply recipes. This implements the [product decision in #168](https://github.com/thelordofdino4/steam-backup-label-studio/issues/168#issuecomment-5389458978).

## Transition inventory

| Family | Responsibility and reachability |
| --- | --- |
| Role definitions, exact catalog lookup, template compatibility and assignment resolution | Active. Identify the selected immutable recipe and bind its fields to stable Case objects in the current document. An optional missing role can skip. Incompatible required targets block the whole operation. |
| Assignment snapshot and resolved layout proposal | Active pure calculation. Capture the current Case input and derive owner-addressed writes, empty-slot creation and viewport actions. The proposal is temporary. |
| Aggregate field writer and artwork action transition | Active pure transformation. Enforce current-value and exact ID preconditions, stage only declared writes, then capture the successor document. Failure returns no successor. |
| Apply command, Case document owner and history | Active. `case.layoutPreset.apply` admits the exact session and content revision under `project.mutation`. A changed proposal installs through `replaceActiveCaseDocumentHead` and the ordinary Case transaction policy. Undo and Redo move one document entry each. An unchanged proposal returns its original head. |
| Panel state and feedback | Active. One session-scoped selector, Apply button, pending state and local result. The application command publishes success once. The workflow menu only focuses the selector. |
| Session preset companion and configuration/footprint validators | Compatibility. Retain a previously saved attachment, its revision and identity, or explicit unattached state. The companion binds to the current document via the existing session owner. New Apply creates no attachment, copies no definition into the project and records no parallel preset history. |
| Save projection and Open reconstruction | Compatibility. Validate saved formats, recognize revision 1 and revision 2 exactly, preserve unavailable or incompatible attachments and allow editing their ordinary document layout. The customization detector classifies the recovered historical footprint. Opening a saved revision does not upgrade or replay it. |
| Reviewed Apply, Preserve/Overwrite Reapply, Detach, adoption and adoption-commit receipts | Superseded operation families. Their pure historical models and tests describe earlier accepted configuration data. No production Apply command, navigation entry, panel or document history operation dispatches these transitions or accepts an authorized successor from them. |
| Separate Reapply/Detach commands, review presentation controller, review acknowledgments and attachment-only history edges | Retired. Their responsibilities in the old interactive workflow ended when the document became the owner of applied layout. |

The current application path is `CaseInsertLayoutPresetsPanel.tsx` → `appCaseInsertPresetWorkflow.ts` → `caseInsertPresetSessionApplicationCommand.ts` → `caseInsertPresetRecipe.ts` → the shared Case document transaction. No recipe runs in a renderer or export adapter. Save/Open compatibility is owned by `caseInsertPresetProjectPersistence.ts` and `caseInsertPresetSessionApplication.ts`. The older [review and configuration design](https://github.com/thelordofdino4/steam-backup-label-studio/blob/369dba951c391d52bf67ddebee00c48b351f9de2/docs/CASE_INSERT_LAYOUT_PRESET_WORKFLOW_CONTRACT.md) documents the provenance of historical configuration fields.

## Exact objects and geometry

The catalog advertises the latest revision of **Jewel Case Essentials**, ID `builtin:case-preset:jewel-case-essentials`. Revision 1 has definition format 1. Revision 2 has definition format 2. Both resolve by exact identity.

- The Front logo assignment is `case.cover.title-artwork` with fixed object `case:cover:title-artwork`. It writes the layout of `templates.cover.titleArtwork`. The title text, developer and publisher marks and additional artwork have their own objects.
- The Back Panel assignments use the Tray safe region. Revision 1 places existing optional screenshots and skips absent ones. Revision 2 reserves `tray-artwork-1`, `tray-artwork-2` and `tray-artwork-3` by ID. Their centers are 17%, 50% and 83% across and 78% down `backPanelSafe`. Each viewport measures 26% by 16% of that region with centered framing and zoom 1. Existing slot order and image bytes survive. Missing slots are created empty and disabled. Other slot IDs retain their own placement.
- Cover and Tray backgrounds, Back Panel text and independent left/right spine roles use the closed placement fields in the exact definition. Applying a recipe preserves user image content and provenance, rich text and styles, visibility, and unassigned fields. The existing artwork owners resolve clipping and fitting and the existing renderers paint the preview and PNG.

## Verification boundaries

Exercise first Apply, repeat after a manual placement edit, unchanged repeat, rejected/stale input, and Undo/Redo across surrounding ordinary edits. Verify exact saved identifiers, enabled/disabled features, artwork, frames and user content after fresh Open. Historical saved fixtures under `fixtures/case-presets/` were produced with the prior revision-1 and revision-2 Apply path. The persistence suite exercises them through production Open, including catalog-unavailable recovery.

For visual acceptance use the repository navigation policy and inspect the native Cover title artwork, Tray screenshot framing and both spine regions. Compare decoded production PNG pixels before and after Apply and after fresh Open. A matching model or a mounted browser assertion alone cannot establish native rendering.

## Named layouts across Front, Back and Spine

Save current layout as preset records one complete Jewel Case arrangement in the local app profile. Each included source role contributes its placement and supported whole-role styling. Disabled roles and empty artwork supply no visual. Repeated screenshots, artwork, marks and company logos match within the same face and role, in order. Apply reports unmatched source slots and preserves extra destination objects.

Image slots transfer fit, frame and reserved viewport size, aspect, focal point and zoom. Text transfers placement, rotation, width, size, alignment where supported, visual avoidance and whole-role font, contrast, backplate and border styling. Steam branding transfers colors and lockup placement. Names, game metadata, artwork bytes and provenance, text and its word-level markup stay with the destination. Left and right spine placements are independent; the destination retains its Mirror preference and export selections. For built-in and named layouts, Restore previous layout and Redo preset follow one checked document edit. Viewing another setup step keeps the offer. A different edit retires it. Built-in revision and historical attachment lookup keep their existing behavior.
