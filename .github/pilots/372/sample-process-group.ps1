param([int]$AppProcessId, [string]$Executable, [string]$Evidence)
$ErrorActionPreference = 'Stop'
if ($env:PILOT_HOST_TYPE -ne 'github-hosted' -or $env:GITHUB_ACTIONS -ne 'true') { throw 'Hosted runner required' }
$expected = (Resolve-Path -LiteralPath $Executable).Path
$root = Get-CimInstance Win32_Process -Filter "ProcessId = $AppProcessId"
if ($root.ExecutablePath -ine $expected) { throw 'Unexpected standalone process' }
$clock = [Diagnostics.Stopwatch]::StartNew()
$samples = [Collections.Generic.List[object]]::new()
$misses = 0
while ($clock.Elapsed.TotalMinutes -lt 12 -and !(Test-Path -LiteralPath (Join-Path $Evidence 'finish-sampling'))) {
  $begin = $clock.ElapsedMilliseconds
  $rows = @(Get-CimInstance Win32_Process -Filter "ProcessId = $AppProcessId OR Name = 'msedgewebview2.exe'")
  $owner = @($rows | Where-Object { $_.ProcessId -eq $AppProcessId })
  if ($owner.Count -ne 1 -or $owner[0].ExecutablePath -ine $expected -or $owner[0].CreationDate -ne $root.CreationDate) { break }
  $members = @{}
  $members[[int]$AppProcessId] = $owner[0]
  do {
    $count = $members.Count
    foreach ($row in $rows) {
      $parent = $members[[int]$row.ParentProcessId]
      if ($parent -and $row.Name -eq 'msedgewebview2.exe' -and $row.CreationDate -ge $parent.CreationDate) {
        $members[[int]$row.ProcessId] = $row
      }
    }
  } while ($members.Count -gt $count)
  if ($members.Count -gt 1) {
    $samples.Add([pscustomobject]@{ startMs=$begin; endMs=$clock.ElapsedMilliseconds; processes=$members.Count; privateBytes=[long](($members.Values | Measure-Object PrivatePageCount -Sum).Sum) })
  } else { $misses++ }
  if ($samples.Count -eq 1) { [IO.File]::WriteAllText((Join-Path $Evidence 'sampling-ready'), 'ready') }
  Start-Sleep -Milliseconds 500
}
[pscustomobject]@{ complete=$samples.Count; noWebViewGroup=$misses; samples=$samples.ToArray() } | ConvertTo-Json -Depth 4 | Set-Content -Encoding utf8 (Join-Path $Evidence 'process-group.json')
