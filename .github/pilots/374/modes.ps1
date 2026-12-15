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

function Set-ListedResolution([int]$width,[int]$height) {
 $target=$modes | Where-Object {$_.width -eq $width -and $_.height -eq $height} | Select-Object -First 1
 if(!$target){throw 'Unlisted mode'}
 [DisplayModes374]::SetTemporary($target)
 Start-Sleep -Seconds 3
 $actual=[DisplayModes374]::Read(-1)
 "Active resolution $($actual.width) x $($actual.height)"
 if($actual.width -ne $target.width -or $actual.height -ne $target.height){throw 'Actual resolution mismatch'}
 $env:MODE_WIDTH="$width"
 $env:MODE_HEIGHT="$height"
}
function Set-OfferedDpi([int]$factor){
 & powershell.exe -NoProfile -NonInteractive -File "$PSScriptRoot/display.ps1" -Target $factor
 if($LASTEXITCODE){throw 'Could not select requested DPI'}
 $env:DPI_TARGET=[string](96*$factor/100)
}
function Test-CurrentMode {
 foreach($doc in @('AGENTS.md','README.md','docs/README.md','docs/SOFTWARE_NAVIGATION.md','docs/TEXT_EDITOR_SMOKE_AUTOMATION.md')){if(!(Get-Content $doc -Raw)){throw "Missing $doc"}}
 node "$PSScriptRoot/probe.mjs"
 if($LASTEXITCODE){throw 'Check the reported geometry and interactions before another attempt.'}
}
Add-Type -AssemblyName System.Windows.Forms
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class ActiveDpi374 {
 [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr v);
 [DllImport("user32.dll")] public static extern uint GetDpiForWindow(IntPtr h);
}
'@
function Get-WindowScale {
 $prior=[ActiveDpi374]::SetThreadDpiAwarenessContext([IntPtr](-4))
 $form=New-Object System.Windows.Forms.Form
 try {
   $actual=[DisplayModes374]::Read(-1)
   $dpi=[ActiveDpi374]::GetDpiForWindow($form.Handle)
   Write-Host "Native mode $($actual.width)x$($actual.height) with $dpi window DPI"
   return $dpi
 } finally {$form.Dispose(); [void][ActiveDpi374]::SetThreadDpiAwarenessContext($prior)}
}
$original=Get-WindowScale
if($original -ne 96){throw 'Expected initial 100%'}
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class DesktopFit {
  [StructLayout(LayoutKind.Sequential)] public struct R { public int l,t,r,b; }
  [DllImport("user32")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr v);
  [DllImport("user32",SetLastError=true)] public static extern bool SystemParametersInfoW(uint op,uint unused,ref R r,uint flags);
}
'@
function Get-WorkArea {
 $r=New-Object DesktopFit+R
 if(![DesktopFit]::SystemParametersInfoW(48,0,[ref]$r,0)){throw 'read work area failed'}
 return $r
}
function Set-TransientReservation([DesktopFit+R]$r) {
 if(![DesktopFit]::SystemParametersInfoW(47,0,[ref]$r,2)){throw 'temporary reservation failed'}
 Start-Sleep -Milliseconds 350
 $a=Get-WorkArea
 "Actual work area $($a.l) $($a.t) $($a.r) $($a.b)"
 if($a.l -ne $r.l -or $a.t -ne $r.t -or $a.r -ne $r.r -or $a.b -ne $r.b){throw 'work area update did not take effect'}
}
try {
 Set-ListedResolution 1920 1080
 Set-OfferedDpi 175
 if((Get-WindowScale) -ne 168){throw 'Missing 175%'}
 Test-CurrentMode
 Set-OfferedDpi 100
 Set-ListedResolution 1600 1200
 Set-OfferedDpi 200
 if((Get-WindowScale) -ne 192){throw 'Missing 200%'}
 $prior=[DesktopFit]::SetThreadDpiAwarenessContext([IntPtr](-4))
 $area=Get-WorkArea
 try {
   $limited=Get-WorkArea
   if($limited.r -ne 1600 -or $limited.b -lt 984){throw 'Unexpected work area'}
   $limited.b=984
   Set-TransientReservation $limited
   Test-CurrentMode
 } finally {
   try{Set-TransientReservation $area}finally{[void][DesktopFit]::SetThreadDpiAwarenessContext($prior)}
 }
} finally {
 try{Set-OfferedDpi 100}
 finally{
  [DisplayModes374]::SetTemporary($old)
  Start-Sleep -Seconds 3
  $restored=[DisplayModes374]::Read(-1)
  if((Get-WindowScale) -ne $original -or $restored.width -ne $old.width -or $restored.height -ne $old.height){throw 'Mode did not restore'}
  Write-Host 'Desktop restored'
 }
}
