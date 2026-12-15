$ErrorActionPreference='Stop'
if($env:GITHUB_ACTIONS -ne 'true' -or $env:PILOT_HOST_TYPE -ne 'github-hosted' -or $env:RUNNER_OS -ne 'Windows'){throw 'Hosted Windows only'}
function Read-Policy {
  foreach($doc in @('AGENTS.md','README.md','docs/README.md','docs/SOFTWARE_NAVIGATION.md','docs/TEXT_EDITOR_SMOKE_AUTOMATION.md')) {if(!(Get-Content $doc -Raw)){throw 'Policy missing'}}
}
Read-Policy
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
$previous=[DesktopFit]::SetThreadDpiAwarenessContext([IntPtr](-4))
$old=Get-WorkArea
"Original $($old.l) $($old.t) $($old.r) $($old.b)"
if($old.r-$old.l -lt 960 -or $old.b-$old.t -lt 617){throw 'Runner desktop too small for reservations'}
try {
 $checks=@(@(1097,569),@(1200,672),@(($old.r-$old.l),($old.b-$old.t)))
 if ($env:TEXT_TARGET -eq '100') { $checks=@(@(960,492),@(1097,569),@(1200,672),@(($old.r-$old.l),($old.b-$old.t))) }
 if ($env:TEXT_TARGET -eq '150') { $checks=@(@(($old.r-$old.l),($old.b-$old.t)),@(960,492)) }
 if ($env:DPI_TARGET -eq '120') { $checks=,@(($old.r-$old.l),($old.b-$old.t)) }
 foreach($dims in $checks) {
  Read-Policy
  $limited=Get-WorkArea
  $limited.r=[Math]::Min($old.r,($old.l+$dims[0]))
  $limited.b=[Math]::Min($old.b,($old.t+$dims[1]))
  Set-TransientReservation $limited
  node "$PSScriptRoot/probe.mjs" $limited.r $limited.b
  if($LASTEXITCODE){throw 'Failed native acceptance. Inspect the emitted dimensions.'}
 }
} finally {
 try {Set-TransientReservation $old} finally {[void][DesktopFit]::SetThreadDpiAwarenessContext($previous)}
}
