# Small helpers for the player sprite work (Windows PowerShell, System.Drawing).
# Usage: . .\sprite-tools.ps1   then call the functions below.
Add-Type -AssemblyName System.Drawing

function Get-Bounds([string]$path) {
  $b = [System.Drawing.Bitmap]::FromFile($path)
  $minx = 999; $miny = 999; $maxx = -1; $maxy = -1
  for ($y = 0; $y -lt $b.Height; $y++) { for ($x = 0; $x -lt $b.Width; $x++) {
    if ($b.GetPixel($x, $y).A -gt 0) {
      if ($x -lt $minx) { $minx = $x }; if ($x -gt $maxx) { $maxx = $x }
      if ($y -lt $miny) { $miny = $y }; if ($y -gt $maxy) { $maxy = $y } } } }
  $b.Dispose()
  [pscustomobject]@{ X0 = $minx; X1 = $maxx; Y0 = $miny; Y1 = $maxy; W = $maxx - $minx + 1; H = $maxy - $miny + 1 }
}

# Draws a grid of images (rows of paths, $null for an empty cell) at $scale on a brown backdrop.
function New-PreviewSheet([object[]]$rows, [string]$out, [int]$scale = 8, [int]$cell = 32, [int]$gap = 4) {
  $cols = 0; foreach ($i in 0..($rows.Count - 1)) { if ($rows[$i].Count -gt $cols) { $cols = $rows[$i].Count } }
  $cw = $cell * $scale; $w = $cols * ($cw + $gap) + $gap; $h = $rows.Count * ($cw + $gap) + $gap
  $sheet = New-Object System.Drawing.Bitmap $w, $h
  $g = [System.Drawing.Graphics]::FromImage($sheet)
  $g.InterpolationMode = 'NearestNeighbor'; $g.PixelOffsetMode = 'Half'
  $g.Clear([System.Drawing.Color]::FromArgb(255, 90, 60, 45))
  for ($r = 0; $r -lt $rows.Count; $r++) { $row = $rows[$r]
    for ($c = 0; $c -lt $row.Count; $c++) { $p = $row[$c]; if (-not $p) { continue }
      $b = [System.Drawing.Bitmap]::FromFile($p)
      # Drawn at its own size times $scale, centred in the cell (smaller sprites are not stretched).
      $iw = $b.Width * $scale; $ih = $b.Height * $scale
      $g.DrawImage($b, $gap + $c * ($cw + $gap) + [int](($cw - $iw) / 2), $gap + $r * ($cw + $gap) + [int](($cw - $ih) / 2), $iw, $ih); $b.Dispose() } }
  $g.Dispose(); $sheet.Save($out); $sheet.Dispose()
}

# Stacks same-size PNGs (first = bottom) into one PNG.
function Merge-Layers([string[]]$paths, [string]$out) {
  $first = [System.Drawing.Bitmap]::FromFile($paths[0])
  $bmp = New-Object System.Drawing.Bitmap $first.Width, $first.Height; $first.Dispose()
  $g = [System.Drawing.Graphics]::FromImage($bmp); $g.CompositingMode = 'SourceOver'
  foreach ($p in $paths) { if (Test-Path $p) { $b = [System.Drawing.Bitmap]::FromFile($p); $g.DrawImage($b, 0, 0, $b.Width, $b.Height); $b.Dispose() } }
  $g.Dispose(); $bmp.Save($out); $bmp.Dispose()
}

# Prints a sprite as a character grid with a colour legend (for reading pixels exactly).
function Show-Pixels([string]$path) {
  $b = [System.Drawing.Bitmap]::FromFile($path)
  $map = @{}; $chars = '123456789abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ'; $lines = @()
  for ($y = 0; $y -lt $b.Height; $y++) { $line = ''
    for ($x = 0; $x -lt $b.Width; $x++) { $p = $b.GetPixel($x, $y)
      if ($p.A -eq 0) { $line += '.'; continue }
      $hex = '#{0:X2}{1:X2}{2:X2}' -f $p.R, $p.G, $p.B
      if (-not $map.ContainsKey($hex)) { $map[$hex] = $chars[$map.Count] }
      $line += $map[$hex] }
    $lines += ('{0,2} {1}' -f $y, $line) }
  $b.Dispose()
  $lines
  $map.GetEnumerator() | Sort-Object Value | ForEach-Object { "$($_.Value)=$($_.Key)" }
}
