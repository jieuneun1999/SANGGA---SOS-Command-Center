param([string]$RawDirectory = (Split-Path $PSScriptRoot -Parent))
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
# Opaque masks only. Original captures remain untouched; no generative editing.
$captures = @(
  @{Name='native-first-open.png'; Output='m01-home-redacted.png'; Masks=@(,@(78,1870,430,48))},
  @{Name='native-m02-categories.png'; Output='m02-category-redacted.png'; Masks=@()},
  @{Name='native-m03-250-keyboard.png'; Output='m03-keyboard-redacted.png'; Masks=@(,@(140,512,875,62))},
  @{Name='native-m04-ready-for-approval.png'; Output='m04-review-redacted.png'; Masks=@(,@(130,850,905,72))},
  @{Name='native-m05-pending-restored.png'; Output='m05-queued-redacted.png'; Masks=@()},
  @{Name='native-m05-phone-offline.png'; Output='m05-offline-redacted.png'; Masks=@()},
  @{Name='native-m05-sent.png'; Output='m05-sent-redacted.png'; Masks=@()},
  @{Name='native-m06-empty.png'; Output='m06-empty-redacted.png'; Masks=@()},
  @{Name='native-m06-pending-offline.png'; Output='m06-pending-redacted.png'; Masks=@()},
  @{Name='native-m06-persisted-sent.png'; Output='m06-sent-redacted.png'; Masks=@()},
  @{Name='native-final-status-confirmed.png'; Output='m07-verified-redacted.png'; Masks=@(,@(350,1872,665,62))},
  @{Name='command-center-verified.jpg'; Output='command-center-verified-redacted.png'; Masks=@(
    @(1148,0,292,60), @(317,80,830,745), @(100,220,150,22), @(1190,224,236,27), @(1265,410,163,30), @(65,260,245,564))}
)
$manifest = @()
foreach ($capture in $captures) {
  $inputPath = Join-Path $RawDirectory $capture.Name
  $source = [Drawing.Image]::FromFile($inputPath)
  $bitmap = New-Object Drawing.Bitmap $source.Width,($source.Height+64)
  $graphics = [Drawing.Graphics]::FromImage($bitmap)
  $graphics.Clear([Drawing.Color]::FromArgb(7,9,13))
  $graphics.DrawImageUnscaled($source,0,0)
  $masks = @($capture.Masks)
  if ($source.Width -eq 1080) { $masks += ,@(0,0,1080,70) }
  foreach ($mask in $masks) {
    $graphics.FillRectangle([Drawing.Brushes]::Black,[int]$mask[0],[int]$mask[1],[int]$mask[2],[int]$mask[3])
  }
  $font = New-Object Drawing.Font 'Arial',([single]$(if($source.Width -eq 1080){17}else{13}))
  $graphics.DrawString('REDACTED COPY | personal location / device or account information masked', $font,
    [Drawing.Brushes]::White, [single]16, [single]($source.Height+17))
  $destination = Join-Path $PSScriptRoot $capture.Output
  $bitmap.Save($destination,[Drawing.Imaging.ImageFormat]::Png)
  $manifest += [ordered]@{source=$capture.Name; sourceSha256=(Get-FileHash -LiteralPath $inputPath -Algorithm SHA256).Hash.ToLower();
    published=$capture.Output; publishedSha256=(Get-FileHash -LiteralPath $destination -Algorithm SHA256).Hash.ToLower();
    originalDimensions=@($source.Width,$source.Height); opaqueMasks=$masks;
    transformation='Original pixels copied at original scale; opaque masks plus appended 64px disclosure. Metadata not copied.'}
  $font.Dispose(); $graphics.Dispose(); $bitmap.Dispose(); $source.Dispose()
}
$json = (($manifest | ConvertTo-Json -Depth 8) -replace "`r`n", "`n").TrimEnd()+"`n"
[IO.File]::WriteAllText((Join-Path $PSScriptRoot 'redaction-manifest.json'),$json,(New-Object Text.UTF8Encoding $false))
Write-Output ('Created '+$manifest.Count+' labeled redacted copies; raw captures untouched.')
