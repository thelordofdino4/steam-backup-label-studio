param([Int64]$AppWindow)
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
if ($owned) {
  [PSCustomObject]@{owned=$true;name=$focusElement.Current.Name;role=$focusElement.Current.ControlType.ProgrammaticName;focus=$focusElement.Current.HasKeyboardFocus;ancestry=@($chain | Select-Object -Skip 1 | Where-Object { $_.name } | Select-Object -First 12)} | ConvertTo-Json -Depth 6 -Compress
} else { '{"owned":false}' }
