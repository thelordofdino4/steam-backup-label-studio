# CSS Style Ownership
> Status: Conditional CSS ownership reference.
> Purpose: Style file ownership and CSS boundary guidance.
> Read when: CSS organization, style moves, or design-system cleanup.
> Authoritative source: This document for style ownership; SDD/source for behavior.
> Last reviewed against commit: `79bd4f7272ae6f5ba566687d213c93ae8519e3ab` and the #46 organization pass.

Last refreshed: 2026-12-16.

## Entry points and cascade

After #36, the app split its component styles under `src/styles/`.
`frontendEntry.ts` loads the startup failure styles separately. In the normal
app entry, `main.tsx` imports `index.css`, `layoutFix.css`, then `App.tsx`.
`App.tsx` imports `App.css` and references `layoutFix.css` again.
Vite includes the shared module once at its first import.
In the Vite development window and production build the observed order is
`index.css`, `layoutFix.css`, `app-help.css`, the expanded `App.css` manifest,
then `EditorInspectorSection.css`. `ApplicationHelpPanel` and
`EditorInspectorSection` load their own styles.

## Import Order

`src/styles/App.css` is an ordered stylesheet manifest. Keep imports in this
order unless a visual/cascade review proves a move is safe:

1. `app-base.css` - global box sizing, app shell, sidebar base controls, shared buttons, form fields, hints, and template metrics.
2. `app-home.css` - main-menu/home screen layout and cards.
3. `app-preview-shell.css` - preview workspace, disc preview container, and case insert preview container.
4. `app-contextual-text-ribbon.css` - ordered manifest for the app-shell contextual text ribbon split under `src/styles/contextual-text-ribbon/`.
5. `app-case-insert.css` - case insert preview surfaces, guides, front layers, and case insert control/status cards.
6. `app-disc-surface.css` - disc background layer and empty prompt, disc guide overlays, center hole, Steam banner, and selected lockup card.
7. `app-guided-placeholders.css` - Disc setup guides and suppression of the empty background prompt when a background guide is present.
8. `app-responsive.css` - the existing max-width 860px app/home/preview responsive overrides.
9. `app-panels.css` - collapsible panels, panel toggle icon, and Guide Legend swatches.
10. `app-preview-feedback.css` - preview pane label and preview toast stack.
11. `app-artwork.css` - current artwork import section spacing.
12. `app-editor-controls.css` - neutral shared editor control shells, text-control cards, range/style grids, source rows, status cards, and reset/action group primitives used by both editors.
13. `app-disc-text.css` - disc text preview layers and disc-number badge layer/styles that are specific to the disc editor.
14. `app-sidebar-features.css` - shared optional-feature cards, background source layout controls, and mark-selection helpers.
15. `app-image-candidates.css` - image candidate modal and preview picker styles.
16. `app-workflow-host.css` - shared workflow host layout and panel presentation.
17. `app-case-layout-presets.css` - Case preset feedback.
18. `app-metadata-controls.css` - metadata rows, repeated visual cards, logo upload/status cards, logo discovery, and metadata assistance.
19. `app-disc-visual-layers.css` - disc title/additional artwork, logo, rating, media, platform, and technical mark preview layers.
20. `app-project-dialogs.css` - shared project replacement dialog shell and actions, then the compact preset naming dialog overrides for both editors.

`app-contextual-text-ribbon.css` is itself an ordered manifest. Its current
imports are:

1. `contextual-text-ribbon/shell.css`
2. `contextual-text-ribbon/tabs.css`
3. `contextual-text-ribbon/rows-and-cards.css`
4. `contextual-text-ribbon/dense-text-controls.css`
5. `contextual-text-ribbon/artistic-controls.css`
6. `contextual-text-ribbon/utility-controls.css`
7. `contextual-text-ribbon/artistic-feature-controls.css`
8. `contextual-text-ribbon/preset-controls.css`
9. `contextual-text-ribbon/common-controls-and-html-source.css`
10. `contextual-text-ribbon/responsive-overflow.css`

