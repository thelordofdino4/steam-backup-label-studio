
## #375 isolated Windows keyboard audit

Use the Windows standalone from TESTED_COMMIT on a disposable hosted VM. Verify exe path, original HWND, owner and focused controls before typing in dialogs. Tab through Home and Project File, then the active sidebar and preview. Use Shift+F10 for the preview menu, Escape to dismiss, Enter on Add text, Tab into formatting, Shift+Tab back and Done to return to the preview. Inspect native UI Automation focus separately from speech output. Use only synthetic projects, local screenshot fixtures and a temporary output path. Run independent Disc, Case and picker scenarios with separate app sessions. Stop an affected scenario on a failed expectation and diagnose before retrying.

### #375 Windows picker at increased text size

On `a42e2284` the [100% run](https://github.com/thelordofdino4/steam-backup-label-studio/actions/runs/49693675685/job/153073457171) passed. At [150% Windows text](https://github.com/thelordofdino4/steam-backup-label-studio/actions/runs/49693675685/job/153073457467) the two editors completed keyboard Save, Open and matched PNGs. The first candidate had focus, but its 279 × 380 CSS px card started at y=125 in a 667 × 438 WebView. The action at its foot was outside the view. The grid assumed a fixed header height and the picker prevented focus scrolling. Keep the same two images and Windows factor. Fit the grid to its real header, use side-by-side image and copy on short screens, reveal the focused card in the grid and check both its edges and action. A target center hit alone was insufficient.

### #375 Mounted test isolation

The first Home heading timed out when the keyboard and existing modal suites started their two Vite servers concurrently. Later pages and the picker checks passed. The servers shared the default optimizer cache despite different Vite configurations. Isolate this suite in a fresh Vite cache, prebundle React following the Disc mounted fixture and check both suites together before using their results. This failure occurred in a mounted test, outside the Tauri window.
