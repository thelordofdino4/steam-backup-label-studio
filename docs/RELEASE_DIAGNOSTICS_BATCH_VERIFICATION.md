# Release diagnostics batch verification (#379)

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
| Installer coordination (#376) | On an isolated clean Windows installation, run the chosen packaged artifact and verify Home, core workflows, failure reporting, close protection and uninstall retention | Record artifact/signing and installed behavior separately; standalone build or automated browser screenshots do not satisfy this row |

The installer row requires a suitable clean test environment and coordination
with [#376](https://github.com/thelordofdino4/steam-backup-label-studio/issues/376).
Platform, signing, updater, and WebView2 policy decisions are owned there. No
release deployment is implied by this matrix.
