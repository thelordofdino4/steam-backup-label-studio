param([ValidateSet(100,110,150)][int]$Target)
$ErrorActionPreference='Stop'
if($env:GITHUB_ACTIONS -ne 'true' -or $env:PILOT_HOST_TYPE -ne 'github-hosted' -or $env:RUNNER_OS -ne 'Windows'){throw 'Hosted Windows only'}
[void][Windows.UI.ViewManagement.UISettings,Windows.UI.ViewManagement,ContentType=WindowsRuntime]
$ui=[Windows.UI.ViewManagement.UISettings]::new()
"Windows text factor $($ui.TextScaleFactor)"
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
$auto=[System.Windows.Automation.AutomationElement]
$child=[System.Windows.Automation.TreeScope]::Children
$desc=[System.Windows.Automation.TreeScope]::Descendants
$all=[System.Windows.Automation.Condition]::TrueCondition

foreach($doc in @('AGENTS.md','README.md','docs/README.md','docs/SOFTWARE_NAVIGATION.md','docs/TEXT_EDITOR_SMOKE_AUTOMATION.md')){if(!(Get-Content $doc -Raw)){throw "Missing $doc"}}
if($ui.TextScaleFactor -eq ($Target/100)){ "Text already $Target%";return }
Start-Process -FilePath 'ms-settings:easeofaccess-display' -WindowStyle Hidden
Start-Sleep -Seconds 5
$windows=@($auto::RootElement.FindAll($child,$all) | Where-Object {$_.Current.Name -eq 'Settings' -and $_.Current.ClassName -in @('ApplicationFrameWindow','Windows.UI.Core.CoreWindow')})
if($windows.Count -ne 1){throw 'Need a unique Settings window'}
$w=$windows[0]
$controls=$w.FindAll($desc,$all)
foreach($c in $controls){
 if($c.Current.ControlType.ProgrammaticName -eq 'ControlType.ComboBox'){
  "Available display control $($c.Current.Name) id=$($c.Current.AutomationId) enabled=$($c.Current.IsEnabled)"
 }
}
if($Target -eq 110) {
 $scale=@($controls | Where-Object {$_.Current.AutomationId -eq 'SystemSettings_Accessibility_Display_Scaling_ItemSizeOverride_ComboBox'})
 if($scale.Count -eq 1 -and $scale[0].Current.IsEnabled){
   try {
    $expand=$scale[0].GetCurrentPattern([System.Windows.Automation.ExpandCollapsePattern]::Pattern)
    $expand.Expand()
    Start-Sleep -Milliseconds 500
    $options=$w.FindAll($desc,$all) | Where-Object {$_.Current.ControlType.ProgrammaticName -in @('ControlType.ListItem','ControlType.Text') -and $_.Current.Name -match '^[0-9]+%'}
    foreach($o in $options){ "Offered scale $($o.Current.Name)" }
    $expand.Collapse()
   } catch { "No readable display-scale list" }
 }
}
function Find-TextControl([string]$id){
 $match=@($w.FindAll($desc,$all) | Where-Object {$_.Current.AutomationId -eq "SystemSettings_EaseOfAccess_Experience_TextScalingDesktop_$id"})
 if($match.Count -ne 1){throw "Expected a unique TextScalingDesktop $id"}
 return $match[0]
}
$slider=Find-TextControl 'Slider'
$range=$slider.GetCurrentPattern([System.Windows.Automation.RangeValuePattern]::Pattern)
"Range $($range.Current.Minimum) to $($range.Current.Maximum) at $($range.Current.Value)"
if($range.Current.Minimum -gt 100 -or $range.Current.Maximum -lt $Target){throw 'Unrecognized units'}
$range.SetValue($Target)
Start-Sleep -Milliseconds 700
$apply=Find-TextControl 'ButtonRemove'
if($range.Current.Value -ne $Target -or $apply.Current.Name -ne 'Apply' -or !$apply.Current.IsEnabled){throw 'Text control did not accept requested size'}
$apply.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke()
for($i=0;$i -lt 30;$i++){
 Start-Sleep -Seconds 1
 $factor=[Windows.UI.ViewManagement.UISettings]::new().TextScaleFactor
 if($factor -eq $Target/100){break}
}
"Verified Windows text factor $factor"
if($factor -ne $Target/100){throw 'No system text factor change'}
