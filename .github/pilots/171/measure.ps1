param([int]$Width,[int]$Height)
$ErrorActionPreference='Stop'
if($env:GITHUB_ACTIONS -ne 'true' -or $env:PILOT_HOST_TYPE -ne 'github-hosted'){throw 'Hosted only'}
if(!(Get-Content docs/SOFTWARE_NAVIGATION.md -Raw)){throw 'Missing guidance'}
$proc=Get-Process -Id $env:EXPECTED_PID
$exact=(Resolve-Path 'src-tauri/target/debug/app.exe').Path
if($proc.Path -ne $exact -or !$proc.MainWindowHandle){throw 'Wrong target'}
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class SblsWindowRead {
 [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hwnd,IntPtr insert,int x,int y,int w,int h,uint flags);
 [StructLayout(LayoutKind.Sequential)] public struct Rect{public int l,t,r,b;}
 [StructLayout(LayoutKind.Sequential)] public struct Pt{public int x,y;}
 [DllImport("user32.dll")] public static extern bool GetCursorPos(out Pt point);
 [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr hwnd,int attribute,out Rect rect,int size);
 [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hwnd,out Rect rect);
 [DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr hwnd,out Rect rect);
 [DllImport("user32.dll")] public static extern uint GetDpiForWindow(IntPtr hwnd);
 [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);
 [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll")] public static extern bool IsWindowEnabled(IntPtr hwnd);
 [DllImport("user32.dll")] public static extern IntPtr GetLastActivePopup(IntPtr hwnd);
}
'@
$old=[SblsWindowRead]::SetThreadDpiAwarenessContext([IntPtr](-4))
try {
 $h=$proc.MainWindowHandle
 $c=New-Object SblsWindowRead+Rect
 $o=New-Object SblsWindowRead+Rect
 if (!([SblsWindowRead]::GetClientRect($h,[ref]$c)) -or !([SblsWindowRead]::GetWindowRect($h,[ref]$o))) {throw 'Window bounds unavailable'}
 $dpi=[SblsWindowRead]::GetDpiForWindow($h)
 if($dpi -ne 96){throw 'Unexpected DPI'}
 if($Width){
  $dw=$o.r-$o.l-$c.r
  $dh=$o.b-$o.t-$c.b
  if(![SblsWindowRead]::SetWindowPos($h,[IntPtr]::Zero,24,24,($Width+$dw),($Height+$dh),20)){throw 'Resize failed'}
  Start-Sleep -Milliseconds 670
  if(![SblsWindowRead]::GetClientRect($h,[ref]$c)){throw 'Cannot measure'}
 }
 $fg=[SblsWindowRead]::GetForegroundWindow()
 $vis=New-Object SblsWindowRead+Rect
 $pt=New-Object SblsWindowRead+Pt
 [void][SblsWindowRead]::DwmGetWindowAttribute($h,9,[ref]$vis,16)
 [void][SblsWindowRead]::GetCursorPos([ref]$pt)
 @{cursorWithinFrame=@(($pt.x-$vis.l)*96/$dpi;($pt.y-$vis.t)*96/$dpi);visible=@($vis.l;$vis.t;$vis.r;$vis.b);client=@($c.r-$c.l;$c.b-$c.t); logical=@(($c.r-$c.l)*96/$dpi;($c.b-$c.t)*96/$dpi); outer=@($o.l;$o.t;$o.r;$o.b); dpi=$dpi;foregroundMain=($h -eq $fg);foregroundOwnedPopup=($h -ne $fg -and [SblsWindowRead]::GetLastActivePopup($h) -eq $fg);enabled=[SblsWindowRead]::IsWindowEnabled($h)}|ConvertTo-Json -Compress
}finally{[void][SblsWindowRead]::SetThreadDpiAwarenessContext($old)}
