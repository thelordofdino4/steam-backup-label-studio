
## #375 isolated Windows keyboard audit

Use the Windows standalone from TESTED_COMMIT on a disposable hosted VM. Verify exe path, original HWND, owner and focused controls before typing in dialogs. Tab through Home and Project File, then the active sidebar and preview. Use Shift+F10 for the preview menu, Escape to dismiss, Enter on Add text, Tab into formatting, Shift+Tab back and Done to return to the preview. Inspect native UI Automation focus separately from speech output. Use only synthetic projects, local screenshot fixtures and a temporary output path. Run independent Disc, Case and picker scenarios with separate app sessions. Stop an affected scenario on a failed expectation and diagnose before retrying.
