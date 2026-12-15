function Get-InspectorMainWindow($Process) {
 Add-Type -TypeDefinition @'
using System;using System.Collections.Generic;using System.Text;using System.Runtime.InteropServices;
public static class InspectorWindow311 {
 public delegate bool Visit(IntPtr hwnd,IntPtr p);
 [DllImport("user32")]static extern bool EnumThreadWindows(uint thread,Visit visit,IntPtr p);
 [DllImport("user32")]static extern bool IsWindowVisible(IntPtr hwnd);
 [DllImport("user32",CharSet=CharSet.Unicode)]static extern int GetClassName(IntPtr hwnd,StringBuilder name,int max);
 [DllImport("user32",CharSet=CharSet.Unicode)]static extern int GetWindowText(IntPtr hwnd,StringBuilder name,int max);
 public static IntPtr[] Find(uint thread){var found=new List<IntPtr>();EnumThreadWindows(thread,(h,p)=>{var cls=new StringBuilder(100);var title=new StringBuilder(100);GetClassName(h,cls,100);GetWindowText(h,title,100);if(IsWindowVisible(h)&&cls.ToString()=="Tauri Window"&&title.ToString()=="Steam Backup Label Studio")found.Add(h);return true;},IntPtr.Zero);return found.ToArray();}
}
'@
 $windows=@(foreach($thread in $Process.Threads){[InspectorWindow311]::Find($thread.Id)})
 if($windows.Count -ne 1){throw 'Expected a unique SBLS Tauri window on the isolated process'}
 return $windows[0]
}
