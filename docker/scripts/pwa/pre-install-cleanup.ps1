# ============================================
# Pre-Install PWA Cleanup
# ============================================
# Run this BEFORE installing the PWA to ensure a clean installation

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Pre-Install PWA Cleanup" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Step 1: Uninstall existing PWA from Edge
Write-Host "Step 1: Checking for existing PDFZaf installations..." -ForegroundColor Yellow
Write-Host ""
Write-Host "MANUAL ACTION REQUIRED:" -ForegroundColor Red
Write-Host "  1. Open Edge and go to: edge://apps" -ForegroundColor Yellow
Write-Host "  2. If you see any PDFZaf entries, right-click and UNINSTALL them" -ForegroundColor Yellow
Write-Host "  3. Close ALL Edge windows" -ForegroundColor Yellow
Write-Host ""
Write-Host "Press any key when you've completed the above steps..." -ForegroundColor Yellow
$null = $Host.UI.RawUI.ReadKey('NoEcho,IncludeKeyDown')
Write-Host ""

# Step 2: Kill all browser processes
Write-Host "Step 2: Killing all browser processes..." -ForegroundColor Yellow
$browsers = @('msedge', 'chrome', 'brave')
foreach ($browser in $browsers) {
    $processes = Get-Process -Name $browser -ErrorAction SilentlyContinue
    if ($processes) {
        Stop-Process -Name $browser -Force -ErrorAction SilentlyContinue
        Write-Host "Killed: $browser" -ForegroundColor Green
    }
    else {
        Write-Host "Not running: $browser" -ForegroundColor Gray
    }
}
Start-Sleep -Seconds 2

# Step 3: Clear browser Service Worker cache
Write-Host ""
Write-Host "Step 3: Clearing Service Worker cache..." -ForegroundColor Yellow

$edgeSwPath = "$env:LOCALAPPDATA\Microsoft\Edge\User Data\Default\Service Worker"
if (Test-Path $edgeSwPath) {
    Remove-Item "$edgeSwPath\*" -Recurse -Force -ErrorAction SilentlyContinue
    Write-Host "Cleared Edge Service Worker cache" -ForegroundColor Green
}
else {
    Write-Host "No Service Worker cache found" -ForegroundColor Gray
}

# Step 4: Clear browser Cache
Write-Host ""
Write-Host "Step 4: Clearing browser cache..." -ForegroundColor Yellow

$cachePaths = @(
    "$env:LOCALAPPDATA\Microsoft\Edge\User Data\Default\Cache",
    "$env:LOCALAPPDATA\Microsoft\Edge\User Data\Default\Code Cache"
)

foreach ($path in $cachePaths) {
    if (Test-Path $path) {
        Remove-Item "$path\*" -Recurse -Force -ErrorAction SilentlyContinue
        Write-Host "Cleared: $path" -ForegroundColor Green
    }
}

# Step 5: Verify no PDFZaf registrations exist
Write-Host ""
Write-Host "Step 5: Verifying no PDFZaf registrations exist..." -ForegroundColor Yellow

$found = $false
Get-ChildItem -Path "HKCU:\Software\Classes" -ErrorAction SilentlyContinue | Where-Object {
    $_.Name -like "*MSEdge*"
} | ForEach-Object {
    $appPath = Join-Path $_.PSPath "Application"
    if (Test-Path $appPath) {
        $appProps = Get-ItemProperty -Path $appPath -ErrorAction SilentlyContinue
        foreach ($prop in $appProps.PSObject.Properties) {
            if ($prop.Value -match "pdfzaf|localhost.*3000|pdf-tools") {
                Write-Host "WARNING: Found existing registration: $($_.PSChildName)" -ForegroundColor Red
                $found = $true
            }
        }
    }
}

if (-not $found) {
    Write-Host "No existing PDFZaf registrations found" -ForegroundColor Green
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Pre-Install Cleanup Complete!" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "NEXT STEPS:" -ForegroundColor Yellow
Write-Host "  1. Make sure npm run dev is running" -ForegroundColor White
Write-Host "  2. Open Edge (fresh window)" -ForegroundColor White
Write-Host "  3. Go to http://localhost:3000" -ForegroundColor White
Write-Host "  4. Click the install icon in the address bar" -ForegroundColor White
Write-Host "  5. Install the PWA" -ForegroundColor White
Write-Host "  6. Test with a PDF file" -ForegroundColor White
Write-Host ""
Write-Host "IMPORTANT: Only install the PWA ONCE!" -ForegroundColor Red
Write-Host ""
