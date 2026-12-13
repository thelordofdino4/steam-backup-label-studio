# Async Project Work Contract

> Status: Implemented request and document transaction contract. See issue #367 for verification receipts.
> Purpose: Prevent late import/discovery/image work from changing another session or overwriting newer work.
> Read when: Adding async project mutations, image imports, discovery results, or deferred Case branding reconciliation.
> Authoritative source: Request ownership in this document; committed document/lifecycle semantics defer to the SDD and application lifecycle contract.
> Reviewed: 2026-12-13, issue #367, against main `8b6552e5` after #366 and the editor ownership migration.

## Ownership and completion

`src/app/applicationLifecycleRuntime.ts` installs one `ProjectAsyncWork` next to its existing lifecycle root. `src/lifecycle/projectAsyncWork.ts` owns pending request authority only. It reads the root's session and content revision; it stores no editable document, asset bytes, renderer state, or second project snapshot. `useProjectAsyncWork` exposes this existing runtime owner to feature hooks and subscribes loading indicators to invalidation.

Each request has an immutable numeric ID, typed semantic destination lane, session ID, content revision, captured lifecycle generation, and local mutation generation. Private request and navigation identity prevents forged/replayed tickets and a Home/Resume round trip from reviving old work. The lifecycle generation is diagnostic; Save path/baseline-only changes do not revoke a same-content request. Content changes, replacement, navigation, Reset, disposal, or a newer request for the same destination retire applicable authority. Reset/Clear explicitly invalidate even when the resulting document is already at its default.

Preparation may download, decode, analyze, and produce a candidate. It must not call project setters. Immediately before application, `commit` checks the current authoritative session/content revision and consumes the request. Application is synchronous, with no further await. A local mutation generation retires competing old-revision work before React's committed-render lifecycle synchronization runs. `publish` consumes a current discovery/feedback completion without claiming a document mutation. Current synchronous application failures can report once without regaining mutation authority; later work retires that feedback permission too.

Accepted discovery arrays retain their originating session and input identity. Starting a search for a different identity clears the previous candidates and source statuses before publishing loading or failure state; refreshing the same identity may keep its accepted proposals while pending. An image loader returning no prepared image completes without a document mutation: it must not advance mutation generation or revoke valid work in other lanes.

Steam import finishes preparation before the checked request invokes the Disc or Case document owner. The owner compares the expected session and document revision, validates the prepared change, and commits it synchronously through the #366 transaction. A newer committed edit therefore wins even if the view has not rendered yet.

A held placement can be newer than both the committed revision and the last painted frame. On the first staged Disc or Case edit, the editor retires outstanding requests. While that edit is pending, the runtime declines new request authority and derived continuations. Checking authority only reads the draft. Pointer release and cancellation stay with the editor, and only release can commit the placement.

## Current owner inventory

| Work | Preparation and checked application |
| --- | --- |
| Steam search | #304 remains the sole query-generation owner in `useSteamImport`; no duplicate search implementation. |
| Steam game import | `useSteamImport` fetches/normalizes the game and awaits a prepared synchronous callback. `App` uses the existing pure metadata plan; `prepareSteamDiscVisualDefaultImport` prepares title artwork before applying any Disc text/title owners. Case title download and back-cover copy planning also finish before application. |
| Metadata discovery/auto-apply | `useSteamMetadataAssistance` publishes candidates and performs requested auto-application within the same checked completion. Imported metadata supersedes older discovery. |
| Logo and web artwork discovery | `useLogoAssetDiscovery` and `useWebArtworkDiscovery` guard candidates, loading/error state, and feedback. Accepted candidates are scoped to the originating session as well as their input key. |
| Disc background, local screenshots, web background | All background selection transports use the same `background-artwork` lane; changing transport does not create a second mutation authority. Local screenshot discovery uses a separate proposal lane. Thumbnail cache work keeps its existing cleanup cancellation and cannot mutate project content. |
| Disc title, additional artwork, logos, rating, media, platform, technical marks, banner | Existing feature hooks stage imported image assets, then apply through the checked boundary. Destination IDs distinguish additional elements/marks; reset, clear and remove paths revoke pending authority. |
| Case cover, tray, left/right spine images | Existing source-apply helper receives a checked synchronous commit adapter. Source loaders are deferred until the request begins, including failure feedback. Uploads and remote sources share destination lanes for each surface/slot. Existing placement, custom title source, active-pixel analysis and disabled-state semantics remain owned by the same domain helpers. |
| Case primary logos and Steam banners | Existing cover/tray/spine hooks use the same prepared-image/checked-application pattern. |
| Case branding uploads | Shared rating/media/platform/technical owners invoke accepted companion callbacks synchronously inside their checked completion. No Promise continuation or timer can reapply an old upload to a new Case session. |
| Case branding reconciliation | `useCaseInsertBrandingSyncQueue` replaces unowned timers. A typed session/navigation continuation protects queued derived work across the parent render; it reads current committed branding sources, acquires a fresh revision-bound request, and reconciles in one synchronous completion. This continuation is only for derived current-owner reconciliation, never permission to accept a late external result. |
| New/Open/Save/package operations | Existing application-command busy/session/revision owners remain authoritative. Package jobs do not acquire a new parallel scheduler here. Future background image/package mutations must prepare first and use the same request/document transaction preconditions. |

