param([ValidateSet(100,125,150,175,200)][int]$Target)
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

if($ui.TextScaleFactor -ne 1){throw 'Expected independent text factor 1.0'}
Start-Process -FilePath 'ms-settings:easeofaccess-display' -WindowStyle Hidden
Start-Sleep -Seconds 6
$windows=@($auto::RootElement.FindAll($child,$all) | Where-Object {$_.Current.Name -eq 'Settings' -and $_.Current.ClassName -in @('ApplicationFrameWindow','Windows.UI.Core.CoreWindow')})
if($windows.Count -ne 1){throw 'Need a unique Settings window'}
$w=$windows[0]
$scale=@($w.FindAll($desc,$all)| Where-Object {$_.Current.AutomationId -eq 'SystemSettings_Accessibility_Display_Scaling_ItemSizeOverride_ComboBox'})
if($scale.Count -ne 1 -or !$scale[0].Current.IsEnabled){throw 'No supported display selector on this host'}
function Get-ScaleOptions {
 @($w.FindAll($desc,$all)|Where-Object {$_.Current.ControlType.ProgrammaticName -eq 'ControlType.ListItem' -and $_.Current.Name -match '^[0-9]+%'})
}
$expand=$scale[0].GetCurrentPattern([System.Windows.Automation.ExpandCollapsePattern]::Pattern)
$expand.Expand()
Start-Sleep -Milliseconds 750
$options=Get-ScaleOptions
foreach($item in $options){"DPI option $($item.Current.Name)"}
$match=@($options|Where-Object {$_.Current.Name -match "^$Target%($| )"})
if($match.Count -ne 1){$expand.Collapse();throw 'Expected one supported scale choice'}
$select=$match[0].GetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern)
"DPI option selected before action $($select.Current.IsSelected)"
if(!$select.Current.IsSelected){$select.Select()}else{$expand.Collapse()}
Start-Sleep -Seconds 5
"Selected $Target% in Windows Settings"
