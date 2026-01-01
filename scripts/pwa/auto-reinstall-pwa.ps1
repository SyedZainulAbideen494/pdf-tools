# ============================================
# Auto-Uninstall and Reinstall PWA
# ============================================
# This script automatically removes existing PWA installations
# before allowing a new installation

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  PDFZaf PWA Auto-Installer" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Step 1: Check for existing installations
Write-Host "Step 1: Checking for existing PDFZaf installations..." -ForegroundColor Yellow
Write-Host ""

$existingApps = @()
Get-ChildItem -Path "HKCU:\Software\Classes" -ErrorAction SilentlyContinue | Where-Object {
    $_.Name -like "*MSEdge*"
} | ForEach-Object {
    $appPath = Join-Path $_.PSPath "Application"
    if (Test-Path $appPath) {
        $props = Get-ItemProperty -Path $appPath -ErrorAction SilentlyContinue
        foreach ($prop in $props.PSObject.Properties) {
            if ($prop.Value -match "pdfzaf|localhost.*3000|pdf-tools") {
                $existingApps += $_.PSChildName
                Write-Host "Found existing installation: $($_.PSChildName)" -ForegroundColor Yellow
                break
            }
        }
    }
}

if ($existingApps.Count -eq 0) {
    Write-Host "No existing installations found" -ForegroundColor Green
}
else {
    Write-Host ""
    Write-Host "Found $($existingApps.Count) existing installation(s)" -ForegroundColor Yellow
    Write-Host "These will be removed automatically" -ForegroundColor Yellow
}

# Step 2: Kill all browser processes
Write-Host ""
Write-Host "Step 2: Closing all browsers..." -ForegroundColor Yellow

$browsers = @('msedge', 'chrome', 'brave')
$killed = $false
foreach ($browser in $browsers) {
    $processes = Get-Process -Name $browser -ErrorAction SilentlyContinue
    if ($processes) {
        Stop-Process -Name $browser -Force -ErrorAction SilentlyContinue
        Write-Host "Closed: $browser" -ForegroundColor Green
        $killed = $true
    }
}

if ($killed) {
    Write-Host "Waiting for browsers to close..." -ForegroundColor Gray
    Start-Sleep -Seconds 3
}
else {
    Write-Host "No browsers were running" -ForegroundColor Gray
}

# Step 3: Remove existing PWA registrations
if ($existingApps.Count -gt 0) {
    Write-Host ""
    Write-Host "Step 3: Removing existing PWA registrations..." -ForegroundColor Yellow
    
    foreach ($appKey in $existingApps) {
        try {
            $keyPath = "HKCU:\Software\Classes\$appKey"
            Remove-Item -Path $keyPath -Recurse -Force -ErrorAction Stop
            Write-Host "Removed: $appKey" -ForegroundColor Green
        }
        catch {
            Write-Host "Failed to remove: $appKey" -ForegroundColor Red
            Write-Host "Error: $($_.Exception.Message)" -ForegroundColor Red
        }
    }
}

# Step 4: Remove PWA packages
Write-Host ""
Write-Host "Step 4: Removing PWA packages..." -ForegroundColor Yellow

$packagesPath = "HKCU:\Software\Classes\Local Settings\Software\Microsoft\Windows\CurrentVersion\AppModel\Repository\Packages"
if (Test-Path $packagesPath) {
    $removed = 0
    Get-ChildItem -Path $packagesPath -ErrorAction SilentlyContinue | Where-Object {
        $_.Name -like "*localhost*"
    } | ForEach-Object {
        try {
            Remove-Item -Path $_.PSPath -Recurse -Force -ErrorAction Stop
            Write-Host "Removed package: $($_.PSChildName)" -ForegroundColor Green
            $removed++
        }
        catch {
            Write-Host "Failed to remove package: $($_.PSChildName)" -ForegroundColor Red
        }
    }
    
    if ($removed -eq 0) {
        Write-Host "No packages to remove" -ForegroundColor Gray
    }
}

# Step 5: Clear browser caches
Write-Host ""
Write-Host "Step 5: Clearing browser caches..." -ForegroundColor Yellow

