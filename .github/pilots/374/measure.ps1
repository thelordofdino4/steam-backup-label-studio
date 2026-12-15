param([string]$Exe,[string]$Mode)
$ErrorActionPreference='Stop'
if($env:GITHUB_ACTIONS -ne 'true' -or $env:PILOT_HOST_TYPE -ne 'github-hosted'){throw 'Hosted only'}
$apps=@(Get-Process app -ErrorAction SilentlyContinue |Where-Object {$_.Path -eq $Exe -and $_.MainWindowHandle -ne 0})
if($apps.Count -ne 1){throw 'Expected one exact Tauri process'}
$h=$apps[0].MainWindowHandle
Add-Type -TypeDefinition @'
using System;using System.Runtime.InteropServices;
public static class Measurement {
 [StructLayout(LayoutKind.Sequential)] public struct R { public int l,t,r,b; }
 [DllImport("user32")] public static extern bool SystemParametersInfoW(uint op,uint unused,ref R r,uint flags);
 [DllImport("user32")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr v);
 [DllImport("user32")] public static extern uint GetDpiForWindow(IntPtr h);
 [DllImport("user32")] public static extern bool GetWindowRect(IntPtr h,out R r);
 [DllImport("user32")] public static extern bool GetClientRect(IntPtr h,out R r);
 [DllImport("user32")] public static extern bool ShowWindow(IntPtr h,int mode);
 [DllImport("user32")] public static extern bool IsZoomed(IntPtr h);
}
'@
[void][Measurement]::SetThreadDpiAwarenessContext([IntPtr](-4))
if($Mode -eq 'maximize'){[void][Measurement]::ShowWindow($h,3)}
if($Mode -eq 'restore'){[void][Measurement]::ShowWindow($h,9)}
Start-Sleep -Milliseconds 600
$r=New-Object Measurement+R
$a=New-Object Measurement+R
$c=New-Object Measurement+R
if(![Measurement]::GetWindowRect($h,[ref]$r) -or ![Measurement]::GetClientRect($h,[ref]$c) -or ![Measurement]::SystemParametersInfoW(48,0,[ref]$a,0)){throw 'missing metrics'}
[void][Windows.UI.ViewManagement.UISettings,Windows.UI.ViewManagement,ContentType=WindowsRuntime]
$factor=[Windows.UI.ViewManagement.UISettings]::new().TextScaleFactor
[PSCustomObject]@{text=$factor;dpi=[Measurement]::GetDpiForWindow($h);work=@($a.l,$a.t,$a.r,$a.b);rect=@($r.l,$r.t,$r.r,$r.b);client=@($c.r,$c.b);maximized=[Measurement]::IsZoomed($h);fit=($r.l -ge $a.l -and $r.t -ge $a.t -and $r.r -le $a.r -and $r.b -le $a.b)}|ConvertTo-Json -Compress
