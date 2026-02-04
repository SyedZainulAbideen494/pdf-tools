# PDFZaf - Docker Push Script
# Prompts for Docker Hub username, token (password), and tag name, then pushes the image.

$ErrorActionPreference = "Stop"

Write-Host "================================================" -ForegroundColor Cyan
Write-Host "   PDFZaf - Docker Hub Push" -ForegroundColor Cyan
Write-Host "================================================" -ForegroundColor Cyan
Write-Host ""

# Check Docker
try {
    $null = docker --version
} catch {
    Write-Host "[ERROR] Docker is not installed or not in PATH." -ForegroundColor Red
    exit 1
}

docker info 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERROR] Docker daemon is not running. Please start Docker Desktop." -ForegroundColor Red
    exit 1
}

# Default image name (local image built by this project)
$DefaultImageName = "pdfzaf"

# Prompt for username
$Username = Read-Host "Docker Hub username"
if ([string]::IsNullOrWhiteSpace($Username)) {
    Write-Host "[ERROR] Username is required." -ForegroundColor Red
    exit 1
}

# Prompt for token (masked)
$SecureToken = Read-Host "Docker Hub token (or password)" -AsSecureString
$Bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($SecureToken)
try {
    $Token = [System.Runtime.InteropServices.Marshal]::PtrToStringBSTR($Bstr)
} finally {
    [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($Bstr)
}
if ([string]::IsNullOrWhiteSpace($Token)) {
    Write-Host "[ERROR] Token is required." -ForegroundColor Red
    exit 1
}

# Prompt for tag name
$TagName = Read-Host "Tag name (e.g. latest, v1.0)"
if ([string]::IsNullOrWhiteSpace($TagName)) {
    $TagName = "latest"
}

# Optional: image/repo name on Hub (default same as local)
$ImageName = Read-Host "Image/repo name on Docker Hub (default: $DefaultImageName)"
if ([string]::IsNullOrWhiteSpace($ImageName)) {
    $ImageName = $DefaultImageName
}

Write-Host ""
Write-Host "[INFO] Logging in to Docker Hub..." -ForegroundColor Yellow
$Token | docker login -u $Username --password-stdin 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERROR] Docker Hub login failed. Check username and token." -ForegroundColor Red
    exit 1
}
Write-Host "[OK] Logged in." -ForegroundColor Green

$RemoteImage = "${Username}/${ImageName}:${TagName}"
Write-Host "[INFO] Tagging local image as $RemoteImage ..." -ForegroundColor Yellow
docker tag "${DefaultImageName}:latest" $RemoteImage
if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERROR] Tag failed. Ensure the image '${DefaultImageName}:latest' exists (run build first)." -ForegroundColor Red
    exit 1
}

Write-Host "[INFO] Pushing $RemoteImage ..." -ForegroundColor Yellow
docker push $RemoteImage
if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERROR] Push failed." -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "================================================" -ForegroundColor Green
Write-Host "   SUCCESS: Pushed $RemoteImage" -ForegroundColor Green
Write-Host "   https://hub.docker.com/r/$Username/$ImageName" -ForegroundColor Green
Write-Host "================================================" -ForegroundColor Green
