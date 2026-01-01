# ============================================
# Nuclear PWA Cleanup - Complete Removal
# ============================================
# This script performs the most aggressive cleanup possible

Write-Host "========================================" -ForegroundColor Red
Write-Host "  NUCLEAR PWA CLEANUP" -ForegroundColor Red
Write-Host "========================================" -ForegroundColor Red
Write-Host ""
Write-Host "WARNING: This will remove ALL Edge PWA registrations!" -ForegroundColor Yellow
Write-Host "Press Ctrl+C to cancel, or any key to continue..." -ForegroundColor Yellow
$null = $Host.UI.RawUI.ReadKey('NoEcho,IncludeKeyDown')
Write-Host ""

# Step 1: Kill all browser processes
Write-Host "Step 1: Killing all browser processes..." -ForegroundColor Yellow
$browsers = @('msedge', 'chrome', 'brave', 'vivaldi', 'opera')
foreach ($browser in $browsers) {
    Get-Process -Name $browser -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
    Write-Host "Killed: $browser" -ForegroundColor Green
}
Start-Sleep -Seconds 2

# Step 2: Remove ALL MSEdge PWA registrations
Write-Host ""
Write-Host "Step 2: Removing ALL Edge PWA registrations..." -ForegroundColor Yellow
$removedCount = 0

# Remove from HKCU\Software\Classes
$classesPath = "HKCU:\Software\Classes"
Get-ChildItem -Path $classesPath -ErrorAction SilentlyContinue | Where-Object { 
    $_.Name -like "*MSEdge*" -or $_.Name -like "*pdfzaf*" -or $_.Name -like "*localhost*"
} | ForEach-Object {
    try {
        Remove-Item -Path $_.PSPath -Recurse -Force -ErrorAction Stop
        Write-Host "Removed: $($_.PSChildName)" -ForegroundColor Green
        $removedCount++
    }
    catch {
        Write-Host "Failed: $($_.PSChildName)" -ForegroundColor Red
    }
}

# Remove from Local Settings
$localSettingsPath = "HKCU:\Software\Classes\Local Settings\Software\Microsoft\Windows\CurrentVersion\AppModel\Repository\Packages"
if (Test-Path $localSettingsPath) {
    Get-ChildItem -Path $localSettingsPath -ErrorAction SilentlyContinue | Where-Object {
        $_.Name -like "*localhost*" -or $_.Name -like "*pdfzaf*"
    } | ForEach-Object {
        try {
            Remove-Item -Path $_.PSPath -Recurse -Force -ErrorAction Stop
            Write-Host "Removed package: $($_.PSChildName)" -ForegroundColor Green
            $removedCount++
        }
        catch {
            Write-Host "Failed package: $($_.PSChildName)" -ForegroundColor Red
        }
    }
}

# Step 3: Completely reset .pdf file associations
Write-Host ""
Write-Host "Step 3: Completely resetting .pdf file associations..." -ForegroundColor Yellow

$pdfExtPath = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\.pdf"
if (Test-Path $pdfExtPath) {
    # Remove the entire .pdf extension key
    Remove-Item -Path $pdfExtPath -Recurse -Force -ErrorAction SilentlyContinue
    Write-Host "Removed entire .pdf extension registry key" -ForegroundColor Green
    
    # Recreate it empty
    New-Item -Path $pdfExtPath -Force | Out-Null
    Write-Host "Recreated clean .pdf extension key" -ForegroundColor Green
}

# Step 4: Clear ALL browser data
Write-Host ""
Write-Host "Step 4: Clearing ALL browser PWA data..." -ForegroundColor Yellow

$edgeDataPaths = @(
    "$env:LOCALAPPDATA\Microsoft\Edge\User Data\Default",
    "$env:LOCALAPPDATA\Microsoft\Edge\User Data\Profile 1",
    "$env:LOCALAPPDATA\Microsoft\Edge\User Data\Profile 2"
)

