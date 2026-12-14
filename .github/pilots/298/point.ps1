param([long]$Hwnd,[int]$AppPid,[int]$X=0,[int]$Y=0)
$ErrorActionPreference='Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:PILOT_HOST_TYPE -ne 'github-hosted') { throw 'Hosted runner only' }
$process=Get-Process -Id $AppPid
if ($process.MainWindowHandle.ToInt64() -ne $Hwnd -or $process.Path -ne (Resolve-Path 'src-tauri/target/release/app.exe').Path) { throw 'Unexpected release executable' }
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class Point298 {
  [StructLayout(LayoutKind.Sequential)] public struct P {public int x,y;}
  [DllImport("user32.dll")] public static extern bool ClientToScreen(IntPtr h,ref P p);
  [DllImport("user32.dll")] public static extern bool GetCursorPos(out P p);
  [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(P p);
  [DllImport("user32.dll")] public static extern bool IsChild(IntPtr main,IntPtr h);
  [DllImport("user32.dll")] public static extern int GetSystemMetrics(int i);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
}
"@
$h=[IntPtr]$Hwnd
$origin=New-Object Point298+P
$cursor=New-Object Point298+P
if (-not [Point298]::ClientToScreen($h,[ref]$origin) -or -not [Point298]::GetCursorPos([ref]$cursor)) { throw 'No live native point mapping' }
$target=New-Object Point298+P
$target.x=$origin.x+$X
$target.y=$origin.y+$Y
$hit=[Point298]::WindowFromPoint($target)
@{origin=@($origin.x,$origin.y);cursor=@($cursor.x,$cursor.y);screen=@([Point298]::GetSystemMetrics(0),[Point298]::GetSystemMetrics(1));overApp=($hit -eq $h -or [Point298]::IsChild($h,$hit));foreground=([Point298]::GetForegroundWindow() -eq $h)} | ConvertTo-Json -Compress
