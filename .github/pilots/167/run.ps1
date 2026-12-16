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
try {
 Set-ListedResolution 1600 1200
 if ((git rev-parse HEAD) -ne $env:TESTED_COMMIT) {throw 'Unverified checkout'}
 $env:WEBVIEW2_USER_DATA_FOLDER = Join-Path $env:RUNNER_TEMP 'viewport-profile'
 $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = '--remote-debugging-port=9333'
 $out=Join-Path $env:RUNNER_TEMP 'viewport.log'
 $err=Join-Path $env:RUNNER_TEMP 'viewport-err.log'
 $start=Start-Process -FilePath (Get-Command npm.cmd).Source -ArgumentList @('run','tauri','dev') -WindowStyle Hidden -PassThru -RedirectStandardOutput $out -RedirectStandardError $err
 $deadline=(Get-Date).AddMinutes(21)
 $exe=Join-Path (Get-Location) 'src-tauri\target\debug\app.exe'
 do {
   Start-Sleep -Seconds 4
   $running=@(Get-Process -Name app -ErrorAction SilentlyContinue | Where-Object {$_.Path -eq $exe -and $_.MainWindowHandle -ne 0})
   if ($start.HasExited -or (Get-Date) -gt $deadline) {
     Get-Content $out -Tail 12
     Get-Content $err -Tail 25
     throw 'Development launch did not yield an identifiable app'
   }
 }while(!$running.Count)
 if ($running.Count -ne 1){throw 'Need one app'}
 $env:EXPECTED_PID="$($running[0].Id)"
 "Verified npm run tauri dev child $env:EXPECTED_PID"
 Get-Content $out -Head 14
 Get-Content $err -Tail 4
 Start-Sleep -Seconds 6
 node "$PSScriptRoot/probe.mjs" $env:SCENARIO
 if($LASTEXITCODE){throw 'Viewport stopped'}
} finally {
 [DisplayModes374]::SetTemporary($old)
 Start-Sleep -Seconds 3
 $restored=[DisplayModes374]::Read(-1)
 if($restored.width -ne $old.width -or $restored.height -ne $old.height){throw 'Mode did not restore'}
 Write-Host 'Hosted desktop restored'
}