Keep that sub-order unless a contextual-ribbon visual pass proves a cascade move
is safe. The split files own ribbon presentation only; renderer, text layout,
save/load, export, and target-specific control behavior remain in TypeScript
owners documented by the SDD and text editor contract.

## Viewport overrides

Keep `layoutFix.css` separate and retain both import sites. It overrides the
centered, width-limited `#root` in `index.css` and protects the shell from
later rules, including the 860px breakpoint in `app-responsive.css`.

- At 621px and above the sidebar scrolls independently in a 320px column.
  From 621px to 860px the ordinary responsive rules would otherwise stack
  the editor and let the body scroll. Preview sizes use container units.
  Guide Legend and Design Check stay out of the normal flow.
- At 620px and below the document scrolls, preview first. Preserve
  the narrow sheet sizing and the Guide Legend height limit.
- The empty Disc background prompt belongs to `BackgroundLayer`. Its
  stacking, padding, alignment, type and pointer passthrough have no
  competing declarations. Keep them with its other styles in
  `app-disc-surface.css`. The guide rule changes only `display`.

Do not merge the viewport rules or remove either import without checking
both desktop and stacked layouts. A narrow desktop window can still be
above the stacking breakpoint.

## Local inspector section styles

`src/components/editor/EditorInspectorSection.css` owns shallow role-inspector section dividers, headings and spacing. It is imported by its component. These sections add no horizontal inset or overflow clipping; existing workflow disclosures and repeated asset cards keep their current owners. See [`EDITOR_INSPECTOR_STRUCTURE.md`](EDITOR_INSPECTOR_STRUCTURE.md) for the hierarchy and pending native size/DPI acceptance.

## Stale CSS Removed

The following selectors were removed after a literal source scan and targeted
component inspection confirmed they are no longer emitted by current components:

- `artwork-asset-button`
- `artwork-asset-thumbnail`
- `artwork-asset-thumbnail-placeholder`
- `artwork-asset-copy`
- `artwork-import-heading`
- `local-steam-screenshot-section`
- `local-steam-screenshot-results`

Case insert guide and region role selectors may not appear as full literals in
source because they are generated from guide/region data. Keep them unless the
case insert preview component stops generating those classes.

The current shared-control cleanup also removed stale or migrated CSS ownership
for these old control selector names:

- `selected-lockup-card`
- `disc-text-layout-grid`
- `disc-text-style-grid`
- `disc-text-control-group`
- `disc-text-action-group`
- `disc-text-optional-checkboxes`
- `disc-text-source-row`
- `disc-text-source-button`
- `disc-text-nested-checkbox`
- `disc-text-control-list`
- `disc-text-control`
- `disc-text-enable-row`
- `disc-text-control-body`
- `disc-text-input`
- `disc-text-reset-button`
- `metadata-details`
- `case-insert-control-card`
- `case-insert-file-input`

## Manual Smoke Checklist

After CSS-only organization changes, use `npm run tauri dev` manually and check:

- Project dialogs: from Disc and Case, check the named preset input, disabled
  Save for a blank name, Cancel, and focus return. With unsaved changes check
  the replacement prompt, including Discard Changes and keyboard dismissal.
- Desktop editor layout: sidebar remains fixed-width and scrollable; preview remains centered and clipped correctly.
- Mobile/narrow layout: preview stacks above the sidebar, and panels remain readable.
- Collapsible panels: open/closed states, toggle icon orientation, nested metadata panels, and Guide Legend swatches.
- Disc preview: empty prompt with pointer passthrough, suppression by the background setup guide, background drag cursor, guide overlays, center hole, Steam banner, title/additional artwork, logos, rating badge, media/platform/technical marks, and disc text layer stacking.
- Case insert preview: front/back/spine surfaces, region fills, guide lines, front image layers, text blocks, and control/status cards.
- Image candidate picker: modal positioning, preview grid, carousel animation, selection state, and reduced-motion behavior.
- Preview feedback: pane label and toast stack position, truncation, fade animation, and pointer passthrough.
- Contextual text ribbon: fixed header reservation, tabs, rows, dense Text
  controls, Artistic/Utilities/Preset/HTML tabs, horizontal overflow, and toast
  offset below the active ribbon.
