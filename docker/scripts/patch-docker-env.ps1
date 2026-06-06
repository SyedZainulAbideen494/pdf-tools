# Apply Docker-specific overrides to a copied .env (keeps secrets from host).
param(
    [Parameter(Mandatory = $true)]
    [string]$EnvFile
)

if (-not (Test-Path $EnvFile)) {
    Write-Host "[SKIP] No .env at $EnvFile"
    exit 0
}

$lines = Get-Content $EnvFile -Encoding UTF8
$out = New-Object System.Collections.Generic.List[string]
$hasBase = $false
$hasApi = $false

foreach ($line in $lines) {
    if ($line -match '^\s*VITE_BASE_PATH=') {
        [void]$out.Add('VITE_BASE_PATH=/')
        $hasBase = $true
    }
    elseif ($line -match '^\s*VITE_PAGE_HITS_API_URL=') {
        [void]$out.Add('VITE_PAGE_HITS_API_URL=http://localhost/pdf-tools/api/page_hits.php')
        $hasApi = $true
    }
    else {
        [void]$out.Add($line)
    }
}

if (-not $hasBase) { [void]$out.Add('VITE_BASE_PATH=/') }
if (-not $hasApi) {
    [void]$out.Add('')
    [void]$out.Add('# Docker: PHP APIs on host XAMPP (nginx container has no PHP)')
    [void]$out.Add('VITE_PAGE_HITS_API_URL=http://localhost/pdf-tools/api/page_hits.php')
}

Set-Content -Path $EnvFile -Value $out -Encoding UTF8
Write-Host "[OK] Docker overrides applied to .env"