UI-only clipboard/folder actions do not write project content. Raw image caches may finish stale work; only publication and project mutation authority are revoked. No mandatory network cancellation, debounce redesign, service changes, or persistent asset-store migration is introduced.

## Preservation and validation

Behavioral oracles remain the current import/source, preset fit, disabled-state preservation, schema/restore, lifecycle, preview and export tests. Native visual acceptance still follows `AGENTS.md`; headless fixtures are race diagnostics only.

Focused coverage includes real lifecycle New/Open/content/navigation transitions, exact-once/replay/forged tickets, Save baseline preservation, cross-lane competing commits, stale failure suppression, real React Steam preparation races, real PNG decode through upload owners, all four Case surfaces, metadata auto-apply, accepted branding companion callbacks, and queued reconciliation revocation. Full build, lint, Node, Rust and cycle checks are required alongside focused ownership tests.

The historical checkpoint below records the limits at the time of #415. The current mounted regression starts an upload through each editor, moves Game Title scale while holding the pointer, then releases valid or failed validation before pointer-up. It checks the original image, feedback, history and the single placement commit on release. Native observations and their scope are recorded on #367.

## Current-main reconciliation checkpoint, 2026-11-15

The isolated candidate reuses both #392 implementation/correction commits on
current main `e3a55625`, with the separately reconciled #304 prerequisite
`183ff4d5`. The four overlapping image hooks preserve #358's actionable image
policy errors and accepted background selection while applying the same checked
request boundary. The existing title-upload fixture now supplies the lifecycle
owner, and the async image fixture stubs only native validation transport while
retaining real file reading, image decoding, and request ownership. No #411
diagnostics, native termination, schema, package, or Rust changes are included.

This candidate does not include the primary checkout's unpublished Case
continuous-edit and preset changes. That later integration must retain the
existing Case finish/flush port and source/framing owners. A painted or unpainted
continuous edit may be newer than the published lifecycle revision; async
application must not treat the older revision as current. Explicit completion
and deferred branding reconciliation need a safe finish/defer boundary, not a
side effect in render-time authority queries. Preserve the primary cover/tray
source-only helper and each spine owner's existing per-surface behavior inside
checked callbacks. Tests must cover this combined boundary before primary
integration; this current-main candidate does not establish that acceptance.

Headless hook fixtures are isolated behavioral diagnostics, not native or
visual acceptance. Windows native import/discovery, navigation/reset, Case
companion behavior, and preview/export acceptance remain outstanding.

Independent reconciliation review exposed a same-session screenshot race:
while importing game B, game A remains selected and can finish screenshot
discovery. Accepted arrays, thumbnails, checked state, and retained actions now
belong to the session plus numeric Steam App ID, including input changes that
do not publish a lifecycle revision. They hide on the first render for a new
identity. Starting a different-identity search cannot relabel retained results;
same-identity refresh preserves them while pending. App no longer clears these
results merely when an import starts, so a failed or cancelled game B import
does not discard still-current game A results. Late image/folder feedback and
thumbnail completions also check their originating identity.

Failure-report authority is explicit and one-use after a throwing synchronous
application. A newer same-lane request or lane invalidation retires it
permanently, even after the newer proposal completes or when replacement is
reentrant inside the failing application. Unrelated proposal completion still
preserves current failure feedback. Focused regressions reproduce the former
failures and retain positive current-owner controls.

## Native termination admission boundary

The #360 adapter starts its handoff barrier only after the preservation guard
succeeds, before retirement notifications and final interaction/Case finish.
`canAcceptWork` gates request registration, mutation, proposal/failure publication
and derived continuations. Existing and during-handoff authority stays retired
after a failed/stale attempt; only fresh work may begin after proven-safe
rejection. Guard Cancel preserves unrelated current work. Unknown post-dispatch
outcomes retain the barrier because a queued native close may still execute.
The composition root also gates all semantic commands, including native menu,
export and Case ingress, after the original termination busy scope is released.
See [Native termination acceptance](NATIVE_TERMINATION_ACCEPTANCE.md) for the
protocol, primary continuous-edit integration boundary and native gates.

## Diagnostic observation

The reconciled source stack lets Steam search/import report bounded timing and typed outcomes to the existing application runtime collector. Observation is outside request authorization: it cannot acquire, renew, commit or publish a request. Import success comes from the synchronous adoption owner, not merely request admission. Records distinguish a checked commit, an accepted no-op, and a declined owner from cancellation before the owner ran; current failure copy still uses `publish`; retired completions record cancellation without changing current UI feedback. See [RELEASE_DIAGNOSTICS.md](RELEASE_DIAGNOSTICS.md) for the allowlisted fields and coarse stages. Diagnostic observation does not establish native acceptance or replace the #366 transaction owner.
