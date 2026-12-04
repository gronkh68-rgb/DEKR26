# Skull Clock als Bildschirmschoner: oeffnet index.html im Vollbild (Edge/Chrome Kiosk)
# und beendet sich bei Tastatur- oder Mauseingabe.
#   -IdleMinutes 0  : sofort starten (Standard)
#   -IdleMinutes N  : im Hintergrund warten, nach N Minuten Inaktivitaet starten (Schleife)
param([double]$IdleMinutes = 0)

$ErrorActionPreference = 'Stop'

Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class IdleTimer {
    [StructLayout(LayoutKind.Sequential)]
    struct LASTINPUTINFO { public uint cbSize; public uint dwTime; }
    [DllImport("user32.dll")] static extern bool GetLastInputInfo(ref LASTINPUTINFO plii);
    public static uint IdleMs() {
        LASTINPUTINFO i = new LASTINPUTINFO();
        i.cbSize = (uint)Marshal.SizeOf(i);
        GetLastInputInfo(ref i);
        return (uint)Environment.TickCount - i.dwTime;
    }
}
"@

function Find-Browser {
    $candidates = @(
        "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
        "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
        "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
        "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
        "$env:LocalAppData\Google\Chrome\Application\chrome.exe"
    )
    foreach ($c in $candidates) { if (Test-Path $c) { return $c } }
    throw 'Weder Microsoft Edge noch Google Chrome gefunden.'
}

function Start-Saver {
    $browser = Find-Browser
    $page = Join-Path $PSScriptRoot 'index.html'
    $url = ([System.Uri]$page).AbsoluteUri + '?saver=1'
    $profile = Join-Path $env:TEMP ('skullclock-' + [guid]::NewGuid().ToString('N'))

    $browserArgs = @(
        '--kiosk', $url,
        "--user-data-dir=$profile",       # eigene Instanz, damit wir sie sicher beenden koennen
        '--edge-kiosk-type=fullscreen',
        '--no-first-run', '--no-default-browser-check',
        '--disable-features=TranslateUI', '--autoplay-policy=no-user-gesture-required'
    )
    $proc = Start-Process -FilePath $browser -ArgumentList $browserArgs -PassThru

    # Schonfrist: die Eingabe, die das Skript gestartet hat, nicht mitzaehlen
    Start-Sleep -Milliseconds 2500
    $last = [IdleTimer]::IdleMs()
    while (-not $proc.HasExited) {
        Start-Sleep -Milliseconds 100
        $now = [IdleTimer]::IdleMs()
        if ($now -lt $last) { break }     # Idle-Zaehler zurueckgesetzt = Eingabe
        $last = $now
    }
    if (-not $proc.HasExited) { & taskkill.exe /PID $proc.Id /T /F | Out-Null }
    Start-Sleep -Milliseconds 500
    Remove-Item -Recurse -Force $profile -ErrorAction SilentlyContinue
}

if ($IdleMinutes -le 0) {
    Start-Saver
} else {
    $limitMs = $IdleMinutes * 60 * 1000
    while ($true) {
        if ([IdleTimer]::IdleMs() -ge $limitMs) { Start-Saver }
        Start-Sleep -Seconds 2
    }
}
