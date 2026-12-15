# Desktop scaling and work-area acceptance

> Scope: Windows editor layout for #374. #382 owns final packaged-platform support. The SDD and text-editor contract retain ownership of physical output and inline editing.

## Windows layout targets

Design for 900 × 430 logical client pixels or more, including the smaller work areas below. Treat this as the desktop target. Use smaller effective WebView sizes for stress testing when Windows text enlargement reduces the available space. Keep the configured 1000 × 720 initial size and preferred 900 × 650 minimum when space permits. On constrained desktops, reduce only the dimensions that cannot fit. Do not change the user's DPI or text scaling.

The Windows adapter reads the current monitor's physical *work area* and measures the difference between the outer frame and client. That difference can change after the native menu attaches. For each axis it caps the preferred minimum and the normal client at the space remaining after chrome. It checks the initial window and changes to the work area, frame or DPI, including moves to monitors with negative origins. Ordinary moves within the same bounds are left alone. Maximized, minimized and fullscreen windows retain OS control. Recheck when restoring them. The editor and export continue to use their existing geometry owners.

| Display | Display scale | Logical screen before reservations | Example usable client height | Evidence to collect |
| --- | --- | --- | --- | --- |
| 1920 × 1080 | 100% | 1920 × 1080 | 977 | Normal and maximized |
| 1920 × 1080 | 125% | 1536 × 864 | 761 | Normal and maximized |
| 1920 × 1080 | 150% | 1280 × 720 | 617 | Initial and restored fit |
| 1920 × 1080 | 175% | 1097 × 617 | 514 | Short desktop |
| 1920 × 1080 | 200% | 960 × 540 | 437 | Short and narrow desktop |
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

## Native acceptance record

Use the [navigation guide](SOFTWARE_NAVIGATION.md) and [native test policy](TEXT_EDITOR_SMOKE_AUTOMATION.md). Record exact executable and revision, Windows version, work area, display and independent text scales, physical client and WebView dimensions. Verify cold open, configured minimum, default, large, maximized and restored states. A deliberately reserved work area on a disposable runner checks constrained window behavior only at that runner's actual DPI.

Check all Project, Game, Template and role controls with Tab, Shift+Tab and scrolling. Include sticky Case tabs, the second screenshot, both spine modes, long options in the context ribbon, native pickers, Done and Delete. Confirm that zoom, Fit and keyboard navigation do not change export dimensions or artwork. Repeat on a second physical monitor with a different scale in both directions, then repeat with enlarged Windows text. Record combinations not exercised as unverified. Scope the evidence to the actual build and configuration in the [#374 results](https://github.com/thelordofdino4/steam-backup-label-studio/issues/374). Keep the broader accessibility, Linux and macOS gates with #375, #333 and #334.
