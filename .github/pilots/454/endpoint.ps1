param([int]$AppPid, [int]$Port)
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:PILOT_HOST_TYPE -ne 'github-hosted') { throw 'Hosted CI only' }
$rows = @(Get-NetTCPConnection -State Listen -LocalPort $Port)
if (!$rows -or @($rows | Where-Object { $_.LocalAddress -notin '127.0.0.1','::1' }).Count) { throw 'Expected only a loopback listener.' }
$ids = @($rows.OwningProcess | Sort-Object -Unique)
if ($ids.Count -ne 1) { throw 'Expected one listener owner.' }
$owner = Get-CimInstance Win32_Process -Filter ("ProcessId=" + $ids[0])
if ($owner.Name -ne 'msedgewebview2.exe') { throw 'Endpoint is not an embedded WebView2 runtime.' }
for ($i=0; $i -lt 12 -and $owner; $i++) {
  if ($owner.ProcessId -eq $AppPid) { Write-Output 'Loopback listener belongs to the standalone app WebView2 process tree.'; exit 0 }
  $owner = Get-CimInstance Win32_Process -Filter ("ProcessId=" + $owner.ParentProcessId)
}
throw 'The listening WebView2 process is not associated with the tested app.'
