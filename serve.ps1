# Servidor estatico minimo (sin Python/Node, sin permisos de administrador).
# Escucha en toda la red local: en el computador abre http://localhost:8123 y en el celular (misma Wi-Fi) la direccion que se muestra abajo.
# Soporta peticiones Range (necesario para saltar dentro del audio).
param([int]$Port = $(if ($env:PORT) { [int]$env:PORT } else { 8123 }))
$root = $PSScriptRoot
$types = @{ '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.css'='text/css; charset=utf-8'; '.json'='application/json'; '.svg'='image/svg+xml';
  '.png'='image/png'; '.gif'='image/gif'; '.mp3'='audio/mpeg'; '.mp4'='video/mp4'; '.ico'='image/x-icon' }
$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Any, $Port)
$listener.Start()
Write-Host "Regina - servidor listo" -ForegroundColor Green
Write-Host "  En este computador:  http://localhost:$Port"
Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' -and $_.InterfaceAlias -notmatch 'VirtualBox|Host-Only|vEthernet|Tailscale|Loopback' } |
  ForEach-Object { Write-Host ("  En el celular ({0}):  http://{1}:{2}" -f $_.InterfaceAlias, $_.IPAddress, $Port) -ForegroundColor Cyan }
Write-Host "  (el celular debe estar en la misma Wi-Fi; si Windows pregunta por el firewall, pulsa Permitir)  -  Ctrl+C para cerrar`n"

function Send($stream, [int]$code, [string]$status, [hashtable]$hdr, [byte[]]$body, [int]$off, [int]$len, [bool]$head) {
  $h = "HTTP/1.1 $code $status`r`nConnection: close`r`nCache-Control: no-cache`r`nAccept-Ranges: bytes`r`n"
  foreach ($k in $hdr.Keys) { $h += "${k}: $($hdr[$k])`r`n" }
  $h += "Content-Length: $len`r`n`r`n"
  $hb = [Text.Encoding]::ASCII.GetBytes($h); $stream.Write($hb, 0, $hb.Length)
  if (-not $head -and $len -gt 0) { $stream.Write($body, $off, $len) }
  $stream.Flush()
}

while ($true) {
  $cl = $listener.AcceptTcpClient()
  try {
    $cl.ReceiveTimeout = 5000; $cl.SendTimeout = 20000
    $st = $cl.GetStream(); $buf = New-Object byte[] 8192; $n = 0; $txt = ''
    while ($txt -notmatch "`r`n`r`n" -and $n -lt 60000) { $r = $st.Read($buf, 0, $buf.Length); if ($r -le 0) { break }; $n += $r; $txt += [Text.Encoding]::ASCII.GetString($buf, 0, $r) }
    $lines = $txt -split "`r`n"; $parts = $lines[0] -split ' '
    if ($parts.Length -lt 2) { continue }
    $head = $parts[0] -eq 'HEAD'
    $path = [Uri]::UnescapeDataString(($parts[1] -split '\?')[0].TrimStart('/')); if ($path -eq '') { $path = 'index.html' }
    $f = [IO.Path]::GetFullPath((Join-Path $root $path))
    if ($f.StartsWith($root) -and (Test-Path $f -PathType Leaf)) {
      $b = [IO.File]::ReadAllBytes($f); $total = $b.Length
      $ct = $types[[IO.Path]::GetExtension($f).ToLower()]; if (-not $ct) { $ct = 'application/octet-stream' }
      $rng = ($lines | Where-Object { $_ -match '^Range:\s*bytes=(\d*)-(\d*)' } | Select-Object -First 1)
      if ($rng -and $rng -match 'bytes=(\d*)-(\d*)') {
        $s = if ($Matches[1] -ne '') { [int]$Matches[1] } else { 0 }
        $e = if ($Matches[2] -ne '') { [int]$Matches[2] } else { $total - 1 }
        if ($e -ge $total) { $e = $total - 1 }
        Send $st 206 'Partial Content' @{ 'Content-Type' = $ct; 'Content-Range' = "bytes $s-$e/$total" } $b $s ($e - $s + 1) $head
      } else { Send $st 200 'OK' @{ 'Content-Type' = $ct } $b 0 $total $head }
    } else { $nf = [Text.Encoding]::UTF8.GetBytes('404'); Send $st 404 'Not Found' @{ 'Content-Type' = 'text/plain' } $nf 0 $nf.Length $head }
  } catch { } finally { try { $cl.Close() } catch { } }
}
