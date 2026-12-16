param([Int64]$AppWindow,[int]$MenuOwner=0)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
$focusElement = [System.Windows.Automation.AutomationElement]::FocusedElement
$walker = [System.Windows.Automation.TreeWalker]::RawViewWalker
$chain = @()
$current = $focusElement
$owned = $false
for ($level = 0; $null -ne $current -and $level -lt 90; $level++) {
  if ($current.Current.NativeWindowHandle -eq $AppWindow) { $owned = $true; break }
  $chain += [PSCustomObject]@{role=$current.Current.ControlType.ProgrammaticName;name=$current.Current.Name}
  $current = $walker.GetParent($current)
}
if ($MenuOwner -gt 0 -and $focusElement.Current.ControlType.ProgrammaticName -eq 'ControlType.MenuItem' -and $focusElement.Current.ProcessId -eq $MenuOwner) { $owned=$true }
if ($owned) {
  [PSCustomObject]@{owned=$true;pid=$focusElement.Current.ProcessId;name=$focusElement.Current.Name;role=$focusElement.Current.ControlType.ProgrammaticName;focus=$focusElement.Current.HasKeyboardFocus;ancestry=@($chain | Select-Object -Skip 1 | Where-Object { $_.name } | Select-Object -First 12)} | ConvertTo-Json -Depth 6 -Compress
} else { '{"owned":false}' }
