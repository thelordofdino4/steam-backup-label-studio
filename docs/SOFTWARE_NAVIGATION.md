# SBLS Software Navigation

> Read before starting any SBLS testing and before every navigation/interaction attempt, including retries. Updated 2026-11-15 UTC. Subordinate to AGENTS.md, user authorization, and platform safety.

## Guided Start from Home (#17)

Choose **Guided Start** on Home, then **Disc** or **Jewel Case**. New Disc, New Case Insert and Load Project stay direct. Resume is available for a retained project.

1. On **Choose your game**, type a Steam title or App ID. Press Enter or Search Steam. Select the actual result by title and App ID. Check its selected game card and loaded artwork before continuing. No editor or Tools window is needed. To work locally, enter a label title under Additional metadata or go straight to a design step.
2. Use **Next**, **Back** or **Jump to step**. Pick or upload a background, then check the title. If Steam supplied a logo, replace it or turn it off and check **Show Game Title Text**. For company artwork try **Find logo candidates** or use the upload button below it.
3. On Disc check branding, game info marks, company logos, legal text and extras. Enable a text role and choose **Edit in preview**. Set copyright Mode to Curved. In Presets choose Top arc or Bottom arc. A visible Steam banner belongs on the opposite edge. Drag **Move** and check the letters follow both axes. Finish inline editing before using the preview context menu. Right-click a populated preview item and choose **Delete** to clear that item without deleting a file or removing the imported game.
4. On Jewel Case check Front, then Back artwork and screenshots, description and features, marks, requirements and notices, then both spines. Mirror is separate. Archive Code placement leads to Back logos.
5. **Layout & presets** follows the content steps. Switching Disc type updates the design immediately without a Restore button. Hover over a layout or use the arrow keys to preview it. Move away or leave the control to return to the applied design. Only **Apply** commits a preset. After applying a built-in or personal layout, use **Restore previous layout** in Layout Presets to reverse that edit, then **Redo preset** to reapply. An intervening edit ends the offer. Create named presets in the editor.
6. **Review** shows design checks. **Save as PNG** sits beside **Open editor** in the footer and saves the displayed sheet. Switch between Front and Back & spines to save both. **Open editor** creates the working project. Use **Project File** and **Save Project** for an editable copy.
7. Cancel or Escape from the guide returns focus to Guided Start on Home and discards the temporary design. Finish a modal or preview interaction first. Only Open editor asks about a retained dirty project. Escape inside the replacement dialog returns to review with the draft intact. Check Resume and Undo after cancellation. Check a fresh search after replacement.

For the listbox keyboard check, focus Preset on a blank design, press Arrow Down once, then Escape. The first key must show the proposed placement and keep the selection. Escape must clear the preview without cancelling setup. Apply should reproduce the proposed frames. A mounted event trace showed that rendering the preview during input reset the value before change. Updating both in the change handler passed the Disc and Case checks, including matching Classic Disc frame geometry after Apply and Redo.

The Portal 2 title was plain text, but its Steam short description had encoded quotes. Check the paragraph in the selected game card, including with a reopened project. The OS checklist should show selections without a claim about manual editing. On both arcs check that Move stays clear of the printed letters before and after drag. A previous center-line clamp placed it over the letters. The handle now considers screen-space text bounds.

Restore used to be missing after built-in Apply. Check Restore, a return trip to the game card without edits, and Redo on both Disc and Case. Compare the layout and frame geometry. The SVG mask identifiers are allocated again on remount.

For the retained project check, upload a local background in the editor and export it. Apply Classic Top Title on Disc or Jewel Case Essentials on Case. Confirm **Restore previous layout**, then choose **Project File** → **Main Menu**. Start another design, cancel and resume the retained project. Expand its layout presets and use Restore. Compare the exported pixels with the original and check **Redo preset**. The native Edit menu targets focused edits, so Ctrl+Z outside a field does not test this action.

At `c5ba952` the applied Disc layout survived Resume but the Restore button disappeared. Mounted checks reproduced this on both editors. Home cleared the Disc offer and unmounted the Case panel that owned it. The correction keeps one offer with the retained project session and revision. A separate Guided Start draft has its own session. An intervening edit or a replacement project must still retire the old offer.

The guided draft previously lacked history, so Restore reported the previous layout was unavailable. Mounted checks cover Steam import and switching immediately between Sticky label disc, Custom and Standard printable disc. A preset refit could also turn a curved notice straight during typing. The mounted check types first and measures a middle glyph during a drag on each arc. The bounding box alone can stay anchored while its letters move. For repeat file checks, the controlled validation fixture requires distinct PNG payloads even when both files have the same name.

The first version handed a query to the editor and could open a second Game surface. Check an actual result selection and a later design step in the same guide. A prior Windows Disc search also survived replacement with a new Case until Case New adopted the Disc search reset. Verify that returning to the old project on Cancel retains its results and replacement clears them.

Mounted checks caught a full-window height rule cutting off the proof at 900 × 650. The guide now sizes the preview between its header and footer and puts feedback outside the artwork. Verify the complete circle or sheet, including the lower edge. A blank Steam description previously gave Edit in preview no target. An enabled selected block now has edit bounds until editing ends, with no filler text in the export. The shared input lives on the document body while the ribbon is on the proof.

The initial draft handoff passed an internal background handle to saved-project validation and reset the Case preset application revision. The corrected path projects Disc image data and rebinds the Case preset record to the new session. Compare direct and guided uploads using the same file and decoded output. Check Jewel Case Essentials revision 2 by its three reserved screenshot frames. Its one-shot Apply does not attach a template.

On Windows at `6b1d07d`, tabbing to **Choose background** in the third Jewel Case step moved the entire guide off screen. The control remained reachable in the accessibility tree. At 900 × 650 the mounted check measured a 2190 px page scroll to the clipped file input. The controls column now provides its positioning context. Tab from the step heading to the local file control and check the focus outline, heading, preview and footer stay visible. Use Enter and the native Open dialog, check the embedded image, then Review. The native Disc picker uses a regular button. Its file input fallback also needs the bounded scroll check.

For the curved copyright check, choose Top arc, Bottom arc and Top arc again without dragging between choices. Wait for each selection to settle. Confirm the ribbon still names the printed side and the Steam banner is opposite. In the primary Windows check, Bottom arc printed at the bottom but the label reverted to Top arc. Both presets had the same numeric geometry. The controls test reproduced the mismatch because the matcher ignored the arc side. Compare the side as well as the geometry, and check that manual movement still shows Custom.

## Case surface navigation (#306)

From Home choose New Case Insert. The sidebar starts with Front, Back, and Spine for the jewel case. Front opens the Cover Sheet. Back and Spine share the Tray Card. Template reports the sheet and its dimensions. The selected tab is the tab stop. Left/Right wrap and Home/End choose the first/last available surface. On Spine, Tab reaches the separate Mirror control. To check scrolling, expand a role and scroll the sidebar while observing the tab row and preview. On fresh Open, the saved sheet determines Front or Back.

The first hosted #306 release check at 900x650 showed all tabs reachable after 640 px of sidebar scroll, with 24 px of older panel text visible above them. The sticky row started at the sidebar content inset. Align the row with the visible top edge and check its bounds after scroll. Starting the next size from Home also revealed the retained disposable project's unsaved-changes dialog. When intentionally replacing that fixture, use its Discard Changes button, then observe the fresh editor before proceeding.

## Case archive code (#177)

Open Game Info Logos on Front, Back or Spine. Under **Archive code**,
**Show archive code** is the only control while hidden. Check it, then
choose **Code style**. QR Code uses Game > Additional metadata > Steam
App ID. For Scanner Code choose Steam App ID or Archive ID under **Code
source**. Enter an Archive ID only for the latter.

**Place on Back** from Front or Spine takes focus to **X position**.
Back also provides **Y position** and **Reset archive code layout**.
Reset affects only position. Uncheck Show archive code, save and reopen.
Check it again and verify the style, source, ID and position all return.
Move the code clear of other text and artwork.
At the position limits, inspect the white margin next to the safe guide.
The initial 1 px inset allowed the guide to intrude by 3 px at 300 DPI.
Reserve its full stroke even when guides are off, then check both extremes.
Spine shows the same Tray Card. The Cover Sheet has no symbol.

Use Project File to save, load another disposable document, then reopen
the package. Export the Tray Card with guides off. Compare the saved and
reopened pixels and decode both symbols independently. Print proof needs
separate permission and an actual-size scan.

The mounted history fixture caps the stack at four. A fifth edit still
shows four entries. Compare revisions across a complete slider gesture
and verify Undo and Redo separately. Both code styles decoded in this
diagnostic. This does not establish native or paper acceptance.

## Preview Space and pointer ownership (#298)

Use Home > New Disc or New Case Insert. Keep focus on the tested control while moving the pointer to a noninteractive preview region. Check the viewport while Space is held and again after keyup. In Case, select Spine and Tab to Mirror. In both editors, Label title is under Game > Additional metadata. Test camera movement at a zoom with measured pan room. Verify the actual button state throughout a middle drag and its release. An owned Save As dialog can establish real WebView blur while Space is held on a disposable project.

On main at 98409e63 the 900x650 Case native check in run 49183775852 reproduced an active text-edge conflict. An ordinary primary drag moved the selected Cover title. After Space was armed on the stage, the same visible editor edge started camera pan. The pointer target was a span inside the active inline editor. The shared predicate did not recognize the existing inline-text host marker, so viewport capture intercepted the press. Check both gesture owners on the corrected build. The earlier embedded-driver middle gesture changed from buttons 4 to buttons 2 with no middle pointerup. For this case use a verified, window-scoped native Windows mouse session and observe the trusted down, motion and matching release.

## Zoomed preview and Space (#167)

Check both a blank spot **on the sheet** and an exposed stage gutter. Start a disposable Disc or Case project, focus the blank sheet, then Ctrl+wheel until the sheet fills the visible stage with room to pan. Hold Space and drag with the primary button. Check camera movement and release. Separately, arm Space on blank canvas and press on an editable object. Check that the object keeps its gesture. Test the rail and a text control separately for normal Space behavior.

On b0feb62b, Windows run 49707444013 stopped at a case-sensitive Fit check. The button renders as FIT. Run 49708355306 confirmed that label, accessible zoom, rail movement and Fit. At 2.369× on Disc, Cover and Tray, middle drag moved the camera but Space on the blank sheet did not arm. The preview group's keyboard tab stop was being counted as an interactive ancestor of the entire sheet. Check both keydown and pointer origin against the actual surface group, retaining ownership for nested controls, text edges and editable objects. A gutter-only pass misses this failure.

## Required procedure

1. Read this document from the tested checkout before each planned action or deterministic action batch. Inspect fresh native state and identify the authorized app.exe/window and control. Never reuse stale indices or coordinates.
2. Use documented computer-use APIs only. Observe the result before choosing another action; a successful tool return is not acceptance. AX may lag: inspect the screenshot/current tree rather than repeating input.
3. On failure, stop navigation. Discover and document the failed action, target, exact error/state, evidence-supported cause, uncertainty, correction, and outcome here. Reread the updated entry before a materially changed supported retry. If cause/correction remains unsupported, investigate read-only or report the blocker. No guessing or blind repetition.
4. This replaces the fixed retry count, not permission denials, security boundaries, tool restrictions, or user stops. Check uncertain outcomes first. Do not inject UI state/input through shell, hidden JavaScript or OS messages; do not disable guards.
5. Use disposable projects/new filenames. Native Tauri is acceptance; browser localhost pages are diagnostic only. Announce controlled restarts/closing before stopping the visible app.

## Verified navigation routes

- Bind the native window by observed exact executable path, never title alone. Fresh screenshot before coordinate actions; AX-only reads clear coordinate mapping. Multiple regions require their screenshotId.
- Screenshot clicks: Home > New Disc, Template, Project File. Collapsing Project File exposes Template. Reobserve positions after transitions.
- Disc type: click the closed combo, then Home/End and Return selects first/last observed option. End then Tab on the focused closed combo also selects Custom and focuses Outer diameter. Avoid popup pointer clicks.
- Fields: Tab/Shift+Tab traverse the five dimensions; Ctrl+A then type replaces text; BackSpace clears. Observe focus/value/error. No spinner or arrow-step acceptance claimed.
- Save/PNG destination: observe native Save As first; Alt+N, Ctrl+A, full new filename, Return. Project File > Export PNG opens preflight; Return accepts the observed focused Export PNG button. Inspect destination dialog before entry.
- Resize: Alt+Space opens Windows system menu. Observe enabled Size. s, Right, repeated Left, Return shrinks width; s, Down, repeated Up, Return shrinks height. Verified screenshot extents 1002x750 -> 902x750 -> 902x700. These are screenshot dimensions, not measured client/DPI values.
- Close: Alt+F4, then verify native inventory no longer contains SBLS. Verified successful; runner exited 0.

## Failure evidence and corrections

- #367 isolated headless screenshot-ownership fixture, 2026-11-15: the initial Playwright launch resolved Chromium against the sandbox-relative cache and reported missing `chromium_headless_shell-1223`. No fixture navigation or native interaction occurred. Read-only inspection found the matching installed browser in `C:\Users\John Paul Keller\AppData\Local\ms-playwright`. The supported correction is to set the process-local `PLAYWRIGHT_BROWSERS_PATH` to that existing cache before rerunning the fresh headless synthetic fixture. Do not install another browser, attach to a user browser, capture the desktop, or launch Tauri. Corrected launch succeeded: the pre-fix fixture completed with 15 behavioral failures and six passing controls, not navigation or transport failures. It confirmed session/game result relabeling and stale action feedback. The supported source correction binds accepted data and actions to the session plus numeric Steam App ID, retains same-identity refresh results, and defers hiding to accepted identity changes rather than import start. New focused and full automated checks must run against the corrected source; these fixtures do not establish native acceptance.

