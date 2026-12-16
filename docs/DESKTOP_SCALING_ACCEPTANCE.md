# Desktop scaling and work-area acceptance

> Scope: Windows editor layout for #374. #382 owns final packaged-platform support. The SDD and text-editor contract retain ownership of physical output and inline editing.

## Windows layout targets

Design for 900 × 430 logical client pixels or more, including the smaller work areas below. Treat this as the desktop target. Use smaller effective WebView sizes for stress testing when Windows text enlargement reduces the available space. Keep the configured 1000 × 720 initial size and preferred 900 × 650 minimum when space permits. On constrained desktops, reduce only the dimensions that cannot fit. Do not change the user's DPI or text scaling.

The Windows adapter reads the current monitor's physical *work area* and measures the difference between the outer frame and client. That difference can change after the native menu attaches. For each axis it caps the preferred minimum and the normal client at the space remaining after chrome. It checks the initial window and changes to the work area, frame or DPI, including moves to monitors with negative origins. Ordinary moves within the same bounds are left alone. Maximized, minimized and fullscreen windows retain OS control. Recheck when restoring them. The editor and export continue to use their existing geometry owners.

| Display | Display scale | Logical screen before reservations | Example usable client height | Layout scenario |
| --- | --- | --- | --- | --- |
| 1920 × 1080 | 100% | 1920 × 1080 | 977 | Normal and maximized |
| 1920 × 1080 | 125% | 1536 × 864 | 761 | Normal and maximized |
| 1920 × 1080 | 150% | 1280 × 720 | 617 | Initial and restored fit |
| 1920 × 1080 | 175% | 1097 × 617 | 514 | Short desktop |
| 1920 × 1080 | 200% | 960 × 540 | 437 | Unverified target under [#541](https://github.com/thelordofdino4/steam-backup-label-studio/issues/541) |
| 1366 × 768 | 125% | 1093 × 614 | 511 | Short desktop |

Example heights subtract 48 logical pixels for the taskbar and 55 for the frame and menu. They illustrate the test budget. The code uses measured physical values. Individual taskbars, window decorations and enlarged text can change these numbers. Record the actual dimensions and client reachability, including any configuration outside the tested envelope.

## Display and text scale

Measure both. On Windows a 96 DPI monitor can host a WebView reporting
1.5 device pixels per CSS pixel when the independent system text size is
150%. The native frame must fit the physical work area. Use the actual
WebView client for layout checks and allow for integer CSS pixel rounding.
Keep system text enlargement enabled during the check. At a 630 x 280
effective client the preview can have just 77 px available below its
controls. Fit must keep the entire sheet visible, including in this stress
case. Use zoom for detail. This does not certify all editing workflows
below the desktop target.

## Automated coverage

- Rust tests exercise the work-area calculation for every row, negative origins, menu changes and returning to a larger work area.
- Mounted tests exercise Home Tab traversal, Disc and Case controls, zoom and Fit at 900 x 430, plus Home and sheet containment at 858 x 390 and 630 x 280. With a patterned 80 x 28 local Disc background, Fit can produce a long fractional value. The compact control uses a separate track row so its hit area is independent of the number of digits. Verify exact values after resize and blur, a single history entry, and matching project and decoded PNG outputs across resize and through Undo and Redo. A flat-color background can conceal offset drift. See the [offset units](PROJECT_FILE_SPEC.md#disc-background-coordinates) for legacy behavior.
- #400 already removed the transparent Artistic contrast selector. Retain its measured catalog width and #265 column packing. Do not hide Font or Paragraph values in narrow layouts. The catalog test starts at 319 logical ribbon pixels and checks selectable text and pinned controls. The Point-size popup trigger has a separate visible numeric field.
- No calculated or mounted result counts as a real Windows scale, independent text-size setting or monitor transition.

## Measured Windows results for #374

These results apply to the standalone Tauri builds from [`ce4dfcbc`](https://github.com/thelordofdino4/steam-backup-label-studio/commit/ce4dfcbc6ed4eb29349af447cc71c8301f89ae48). The links include the source revision, measurements and executable identities. The table above gives design budgets. Only the configurations and actions below have native evidence.

| Desktop and display scale | Physical work area | Cold client / WebView | Observed behavior |
| --- | --- | --- | --- |
| [1920 × 1080 at 100%, 125%, 150% and 175%, plus 1366 × 768 at 125%][modes] | 1920 × 1040 to 1920 × 1010, or 1366 × 718 | [Full measurements by scale][local] | Home keyboard traversal, Enter to Case, Cover containment, maximize and restore. On one 1080p display the frame and Cover stayed in bounds through 175% → 100% → 175%. |
| [1920 × 1080 at 175%][disc175] (168 DPI) | 1920 × 1010 | 1750 × 912 / 1001 × 522 | Cold and restored outer frame 1774 × 1010. Fitted Disc diameter 319.28 → 332.42 → 319.28 CSS px. This section passed before a later scale-selection step stopped the combined job. |
| [1600 × 1200 at 200%][disc200] (192 DPI) | 1600 × 984, temporarily reduced from 1600 × 1120 | 1574 × 874 / 787 × 437 | Cold and restored frame filled the reserved work area. Fitted Disc diameter 234 → 247 → 234 CSS px. This is a narrow stress test. |
| [3840 × 2160 at 200%][local] (192 DPI) | 3840 × 2064 | 2000 × 1401 / 1000 × 701 | Also exercised 900 × 650, 1000 × 720 and 1680 × 904 logical clients. Checked Project File, Game, Template, representative Disc and Case roles, narrow ribbon values, focus, drag, Save/Open and export. |

At 1080p/175% and 1600 × 1200/200%, Tab reached each Home action and Disc type in Template. Zoom changed from 100% to 112% and Fit restored the whole Disc. The maximized border extended 12 or 13 physical pixels past the work area under Windows control. The client and sheet remained visible. Project File → Export PNG produced six matching decoded 1423 × 1423 RGBA images across cold, maximized and restored states. The [export receipt][exports] includes the full digest, starting with `49df9e4fadef`.

On the 4K desktop, the fitted Scale value `0.8468595624558928` survived blur and resizing. A pointer click reached the center of the 222 px track and changed Scale to `1.05`. Decoded output matched after resizing and reopening at each placement. The post-click digest on this machine began with `4bfbbb7c580c`. The cause of the difference between environments is unknown. The comparison establishes resize stability within the tested sessions. Undo/Redo was checked separately in mounted tests.

[Independent text checks][text] included 100%, 110% and 150% text. With 96 DPI and 150% text, a 944 × 420 client exposed a 630 × 280 WebView. The complete Cover fit its 77 px stage. These observations do not certify every control at every text and display setting, a primary-checkout development runtime, or packaged platforms.

## Outstanding native evidence

- [#541](https://github.com/thelordofdino4/steam-backup-label-studio/issues/541) remains unverified. Require the active desktop to report 1920 × 1080 and the SBLS window to report 192 DPI together. Windows reduced the measured DPI to 144 or 168 in the [attempts][exports]. Neither a 200% selection nor a reserved work area establishes the combination.
- [#540](https://github.com/thelordofdino4/steam-backup-label-studio/issues/540) remains unverified. Move the same open window between two physical monitors of different scales and back. A single-display DPI change exercises only part of that path.

Both checks remain required under [#355](https://github.com/thelordofdino4/steam-backup-label-studio/issues/355). Broader accessibility, Linux and macOS checks remain with #375, #333 and #334.

[local]: https://github.com/thelordofdino4/steam-backup-label-studio/issues/374#issuecomment-7745816502
[exports]: https://github.com/thelordofdino4/steam-backup-label-studio/issues/374#issuecomment-7747803244
[modes]: https://github.com/thelordofdino4/steam-backup-label-studio/actions/runs/49616352303/job/152799256828
[disc175]: https://github.com/thelordofdino4/steam-backup-label-studio/actions/runs/49630128219/job/152848623462
[disc200]: https://github.com/thelordofdino4/steam-backup-label-studio/actions/runs/49631343674/job/152852962888
[text]: https://github.com/thelordofdino4/steam-backup-label-studio/actions/runs/49614563014/job/152792797913

## How to record additional native checks

Use the [navigation guide](SOFTWARE_NAVIGATION.md) and [native test policy](TEXT_EDITOR_SMOKE_AUTOMATION.md). Record exact executable and revision, Windows version, work area, display and independent text scales, physical client and WebView dimensions. Verify cold open, configured minimum, default, large, maximized and restored states. A deliberately reserved work area on a disposable runner checks constrained window behavior only at that runner's actual DPI.

Check all Project, Game, Template and role controls with Tab, Shift+Tab and scrolling. Include sticky Case tabs, the second screenshot, both spine modes, long options in the context ribbon, native pickers, Done and Delete. Confirm that zoom, Fit and keyboard navigation do not change export dimensions or artwork. Repeat on a second physical monitor with a different scale in both directions, then repeat with enlarged Windows text. Record combinations not exercised as unverified. Scope the evidence to the actual build and configuration in the [#374 results](https://github.com/thelordofdino4/steam-backup-label-studio/issues/374). Keep the broader accessibility, Linux and macOS gates with #375, #333 and #334.
