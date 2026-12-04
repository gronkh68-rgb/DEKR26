@echo off
rem Skull Clock Bildschirmschoner - sofort starten. Beenden: Taste druecken oder Maus bewegen.
rem Aufruf mit Minuten startet erst nach so vielen Minuten Inaktivitaet (laeuft dauerhaft), z.B.:  SkullClock.bat 5
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0SkullClock.ps1" %*
