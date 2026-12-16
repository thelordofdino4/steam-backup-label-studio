
## #375 isolated Windows keyboard audit

Use the Windows standalone from TESTED_COMMIT on a disposable hosted VM. Verify exe path, original HWND, owner and focused controls before typing in dialogs. Tab through Home and Project File, then the active sidebar and preview. Use Shift+F10 for the preview menu, Escape to dismiss, Enter on Add text, Tab into formatting, Shift+Tab back and Done to return to the preview. Inspect native UI Automation focus separately from speech output. Use only synthetic projects, local screenshot fixtures and a temporary output path. Run independent Disc, Case and picker scenarios with separate app sessions. Stop an affected scenario on a failed expectation and diagnose before retrying.

### #375 Windows picker at increased text size

On `a42e2284` the [100% run](https://github.com/thelordofdino4/steam-backup-label-studio/actions/runs/49693675685/job/153073457171) passed. At [150% Windows text](https://github.com/thelordofdino4/steam-backup-label-studio/actions/runs/49693675685/job/153073457467) the two editors completed keyboard Save, Open and matched PNGs. The first candidate had focus, but its 279 × 380 CSS px card started at y=125 in a 667 × 438 WebView. The action at its foot was outside the view. The grid assumed a fixed header height and the picker prevented focus scrolling. Keep the same two images and Windows factor. Fit the grid to its real header, use side-by-side image and copy on short screens, reveal the focused card in the grid and check both its edges and action. A target center hit alone was insufficient.

### #375 Mounted test isolation

The first Home heading timed out when the keyboard and existing modal suites started their two Vite servers concurrently. Later pages and the picker checks passed. The servers shared the default optimizer cache despite different Vite configurations. Isolate this suite in a fresh Vite cache, prebundle React following the Disc mounted fixture and check both suites together before using their results. This failure occurred in a mounted test, outside the Tauri window.

### #375 One visible candidate at normal text size

A separate mounted stress case left one visible card in the same grid. At 1000 × 669 its 16:9 preview filled the row. The action ended at y=709 below the grid bottom at y=621. At 1000 × 720 the same action was also clipped. The earlier two-card check could not expose this width effect. Bound the thumbnail by viewport height, keep the image fit and metadata, and check one and two results at both heights plus the short Windows layout. In native verification use one local file for the single-result control.

### #375 Native File menu observation

The [150% hosted check](https://github.com/thelordofdino4/steam-backup-label-studio/actions/runs/49695534826/job/153079709189) completed editing, both PNG comparisons and picker focus. Windows Application Driver accepted F10, but the UI Automation focus walk found no owned menu item. Queries to the embedded WebView then stalled. This does not show which menu was highlighted. During the OS menu loop, verify the foreground HWND, read the Windows GUI thread menu flags and highlighted File and New Disc Project items, and send the documented keyboard commands through the attached driver. Dismiss before checking restored WebView focus. In a second activation require a fresh Disc editor after Enter.

### #375 Native File activation on a fresh session

On [ca9895bf, 150% text](https://github.com/thelordofdino4/steam-backup-label-studio/actions/runs/49697136197/job/153085107676), Windows menu flags confirmed File and then New Disc Project, and two Escapes restored the original Home button. On the second open Windows Application Driver returned HTTP 500 to the request for Enter. Windows still showed New Disc Project highlighted. This is an unconfirmed activation, with no evidence of a rejected app command. Avoid reacquiring input while the menu loop owns it. Use a fresh app session with no preceding menu cycle, start on Load Project so ordinary Enter cannot create a Disc, send F10, Down and Return as one keyboard sequence through the same verified HWND session and check for an actual Disc editor after the menu exits.
