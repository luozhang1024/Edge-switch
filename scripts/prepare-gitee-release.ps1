$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Push-Location $repo
try {
    & node (Join-Path $PSScriptRoot 'check-version.mjs') --release
    if ($LASTEXITCODE -ne 0) { throw 'Release source validation failed' }
    & python (Join-Path $PSScriptRoot 'audit-release.py')
    if ($LASTEXITCODE -ne 0) { throw 'Release privacy or archive validation failed; upload preparation blocked' }
    $version = (Get-Content -Raw package.json | ConvertFrom-Json).version
    $inputDir = Join-Path $repo "dist/tauri/v$version"
    $outputDir = Join-Path $repo "dist/gitee/v$version"
    # Explicit binary-only allowlist. The source backup stays in dist/tauri.
    $names = @("Edge Switch_${version}_x64-setup.exe", "EdgeSwitch-$version-Windows-x64.zip", 'EdgeSwitch.exe', 'LobeHub-Icons-LICENSE.txt')
    foreach ($name in $names) {
        if (-not (Test-Path -LiteralPath (Join-Path $inputDir $name) -PathType Leaf)) { throw "Missing release asset: $name" }
    }
    if (Test-Path -LiteralPath $outputDir) { throw "Upload folder already exists; inspect it before preparing again: $outputDir" }
    New-Item -ItemType Directory -Path $outputDir | Out-Null
    $checksums = foreach ($name in $names) {
        $source = Join-Path $inputDir $name
        Copy-Item -LiteralPath $source -Destination (Join-Path $outputDir $name)
        '{0}  {1}' -f (Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash.ToLowerInvariant(), $name
    }
    [System.IO.File]::WriteAllLines((Join-Path $outputDir 'SHA256SUMS.txt'), $checksums, [System.Text.UTF8Encoding]::new($false))
    Write-Output "Gitee upload assets: $outputDir"
} finally { Pop-Location }
