Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot

function New-Crop {
    param(
        [string]$Source,
        [string]$Target,
        [int]$X,
        [int]$Y,
        [int]$W,
        [int]$H,
        [int]$OutW = 0,
        [int]$OutH = 0
    )

    if ($OutW -le 0) { $OutW = $W }
    if ($OutH -le 0) { $OutH = $H }

    $image = [System.Drawing.Image]::FromFile($Source)
    $bitmap = New-Object System.Drawing.Bitmap($OutW, $OutH)
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality

    $sourceRect = New-Object System.Drawing.Rectangle($X, $Y, $W, $H)
    $destRect = New-Object System.Drawing.Rectangle(0, 0, $OutW, $OutH)
    $graphics.DrawImage($image, $destRect, $sourceRect, [System.Drawing.GraphicsUnit]::Pixel)

    $codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() |
        Where-Object { $_.MimeType -eq "image/jpeg" }

    $parameters = New-Object System.Drawing.Imaging.EncoderParameters(1)
    $parameters.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter(
        [System.Drawing.Imaging.Encoder]::Quality, 88
    )

    $bitmap.Save($Target, $codec, $parameters)

    $graphics.Dispose()
    $bitmap.Dispose()
    $image.Dispose()

    Write-Output ("{0} -> {1}x{2}" -f (Split-Path -Leaf $Target), $OutW, $OutH)
}

New-Crop -Source "$root\images\homecare.jpg" -Target "$root\images\hero-care.jpg" -X 700 -Y 80 -W 700 -H 525
New-Crop -Source "$root\images\caregiver.jpg" -Target "$root\images\about-care.jpg" -X 360 -Y 70 -W 800 -H 600
New-Crop -Source "$root\images\about.jpg" -Target "$root\images\caregiver-care.jpg" -X 545 -Y 100 -W 650 -H 487
New-Crop -Source "$root\images\homecare.jpg" -Target "$root\images\og-image.jpg" -X 650 -Y 165 -W 750 -H 394 -OutW 1200 -OutH 630