foreach ($profilePath in $edgeDataPaths) {
    if (Test-Path $profilePath) {
        $folders = @('Service Worker', 'Cache', 'Code Cache', 'GPUCache', 'Storage', 'IndexedDB')
        foreach ($folder in $folders) {
            $fullPath = Join-Path $profilePath $folder
            if (Test-Path $fullPath) {
                Remove-Item "$fullPath\*" -Recurse -Force -ErrorAction SilentlyContinue
                Write-Host "Cleared: $folder" -ForegroundColor Green
            }
        }
    }
}

# Step 5: Clear Windows caches
Write-Host ""
Write-Host "Step 5: Clearing ALL Windows caches..." -ForegroundColor Yellow

# Icon cache
Get-Item "$env:LOCALAPPDATA\IconCache.db" -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue
Get-Item "$env:LOCALAPPDATA\Microsoft\Windows\Explorer\*.db" -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue
Write-Host "Cleared all icon and thumbnail caches" -ForegroundColor Green

# Step 6: Clear Edge PWA storage
Write-Host ""
Write-Host "Step 6: Clearing Edge PWA storage..." -ForegroundColor Yellow

$edgePwaPath = "$env:LOCALAPPDATA\Microsoft\Edge\User Data\Default\Web Applications"
if (Test-Path $edgePwaPath) {
    Remove-Item "$edgePwaPath\*" -Recurse -Force -ErrorAction SilentlyContinue
    Write-Host "Cleared Edge PWA storage" -ForegroundColor Green
}

# Step 7: Remove from Windows Apps registry
Write-Host ""
Write-Host "Step 7: Cleaning Windows Apps registry..." -ForegroundColor Yellow

$appsPath = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall"
if (Test-Path $appsPath) {
    Get-ChildItem -Path $appsPath -ErrorAction SilentlyContinue | Where-Object {
        $props = Get-ItemProperty -Path $_.PSPath -ErrorAction SilentlyContinue
        $props.DisplayName -like "*PDFZaf*" -or $props.DisplayName -like "*localhost*"
    } | ForEach-Object {
        try {
            Remove-Item -Path $_.PSPath -Recurse -Force -ErrorAction Stop
            Write-Host "Removed app registration: $($_.PSChildName)" -ForegroundColor Green
        }
        catch {
            Write-Host "Failed app registration: $($_.PSChildName)" -ForegroundColor Red
        }
    }
}

# Step 8: Restart Explorer
Write-Host ""
Write-Host "Step 8: Restarting Windows Explorer..." -ForegroundColor Yellow
Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 3
Start-Process explorer
Write-Host "Explorer restarted" -ForegroundColor Green

Write-Host ""
Write-Host "========================================" -ForegroundColor Red
Write-Host "  NUCLEAR CLEANUP COMPLETE!" -ForegroundColor Red
Write-Host "========================================" -ForegroundColor Red
Write-Host ""
Write-Host "Summary:" -ForegroundColor White
Write-Host "  - Removed $removedCount PWA registrations" -ForegroundColor White
Write-Host "  - Completely reset .pdf file associations" -ForegroundColor White
Write-Host "  - Cleared all browser caches" -ForegroundColor White
Write-Host "  - Cleared all Windows caches" -ForegroundColor White
Write-Host ""
Write-Host "CRITICAL NEXT STEPS:" -ForegroundColor Red
Write-Host "  1. RESTART YOUR COMPUTER NOW" -ForegroundColor Yellow
Write-Host "  2. After restart, open Edge" -ForegroundColor Yellow
Write-Host "  3. Go to edge://apps and verify NO PDFZaf entries exist" -ForegroundColor Yellow
Write-Host "  4. Go to http://localhost:3000" -ForegroundColor Yellow
Write-Host "  5. Install the PWA ONCE" -ForegroundColor Yellow
Write-Host "  6. Test with a single PDF file" -ForegroundColor Yellow
Write-Host ""
Write-Host "If you still see duplicates after this, Windows may need" -ForegroundColor Gray
Write-Host "a clean boot or there is a deeper system cache issue." -ForegroundColor Gray
Write-Host ""
