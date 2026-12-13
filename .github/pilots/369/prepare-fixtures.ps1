# Run after building the unmodified product executable. Only the ignored companion benchmark gets an extra read timer.
$ErrorActionPreference='Stop'
$run = node --experimental-strip-types scripts/performance/project-baseline.mjs
if ($LASTEXITCODE) { exit $LASTEXITCODE }
$fixtureDirectory = ($run | Out-String | ConvertFrom-Json).directory
$env:SBLS_PERFORMANCE_DIR=$fixtureDirectory
$file=(Resolve-Path 'src-tauri/src/commands/project_package_performance.rs').Path
$src=[IO.File]::ReadAllText($file)
if (-not $src.Contains('let (read_ms,')) {
  $marker='let (open_ms, response) = measure(|| {'
  if ($src.Split($marker).Length -ne 2) { throw 'Unrecognized #368 benchmark structure' }
  $src=$src.Replace($marker,'let (read_ms, _) = measure(|| project_binary_io::read(&destination).unwrap());'+[Environment]::NewLine+'            '+$marker)
  $src=$src.Replace('"nativeOpenWithReadDecode": open_ms','"fileRead": read_ms, "nativeOpenWithReadDecode": open_ms')
  [IO.File]::WriteAllText($file,$src)
}
cargo test --manifest-path src-tauri/Cargo.toml --package app --release --locked project_package_performance_baseline -- --ignored --nocapture --test-threads=1
if ($LASTEXITCODE) { exit $LASTEXITCODE }
node --experimental-strip-types scripts/performance/staging-baseline.mjs $fixtureDirectory
if ($LASTEXITCODE) { exit $LASTEXITCODE }
"SBLS_PERFORMANCE_DIR=$fixtureDirectory" >> $env:GITHUB_ENV
New-Item -ItemType Directory -Force ../evidence | Out-Null
Copy-Item -LiteralPath (Join-Path $fixtureDirectory 'native-baseline.json') -Destination ../evidence/package-stages.json
Copy-Item -LiteralPath (Join-Path $fixtureDirectory 'staging-baseline.json') -Destination ../evidence/staging.json
git restore -- src-tauri/src/commands/project_package_performance.rs
