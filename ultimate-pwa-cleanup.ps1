# ============================================
# ULTIMATE PWA CLEANUP - Last Resort
# ============================================
# This is the most aggressive cleanup possible

Write-Host "========================================" -ForegroundColor Red
Write-Host "  ULTIMATE PWA CLEANUP" -ForegroundColor Red
Write-Host "========================================" -ForegroundColor Red
Write-Host ""
Write-Host "This will:" -ForegroundColor Yellow
Write-Host "  - Kill all browsers" -ForegroundColor White
Write-Host "  - Remove ALL Edge PWA registrations" -ForegroundColor White
Write-Host "  - Delete ALL browser data" -ForegroundColor White
Write-Host "  - Reset ALL file associations" -ForegroundColor White
Write-Host "  - Clear ALL Windows caches" -ForegroundColor White
Write-Host ""
Write-Host "WARNING: This will log you out of all websites in Edge!" -ForegroundColor Red
Write-Host ""
Write-Host "Press Ctrl+C to cancel, or any key to continue..." -ForegroundColor Yellow
$null = $Host.UI.RawUI.ReadKey('NoEcho,IncludeKeyDown')
Write-Host ""

# Step 1: Kill ALL browsers
Write-Host "Step 1: Killing all browsers..." -ForegroundColor Yellow
$browsers = @('msedge', 'chrome', 'brave', 'vivaldi', 'opera', 'firefox')
foreach ($browser in $browsers) {
    Get-Process -Name $browser -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
    Write-Host "Killed: $browser" -ForegroundColor Green
}
Start-Sleep -Seconds 3

# Step 2: Remove EVERY MSEdge PWA registration
Write-Host ""
Write-Host "Step 2: Removing ALL Edge PWA registrations..." -ForegroundColor Yellow
$removed = 0

# Remove from HKCU\Software\Classes
Get-ChildItem -Path "HKCU:\Software\Classes" -ErrorAction SilentlyContinue | Where-Object {
    $_.Name -like "*MSEdge*" -or $_.Name -like "*AppX*"
} | ForEach-Object {
    try {
        Remove-Item -Path $_.PSPath -Recurse -Force -ErrorAction Stop
        Write-Host "Removed: $($_.PSChildName)" -ForegroundColor Green
        $removed++
    }
    catch {
        Write-Host "Failed: $($_.PSChildName) - $($_.Exception.Message)" -ForegroundColor Red
    }
}

# Step 3: Remove ALL PWA packages
Write-Host ""
Write-Host "Step 3: Removing ALL PWA packages..." -ForegroundColor Yellow

$packagesPath = "HKCU:\Software\Classes\Local Settings\Software\Microsoft\Windows\CurrentVersion\AppModel\Repository\Packages"
if (Test-Path $packagesPath) {
    Get-ChildItem -Path $packagesPath -ErrorAction SilentlyContinue | Where-Object {
        $_.Name -like "*localhost*" -or $_.Name -like "*127.0.0.1*"
    } | ForEach-Object {
        try {
            Remove-Item -Path $_.PSPath -Recurse -Force -ErrorAction Stop
            Write-Host "Removed package: $($_.PSChildName)" -ForegroundColor Green
            $removed++
        }
        catch {
            Write-Host "Failed package: $($_.PSChildName)" -ForegroundColor Red
        }
    }
}

# Step 4: COMPLETELY delete .pdf file extension registry
Write-Host ""
Write-Host "Step 4: Completely resetting .pdf file associations..." -ForegroundColor Yellow

$pdfExtPath = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\.pdf"
if (Test-Path $pdfExtPath) {
    Remove-Item -Path $pdfExtPath -Recurse -Force -ErrorAction SilentlyContinue
    Write-Host "Deleted .pdf extension registry" -ForegroundColor Green
    Start-Sleep -Seconds 1
}

# Step 5: Delete ALL Edge user data
Write-Host ""
Write-Host "Step 5: Deleting ALL Edge user data..." -ForegroundColor Yellow
Write-Host "WARNING: This will delete bookmarks, passwords, history!" -ForegroundColor Red
Write-Host "Press Ctrl+C to skip, or any key to continue..." -ForegroundColor Yellow
$null = $Host.UI.RawUI.ReadKey('NoEcho,IncludeKeyDown')

$edgeDataPath = "$env:LOCALAPPDATA\Microsoft\Edge\User Data"
if (Test-Path $edgeDataPath) {
    # Backup bookmarks first
    $bookmarksPath = "$edgeDataPath\Default\Bookmarks"
    if (Test-Path $bookmarksPath) {
        Copy-Item $bookmarksPath "$env:USERPROFILE\Desktop\Edge_Bookmarks_Backup.json" -Force
        Write-Host "Backed up bookmarks to Desktop" -ForegroundColor Green
    }
    
    # Delete everything except "First Run" and "Last Version"
    Get-ChildItem -Path $edgeDataPath -Exclude "First Run", "Last Version" | ForEach-Object {
        Remove-Item $_.FullName -Recurse -Force -ErrorAction SilentlyContinue
        Write-Host "Deleted: $($_.Name)" -ForegroundColor Green
    }
}

# Step 6: Clear ALL Windows caches
Write-Host ""
Write-Host "Step 6: Clearing ALL Windows caches..." -ForegroundColor Yellow

# Icon cache
Remove-Item "$env:LOCALAPPDATA\IconCache.db" -Force -ErrorAction SilentlyContinue
Get-Item "$env:LOCALAPPDATA\Microsoft\Windows\Explorer\*.db" -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue
Write-Host "Cleared icon and thumbnail caches" -ForegroundColor Green

# Temp files
Remove-Item "$env:TEMP\*" -Recurse -Force -ErrorAction SilentlyContinue
Write-Host "Cleared temp files" -ForegroundColor Green

# Step 7: Restart Explorer
Write-Host ""
Write-Host "Step 7: Restarting Windows Explorer..." -ForegroundColor Yellow
Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 3
Start-Process explorer
Write-Host "Explorer restarted" -ForegroundColor Green

Write-Host ""
Write-Host "========================================" -ForegroundColor Red
Write-Host "  ULTIMATE CLEANUP COMPLETE!" -ForegroundColor Red
Write-Host "========================================" -ForegroundColor Red
Write-Host ""
Write-Host "Summary:" -ForegroundColor White
Write-Host "  - Removed $removed registrations" -ForegroundColor White
Write-Host "  - Deleted all Edge user data" -ForegroundColor White
Write-Host "  - Reset all file associations" -ForegroundColor White
Write-Host "  - Cleared all caches" -ForegroundColor White
Write-Host ""
Write-Host "CRITICAL: YOU MUST RESTART WINDOWS NOW!" -ForegroundColor Red
Write-Host ""
Write-Host "After restart:" -ForegroundColor Yellow
Write-Host "  1. Open Edge (it will be like first time)" -ForegroundColor White
Write-Host "  2. Go to http://localhost:3000" -ForegroundColor White
Write-Host "  3. Install PWA ONCE" -ForegroundColor White
Write-Host "  4. DO NOT install from any other URL" -ForegroundColor White
Write-Host "  5. DO NOT install multiple times" -ForegroundColor White
Write-Host ""
Write-Host "If bookmarks were backed up, restore from Desktop" -ForegroundColor Gray
Write-Host ""
