Add-Type -AssemblyName System.Drawing
$src = "C:\xampp\htdocs\pdf-tools\public\PDF-Gator-Icon-v2.png"
if (Test-Path $src) {
    $img = [System.Drawing.Image]::FromFile($src)
    
    # 192x192
    $bmp192 = New-Object System.Drawing.Bitmap(192, 192)
    $g192 = [System.Drawing.Graphics]::FromImage($bmp192)
    $g192.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g192.DrawImage($img, 0, 0, 192, 192)
    $bmp192.Save("C:\xampp\htdocs\pdf-tools\public\pwa-192x192.png", [System.Drawing.Imaging.ImageFormat]::Png)
    
    # 512x512
    $bmp512 = New-Object System.Drawing.Bitmap(512, 512)
    $g512 = [System.Drawing.Graphics]::FromImage($bmp512)
    $g512.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g512.DrawImage($img, 0, 0, 512, 512)
    $bmp512.Save("C:\xampp\htdocs\pdf-tools\public\pwa-512x512.png", [System.Drawing.Imaging.ImageFormat]::Png)
    
    $bmp192.Dispose()
    $g192.Dispose()
    $bmp512.Dispose()
    $g512.Dispose()
    $img.Dispose()
    Write-Host "Icons generated successfully."
} else {
    Write-Error "Source icon not found at $src"
}
