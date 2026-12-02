$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$narrationSegments = Get-Content -LiteralPath 'docs/NARRACION-VIDEO.json' -Raw -Encoding utf8 | ConvertFrom-Json
$narrationFolder = Join-Path (Get-Location) 'output/entrega3-encargado/video/audio'
New-Item -ItemType Directory -Path $narrationFolder -Force | Out-Null
for ($segmentIndex = 0; $segmentIndex -lt $narrationSegments.Count; $segmentIndex++) {
    $narrationSynth = New-Object System.Speech.Synthesis.SpeechSynthesizer
    $narrationSynth.SelectVoice('Microsoft Sabina Desktop')
    $narrationSynth.Rate = 0
    $narrationSynth.SetOutputToWaveFile((Join-Path $narrationFolder ('segmento-' + $segmentIndex + '.wav')))
    $narrationSynth.Speak($narrationSegments[$segmentIndex].texto)
    $narrationSynth.Dispose()
}
Write-Output 'Narracion sintetica generada en siete segmentos.'
