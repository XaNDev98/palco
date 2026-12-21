# Gera os ícones PNG do Palco (mesmo desenho do favicon.svg): powershell -File banda/tools/icones.ps1
Add-Type -AssemblyName System.Drawing
$dir = Join-Path $PSScriptRoot '..\icons'

function Desenhar([int]$tam, [bool]$cheio, [string]$arquivo) {
  $bmp = New-Object System.Drawing.Bitmap $tam, $tam
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.Clear([System.Drawing.Color]::Transparent)
  $s = $tam / 64.0
  $pincel = New-Object System.Drawing.Drawing2D.LinearGradientBrush (New-Object System.Drawing.Point 0, 0), (New-Object System.Drawing.Point $tam, $tam), ([System.Drawing.Color]::FromArgb(255, 255, 178, 63)), ([System.Drawing.Color]::FromArgb(255, 255, 123, 63))
  if ($cheio) {
    $g.FillRectangle($pincel, 0, 0, $tam, $tam)
    $esc = 0.72; $off = $tam * (1 - $esc) / 2
  } else {
    $r = 15 * $s
    $p = New-Object System.Drawing.Drawing2D.GraphicsPath
    $p.AddArc(0, 0, 2 * $r, 2 * $r, 180, 90); $p.AddArc($tam - 2 * $r, 0, 2 * $r, 2 * $r, 270, 90)
    $p.AddArc($tam - 2 * $r, $tam - 2 * $r, 2 * $r, 2 * $r, 0, 90); $p.AddArc(0, $tam - 2 * $r, 2 * $r, 2 * $r, 90, 90)
    $p.CloseFigure(); $g.FillPath($pincel, $p)
    $esc = 1.0; $off = 0
  }
  $escuro = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 26, 18, 6))
  foreach ($b in @(@(14, 34, 16), @(24, 24, 26), @(34, 14, 36), @(44, 28, 22))) {
    $x = $off + $b[0] * $s * $esc; $y = $off + $b[1] * $s * $esc; $w = 6 * $s * $esc; $h = $b[2] * $s * $esc
    $pp = New-Object System.Drawing.Drawing2D.GraphicsPath
    $rr = $w / 2
    $pp.AddArc($x, $y, $w, $w, 180, 180); $pp.AddArc($x, $y + $h - $w, $w, $w, 0, 180); $pp.CloseFigure()
    $g.FillPath($escuro, $pp)
  }
  $bmp.Save((Join-Path $dir $arquivo), [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
}
Desenhar 192 $false 'icon-192.png'
Desenhar 512 $false 'icon-512.png'
Desenhar 512 $true 'maskable-512.png'
Desenhar 180 $true 'apple-touch-icon.png'
