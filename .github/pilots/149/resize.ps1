param([long]$Hwnd,[int]$ExpectedPid,[double]$DeltaW,[double]$DeltaH)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
$window = [Windows.Automation.AutomationElement]::FromHandle([IntPtr]$Hwnd)
if ($window.Current.ProcessId -ne $ExpectedPid) { throw 'Unexpected standalone window' }
$transform = $window.GetCurrentPattern([Windows.Automation.TransformPattern]::Pattern)
if (-not $transform.Current.CanResize) { throw 'The window does not expose resizing through UI Automation' }
$bounds = $window.Current.BoundingRectangle
$transform.Resize($bounds.Width + $DeltaW, $bounds.Height + $DeltaH)
