# Check currently installed PWAs
Write-Host "Checking Edge installed apps..." -ForegroundColor Cyan
Write-Host ""

# Check registry for all MSEdge PWA apps
$edgeApps = Get-ChildItem -Path "HKCU:\Software\Classes" -ErrorAction SilentlyContinue | Where-Object {
    $_.Name -like "*MSEdge*"
}

Write-Host "Found $($edgeApps.Count) Edge PWA registrations:" -ForegroundColor Yellow
Write-Host ""

foreach ($app in $edgeApps) {
    $appPath = Join-Path $app.PSPath "Application"
    if (Test-Path $appPath) {
        $props = Get-ItemProperty -Path $appPath -ErrorAction SilentlyContinue
        
        Write-Host "Registry Key: $($app.PSChildName)" -ForegroundColor White
        
        # Try to find app name and URL
        foreach ($prop in $props.PSObject.Properties) {
            if ($prop.Name -like "*Name*" -or $prop.Name -like "*URL*" -or $prop.Name -like "*Path*") {
                Write-Host "  $($prop.Name): $($prop.Value)" -ForegroundColor Gray
            }
        }
        
        # Check if it's PDFZaf
        $isPdfZaf = $false
        foreach ($prop in $props.PSObject.Properties) {
            if ($prop.Value -match "pdfzaf|localhost.*3000|pdf-tools") {
                $isPdfZaf = $true
                break
            }
        }
        
        if ($isPdfZaf) {
            Write-Host "  >>> THIS IS PDFZAF <<<" -ForegroundColor Red
        }
        
        Write-Host ""
    }
}

Write-Host ""
Write-Host "MANUAL ACTION REQUIRED:" -ForegroundColor Red
Write-Host "1. Open Edge and go to: edge://apps" -ForegroundColor Yellow
Write-Host "2. Take a screenshot of what you see" -ForegroundColor Yellow
Write-Host "3. Uninstall ALL PDFZaf entries" -ForegroundColor Yellow
Write-Host ""
