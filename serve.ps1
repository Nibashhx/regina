# Servidor estático mínimo (sin Python/Node) para probar la app en http://localhost:8123
# Soporta peticiones Range (necesario para saltar dentro del audio/video).
$root = $PSScriptRoot
$l = [System.Net.HttpListener]::new()
$l.Prefixes.Add('http://localhost:8123/')
$l.Start()
$types = @{ '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.css'='text/css; charset=utf-8';
  '.json'='application/json'; '.svg'='image/svg+xml'; '.png'='image/png'; '.gif'='image/gif'; '.mp3'='audio/mpeg'; '.mp4'='video/mp4' }
while ($l.IsListening) {
  $c = $l.GetContext()
  try {
    $rel = [Uri]::UnescapeDataString($c.Request.Url.AbsolutePath.TrimStart('/'))
    if ($rel -eq '') { $rel = 'index.html' }
    $f = Join-Path $root $rel
    if ((Test-Path $f -PathType Leaf) -and $f.StartsWith($root)) {
      $b = [IO.File]::ReadAllBytes($f); $total = $b.Length
      $c.Response.ContentType = $types[[IO.Path]::GetExtension($f).ToLower()]
      $c.Response.AddHeader('Accept-Ranges', 'bytes')
      $c.Response.AddHeader('Cache-Control', 'no-cache')
      $rng = $c.Request.Headers['Range']
      if ($rng -and $rng -match 'bytes=(\d*)-(\d*)') {
        $s = if ($Matches[1] -ne '') { [int]$Matches[1] } else { 0 }
        $e = if ($Matches[2] -ne '') { [int]$Matches[2] } else { $total - 1 }
        if ($e -ge $total) { $e = $total - 1 }
        $len = $e - $s + 1
        $c.Response.StatusCode = 206
        $c.Response.AddHeader('Content-Range', "bytes $s-$e/$total")
        $c.Response.ContentLength64 = $len
        $c.Response.OutputStream.Write($b, $s, $len)
      } else {
        $c.Response.ContentLength64 = $total
        $c.Response.OutputStream.Write($b, 0, $total)
      }
    } else { $c.Response.StatusCode = 404 }
  } catch { } finally { try { $c.Response.Close() } catch { } }
}
