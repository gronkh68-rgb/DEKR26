@echo off
rem Startet den Skull-Clock-Schoner unsichtbar im Hintergrund: nach 5 Minuten Inaktivitaet.
rem Fuer Autostart: Verknuepfung dieser Datei in  shell:startup  ablegen.
rem Minuten aendern: die 5 unten.
start "" /min powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0SkullClock.ps1" -IdleMinutes 5
