# Render brand/moonhaven-icon.svg to the PNG sizes the game uses, with headless Edge.
param([string]$Svg, [string]$OutDir, [string]$Work)
$edge = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
$svgText = Get-Content $Svg -Raw
$sizes = @(
  @{ name = 'icon-512.png'; size = 512; pad = 0 },
  @{ name = 'icon-192.png'; size = 192; pad = 0 },
  @{ name = 'apple-touch-icon.png'; size = 180; pad = 0 },
  @{ name = 'favicon-64.png'; size = 64; pad = 0 },
  # Maskable: the art is shrunk into the middle 80% safe zone over the same background.
  @{ name = 'maskable-512.png'; size = 512; pad = 0.1 }
)
foreach ($s in $sizes) {
  $n = $s.size
  $inner = [int]($n * (1 - 2 * $s.pad))
  $off = [int](($n - $inner) / 2)
  $html = "<!doctype html><html><head><style>html,body{margin:0;width:${n}px;height:${n}px;overflow:hidden;background:#04050C}div{position:absolute;left:${off}px;top:${off}px;width:${inner}px;height:${inner}px}svg{width:100%;height:100%;display:block}</style></head><body><div>$svgText</div></body></html>"
  $page = Join-Path $Work "icon-$n-$($s.pad).html"
  [IO.File]::WriteAllText($page, $html, (New-Object Text.UTF8Encoding $false))
  $out = Join-Path $OutDir $s.name
  $uri = ([Uri]$page).AbsoluteUri
  & $edge --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --default-background-color=00000000 "--window-size=$n,$n" "--screenshot=$out" $uri 2>$null | Out-Null
  Start-Sleep -Milliseconds 300
  "{0} {1}" -f $s.name, (Get-Item $out).Length
}

