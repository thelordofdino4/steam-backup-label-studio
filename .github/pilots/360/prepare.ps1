$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:PILOT_HOST_TYPE -ne 'github-hosted') { throw 'Hosted CI only' }
foreach ($root in @('HKLM:', 'HKCU:')) {
  foreach ($subkey in @('SOFTWARE\Policies\Microsoft\Edge','SOFTWARE\Policies\Microsoft\Edge\WebView2')) {
    $policy = Get-ItemProperty -LiteralPath (Join-Path $root $subkey) -ErrorAction SilentlyContinue
    if ($null -ne $policy -and ($policy.RemoteDebuggingAllowed -eq 0 -or $policy.DeveloperToolsAvailability -eq 2)) {
      throw 'Managed browser policy prohibits this WebDriver session.'
    }
  }
}
$installation = Join-Path ${env:ProgramFiles(x86)} 'Microsoft/EdgeWebView/Application'
$runtime = Get-ChildItem $installation -Filter msedgewebview2.exe -Recurse | Sort-Object { [version]$_.VersionInfo.ProductVersion } -Descending | Select-Object -First 1
if (-not $runtime) { throw 'Installed WebView2 not found' }
$v = [version]$runtime.VersionInfo.ProductVersion
$driver = Get-Command msedgedriver.exe -ErrorAction SilentlyContinue
if ($driver) { $driverVersion = [version]([regex]::Match((& $driver.Source --version), '\d+\.\d+\.\d+\.\d+').Value) }
if (-not $driver -or $driverVersion.ToString(3) -ne $v.ToString(3)) {
  $toolsDir = Join-Path $env:RUNNER_TEMP 'case360-driver'
  $null = New-Item -ItemType Directory $toolsDir
  $archive = Join-Path $toolsDir 'driver.zip'
  Invoke-WebRequest "https://msedgedriver.microsoft.com/$v/edgedriver_win64.zip" -OutFile $archive
  Expand-Archive $archive $toolsDir
  $driverPath = Join-Path $toolsDir 'msedgedriver.exe'
} else { $driverPath = $driver.Source }
$versionLine = & $driverPath --version
if ($versionLine -notmatch [regex]::Escape($v.ToString(3) + '.')) { throw 'WebView2 and EdgeDriver versions differ' }
Write-Host "WebView2 $v; $versionLine"
"EDGE_DRIVER=$driverPath" >> $env:GITHUB_ENV
$wpf = Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319/WPF'
$csc = Join-Path (Split-Path $wpf) 'csc.exe'
$picker = Join-Path $env:RUNNER_TEMP 'case360-picker.exe'
& $csc /nologo /target:exe "/out:$picker" "/reference:$wpf/UIAutomationClient.dll" "/reference:$wpf/UIAutomationTypes.dll" "/reference:$wpf/WindowsBase.dll" (Join-Path $PSScriptRoot 'Picker.cs')
if ($LASTEXITCODE) { exit $LASTEXITCODE }
"PICKER_HELPER=$picker" >> $env:GITHUB_ENV
$probe = Join-Path $env:RUNNER_TEMP 'termination360-window.exe'
& $csc /nologo /target:exe "/out:$probe" "/reference:$wpf/UIAutomationClient.dll" "/reference:$wpf/UIAutomationTypes.dll" "/reference:$wpf/WindowsBase.dll" /reference:System.Web.Extensions.dll (Join-Path $PSScriptRoot 'WindowProbe.cs')
if ($LASTEXITCODE) { exit $LASTEXITCODE }
"WINDOW_PROBE=$probe" >> $env:GITHUB_ENV
$nativeDriver = Join-Path ${env:ProgramFiles(x86)} 'Windows Application Driver/WinAppDriver.exe'
if (Test-Path -LiteralPath $nativeDriver) { "NATIVE_KEYS_DRIVER=$nativeDriver" >> $env:GITHUB_ENV }
