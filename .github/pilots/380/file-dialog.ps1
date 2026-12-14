param([string]$Exe,[string]$Title,[string]$File,[string]$Folder)
$ErrorActionPreference='Stop'
if ($Title -notin @('Open','Save As')) {throw 'Expected disposable file dialog'}
$full=(Resolve-Path $Exe).Path
$path=[IO.Path]::GetFullPath($File)
if ([IO.Path]::GetDirectoryName($path) -ne (Resolve-Path $Folder).Path -or [IO.Path]::GetExtension($path) -notin @('.sbls','.png','.json')){throw 'Unexpected fixture destination'}
if ($Title -eq 'Save As' -and (Test-Path -LiteralPath $path)) {throw 'A fresh output is required'}
if ($Title -eq 'Open' -and !(Test-Path -LiteralPath $path)) {throw 'Fixture missing'}
$apps=@(Get-Process -Name app -ErrorAction SilentlyContinue | Where-Object {$_.Path -eq $full -and $_.MainWindowHandle -ne 0})
if ($apps.Count -ne 1) {throw 'Missing exact test window'}
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -TypeDefinition @'
using System;using System.Runtime.InteropServices;
public static class File380 {
 [DllImport("user32")] public static extern IntPtr GetLastActivePopup(IntPtr h);
 [DllImport("user32")] public static extern IntPtr GetWindow(IntPtr h,uint cmd);
 [DllImport("user32")] public static extern bool IsWindowEnabled(IntPtr h);
}
'@
$main=$apps[0].MainWindowHandle
$end=[datetime]::UtcNow.AddSeconds(12)
do {
 $h=[File380]::GetLastActivePopup($main)
 if ($h -ne $main -and [File380]::GetWindow($h,4) -eq $main -and ![File380]::IsWindowEnabled($main)) {
   $root=[Windows.Automation.AutomationElement]::FromHandle($h)
   if ($root.Current.Name -eq $Title -and $root.Current.ProcessId -eq $apps[0].Id) {break}
 }
 Start-Sleep -Milliseconds 180
} while([datetime]::UtcNow -lt $end)
if (!$root -or $root.Current.Name -ne $Title -or $root.Current.ProcessId -ne $apps[0].Id -or [File380]::GetWindow($h,4) -ne $main) {throw 'Exact owned dialog not verified'}
$ae=[Windows.Automation.AutomationElement]
$scope=[Windows.Automation.TreeScope]::Descendants
$editCond=[Windows.Automation.PropertyCondition]::new($ae::ControlTypeProperty,[Windows.Automation.ControlType]::Edit)
$edits=@($root.FindAll($scope,$editCond) | Where-Object { $_.Current.Name.TrimEnd(':') -eq 'File name' })
if ($edits.Count -ne 1) {throw 'No unique native File name edit'}
$vp=$edits[0].GetCurrentPattern([Windows.Automation.ValuePattern]::Pattern)
$vp.SetValue($path)
if ($vp.Current.Value -ne $path) {throw 'Unexpected file name'}
$btnCond=[Windows.Automation.PropertyCondition]::new($ae::AutomationIdProperty,'1')
$button=$root.FindFirst($scope,$btnCond)
if (!$button -or $button.Current.Name.Replace('&','') -ne $(if ($Title -eq 'Open') {'Open'} else {'Save'})){throw 'Expected confirmation button missing'}
$button.GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke()
Write-Output ('Verified owned '+$Title+' dialog and disposable filename')
