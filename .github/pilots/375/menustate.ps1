param([long]$AppWindow,[int]$AppProcess)
$ErrorActionPreference='Stop'
if($env:PILOT_HOST_TYPE -ne 'github-hosted' -or $env:GITHUB_ACTIONS -ne 'true'){throw 'Disposable Windows only'}
foreach($f in @('AGENTS.md','README.md','docs/README.md','docs/SOFTWARE_NAVIGATION.md')){if(!(Get-Content $f -Raw)){throw 'Missing policy'}}
Add-Type -TypeDefinition @'
using System;
using System.Text;
using System.Runtime.InteropServices;
public static class MenuState375 {
 [StructLayout(LayoutKind.Sequential)] public struct Focus {
   public int cbSize, flags;
   public IntPtr active, focus, capture, menuOwner, moveSize, caret;
   public int l,t,r,b;
 }
 [DllImport("user32")] public static extern IntPtr GetForegroundWindow();
 [DllImport("user32")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
 [DllImport("user32")] public static extern bool GetGUIThreadInfo(uint tid, ref Focus f);
 [DllImport("user32")] public static extern IntPtr GetMenu(IntPtr h);
 [DllImport("user32")] public static extern IntPtr GetSubMenu(IntPtr m, int i);
 [DllImport("user32")] public static extern int GetMenuItemCount(IntPtr m);
 [DllImport("user32")] public static extern uint GetMenuState(IntPtr m,uint i,uint flags);
 [DllImport("user32",CharSet=CharSet.Unicode)] public static extern int GetMenuStringW(IntPtr m,uint i,StringBuilder s,int n,uint flags);
 public static string Selected(IntPtr m) {
   for(uint i=0;i<GetMenuItemCount(m);i++){
     uint state=GetMenuState(m,i,0x400);
     if(state==0xffffffff||(state&0x80)==0)continue;
     var s=new StringBuilder(200);GetMenuStringW(m,i,s,200,0x400);return s.ToString().Replace("&","");
   }
   return "";
 }
}
'@
$h=[IntPtr]$AppWindow
[uint32]$owner=0
$tid=[MenuState375]::GetWindowThreadProcessId($h,[ref]$owner)
if($owner -ne $AppProcess -or $h -ne [MenuState375]::GetForegroundWindow()){throw 'Main window not active'}
$state=New-Object 'MenuState375+Focus'
$state.cbSize=[Runtime.InteropServices.Marshal]::SizeOf($state)
if(![MenuState375]::GetGUIThreadInfo($tid,[ref]$state)){throw 'No native menu state'}
$bar=[MenuState375]::GetMenu($h)
if($bar -eq [IntPtr]::Zero){throw 'No native bar'}
$sub=[MenuState375]::GetSubMenu($bar,0)
[pscustomobject]@{active=[bool]($state.flags -band 4);flags=$state.flags;owned=($state.menuOwner -eq $h);top=[MenuState375]::Selected($bar);item=[MenuState375]::Selected($sub)}|ConvertTo-Json -Compress
