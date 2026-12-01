# rhythmloop

GIF oder Video rein → Loop (Abstand) und Treffer (Punkt mit maximaler Bewegung, z. B. Aufprall) erkennen → auf eine BPM legen und als Rhythmus-Video/GIF ausgeben.

## Funktionsweise

1. **Loop-Erkennung** – vergleicht Frames mit Versatz `lag` (32×32 Graustufen). Das kleinste `lag` mit deutlichem Minimum ist die Loop-Länge. Findet sich keins (typisches GIF, das nur einen Durchlauf enthält), gilt der ganze Clip als Loop; die Konfidenz zeigt, wie nahtlos Ende → Anfang ist.
2. **Treffer** – Maxima der Bildänderung im zyklischen Loop. Gleichmäßig verteilte Treffer ⇒ Empfehlung „n Beats pro Loop“.
3. **Rendern** – Loop wird so gedreht, dass der stärkste Treffer auf Beat 1 liegt, und auf `beats_per_loop × 60/BPM` Sekunden gestreckt. Bei mehreren Treffern wird jeder einzeln exakt auf seinen Beat gezogen (stückweise lineare Zeitverzerrung; mit `--no-snap` abschaltbar). Frames werden nächstgelegen gewählt, kein Überblenden.
4. **Audio (optional)** – `--bpm auto` schätzt BPM und Beat-Versatz (Spektralfluss + Kammsuche, 80–160 BPM); das Audio wird ab dem ersten Beat untergemischt.

## CLI

```bash
python3 rhythmloop.py analyze clip.gif
python3 rhythmloop.py render clip.gif -o out.mp4 --bpm 128 --beats 32
python3 rhythmloop.py render clip.gif -o out.gif --bpm 100 --beats-per-loop 2
python3 rhythmloop.py render clip.gif -o out.mp4 --bpm auto --audio song.mp3
python3 rhythmloop.py bpm song.mp3
```

Wichtige Optionen: `--beats-per-loop`, `--anchor FRAME` (Frame, der auf Beat 1 liegen soll), `--fps`, `--max-width`.

## Web-UI

```bash
python3 server.py --host 127.0.0.1 --port 8080
```

Für den Betrieb in der Cloud: `docker build -t rhythmloop . && docker run -p 8080:8080 -e RHYTHMLOOP_TOKEN=geheim rhythmloop`
und die Seite mit `?token=geheim` öffnen. **Ohne Token kann jeder, der die URL kennt, Dateien hochladen und rendern.**

## Grenzen

- „Treffer“ = stärkste Bewegung. Bei Inhalten, bei denen der Takt woanders liegt (z. B. Stillstand statt Schlag), den Anker per `--anchor`/Anker-Feld setzen.
- Die BPM-Schätzung ist für klar rhythmische Musik gedacht; im Zweifel BPM manuell setzen.
- Transparenz in GIFs wird nicht erhalten. Eingabe-FPS werden auf 1–60 begrenzt, Analyse auf die ersten 1500 Frames.
- Variable GIF-Frame-Dauern werden auf ein festes Raster umgerechnet.

## Tests

```bash
python3 -m unittest test_rhythmloop
```
