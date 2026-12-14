param([string]$Exe,[int]$Width,[int]$Height)
$ErrorActionPreference = 'Stop'
if (!(($Width -eq 1000 -and $Height -eq 720) -or ($Width -eq 900 -and $Height -eq 650))) {throw 'Unexpected requested client'}
$full=(Resolve-Path $Exe).Path
$matchesApp=@(Get-Process -Name app -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $full -and $_.MainWindowHandle -ne 0 })
if ($matchesApp.Count -ne 1) {throw 'No unique verified isolated window'}
$h=$matchesApp[0].MainWindowHandle
Add-Type -TypeDefinition @'
using System;using System.Runtime.InteropServices;
public static class InspectorWindow {
 [StructLayout(LayoutKind.Sequential)] public struct R {public int l,t,r,b;}
 [DllImport("user32")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr v);
 [DllImport("user32")] public static extern uint GetDpiForWindow(IntPtr h);
 [DllImport("user32")] public static extern bool GetClientRect(IntPtr h,out R r);
 [DllImport("user32")] public static extern bool GetWindowRect(IntPtr h,out R r);
 [DllImport("user32")] public static extern bool SetWindowPos(IntPtr h,IntPtr after,int x,int y,int w,int height,uint flags);
 [DllImport("user32")] public static extern bool IsZoomed(IntPtr h);
}
'@
$old=[InspectorWindow]::SetThreadDpiAwarenessContext([IntPtr](-4))
try{
 if ([InspectorWindow]::IsZoomed($h)) {throw 'Expected regular disposable window'}
 $dpi=[InspectorWindow]::GetDpiForWindow($h)
 if ($dpi -lt 96) {throw 'Missing per-window Windows DPI'}
 $c=New-Object InspectorWindow+R
 $o=New-Object InspectorWindow+R
 if(![InspectorWindow]::GetClientRect($h,[ref]$c) -or ![InspectorWindow]::GetWindowRect($h,[ref]$o)){throw 'Missing native geometry'}
 $w=[int]($Width*$dpi/96);$z=[int]($Height*$dpi/96)
 if(($c.r-$c.l) -ne $w -or ($c.b-$c.t) -ne $z) {
  if(![InspectorWindow]::SetWindowPos($h,[IntPtr]::Zero,0,0,($o.r-$o.l+$w-$c.r+$c.l),($o.b-$o.t+$z-$c.b+$c.t),22)){throw 'Window resize failed'}
  Start-Sleep -Milliseconds 450
 }
 if(![InspectorWindow]::GetClientRect($h,[ref]$c) -or $c.r-$c.l -ne $w -or $c.b-$c.t -ne $z){throw 'Native dimensions differ'}
 [PSCustomObject]@{dpi=$dpi;physical=@($w,$z);logical=@($Width,$Height)}|ConvertTo-Json -Compress
}finally{[void][InspectorWindow]::SetThreadDpiAwarenessContext($old)}