- Missing tauri CLI: candidate dependencies incomplete; locked npm ci restored them. Offline attempt lacked cached package; normal restore succeeded.
- Blank initial launch: Vite EPERM renaming generated dependency cache. Runner deliberately stopped, not demonstrated crash. Approved escalated relaunch rendered Home. Underlying Windows permission mechanism unproven; do not assume future escalation permission.
- Indexed New Disc click after AX-only bind: "coordinate input geometry is unavailable". Tool docs say AX-only observation clears mapping. Fresh screenshot/visible-coordinate retry opened New Disc successfully.
- Custom popup click rejected: point (544,1350) over msedgewebview2.exe "Chrome Legacy Window", not target app.exe. Target check classified child popup outside bound window; coordinate translation contribution unknown. Keyboard selection in bound app succeeded without bypassing check. No direct popup-pointer retry.
- Right-edge drag: unchanged size, preview rail exposed, so native sizing was not engaged. Exact border hit-test/translation unknown. OS Size keyboard route above succeeded without guessing border coordinates.
- Save As: "A required project asset could not be captured safely"; no file created. Dialog navigation succeeded. Investigation identifies empty rating settings being treated as custom-image evidence by asset capture planner (#358); focused one-line correction excludes the empty settings object from hasAcceptedEvidence. Production blank-Disc regression failed before and passed after (7/7); build/lint/Rust checks passed. Vite logged page reload of src/package/projectPackageCapturePlan.ts at 21:39:45 local. Retrying Save on this corrected candidate is now evidence-supported; native Save Project created an 8920-byte package, Load Project reopened it successfully with 125.5/15/22/118/110. Saving with Outer diameter raw draft "-" also succeeded; reopening restored committed 125.5 and cleared its error.

## Historical acceptance on isolated #307 candidate bed8c8de

Passed raw empty/-/1./1e retention, inline errors/stable preview, 306 range error, Safe zone 119 errors on both conflicting fields without clamping, correction to 110, immediate Outer 125.5 preview update, keyboard traversal, Standard -> Custom recovery to 125.5/15/22/118/110. Valid and invalid-draft native PNG exports are byte-identical 1488x1488 (SHA256 FC2AF9A6867BBC4591C36808A5C390DE22588A47AA6BF3F9A1A4397324030705).

Narrow editor at 902x700 verified readable wrapped errors, intact preview, and Tab scrolling focused lower fields into reach. Screen reader, exact client/DPI, and physical print calibration are not verified. Primary app code was not changed; both fixes remain in the isolated candidate. These historical results do not validate later code. Detailed run record: native-recovery-20261107/manual-results-20261115.txt under the isolated test workspace.

- Native File menu displayed Ctrl+Shift+S, but Escape then that accelerator produced no dialog; window inventory confirmed none. Registry declares the accelerator, so exact event/focus cause is not established. Do not retry that shortcut. Use the previously verified explicit Project File > Save Project control instead, after fresh observation.

- Single-advisory fix verified natively with Safe zone 119 / printable 118: both field validation messages remain, exactly one advisory sentence appears at the bottom, no overlap at 902x700. Window left open on this disposable test case for review. No direct popup click or accelerator retry performed.
- Automated browser checks: initial missing executable came from redirected Playwright cache; explicit existing cache resolves launch. Later harness blank-page timeouts report Vite 504 Outdated Optimize Dep before Template interaction. The restricted cache-corrected run exited 1 with nine failures; the final approved run passed 2418/2418.

Final scoped checks: focused capture/geometry23/23, build, lint, cycles, discovery3/3, Rust318/318, git diff --check passed. Initial restricted browser aggregate was blocked: independent port/cache reproduced React dependency504 before Template. Final approved execution passed all 2418 Node tests.


Further diagnostic: Vite logging shows bundling succeeds, then Windows EPERM denies deps_temp_* -> deps rename; 504 is downstream. Explicit fixture entries did not fix it, ruling out discovery as sufficient correction. The approved execution result follows; no security settings changed.
Resolution update: approved isolated execution resolved the optimizer EPERM/504 without production Vite/config changes. A new assertion initially counted harness debug JSON as a duplicate advisory; scoping it to the actual Template panel corrected the test. All nine dimension integration tests now pass. Final full Node rerun passed 2418/2418, exit 0; earlier failure records remain historical evidence.
Test execution route: Vite8.0.14 cache rename failed under restricted runner. Use only a tool-approved execution context and the verified existing PLAYWRIGHT_BROWSERS_PATH=C:\Users\John Paul Keller\AppData\Local\ms-playwright. Approval is not implied for later runs. Do not blindly repeat timeouts, disable guards, or change application code to conceal this environment failure.

Final verification: full Node 2418/2418, dimension integration 9/9, focused capture/geometry 23/23, Rust 318/318, build, lint, cycles, discovery 3/3 and diff-check passed. Native save/reopen, last-valid draft serialization, narrow layout and single-bottom-advisory119 passed. No publication, commit, merge, issue closure or primary app-code update. Screen reader, exact client/DPI and physical print remain outside this acceptance.


## Primary integration receipt - 2026-11-15 UTC

The isolated-candidate and no-publication statements above describe the historical pre-integration run, not current repository state. Its failure evidence and restrictions remain applicable. PR #409 subsequently merged to main `4cd5c40d74d40e22f21089d56320bd35ea65d708`. The primary checkout, preserving local Case work, was verified clean at `521572258457c021c8afd4afe52af7a08b90fe87` before this documentation update.

- Primary generated `dist/` was rebuilt successfully, the old isolated native session exited normally, and the native application was restarted from the primary checkout. The native tester reported no new navigation failures.
- Native Load Project reopened `307-valid-fixed-20261115.sbls`. Committed dimensions were 125.5 / 15 / 22 / 118 / 110. Outer diameter draft `-` remained visible with its specific error and stable preview; correction to 125.5 succeeded.
- Four keyboard Tabs reached Safe zone. Entering 119 showed both relationship errors and exactly one advisory at the bottom. At screenshot dimensions 902x700, scrolling and wrapped errors remained readable. This repeats primary reopen and validation smoke only: no new primary Save or PNG export acceptance is claimed. Earlier save/export evidence belongs to the isolated run.
- Primary full Node suite passed 2501/2501, with zero failed, cancelled, skipped, or todo tests. Build, lint, cycle check (961 files), discovery (3/3), focused Case integration (7/7), and diff-check passed.
- The first primary suite passed 2500/2501: a source-inspection test expected LF while `src/app/App.tsx` had CRLF. The exact token was absent in raw text and present after newline normalization; this was not an application seam regression. The test-only `readSource` normalization was committed locally as `52157225`; focused and full suites then passed. No production source workaround was needed.
- Rust tests were not rerun for this receipt. All 83 tracked `src-tauri` paths matched the previously tested candidate: 67 were byte-identical, and 16 differed only by CRLF/LF. Cargo manifests and lockfile were byte-identical. Prior Rust 318/318 results therefore cover the unchanged Rust source/configuration, rather than representing a new primary Rust run.
- Passing full-suite log: `primary-node-portable-20261115.log` in the isolated test workspace. The detailed local manual-results record contains this receipt. Screen reader, exact client/DPI measurements, physical print calibration, and fresh primary save/export remain outside this repeated smoke.

## Capacity native navigation receipt (2026-11-15 UTC)

On primary `b739cce3`, the native tester successfully loaded both disposable
capacity legacy fixtures, saved each to a fresh `.sbls`, reopened each package,
and repeated Save. No navigation failure was reported. Native package inspection
confirmed one exact BMP asset and four bindings per project, preserved Disc
disabled artwork state and Case background owners, and unchanged original legacy
files. This extends the earlier primary smoke receipt with fresh Save/reopen
coverage. Detailed sizes, hashes, source checks, and measurement scope are recorded
in `PROJECT_PACKAGE_SAVE_CAPACITY.md`. This is Windows debug representative
coverage only. Representative process-tree memory sampling completed without
collection errors; results and limitations are in the capacity receipt. Broader
maximum-envelope and cross-platform format-contract gates remain open. The
required read-before-navigation and evidence-gated retry procedure remains in force.

## Isolated image-policy integration (2026-11-15 UTC)

Initial automated Rust workspace run failed before compilation: Cargo could not create this isolated worktree's src-tauri/target directory (Windows access denied, os error 5). No test executed and this is not an application failure. Requesting tool-approved normal execution is the supported next step; no security setting change or alternate write path is used. Outcome remains pending.


Restricted Node aggregate: guided browser harness timed out before interaction. Independent Vite diagnostic reproduced EPERM renaming logs/image-policy-cache-diagnostic/deps_temp_60034e54 to deps; default cache likewise retained only deps_temp directories. The partial aggregate was stopped through its own execution session after three timeouts. This does not establish an app regression. Requesting approved normal execution for aggregate retry, using the verified Playwright cache; no production configuration changes. Outcome pending.

Final isolated integration outcome: approved normal execution passed all 2446 Node tests (zero failed/cancelled/skipped/todo) and the final Rust workspace passed 329 tests (84 app + 245 codec; zero failed/ignored). The temporary ignored fixture exporter was removed before that final Rust run. Focused import/capture/save/load checks passed 67/67; build, lint, dependency cycles (956 source files), discovery (3/3), and diff-check passed. Capacity final receipt 5206a266 was integrated as a docs-only delta; merging remote main 937bcc7 added ancestry only and no tree changes. Existing equivalent blank-Disc regression and import were retained once. These are automated source checks only; this worker did not launch Tauri, interact with native UI, change the primary checkout, publish, or close issues.

Native-test fixtures were materialized directly from the existing Rust conformance catalog in the isolated workspace. PNG/JPEG/GIF/BMP (1x1) and WebP (2x2) passed the codec importer. One-byte-truncated variants of each family and SVG bytes declared as PNG returned asset-type-invalid; lossless JPEG and 32-bit BMP returned their respective unsupported-profile errors. User SVG is rejected before adoption. The original full-branding legacy fixture was copied for separate compatibility/conversion-warning testing. Tiny catalog fixtures establish format acceptance and exact-byte test inputs, not print-quality or native rendering acceptance. Actual upload feedback, replacement preservation, disabled-state retention, WebView IPC, Save/Open/export, Steam/web/local source flows, and native visual behavior remain the next gate.

## Partial native image-policy receipt (2026-11-15 UTC)

On primary `9c061231a8f9580f6aca286227ec894b3f4c9240`, the native tester exercised five real Windows file pickers: PNG for the background, JPEG for game-title/logo artwork, WebP for Additional Artwork 1, GIF for the developer logo, and BMP for the publisher logo. All five imports were accepted and the visible preview updated. Replacing the existing JPEG with `unsupported-lossless.jpeg` was rejected; the original image, enabled state, and placement visibly remained intact.

The tester then disabled the JPEG title artwork, saved all five raster assets to the disposable `five-formats-baseline.sbls` under `Temp/sbls-358-native-evidence-20261115`, and reopened it successfully. The preview was retained and the JPEG remained hidden. Independent inspection confirmed the five exact image payloads, their MIME types, dimensions, and owners, including the disabled JPEG. This is a partial native interaction receipt, not completion of issue #358.

Observed navigation routes were Background Image > Local file; Game Title > Show game logo; Company Logos > the respective developer or publisher enable checkbox; and Additional Artwork > enable > Add artwork element > Local file. For each observed native picker, Alt+N, Ctrl+A, the exact fixture path, and Return selected the file. On the initial picker transition, the accessibility tree was unavailable while the modal opened; a fresh screenshot confirmed the actual dialog, and the tester did not repeat the opening click. Accessibility observations sometimes lagged behind the visible result, so screenshots were used to observe completion instead of repeating input. Sidebar scrolling worked, but large requested scroll amounts advanced bounded portions; the tester observed progress before continuing.

No new action failure requiring a retry and no source correction were reported in this partial run. At this initial checkpoint, rejection cases, Case coverage, legacy conversion, source flows, and PNG export remained open; the subsequent partial receipts below record their later results. The native session remains under the coordinating tester's control; this documentation update did not operate or restart it.

### Partial native image-policy progress: Disc rejection, export, and legacy Open

The native tester completed eight additional rejected Disc background replacements: truncated PNG, JPEG, WebP, GIF, and BMP; SVG bytes spoofed as PNG; unsupported 32-bit BMP; and a user SVG. Each rejection retained the previously accepted PNG, its provenance and enabled state, placement values 1 / 0 / 0, and the visible preview. Together with the earlier unsupported-lossless JPEG replacement, these are nine observed rejected replacement cases. Full rejection guidance was available under Project File; transient toast text was sometimes truncated and differed by error category. No retry or new navigation failure was reported.

Save Project on the existing disposable package wrote in place without opening a destination dialog. Independent comparison confirmed that the rejection-final package is byte-identical to the original baseline, including its timestamp. Inspection of the earlier baseline confirmed a 13,000-byte package containing exactly the five original image payloads with their expected MIME types, dimensions, and owners, including the disabled JPEG. The unchanged package is 13,000 bytes with SHA-256 `b9d86d7a93bcd71dd9d07a7c1317320ecf775cb71fe187af82549390f7527cb7`.

Native PNG export produced a 1423 x 1423 RGBA file of 143,454 bytes with valid PNG CRCs. The exported image showed the expected four visible imported assets and the Steam built-in, with the disabled JPEG absent. The UI reported 300 DPI, but the PNG contained no pHYs metadata; no embedded physical-resolution metadata claim is made.

Opening the copied legacy full-branding fixture succeeded with a visible conversion warning and rendered Steam, ESRB, DVD, PC, and operating-system built-ins. Save As to the fresh `legacy-conversion-should-not-exist.sbls` destination failed with: "This image is invalid or its contents do not match its format. Re-export it as PNG and try again." The visible preview and session were retained, the destination file was absent, and the original fixture SHA-256 remained `BFB46F90992A3B5805C7E2D97653B941A6E6C601893385D1A3D31CB3DA5C4693`. Internal path and baseline invariants were not directly observed in this native test.

This receipt remains explicitly partial. Later Case, transparency, Steam, and web results are recorded below. The later local-screenshot result is recorded below; independent comparison of the latest Disc in-place save is complete. This documentation update did not operate the native session, change source code, commit, or publish anything.

### Native screenshot capture interruption (2026-11-15 UTC)

After entering Portal in Case Game > Steam search and submitting Search Steam, the AX observation returned the query but screenshot capture reported `no monitor found for window`. No UI input was repeated. Fresh inventory still listed the authorized app.exe window 3870860, and a read-only rebind exposed actual Portal search results, including App ID 400. Therefore the search executed; this is a capture/monitor-association failure, not evidence of a failed search or an application regression. The underlying reason the monitor association was unavailable is unknown.

The supported Computer Use recovery is fresh app/window selection followed by one screenshot capture retry. Inventory and rebind are complete. Before renewed input, reread this entry and attempt that single read-only capture. If it still fails, stop UI work and report the blocker without restarting or closing the app. Capture-retry outcome: pending.

Capture-retry outcome: the single fresh-bound screenshot succeeded and showed the Case editor, Portal query, and retained transparent artwork. No search or other input was repeated, no app restart occurred, and the underlying transient cause remains unknown. Renewed navigation can use this fresh screenshot and subsequent observations.

### Partial native image-policy progress: Case transparency and source flows

The Case editor accepted a transparent 100 x 100 PNG whose detected content bounds were x=30, y=40, width=40, and height=20. A rejected truncated replacement retained the accepted state. Disabling the cover artwork, saving, and reopening preserved its hidden state; re-enabling it rendered the same 2:1 magenta rectangle. The frozen `case-disabled-verified.sbls` is 3,177,300 bytes with SHA-256 `e8248d41c3fdc954e88c9a4c1aea5db32e80626c981042cffa24aa0a8c350869`. Inspection confirmed the exact transparent PNG and three original BMP backgrounds, with scale 0.25 and offsets 0 / 0 retained.

Native Steam search and import for Portal, App ID 400, succeeded, including automatic title/logo artwork and adoption of an imported Steam background. The web artwork finder returned six candidates, and the Official Open Graph JPEG was adopted. The source-flow package was saved and reopened successfully. It is 3,616,762 bytes with SHA-256 `586e87ba2a234d68ec71255ec32b06e686c7c3717852b9be16cd87314cb59249`. Inspection confirmed the cover JPEG at 1200 x 627 and 298,920 bytes, the Steam title PNG at 640 x 209 and 52,719 bytes bound to all four Case surfaces, and the three original BMP backgrounds.

Portal had no local screenshots available. Existing local assets for App ID 1086940 were located through read-only inspection and subsequently exercised through the native local-screenshot route, as recorded below. This remains a partial native receipt rather than a claim that every source or interaction has been accepted.

### Legacy dirty-prompt classification

Independent diagnosis reproduced the legacy dirty prompt on pre-#358 source `5206a266`, whose relevant tree matches main `937bcc7`. The normalized Open baseline starts clean, but synchronizing the restored aggregate makes revision 1 dirty without any Save operation. Observed differences include defaults, provenance, note values, and a PC-mark position clamp from 24 / 82 to approximately 24.1228687556 / 81.8487769162. This is a pre-existing restore/baseline mismatch owned by lifecycle issue #308, not a demonstrated #358 regression. The replacement guard must not be suppressed to hide it. No source correction was made for this diagnosis.

### Native image-policy matrix: local screenshot completion

The native local-screenshot route found three existing Baldur's Gate 3 screenshots for App ID 1086940. Selecting `20240111015731_1.jpg` visibly adopted the screenshot with embedded Local Steam Screenshot provenance and no local path. Saving and reopening `case-image-policy-test.sbls` retained the Baldur's Gate 3 logo and screenshot. Final independent inspection passed for the frozen local-source package, with the exact selected JPEG, expected bindings, CRCs, and manifest verified.

The planned bounded native matrix is now complete across the five raster families, rejected replacements, disabled-state preservation, Case transparency/content bounds, legacy compatibility and failed conversion, Disc PNG export, Steam import, web candidate adoption, and local-screenshot adoption. This is representative Windows native acceptance, not exhaustive owner/platform/profile coverage. Library-cache adoption was not separately native-tested; its shared importer and source tests do not constitute a separate native acceptance claim. Animated frame selection, physical print calibration, and broader process-memory limits remain outside this run. The legacy restore/baseline mismatch remains separately tracked under #308. Final artifact inspection passed as recorded below. Independent review found no additional mandatory native gate and recommends #358 closure subject to successful CI for the exact published head and merge.
The frozen `case-local-source-verified.sbls` is 5,983,643 bytes with SHA-256 `3e2e48064abc64721c04f022895774430ec314327ff9eeadacd5a840116da576`. Its embedded local JPEG is exactly the selected source: 2,519,263 bytes, 3840 x 2119, SHA-256 `f79dca91a77e8195c1734dcc15486ed39709d67c3b46afcb31196457ef6510c3`. Inspection confirmed Baldur's Gate 3 App ID 1086940 provenance without filesystem paths, unchanged BMP backgrounds on the other three surfaces, and Baldur's Gate 3 PNG artwork in the current and remembered title bindings on all four Case surfaces. CRC and manifest checks passed. These results complete the planned bounded native matrix; the separately stated library-cache, animation, platform, print, and memory limitations remain unchanged.

### Replacement modal initial-focus observation (2026-11-15 UTC)

On primary dd06e6f, a single New Case activation from a dirty pathless Case opened one replacement modal. Settled native AX reported document focus and the screenshot showed no initial focus ring. This does not establish missing focus: AX has lagged in this runtime, and pointer-triggered programmatic focus may lack a focus-visible ring. Source ProjectReplacementDialog.tsx useLayoutEffect explicitly targets saveButtonRef. Tab navigation reached Save, cycled through three choices back to Save, and Escape preserved the Case and visibly returned focus to New Disc in the preceding test.

Supported diagnostic: after rereading this entry and observing the current pathless dirty-New-Case modal, press Return once. If Save has initial focus, this should only open native Save As; no write occurs before a destination is confirmed. Observe the result instead of repeating Return. Until then initial-focus acceptance is unproven. Outcome pending.
Diagnostic outcome: one Return activated Save and opened the native Save As dialog. No destination was confirmed. This verifies initial Save activation despite stale AX and the absent pointer-focus ring; no focus bug was established.

### Replacement workflow native receipt (2026-11-15 UTC)

Representative #303 Windows acceptance completed on primary `dd06e6f67a62a24ceb4aab1ac3e29a38c9de1fae`, using the approved existing #358 Cargo target and launches from the primary checkout with `npm run tauri dev -- --no-watch`. No #303 functional failure or lost native-menu feedback was observed. The integration at `95bc386cb176687238b4410e1ab9d43ff3379d89` changed only tests/documentation and preserved local Case work; no production source changed.

Verified routes included fresh Home New Disc/New Case; initial cancelled/invalid Load and valid Case Load; clean same/cross-kind New and cross-kind Open; dirty New/Open Save/Discard/Cancel examples; and retained Home/Resume for Disc and exact Case Front/Back/Spine routes. A double activation produced one modal. Tab cycled through Save, Discard Changes, and Cancel, and Escape retained the project and restored initiating-button focus. The preceding initial-focus diagnostic remains the evidence for Save activation on entry.

Guard Save succeeded before a Case-to-Disc replacement, while Save As cancellation and deliberate unsupported-image failure aborted replacement. Explicit native File > Save cancellation/failure also retained toast and persistent Project File feedback after the destination dialog closed. The earlier unexplained Ctrl+Shift+S result was not retried. Native picker entry used the observed dialog, Alt+N, Ctrl+A, full new path, and Return. Case Tray Card selection used bound End/Return; the previously rejected popup-pointer route was not retried.

Controlled closures were announced before Alt+F4 and exited normally. Post-close AX sometimes reported an unusable target/no process ID; inventory plus runner completion confirmed the window had closed, so no further input was attempted. One restart log recorded a controlled-to-uncontrolled React warning at 12:01:33 AM during a session that included legacy loading. Its exact triggering action is not established, no crash occurred, and it is not attributed to #303. Other inspected restart logs were warning-free. A future investigation must reproduce and classify that warning before treating it as a lifecycle defect.

Detailed observed coverage, integrity checks, and limits are in `PROJECT_REPLACEMENT_ACCEPTANCE.md`. Local `native-receipt.md`, `native-results.txt`, and three launch logs are under `Temp/sbls-303-native-evidence-20261115`. Native screenshots were observed in the testing transcript; no saved screenshot files are claimed. Case and Disc packages saved during this run were inspected; no new native reopen or PNG export pass is claimed. Earlier #358 preservation/export coverage remains separate, as does #308's known legacy restore/baseline mismatch. The legacy fixture was used only for failure testing and not to establish cleanliness.

Final native state was a disposable blank Case cover, window `163711352`, runner `14016`, intentionally left open. This receipt covers representative Windows branches rather than every Cartesian permutation, shortcut, menu item, platform, packaged build, screen reader, or print condition. Read fresh native state before any later interaction.

### Initial native Open observation delay (2026-11-15 UTC)

On primary `51ad8df8`, one Home Load Project click returned successfully. Two immediate screenshots and window inventory still showed Home without a separate dialog. No input was repeated. A later read-only `getAXStateAndScreenshot` showed the owned Windows Open dialog, proving the original action executed. Window inventory still did not list that owned modal separately, so absence from the top-level inventory was not evidence of failure. The delay mechanism is unknown; no application regression or lost click is established. Continue through the observed dialog using its normal filename controls. Do not repeat the initiating click merely because an immediate observation is stale.

### Native filename-input outcome remains uncertain (2026-11-15 UTC)

After the owned Open dialog became visible on primary `51ad8df8`, one documented Alt+N, Ctrl+A, type full disposable legacy path, Return batch was sent through the main native app binding. All calls returned without errors. Subsequent screenshots still showed the Open dialog with an empty filename, and AX continued to report Search Box focus. No project loaded and no error dialog appeared. No input has been repeated. The immediate evidence does not distinguish delayed input/observation from failed focus or input routing to an owned modal; the underlying cause is unknown. Navigation is paused pending a supported correction. Repeating the filename batch, clicking a different control, or restarting is not yet justified by this observation alone.

Prior-route comparison: the #303 tester confirmed the same main-app binding and exact `Alt_L+n`, `Control_L+a`, `typeText`, `Return` sequence had succeeded for both Open and Save As. That tester experienced stale AX and an occasional stale immediate screenshot, but not a persistently blank filename with Search Box focus. A read-only rebind of window `7145026` did not change the observed state. Filename remains empty, Search still displays its `Search src-tauri` placeholder, and no search results or entered path are visible. Therefore neither wrong key syntax nor a requirement for a separately bound dialog is established. No supported correction has been found. Native acceptance is blocked before loading a project; leave the app/dialog open, do not retry input or restart without new evidence.

### User-authorized retry after local tooling update (2026-11-15 UTC)

The user reported updating the local Codex instance and asked to try again. Environment discovery now reports computer-use and unified-computer-use version `26.1111.21308`. Primary is clean at `cbd4bdb5`; a fresh native inventory has no SBLS window. The old filename-input cause remains unknown. This is a fresh attempt explicitly requested after a material tooling change, not evidence that the earlier failure is understood or fixed. Relaunch from the primary checkout, select a freshly observed exact native executable/window, and verify each input outcome. Stop on a new unresolved failure and keep the prior receipt intact.

### Post-update native filename attempt remains blocked (2026-11-15 UTC)

On primary `cbd4bdb5`, the user-authorized fresh launch using tooling version `26.1111.21308` reached native Home. The exact approved `app.exe` was observed as window `462656`. The exposed Raise action successfully brought it in front of Steam. A single Home Load Project click opened the owned Windows Open dialog; the immediate observation was stale, but a later read-only observation confirmed the dialog. No opening click was repeated.

To isolate the previous batch, `app.pressKey('Alt_L+n')` was sent alone and observed. The dialog screenshot showed a filename caret while AX still reported Search Box focus. A single `app.typeText` of the full disposable `legacy-full-branding.sbls.json` path returned without error. Immediate and subsequent read-only screenshots showed the filename still empty, Search still displaying its placeholder, and no entered path or error. Return was not pressed, and neither focus nor typing was retried. The native window remained present; the owned dialog was observable through the main binding but was not separately listed in top-level window inventory.

The current API documents main-window activation for input and supports owned-modal screenshots. That does not establish where this unsuccessful text input went or why it had no visible effect. Prior successful #303 batches used the same key syntax and main-app binding. No validation or routing error was returned, and the launch log contains no corresponding application error. The underlying focus/input/observation cause remains unknown, so no alternate-input correction is yet evidence-supported. Native testing is paused with the app and Open dialog left open. No project was loaded, saved, converted, or exported in this attempt; all four source fixtures and their disposable copies remain byte-identical to the source manifest. This is a tooling/native-navigation blocker, not evidence of a #308 application regression. The prior blocked receipt is preserved; the separate post-update receipt and launch log are in `Temp/sbls-308-native-evidence-20261115`.

### Read-only owned-dialog control investigation (2026-11-15 UTC)

Fresh native inventory still identifies only SBLS main window `462656`; it provides no separately bindable Open window ID. The current main binding exposes owned Open dialog AX index 44, File name combo index 134, editable File name field index 135, Open button 140, and Cancel button 141. Both File name controls are marked `(settable, string)`. These are current observation indices, not stable IDs; they must be refreshed before any action. AX index 44 must not be treated as a native `windowId`.

Current official CUA documentation declares `App.setValue(elementIndex, value)`, and its Windows notes explicitly permit `app.setValue` to edit controls. It also supports element-index click and coordinate input tied to an observed modal screenshot ID. A direct `setValue` on the freshly observed editable File name control is therefore a documented, grounded diagnostic alternative to focus-dependent `typeText`; it would avoid guessing which control currently has keyboard focus. It has not been attempted and is not a proven correction. The observations still do not identify why Alt+N/typeText had no visible effect, or establish a main-binding routing defect versus focus or observation failure. No input was sent during this read-only investigation. If this bounded diagnostic is authorized, perform only the direct setter, inspect AX and screenshot, and do not submit Open until the exact intended path is visibly verified. Stop on an error, denial, or unchanged/uncertain result; do not cycle through alternative input methods.

### Explicit diagnostic exception for direct filename entry (2026-11-15 UTC)

The user explicitly approved one direct File name setter diagnostic after being told that the typing failure cause is unknown: "Yes go ahead, keep going till a resolution is found". The approved diagnostic only enters the disposable fixture path. Use a freshly observed native File name edit control with the documented `setValue` API, then inspect the resulting value before submitting Open. This is a specific exception to the unknown-cause navigation stop, not proof of the earlier cause or permission to bypass a denial, target guard, or other tool restriction. Continue useful supported diagnosis and acceptance if successful. Do not repeat the failed `typeText` route or blindly repeat a new failure. Outcome pending.

The first direct setter call returned `element 135 is not available in cached app state for app.exe` before editing. The prior observation ended with a standalone screenshot after the AX read. Current CUA documentation requires a fresh full AX tree after screenshot-only observation before relying on accessibility indices. That cache precondition was not met, making observation order a supported initial hypothesis for the unavailable-element rejection; it does not explain the earlier silent keyboard failure. Supported correction: make a fresh full AX read the final observation, use its current File name edit index for one setter call, and then observe. No Return or Open activation occurred. Corrected diagnostic outcome pending.

The corrected setter attempt immediately after a fresh full AX read returned the same unavailable-element error. Thus screenshot ordering was not sufficient to explain or correct the failure. The direct setter cannot currently resolve the exposed File name index in its action cache; why the AX/action cache disagree is unknown. No setter reached the field, and no Open/Return was sent. Do not repeat the setter. Current CUA documentation explicitly recommends screenshot-coordinate actions when native AX actions fail. A fresh screenshot of the owned dialog provides a grounded coordinate target for a distinct File name focus-only click, using its screenshotId and normal target guard. This can avoid the unavailable index lookup but has not been attempted or accepted yet. Inspect focus after that one click before entering or submitting any path; if the effect is uncertain or rejected, stop and investigate without repeating it.

Coordinate follow-up: after rereading this guide and observing the current owned-dialog screenshot, one click at the visible File name field was accepted with `screenshotId="screenshot-1"`. The screenshot showed the cursor in that field and a filename caret, but AX continued to report Search Box focus. One documented plain-text `app.paste` of the disposable path then returned without error. Immediate and subsequent read-only screenshots still showed an empty filename and unchanged Search placeholder. No Open/Return, repeated paste, setter, or click followed. The coordinate action avoided the index-cache rejection, but successful text entry is not established; the keyboard/paste cause remains unknown. A possible distinct diagnostic is staging disposable fixture copies in a uniquely named folder under the picker's currently observed directory, then selecting a visible file without text entry. That route has not yet been performed and must not be described as a correction or acceptance result.

Under the user's explicit continuation, a distinct file-list diagnostic is prepared: verified disposable fixtures were copied into the previously nonexistent `src-tauri/sbls-native-308-disposable-20261115-01` folder, which is beneath the picker's observed current directory. All four copied SHA-256 values match the preserved source manifest. Three empty output subfolders were also created. This temporary folder is untracked test evidence and must be explicitly excluded from every commit; no user file was overwritten or removed. Native file-list selection avoids the text-entry APIs that failed above. Observe the folder, selected fixture, and resulting filename before Open; use fresh screenshot coordinates and the normal target guard. The earlier input cause remains unknown. Selection outcome pending.

File-list outcome: the staging folder appeared automatically in the owned Open dialog. A double-click opened it, a single click selected `legacy-full-branding.sbls.json`, and both AX and screenshot showed that exact filename before a single Open-button click. The full-branding Disc then rendered with its expected legacy-conversion warning. This verifies a native pointer/file-list route that avoids the failed text-entry methods; it does not resolve their underlying causes. One transitional AX read was unavailable while entering the folder, but the screenshot confirmed the new breadcrumb and files without repeating input. Use this observed file-list route for subsequent disposable fixtures and verify every selection before submission.

The Save As dialog starts in Desktop with the default filename steam-backup-label.sbls. A verified-new Desktop/sbls-308-native-output-20261115-01 folder with empty failure, first, second, and exports subfolders was prepared for pointer-only output selection. No existing user file was changed. Select the observed empty output folder and verify its breadcrumb and default filename before Save; never overwrite a fixture.

### Native lifecycle progress and minimal conversion failure (2026-11-15 UTC)

The pointer-only file-list route loaded the full-branding legacy fixture successfully. Canceling a later Open picker retained the displayed design. This cancellation does not itself establish clean Open replacement: the guard is evaluated after file selection. That distinction was observed when selecting the minimal fixture from a new blank Disc subsequently opened the replacement guard.

Full-branding Save conversion was deliberately attempted to the fresh Desktop/sbls-308-native-output-20261115-01/failure/steam-backup-label.sbls destination. It returned the expected invalid-image message, kept the visible design, and created no output. The staged source remained SHA-256 BFB46F90992A3B5805C7E2D97653B941A6E6C601893385D1A3D31CB3DA5C4693. New Disc then completed immediately without a replacement guard. This is evidence that the untouched restored legacy baseline, including after failed conversion, remained clean for New. Complete file-selected clean Open remains to be checked.

After discarding the disposable blank Disc through its expected guard, native Open loaded the unchanged repository legacy-minimal-0.1.0 fixture. Save conversion to the verified-empty Desktop/sbls-308-native-output-20261115-01/first/steam-backup-label.sbls destination unexpectedly returned: "A required project asset could not be captured safely." The destination directory remains empty, and the visible minimal Disc was retained. The picker and pointer destination selection succeeded; this is an application-level capture failure, not another filename-entry failure. Its root cause and whether it predates the baseline repair remain unproven. UI input stopped immediately. No conversion retry, source modification, restart, or close was attempted.

The launch log includes one controlled/uncontrolled input warning at 01:46:54 but no capture stack. That warning is not established as the cause. The parent was informed and the source owner is to investigate the restoration/capture path before a supported retry. Native acceptance remains partial. No valid conversion, subsequent Save path adoption, Save As, new package clean-Open, Home/Resume, or PNG export pass is claimed yet.

### Unaffected native lifecycle controls (2026-11-15 UTC)

After the source owner confirmed the live minimal project was not needed for diagnosis, the parent authorized unaffected checks without retrying its Save. Completing native file selection from the unchanged minimal legacy project loaded full-branding without a guard. Completing the next selection from untouched full-branding loaded the Disc package without a guard. These completed replacements establish clean Open behavior, unlike the earlier canceled picker.

The Disc package preview retained its five-format design with JPEG title artwork disabled. Home explicitly reported "All changes saved - Disc editor"; Resume restored the preview. Game Title > Show game logo was unchecked. Enabling it restored the retained 1 x 1 artwork, and native File > New Disc opened the unsaved-changes guard. Cancel retained the project and enabled artwork. Turning the same checkbox off restored the original state; a completed native Open selection then loaded the Case package without a guard. No source package was saved over.

Case opened on Cover Sheet with its background disabled. Enabling the retained background displayed the expected 2:1 magenta rectangle. Disabling it again restored the original preview. Home reported "All changes saved - Front surface", and Resume returned to Case Front with the hidden artwork state preserved. This is representative Case preservation and clean Home/Resume coverage, not a repeat of every earlier Front/Back/Spine route.

The session is now idle on the unchanged disposable Case, window 462656, with no pending dialog. This is a safe integration checkpoint. The minimal conversion fix must be integrated and the source freshly reopened before its Save is retried. Successful conversion, repeated Save/path adoption, Save As/path cancellation, and representative PNG export remain pending. The earlier text-entry cause remains unresolved; only pointer-based dialog navigation has succeeded in this run.

### Diagnosed sparse-legacy conversion correction (2026-11-15 UTC)

The implementation owner reproduced the minimal-fixture failure in the production capture request: sparse legacy restoration supplied the runtime default Steam banner URL with null provenance, so disc.steam-banner alone was classified unsupported-nonportable. The reviewed correction preserves the actual default built-in provenance only when the saved project has no custom-banner evidence; it does not relax capture validation for arbitrary URLs. Corrected candidate cb3e6357 is now integrated into primary 71397958ba68f676c0f4a7e07caf42f9992af388, and the primary build/dist rebuild passed. The running native launch log recorded an HMR update for /src/app/App.tsx at 02:04:20. No restart was needed or performed at this checkpoint.

The parent authorized fresh native validation. Reopen the original unchanged minimal fixture so the corrected restore path runs; do not retry Save against the old restored session. Then use a verified-new output directory, inspect the result and source hash, and stop on any new unresolved failure. This is the evidence-supported correction for the application capture failure; it does not explain or authorize retries of the separate keyboard/paste or AX setter failures.

### Corrected conversion and dirty failure validation

Fresh Open of the original minimal legacy copy after the 71397958 HMR update successfully converted to a new package. Repeated Save wrote the adopted first path. Explicit native File > Save As created a second path; canceling another Save As retained that second path, demonstrated by a subsequent Save advancing only its modification time. A byte-identical staged copy reopened natively without a guard. Representative native PNG export completed at 1423 x 1423 pixels and was visually inspected. Detailed hashes and metadata limits are recorded in the local acceptance receipt.

The full-branding legacy fixture was freshly reopened from the converted package without a guard. Turning off its checked Game title control removed the title from the preview. Native File > New Disc then showed the expected unsaved-changes guard. The next deliberate negative test is the guard's Save branch, targeting the verified-new dirty-failure folder. Its unsupported legacy images are already known to fail validation; this is an authorized failure-preservation test, not a blind retry intended to make unsupported assets save. Observe that failure aborts replacement, retains the title edit and dirty state, creates no output, and preserves the legacy source.
The deliberate guarded Save returned the expected invalid-image error, created no output, and aborted New Disc replacement. The full-branding preview and unchecked Game title edit remain. No conversion retry is planned. Continue only to observe retained dirty state and cancellation, then leave the disposable project open.

Final negative-test outcome: after the expected guarded Save failure, native File > New Disc still showed the unsaved-changes guard. Cancel retained the full-branding project with Game title disabled. All 12 original/evidence/staged fixture instances match their original hashes. The app remains open on that disposable dirty project with no modal. Successful conversion, repeated Save, Save As adoption/cancel retention, converted-package reopen/clean replacement, and representative 1423 x 1423 PNG export are now verified. PNG has no pHYs chunk, so embedded DPI and physical print calibration are not claimed. Detailed artifact hashes, timestamps, coverage and limits are in Temp/sbls-308-native-evidence-20261115/native-final-acceptance.md. The untracked staging folder remains explicitly excluded from commits. Earlier failure evidence and restrictions remain in force; no new retry of typing/paste, setValue or Ctrl+Shift+S occurred.

## Isolated #360 source reconciliation, 2026-11-15

No native app was launched, closed, restarted, captured or operated in this source pass. The old Close/Quit adapter was reused on current main in a separate worktree. Baseline focused tests passed, but a deferred-native-commit regression proved old async import authority still usable during handoff; the expanded ownership baseline failed nine cases while two Cancel controls passed. The correction blocks async admission before retirement notifications and retains the barrier until a proven-safe native rejection or terminal success. Unknown transport outcomes stay fail-closed.

The first build after making disposal awaitable failed at ApplicationLifecycleBoundary.tsx:16: React effect cleanup may not return Promise<void>. This was a source integration/type error, not an app/runtime observation. The supported correction keeps synchronous React cleanup and explicitly discards the returned once-only cleanup promise; callers requiring completion can still await runtime.dispose(). The HMR call uses the same explicit void boundary. Rerun build and aggregate checks after this correction; native acceptance remains separate.

The isolated interaction-lease unit fixture initially failed because its minimal document stub omitted querySelector, which the real hasApplicationModal owner requires. No native or browser page was involved. The supported fixture correction supplies querySelector returning null for the explicit no-modal case; production modal ownership is unchanged. The earlier cleanup-adapter correction passed build on rerun.

Independent review of candidate 37407fc5 found that the native menu is outside the inert DOM: after uncertain or successful native acknowledgement released the original busy scope, New/Open capabilities reopened. A dedicated six-case regression reproduced four failures (Close/Quit after success or uncertainty) while both proven-rejection controls passed. The correction gates all registered semantic command capabilities and dispatch at the existing composition root while the native lease owns admission, including export and Case commands. Synchronous lifecycle publication remains available for the required final Case finish.

The first full Node run stopped with a screenshot-ownership fixture startup failure. Chromium reported net::ERR_NETWORK_CHANGED while loading the isolated loopback page, then the fixture's waitForFunction timed out before its harness was ready; the afterEach diagnostic reported the same resource errors. This did not reach the feature assertion and does not establish an app regression. Rust compilation was running concurrently, but that is not established as the network error's cause. The supported correction is one fresh isolated headless fixture run after native compilation finishes, retaining the existing timeout and production source, then repeat the full immutable-head gate if focused startup succeeds. Do not alter production or weaken assertions to hide the startup failure.

Focused correction outcome: the fresh isolated screenshot fixture and six command-admission cases passed 36/36 with no skipped, cancelled or failed tests. No timeout or assertion was changed. The Rust application and codec suites also completed 338 tests successfully; these are automated checks only, not native-window acceptance.

## Native #360 acceptance in primary 5088fa23

Fresh native inventory had no SBLS window and read-only app/node lookup returned no matches. The announced primary launch used the existing Cargo target, offline Cargo, one build job and tauri dev --no-watch. Build finished in 30.06 seconds with a nonfatal incremental-cache hard-link fallback warning. Runner 11203 opened exact app.exe window 4327054 on Home with no session. Exposed Raise brought the occluded app into view. A declared X-close test then removed the window without a guard. The immediate post-close AX reported 'window is not a usable app window'; fresh inventory confirmed the app absent, so this was a closed target, not permission to repeat input. Runtime completion is checked separately.

New source copies are in the previously absent src-tauri/sbls-native-360-disposable-20261115-01 folder; all four hashes match preserved originals. New Desktop/sbls-360-native-output-20261115-01 destinations are empty. This new staging folder and both earlier staging folders are excluded from every commit. Failed filename typing/paste/setter, Ctrl+Shift+S and upload routes remain excluded; native pointer file-list selection is the supported route.

Launch 2 (runner 9465, window 6557740) verified a dirty new Disc X guard, one prompt after repeated X activation, and Cancel preserving preview. Return Home retained the unsaved Disc. Ctrl+Q from Home opened the guard; Save opened Save As. A repeated Ctrl+Q while the native picker owned input produced no additional visible prompt/window. Cancelling Save As returned Home with Quit cancelled and the unsaved Resume card; Resume restored the Disc. Alt+F4 then Save created a new 8,559-byte package in the empty Desktop/sbls-360-native-output-20261115-01/disc-save folder and closed the app. A post-action capture reported no foreground process; fresh native inventory and app-process lookup independently confirmed absence. The Tauri dev runner emitted its own CIM access-unavailable cleanup error, as in the previous launch. The tester did not invoke/retry CIM; only the owned runner was interrupted after observed app closure. Native closure and dev-runner cleanup are separate outcomes.

Launch 3 (runner 45042, window 23856374) reopened saved-disc.sbls, the byte-identical copy of the close-time output, and restored the Steam Disc preview. Explicit File > Close Window exited without a guard; inventory and process lookup confirmed absence. Post-close unusable-window observation and dev-runner cleanup warnings were recorded separately; no native input was retried. The owned runner was interrupted only after observed app closure.

Case launch 4: Save As created a byte-identical baseline in the new case-framing output folder. Selecting Crop via observed fit combo, End and Return succeeded, but the accompanying screenshot reported 'no monitor found for window'. A read-only screenshot then visibly confirmed Crop and horizontal focus 82; no input was repeated. This repeats the known transient capture availability symptom, with underlying cause still unknown, not a failed selection.

Case horizontal focus completed a drag from 82 to 18, confirmed by a later screenshot (the immediate frame lagged). Ctrl+W opened one dirty guard; Cancel preserved Crop/18/50/1 and preview, and the on-disk baseline hash stayed unchanged. Ctrl+Q then Save wrote the adopted output path (5,974,127 bytes, SHA256 24DD8B651E5F4DDC9CF64F9566B889DEBBEF82894554FF700258912BDEE77618) and terminated the app. Fresh inventory and process lookup confirmed absence. This is completed-gesture/final-value acceptance, not a held-pointer race. The dev runner logged a Chromium window-class cleanup warning and its recurring CIM access error after exit; no retry of those operations was issued.

Launch 5 (runner 77855, window 23268902) reopened the byte-identical saved-case-final.sbls copy. Native controls showed Crop, horizontal focus 18, vertical focus 50 and zoom 1 with the image retained. Unedited File > Quit terminated without a guard, confirmed by native inventory and app-process absence. Only the owned dev runner was interrupted after the recurring post-exit cleanup warnings.

Launch 6 (runner 60492, window 1967734) loaded the known unsupported-image legacy fixture, then disabled Game title. Ctrl+Q opened the dirty guard; Save selected a new expected-failure destination. The native save returned a visible image-invalid error toast, left the same preview and disabled title open, and created no file. This is the expected fixture validation failure, not a navigation failure or a new regression. No Save retry is planned; a fresh guard will test retained dirty state and separate Discard.

The post-failure Quit guard confirmed unsaved changes remained. Discard then terminated the disposable Disc, confirmed by native inventory and app-process absence. All six launches produced one observed native exit each. Final runner cleanup was limited to the owned execution session after app exit, and no app/node process or port 5173 listener remained in the final read-only check. CUA completion_summary was sent; no native app is left open. Seven original fixture hashes and all four source-copy hashes remain unchanged. These are representative Windows routes, not every entrance/state combination; live async races, held-pointer timing, Open/export overlap, native handoff rejection/uncertainty injection and other platforms remain unobserved. Exact scoped results and artifacts are recorded in Temp/sbls-360-native-evidence-20261115/native-acceptance-receipt.md and final-artifact-manifest.json.

## Isolated #359 PNG density reconciliation, 2026-11-15

No native app was launched, closed, restarted, captured or operated in this source pass. PR #389's focused abf2dac9 implementation was reused on main 23b84701 in an isolated worktree without conflicts. The primary checkout and active #360 acceptance runtime remain untouched.

A new byte-level boundary regression failed exactly once against the old encoder: 10 tests passed and the new case failed with Missing expected exception for density 0x80000000. The PNG specification defines its four-byte unsigned integer type as 0 through 2^31-1; the old draft allowed the full uint32 range. The supported correction limits density to 0x7fffffff, with explicit valid and invalid edge tests. This does not change ordinary 300-DPI output or renderer pixels. The same focused tests must be rerun after the correction. Calibration tolerance remains a proposal, not approved release evidence.

The corrected pure encoder and application export-workflow batch passed 31/31 tests. Disc, Cover and Tray each prove that a real serializer rejection prevents the destination write and emits one failure rather than success. Dependency setup copied the existing installed packages from the validated #360 isolated worktree only after matching lockfile hashes; no package versions or permissions changed. Headless fixtures use the verified process-local Playwright cache, not the user's native runtime.

The real headless Disc, Cover and Tray exporter cases passed 3/3 with guides off/on, canonical density bytes, unchanged non-density chunks and identical independently decoded pixels. Build, lint, dependency cycles (978 files), discovery (3/3) and diff-check passed. These are source/byte diagnostics, not native visual or physical-print acceptance. Final full-suite and immutable-head review remain separate.

### 2026-11-16 #362 controlled locked PNG destination
Disposable native Disc export succeeded. A test-owned FileShare.Read handle then deliberately denied replacement. Native overwrite confirmation completed; app reported 'PNG destination commit failed during destination replacement: Access is denied. (os error 5). The destination was not replaced; retry is safe.' This is the expected test fixture failure, not input failure. Supported correction: release the owned handle via its sentinel, verify release, then repeat the observed pointer-only Desktop/folder Save route. No filename typing retries.

The lock holder confirmed release, and the same pointer-only overwrite route succeeded. Original/failed/retried PNG SHA256: 632f5fdcd2e9fd2f1b0b006176010beb1db82fcbd6bcd4db4475ee13781c31d5, 146405 bytes, 1423 x 1423 at 300 DPI. Failure preserved original UTC mtime 2026-11-16T09:54:00.0717192Z; successful retry changed it to 2026-11-16T09:58:52.0394301Z. Directory enumeration after failure and retry contained only the target PNG, no temporary remnants. PNG bytes also match the prior native Disc/no-guides reference.

Runtime used primary Case integration 5f289f908bfc10a5de07fa9e8999456c8517c6a0, whose #362 patch matches isolated current-main candidate 147e33976d84f14a274b7bfc9776d1cea0239bb8. Main gates: 2838 Node tests, 343 Rust tests, build, lint, cycles (978 files), discovery (3/3). Combined Case gates: 3010 Node tests, build, lint, cycles and discovery; Rust subtree identical to tested main candidate. Independent review approved both trees after correcting a stale export-contract table row. No production renderer or Case file changed.

Announced Alt+F4 > Discard Changes closed only the disposable blank Disc. Fresh inventory and process checks confirmed app absence, owned runner exited 0, and no node process or port 5173 listener remained. Known post-exit CIM cleanup warning was not retried. Fixture lock was released. This establishes representative Windows Disc new-file, locked-replacement preservation/feedback, and safe-retry acceptance only; native Case/other OS acceptance, physical print calibration, permission-denied directories and disk-full native conditions were not exercised. Nothing was published, merged or closed.

### 2026-11-17 #362 native Case acceptance and platform boundary

Announced native run used primary 6f827e4a, retaining the reviewed #362 implementation and separate local Case history. Runner 56403/window 13503342 opened the preserved saved-case-final.sbls through the native file list. Its SHA256 remained 24dd8b651e5f4ddc9cf64f9566b889debbef82894554ff700258912bdee77618. Ctrl+E preflight reported Tray Card 1780 x 1390 at 300 DPI, no guides, five visible elements and both spines. Pointer-only destination navigation created Desktop/sbls-362-case-acceptance-20261117/steam-backup-tray-card.png (328325 bytes, SHA256 312198480121756e0b682600d4addec170d8d8666476207598d37c84fcab29be).

Template Home/Return selected Cover Sheet. The immediate screenshot returned the previously documented transient 'no monitor found for window'; a read-only screenshot confirmed the settled Cover preview without repeating input. Cover preflight reported 1414 x 1414 at 300 DPI, no guides and two visible elements. Native Save As replaced only a deliberately pre-created disposable sentinel after Yes confirmation. Success toast read 'Exported Cover Sheet 1414 x 1414px...'. The resulting steam-backup-cover-sheet.png is 114558 bytes, SHA256 b1eb5b309a088fb60f41d2a80cd543749ec145cc9bcfa942610ee71cd64a5603. Both PNGs are byte-identical to their retained 2026-11-15 #359 guides-off native baselines; file-image inspection shows retained Portal/Steam marks and Tray screenshot. No temporary export files remain. No source project or prior export was overwritten.

Announced Alt+F4 terminated the session. Immediate unusable-window observation was confirmed with fresh inventory/process absence, not retried. Runner exited 0 with its known post-exit CIM cleanup warning; no app/node process or port 5173 listener remained. CUA completion was sent. Native Case new-file and replacement routing now supplement the prior Disc locked-failure/retry acceptance. This is representative Windows development acceptance, not packaged, physical-print or every failure-phase GUI acceptance.

Published source 92e835ff passed exact-head GitHub CI run 43989477371 (frontend build, full Node tests, Windows Rust). Linux exact-head source was independently inspected in a clean clone, but no Linux Rust tests were run: the available cloud environment has no Rust compiler/Cargo or GTK3/WebKitGTK4.1 dependencies, no compiler/container cache or Rust-ready configured environment, and existing CI runs Rust only on Windows. No software was installed. Unix uses the existing same-directory rename owner; source reasoning is not execution proof. Keep Linux writer/platform acceptance explicit and #362 open until its disposition is recorded; broader packaged/platform acceptance remains coordinated with #382/#333/#334. No universal crash/power-loss guarantee is claimed.

### 2026-11-17 #368 isolated benchmark oracle correction
The first strengthened browser PNG oracle failed after export, before any report was saved: DataView expected ArrayBuffer, but production exporters intentionally return number[] bytes. This is benchmark adapter misuse, not export failure. Convert returned bytes with Uint8Array.from outside the measured exporter boundary before byte-header validation. No source/export semantics change or native UI occurred. Reread before the corrected diagnostic run; do not treat the failed run as accepted timing evidence.

The corrected browser diagnostic passed all six fixtures, including raw full-image bounds and PNG signature/IHDR/300-DPI metadata. Separate native-code benchmark passed all six exact asset round trips. No native UI acceptance is implied.


## Lifecycle observer component diagnostic (2026-11-17)

The first isolated headless report-component fixture imported React through its
raw CommonJS file URL. Vite reported that react/index.js has no default export;
no report interaction completed and no native app was launched. This is a harness
module-resolution error, not an application regression. The supported correction
is to use bare React imports through Vite's module resolver, matching application
source. Read this entry before the corrected diagnostic. The fixture has no
project/native bridge and cannot establish native acceptance.

Corrected headless component diagnostic passed disabled production/unset flag
controls, accessible report text, and explicit-refresh isolation: adding a
synthetic sample did not change displayed report text until Refresh. This is
component behavior only; primary native report retrieval remains outstanding.


## Native #368 observer retrieval (2026-11-17)
On primary aef5f9f8, initial AX-index Load Project click failed with 'coordinate input geometry is unavailable'. No picker appeared; a fresh combined AX/screenshot showed Home unchanged and the button visibly present. This is an input-geometry availability failure, not an app regression. Use the documented screenshot-coordinate route against that fresh Home capture; do not repeat the failed AX action. No project mutation occurred before correction.
The screenshot-coordinate correction opened the native Open picker. Its immediate AX refresh was unavailable, but fresh screenshot showed the owned Open dialog at src-tauri; the click succeeded. For picker actions use fresh dialog screenshotId coordinates, as in the verified pointer route. First action is Cancel to collect a real cancelled dispatch outcome.
Native Ctrl+Shift+S returned without error but fresh AX/screenshot showed no Save As dialog and the edited Disc remained visible. Source registers Ctrl+Shift+S, but this does not establish delivery or why it had no effect. Do not repeat the accelerator. Use the existing visible File menu route, observing its actual Save As item before invoking it.
Subsequent observation corrected the preliminary Ctrl+Shift+S diagnosis: the next screenshot exposed a native Save As dialog with default steam-backup-label.sbls. The elapsed observation/arrival ordering is uncertain, so no assertion of shortcut failure is made. The attempted File click did not expose a menu; do not repeat either action. Continue the already-open Save As via pointer folder selection, preserving default filename in a fresh output directory.
Attempted case-normal.sbls Open via the fresh visible file-list double-click closed the picker, but later AX/screenshot still showed the prior Disc with background disabled. No Case acceptance is claimed. Do not retry Open until its actual outcome is established. Read the passive report and launch log, and inspect fixture validity without further project mutation.
Explicit report Refresh exposed 10 samples, dropped 0/invalid 0. Disc Open, Save As, known-path Save, PNG export and reopen succeeded; background edit synchronized. The final Case Open is explicitly failure, state generation 4 to 4. No Case project replaced the saved Disc. Read-only fixture investigation continues; the announced controlled close is safe with saved unchanged Disc.
Read-only production staging reproduced the Case failure: caseInsertLayoutPreset must be an object for Case projects. Baseline request generation framed captureNormalizedProjectSnapshot, which intentionally omits persisted preset state. Main and primary schema/staging owners match; this is a diagnostic fixture serialization gap, not local Case incompatibility. Preserve historical reports; correct generator and add a production Open staging oracle before new Case acceptance. Announced Alt+F4 closed window4591406, confirmed absent by fresh inventory. Runner emitted known post-close CIM cleanup warning; no CIM retry attempted.

Native runner cleanup note: after the observed app window closed, runner 21553 remained after a CIM cleanup warning and required Ctrl+C, exiting 1. This is not an app-window closure failure; it is not a clean runner-exit claim.

### Historical Windows diagnostics: #368 (November 17–19, 2026)

The corrected Case fixture retained the full persisted state; six native hydrations recovered its assets and preset. Keep the original read-only and use a separate disposable copy for saves. Saving a fixture inside the watched Tauri source tree triggered a dev rebuild and replaced the test window. That is a test-location confound, not an application Save failure or memory-run result. Keep disposable inputs, outputs and raw reports outside the watched checkout.

On the November 18 primary Windows build, entering 0.65 in the Disc title-artwork Scale field left 0.35 visible; the exact input or focus cause was not established. A separately observed pointer click reached 2.5, and a drag reached 1.29. Save and reopen preserved the disabled image and its scale. The 1423 × 1423 export at 300 DPI succeeded. Matching-props layout commits (8.0, 6.7, 7.0 ms) are not displayed-pixel latency.

The Custom note accessibility setter failed with 0x80040201. Use the visible editor host and confirm a caret before testing ordinary keyboard input. One printable key reached the inline editor and produced a 10.3 ms layout commit. Ctrl+S did not establish a save while editing; the normal Close dirty guard and Save completed the disposable package. Package inspection confirmed the text and asset integrity; the original hash was unchanged. This is single-key evidence, not bulk typing or setter recovery.

For repeated measurements, use a warm-up and five separated events per channel and size, capture reports before closing, and arm process-tree sampling before the run. Keep Disc and Case outputs separate and distinguish a local Case build from canonical timing evidence. Treat a delayed Open dialog as already in flight until reobserved. If a shifting layout or native popup target guard prevents input, reobserve the settled control or use the focused selector's supported keyboard route; do not repeat uncertain input. The preparation and intermediate attempts did not establish full six-fixture or displayed-frame acceptance.

### 2026-11-25 #366 isolated Guided history diagnostic
The first run (Windows browser job 139530813975, draft df7d64e8) passed 11 of 12, no skips. The Classic case completed Apply and Undo, including exact prior Guided state and empty placeholder geometry, then failed at the assertion expecting the preset picker still to read "classic-top-title". The sidebar deliberately clears the picker after any successful Apply via setSelectedPresetId(''); the test did not observe that baseline before Undo. Redo did not run, so its evidence is still outstanding. Do not change product picker behavior. Observe the cleared picker immediately after Apply, then select a different preset without applying, and verify that this deliberate UI-only selection survives both history steps. Add the populated Save/PNG capture as a separately named diagnostic. Only the Windows sandboxed Chromium lane is involved; this is not native acceptance or a primary-checkout change.

### 2026-11-25 #366 template and Guided reset verification
Both edits reached the legacy mirror, which resets the draft Undo stack for unclassified persisted edits. The template also lacked an exact restore plan. A blank Classic fixture showed that normalized placeholders need not move between built-in templates even when their attachment must be rebuilt for the target. Test a constrained authored placement and compare actual geometry rather than assuming a stock change moves a blank guide. First source build reported mismatched saved/runtime template shapes, readonly cloned custom arrays, and an outdated callback in the inline-dimensions harness. Correct those adapters; no browser or native window was invoked.

The first Windows mounted run (45721770534, job 139581617825) passed Apply, template switch, omission, Reset, and exact Reset document readback. It timed out at the test's second Reset click. The Guided progress panel deliberately unmounts when no actions remain, so there is no button for that second click; no Undo/Redo steps in this new test had run yet. Observe the control is absent after the first Reset, then run the full Undo/Redo journey. Keep the already-reset no-op assertion in the composition-root test, where the operation can still be invoked directly.

### 2026-11-26 #366 isolated Steam history candidate
The first source build of the new import planner found two placement inputs missing their required template and a leftover type-only import from the older private checkpoint. No browser or native step ran. Pass the exact selected template to both text fit owners and remove the unused import before validating this candidate.

The first mounted run (45740898518, Windows job 139645354505) passed the existing newer/retired two-PNG journey and 13 other diagnostics. The new Save As/Undo test stopped before Save: the second search result was intentionally disabled while the first import was pending. The two-PNG journey permits the second result by committing a separate Subtitle edit, which retires the first request. Save As needs no supersession prerequisite. Keep the second-request coverage in that passing test and use one pending import in the Save As/Undo test so only the path/baseline change is exercised. No production controls or browser settings change.

### 2026-11-26 #366 Windows package relay
Run 45743544671 (Windows job 139654051214) stopped at compilation of the added Rust test. Passing the generic project_binary_io::read function item directly did not meet decode_request_with's lifetime-general FnOnce(&Path) bound. No browser navigation or package write was reached. Use the same explicit closure as the production decode command to instantiate the generic read at each borrow; keep the actual Windows file read, strict test count, and codec untouched.

The initial local Case command-wire TypeScript check found missing parameter annotations for the two new composition-root methods. No browser or desktop action occurred. Use the existing composition-root interface parameter types explicitly, then rebuild.

The first Case history unit oracle compared clean-baseline wrapper identity. Every lifecycle store publication captures a new validated wrapper, so reference inequality is expected even when its immutable project, semantics and dirty result are unchanged. No browser or desktop action occurred. Compare the complete baseline value and the pinned exact document references, then run the same lifecycle journey.

### 2026-11-26 #366 mounted Case Steam import and history
Run 45744708408 (Windows job 139657841866) passed the original 17 browser checks and the new Case test up to its final title-control read. The Case snapshot already proved the game, metadata, active/remembered PNG, legal text and unchanged export settings in one accepted revision. Label title lookup timed out: GamePanel renders the control inside the separate Additional metadata disclosure, which this Case journey had not revealed. Open that named disclosure before reading the real control, as in the earlier Disc test; do not change production navigation or repeat the old locator unchanged. The separate Windows package relay did not rerun after this incomplete browser step.

### 2026-11-26 #366 Case preset history owner check
The first command-owner regression showed Case Detach Undo incorrectly advanced content revision from 32 to 33. The validated Detach installation can produce a distinct captured object with equivalent content, so reference inequality is not a content change. The semantic structural comparator already distinguishes persisted content from route/time and saved attachment. Use it for history revision classification and retain exact immutable target identity in the store. No desktop or browser navigation occurred.

The first shared Case preset projection fence also paused four non-mounted command fixtures. Those roots deliberately exercise the command owner without a React projection adapter and therefore had no subscriber able to acknowledge a pending presentation. Enable the fence explicitly where the real App mirror is installed (including the mounted harness); preserve headless command behavior while exercising physical renderer synchronization in the mounted test. No desktop navigation occurred.

The first App mirror wiring passed focused behavior but lint rejected a synchronous React state setter in the layout effect. Move the accepted Case aggregate projection into the existing confirmed preset dispatch-completion callback. The effect remains an observer that can only acknowledge a matching mirror. Check the returned session, content revision, and application revision before projecting the result.

The Case history candidate at 0bb11fbe passed all 19 Windows browser cases and the native package relay, but the frontend dependency-cycle check counted a type-only cycle between documentHistory and projectSession. Move the semantic Case history descriptor to the Case preset companion owner; no behavior or navigation change is needed.

### 2026-11-26 #310 sandboxed Steam feedback check
Windows run 45757026580, job 139697950829, passed the Case import revision, selected game, artwork and legal-content assertions, then timed out on the first matching text. That was the persistent hint in the collapsed Project File disclosure; its content reported 0 enabled and 1 hidden. The preview toast is an independent visible presentation and expires after 3.6 seconds. Wait for the specific visible toast immediately after commit and before draining work, without changing the app, disclosure defaults or sandbox. Undo/Redo and the later package relay did not finish on the failed run. This is a browser diagnostic, not desktop acceptance.

### 2026-11-27 #440 mounted border range fixture
CI 45941330097 passed the new track geometry case. Two existing pointer category cases timed out because the synthetic preview wrapper imported production pointer-event styles without mounting the ribbon shell, so the preview intercepted clicks. Restore that shell around the test component, keep ordinary pointer clicks and the sandbox, and also assert that the number border leaves room for its unit at narrow widths. This is a correction to the test fixture, not evidence of a native category click regression.

### 2026-11-26 #401 ribbon width diagnostic synchronization
Exact Windows job 139742828515 (CI 45770839983) found the expected four cards and equal widths, then failed the three-column fill assertion before any resize interactions in that case. The test waited for existing cards and nonempty inline width, not for the requested 1200px host or its asynchronous ResizeObserver layout; those existing conditions do not identify the width generation measured. The actual failing measured widths were absent, so timing is a hypothesis, not a proved diagnosis. Await the observed requested host and two painted frames as other width diagnostics do, and include actual card/row geometry on any assertion failure. Preserve the expected fill, stacking, stable body, focus and scroll requirements. Do not change product code or sandbox settings.

### 2026-11-27 #440 artistic card minimum
Windows CI 45941986173 found a 3px field-to-unit gap and matched 58px slider tracks at the 420px host, but the unit glyphs extended past the card edge and were clipped by its overflow rule. The owner native verification was at a different width. The packing model still assigned the pre-thickness minimums. Budget artistic range columns, their longest label and unit, gaps and card padding in the width profile so the ribbon scrolls rather than clipping card contents. Keep the glyph-edge assertion and test both Border and Background. This is mounted browser geometry evidence, not a separate native retest.


### 2026-11-27 #265 utility saturation diagnostic
The Windows browser lane in CI 45944283744 passed all three new numeric geometry cases and 81 of 82 cases total. The existing utility test passed the width bounds, smaller-first and centering checks but failed the final assertion that both groups saturated at the fixed 1600px host. The new signed field budget requires more horizontal room, so the original saturation threshold is no longer a reliable test precondition; the log did not report the allocated widths. Keep the existing intermediate samples and assertions, add a wider 1840px host for the full-cap check, and emit the full allocation history if it still fails. No sandbox, product sizing, or native acceptance changes for this retry.


### 2026-11-27 #265 catalog automation
Windows CI 45946799491 passed the select/color interaction-lock cases and found zero Live Preview or action-column crossings in 200 target/tab/width journeys. Catalog measurement flagged only the transparent Points preset chevron overlay (840 measurements). The selected preset is intentionally painted by the adjacent number input; the overlay is a native popup trigger, not a closed field label. Keep measuring every actual closed field and assert separately that preset selections reach the visible number input. Do not claim the OS-owned popup was exercised and do not change the product or the Chromium sandbox for this retry.

### 2026-11-26 #396 trusted Disc background canvas diagnostic
Exact run 45770555169 Linux job 139741889318 found and displayed the uploaded background layer, then timed out before the first pointer input at the page readiness assertion. The fixture required a non-null CSS transform translation, but shared resolved layout deliberately positions the image with the renderer's rectangle (left/top/width/height), not a transform. The run therefore does not establish a gesture failure. Measure the painted content rectangle relative to its Disc surface at the observed CSS scale; keep the native pointer-capture event sequence, transient placement, cancel restoration, one accepted release and exact project receipt assertions. Run this changed fixture through the existing pinned sandboxed Windows browser lane. This remains a browser diagnostic, not native acceptance.

Exact Windows job 139744551030 (CI 45771374827) passed the trusted full-App touch cancel/release diagnostic. Four resource-lifetime cases stopped before observing an image because the isolated renderer mounted obsolete backgroundPreviewSize instead of required layout; React reported undefined interactionRect. The standalone geometry pointer harness also still provided obsolete setOffset, while the current real hook needs begin/updateOffset/finish/cancel, so its target stayed at its initial offset. Adapt both fixture inputs to existing production contracts. Use the real shared layout in the resource-lifetime cases, keep all existing load/source/PNG assertions, and bind the keyed interaction port in the isolated geometry harness while retaining the real pointer hook and overlay. The full App test independently checks the real committed gesture boundary; no product code, browser sandbox, or acceptance threshold changes.

### 2026-11-26 #410 current Case release-point probe
The first focused browser attempt did not start Chromium: the pinned chromium_headless_shell-1223 executable was absent from the sandbox-local Playwright cache. No UI or release assertion ran. Try the workflow's existing pinned Playwright install in an isolated cache; if that is unavailable or Chromium cannot start with its sandbox, use the existing Windows CI lane. Do not disable sandboxing or substitute desktop acceptance.
The pinned install succeeded. In the restricted local runner the executable exited at chromium.launch (exit 2147483651, cleanup reported a credential error). Vite's outdated dependency-scan messages occurred during teardown; there was still no navigation. Exact platform cause is unverified. Use the existing managed Windows CI job with chromiumSandbox true and the original mounted stores. Only the diagnostic fixture changes; this is not approval to merge or a native test.

Windows sandboxed job 139742074857 (CI 45770612515, probe 7c1b9e0) mounted the real Case cover, imported the fixture artwork, captured a real pointer and committed the preceding movement in X and Y. It then failed the release X assertion at line 1223. Current Case sends pointerup through the generic finish method which clears capture without forwarding a distinct final coordinate. Keep published move/capture semantics, opt only Case into accepting the final changed coordinate of an active release from the same attached capture target, clear authority first, preserve Disc defaults, and do not apply coordinates on cancellation/loss. The Windows native package relay was not reached on the failing browser step; this is not native app acceptance.

Windows job 139765765630 (CI 45777845123) passed the previous real Case release and no-replay assertions, then timed out finding Show game logo before the new detachment test. On this branch the Game Title role contains a nested Game Logo feature disclosure which starts closed; the checkbox is inside it. Reveal Game Logo through the existing unique summary locator and explicitly wait for the visible checkbox before proceeding unchanged. No pointer capture, hide, detach or replacement gesture was attempted after the failure. No application or sandbox change.

### 2026-11-26 #380 source verification prerequisites
The first #398 focused unit run passed 29 tests but EditorPanel.test.ts did not load: this new isolated worktree had no TypeScript dependency installed. No browser or native navigation occurred. Install the locked frontend dependencies before rerunning the same unit checks. Do not change application code or any sandbox to work around the missing package.

### 2026-11-26 #380 mounted Disc fixture adaptation
Windows run 45766476096 (job 139728475555) passed 26 of 31 browser checks. Five older mounted Disc journeys stopped before interacting with their controls: the flattened inspector gives Game Info Logos and Game Title accessible level-two headings inside existing disclosure summaries. The fixture expected direct text spans. Open the unique matching role disclosure using the heading and assert the Rating badge labeled section is already visible, not a second disclosure. Preserve all rating, history, title, Save and PNG assertions. No application or sandbox change. Package relay and the remaining steps of the five tests have not been verified on this revision.

### 2026-11-27 #411 application-owned setup failure
The previous disposable startup fault failed before the application's reporter: Tauri 2.11.2 invokes its setup hook after Builder.build(), during the Ready callback; an error returned from that hook caused an exit 101 panic and emitted the raw synthetic cause. A separate Builder plugin fault reached the allowlisted report. Route errors from the SBLS-owned setup hook through the existing reporter before returning to Tauri, and keep the normal configured window and lifecycle intact. Test the healthy build and an isolated source-only test variant that returns a synthetic error from the same setup helper. No runtime fault switch goes into the PR; framework-internal Ready failures before the hook and broader #379 remain outside this test.

### 2026-11-27 #379 artwork diagnostics preflight
The first source build stopped before UI execution because the new observer used a cancellation reason outside the existing command-result union. Use its existing operation-cancelled reason; retain retired-request semantics and rerun source checks with the same locked dependencies. No native or browser run occurred.

Exact CI 46051950820 Linux job 140685175008 passed 257 tests in the failing batch. The picker source-contract assertion expected the old upload signature and discarded return value. Update the assertion to require the phase observer on the shared import, adoption inside the existing request commit, and success only after commit and adoption. Preserve the separate stale-result and modal assertions. The Windows browser lane passed; this was not a native acceptance run.

### 2026-12-08 #379 Case upload diagnostic fixture
The mounted synthetic fixture passed 48/50 tests. The two positive grouped tests received apply failure because their fixture invoked createDefaultCaseInsertImageSlot with an object instead of its positional ID and label. The generated fixture slot did not match test-slot; the primary, missing-target, validation, and cancellation controls passed. Correct the fixture IDs and labels using the documented signature before rerunning. No native interaction occurred.
Corrected mounted run: all 50 tests passed, including existing target adoption, missing target without a Case state change, stale cancellation, preflight rejection and closing the picker. The fixture swaps only the native codec boundary; it does not establish native picker acceptance.

### 2026-12-09 #371 rotated Case text

On main `01eb4157` a two-line styled title on each spine placed the first left-aligned PNG run at -582.3 local pixels while its preview line began at -80. The mirrored right-alignment cases also failed, and both centered controls passed. The spine layout recentered the line for its visible host but left its styled runs in the original reserved box. Recenter runs in the same layout step, then repeat all six alignments with the PNG and caret adapters. For Windows verification, open a disposable Case through Home, select Tray, observe both styled titles and their selection, and compare the corresponding colored spans with the exported Tray PNG.

The six corrected spine text cases passed. A separate corner probe found that non-quarter-turn spine artwork used a nearest-axis width/height swap for safe-zone and slider limits. At -135 degrees its painted right corner missed the safe edge. The editor rotation slider accepts single-degree steps. Reuse the rectangle projection already used by adopted Case viewports, keep exact quarter turns, and compare all four painted corners on both spines against the active-content fit and safe limits.

The combined-source preflight identified four spine inspector calls missing the active guide layout. Pass it from the owning section into the background and company-logo controls before repeating the build. On the Dec 9 standalone at 6247262, both angled Case markers reached their safe edges and the curved Disc selection and caret passed. The Case preview color mask also picked up guides outside the artwork. Measure only each observed artwork rectangle. The Disc background moved by the requested pointer delta before the runner timed out waiting for its selection outline. The overlay clears selection on pointer release. Observe the full outline while the pointer is held and assert it clears after release on the next attempt. The corrected Case drag starts at the displayed center and uses the banner-adjusted guide. From a saved top-right position, move a rotated active marker inward and compare its physical displacement at two preview scales.

### December 9 #372 Disc export guides

Start a disposable Disc at Home. Open Export Options and Project File. Toggle Safe zone guide and compare the real Save and PNG outputs before the edit, after the edit, after Undo and after Redo using the mounted history diagnostic. The first local diagnostic stopped before app startup because the sandbox Playwright cache lacked its pinned Chromium 1223 headless shell. The matching installation exists in the Windows user cache. Use the installed revision with Chromium sandboxing enabled, or the repository Windows CI lane. The build also identified a write to a read-only normalized record. Preserve the accepted export settings when building the immutable successor.

The corrected mounted checkbox run passed. Safe zone produced one revision and one history entry with zero additional full Disc editor captures. The saved guide value and decoded PNG changed together. Undo restored the original project and pixels, and Redo reproduced the edited pair.

For Disc number artwork, enter a number in Game / Additional metadata, enable Disc number in Additional Text, and change Display from Plain text to Graphic badge. Compare Save, preview and decoded PNG through Undo and Redo. Disable and re-enable the Disc number control and check that its saved graphic mode survives. On the first mounted attempt both editor controls were located and plain text was selected. The output diagnostic rejected the checkpoint label before Save; its guard accepted only before/applied/undo/redo. Use those four established labels and explicitly register hidden/shown for the retention check. The corrected run passed. Disc 3 appeared on the graphic badge and the mode edit made no full legacy capture. Undo and Redo restored the expected package projection and PNG. Turning Disc number off retained its authored mode, and turning it back on reproduced the badge pixels.

For Case guide settings, start a disposable Case, select Tray in Template, and enable Show trim bounds in Export Options. Check both associated guide IDs, one document and preset revision, unchanged full-editor capture count, and package/PNG parity through Undo and Redo. Recheck the existing Case preset and Steam compound operations. The first run observed both guide IDs and exact restored content, except for the preset application revision: Undo correctly advanced it from the original 0 to 2. Compare the persisted revision to the expected monotonic successor and compare all other package fields and decoded PNG exactly. The existing Steam and cover artwork checks passed. The corrected Tray run restored both the project and decoded export at Undo and Redo. The existing Apply and Detach history workflow passed as well.

For the Disc template owner, start a disposable Disc at Home. Use Template to select Custom, enter an invalid dimension, then correct it. Verify the invalid raw input stays visible with no project edit, check the accepted dimensions in Save and PNG, then switch to a built-in and back. Exercise the existing guided preset, template change and Undo/Redo route. The initial source build found an export overload and a template catalog index whose inferred types were too wide. The corrected signatures built successfully before the mounted trial. The guided template history and placeholder journeys passed. In the custom test, 125.5 mm saved correctly and produced a 1488-pixel PNG. The test expected only the 1482-pixel printable canvas. The exporter and preflight both add a three-pixel outline on each side. Use the established full PNG width, then check both history steps and the remembered inactive custom dimensions. The corrected run passed. Invalid input changed neither revision nor capture count. Undo and Redo restored the exact package content and PNG, and switching to a built-in and back recovered 125.5 mm.

For the remaining Tray feature-list gate, open a disposable Case, select Tray, and enable Show trim bounds to seed one known document history step. Open Feature Bullets / Callouts, enable Feature bullets, and click Add item. Record the persisted item, revision, history and legacy-capture counts before and after both actions. The preceding #459 tree retained New item at revision 3 but lost all history on enabling the list. On landed main 28851177 the desired history assertion failed at the same point: revisions advanced and New item appeared, but the past counts after enable/add were [0, 0] instead of [2, 3]. The routine Case aggregate synchronization published both edits without a registered history operation. The next test must retain this assertion while migrating the list's content writers, including inline plain/HTML edits and the compound Steam import. Pointer placement also shares this list; adopt the existing gesture contract when moving its geometry.

The candidate publishes enable, items and plain/HTML source directly from the active Case list. Repeat the same controls and Undo assertions, then edit a list through its preview input, save the project and reopen it through Home. Check that an unrelated guide and the authored list survive the round trip. The mounted candidate passed the retained regression and a real preview text replacement. Three Undo and Redo operations restored the original and edited export pixels. The first isolated lifecycle unit had history disabled by default; configure the same bounded history used by the editor. The dependency check found a type-only import loop between the list selector and canonical project. Express the selector input with a readonly item array so it also works independently of lifecycle types.

Character-by-character input exposed a separate editing defect. The initial Windows baseline and candidate both displayed “Portablefeature” after typing “Portable feature”, and the mounted keyboard diagnostic reproduced it. Plain-list normalization trims each item on every change. A whole-string replacement hid the intermediate trailing space. Keep pending whitespace in the focused textarea while its normalized value still matches the document; discard it on deselection or a conflicting document change. Keep the editor mounted when its selected list is temporarily empty. Verify typing, clearing, multiple items and actual native Save/Open before accepting the correction. The corrected keyboard run kept the input mounted through clearing and retained both spaces. Its two-item assertion expected plain storage after Enter. The existing rich-list keyboard command promotes a continued bullet to HTML and stores bullet-prefixed fallback items, as covered by the rich-text tests. Check the unprefixed plain value before Enter and the existing HTML representation afterward. The corrected mounted trial passed both representations. The guide, preset, Steam, cover artwork and three-step history checks also passed.

For ordinary Case text blocks, seed one Tray trim guide, select Cover or Tray in Template, then expand Game Title. Enable Game title, choose Edit in preview, type a manual title and choose Done. Check the earlier guide, text source, history depth and capture count, then compare Save and PNG through Undo/Redo. At 3387bec4, both panes saved manual text but recorded past counts [0, 0] after enable and edit. Both were still projected as routine Case aggregate writes. Route the block content by stable pane and ID through the existing Case transaction, including metadata restore, ordinary and rich input, while preserving geometry and the Steam/preset compound operations. Both corrected mounted paths preserved the guide, enabled state and typed manual title through Undo/Redo and reproduced the edited PNG. To check explicit metadata rebinding, reopen the title in preview, choose Utilities and Use Game metadata value, then Undo. Both panes restored metadata ownership in a new history step. Undo returned to the manual title.

Landed #461 Windows CI timed out waiting for the private animated Disc lifetime fixture to register its test function, before the artwork operation ran. The identical source tree had passed on the PR. Check all three lifetime fixtures on the isolated Windows checkout, then repeat the failed Windows job at the same landed SHA if supported. Separately, #462 Linux tests rejected generated Case snapshots whose project title and metadata-backed Cover title both changed. Preserve that coherent rename without allowing a stale projection to overwrite an authored title. Verify replacement cancellation, nested Save, ordinary title edits and manual copyright suggestions. The existing 158 session/replacement cases passed with the coherent metadata-title check. On the mounted Case Steam route, find rating/legal candidates, change the copyright metadata, then choose Apply to legal text. Both the Tray block and metadata must return together on Undo. The mounted workflow passed: applying the suggestion advanced one revision, enabled the Tray block, retained Steam as its source and restored the prior metadata and printed content together on Undo. All four unchanged Disc lifetime cases passed locally, including the animated case.

For the spine content gate, start a disposable Case and select Tray. Seed one trim-guide edit, select the Spine tab and expand Vertical Game Logo or Game Title. While mirrored, edit the left title in preview; then disable mirroring and edit the right title alone. Check both rotated titles, the preserved guide, Save, and three-step Undo/Redo before accepting the edit boundary. At 965bf8b8 the mirrored left edit correctly updated both titles and the independent right edit preserved the left title, but past counts were [1, 0, 0, 0]. The text and mirror controls still published through the legacy aggregate. Retain the paired text and mirror operations as single document steps with side-specific field IDs. Both corrected edits, the mirror toggle, three Undo/Redo steps and the redone PNG passed in the mounted editor.

On the second landed #461 Windows run the failing test moved to the Steam import hook. It timed out in beforeEach waiting for the fixture to install window.searchHarness, before starting the named overlapping-import operation. The first failure was a different fixture's bootstrap. Run the exact Steam hook test locally at the same landed tree and check hosted logs for the earlier lifetime case before repeating the failed lane. The earlier animated lifetime case passed on that hosted retry and the complete 37-test Steam hook file passed in the isolated Windows checkout. A separate local bulk invocation used a sandbox cache without the installed Chromium shell and blocked the loopback smoke probe. Use the installed sandboxed Chromium and a permitted loopback connection when repeating that lane.

## #372 Tray screenshot history on the spine-text candidate

On 2026-12-09, the mounted Case editor at 187b06d2 opened from Home, switched to Tray, enabled trim bounds, opened Screenshots, enabled Show screenshots, and added one supporting-art slot. Visibility changed and the new slot was appended without disturbing the previous stable IDs. The history past counts after the guide, toggle and insertion were [1, 0, 0], where [1, 2, 3] were expected. The scoped test is red before Undo or a native attempt. Both controls call the aggregate setter in useCaseInsertTemplateEditor. The same artwork records also accept queued imports and pointer updates. Preserve the retained test when moving collection edits to the document owner. Cover removal while an upload is pending, stable slot IDs and assets across Undo, repeated hide/show, Save/Open and preview/export. Reconcile the existing Case continuous-edit path for placement before routing pointer moves to history.

The first #368 cross-process package benchmark stopped before reading any fixture. The Node generator had written its disposable files under that command sandbox's private temporary directory. The next shell and the native test could not see request.bin. Fresh baseline and candidate fixtures in a shared isolated evidence directory exposed all six requests to each stage. The unchanged native codec, staging and browser harnesses completed sequentially for both builds. The six actual portable packages and native-hydrated JSON outputs matched byte for byte. See #372, comment 7561166241, for method, sources and results.

For the screenshot correction, rerun the retained mounted guide, enable and insertion sequence. Expand coverage through the actual upload control, independent slot and group hiding, deletion, Undo/Redo, movement and Save. For the hosted standalone verify the inspected legacy input, owned Open/Save As dialogs, surfaced slot pixels, reopened asset and restored Tray PNG. Use only a disposable authored image.
The extended mounted test adopted the exact PNG and its off-centre bounds and previewed a held drag without moving the saved slot. Release changed the layout, but an assertion asked a history configured for four entries to retain a fifth. Check the monotonically increasing document revision before and after release and deletion, and check bounded retention and Undo/Redo separately. The corrected drag, rendered PNGs, deletion and Undo/Redo passed.

Both commands committed exactly one held slider edit. The first cancellation probe requested range releasePointerCapture while Chromium still owned the native thumb. The trace showed input, pointerup, change, and only then lostpointercapture. The app correctly committed at pointerup. The trace did not exercise cancellation. A Chromium touch attempt left the range at its committed value before cancellation, so it could not prove rollback either. Use the verified real mouse drag to produce a changed draft, deliver a pointercancel for that captured pointer in the mounted test, and require the displayed value and document to return to the starting state. The host range element reports no DOM capture while Chromium's internal thumb owns it. The changed displayed value with an unchanged committed revision proves the editor draft is live. Use the observed pointerdown ID to deliver the matching handler event. This tests cancellation at the component boundary; the independent standalone tests the file workflow. The mounted test passed with the matching cancellation. A separately delayed upload completed with a cancelled receipt after removal and reinsertion of the same slot ID.

### Case primary-image history check

On the exact screenshot-slot candidate, open New Case, choose Tray in Template, enable Show trim bounds under Export Options, then toggle Show background image under Background Image and Show game logo under Game Title. Both checkbox values reached the document and both guide IDs survived. The mounted history observed 1, 0, 0 past entries where the three edits require 1, 2, 3. Both primary slot controls still use the legacy Case setter. The separate screenshot group test passes on this source. Route primary writes through the committed document, then exercise the same visible controls and verify Undo of each edit. Check actual file Save/Open, source ownership and preview/export for the migrated fields.

The corrected mounted Tray visibility check passed with three Undo steps and restored each earlier setting. During the non-UI boundary checks, the synthetic title PNG lacked required source provenance. A field-by-field comparison with production Open showed that normalization supplies an embedded source. Build the test slot with that source before creating the session. The aggregate-synchronization test used primary background placement as its example legacy edit. That write is now rejected by design. Keep its aggregate revision assertions using the still-legacy Steam banner instead, and test explicit rejection of stale primary-slot writes separately.

Both corrected non-UI boundaries passed. The actual mounted Tray game-logo uploader and position slider also passed through two held gestures. Export and Save each finished the respective changed draft exactly once, produced different edited pixels, and the matched cancellation returned the last preview to the committed value.

The full mounted suite reached the Cover Steam logo and captured its pointer, then the previous release-point test timed out waiting for a committed layout change while the pointer was still held. The new owner previews that move in the element and commits on release. For the same 12/6 then 24/12 pointer coordinates, observe the actual preview bounds before release, require the document to stay put, and compare the released preview delta with twice the first delta. Preserve the later detachment, hidden-state, and second-drag assertions.

The release-point test passed with the visible first displacement, the uncommitted document during the hold, the doubled released displacement, preserved hidden geometry, and a subsequent drag after showing the logo again.

### Mirrored spine artwork history

After the Cover and Tray primary-artwork correction, open New Case and select Tray. Enable Show trim bounds, select the Spine tab, expand Additional Artwork, check Show additional artwork and click Add artwork element. The two sides both became enabled and gained distinct side-scoped IDs. The trim guides survived, but the Undo counts were 1, 0, 0, expected 1, 2, 3. The spine editor still uses the legacy Case setter for these mirrored changes. Preserve one simultaneous transaction for both sides and independent stable IDs, then repeat this sequence and verify undoing and redoing the addition. Unlinked editing, image sources and placement need separate verification.

The mirrored toggle and addition now produced three history entries, and Undo/Redo restored both side-specific IDs. Extend the same route through the left slot's local-file input, Save during a held scale edit, then unlink the spines and hide only the right group. Compare the retained image and pixels after Undo.

The mirrored run reached Save and produced the project. The diagnostic output fixture requires both a real project and PNG before finishDiscHistoryOutput can retire the armed sink. Export after the held Save and await its PNG before closing that sink. The native file workflow has independent dialogs.

The completed mounted check saved the current scale for both linked slots in one revision. Unlinking and hiding only the right group changed the PNG while retaining its source, and Undo reproduced the original paired pixels. Both slot IDs and image bounds survived.

One local full Node case failed while navigating to its Vite fixture in beforeEach. Chromium reported ERR_NO_BUFFER_SPACE at the loopback URL before any app input or upload assertion. The two local browser-heavy lanes had overlapped. The evidence identifies the transport error, but does not establish its underlying OS cause. The separate 170-case browser lane has now exited successfully. Run the Node lane alone, retaining the original assertion and production source, and record its result. The serialized full Node run completed with exit code 0.

On the initial spine candidate, the left Reset layout button retained scale 1.72 after unlinking, where the side's default is 1. The actual local-file placement fieldset and button were exercised. This action alone still used updateSpineSides with the legacy setter and its change was dropped by the new projection. Route the existing side-specific default-layout calculation through the checked grouped-slot operation. Repeat the same control and require no change on the right, exactly one Undo step and recovery of the previous left artwork.

The corrected mounted Reset restored the original left scale and left the right record byte-for-byte unchanged. It added one history entry and Undo restored the prior left record.

### Independent spine background and game-logo history

On the corrected grouped-artwork source, open New Case, select Tray and enable trim bounds. Choose Spine and toggle the Background Image and Vertical Game Logo or Game Title checkboxes. Both sides changed on each click and retained their trim guides, but the three successive Undo past counts were 1, 0, 0. These two primary slots still use the older spine setter, independently of additional artwork. Route the existing mirrored primary-image operations through the document and verify linked Undo, unlinked visibility, portable sources and placement.
The corrected mounted sequence produced Undo counts 1, 2, 3. Undo restored each preceding pair and preserved both trim guides with no additional whole-project capture. For standalone verification use a synthetic legacy Tray with seeded spine backgrounds and Steam logo defaults. Replace the linked title artwork, unlink and hide one side, then Save, reopen from Home and compare the edited and restored exports.
The new boundary fixture stopped before its first edit while initializing preset state with unsupported-snapshot. Its manually seeded image bytes lacked the image provenance that the existing valid fixture supplies. Seed the synthetic image as an embedded asset and run the same invalid-pair and stale-write assertions.
With embedded image provenance, the paired boundary fixture passed. Partial, wrong-ID and stale writes were rejected. Both active slots shared the new upload and each retained its original Steam default.

### Tray company-logo history

On the spine primary candidate, create a New Case, choose Tray and enable Show trim bounds. In Company Logos, check Show developer logo, then click Add additional logo within Additional developer logos. The developer record changed, one distinct additional slot was added, and both trim guides persisted. Undo depth was 1, 0, 0 instead of 1, 2, 3. The company-logo editor and additional-logo action use the whole-Case setter for logoSlots. Retain this mounted case and verify the ordinary logo collection edits, source fallbacks and placement through the document owner.
With the logo collection owned by the current document, the original mounted Tray sequence produced Undo counts 1, 2, 3 and both Undos restored the previous slots and trim guides. Extend the check through Redo, an alignment preset, real PNG upload and Save during a held placement edit.
The alignment assertion passed, then the extended check timed out while waiting for the generic artwork-import diagnostic. The company-logo handler records image.case-logo-import; the fixture helper selects the additional-artwork diagnostic. Observe the uploaded bytes directly in the live primary logo record instead. Open Project File before holding the slider so Save itself finishes the gesture.
The extended Tray check passed. Redo restored the developer and added slot, one alignment preset created one revision for both coordinates, the imported transparent PNG retained its bounds, and Save during the held placement edit captured the displayed scale exactly once. The boundary fixture also rejected stale and duplicate slots and shared matching image bytes.
On hosted Windows, both main and the company-logo candidate rendered a custom PNG, but saving the project with a hidden additional developer slot stopped after the actual Save dialog. The app reported that a required project asset could not be captured safely. The empty additional slot carries historical embedded provenance with its generated role ID and no image bytes or dimensions. Its raw package plan rejects that combination. Project the known role-backed fallback with its established package-v1 placeholder provenance on Save, preserve all known custom bytes and dimensions, and repeat the same native sequence. The separate missing bundled pixels also occur on the preceding build; the ownership change must preserve the matched PNG outputs.
The focused Save fixture initially stopped at session construction because its persistence-format spelling was unsupported. Use the existing legacy-json discriminator and repeat the four-surface package-plan assertions.
The session next rejected the fixture as an unsupported preset snapshot before Save: it mixed a deliberately incomplete custom image with hand-authored logo records. Build the positive session with the same primary/additional constructors as the editor and exercise the negative missing-custom case directly at the projection and capture-plan boundary.
All four positive surfaces now produce qualified developer and publisher fallback decisions without modifying the active project or losing the hidden renamed slot. A custom asset with retained size and missing bytes remains rejected by the capture plan.
The corrected standalone Cover and Tray runs saved the uploaded developer PNG and hidden additional slot, reopened both from Home and reproduced the edited exports pixel for pixel. Clearing and hiding restored the original exports. Issue #469 tracks the separately reproduced built-in logo rendering defect.

### Spine company-logo history

The mounted spine check stopped before editing because it looked for the template role Company Logos. The spine navigation catalog defines the singular Company Logo. Open that disclosure on the Spine tab and repeat the guide, developer logo toggle and additional slot sequence.
With the correct role, both primary developer slots became enabled and both spines gained distinct additional developer IDs. The trim guides survived, but the observed Undo depths were 1, 0, 0 instead of 1, 2, 3. The spine company-logo hook uses the legacy setter for primary and additional logos. Preserve one document revision for paired changes and keep both slot sets, then check independent visibility and Save/Open/export.
The checked spine company-logo operation produced Undo counts 1, 2, 3 and restored both prior pairs. Extend it through paired alignment, an actual transparent PNG and Save during a held left scale edit; both linked logos should share the final scale and a single revision.
The paired alignment preset committed both coordinates in one step. Both sides acquired the same custom PNG and active bounds; while dragging, the committed records stayed unchanged. Save captured the displayed scale on both sides in one revision. The separate atomicity check rejected a missing side, duplicate IDs and stale writes and retained a single active image reference.

### Case Steam banner history

For Cover, open a new Case, enable trim bounds in Export Options and open Steam Branding. Check and uncheck Use text fallback for lockup. For the linked sides, select Tray and then Spine and use the first fallback control. Observe the actual flags and both Undo transitions in the mounted editor.
Cover changed the actual fallback flag, preserved the guide value, and erased its history on both toggles (depths 1, 0, 0). The linked spine test stopped before editing because it expected two controls. CaseInsertSpineControlSections exposes a single set while mirrored. Use that one control and require both committed side flags to change.
With the linked control, both committed flags changed on each toggle. Actual Undo depths were also 1, 0, 0. The template and spine Steam banner hooks both publish through the legacy setter. Route the affected edits to the current document with comparative checks for each linked side before repeating the sequences.
The corrected Cover and linked spine fallback sequences each retained three Undo entries and restored both prior states. Extend both through an actual transparent lockup upload and Save during a held scale edit. Require the visible scale to be saved for every edited side and precisely one additional document revision.
On Cover and linked spines, both actual custom uploads retained their active bounds. Moving the scale control left the committed banner unchanged. Save recorded the displayed scale once and export completed on each surface.
The paired boundary fixture rejected its intended valid custom upload. Its hand-written provenance omitted the required sourceId field. Construct the provenance with the existing embedded-asset factory used by the production upload and repeat the unchanged partial, invalid, valid and stale checks.
The normalized positive pair committed once and shared its custom image reference. Incomplete and malformed pairs left the prior session intact. Stale and whole-project attempts to overwrite the banners were rejected.

### Case media mark history

Create a new Case; select Cover, Tray or the Spine tab on Tray. Enable trim bounds and use the media mark checkbox in Game Info Logos on Cover and Tray, or the Optional Media Format Type role on Spine. Toggle the mark twice. Inspect the actual stored slot records for each surface and Undo independently back through both prior states.
All three media controls changed the persisted slot records, including both linked spine sides. Each preserved the trim-guide value but erased its Undo, with depths 1, 0, 0. Target enable and the shared reconciliation queue both call the whole-Case setter. Migrate the checked mark collection writes, preserve target scope and explicit empty collections, then repeat all three oracles.
After the collection migration, Cover, Tray and linked spine media toggles produced Undo depths 1, 2, 3. The preceding slot state and guides returned on Undo. Extend each case through the visible Custom source, real file selection and placement slider; use the production Save action during the held edit, then export and check retained media bounds and slot identity.
The extended Cover, Tray and linked spine media edit passed. Each imported the real custom PNG and its active bounds, preserved earlier history, kept the committed record stable while dragging, and saved the displayed scale in one revision. Both linked outputs retained distinct slot identities.
To verify the related rating preset, create a fresh Cover and enable trim bounds. In Game Info Logos enable Show rating badge, choose Top left in the placement preset and compare metadata, slot layout and both previous Undo states.
Rating activation and the Top left preset both changed the correct output fields, but history was 1, 0, 1. Enabling a previously unset rating also writes the default classification to shared project metadata; the whole-project metadata update followed the mark edit and reset history. Commit the rating metadata and changed mark slots together, then update the existing metadata presentation from the accepted result. Verify both prior states and subsequent rating value edits.
Rating activation and Top left placement now each add one revision and restore the exact guide, slot and metadata states on Undo. Extend the same control through a classification change to ESRB T and one further Undo.
The Cover test also changed the classification to ESRB T in a fourth revision. Three Undos restored the prior rating value, placement and guide-only state with the same slot identity through the classification change.
The optional Case mark timing fixture stopped in session construction before collecting a sample. Its generated bitmap leaves had null provenance. Production Open staging on the same fixture supplies embedded provenance for both Cover background and title artwork and retains the selected mark slot. Stage each synthetic fixture through the production Open adapter before preparing the same committed visibility change on both builds; keep staging outside the timed interval.

Hosted release verification saved and reopened the custom Cover, Tray and linked spine media marks. Cover rating activation, Top left and ESRB T each changed exported pixels, but native Save As then reported an invalid image and created no package. The built bundle represents this registered T badge as a percent-encoded inline SVG. The package planner classified every data URL as project-owned, sending the bundled SVG to raster validation. Qualify only the catalogue-matched rating with its registered provenance and keep different/custom bytes on the existing validation path. Repeat Cover rating through native Save As, fresh Home Open and RGBA export, and repeat the three positive media cases on the corrected build.
The corrected-build timing invocation omitted the candidate argument, so it exercised the old whole-project write, which now correctly rejects edits to migrated marks. Select the candidate operation explicitly for this timing check. Keep fixture staging and preparation outside the clock.
The second hosted rating trial wrote the portable package with ESRB T at (22, 24) and scale 1. After a fresh Home Open the controls retained those settings, but the decoded export exactly matched the original hidden state instead of the edited result. Open receives a null image leaf for a package built-in. The current normalization preserves that null; the later shared catalogue reconciliation only runs for active branding sources, which are empty on fresh Home. Exercise production Open with four saved registered rating slots, a hidden one and an unrelated custom image; restore the registered artwork from its stored slot identity, then repeat the complete native Save/Home/Open/export check.
Production staging on decoded package JSON reproduced the missing registered URL on a fresh Case. Use the same closed catalogue lookup for Save and Open at mark-slot owners only. Preserve existing bytes, slot ID, hidden state, size and placement; verify the four surfaces and custom negative control before the standalone retry.
The production Open regression now restores the registered image in both the accepted document and editor state on four surfaces. The disabled Tray slot stays disabled and a separate custom slot retains its exact bytes. Both package suites passed all 21 cases.


### Spine title orientation and earlier edits

On New Case select Tray, enable trim bounds, open Spine and then Vertical Game Logo or Game Title. Choose the other Orientation on the linked left side, unlink the spines, then reverse only the right. Inspect rotations, mirror setting, guides and the complete Undo sequence.
Both linked title rotations and the independent right rotation changed correctly. The guide survived, but history depths were 1, 0, 1, 0. Unlinking already commits to the document. The two orientation actions go through handleSpineTitleLayoutChange and the legacy presentation setter. Route the real placement writes to the current document and verify linked/unlinked restoration plus the physical rotated output.
The registered orientation controls now preserve history at 1, 2, 3, 4 and three Undos restore both sides, mirroring and the guide. Extend the test using Edit in preview on the linked left title, then hold its inline Move handle. Save while holding the pointer and compare both concrete layouts and revision depth after release.
Both linked titles stayed unchanged during the held move and committed once at Save. The test stopped at the diagnostic sink: it requires both Save and export before finishing. Use the visible Export PNG command after release, then compare the captured saved placements.
Save during a held linked spine Move captured both final placements in one revision and export completed. In the same inline editor open Utilities, move the Cross slider while held, compare both committed values, then release and verify a single revision at the displayed value.
The linked Cross slider preserved the committed revision throughout movement and published both displayed positions in a single revision at release. The orientation, held Move at Save, export, and range tests passed together.
The existing contextual ribbon suites passed 67 cases. The existing held screenshot and game-logo gesture tests passed alongside the spine title exercise.


### Case text visual avoidance and Undo

On a new Case enable trim bounds. Open the Cover or Tray Game Title (or Tray Feature Bullets) with Edit in preview, or use the linked Spine title. In Utilities toggle Respect visual elements twice. Compare each printed record, earlier guide and Undo depth before and after both toggles.
Cover, Tray and linked spine titles updated their actual visual-avoidance records but erased prior Undo on each toggle (0, 0). The Tray Feature bullets control disabled Edit in preview on the empty list. Its documented Add item action enables editing; add one bullet and repeat the list case. For the confirmed title cases, bind Respect visual elements to the same per-target document operation as the other persisted text flags and verify preceding edits remain undoable.
After Add item, the list control changed the saved flag twice and lost both prior edits (0, 0 instead of 4, 5). The callbacks for all four tested targets still used the legacy setter. Migrate the persisted boolean through the existing per-target text document edit and repeat all four controls.
The three title cases reached consecutive history revisions and passed. The list reached Undo depths 4 then 4 while the test expected 5. Its mounted fixture explicitly sets a four-entry history limit, and list setup uses an extra Add item revision. Check consecutive document revisions, the configured four-entry depth, and both restored data states after Undo.
All four cases now retain the guide, change the requested flag in two consecutive revisions and restore both prior flag states on Undo. The list respects the configured history cap. Verify older text edit callers that omit this field leave the current preference intact.
Older text commit requests that omit the flag preserve the current true value for both a block and a list. Invalid string/null flags are rejected without changing the session. The two physical fixture layouts were checked with the same occupied-region owners as export: the overlapping Cover and Tray blocks, a populated Tray list and a linked spine title all changed their rendered lines when avoidance was enabled.


### Local Disc lockup controls and Undo
The mounted Home > New Disc > Export Options > Safe zone guide, Steam Branding, Project File sequence uploaded the 30x19 disposable lockup, enabled fallback, edited text with a trailing space, pressed End on the lockup X range, reset layout, disabled fallback and reset the custom lockup. All expected stored values, active bounds and output checks before the history assertion passed. The seven changes each erased the earlier Undo. These controls share a React mirror and synchronize the whole Disc. Route the related writes through the document with one atomic custom-image/fallback operation, preserve the original image handles and transient input, and retest the same route. Placement also changes title artwork and Disc text; preserve that compound separately.

The cold minimal-legacy conversion test reached two successful saves and fresh Open, then looked up the built-in lockup URL in a removed React setter. Its saved request/source assertions passed. Read the appearance selector used by the real Disc editor after Open and assert the same bundled URL and built-in provenance.

Check the last Disc Additional Artwork compatibility echo after an acknowledged group hide. Supply the preceding artwork group to the legacy and full synchronization inputs; both must reject it without replacing the current group or removing the Undo entry. All current artwork scalar and placement/gesture writes now have a document operation in the preceding isolated changes.

After accepting a group visibility edit and acknowledging the compatibility projection, synchronizeDiscLegacyProject accepted the old enabled group and erased history. A full compatibility caller could also replace that document-owned collection. Remove its legacy write authority, allow older equal echoes, and select the accepted field directly in the editor. Repeat both stale-input checks and the mounted collection, placement, pending import and file-output tests.

Both stale projections were refused. The new Undo-depth assertion found history disabled on this isolated root fixture. Enable its four-entry history as in the mounted fixture, retain the one-edge check and exercise the lower-level full-content entry point. The TypeScript build also caught the internal adoption result reaching the public upload callbacks. Keep those callbacks Promise<void> and use the committed image size only to verify the diagnostics receipt.

For the next Game Title ownership check start with a pinned synthetic Steam logo, accept custom replacement, acknowledge the projected edit, and send the older pinned title via both compatibility entry points. Verify session identity, history and current/default source handles. Then restore the remembered logo through its typed operation.

After the custom game logo was accepted and acknowledged, the stale legacy projection returned synchronized instead of invalid. It replaced the newer title and cleared Undo. Retire the old title write footprint, preserve equal echoes and make the editor select the accepted record. Confirm both stale writes are rejected, ordinary edits take zero whole-project captures, and test the actual Steam import, preset, template, Open, history and performance observer consumers.

A structural preset test still required a React ref-sync effect on the game-logo hook after the effect was removed. The build also identified the upload fixture seeding its retired setter. Seed the accepted Steam/custom images into the fixture document and change visibility through its typed operation; verify the new hook has no state-sync effect and retain the existing ref-fit checks for other owners.

The new subscribed display committed before asynchronous project replacement, so the performance observer correctly reported preview-commit before the switch. The existing adversarial test requires the opposite ordering. Keep the previously mounted preview element until the replacement completes so this case actually exercises session-changed while retaining the ordinary visible-commit cases. Two legacy tests also expected a title mirror during history: compare the accepted history head and keep the separate text-projection assertions.

For pending image admission, open Game Title, enable Show game logo and start the checked upload while validation is held. Complete the first normal Save As at the same content revision, release the upload, and compare bytes, active bounds, new path, dirty state and next revision with the Additional Artwork case.

The broad lane found two background/preset race fixtures still creating their competing title edit through the retired compatibility writer. That call now returned invalid, so the intended newer revision was never installed. Use the accepted title layout operation to interleave the same revision and preserve both stale-preset and reentrant assertions.

The Steam import history test still required a duplicate title value on its prepared mirror plan. The canonical imported project already contained both the active and remembered logo. Check the absence of that mirror and assert the remembered logo on the accepted Redo head; retain the full earlier Save As, history and source comparisons.

Disc authored content: in a disposable new Disc enable Safe zone guide and the chosen printed field in Game Title, Additional Text or Legal Text. Open Edit in preview, enter the manual marker, choose Done, and compare the accepted package, decoded PNG and history through Undo/Redo. Check a straight title, the curved legal label and a custom note.

All three authoring routes produced the requested manual text and visibly different exported pixels. One revision was published in each case, but zero prior entries survived instead of three. The shared input-updater writes content, binding, optional HTML and layout before whole-project synchronization; the mounted history adapter also lacks titleValue and HTML projection. Commit those keyed changes with fitted layout and guided completion, and project their exact values through Undo/Redo. Repeat the three retained tests.

The corrected title, curved copyright and custom-note edits now retain all three prior entries and match portable output through Undo/Redo. The isolated interaction diagnostic still expected a hidden sample but reported preview-commit: it invoked a second control while its minimal host had not acknowledged the accepted content. Model the normal accepted editor render and acknowledgment, keep the prior preview mounted, and then deliver Hide before the new text reaches that preview. Keep the hidden-sample assertion.

The HTML tab, source edit and Done produced the formatted note and correct changed output. Undo returned the source-enabled original note. The second capture reused the first Undo checkpoint name, which the mounted output fixture intentionally rejects. Capture the first step as source-mode, check its original text and source, then capture the separate Undo of HTML enablement under its distinct name.

Disc printed appearance: start a disposable Disc, enter Archive label in the Game title or copyright metadata, enable Safe zone, and enable that printed field. In its actual preview ribbon use Text > Align right, Presets > Title bottom or Metallic silver. Separately switch the sidebar Legal Text mode. Compare the package, printed pixels, one revision, retained earlier history, then Undo and Redo.

Legal mode, Title bottom and Metallic silver changed the expected records and printed pixels, but left zero Undo entries instead of four. The one-line title alignment changed its stored alignment while producing the same pixels. A single tight line offers no shorter line to shift within the block. Enter two unequal lines in the title before retesting alignment, then compare the saved setting, printed result and history.

The multiline alignment case now changes the printed pixels and also clears the four expected Undo entries. All four appearance failures share the layout/style setters. Use the existing ordered preset field and clamp operations in a single document transition. Keep the original control values and verify each physical output and earlier guide.

All four corrected mounted appearance interactions retained their four history entries, restored and replayed the exact saved records and PNGs, and kept Safe zone enabled. The broad local lane also includes browser-hosted fixtures outside its sandboxed-browser group. Its first invocation used the redirected empty Chromium cache and the loopback smoke helper returned no response. Run that lane with the existing pinned browser cache and approved loopback access before interpreting its results.

The standalone appearance trial preserved the saved text fields and Metallic controls, but Open changed 39,860 RGBA pixels within x=542..879 and y=1073..1233, around the lower title and legal text. The Open path refits straight text without supplying incoming text or style, while editing fits actual content. Check the exact coordinates produced by the production restore function from a mounted two-line Title bottom/Metallic and straight legal package. Also compare native pre-Save and reopened controls and saved fields on the baseline and candidate before attributing the difference.

The mounted saved title/legal layouts exactly matched the production restore result in the new Disc test. That rules out a generic restore-coordinate change for this case. Native imagery shows both title lines and its silver frame shift upward by about 12 pixels. Native verification also opened the Text and Presets tabs and chose Done before the reopened export. Compare the exact saved record and printed output before and after those observational actions; Done can finalize geometry even without typed text.

The base and candidate Windows diagnostics both stored title Y 81.5 and legal Y 86, then read back 80.63 and 80.05 after native Open. Both produced the same pre- and post-Open PNGs. Inspecting Text/Presets and clicking Done in the mounted test did not move either field. The unqualified restore clamp queries the currently rendered SVG lines and uses fallback bounds when there are none. The earlier mounted check left the target Disc displayed; the Windows route started at Home. Retain the same actual UI-edited package and run production restore from a newly mounted Home with no Disc SVG.

Fresh Home reproduced the same Windows regression locally: legal Y went from 86 to 80.05365891929827, and title Y from 81.5 to about 80.63. Restore now passes the incoming resolved metadata/manual/HTML content and normalized style to the same fit function used in the editor. Test the retained Home case, straight/curved history, synthetic staging, and the native package round trip with unchanged expected pixels.

Disc text ranges: use a new disposable Disc, enter Archive Studio Edition in the matching metadata field, enable Safe zone and the printed Game Title or Legal Text. Open Edit in preview and Utilities. Hold the title X or curved legal Arc range across Save Project and Export PNG. Compare the displayed, committed, saved and exported values and the history before release. Cancel a second drag and verify Undo restores the first output and guide.

Both held text ranges advanced the accepted document from revision 3 to 8 and cleared all three earlier Undo entries before pointer release. Title X moved from 0 to about 18.87 and curved Arc from 210 to 253. The ribbon supplies no pointer gesture for those ranges, and the change callback writes each sample through the legacy layout setter. Use the existing continuous edit/command barrier, display fitted values only in the preview while held, then commit the fitted layout once. Exercise cancellation and Save/export with the pointer still down.

The fitted title and curved ranges now kept the accepted revision pinned across pointer motion and Save captured their final values. Title X serialized as 19.900000000000006 and displayed 19.9. Compare the range at its display step and require the package and accepted document to match exactly. A short centered legal line produced identical PNGs at 210 and 253 degrees because the curved layout bounds its window to the measured text. Use a long legal notice and a narrower arc that changes wrapping. Also check the Art tab background opacity while held, since it uses the same range widget but a separate style writer.

The adjusted title X and legal Arc now pass held Save/export, cancellation and Undo with exact saved/document agreement. Background opacity still advanced the accepted revision from 4 to 9 during a single drag, from 0.68 to 0.7, consuming five entries. Its control still uses the ordinary style callback. Fit style and geometry together in the same transient draft and commit through the same command barrier. Preserve the border-thickness display conversion.

The title X, curved Arc and Art opacity now each pass held Save/export, cancellation and exact Undo. Repeat with the Move handle in the straight title and curved legal editors. Read the Utilities X control while held and compare the accepted document, native package input, PNG, release and cancellation. The preview pointer path still calls the layout setter directly.

The title Move handle changed the accepted revision from 3 to 8 before release and erased its three history entries. The curved handle was reached, but its diagnostic could not find a slider named X. The curved ribbon labels the same horizontal layout field Angle and the vertical field Inset. Read Angle after moving that visible handle, then compare both modes through the shared registered draft.

The corrected curved Angle observation confirmed the same five interim revisions and complete loss of prior Undo. Register both preview handles with the same text draft used for the ribbon. Keep their existing movement threshold, straight safe-zone fitting and curved angle/inset calculation. Verify release after a held Save does not submit again, pointer cancellation discards the second movement, and Undo restores the baseline.

All five text gesture cases and three neighboring artwork controls passed, including command flush, exact package/PNG Undo and cancellation. The broad test still looked for the semantic Title/Legal preset rules inside the old discrete handler. Verify both the discrete and transient style paths call the same planner, and keep the exact preset-fit and manual-placement assertions on that planner.

Disc metadata suggestions: in a new disposable Disc import the bounded fixture ESRB M game and legal notice. Clear the corresponding metadata or primary rating, turn the legal layer to straight and hide it where applicable, and enable Safe zone. In Game > Additional metadata apply the individual legal suggestion, the individual ESRB M suggestion, or Find rating/legal candidates for both. Compare the accepted rating, layout, source and curved legal setting; check one reversible operation and exact saved records/PNG through Undo/Redo. The mounted transport uses a synthetic game and blocks external browser requests.

All three suggestion actions changed their expected saved fields and printed pixels at one revision, but each erased the earlier history. Their handlers write metadata, visibility and fitted placement separately through the legacy editor. Apply the selected candidates as one document edit and re-run each individual action and combined discovery with Safe zone enabled. Undo and Redo must restore the exact package and PNG.

After a Disc text visibility or manual-binding edit, a delayed full or partial compatibility capture could restore the old field and erase its history. Two isolated command tests reproduced a stale editor capture returning synchronized. Read visibility and binding from the accepted Disc, preserve legacy source inference on Open, and exclude both fields from ordinary editor capture. Check each stale replay, sparse records, preset/import paths, Undo, and the standalone package and printed output.

The mounted run passed twenty cases. In the curved legal Move case the page's execution context disappeared while waiting between pointer events. The fixture uses a live Vite server and its imported selector was edited during the run. Keep the source fixed throughout the next run and repeat the same pointer, cancellation, Save and export assertions.

An isolated delayed editor capture also replaced an accepted title X position of 23 with the earlier geometry. Capture returned synchronized. With both geometry and text displayed from the accepted Disc, check that the stale capture is rejected, a compatible partial echo preserves the document, and Undo and Redo select the original and edited layouts. Recheck centered/curved gestures, lower text placement after Open, banner flips, import and template/preset actions.

The geometry behavioral suite found one source wiring assertion requiring the retired metadata completion callback. The metadata handler asks the existing slot policy which fields are satisfied and sends completion in the Game document edit. Verify both of these calls and retain the behavioral tests for the slot conditions, atomic history and exact saved results.

A delayed compatibility write returned synchronized for both an accepted Game title and an accepted developer edit. Retain both stale-replay cases. Read the game card, manual title and Game metadata from the accepted document, and exercise actual field edits, Steam import, legal suggestions, fresh Open, Undo/Redo and PNG output. Check the primary and supplemental rating controls alongside these fields.

The Open and guide adapter tests initially expected a partial editor capture to own the game title. Match the app by reading title, game and metadata from the session for a complete saved snapshot. Exercise a real typed Game edit for dirty legacy conversion and a remaining media-mark sibling for compatibility. The focused suite passed all 41 cases after this correction.

The wider suite also found old race fixtures that advanced a Disc title through compatibility during an active modal, and import tests that expected a Game mirror after Undo. Preserve the delayed-write tests using an independently editable platform-mark field. Use the typed Game command in the mounted import fixture and inspect the accepted Game after history. All 253 affected command and lifecycle cases and 25 mounted cases passed, including nine races with pending image imports.

The Windows sandboxed lane found two more fixtures still submitting a Game title through compatibility. Four raster-lifetime cases and two delayed Steam imports stopped before the intended revision change. Send the existing typed title action and retain the preview element, raster lifetime, export and stale-completion assertions. The three standalone Game, rating and suggestions trials passed on the preceding head; repeat them on the corrected test head.

Disc technical marks: start a disposable Disc, enable Safe zone, and expand Game Info Logos. In Technical marks enable the group. Open the Audio card and add another Audio mark, name the second card, hide both from the group checkbox and show the group again. Verify the original and edited PNGs, the saved repeated identity and label, group visibility, and one Undo step per action with the earlier guide retained.

The mounted technical-mark sequence saved the repeated ID and label and produced changed pixels, but Undo depth went from 1 to 0 on the first enable and stayed 0 through add, rename, hide and show. The hook stores committed marks in React and the legacy projection installs each change without its transaction history. Select accepted Disc marks and commit the group through one bounded transaction per user action. Keep target-specific Case operations, sparse Open defaults, per-asset source/placement and the existing group restore semantics.

The first corrected technical-mark run retained Undo depths 1, 2, 3, 4, 4, 4. The mounted fixture explicitly caps Disc history at four. Use the fixture's eight-step setting for this six-edit sequence so that all original reverse and redo assertions can run, keeping the four-step setting for existing eviction tests. The other five Case, template and guided controls passed.

The first extended-history URL reached the regular app and had no history diagnostic. The fixture middleware matches the exact request path. Select its history option with a URL fragment, which stays in the mounted page and preserves the fixture route. Repeat the same controls and unchanged history, package and pixel assertions.

All six technical-mark checkpoints, exact Undo/Redo package contents and restored pixels passed on the extended-history route. Also check custom Audio artwork with transparent margins: upload through the visible card, drag its preview and Scale control, save/export while held, cancel a second drag, and Undo to the starting pixels.

The mounted custom Audio upload, preview drag and held Scale checks passed. The release point reached the saved layout, the held change reached Save and export exactly once, cancellation preserved pixels and Undo restored the previous output.

Disc rating owner check: accept a custom primary rating image after another edit and replay both full and partial pre-upload captures. Verify the primary source, supplemental value and layouts, Undo, pinned PNG and real Game Info Logos controls. For live placement use the primary and additional USK controls with a selected rating, a custom raster and Safe zone enabled.

Both pre-upload rating replays returned synchronized and could replace the accepted custom image. The layout-only three-way compatibility check protects placement and USK age while still accepting stale source data. Read the primary and supplemental badge from the accepted session; make explicit rating commands own all changes, and reject stale badge echoes without disturbing sibling revisions or history.

### Disc rating ownership and gesture checks (#372)

From Home create a Disc, enable the Safe zone guide, and open Game Info Logos → Rating badge. Enable the badge, choose PEGI 12, choose the custom source and upload a transparent image. The additional USK checkbox reveals its independent age and placement controls. The rating and USK previews have distinct labelled layers, and each has its own scale and X/Y inputs. Mounted checks exercise a drag and cancellation on each layer, Save and PNG export while each scale control is held, and the previous Undo step.

The initial direct-command fixture tried to upload a custom image while supplying a disabled layout. The rating command rejects that combination because uploading from the editor enables the badge. The other fixture that submitted an enabled layout passed. Prepare the fixture with the enabled primary layout, keep the older preset's visibility and geometry, and recheck the independent supplemental rating and both resulting layouts. Earlier tests that tried to seed accepted uploaded artwork through a whole-project echo now use the typed upload command. History assertions read the accepted badge and its alpha bounds from the restored revision.

The four mounted rating/USK drag and held-scale checks passed, along with four existing rating and asynchronous upload checks. A separate unconfigured full Node invocation looked for Chromium under the shell sandbox's per-process cache and could not start the browser. Use the same authorized Windows browser cache as the passing mounted tests, with the repository's Node test driver. This launch failure supplied no editor evidence.

The combined local suite reached the Title X case but Chromium reported ERR_NO_BUFFER_SPACE during the initial navigation, before any interaction. Other gestures in the same fixture ran. Recheck this route in isolation after the full run. For each rating layout menu, choose Top left and verify that both positions and scale save at one revision, then Undo/Redo the entire preset and compare the package and decoded PNG.

In the Top left primary-rating run, the accepted layout was x=22, y=50 after choosing x=22, y=24, scale=1. The sidebar called three scalar handlers from the same rendered revision. Later writes could lose that basis. The first assertion also compared an in-memory data URL to a package field that stores the image separately. Apply the preset's full placement through the existing safe-zone clamp and one revision. Verify both coordinates on the chosen side, scale, package geometry and alpha bounds, then exact package and PNG Undo/Redo for both badges. The isolated Title X check passed.

Both corrected rating presets reached the selected quadrant in one revision, retained the custom active bounds, and reproduced the exact saved project and PNG through Undo/Redo. The title gesture also passed in isolation. Six raster-lifetime and delayed-import fixtures from the earlier Game branch still failed in a run against the old base. The rebase onto 7196142f includes #499's corrected typed Game edits for those same fixtures; run the persisted browser lanes on this exact source.

### Disc media format history (#372)

In a new Disc enable the Safe zone guide, expand Game Info Logos and Media format mark, enable the mark, choose DVD-ROM and change the built-in theme. Save and export, undo all three changes and compare the original package and pixels, then redo. For geometry select a transparent custom mark first. Verify that moving or cancelling the preview leaves the accepted geometry intact until release, and Save with the scale slider held commits the displayed value exactly once.

The media control sequence retained zero Undo steps instead of four. Preview movement published three revisions before release; a held scale published five. Both cleared earlier history while the pointer was down. The hook still writes the mounted React mark and the legacy projection installs it. Route each semantic edit through the accepted document, keep drag/slider geometry transient until completion, and retain the Case placement source independently. Recheck the same controls with the guide and the transparent upload.

All six focused Disc and Case mounted media cases passed. The document test then showed that the complete legacy ingress could still replace the new custom mark while the partial ingress correctly rejected it. Compare the complete incoming media record against the accepted record before installing any legacy remainder. Verify the same pinned image, unsupported input, earlier history, both stale ingress forms and the complete behavioral suite.

The broad run identified hook-only image diagnostics that lacked the new gesture and Guided callbacks, plus older compatibility tests that still submitted new media through the retired write path. Give the isolated hook harness the same idle-gesture boundary as this scenario. Exercise reentrant compatibility and sibling retention through the remaining logo adapter while keeping the protected-media test. The Guided architecture check now also checks completion in the accepted media transaction. One additional-artwork transport test stopped loading its local page with ERR_NO_BUFFER_SPACE before a transport assertion. Run the affected browser cases in isolation with the installed cache.

All 110 affected Guided, import-diagnostic, asynchronous callback, background, guide and supplemental-rating cases passed together with the corrected harnesses. The prior guide survives Disc media edits, both stale media ingresses are rejected and the independent Case cover, tray and spine media controls retain their history.

### Disc operating system marks (#372)

Create a disposable Disc, enable the Safe zone guide, open Game Info Logos → Operating system marks, turn the group on, add Windows alongside PC, hide the group and show it again. Compare saved values, manual inference, both visibility flags and exported pixels. Preserve the earlier guide and treat each group action as one Undo step. For PC custom artwork, upload the transparent image and verify preview drag, cancellation and Save while scaling.

On the retained platform test, enabling the group and adding Windows left Undo at zero instead of three. The held PC preview drag published revisions 5–7 before release; a held scale reached revision 9 from 4. The hook still writes the old group projection and the group checkbox loops separate scalar writes. Commit the chosen group and its manual inference atomically. Recheck previous Undo, both visibility flags, image source, final gestures and the independent Case placement behavior.

The mounted group and custom PC cases passed with earlier history, cancellation and held-slider Save intact. The full run found one older preset ownership check still looking for a removed React ref. Check the same inference-before-fit boundary against the document selector and repeat the full suite.

The corrected preset check and platform history cases passed in the broad run. One existing asynchronous right-spine upload case failed in browser setup loading its local page with ERR_NO_BUFFER_SPACE before the replacement assertion. Run the asynchronous import suite alone on the same source and compare its retired-session cases.

All 70 asynchronous replacement/import tests passed together on the same platform-mark source, including the right-spine case.

### Disc developer and publisher logos (#372)

From Home choose a new Disc, enable Safe zone guide, expand Company Logos and Developer / publisher logos. Enable Developer, upload a transparent fixture, add an additional logo and rename it. Compare the original and edited package and rendered PNG through four Undo and Redo steps. Use the generated stable logo ID when checking repeat edit and restore.

The first mounted run reached both Save and PNG checkpoints and stopped in the test reader. The package transport receipt wraps project content under its project key beside its asset table. Read the nested package field before evaluating history and repeat the same controls.

The corrected reader verified the additional label, transparent image bounds and changed PNG. After all four logo edits the editor had zero Undo entries instead of five including the earlier guide. The logo hook still writes its mounted group and the whole-project synchronization installs it. Move primary and repeat edits into the Disc transaction owner, keep geometry drafts until release and export the pinned revision. Recheck the same controls and the separate Case sources.

On the first document-owned candidate, the four edits and prior guide were present. Undo moved to the correct head but its projection acknowledgment timed out. The compatibility merge still dropped the logo group as a legacy write before comparing it with the accepted head. Keep the group in the authoritative document and only verify old callers that echo it. Repeat Undo/Redo, then hold and cancel the primary and repeat logo preview drags and scale sliders.

The primary editor now restores the guide and all four company-logo edits through Undo and Redo. The older Open-baseline test still constructed its comparison object from the retired logo setter. Read this field from the accepted opened document alongside the other owned branding fields, then compare the same full fixtures and file contents.

Both primary and repeated custom studio logos now retain their transparent content bounds, previous guide and full edit history. All six focused mounted cases passed, including preview cancellation, the last release point, held-scale Save, and the independent Case Tray logo.

A navigation ownership test expected the old shorthand logo prop. The company panel now receives the document-selected preview (including the in-progress pointer draft). Check that binding and keep the existing role, primary and repeated control assertions.

The broad run found stale preset and compatibility tests still expecting a logo ref or submitting new logos through the legacy path. Verify the existing semantic fit, reentrancy and retained sibling behavior against the document reads and the remaining Guided adapter. The upload diagnostic also compared pre-capture image dimensions by reference: compare its receipt to the accepted image dimensions and check success, replacement and failure in the isolated import harness.

The 133 affected tests passed together, including newest/stale logo imports, stored-image success reporting, preset fit and reentrant compatibility checks. All 59 targeted document, history, Open, restore and Guided tests also passed.

The final broad run passed the company and Case cases. Its title revision-change check lost its browser execution context to navigation while reading the diagnostic; it did not report a wrong image. Source/build activity overlapped that run. Repeat the complete async import suite with the checkout held fixed and verify title replacement and stale feedback.

All 70 async import tests passed in isolation on the fixed checkout, including the title revision-change case. The production build, lint, cycle and documentation checks passed.

### Disc Guided workflow and document render acknowledgment (#372)

From Home create a Disc and open Layout Presets. Apply Classic top title, switch the uncommitted picker choice, then undo and redo the preset while checking its Guided placeholders, geometry and slot identities. In the mounted app count calls to the older project synchronization entry points through this complete sequence. The editor should render the accepted head throughout.

The mounted Classic preset test preserved the expected placeholder geometry and slot identities, but observed four legacy synchronization calls from New through Undo/Redo. The Disc layout effect still writes a Guided projection after the accepted revision is rendered. Select the committed editor field, keep fitted preset attachments and inactive template drafts transient, and acknowledge rendering against the exact accepted head. Repeat the same preset, history and Save/Open paths.

The mounted Classic preset now completes New, Apply, Undo, Redo and geometry checks with zero legacy synchronization calls. The real mounted Steam image import, selected PEGI/USK preset and repeated studio logo history also pass. Older Open/restore and source-structure tests still expected the removed Guided setter. Read the current document in their fixture and assert that stale document identity and generation cannot acknowledge a Guided render.

The older mounted Disc guide test required at least one legacy capture at startup. After removing the production import, its capture counter was absent even for a new Case. Initialize the fixture counter at zero regardless of module loading and require zero through the same guide, Save/PNG and history sequences. The direct acknowledgment test now performs a real Guided omission; the previous setup already had the preset it attempted to reapply.

The Case PNG adapter still read an active Case view independently of the revision admitted by the export command. Pass that exact Case session to the adapter and select its stored metadata and artwork slots together. Verify paired tray guides, stored text and branding through real Save/PNG and fresh native Open.

The Case export unit test explicitly required its former zero-argument adapter. Verify instead that the command passes the exact active Case session and revision once. Preserve the existing canceled-dialog result and single-capture assertion.

All 87 focused document/Guided/Open/PNG command tests passed, as did the complete mounted Classic history, Disc guide Save/PNG/history and Case Tray guide Save/PNG/history sequences. The initial full suite had retained the old zero-argument Case export assertion; it now confirms the accepted Case head reaches output once.

### Saved Case pane (#372)

Open a new Case, change Template from Cover Sheet to Tray Card and save. The project file specification says the saved coarse pane should restore Tray Card on fresh Open. Navigation itself must leave history and dirty state unchanged. Check the saved package editor field before enabling the Tray trim guide; compare the same saved field through guide Undo/Redo.

The mounted Tray Card route failed at the first Save: the stored editor.activeCaseInsertTemplatePane was cover after selecting Tray Card. The committed session route is separate from document edits, but Case Save copied the pane last present in the opened project. Project the admitted route to the portable Cover Sheet or Tray Card hint at the save boundary, before the dialog or asynchronous write. Verify the same route, a concurrent navigation during Save, and a fresh native Open before switching panes.

The mounted Tray guide test passed with the saved Tray hint, one history step, matching Save and PNG through Undo/Redo. All 21 Save command tests passed, including Front, Back and Spine, later navigation during the write, and a clean unchanged document revision. The full mounted and hosted standalone checks exercise separate runtime boundaries.

### Bundled Case company logos (#469)

On b9e0a5cd, the mounted New Case / Company Logos / Show developer logo route completed Save and Export PNG on both panes. Each live preview had zero company-logo elements. On Tray / Spine / Company Logo, enabling the linked pair also left zero elements. Preflight reported unresolved Cover and Tray placement. The geometry helpers received authored slots with null image fields, while image lookup and text avoidance already resolved the fallback. Repeat with the resolved image supplied to geometry and compare decoded changes with the mounted bounds on all four faces.

After the correction, the mounted Cover and Tray each showed one decoded 480 by 180 image and Tray showed both linked spine images. PNG comparison found 26,010 changed pixels on Cover, 22,755 on Tray and 1,480 on each spine within the mounted boxes. Hide/show restored the exact pixel arrays. Bundled and transparent custom logos accepted pointer drags and Undo on each tested owner. A separate geometry assertion initially expected a rotated logo to touch the mathematical safe edge exactly. The slider owner rounds its 0.1-percent limits inward. Check containment and clearance within one supported step.

Standalone Windows acceptance used candidate `ad9d2939f8ff3d724d9601fb9db4dbdf0e96c9df` and the disposable legacy and custom projects in [run 49119036679](https://github.com/thelordofdino4/steam-backup-label-studio/actions/runs/49119036679). The native preview showed the logos on all four faces. At the default positions the 300 DPI PNG changed 26,010 Cover pixels, 22,755 Tray pixels and 1,480 pixels on each spine. Clearing an enabled custom logo restored the bundled image. The hidden baseline, paired custom and left-only custom Tray digests retained the December 9 prefixes `63b62f4b84e8`, `4d52d4b3fa0e` and `4dfe2fe05a9c`. The bundled pair now yields `8f78c64b7c3c`. All six packages reopened through Home and rendered their saved RGBA exactly. Earlier empty developer and publisher slots retained stable IDs, separate surface layouts, visibility, null authored image fields and recognized built-in provenance.

The first PR Windows CI job timed out after 30 seconds waiting for Home New Disc in the title artwork drag fixture, before the first editor action. The neighboring drag scenarios booted the same fixture successfully. The complete local suite passed the same test. The job did not capture the failed page or its module requests, so the underlying startup cause is unknown. Follow the earlier #461 startup diagnostic: run the title test alone with a fresh fixture server, a fresh browser and Playwright API logging, verify Home and the actual release/cancel assertions, then check the full lane on a fresh hosted worker. Preserve its timeout and assertions. [CI failure](https://github.com/thelordofdino4/steam-backup-label-studio/actions/runs/49118860156/job/151095292520)

The isolated Windows run reached Home New Disc and completed the title drag, release and cancellation assertions in 3.9 seconds on the candidate. The hosted rerun uses the same application and tests. The only follow-up change is this receipt.

## Case preset one-shot Apply (#373)

The historical fixture generator initially replaced bundled image URLs before constructing a native-domain Case session. The unchanged baseline rejected that altered, noncanonical project as an unsupported snapshot. Generate the historical attachment from the actual unmodified Case factory and project its portable fields only at the saved-file boundary. Verify the sanitized fixture by production Open staging before use.

For #373, use Home Load Project to open a disposable Case file in the standalone. Open Case Layout Presets, select Jewel Case Essentials and choose Apply. Inspect the Cover Game logo image and the Tray Screenshots by their stable IDs. On an occupied fixture compare both surfaces before and after Apply, change the fixed logo position in Game Title, and choose the same Apply button again. An unchanged repeat reports that the layout already matches. Save Project, return to Main Menu, open the new package in a fresh session and export both panes again. Check the exact attached identity on historical files and decode the production PNG pixels for comparison.

### Pending upload and held placement (#367)

In the mounted Disc and Case editors at `8b6552e5`, the valid replacement and rejected replacement both finished during a newer held Game Title scale edit. At that point the slider had moved but the committed revision still matched the upload request. Both successful completions were reported as success and both invalid completions as failure. The correction retires older async authority on the first staged movement and checks the current editor for pending changes when admitting work. Retry with the original PNG visible, a second upload held at validation, the pointer held at its new scale, and both validation outcomes. Verify cancellation, unchanged image/status, and exactly one placement revision on release.

The corrected mounted trial passed all four cases. For the standalone Windows check, start at Home, use Load Project on a disposable Disc or Case file, and open Game Title. Submit an invalid PNG and verify the original image survives. Then submit a larger valid image followed immediately by a distinct small valid image. Check the visible final artwork and the request outcomes in Steam Backup Label Studio Help. Keep native receipts scoped to the order observed.

The additional cancel-then-complete check first reused the prior PNG in the same mounted fixture. Its validator accepts each canonical sample once, so the third read stopped before reaching the validation gate. Run the during-gesture selection in a fresh fixture with two distinct images. Capture the actual range pointer, cancel it, verify the original scale and unchanged revision, then release validation and require a terminal cancelled receipt.

### Large package Open measurements (#369)

Start each standalone at Home. Choose Load Project, verify the selected disposable package in the owned Windows Open dialog, and confirm it. Observe the editor preview. For repeat Opens, expand Project File and verify it is open before choosing Main Menu. The first trial completed its Disc-small warm-up but found the Main Menu button inside that collapsed panel. The corrected route uses its visible summary. Use an untimed native PNG export after the measured Opens to check output. For a Save round trip, apply a known Game Title image, Save Project, then open that package from Home and export again. Keep the original generated fixtures separate from writable copies.

### Structured Case import (#149)

The first deterministic Case import opened Game, selected the fixture result, applied Jewel Case Essentials revision 2 and enabled Screenshots. It stopped waiting for the second slot's file input. The saved slots were disabled and the visible inspector showed Show artwork 2. The repeated-card component only renders the source controls after that individual toggle is enabled. Enable Show artwork 2 as well as Show screenshots before choosing its source. The observed state supplies no evidence of a failed upload.

Enabling both checkboxes exposed the real file control and the import completed. Test X, Y and Scale at the initial and minimum supported window widths. A first default-width X gesture ended at its existing value on the short track and left the revision unchanged. Use separated thumb positions and verify an actual value change, stable width and scroll, and one revision on release.

When testing the composed Tray, enable Game Info Logos independently of Company Logos. In the imported fixture, the optional PC and media marks occupied y=404 to 450 and crossed the legal text beginning at y=434 in a 620 by 485 preview. Check the dedicated top branding row after changing the initial mark layout, then inspect both mirrored spines on the same tray. Re-import after moving, hiding and replacing game logos also replaced the uploaded image in the title-artwork seed owner. Verify preserved source, placement and explicit visibility, with the incoming Steam logo still available to restore.

The longer X movement still left the first value at 50 while Y, Scale and the later X edit committed. The earlier diagnostic only checked rectangle visibility, so it did not establish whether the first pointer reached the slider. Center each range in the scrollable inspector, verify the pointer hit target with elementFromPoint, and record the delivered input values before interpreting a commit.

The centered first X slider received values 58.5, 67 and 75.5, yet the document stayed at 50. Its preceding crop number field commits during typing and again on blur; focus transfers after the sibling range has begun its pointer gesture. Suppress the redundant blur write only for values already committed by the number field. Keep explicit live-input/final-commit handlers intact. Repeat the same number-to-range transition and assert each release advances one revision.

The corrected repeat committed all six X/Y/Scale gestures once on release, including the first X (50 to 75.5). During the drags the document revision stayed fixed. The three control widths and sidebar scroll positions remained stable at both tested widths. The revised Tray placed the marks at y=30 to 76, clear of the legal copy.

On Windows the live Warframe import succeeded. Enabling optional copy showed minimum requirements crossing legal text, and the empty recommended requirements printed a small dark box. Use the real minimum-only layout and suppress empty imported copy in the shared print/preview layout. Compare both outputs with all supplied text intact. The separate captured fixtures stopped at Home with a validation error. The repository parser identified the missing caseInsertLayoutPreset field: the projection used the active document alone, whereas Save joins it to the authoritative preset session. Capture the normal Save snapshot, validate the exact fixture with parseSavedProjectContents, and reopen it on Windows.

CI showed that changing blank-project text defaults altered the historical preset identity fixture and legacy title-reset behavior. Keep the existing blank and reset layouts. Apply the composition only when seeding a new imported text block or first spine logo. Check the unmodified historical digest alongside the two newly imported surfaces.

A fully populated import and subsequent Apply exposed collisions in unassigned branding. The preset moves description, bullets and legal text while retaining the other owners. On Windows, the enabled Warframe description crossed the Tray game logo; on the captured project both company logos crossed legal copy and the preset spine title crossed logo and PC. Keep the historical assignment coordinates and manual owners. Seed new Tray branding into the top-left band above the assigned description, and place new spine logos and marks outside the central title band. Verify before and after Apply with populated sources.

The Windows preset case confirmed three fit modes, edit, hide/show and identical reopened output. The multi-surface fixture opened, but its OS/media images had naturalWidth zero and PNG export reported a render error. The synthetic legacy JSON contained fixture-server URLs for bundled marks. Make that fixture portable by embedding the exact repository asset bytes and revalidate before native Open. The initial window passed actual X/Y/Scale drags. The UI Automation resize returned without an error, yet the subsequent WebView screenshot was still 1000 by 700. Verify the native window and client rectangle on both sides of a standard owned-window resize, then require the measured WebView width before testing narrow layout.

On the live fully composed Warframe Tray, all object bounds cleared, but the decoded Data Disc regions on the Tray and both spines were uniformly white. The new Case source chose the light mark against the blank white insert. Use the dark mark when creating a fresh Case media source, retain either explicitly stored theme, and verify non-white printed pixels on each surface. For the controlled fixture the native Save message identified the embedded ESRB SVG as unsupported and specified conversion to PNG. Rasterize that repository badge for the simulated legacy input before saving and reopening. The preceding size probe recorded identical native client bounds before and after the delta-based resize. Pass positive absolute desired client dimensions explicitly and record both requested and actual sizes.

CI also checked the historical rating mark Reset at Y=94. Retain that endpoint and space the other default marks in the available band below the preset title. The reset test keeps its original assertion.

Four hosted Windows cases completed at the next revision, including native 1000 by 700 and 900 by 650 controls. The live Warframe package saved successfully. Its reopened Tray differed by 3,418 RGB pixels. Only the Data Disc mark was absent from the Tray and both spines. Package v1 captures that bundled image by registered identity with a null byte field. Case mark normalization reconstructed registered rating artwork but did not resolve media artwork from that identity. Restore only a qualified media source when there are no saved bytes, preserve custom and disabled choices, then repeat the same native Save, fresh Open and decoded comparison on the corrected build.

### Case Steam import feedback on Back (#310)

The mounted Case import committed its artwork and copy and the visible toast contained the Back section name, but the single-line description needed 624 pixels in a 239-pixel text column. The selector alone could not establish readability. Allow this import summary to wrap at the current toast width. Read the actual preview toast immediately after a normal Steam result selection, before it expires. Measure the rendered lines and capture the screen, then use the named Back tab and section controls. Leave the lifetime and Project File disclosure unchanged. Check a fresh Case, repeated imports, intentionally hidden and enabled copy, and a disposable manual-text project through Save and fresh Open.

At 1000 by 700 on the native baseline, the fresh Warframe toast needed 962 pixels in its 204-pixel description area. The two manual fixtures also clipped. All three started on Cover Sheet; the printed message said to open Back, but that surface has no Back tab. The Template panel's Case insert template selector lists Tray Card. Choosing it makes Back and Spine available. Name that route in hidden-copy feedback, leave the panel collapsed on import, and use ordinary clicks on Template, Tray Card, Back and the named role before checking its text. Reimport without changing the measured state, then Save and Open from Home.

### Case Back copy fit (#181)

On Tray Card, open Back, expand Game Description Text or Feature Bullets / Callouts and enable that text. Open **Review copy fit**, compare the current and proposed estimated lines, choose an option and use the explicit apply button. System Requirements and Legal Info give fitting advice without a replacement action. Inspect the Tray export preflight and PNG at the same placement. Use Project File to save a disposable package, return to Home and open that package to verify its copy.

Diagnostic outcome: the Case snapshot adapter round trip, two preflight warnings to zero at fixed placement, and independent Undo/Redo now pass. The initial diagnostic used an internal document without its portable preset envelope. The history fixture also needed the production history capacity and projection acknowledgement between steps.

### Disc Template placement review and Restore (#311)

Open a disposable Disc project and expand Template. Select a different Disc type. All valid stock selections commit immediately. For a Custom dimension edit that would move placements, read the affected items in Review placement changes. Preview, Save Project and Export PNG still use the committed layout. Cancel to keep it, or Apply to commit once. Restore previous layout is available in Template until the next project edit or workspace exit. Edit menu Undo acts on the focused editing control.

For the recovery check, include an enabled image, straight text and a disabled custom logo near the hub. Compare native saved packages and decoded PNGs before review, after Cancel, after Apply and after Restore. On fresh Open, wait for the expected fixture image dimensions and positive layer bounds before measuring the preview. A newly mounted preview can briefly contain no images.

On the first #311 native candidate, the selector showed Sticky while the metrics beside it still showed the committed Standard diameter of 120 mm. The metrics were reading the committed template. Verify the panel shows the candidate’s 117 mm while the preview, saved project and PNG still use Standard until Apply.

### Named Disc layouts (#516)

In a disposable Disc project, drag included artwork in the preview and adjust its size or frame in the owning role. In Layout Presets, enter a preset name and choose Save current layout as preset. The catalog is local to the app profile. To verify restart, close the isolated executable and start it again with the same test profile. From Home, open a different Disc project, choose the named entry under Your layouts and press Apply preset. Verify the toast immediately for skipped slots. Compare both projects' native Save and Export PNG outputs, including an extra destination item and a disabled source subtitle. Opening an incompatible Disc stock must leave the destination unchanged.

The first #516 restart on 194d6d2 found no saved name. Source Save and all A edits had passed. The live WebView child of the exact isolated executable used a temporary EBWebView directory outside the requested private folder, which was empty. EdgeDriver's documented WebViewOptions.userDataFolder sets the WebView2 profile; the environment fallback alone did not. Set ms:edgeOptions.webviewOptions.userDataFolder to the dedicated disposable folder on both launches, verify the child's actual path, then reopen the already edited A package, save the name and restart. Retain the original captured A and B packages. The corrected profile survived an actual process restart. In Layout Presets, use Restore previous layout and Redo preset and compare the saved package and decoded PNG at each step. An intervening project edit retires the action.

### Named Case layouts (#518)

From Home, open a disposable Case project. Use the Front, Back and Spine tabs to edit the roles, then enter a name in Case Layout Presets and choose Save current layout as preset. Restart the isolated executable with the same verified WebView2 profile. Open another Case project, select the name under Your layouts and choose Apply. Check the immediate skipped-slot receipt. Exercise Restore previous layout and Redo preset, native Save and fresh Open. Export Front and Back separately and inspect both physical spine strips on the Back sheet. The automated document fixture must pass through Case normalization on Open and acknowledge the editor projection after Undo before stepping Redo.
The first #518 fixture generator stopped before launch because the native-test Python had no Pillow. Use the standard-library PNG encoder for solid fixture colors and the existing PNG decoder for screenshots and export.
The #518 source native drag, resize, frame styling and named Save all passed. The driver-close guard then stopped before DELETE because its copied verifier required a Disc preview. Verify the exact executable hash, driver and Case preview before ending the Case session; preserve the profile for restart.
On #518, the second project loaded the persisted name and Apply reported one unmatched slot. The saved legacy preset attachment compared identically except for applicationRevision advancing from 1 to 2. replaceSessionProject advances the historical application generation on every accepted Case content edit, including Undo/Redo. Check that counter separately, compare attachment and full saved content, then continue from the saved applied state.
The corrected restart passed. Native package assertions preserved the historical attachment and checked its advancing revision. Both sheet exports matched after fresh Open, and Undo restored both original PNGs. For reordered platform/technical marks, also verify known mark kind before matching repeated items; an OS-specific placement belongs to the same OS in the destination.

### Disc named layout guides (#521)

On a fresh Standard Disc, expand **Layout Presets**, select the named layout, then choose **Apply preset**. Inspect the labeled buttons on the canvas. Choose a guide and use its setup action to reach the corresponding editor control. Some owners require enabling the feature before choosing a file. In **Disc Label → Additional Artwork**, enable **Show additional artwork** and open the numbered item card. Its **Image source** controls offer Imported Steam artwork, Web artwork, Local Steam screenshots, and Local file. Choosing setup on the canvas opens the same control. Supplying a valid image creates the real artwork item and applies its captured placement and frame. **Remove from layout** omits that guide. Save an unfinished project and open the package to continue filling it.

The Windows baseline on `df48421d` showed eight guide buttons for **Classic Top Title** and zero for a named layout. The named Apply path cleared the project’s guided state after counting unmatched slots. A second Windows check at `e27dd458` showed that choosing setup for artwork 2 focused the unchecked **Show additional artwork** control. The sidebar only listed real artwork, so a pending slot had no picker there. Verify the correction from the sidebar first on a fresh Disc: check group visibility, fill slot 2 directly, and inspect slot 1 after restart. Also verify that canvas setup lands on the chosen slot's picker.

On `2883a63a` the two pending pickers were above the group checkbox, outside the optional artwork body and the repeated-item cards. This broke the ownership hierarchy in `EDITOR_INSPECTOR_STRUCTURE.md`. On the corrected build, verify that turning off the role hides its dependent cards, then choose Set up on the canvas and verify the role, matching card, and local-file input. Fill slot 2 first, restart, and compare its saved label, frame and decoded export with slot 1 still pending.

A Windows uploader check found the rejected-file message outside the `[role=status]` element. The selected file cleared, all three guides remained, and the editor retained “Choose an image file for additional artwork.” Read the editor's actual message and saved element count before attempting another upload. Both document and picker state distinguish rejection from a successful fill.

The hierarchy check at `551447dc` passed in Windows, including slot 2 first, full restart and three decoded PNG comparisons. The import diagnostics suite then found that canceling a file selection could retain its old input value. Route cancellation through the existing shared uploader so it clears the input and commits nothing. Repeat the native hierarchy and decoded-PNG comparison using a fresh isolated profile after that fix.

Use separate fresh projects for this comparison. For export exclusion, compare decoded pixels of the same blank destination before and after applying an all-unmatched preset.


### Saving a named layout and following Disc guides

Open **Layout Presets** in Disc or **Case Layout Presets** in Case and choose **Save current layout as preset**.
Edit the selected name in the dialog or accept **Untitled preset N**. Numbering
continues after the highest such name in this editor's library. Blank names
disable **Save**. Cancel or Escape leaves the library unchanged. Saving selects
the new layout without applying it.

On Disc, click a dashed guide and choose **Set up**. Watch the sidebar control
for two slow pulses or a steady highlight with reduced motion. Use **Remove
from layout** on the canvas to omit a guide. There is no Guided progress list.
Imported legal text depends on available eligible game metadata. If none was
imported, use **Legal Text** to enter the destination game's own notice.

The mounted Classic history check at 60cc74d waited for a retired SVG
foreignObject. The visible guide now uses an SVG rect with a non-scaling
stroke. Read the shape by its class under the slot group and retain the
same position, dimensions, rotation and Undo/Redo assertions.
The corrected mounted check passed, including history restoration.

Windows check on a4ec0abd. The Classic Rating Badge setup focused and highlighted its owner. The automation then searched visible text for “Remove Rating Badge from layout” and stopped. DiscGuidedPlaceholderActions renders “Remove from layout” with the longer slot-specific accessible name. Read the menu state before clicking and match the unique aria-label on the existing menu item. Do not reapply the preset or repeat the successful setup.

The open menu confirmed both labels. The corrected check passed with seven remaining guides and no progress panel. The Windows run also confirmed the same selection bounds after Open, filled slot 2 before slot 1, and verified the setup cue on the intended sidebar controls.

The isolated native import and named Apply checks on a4ec0abd passed for a title with no eligible notice and another with a 368-character notice. The new missing-notice feedback did not fit. Its single line measured 665 CSS pixels in a 215-pixel area. Enable the existing wrapped-toast option for named Apply and verify the actual visible dimensions on the corrected build. Full-page and curved objects can have overlapping selection bounds. Compare the guide button centers and their topmost hit targets on a blank Disc before adjusting any layout.

Checking the private example at native 1000 × 720 confirmed that the copyright and background guide buttons shared the same center even though each label fit its own large selection. The topmost hit at the Background Image button was Copyright/legal text. The ordinary empty-background hint also crossed the smaller guides. Keep the original visual bounds, pick distinct available label targets inside oversized boxes, suppress the redundant empty prompt when a background guide is present and recheck center hits along with label containment and feedback wrapping.

Case uses the heading **Case Layout Presets**. The first check arrived in a new Case and looked for the Disc-only heading. The CaseInsertLayoutPresetsPanel source confirms the Case prefix. Continue on the same Case, locate its exact summary, and exercise Save current layout as preset there.

Case naming passed in the existing Case session, including default numbering, whitespace rejection, Cancel, Escape, restored focus and saving the selected layout.

Native check on 120eb26, 1000 × 701 logical client at 200%. Classic Top Title → Background Image → Set up Background Image opened the role and Local file, but the animated Choose local image button remained at Y 2120 in a 701px sidebar. The role-start scroll moved to the parent summary. Preserve the focus request and bring the actual highlighted target into view when clipped. Recheck with the button center hit-testable during the pulse.

Curved copyright on 120eb26. In a disposable Standard printable Disc with 3.1 pt copyright, scale 1, bottom 210° and zero inset, the short copy “Line test” split into two paths. **Legal Text → Edit in preview**, Ctrl+A and typing “Notice to all owners of this game. ” five times with the inline input focused produced 168 and 5 characters on separate paths. The first path occupied only 90.63 of about 171 available units. The shared wrap calculation can lose a tiny fraction of a unit when converting a fitted width to degrees and back. Retain the original fit, check intermediate keystrokes, deliberate overflow and editing directly on the disc. See #526. This is distinct from straight text around the hub.

The regression checks confirmed the offscreen label and false splits at four characters and at an exact fit. After role alignment, scroll a clipped visible target into view before highlighting it. Allow for floating-point roundoff when comparing curved widths, including splits inside a single token. Keep real overflow and paint padding intact.

The mounted regression passed after correction. Measured-width typing checks had zero premature breaks on either arc, including the exact-fit boundary. Deliberate overflow still wrapped.


### Disc #281 and #523 verification

The first baseline check read a null WebView origin immediately after launch and took the absence of Home to mean an editor was open. Project File was absent, so no click was sent. Determine whether Home finished mounting by reading the isolated window before attempting to navigate. Wait for a positive Home or Disc marker before using either route.

Read-only inspection confirmed the Tauri origin and Home heading with the New Disc button present. Gate startup on those controls. Use Main Menu only from an observed Disc editor.

Baseline on 5a0b286b. New Disc and Middleware setup both enabled Audio immediately and changed the decoded PNG. Explicit Middleware left Audio visible as well. Hiding a group with two visible and one intentionally hidden custom marks set all three flags false. Show after Save and Open recovered only the primary. Red/green/blue pixel counts went from 6672/6672/0 to 0/0/0 to 6672/0/0. Use the same synthetic fixture to verify independent visibility. Next check Steam import with a locally supplied custom logo and manual text and with a clean Classic preset.

The first Steam diagnostic did not parse because the generated script retained backslashes on its template delimiters. Node stopped at line 33 before any app input. Remove the escape characters and syntax-check all driver scripts before running them.

The timing gate fixed fresh Disc navigation. In the first manual Steam test the second Save Project reused the existing disposable .sbls path. The diagnostic waited for an unnecessary Save As. The package timestamp advanced and its decoded project shows game 292030, a Steam logo in place of the custom 80×28 asset and metadata in place of the manual copyright. The manual title remained. Keep the separate before snapshot and use the already established file stem for subsequent saves. Verify a clean Classic import separately.

Live Classic controls passed for logo availability. Steam 292030 supplied an active 640×360 logo and no title text, 323180 kept the Game Title choice with neither automatic alternative. Test first import separately with no selected game and no game-scoped metadata. This distinguishes the previous different-game metadata reset from protection of user-edited Disc owners.

The first-import control independently reproduced both losses without any previous Steam game. A text-only Disc also gained artwork over existing title text. The custom asset should survive while Restore Steam default game logo remains an explicit option. Keep printed manual copy separate from new metadata and leave an active text-only choice alone. A transport disconnect interrupted baseline cleanup after the test logs completed. On reconnect neither the isolated app nor its driver was running. Use fresh processes and a separate profile for candidate validation.

The mounted empty-group export initially requested an unsupported output label. Use the existing shown checkpoint for the decoded comparison. The combined sequence then exceeded the fixture's eight-entry history. Exercise clearing Middleware in a separate fresh Disc so the original Undo sequence can still reach the initial guide edit.

For a comparison, open Game Info Logos → Technical marks directly and through Set up Middleware. Show technical marks should expose choices without selecting any. Compare a PNG before selection, after choosing only Middleware and after clearing it. Test Hide and Show separately from removing a type. Save while hidden and reopen before checking each individual placement.

### Disc Background Image setup correction after #527

The previous check observed the wrong destination. It measured the Local file picker even though guided setup should briefly outline **Show background image**. Both built-in and named guides explicitly request local upload. A blank Disc also carries an enabled preference without any source. Check the real checkbox, its enclosing label, the state before and after setup, and whether the pulse disappears. Verify the Local file section remains independent. Use a separate disposable window and leave existing previews untouched.


On the #527 Windows executable, Show background image was checked on a new Standard Disc before and after Classic Top Title. Set up Background Image focused a button and scrolled the checkbox row to Y −1682 with no animation there. Local file has no independent disclosure in the production inspector because EditorFeaturePanel renders an inspector section at this depth. Check focus on the checkbox and the animation on its visible label. Keep the explicit upload route independently covered in the disclosure harness.


Three focused checks reproduced the issue before the change. The app showed a checked box on blank Disc, the guide failed to focus the checkbox, and the registry lacked a matching guided action. Reuse the registered visibility target, derive the displayed checkbox from the actual artwork source, and retain the separate Local file route. Recheck blank, filled and hidden states.


The updated route checks passed. The full-app test initially matched both the SVG outline and the action button by slot ID. The DOM showed that only the button carries the setup action. Use the accessible Background Image button to open the menu.


The mounted app now passes from New Disc through Classic Top Title, the setup menu, the focused pulsing label, Space on an empty slot without a document edit, image upload, hide and show. The independent local-upload route remains covered. On Windows, observe the label during the pulse and again after both cycles on a built-in and a saved layout.

### Primary Windows Space check (#298, 3459cf09)

All 42 checks passed on the primary development build at independently matched native and WebView sizes of 900 × 650, 1000 × 720 and 1920 × 1009, at 200% scaling. One Space toggled Case Mirror once; the uninterrupted selected-title drag moved the title 14 pixels right and 8 down without panning; middle-button pan and release worked across all six editor/size combinations. An owned native Save As dialog took foreground and cleared armed Space before keyup in both editors.

For a repeat run, get a fresh screenshot when an accessibility-only binding lacks coordinates. Scroll past sticky tabs before targeting Project File. Keep one passive observer per document; duplicate observer entries do not prove duplicate app actions. Use one uninterrupted button-down/move/up chain for a title drag; separate movement calls previously lost pointer capture. Resize the actual frame using the Windows system-menu Size route or visible borders, then measure both native client and WebView. The WebDriver resize changed only the child in this run. Cancel a native picker in the picker itself, not through its disabled owner window. If Close leaves a dirty guard, dismiss only the identified disposable project and verify that the owned process ended. [Primary test receipt](https://github.com/thelordofdino4/steam-backup-label-studio/issues/298#issuecomment-7684462120).

### Windows Background setup result (#528)

At 1000 × 701 logical pixels and 200% scaling, both Classic Top Title and a newly captured named Disc preset focused the unchecked **Show background image** row when choosing **Set up Background Image**. The entire row was in view and pulsed twice at 1.8 seconds per cycle. Space with no image left the guide pending. A valid local image checked the box and resolved the guide. Hiding the artwork survived native Save/Open; showing it again did not require reimporting. The regular local-file route remains available. [Native Windows receipt](https://github.com/thelordofdino4/steam-backup-label-studio/pull/528).


### Preview shortcuts (#176)

Right-click the Disc or Case sheet. From the keyboard, Tab to the sheet and use Shift+F10 or the Menu key. Use Up/Down or Home/End to select a command, Enter or Space to activate, and Escape to return to the preview. Tab and outside clicks dismiss. Text editing keeps its native context menu. Finish editing before using preview shortcuts. On an unfilled Disc guide, right-click opens the same setup choices as a click.

- **Add text** enables the existing Custom note and opens Edit in preview. If a note already has content, use Show custom note or Edit custom note. The editor preserves the existing words. There is one note per surface.
- **Add artwork** adds one ordinary empty artwork card and reveals its source controls. Choose the image there. Back calls this **Add screenshot**. The shortcut is omitted when adding would also reveal a hidden collection. Click the narrow left or right spine to target that face. Keyboard users can select Spine first. With Mirror on, edits use the shared spine controls.
- **Settings** appears where there is an existing destination. Disc routes include Game Title, background, a specific additional image, Custom note, copyright and selected logo/mark roles. An actual Disc background can use the existing Fit command. Case repeated artwork and screenshot cards can be focused by slot. General settings navigation remains with #175. Use the tabs for other roles, mark or logo choices, and Reset. This menu has no Delete command.

Test with a disposable project. Compare the project and decoded export before opening and after dismissing. Check that one Undo removes the created card or note enable and Redo restores it. Save, reopen and re-export after filling the item. Check both spine faces with Mirror off, then both together with Mirror on.

### Preview to sidebar settings (#175)

Right-click a visible item and choose **Settings**. For a supported selected image or mark, use Shift+F10 or the Menu key and press Enter. The sidebar reveals the existing owner and focuses the control. For example, on the Back of a jewel case with two screenshots, use the second image and check that its own label receives focus. A spine item on the Tray Card opens Spine. Independent sides have separate controls. Mirror uses the single shared set. Right-click inactive text to reach its controls. While editing text, the text editor owns selection and context commands. Double-click never opens Settings.

In isolated Windows tests, the Disc custom note placed its caret on double-click on both the earlier build and the Settings build. Drag across the text to select a range. Check the selection before leaving the window, since a focus change can end the edit. When a title covers a spine image, the title receives the click. For a separate artwork check, hide that title in a disposable project, take a new baseline, and restore the title afterward.

### Selection and Snap feedback (#174, #535)

Click the game logo on a Disc or on Case Front or Back. A plain label below **Snap** identifies the selection. Escape clears it. Tab follows the normal focus order. For visibility or reset, open **Game Title** in the active sidebar and use **Show game logo** or **Reset game logo layout**. There is no second action panel. Disc artwork, the number badge and Case artwork slots can also show selection labels. A selection label alone does not imply Snap support.

Enable **Snap**. Start with a game logo a few percent off center. Drag slowly toward the vertical centerline and hold the pointer down. A teal line and **X · Center** show the captured axis. Crossing a placement limit or aligning with a nearby title or logo can show a different target. The guides clear when you drag away or release, and never print. Each moving axis must be within one percentage point of an allowed target. Safe geometry still applies. For straight Disc text, click the text and drag **Move**. The title and logo can align with each other. There is no regular grid. Arrows and sliders still permit fine manual placement.

When testing, compare identical off-center drags with Snap off and on. Check the held guide before release and compare the final saved coordinates and decoded PNG after reopening. An open Case may restore Back directly. Both editor readiness and cleanup must recognize the active Back sheet as well as Front.

The first #535 Back check waited for Front despite an already loaded Back logo. Accepting the verified Back root allowed the paired drags and shutdown to complete. A separate Case export helper timed out while an owned Save As was pending. Confirming the dialog and absent destination first, then finishing that dialog with a longer helper deadline, produced the expected matching PNG. A mounted Case test shadowed its import helper with a local variable. Renaming it restored the setup and all 12 focused checks passed.

### Preview movement (#172)

The mounted Disc text check found the Game title input inside the closed Additional metadata disclosure. Open Game → Additional metadata before entering the title. Enable Game title in the Game Title role. Click the printed text to edit it, then focus Move for arrows. While the caret owns focus, arrows navigate the text. For artwork use Show game logo and upload a disposable image in Disc or Case Front. Check selection, Snap and a real placement change separately against saved coordinates and decoded PNGs. Disc text X is an offset from center. Disc logo X is stored as a percentage and displayed as an offset.


After opening Additional metadata the text test reached Move, but focus remained in the inline textarea and ArrowRight correctly went to the caret. Pointer capture belongs to the move ring, so its button cannot rely on receiving the eventual click. Focus the explicit Move button when its primary pointer gesture starts. Check a second arrow and Undo/Redo as well as caret ownership.


The mounted preview now passed for a Disc game logo, Disc title text and Case Front game logo. Select a logo by clicking it. For straight Disc text, click the text and then Move. Arrows adjust by 0.1 percentage point and Shift plus an arrow by 1 point. Each step uses the existing editor history. Snap under Live Preview starts off. While dragging, it attracts a moving axis within one percentage point of center or a placement limit. Disc title text and a game logo can also align with each other. Leave Snap off for unrestricted placement inside the normal limits. Slider edits and keyboard nudges always allow fine adjustment.

## Short Windows desktops and Disc placement (#374)

On a disposable Standard Disc keep the Steam banner visible. Open Background Image, choose an 80 × 28 local PNG and adjust Scale, then use **Fit between Steam banner and disc edge** under Local file > Placement. Check the numeric input separately from the range. Its exact value can be 0.8468595624558928 while the native range reports 0.85 on its 0.01 step. After resizing and tabbing away, verify the exact saved scale. Check Scale and both offset tracks at their centers, then save, reopen and compare decoded PNGs.

The Windows baseline at 200% (1000 × 701 WebView) gave Scale a 24-pixel track. Its number input began 9.09 pixels from the track start and received the center click. Y overlapped too. Reserve a separate track row in compact fields. A 900 × 430 diagnostic also exposed a Home panel taller than its clipped parent. Verify Home from its heading with Tab through the last button. Use the scrollable Home viewport and ensure the full focus ring is visible.

For the mounted history diagnostic open Project File before Save Project and use the existing before/applied/undo/redo checkpoints. For Case, check Game Title on Front, Screenshots on Back and **Vertical Game Logo or Game Title** on Spine. The [desktop scaling matrix](DESKTOP_SCALING_ACCEPTANCE.md) separates display settings from client size.

Use a patterned PNG. A flat fill hid an offset drift that changed the export
when the preview went from 498 to 447 px. Compare the decoded output before
and after resizing and after reopening at another size. For the zoom rail,
wait for the Fit animation to finish before comparing bounds. On Case,
Template is read-only. Tab proceeds to Case Layout Presets. In the text
ribbon, start traversal from the Contrast selector after opening Artistic.
The ribbon host can remain mounted with no controls after leaving the editor.

Measure the OS work area, frame, client, DPI, independent text factor and
WebView dimensions separately. The latter can shrink when only text grows.
At 150% text on a 96 DPI runner, a 944 x 420 client gave a 630 x 280
WebView. The old minimum sheet widths exceeded the 77 px available to Fit.
Check the actual sheet and stage rectangles, including after restore.

### #375 Sidebar measurements and keyboard controls

The mounted keyboard audit found that Tab from a portalled preview input could leave editing and that Done left focus on the document. Follow the focused text input into the visible formatting categories and verify the selection when returning with Shift+Tab. A later diagnostic used `aside` for a width check and stopped because it matched the sidebar, design check and legend. Scope those measurements to `aside.sidebar` and check the focused control against the actual scrollport.

### #375 Windows picker at increased text size

On `a42e2284` the [100% run](https://github.com/thelordofdino4/steam-backup-label-studio/actions/runs/49693675685/job/153073457171) passed. At [150% Windows text](https://github.com/thelordofdino4/steam-backup-label-studio/actions/runs/49693675685/job/153073457467) the two editors completed keyboard Save, Open and matched PNGs. The first candidate had focus, but its 279 × 380 CSS px card started at y=125 in a 667 × 438 WebView. The action at its foot was outside the view. The grid assumed a fixed header height and the picker prevented focus scrolling. Keep the same two images and Windows factor. Fit the grid to its real header, use side-by-side image and copy on short screens, reveal the focused card in the grid and check both its edges and action. A target center hit alone was insufficient.

### #375 Mounted test isolation

The first Home heading timed out when the keyboard and existing modal suites started their two Vite servers concurrently. Later pages and the picker checks passed. The servers shared the default optimizer cache despite different Vite configurations. Isolate this suite in a fresh Vite cache, prebundle React following the Disc mounted fixture and check both suites together before using their results. All 12 checks passed together with the separate cache. This failure occurred in a mounted test, outside the Tauri window.

### #375 One visible candidate at normal text size

A separate mounted stress case left one visible card in the same grid. At 1000 × 669 its 16:9 preview filled the row. The action ended at y=709 below the grid bottom at y=621. At 1000 × 720 the same action was also clipped. The earlier two-card check could not expose this width effect. Bound the thumbnail by viewport height, keep the image fit and metadata, and check one and two results at both heights plus the short Windows layout. In native verification use one local file for the single-result control.

### #169 image choices in a short window

In [the first isolated Windows run](https://github.com/thelordofdino4/steam-backup-label-studio/actions/runs/49762089464) on `ba5309a1`, Home → Load Project → Disc → Background Image → Find local Steam screenshots showed both measured sizes. At 100% the second image applied and reopened as selected. Tab then passed **Choose local image** while the test waited for a **Local file** disclosure. The role's source groups are inline headings. Go directly to the button and use the owned **Choose Disc background image** file dialog.

At 150% Windows text (667 × 438 CSS pixels) the 360 × 800 portrait extended the first focused card to y=431.48 while the grid ended at y=406.67. The action was visible. The screenshot shows the tall thumbnail filling the card instead of respecting its 16:9 preview box. Check the image's intrinsic sizing in the grid with a real portrait, constrain the preview independently of the source, then verify both edges and the action with each keyboard focus change. Use an actual wide image as the second control.

The mounted 667 × 438 control reproduced a 144 × 320 preview on that portrait (card bottom 422.66, grid bottom 407.33). This matches the source ratio exactly. Keep the image out of intrinsic grid sizing and let the preview's 16:9 box size it. Check for a 144 × 81 preview at that width and retain Cover/Contain.

The mounted portrait check then passed along with the keyboard choices and upload routes. Check the same geometry with the Windows controls.

The [Back screenshot run](https://github.com/thelordofdino4/steam-backup-label-studio/actions/runs/49762448498) on the same revision had the same 431.48 vs 406.67 portrait overflow after switching from Steam to local screenshots. The slot named Logo on the wall correctly used screenshot guidance. Recheck its focused edges with the same shared thumbnail constraint, then apply the wide local file and inspect the selected item and slot status.

In [the corrected Windows run](https://github.com/thelordofdino4/steam-backup-label-studio/actions/runs/49763795352) on `357faae2`, Disc at 900 × 650 and Back at 150% text passed. At 150% text the Disc portrait preview was 142.33 × 80.06 CSS pixels and both cards and actions were inside the grid. Escape and Close returned to the same visible opener. After applying the wide screenshot, the new background status appeared and the focused opener moved from y=274 to y=292 at height 165, past the 438-pixel viewport. Its center still hit. The return path used preventScroll without revealing a displaced opener. Reproduce a shift in a scrollable host. Reveal a returned opener only as far as needed, retaining the exact focus and avoiding a jump on ordinary dismissal. Recheck the whole button after import before switching to Choose local image.

In the mounted scrollport the original opener regained focus after a 44-pixel status expansion but its bottom stayed outside the host. Use the existing nearest-edge reveal operation when restoring a valid opener. Retain the fallback path for disabled or removed buttons.

## #171 straight Disc text readability

Select a nonempty straight text object, then Artistic > Text Color > Fix readability. The action checks the block, including any explicitly colored words. Manual Color, Contrast and Background remain available. Curved text and the HTML source view do not offer the action.

The first mounted diagnostic at 519 ribbon pixels placed the new command outside the Text Color card. Its color wrapper took 100% of the body with no flex shrink. The revised layout reserves the existing 34px well beside the command only on targets that have the action. Recheck card bounds and focus before native acceptance.

The corrected mounted checks passed for the straight Disc, curved Disc and Case targets. The separate mounted project check verified Enter, Space, selection changes, manual edits, failed samples, Undo/Redo and decoded PNG history. These checks are diagnostics. For native confirmation use an isolated test build and distinguish it from the separate primary checkout gate.

## #178 Case typography

In an isolated disposable Case, choose Back and click Game Description in
the preview. Select Text. Font holds the family, point size and emphasis.
Paragraph holds Align, Gap and List. Tab from Align to Gap and use the
native select keys. In Feature Bullets look for Gap without Align. Compare a
wrapped item to the next item. Gap adds space between paragraphs, including
list items, while a soft wrap keeps ordinary leading. Check the saved project
after reopening and compare the decoded Tray PNG with a second export.

On main 15bf0426 the rich description and plain Feature Bullets both wrapped
under the marker, about 13 preview pixels left of the first word. Paragraphs
and wraps had the same 25-pixel step. The ribbon had alignment and list only.

In the Windows Open dialog, Return left the verified fixture filename visible
with no submission. AX reported Search Box despite a visible filename caret.
The main-window AX split button hit the owned window and input was rejected.
A fresh screenshot showed the separate Open region. Clicking the Open face
in that region after verifying the filename loaded the intended Back fixture.
Use current regions and confirm project content after the dialog closes.

## #179 Artwork colors

Select a text object in the preview. In Artistic, scroll horizontally past
Contrast to Palette or Tab into it. Choose art lists the available background
and title images. On the Tray Card, spine sources include the side. Choose a
destination beside the arrow, then activate a named color to apply it. Text
uses the same selection as the manual color well. Backplate and Border need
the corresponding feature enabled. In Steam Branding, open the enabled banner
controls. Choose art above the banner destination, then choose a gradient
endpoint or the accent strip and activate a swatch.

On Windows at 1000×720, two side-by-side banner selectors clipped Gradient
start and Accent strip. Check the full selected value in the stacked sidebar
fields and the separate side-by-side layout in the ribbon. The compact ribbon
can scroll horizontally. Tab from the source to bring the destination into view.
If a screenshot immediately after a selector closes reports no monitor, check
the exact window and settled selection before sending any more input.

The native Open dialog can show an empty filename after Alt+N and typing.
Click the field inside the owned Open region and paste the full disposable
path. Verify File name itself before clicking Open, even if AX focus reports
Search Box. This loaded the intended Disc fixture.

Changing either select alone should leave the project untouched. Test a
manual edit when sampling fails. With no source the palette is absent and
manual colors stay available. For persistence, save the project, load a
different one, reopen the saved package and export without choosing art
again. Compare decoded colors and visible geometry with the first export.

### Disc style profiles (#180)

In **Layout Presets**, choose **Save current layout as preset**. Enter a
unique name, check **Save as a Disc style profile instead** and choose
**Save**. The first mounted test placed the checkbox after the name,
interrupting Tab from the name to Save. The option now sits above the name.
Use Shift+Tab from the name and Space to toggle the option. Tab from the
name still reaches Save and then Cancel. Leaving it unchecked saves an ordinary layout with placement
slots. Restart using the same disposable WebView profile and open a
different Disc. Choose the entry under **Your Disc style profiles**.
Check the proposed stock before **Apply profile**. Review any settings
and placements listed. Test **Cancel** before **Confirm changes**, then
**Restore previous layout** and **Redo preset**. A stock change alone with no
placement changes needs no second click. Save and reopen the destination,
check its own words and artwork and compare decoded PNG pixels, including
the selected export guides.

### Historical Disc marks and notices (#125)

On a disposable Disc, open **Game Info Logos → Media format mark**. Enable
the mark, choose a format and theme, then try **Custom image** before
uploading. In **Technical marks**, select a type, set a label, add a second
card of that type, hide it and use **Add another** below the cards. Check
the label, printed artwork and card number separately. Verify **Technology
→ PC ecosystem** leaves operating system marks alone. In **Additional Text**
enable Install notes or Custom note. Choose a Steam starter, cancel over
existing copy, then confirm and test Undo and Redo.

At d4a029dd the package probe saved a blank control but rejected empty
Custom media and primary technical slots with BuiltInCaptureRequired and
a repeat with AssetCaptureFailed. The capture and codec now agree on the
registered fallback when both bytes and size are absent. All three
reopened retaining Custom. Group Hide restored the two Audio cards and
their upload. Removing the type and normalizing did not retain the primary
upload. Use Hide for persistence and test removal separately.

For mounted diagnostics the output fixture rejected ad hoc checkpoint names.
Use its before/applied pair. Navigate away between formats because another
visit to the same hash kept the editor open and Home was unavailable.
Sampling the full PNG missed dark strokes (349 of 712 Compact Disc samples).
Map preview points into the inner disc excluding the three-pixel outline on
each edge. All 18 new treatments passed that comparison. For native checks
save under a fresh name, open a different document, reopen the package,
check the cards and compare decoded exports before and after Open.
