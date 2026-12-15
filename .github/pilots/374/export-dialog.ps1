param([string]$Exe,[string]$Title,[string]$File,[string]$Folder)
$ErrorActionPreference='Stop'
if($env:GITHUB_ACTIONS -ne 'true' -or $env:PILOT_HOST_TYPE -ne 'github-hosted' -or $env:RUNNER_OS -ne 'Windows'){throw 'Hosted Windows only'}
foreach($doc in @('AGENTS.md','README.md','docs/README.md','docs/SOFTWARE_NAVIGATION.md')){if(!(Get-Content $doc -Raw)){throw "Missing $doc"}}
if ($Title -ne 'Export PNG preflight') {throw 'Expected preflight'}
$full=(Resolve-Path $Exe).Path
$path=[IO.Path]::GetFullPath($File)
if ([IO.Path]::GetDirectoryName($path) -ne (Resolve-Path $Folder).Path -or [IO.Path]::GetExtension($path) -notin @('.sbls','.png','.json')){throw 'Unexpected fixture destination'}
if ($Title -eq 'Save As' -and (Test-Path -LiteralPath $path)) {throw 'A fresh output is required'}
if ($Title -eq 'Open' -and !(Test-Path -LiteralPath $path)) {throw 'Fixture missing'}
$apps=@(Get-Process -Name app -ErrorAction SilentlyContinue | Where-Object {$_.Path -eq $full -and $_.MainWindowHandle -ne 0})
if ($apps.Count -ne 1) {throw 'Missing exact test window'}
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -TypeDefinition @'
using System;using System.Runtime.InteropServices;
public static class File380 {
 [DllImport("user32")] public static extern bool IsChild(IntPtr parent, IntPtr child);
 [DllImport("user32")] public static extern int GetDlgCtrlID(IntPtr child);

 [DllImport("user32")] public static extern IntPtr GetLastActivePopup(IntPtr h);
 [DllImport("user32")] public static extern IntPtr GetWindow(IntPtr h,uint cmd);
 [DllImport("user32")] public static extern bool IsWindowEnabled(IntPtr h);
}
'@
. (Join-Path $PSScriptRoot 'actual-main.ps1')
$main=Get-InspectorMainWindow $apps[0]
$end=[datetime]::UtcNow.AddSeconds(12)
do {
 $h=[File380]::GetLastActivePopup($main)
 if ($h -ne $main -and [File380]::GetWindow($h,4) -eq $main -and ![File380]::IsWindowEnabled($main)) {
   $root=[Windows.Automation.AutomationElement]::FromHandle($h)
   if ($root.Current.Name -eq 'Save As' -and $root.Current.ProcessId -eq $apps[0].Id) {Write-Output 'Direct Save As';exit 0}; if ($root.Current.Name -eq $Title -and $root.Current.ProcessId -eq $apps[0].Id) {break}
 }
 Start-Sleep -Milliseconds 180
} while([datetime]::UtcNow -lt $end)
if (!$root -or $root.Current.Name -ne $Title -or $root.Current.ProcessId -ne $apps[0].Id -or [File380]::GetWindow($h,4) -ne $main) {throw 'Exact owned dialog not verified'}
$ae=[Windows.Automation.AutomationElement]
$scope=[Windows.Automation.TreeScope]::Descendants
$editCond=[Windows.Automation.PropertyCondition]::new($ae::ControlTypeProperty,[Windows.Automation.ControlType]::Edit)
Add-Type -AssemblyName Accessibility
Add-Type -ReferencedAssemblies Accessibility -TypeDefinition @'
using System;using System.Runtime.InteropServices;using Accessibility;
public static class InspectorDialogAccess {
 [DllImport("oleacc.dll")] private static extern int AccessibleObjectFromWindow(IntPtr hwnd,uint id,ref Guid iid,[MarshalAs(UnmanagedType.Interface)] out IAccessible accessible);
 [DllImport("user32.dll")] private static extern bool IsChild(IntPtr parent,IntPtr child);
 [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr h,out uint pid);
 public static IAccessible Child(IntPtr d,IntPtr h,int pid){
  uint current; GetWindowThreadProcessId(h,out current);
  if (!IsChild(d,h)||current!=pid) throw new Exception("Unexpected control owner");
  IAccessible a;Guid id=typeof(IAccessible).GUID;
  Marshal.ThrowExceptionForHR(AccessibleObjectFromWindow(h,unchecked((uint)-4),ref id,out a));return a;
 }
 public static string Check(IntPtr d,IntPtr edit,IntPtr button,int pid,string path,string title) {
   IAccessible e=Child(d,edit,pid),b=Child(d,button,pid);int er=Role(e),br=Role(b);string act=Action(b);
   if(er!=42||!(br==43||(title=="Open"&&br==62))||String.IsNullOrEmpty(act)) throw new Exception("Unexpected MSAA roles "+er+"/"+br+" or action "+act);
   if(!String.IsNullOrEmpty(path)){PutAndConfirm(e,path);Activate(b);}
   return "MSAA roles "+er+"/"+br+", action "+act;
 }
 public static void Press(IntPtr d,IntPtr h,int pid){var b=Child(d,h,pid);if(Role(b)!=43||String.IsNullOrEmpty(Action(b)))throw new Exception("Unexpected preflight control");Activate(b);}
 public static int Role(IAccessible a){return Convert.ToInt32(a.get_accRole(0));}
 public static string Action(IAccessible a){return a.get_accDefaultAction(0);}
 public static void PutAndConfirm(IAccessible a,string path){a.set_accValue(0,path);if(a.get_accValue(0)!=path)throw new Exception("File name was not reflected");}
 public static void Activate(IAccessible a){a.accDoDefaultAction(0);}
}
'@
$ok=@($root.FindAll($scope,[Windows.Automation.Condition]::TrueCondition)|Where-Object { $_.Current.Name.Replace('&','') -eq 'Export PNG' -and ($_.Current.ControlType -eq [Windows.Automation.ControlType]::Button -or $_.Current.ClassName -eq 'Button' -or ($_.Current.ClassName -eq 'CCPushButton' -and $_.Current.AutomationId -eq 'CommandButton_1000')) })
if($ok.Count -ne 1){throw 'Expected unique Export PNG button in verified preflight'}
$ctl=$ok[0].Current
$child=[IntPtr]$ctl.NativeWindowHandle
if($ctl.Name -ne 'Export PNG' -or $ctl.AutomationId -ne 'CommandButton_1000' -or $ctl.ClassName -ne 'CCPushButton' -or $ctl.ProcessId -ne $apps[0].Id -or ![File380]::IsChild($h,$child) -or ([File380]::GetDlgCtrlID($child) -ne 0 -or $root.Current.ClassName -ne '#32770')){throw 'Expected export command in exact task dialog'}
$pattern=$null
if($ok[0].TryGetCurrentPattern([Windows.Automation.InvokePattern]::Pattern,[ref]$pattern)){
 $pattern.Invoke()
} else {
 [InspectorDialogAccess]::Press($h,$child,$apps[0].Id)
}
Write-Output 'Export confirmed with the verified accessible button'
