#!/usr/bin/env python3
"""Erzeugt SkullClockSetup.cmd: ein einzelnes, selbstentpackendes Installationsskript.

Die Datei enthaelt Seite, Bild, Schrift und Watcher-Skript (zip + base64) und wird in
cmd mit  SkullClockSetup.cmd install 5  installiert.
"""
import base64, io, os, zipfile

here = os.path.dirname(os.path.abspath(__file__))

def read(*p, mode='rb'):
    with open(os.path.join(here, *p), mode) as f:
        return f.read()

html = read('index.html', mode='r').replace('../fonts/', 'fonts/').encode('utf-8')

buf = io.BytesIO()
with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED, 9) as z:
    z.writestr('index.html', html)
    z.writestr('skull.jpg', read('skull.jpg'))
    z.writestr('fonts/inter-400.woff2', read('..', 'fonts', 'inter-400.woff2'))
    z.writestr('SkullClock.ps1', read('SkullClock.ps1'))
b64 = base64.b64encode(buf.getvalue()).decode('ascii')
b64_lines = '\n'.join(b64[i:i + 100] for i in range(0, len(b64), 100))

ps_main = r'''
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem

$AppDir   = Join-Path $env:LOCALAPPDATA 'SkullClock'
$LinkPath = Join-Path ([Environment]::GetFolderPath('Startup')) 'SkullClock.lnk'
$PsExe    = Join-Path $env:WINDIR 'System32\WindowsPowerShell\v1.0\powershell.exe'

# Argumente: install [minuten] | uninstall | test | <minuten>
$argv = @()
if ($env:SC_ARGS) { $argv = @($env:SC_ARGS -split '\s+' | Where-Object { $_ }) }
$cmd = 'install'; $minutes = 5.0
if ($argv.Count -ge 1) {
    $d = 0.0
    if ([double]::TryParse($argv[0], [ref]$d)) { $minutes = $d } else { $cmd = $argv[0].ToLower() }
}
if ($argv.Count -ge 2) { $minutes = [double]$argv[1] }

function Stop-SkullClock {
    Get-CimInstance Win32_Process | Where-Object {
        $_.CommandLine -and ($_.CommandLine -like '*SkullClock*.ps1*' -or $_.CommandLine -like '*--user-data-dir=*skullclock-*')
    } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
}

function Start-Watcher([double]$min) {
    $a = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "{0}" -IdleMinutes {1}' -f (Join-Path $AppDir 'SkullClock.ps1'), $min.ToString([Globalization.CultureInfo]::InvariantCulture)
    Start-Process -FilePath $PsExe -ArgumentList $a -WindowStyle Hidden
}

switch ($cmd) {
    'install' {
        if ($minutes -le 0) { throw 'Minuten muessen groesser als 0 sein.' }
        Stop-SkullClock
        if (Test-Path $AppDir) { Remove-Item -Recurse -Force $AppDir }
        $zip = Join-Path $env:TEMP 'skullclock-payload.zip'
        [IO.File]::WriteAllBytes($zip, [Convert]::FromBase64String(($payload -replace '\s', '')))
        [IO.Compression.ZipFile]::ExtractToDirectory($zip, $AppDir)
        Remove-Item $zip -Force

        $inv = [Globalization.CultureInfo]::InvariantCulture
        $ws = New-Object -ComObject WScript.Shell
        $lnk = $ws.CreateShortcut($LinkPath)
        $lnk.TargetPath = $PsExe
        $lnk.Arguments = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "{0}" -IdleMinutes {1}' -f (Join-Path $AppDir 'SkullClock.ps1'), $minutes.ToString($inv)
        $lnk.WorkingDirectory = $AppDir
        $lnk.WindowStyle = 7
        $lnk.Save()

        Start-Watcher $minutes
        Write-Host "Skull Clock installiert nach $AppDir"
        Write-Host "Startet nach $minutes Minuten Inaktivitaet, auch nach jeder Anmeldung."
        Write-Host 'Beenden: Taste oder Maus. Entfernen: SkullClockSetup.cmd uninstall'
    }
    'uninstall' {
        Stop-SkullClock
        if (Test-Path $LinkPath) { Remove-Item $LinkPath -Force }
        if (Test-Path $AppDir) { Remove-Item -Recurse -Force $AppDir }
        Write-Host 'Skull Clock entfernt.'
    }
    'test' {
        if (-not (Test-Path (Join-Path $AppDir 'SkullClock.ps1'))) { throw 'Nicht installiert. Erst: SkullClockSetup.cmd install' }
        & $PsExe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $AppDir 'SkullClock.ps1')
    }
    default {
        Write-Host 'Aufruf: SkullClockSetup.cmd [install [minuten] | uninstall | test]'
    }
}
'''

header = r'''@echo off
rem Skull Clock - Installer (eine Datei). Aufruf in cmd:
rem   SkullClockSetup.cmd install 5     Installieren, Start nach 5 Min Inaktivitaet (Standard 5)
rem   SkullClockSetup.cmd test          Sofort anzeigen
rem   SkullClockSetup.cmd uninstall     Entfernen
setlocal
set "SC_SELF=%~f0"
set "SC_ARGS=%*"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$s=[IO.File]::ReadAllText($env:SC_SELF);Invoke-Expression $s.Substring($s.LastIndexOf('#<PS>'))"
if "%~1"=="" pause
exit /b
'''

body = header + '#<PS>\n' + "$payload = @'\n" + b64_lines + "\n'@\n" + ps_main
out = os.path.join(here, 'SkullClockSetup.cmd')
with open(out, 'w', newline='') as f:
    f.write(body.replace('\r\n', '\n').replace('\n', '\r\n'))
print('geschrieben:', out, len(body) // 1024, 'KB')
