# Skull Clock Bildschirmschoner (Windows)

Bauen (benötigt Node.js):

    npm install
    npm run build:win      # erzeugt dist/SkullClock.exe

Installieren:

1. `dist/SkullClock.exe` in `SkullClock.scr` umbenennen.
2. Rechtsklick auf die .scr -> "Installieren" (oder nach `C:\Windows\System32` kopieren).
3. Windows: Einstellungen -> Personalisierung -> Sperrbildschirm -> Bildschirmschoner -> "SkullClock".

Test ohne Installation: `npm start` (Fenster) oder `npm run saver` (Vollbild, Beenden mit Mausbewegung/Taste).

Hinweis: Die exe ist nicht signiert, SmartScreen kann warnen. Zeitabstände: `MIN_PAUSE` / `MAX_PAUSE` in `../index.html`.
