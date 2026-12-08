# Release diagnostics batch verification (#379)

> Status: Historical verification receipt for completed #379, with a reusable standalone regression checklist. Installer work is a separate post-alpha handoff to #376.

Use one immutable candidate built from the current GitHub main plus the
combined changes. Local test artifacts use a separate application identity and
synthetic projects only. Do not install on the developer machine, publish a
release, or alter the primary checkout for this verification.

## Evidence gate

Read [SOFTWARE_NAVIGATION.md](SOFTWARE_NAVIGATION.md) before each test or
deterministic action batch. Record failures and supported corrections before
retrying. Report each row as passed, blocked, or not exercised; do not conflate
source tests, standalone Windows behavior, and an installer run.

| Gate | Combined check | Required result |
| --- | --- | --- |
| Discovery and full regression | Lint, dependency cycles, test discovery, production build, full Node suite and locked Rust workspace tests; rerun CI at the exact head | All expected lanes pass; any browser or tool workaround is documented without weakening security |
| Startup and readiness | Normal Home plus controlled missing-root, app module-load and first-render faults; inspect safe native setup-failure receipt and menu readiness coverage | Clear failed prerequisite, safe recovery text, bounded timing, no raw exception; healthy Home remains reachable |
| Case import | In the isolated Windows app, adopt public Steam Cover artwork and a Case company-logo candidate; exercise failed candidate validation/read and stale ownership via controlled fixtures | Only an adopted asset records apply success; failed/retired requests retain the previous image and cannot leak source values |
| Disc image jobs | Exercise representative auxiliary mark upload in Windows, with malformed input and an earlier accepted asset; run the full route fixture matrix | Read/validate/decode/apply or retirement as appropriate; failed replacement preserves the working image |
| File lifecycle and output | On one candidate, save disposable Disc and Case projects, reopen a project, export PNG, and exercise controlled malformed Open and Save/PNG failures | Existing typed codes are reused and report stage agrees with visible recovery; failed operations preserve accepted state/files |
| Local report | Check Help after successful and failed operations, including refresh; compare output to the allowlisted contract | Stable numeric IDs and bounded times; no URL, query, path, filename, exception, or project/asset bytes |

## December 8, 2026 closeout evidence

[PR #451](https://github.com/thelordofdino4/steam-backup-label-studio/pull/451)
merged at c3468e85e70dbda1271182c26db764f07de0c0a1. The final local source run
passed 3,247 Node tests and 351 Rust tests (two explicit ignores), lint, cycles,
build, documentation and discovery checks. All three [CI jobs](https://github.com/thelordofdino4/steam-backup-label-studio/actions/runs/48158476079)
passed at the PR head.

The Windows standalone candidate reached Home, exercised a live Case Cover
logo, accepted and rejected a Disc media mark without losing the accepted
image, saved Disc and Case, reopened a Disc, exported a 1423 x 1423 PNG, rejected
a malformed Open without replacing the current Disc, and showed safe Help
receipts. Earlier native receipts cover forced native setup/missing frontend root
and locked Save As/PNG destinations. The combined built-browser fixtures
controlled module-load and fatal render failures; those synthetic results are
not installed WebView2 evidence.

## Post-alpha installer handoff (#376)

After alpha, verify the selected Windows installer on a clean isolated Windows
machine: WebView2 provisioning, installed Home and native commands, core
save/reopen/export, safe diagnostics, close protection, and uninstall retention.
Document signing, update policy, artifact size and startup separately. The
unsigned test NSIS artifact was built and inspected only; it was not installed
or released. This does not block #379 or alpha. See
[#376](https://github.com/thelordofdino4/steam-backup-label-studio/issues/376).
