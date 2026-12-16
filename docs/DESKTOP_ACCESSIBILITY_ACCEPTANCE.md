# Desktop accessibility acceptance

[Issue #375](https://github.com/thelordofdino4/steam-backup-label-studio/issues/375) covers the following desktop workflows. The [PR evidence](https://github.com/thelordofdino4/steam-backup-label-studio/pull/542) records the candidate, build identity, job links, observed results and any remaining gaps. A row below defines what to exercise. It does not imply a pass on a new build.

## Checks by workflow

Use the keyboard from Home. Check the focused control against the scrollport and sticky UI, confirm its name, role and state, and retain the previous focus target when dismissing a temporary surface. Use synthetic content and disposable output paths. Read [Software Navigation](SOFTWARE_NAVIGATION.md) before each attempt.

| Surface | Keyboard route and evidence to retain |
| --- | --- |
| Home | Tab through Load Project, New Disc and New Case Insert. Verify visible focus, Enter activation and available Windows accessibility information. Stress a long translation-length card description. |
| Disc | Tab through Project File and Layout Presets. Open preset naming, Escape back to its button. Reach the sheet and Design Check. Read warning count and Review, Note or OK status as text. Scroll through the list and return to its toggle. |
| Case | Reach the active Front tab. Arrows select Back and Spine. Verify one selected tab, bold label and bottom rule, with a separate focus ring. Tab to Mirror, toggle once with Space and inspect its pressed state. Return to Front with Home. Reach the developer logo checkbox below the sticky tabs. |
| Preview menu and text | On both sheets use Shift+F10. Dismiss with Escape and check focus. Reopen, activate Add text, type, select all, Tab to the formatting categories, Shift+Tab back with the selection intact. Choose Artistic with Space. Verify exactly one pressed and underlined category. Finish via Done and check keyboard focus on the preview. |
| Project replacement | From an edited Disc request a Case project. Check Save initially, reverse wrap to Cancel, forward wrap to Save, Escape and focus on the original action without replacing the project. |
| Screenshot candidates | Open a synthetic project with a long game title. Discover two real local PNGs from Background Image. Check initial focus, Tab wrap in both directions, Escape and explicit Close returning to the opener with the existing image unchanged. Select the second item. Reopen and verify the current item, visible selected text and focused button. Check the action against the scrollport with one candidate too. |
| Files and export | Use Project File, native filename input and the preflight when present. Save a long filename, export, return Home, open the saved package and export again. Compare decoded dimensions and RGBA, separately per editor and run. |

## Product checks

The desktop reference points are [text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html), [non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) and [target size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html). Apply 4.5:1 to ordinary text, 3:1 to large text and essential control or focus cues. Use a 24 × 24 CSS px desktop hit target or equivalent spacing or associated label. Measure the hit region including borders. Smaller glyphs, badges and slider thumbs can be inside a larger interactive target. Check keyboard operation as well.

Sampled Chromium colors under the light OS preference, using sRGB relative luminance and (lighter + 0.05) / (darker + 0.05). The mounted suite also checks dark Case navigation. Values below use the actual adjacent opaque surfaces.

| Text or cue | Foreground / background | Ratio |
| --- | --- | ---: |
| Focused Home card description | #d1d5db / #1e2430 | 10.55 |
| Disc and Case sidebar title | #f3f4f6 / #101218 | 17.01 |
| Project File focus ring | #93c5fd / #141720 | 9.93 |
| Preset title | #f4f7fa / #17212b | 15.15 |
| Name field boundary against dialog | #8495aa / #17212b | 5.32 |
| Discard label | #ffffff / #ad3341 | 6.31 |
| Focused Add text menu command | #f1f5f9 / #25464c | 9.31 |
| Active category text and focus ring | #ffffff and #93c5fd / #1d4ed8 | 6.70 and 3.72 |
| Design Check Review badge | #111827 / #f59e0b | 8.26 |

Before correction the sidebar heading measured 1.07:1, dialog heading 1.23:1, Discard text 1.13:1 and the field boundary against the dialog 1.58:1. Inactive controls, decorative treatments, authored artwork and output text are outside this chrome sample. Native file dialogs and system menus use OS rendering. Ratios for them are unmeasured. This audit makes no blanket WCAG, screen-reader, localization, mobile or touch claim.

## Evidence boundaries

- The mounted suite in [desktopAccessibility.integration.test.mjs](../src/components/testing/desktopAccessibility.integration.test.mjs) exercises the keyboard and computed styles, including 787 × 437 and 900 × 430 CSS px layouts. It uses long synthetic text for length pressure. Inspect each label's own width since an outer disclosure can clip content without increasing sidebar width.
- With reduced motion, disclosure transforms stop transitioning, notifications omit entrance and fade effects, the candidate strip and hover highlight stop animating, and guided setup uses a steady highlight. The notification owner keeps its normal timeout. The typing caret remains a caret. Inspect OS-level behavior separately from CSS preference simulation.
- Keep Windows text size separate from display scale and viewport size. Native receipts should identify the executable, OS text factor and WebView, and distinguish keyboard input, Windows UI Automation observations, screen-reader output and audio. See [desktop scaling](DESKTOP_SCALING_ACCEPTANCE.md) for the display matrix and separate #540 and #541 gaps.
- Reuse the matching focused evidence for [Space ownership](https://github.com/thelordofdino4/steam-backup-label-studio/issues/298#issuecomment-7684462120), [ribbon categories](https://github.com/thelordofdino4/steam-backup-label-studio/issues/299#issuecomment-7684691416), [picker focus and fallback](https://github.com/thelordofdino4/steam-backup-label-studio/issues/309#issuecomment-7684960849) and [display scaling](https://github.com/thelordofdino4/steam-backup-label-studio/issues/374#issuecomment-7754951085). Those receipts describe their own revisions.
