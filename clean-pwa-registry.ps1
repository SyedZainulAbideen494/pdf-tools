# ============================================
# PWA File Handler Registry Cleaner
# ============================================
# This script removes old PWA file handler registrations from Windows
# Run as Administrator for best results

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  PWA File Handler Registry Cleaner" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Function to safely remove registry key
function Remove-RegistryKeySafe {
    param([string]$Path)
    
    if (Test-Path $Path) {
        try {
            Remove-Item -Path $Path -Recurse -Force -ErrorAction Stop
            Write-Host "Removed: $Path" -ForegroundColor Green
            return $true
        }
        catch {
            Write-Host "Failed to remove: $Path" -ForegroundColor Red
            Write-Host "  Error: $($_.Exception.Message)" -ForegroundColor Yellow
            return $false
        }
    }
    else {
        Write-Host "Not found: $Path" -ForegroundColor Gray
        return $false
    }
}

Write-Host "Step 1: Searching for PDFZaf PWA registrations..." -ForegroundColor Yellow
Write-Host ""

# Find all MSEdge PWA registrations that might be PDFZaf
$edgeKeys = Get-ChildItem -Path "HKCU:\Software\Classes" -ErrorAction SilentlyContinue | Where-Object { $_.Name -like "*MSEdge*" }

$removedCount = 0

foreach ($key in $edgeKeys) {
    $appPath = Join-Path $key.PSPath "Application"
    
    if (Test-Path $appPath) {
        $appProps = Get-ItemProperty -Path $appPath -ErrorAction SilentlyContinue
        
        # Check if this is a PDFZaf PWA (look for localhost or pdfzaf in properties)
        $isPdfZaf = $false
        
        foreach ($prop in $appProps.PSObject.Properties) {
            if ($prop.Value -match "pdfzaf|localhost.*3000|pdf-tools") {
                $isPdfZaf = $true
                break
            }
        }
        
        if ($isPdfZaf) {
            Write-Host "Found PDFZaf PWA: $($key.PSChildName)" -ForegroundColor Cyan
            $keyPath = "HKCU:\Software\Classes\$($key.PSChildName)"
            if (Remove-RegistryKeySafe -Path $keyPath) {
                $removedCount++
            }
        }
    }
}

Write-Host ""
Write-Host "Step 2: Cleaning .pdf file extension associations..." -ForegroundColor Yellow
Write-Host ""

# Clean up .pdf OpenWithList (removes from "Open With" menu)
$openWithList = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\.pdf\OpenWithList"
if (Test-Path $openWithList) {
    $values = Get-Item -Path $openWithList | Select-Object -ExpandProperty Property
    foreach ($value in $values) {
        if ($value -match "msedge|pdfzaf") {
            try {
                Remove-ItemProperty -Path $openWithList -Name $value -ErrorAction Stop
                Write-Host "Removed OpenWithList entry: $value" -ForegroundColor Green
                $removedCount++
            }
            catch {
                Write-Host "Failed to remove: $value" -ForegroundColor Red
            }
        }
    }
}

# Clean up .pdf OpenWithProgids
$openWithProgids = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\.pdf\OpenWithProgids"
if (Test-Path $openWithProgids) {
    $values = Get-Item -Path $openWithProgids | Select-Object -ExpandProperty Property
    foreach ($value in $values) {
        if ($value -match "MSEdge|pdfzaf") {
            try {
                Remove-ItemProperty -Path $openWithProgids -Name $value -ErrorAction Stop
                Write-Host "Removed OpenWithProgids entry: $value" -ForegroundColor Green
                $removedCount++
            }
            catch {
                Write-Host "Failed to remove: $value" -ForegroundColor Red
            }
        }
    }
}

Write-Host ""
Write-Host "Step 3: Clearing Explorer cache..." -ForegroundColor Yellow
Write-Host ""

# Clear icon cache
$iconCache = "$env:LOCALAPPDATA\IconCache.db"
if (Test-Path $iconCache) {
    try {
        Remove-Item -Path $iconCache -Force -ErrorAction Stop
        Write-Host "Cleared icon cache" -ForegroundColor Green
    }
    catch {
        Write-Host "Icon cache in use (will clear on restart)" -ForegroundColor Yellow
    }
}

# Restart Explorer to apply changes
Write-Host ""
Write-Host "Step 4: Restarting Windows Explorer..." -ForegroundColor Yellow
try {
    Stop-Process -Name explorer -Force -ErrorAction Stop
    Start-Sleep -Seconds 2
    Start-Process explorer
    Write-Host "Explorer restarted" -ForegroundColor Green
}
catch {
    Write-Host "Please restart Explorer manually" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Cleanup Complete!" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Summary:" -ForegroundColor White
Write-Host "  - Removed $removedCount registry entries" -ForegroundColor White
Write-Host ""
Write-Host "Next Steps:" -ForegroundColor Yellow
Write-Host "  1. Close all Edge/Chrome browser windows" -ForegroundColor White
Write-Host "  2. Reinstall the PWA from http://localhost:3000" -ForegroundColor White
Write-Host "  3. Right-click a PDF and select Open with to verify" -ForegroundColor White
Write-Host ""
Write-Host "Note: If duplicates persist, restart Windows" -ForegroundColor Gray
Write-Host ""
