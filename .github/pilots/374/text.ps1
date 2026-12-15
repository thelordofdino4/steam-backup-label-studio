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
$check=Get-Item 'Registry::HKEY_CLASSES_ROOT\ms-settings' -ErrorAction SilentlyContinue
if(!$check){"Settings URI unavailable";exit 0}
try {Start-Process -FilePath 'ms-settings:easeofaccess-display' -WindowStyle Hidden}
catch {"No Settings activation on this runner";exit 0}
Start-Sleep -Seconds 6
$windows=@($auto::RootElement.FindAll($child,$all) | Where-Object {$_.Current.Name -eq 'Settings' -and $_.Current.ClassName -in @('ApplicationFrameWindow','Windows.UI.Core.CoreWindow')})
"Settings windows $($windows.Count)"
foreach($w in $windows) {
 $controls=$w.FindAll($desc,$all)
 "Settings controls $($controls.Count)"
 foreach($c in $controls){
  $kind=$c.Current.ControlType.ProgrammaticName
  if($kind -eq 'ControlType.Slider' -or $c.Current.Name -match '^(Apply|Make text bigger|Text size|Make everything bigger|Change the size of text|Display|Scale)$'){
   "UI $kind $($c.Current.Name) ID $($c.Current.AutomationId) enabled $($c.Current.IsEnabled)"
  }
 }
}
