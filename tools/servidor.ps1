# Servidor local de teste, sem instalar nada: powershell -File banda/tools/servidor.ps1 [porta]
# Abre a pasta do projeto inteiro; o Palco fica em http://localhost:8150/banda/
param([int]$Porta = 8150)
$raiz = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$tipos = @{ '.html' = 'text/html; charset=utf-8'; '.css' = 'text/css'; '.js' = 'text/javascript'; '.mjs' = 'text/javascript'; '.json' = 'application/json';
  '.webmanifest' = 'application/manifest+json'; '.svg' = 'image/svg+xml'; '.png' = 'image/png'; '.jpg' = 'image/jpeg'; '.wasm' = 'application/wasm'; '.ps1' = 'text/plain' }
$l = New-Object System.Net.HttpListener
$l.Prefixes.Add("http://localhost:$Porta/")
$l.Start()
Write-Host "Palco em http://localhost:$Porta/banda/"
while ($l.IsListening) {
  $ctx = $l.GetContext()
  try {
    $caminho = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath)
    if ($caminho.EndsWith('/')) { $caminho += 'index.html' }
    $arq = [IO.Path]::GetFullPath((Join-Path $raiz $caminho.TrimStart('/')))
    if (-not $arq.StartsWith($raiz) -or -not (Test-Path $arq -PathType Leaf)) {
      $ctx.Response.StatusCode = 404
    } else {
      $bytes = [IO.File]::ReadAllBytes($arq)
      $ext = [IO.Path]::GetExtension($arq).ToLower()
      $ctx.Response.ContentType = $(if ($tipos[$ext]) { $tipos[$ext] } else { 'application/octet-stream' })
      $ctx.Response.Headers.Add('Cache-Control', 'no-cache')
      $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
    }
  } catch { $ctx.Response.StatusCode = 500 }
  $ctx.Response.Close()
}
