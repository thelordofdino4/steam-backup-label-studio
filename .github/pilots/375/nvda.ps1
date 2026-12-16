$ErrorActionPreference='Stop'
if($env:GITHUB_ACTIONS -ne 'true' -or $env:PILOT_HOST_TYPE -ne 'github-hosted' -or $env:RUNNER_OS -ne 'Windows' -or $env:TEXT_TARGET -ne '100'){throw 'Disposable Windows host only'}
foreach($doc in @('AGENTS.md','README.md','docs/README.md','docs/SOFTWARE_NAVIGATION.md','docs/TEXT_EDITOR_SMOKE_AUTOMATION.md')){if(!(Get-Content $doc -Raw)){throw "Missing $doc"}}
if(Get-Process nvda -ErrorAction SilentlyContinue){throw 'NVDA already active'}
$root = Join-Path $env:RUNNER_TEMP 'nvda-375-spot'
if(Test-Path -LiteralPath $root){throw 'Temp path in use'}
New-Item -Path $root -ItemType Directory | Out-Null
$launcher = Join-Path $root 'nvda_2026.2.exe'
$portable = Join-Path $root 'portable'
$env:NVDA_SAMPLE_LOG = Join-Path $root 'speech.log'
# NV Access release pinned against the Microsoft winget NVAccess.NVDA manifest.
Invoke-WebRequest -UseBasicParsing -Uri 'https://download.nvaccess.org/releases/2026.2/nvda_2026.2.exe' -OutFile $launcher -TimeoutSec 75
if((Get-FileHash -LiteralPath $launcher).Hash -ne 'F3F8D29974A88D687B3C4809BE192219EC579C5BDABCDA5AAF53635288BCA824'){throw 'Release hash mismatch'}
$signature=Get-AuthenticodeSignature -LiteralPath $launcher
if($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch 'NV Access'){throw 'Expected signed NV Access release'}
Write-Host 'Verified NV Access 2026.2 release digest and signature'
$create = Start-Process -FilePath $launcher -ArgumentList @('--create-portable-silent',"--portable-path=$portable") -PassThru -WindowStyle Hidden
if(!$create.WaitForExit(120000) -or $create.ExitCode -ne 0){throw 'NVDA portable setup failed'}
$exe = Join-Path $portable 'nvda.exe'
$nvda = Start-Process -FilePath $exe -ArgumentList @('--minimal','--disable-addons','--lang=en','--log-level=12',"--log-file=$env:NVDA_SAMPLE_LOG") -PassThru -WindowStyle Hidden
try{
 Start-Sleep -Seconds 9
 if(!(Test-Path -LiteralPath $env:NVDA_SAMPLE_LOG) -or !(Get-Process nvda -ErrorAction SilentlyContinue |Where-Object {$_.Path -eq $exe})){throw 'Portable screen reader did not start'}
 node "$PSScriptRoot/probe.mjs" speech
 if($LASTEXITCODE){throw 'No confirmed speech sequence'}
}finally{
 if(Get-Process nvda -ErrorAction SilentlyContinue |Where-Object {$_.Path -eq $exe}){
   Start-Process -FilePath $exe -ArgumentList '--quit' -Wait -WindowStyle Hidden
 }
}
