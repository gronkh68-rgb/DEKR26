# Skull Clock: installiert den echten Bildschirmschoner (.scr), kompiliert lokal mit dem
# in Windows enthaltenen C#-Compiler. Keine Adminrechte noetig.
# Aufruf:   powershell -NoProfile -ExecutionPolicy Bypass -Command "iwr -UseBasicParsing <URL>/install.ps1 | iex"
# Minuten:  vorher  set SC_MIN=10   (Standard 5)     Entfernen:  set SC_ACTION=uninstall
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$Base = 'https://raw.githubusercontent.com/gronkh68-rgb/DEKR26/ccr-ebd8ba45-rotqak'
$Dir  = Join-Path $env:LOCALAPPDATA 'SkullClock'
$Scr  = Join-Path $Dir 'SkullClock.scr'
$Reg  = 'HKCU:\Control Panel\Desktop'

function Update-Desktop { Start-Process -FilePath rundll32.exe -ArgumentList 'user32.dll,UpdatePerUserSystemParameters 1, True' -Wait -WindowStyle Hidden }

if ($env:SC_ACTION -eq 'uninstall') {
    Remove-ItemProperty -Path $Reg -Name 'SCRNSAVE.EXE' -ErrorAction SilentlyContinue
    Update-Desktop
    if (Test-Path $Dir) { Remove-Item -Recurse -Force $Dir -ErrorAction SilentlyContinue }
    Write-Host 'Skull Clock entfernt.'
    return
}

$minutes = 5
if ($env:SC_MIN) { $minutes = [int]$env:SC_MIN }
if ($minutes -lt 1) { throw 'SC_MIN muss mindestens 1 sein.' }

$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $csc)) { $csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe' }
if (-not (Test-Path $csc)) { throw 'C#-Compiler (csc.exe) nicht gefunden.' }

New-Item -ItemType Directory -Force -Path (Join-Path $Dir 'fonts') | Out-Null

Write-Host 'Lade Dateien ...'
$htmlTmp = Join-Path $env:TEMP 'skullclock-index.html'
Invoke-WebRequest -UseBasicParsing "$Base/skull-clock/index.html" -OutFile $htmlTmp
$html = [IO.File]::ReadAllText($htmlTmp, [Text.Encoding]::UTF8).Replace('../fonts/', 'fonts/')
[IO.File]::WriteAllText((Join-Path $Dir 'index.html'), $html, (New-Object Text.UTF8Encoding($false)))
Remove-Item $htmlTmp -Force
Invoke-WebRequest -UseBasicParsing "$Base/skull-clock/skull.jpg" -OutFile (Join-Path $Dir 'skull.jpg')
Invoke-WebRequest -UseBasicParsing "$Base/fonts/inter-400.woff2" -OutFile (Join-Path $Dir 'fonts\inter-400.woff2')
$src = Join-Path $Dir 'SkullClock.cs'
Invoke-WebRequest -UseBasicParsing "$Base/skull-clock/native/SkullClock.cs" -OutFile $src

Write-Host 'Kompiliere SkullClock.scr ...'
$out = & $csc /nologo /target:winexe "/out:$Scr" /r:System.Windows.Forms.dll $src 2>&1
if ($LASTEXITCODE -ne 0 -or -not (Test-Path $Scr)) { throw "Kompilieren fehlgeschlagen:`n$($out -join "`n")" }
Remove-Item $src -Force

Set-ItemProperty -Path $Reg -Name 'SCRNSAVE.EXE' -Value $Scr
Set-ItemProperty -Path $Reg -Name 'ScreenSaveActive' -Value '1'
Set-ItemProperty -Path $Reg -Name 'ScreenSaveTimeOut' -Value ([string]($minutes * 60))
Set-ItemProperty -Path $Reg -Name 'ScreenSaverIsSecure' -Value '0'
Update-Desktop

Write-Host "Fertig: $Scr"
Write-Host "Startet nach $minutes Minuten Inaktivitaet. Pruefen: Einstellungen > Personalisierung > Sperrbildschirm > Bildschirmschoner."
Write-Host "Sofort testen:  `"$Scr`" /s"
