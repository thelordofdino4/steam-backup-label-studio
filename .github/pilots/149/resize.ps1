param([long]$Hwnd,[int]$ExpectedPid,[double]$DeltaW,[double]$DeltaH)
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:PILOT_HOST_TYPE -ne 'github-hosted') { throw 'Hosted test required' }
$app = Get-Process -Id $ExpectedPid
if ($app.MainWindowHandle.ToInt64() -ne $Hwnd -or $app.Path -ne (Resolve-Path 'src-tauri/target/release/app.exe').Path) { throw 'Unexpected standalone identity' }
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class Geometry149 {
  [StructLayout(LayoutKind.Sequential)] public struct Rect {public int Left, Top, Right, Bottom;}
  [DllImport("user32.dll", SetLastError=true)] public static extern bool GetWindowRect(IntPtr hwnd, out Rect rect);
  [DllImport("user32.dll", SetLastError=true)] public static extern bool GetClientRect(IntPtr hwnd, out Rect rect);
  [DllImport("user32.dll", SetLastError=true)] public static extern bool SetWindowPos(IntPtr hwnd, IntPtr after, int x,int y,int w,int h,uint flags);
  [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr hwnd);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hwnd, int cmd);
}
"@
$target = [IntPtr]$Hwnd
if ([Geometry149]::IsZoomed($target)) { [void][Geometry149]::ShowWindow($target,9) }
function Read-WindowSize {
  $wr=New-Object Geometry149+Rect
  $cr=New-Object Geometry149+Rect
  if (-not [Geometry149]::GetWindowRect($target,[ref]$wr) -or -not [Geometry149]::GetClientRect($target,[ref]$cr)) { throw 'Unable to read owned window size' }
  @{ width=$wr.Right-$wr.Left; height=$wr.Bottom-$wr.Top; clientWidth=$cr.Right; clientHeight=$cr.Bottom }
}
$before = Read-WindowSize
$ok = [Geometry149]::SetWindowPos($target,[IntPtr]::Zero,0,0,($before.width+$DeltaW),($before.height+$DeltaH),22)
if (-not $ok) { throw "Owned-window resize failed with $([Runtime.InteropServices.Marshal]::GetLastWin32Error())" }
Start-Sleep -Milliseconds 220
@{before=$before;after=Read-WindowSize} | ConvertTo-Json -Compress
