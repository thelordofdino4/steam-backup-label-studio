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

Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class DisplayModes374 {
 [StructLayout(LayoutKind.Explicit, Size=220)]
 public struct DisplayMode {
   [FieldOffset(68)] public ushort size;
   [FieldOffset(72)] public uint fields;
   [FieldOffset(168)] public uint bits;
   [FieldOffset(172)] public uint width;
   [FieldOffset(176)] public uint height;
   [FieldOffset(184)] public uint hertz;
 }
 [DllImport("user32.dll")] public static extern bool EnumDisplaySettingsW(IntPtr device, int index, ref DisplayMode mode);
 [DllImport("user32.dll")] public static extern int ChangeDisplaySettingsW(ref DisplayMode mode, uint flags);
 public static DisplayMode Read(int index) {
   var m=new DisplayMode();m.size=220;
   if(!EnumDisplaySettingsW(IntPtr.Zero,index,ref m))return new DisplayMode();
   return m;
 }
 public static void SetTemporary(DisplayMode m) {
   m.fields=0x180000;
   if(ChangeDisplaySettingsW(ref m,2)!=0)throw new Exception("Mode not available for this session");
   int result=ChangeDisplaySettingsW(ref m,0);
   if(result!=0)throw new Exception("Temporary mode failed: "+result);
 }
}
'@
$old=[DisplayModes374]::Read(-1)
"Current mode $($old.width) x $($old.height)"
$modes=@(for($i=0;$i -lt 4096;$i++){
 $m=[DisplayModes374]::Read($i)
 if(!$m.width){break}
 if($m.bits -eq $old.bits){$m}
})
($modes|ForEach-Object {"$($_.width)x$($_.height)"}|Sort-Object -Unique) -join ','
$target=$modes | Where-Object {$_.width -eq 1920 -and $_.height -eq 1080} | Select-Object -First 1
if(!$target){$target=$modes|Where-Object {$_.width -ge 1366 -and $_.height -ge 768 -and $_.width -le 3840}|Sort-Object height -Descending|Select-Object -First 1}
if(!$target){"No suitable larger mode";return}

try {
 [DisplayModes374]::SetTemporary($target)
 Start-Sleep -Seconds 3
 $actual=[DisplayModes374]::Read(-1)
 "Active resolution $($actual.width) x $($actual.height)"
 if($actual.width -ne $target.width -or $actual.height -ne $target.height){throw 'Actual resolution mismatch'}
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

 $expand.Collapse()
}finally{
 [DisplayModes374]::SetTemporary($old)
 $restored=[DisplayModes374]::Read(-1)
 "Restored resolution $($restored.width) x $($restored.height)"
}
