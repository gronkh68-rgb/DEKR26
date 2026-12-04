@echo off
rem Skull Clock - echten Windows-Bildschirmschoner (.scr) installieren, ohne Adminrechte.
rem   Install-SkullClock.cmd            Installieren, Start nach 5 Minuten
rem   Install-SkullClock.cmd 10         Installieren, Start nach 10 Minuten
rem   Install-SkullClock.cmd uninstall  Entfernen
rem SkullClock.scr muss neben dieser Datei liegen.
setlocal
set "DIR=%LOCALAPPDATA%\SkullClock"
set "SCR=%DIR%\SkullClock.scr"
if /i "%~1"=="uninstall" goto uninstall

set "MIN=%~1"
if "%MIN%"=="" set "MIN=5"
set /a SECS=%MIN%*60 2>nul
if %SECS% LEQ 0 (
  echo Ungueltige Minutenzahl: %MIN%
  exit /b 1
)
if not exist "%~dp0SkullClock.scr" (
  echo SkullClock.scr nicht gefunden. Sie muss im selben Ordner wie diese Datei liegen.
  exit /b 1
)
if not exist "%DIR%" mkdir "%DIR%"
copy /y "%~dp0SkullClock.scr" "%SCR%" >nul
if errorlevel 1 (
  echo Kopieren fehlgeschlagen.
  exit /b 1
)
reg add "HKCU\Control Panel\Desktop" /v SCRNSAVE.EXE /t REG_SZ /d "%SCR%" /f >nul
reg add "HKCU\Control Panel\Desktop" /v ScreenSaveActive /t REG_SZ /d 1 /f >nul
reg add "HKCU\Control Panel\Desktop" /v ScreenSaveTimeOut /t REG_SZ /d %SECS% /f >nul
reg add "HKCU\Control Panel\Desktop" /v ScreenSaverIsSecure /t REG_SZ /d 0 /f >nul
RUNDLL32.EXE user32.dll,UpdatePerUserSystemParameters 1, True
echo Skull Clock installiert: %SCR%
echo Startet nach %MIN% Minuten Inaktivitaet. Pruefen: Einstellungen - Personalisierung - Sperrbildschirm - Bildschirmschoner.
if "%~1"=="" pause
exit /b 0

:uninstall
reg delete "HKCU\Control Panel\Desktop" /v SCRNSAVE.EXE /f >nul 2>&1
RUNDLL32.EXE user32.dll,UpdatePerUserSystemParameters 1, True
if exist "%DIR%" rmdir /s /q "%DIR%" 2>nul
echo Skull Clock entfernt.
exit /b 0