$cachePaths = @(
    "$env:LOCALAPPDATA\Microsoft\Edge\User Data\Default\Service Worker",
    "$env:LOCALAPPDATA\Microsoft\Edge\User Data\Default\Cache",
    "$env:LOCALAPPDATA\Microsoft\Edge\User Data\Default\Code Cache"
)

foreach ($path in $cachePaths) {
    if (Test-Path $path) {
        Remove-Item "$path\*" -Recurse -Force -ErrorAction SilentlyContinue
        Write-Host "Cleared: $(Split-Path $path -Leaf)" -ForegroundColor Green
    }
}

# Step 6: Clear .pdf file associations (optional)
Write-Host ""
Write-Host "Step 6: Clearing .pdf file associations..." -ForegroundColor Yellow

$pdfExtPath = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\.pdf"
$subKeys = @("OpenWithList", "OpenWithProgids")

foreach ($subKey in $subKeys) {
    $fullPath = Join-Path $pdfExtPath $subKey
    if (Test-Path $fullPath) {
        $values = Get-Item -Path $fullPath -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Property
        foreach ($value in $values) {
            if ($value -match "MSEdge|pdfzaf") {
                Remove-ItemProperty -Path $fullPath -Name $value -ErrorAction SilentlyContinue
                Write-Host "Removed association: $value" -ForegroundColor Green
            }
        }
    }
}

# Step 7: Restart Explorer
Write-Host ""
Write-Host "Step 7: Restarting Windows Explorer..." -ForegroundColor Yellow
Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 2
Start-Process explorer
Write-Host "Explorer restarted" -ForegroundColor Green

# Step 8: Wait and verify
Write-Host ""
Write-Host "Step 8: Waiting for cleanup to complete..." -ForegroundColor Yellow
Start-Sleep -Seconds 3

# Verify cleanup
$remaining = @()
Get-ChildItem -Path "HKCU:\Software\Classes" -ErrorAction SilentlyContinue | Where-Object {
    $_.Name -like "*MSEdge*"
} | ForEach-Object {
    $appPath = Join-Path $_.PSPath "Application"
    if (Test-Path $appPath) {
        $props = Get-ItemProperty -Path $appPath -ErrorAction SilentlyContinue
        foreach ($prop in $props.PSObject.Properties) {
            if ($prop.Value -match "pdfzaf|localhost.*3000|pdf-tools") {
                $remaining += $_.PSChildName
                break
            }
        }
    }
}

if ($remaining.Count -eq 0) {
    Write-Host "Cleanup verified - no PDFZaf registrations found" -ForegroundColor Green
}
else {
    Write-Host "WARNING: $($remaining.Count) registration(s) still exist!" -ForegroundColor Red
    foreach ($key in $remaining) {
        Write-Host "  - $key" -ForegroundColor Yellow
    }
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Cleanup Complete!" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "NEXT STEPS:" -ForegroundColor Yellow
Write-Host ""
Write-Host "1. Open Microsoft Edge (fresh window)" -ForegroundColor White
Write-Host "2. Go to: http://localhost:3000" -ForegroundColor White
Write-Host "3. Click the install icon in the address bar" -ForegroundColor White
Write-Host "4. Click 'Install'" -ForegroundColor White
Write-Host ""
Write-Host "IMPORTANT RULES:" -ForegroundColor Red
Write-Host "  - Only install ONCE" -ForegroundColor Yellow
Write-Host "  - Only install from http://localhost:3000" -ForegroundColor Yellow
Write-Host "  - Do NOT install from multiple browsers" -ForegroundColor Yellow
Write-Host "  - If you need to reinstall, run this script again first" -ForegroundColor Yellow
Write-Host ""
Write-Host "After installation, test with a PDF file:" -ForegroundColor Cyan
Write-Host "  Right-click PDF -> Open with -> PDFZaf" -ForegroundColor White
Write-Host ""
Write-Host "You should see:" -ForegroundColor Green
Write-Host "  - Only ONE PDFZaf entry in 'Open with' menu" -ForegroundColor White
Write-Host "  - Only ONE file being opened" -ForegroundColor White
Write-Host "  - The Launcher page with tool options" -ForegroundColor White
Write-Host ""
