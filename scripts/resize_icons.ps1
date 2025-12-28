Add-Type -AssemblyName System.Drawing
$src = "C:\xampp\htdocs\pdf-tools\docker\public\PDFZAF.png"
$publicDir = "C:\xampp\htdocs\pdf-tools\public"

if (Test-Path $src) {
    $img = [System.Drawing.Image]::FromFile($src)
    
    function Resize-Image($destPath, $size) {
        $bmp = New-Object System.Drawing.Bitmap($size, $size)
        $g = [System.Drawing.Graphics]::FromImage($bmp)
        
        # Clear with transparent/white if needed (default matches image transparency)
        $g.Clear([System.Drawing.Color]::White)
        
        $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
        $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
        
        # Calculate aspect ratio to fit
        $ratio = [Math]::Min($size / $img.Width, $size / $img.Height)
        $newWidth = [int]($img.Width * $ratio)
        $newHeight = [int]($img.Height * $ratio)
        $posX = [int](($size - $newWidth) / 2)
        $posY = [int](($size - $newHeight) / 2)
        
        $g.DrawImage($img, $posX, $posY, $newWidth, $newHeight)
        
        $bmp.Save($destPath, [System.Drawing.Imaging.ImageFormat]::Png)
        $g.Dispose()
        $bmp.Dispose()
    }

    Write-Host "Generating PWA icons from $src ..."
    
    # 192x192
    Resize-Image "$publicDir\pwa-192x192.png" 192
    
    # 512x512
    Resize-Image "$publicDir\pwa-512x512.png" 512
    
    # Favicon (PNG 32x32)
    Resize-Image "$publicDir\favicon.ico" 32
    
    # App Icon (512)
    Resize-Image "$publicDir\PDF-Zaf-Icon.png" 512
    
    $img.Dispose()
    Write-Host "Icons generated successfully at $publicDir"
} else {
    Write-Error "Source icon not found at $src"
}
