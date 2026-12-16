$ErrorActionPreference='Stop'
if($env:GITHUB_ACTIONS -ne 'true' -or $env:PILOT_HOST_TYPE -ne 'github-hosted' -or $env:RUNNER_OS -ne 'Windows'){throw 'Hosted Windows only'}
[void][Windows.UI.ViewManagement.UISettings,Windows.UI.ViewManagement,ContentType=WindowsRuntime]
$ui=[Windows.UI.ViewManagement.UISettings]::new()
"Windows text factor $($ui.TextScaleFactor)"
$ErrorActionPreference='Stop';foreach($f in @('AGENTS.md','README.md','docs/README.md','docs/PRD.md','docs/SOFTWARE_DESIGN_DOCUMENT.md','docs/TEXT_EDITOR_CONTRACT.md','docs/TEXT_EDITOR_SMOKE_AUTOMATION.md','docs/REPO_ARCHITECTURE_INVENTORY.md','docs/PROJECT_FILE_SPEC.md','docs/SOFTWARE_NAVIGATION.md')){if(!(Get-Content -Encoding utf8 -Raw $f)){throw "Missing $f"}};foreach($f in @('docs/IMAGE_CANDIDATE_EVIDENCE.md','docs/CSS_STYLE_OWNERSHIP.md','docs/EDITOR_NAVIGATION_AND_CONTROL_OWNERSHIP.md','docs/DESKTOP_ACCESSIBILITY_ACCEPTANCE.md','docs/MANUAL_SMOKE_CHECKLISTS.md')){if(!(Get-Content -Encoding utf8 -Raw $f)){throw "Missing $f"}};
if($ui.TextScaleFactor -ne 1){throw 'Unexpected starting text size'}
try {
 if ($env:TEXT_FACTOR -eq '150'){ & "$PSScriptRoot/text.ps1" 150 }
 if ([Windows.UI.ViewManagement.UISettings]::new().TextScaleFactor -ne [int]$env:TEXT_FACTOR/100){throw 'Unexpected factor'}
 New-Item -ItemType Directory -Path (Join-Path $env:RUNNER_TEMP 'evidence') |Out-Null
 if ((git rev-parse HEAD) -ne $env:TESTED_COMMIT) {throw 'Unverified checkout'}
 $env:WEBVIEW2_USER_DATA_FOLDER = Join-Path $env:RUNNER_TEMP 'picker-profile'
 $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = '--remote-debugging-port=9333'
 $out=Join-Path $env:RUNNER_TEMP 'picker.log'
 $err=Join-Path $env:RUNNER_TEMP 'picker-err.log'
 $start=Start-Process -FilePath (Get-Command npm.cmd).Source -ArgumentList @('run','tauri','dev') -WindowStyle Hidden -PassThru -RedirectStandardOutput $out -RedirectStandardError $err
 $deadline=(Get-Date).AddMinutes(21)
 $exe=Join-Path (Get-Location) 'src-tauri\target\debug\app.exe'
 do {
   Start-Sleep -Seconds 4
   $running=@(Get-Process -Name app -ErrorAction SilentlyContinue | Where-Object {$_.Path -eq $exe -and $_.MainWindowHandle -ne 0})
   if ($start.HasExited -or (Get-Date) -gt $deadline) {
     Get-Content $out -Tail 12
     Get-Content $err -Tail 25
     throw 'Development launch did not yield an identifiable app'
   }
 }while(!$running.Count)
 if ($running.Count -ne 1){throw 'Need one app'}
 $env:EXPECTED_PID="$($running[0].Id)"
 "Verified npm run tauri dev child $env:EXPECTED_PID"
 Get-Content $out -Head 14
 Get-Content $err -Tail 4
 Start-Sleep -Seconds 6
 node "$PSScriptRoot/probe.mjs" $env:SCENARIO
 if($LASTEXITCODE){throw 'Picker observation stopped'}
} finally {
 if ($env:TEXT_FACTOR -eq '150') { & "$PSScriptRoot/text.ps1" 100 }
}
