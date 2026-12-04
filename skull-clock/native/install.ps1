# Skull Clock: traegt den Bildschirmschoner in die Windows-Bildschirmschoner-Liste ein.
# Kompiliert SkullClock.scr lokal (C#-Compiler von Windows) und kopiert ihn nach System32.
# Einstellungen (Auswahl, Wartezeit) nimmst du danach selbst in Windows vor.
# Braucht eine cmd/PowerShell "als Administrator".
# Aufruf:   powershell -NoProfile -ExecutionPolicy Bypass -Command "iwr -UseBasicParsing <URL>/install.ps1 | iex"
# Entfernen: vorher  set SC_ACTION=uninstall
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$Base = 'https://raw.githubusercontent.com/gronkh68-rgb/DEKR26/ccr-ebd8ba45-rotqak'
$Data = Join-Path $env:ProgramData 'SkullClock'
$Scr  = Join-Path $env:WINDIR 'System32\SkullClock.scr'

$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) { throw 'Bitte cmd als Administrator starten (Rechtsklick > Als Administrator ausfuehren).' }

if ($env:SC_ACTION -eq 'uninstall') {
    if (Test-Path $Scr)  { Remove-Item $Scr -Force }
    if (Test-Path $Data) { Remove-Item -Recurse -Force $Data }
    Write-Host 'Skull Clock entfernt.'
    return
}

$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $csc)) { $csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe' }
if (-not (Test-Path $csc)) { throw 'C#-Compiler (csc.exe) nicht gefunden.' }

New-Item -ItemType Directory -Force -Path (Join-Path $Data 'fonts') | Out-Null

Write-Host 'Lade Dateien ...'
$htmlTmp = Join-Path $env:TEMP 'skullclock-index.html'
Invoke-WebRequest -UseBasicParsing "$Base/skull-clock/index.html" -OutFile $htmlTmp
$html = [IO.File]::ReadAllText($htmlTmp, [Text.Encoding]::UTF8).Replace('../fonts/', 'fonts/')
[IO.File]::WriteAllText((Join-Path $Data 'index.html'), $html, (New-Object Text.UTF8Encoding($false)))
Remove-Item $htmlTmp -Force
Invoke-WebRequest -UseBasicParsing "$Base/skull-clock/skull.jpg" -OutFile (Join-Path $Data 'skull.jpg')
Invoke-WebRequest -UseBasicParsing "$Base/fonts/inter-400.woff2" -OutFile (Join-Path $Data 'fonts\inter-400.woff2')
$src = Join-Path $env:TEMP 'SkullClock.cs'
Invoke-WebRequest -UseBasicParsing "$Base/skull-clock/native/SkullClock.cs" -OutFile $src

Write-Host 'Kompiliere SkullClock.scr ...'
$out = & $csc /nologo /target:winexe "/out:$Scr" /r:System.Windows.Forms.dll $src 2>&1
if ($LASTEXITCODE -ne 0 -or -not (Test-Path $Scr)) { throw "Kompilieren fehlgeschlagen:`n$($out -join "`n")" }
Remove-Item $src -Force

Write-Host "Fertig: $Scr"
Write-Host 'Jetzt in Windows: Einstellungen > Personalisierung > Sperrbildschirm > Bildschirmschoner > "SkullClock" auswaehlen.'
