# Export individual game sprites from the generation sheets without resampling.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$src = Join-Path $PSScriptRoot 'Source'
$out = Join-Path (Split-Path -Parent $PSScriptRoot) 'Web\art'
$null = New-Item -ItemType Directory -Force -Path $out

function Export-BandTiles([string]$sheet, [int[]]$xs, [int[]]$ys, [string[]]$names, [int]$inset = 0) {
    $png = [Drawing.Bitmap]::FromFile("$src\$sheet.png")
    try {
        if ($png.Width -ne $xs[-1] -or $png.Height -ne $ys[-1]) { throw "Check the tile bounds for $sheet." }
        $index = 0
        for ($y = 1; $y -lt $ys.Length; $y++) {
            for ($x = 1; $x -lt $xs.Length; $x++) {
                $rect = [Drawing.Rectangle]::FromLTRB($xs[$x-1]+$inset, $ys[$y-1]+$inset, $xs[$x]-$inset, $ys[$y]-$inset)
                $tile = $png.Clone($rect, $png.PixelFormat)
                try { $tile.Save((Join-Path $out ($names[$index]+'.png')), [Drawing.Imaging.ImageFormat]::Png) }
                finally { $tile.Dispose() }
                $index++
            }
        }
    } finally { $png.Dispose() }
}

Export-BandTiles 'band' @(0,512,1024,1536) @(0,512,1024) @('jin','yuna','taeo','ruby','sion','amp')
Export-BandTiles 'gear' @(0,425,825,1254) @(0,449,830,1254) @('guitar','pedal','mic','coin','heart','ticket','mission','pick','phones')
Export-BandTiles 'venues' @(0,627,1254) @(0,627,1254) @('street','club','hall','festival') 3
Copy-Item -LiteralPath "$src\room.png","$src\stadium.png" -Destination $out -Force
