# ============================================
# Complete PWA Reset Script
# ============================================
# This script performs a complete cleanup of PWA registrations

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Complete PWA Reset" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Step 1: Find and remove ALL MSEdge PWA registrations
Write-Host "Step 1: Removing ALL Edge PWA registrations..." -ForegroundColor Yellow
$edgeKeys = Get-ChildItem -Path "HKCU:\Software\Classes" -ErrorAction SilentlyContinue | Where-Object { $_.Name -like "*MSEdge*" }

$removedCount = 0
foreach ($key in $edgeKeys) {
    try {
        $keyPath = "HKCU:\Software\Classes\$($key.PSChildName)"
        Remove-Item -Path $keyPath -Recurse -Force -ErrorAction Stop
        Write-Host "Removed: $($key.PSChildName)" -ForegroundColor Green
        $removedCount++
    }
    catch {
        Write-Host "Failed: $($key.PSChildName)" -ForegroundColor Red
    }
}

# Step 2: Clear .pdf file associations completely
Write-Host ""
Write-Host "Step 2: Clearing ALL .pdf file associations..." -ForegroundColor Yellow

$pdfExtPath = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\.pdf"

# Remove OpenWithList
$openWithList = "$pdfExtPath\OpenWithList"
if (Test-Path $openWithList) {
    Remove-Item -Path $openWithList -Recurse -Force -ErrorAction SilentlyContinue
    Write-Host "Cleared OpenWithList" -ForegroundColor Green
}

# Remove OpenWithProgids
$openWithProgids = "$pdfExtPath\OpenWithProgids"
if (Test-Path $openWithProgids) {
    Remove-Item -Path $openWithProgids -Recurse -Force -ErrorAction SilentlyContinue
    Write-Host "Cleared OpenWithProgids" -ForegroundColor Green
}

# Remove UserChoice (this forces Windows to forget the default app)
$userChoice = "$pdfExtPath\UserChoice"
if (Test-Path $userChoice) {
    Remove-Item -Path $userChoice -Recurse -Force -ErrorAction SilentlyContinue
    Write-Host "Cleared UserChoice" -ForegroundColor Green
}

# Step 3: Clear browser caches
Write-Host ""
Write-Host "Step 3: Clearing browser PWA caches..." -ForegroundColor Yellow

# Edge cache
$edgePaths = @(
    "$env:LOCALAPPDATA\Microsoft\Edge\User Data\Default\Service Worker",
    "$env:LOCALAPPDATA\Microsoft\Edge\User Data\Default\Cache",
    "$env:LOCALAPPDATA\Microsoft\Edge\User Data\Default\Code Cache"
)

foreach ($path in $edgePaths) {
    if (Test-Path $path) {
        Remove-Item "$path\*" -Recurse -Force -ErrorAction SilentlyContinue
        Write-Host "Cleared: $path" -ForegroundColor Green
    }
}

# Chrome cache
$chromePaths = @(
    "$env:LOCALAPPDATA\Google\Chrome\User Data\Default\Service Worker",
    "$env:LOCALAPPDATA\Google\Chrome\User Data\Default\Cache",
    "$env:LOCALAPPDATA\Google\Chrome\User Data\Default\Code Cache"
)

foreach ($path in $chromePaths) {
    if (Test-Path $path) {
        Remove-Item "$path\*" -Recurse -Force -ErrorAction SilentlyContinue
        Write-Host "Cleared: $path" -ForegroundColor Green
    }
}

# Step 4: Clear Windows icon and thumbnail cache
Write-Host ""
Write-Host "Step 4: Clearing Windows caches..." -ForegroundColor Yellow

$cachePaths = @(
    "$env:LOCALAPPDATA\IconCache.db",
    "$env:LOCALAPPDATA\Microsoft\Windows\Explorer\iconcache_*.db",
    "$env:LOCALAPPDATA\Microsoft\Windows\Explorer\thumbcache_*.db"
)

foreach ($pattern in $cachePaths) {
    Get-Item $pattern -ErrorAction SilentlyContinue | ForEach-Object {
        Remove-Item $_.FullName -Force -ErrorAction SilentlyContinue
        Write-Host "Cleared: $($_.Name)" -ForegroundColor Green
    }
}

# Step 5: Restart Explorer
Write-Host ""
Write-Host "Step 5: Restarting Windows Explorer..." -ForegroundColor Yellow
try {
    Stop-Process -Name explorer -Force -ErrorAction Stop
    Start-Sleep -Seconds 3
    Start-Process explorer
    Write-Host "Explorer restarted" -ForegroundColor Green
}
catch {
    Write-Host "Please restart Explorer manually" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Reset Complete!" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Summary:" -ForegroundColor White
Write-Host "  - Removed $removedCount PWA registrations" -ForegroundColor White
Write-Host "  - Cleared all .pdf file associations" -ForegroundColor White
Write-Host "  - Cleared browser caches" -ForegroundColor White
Write-Host "  - Cleared Windows caches" -ForegroundColor White
Write-Host ""
Write-Host "IMPORTANT NEXT STEPS:" -ForegroundColor Red
Write-Host "  1. Close ALL browser windows (Edge/Chrome)" -ForegroundColor Yellow
Write-Host "  2. Go to edge://apps and UNINSTALL any PDFZaf entries" -ForegroundColor Yellow
Write-Host "  3. RESTART YOUR COMPUTER (recommended)" -ForegroundColor Yellow
Write-Host "  4. After restart, go to http://localhost:3000" -ForegroundColor Yellow
Write-Host "  5. Install the PWA fresh" -ForegroundColor Yellow
Write-Host ""
Write-Host "Note: PWAs cannot have submenus in Windows." -ForegroundColor Gray
Write-Host "The launcher page IS the correct solution." -ForegroundColor Gray
Write-Host ""
