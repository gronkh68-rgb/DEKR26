// Patchnotes: was sich je Version geändert hat. Neueste zuerst. Wird im Versions-Fenster (js/update.js) angezeigt.
window.DEKR_CHANGELOG = [
  { v: '2.87', d: '25.12.2026', items: [
    'Neues Design „Terminal“: grün auf schwarz mit Befehlszeile am PC. „hilfe“ zeigt alle Befehle, Tab ergänzt, Pfeil hoch holt alte Befehle. Knöpfe und Rechte bleiben wie bisher; am Handy gibt es nur den Look.'
  ] },
  { v: '2.86', d: '25.12.2026', items: [
    'Deukro 98: Patchnotes, Import, Accounts, Profil und Hinweise liegen jetzt immer über den Fenstern (vorher verdeckte sie z.B. die Karte). Die Versionsanzeige sitzt über der Taskleiste, das Kalender-Fenster bleibt beim Wechsel zu Nachrichten offen.',
    'Status-QR: Bestätigungen erscheinen auch dann als Nachricht, wenn beim Scannen kein Dashboard offen war. Codes ohne KR melden nicht mehr „Bestätigt“.',
    'Datenbank-Regeln: Schreibfehler korrigiert, durch den Firebase die Regeldatei abgelehnt hat.',
    'Kalender: zeigt die richtige Halle (7 oder 6), in der Monatsansicht blättern die Pfeile monatsweise, und ein Klick auf eine KR öffnet sie dauerhaft gefiltert unter „Alle KR“.',
    'Handy: Eine KR, die nicht in der Liste steht, wird erst nach Rückfrage angelegt.',
    '„+ KR“ prüft jetzt auch die Spaltennummer. „Accounts“ und „Admin“ in der linken Leiste sieht nur noch der Admin.'
  ] },
  { v: '2.85', d: '18.12.2026', items: [
    'MIPP-Lesezeichen: "veraltet"-Warnung erscheint jetzt nur noch, wenn sich wirklich etwas am Lesezeichen-Code geändert hat – nicht mehr bei jedem allgemeinen App-Update.'
  ] },
  { v: '2.84', d: '17.12.2026', items: [
    'Deukro-98-Design: Kalender ist jetzt auch ein eigenes Fenster (KALENDER.EXE) mit Desktop-Icon, statt nur über Vollbild-Umschaltung erreichbar – echte Mehrfenster-Desktop-Simulation.'
  ] },
  { v: '2.83', d: '16.12.2026', items: [
    '"XSCS öffnen" öffnet jetzt ein eigenes, kleineres Fenster (wie das MIPP-Lesezeichen-Fenster) statt eines normalen neuen Tabs.'
  ] },
  { v: '2.82', d: '16.12.2026', items: [
    'Admin > Datei-Übertragung: Link "XSCS öffnen" (neuer Tab, reine Abkürzung ohne Automatik).'
  ] },
  { v: '2.81', d: '16.12.2026', items: [
    'Neu: Recorder-Lesezeichen (recorder.html) – universelles Werkzeug, das auf beliebigen Seiten aufzeichnet, was angeklickt/ausgefüllt wird. Grundlage für zukünftige Vollautomatik (z.B. SAP → XSCS ohne manuellen Zwischenschritt).'
  ] },
  { v: '2.80', d: '16.12.2026', items: [
    'Neu: Datei-Übertragung zwischen 2 PCs ohne gemeinsames Netz (z.B. SAP-PC → XSCS-PC). Im Dashboard (Admin > Datei-Übertragung) eine Liste speichern, auf dem anderen PC per neuem XSCS-Lesezeichen (xscs.html) automatisch als Datei in das Datei-Feld der Zielseite einfügen lassen.'
  ] },
  { v: '2.79', d: '16.12.2026', items: [
    'Admin: Vom MIPP-Import als "nicht mehr gefunden" gemeldete KR stehen jetzt in einer eigenen Liste unter Datenbereinigung (getrennt von den verwaisten Hallen-Einträgen) – dort einzeln löschen oder die Meldung aufheben.'
  ] },
  { v: '2.78', d: '16.12.2026', items: [
    'MIPP-Lesezeichen warnt jetzt selbst, wenn es veraltet ist (Code vom Ziehen eingebacken, wird bei App-Updates nicht automatisch neu) – Meldung im Dashboard-Nachrichtenstrom und im Toast nach dem Import, mit Hinweis es auf der MIPP-Seite neu zu ziehen.'
  ] },
  { v: '2.77', d: '16.12.2026', items: [
    'Admin: Neuer Bereich "Datenbereinigung" findet KR mit unbekannter Halle/Herkunft (z.B. alte Reste aus "Halle 35" von vor der heutigen Hallen-Logik) und kann sie einzeln oder alle auf einmal löschen.'
  ] },
  { v: '2.76', d: '16.12.2026', items: [
    'MIPP-Import meldet jetzt auch KR, die nicht mehr in der Liste auftauchen (evtl. erledigt/storniert) – als Nachricht im Dashboard und per Push, damit alte Einträge nicht unbemerkt liegen bleiben. Manuell angelegte KR (z.B. Elektro) werden dabei nie gemeldet.'
  ] },
  { v: '2.75', d: '14.12.2026', items: [
    'Admin: Ansicht-Filter "Komplett ausblenden" und "Maschine ausblenden" ergänzt (neben Schrumpftunnel/Halle-27) – wirkt nur auf die eigene Anzeige.',
    'Kisten (K1/K2/K5/Flach) stehen jetzt direkt am Stellplatz in der Liste statt separat im Kopf der KR-Karte.',
    '"+ KR" (manuelles Planen) kann jetzt Lieferumfang "Elektro" setzen und Kisten direkt mit eingeben – für Maschinen, deren Elektro-Zubehör eine eigene KR hat, die nicht im MIPP steht.',
    'Deukro 98: Kalenderansicht korrigiert – Wochenend-Spalten waren fast unsichtbar, Heat-Leiste hatte falsche Theme-Farbe, Desktop-Icons überlappten die Kalender-Überschrift.'
  ] },
  { v: '2.74', d: '11.12.2026', items: [
    'Deukro 98: linke Navigation (Kalender, Admin, Chats, Probleme, Accounts, …) verschwindet vom Desktop und zieht ins Start-Menü – echte Desktop-Optik, Funktion bleibt unverändert erreichbar.'
  ] },
  { v: '2.73', d: '11.12.2026', items: [
    'Deukro 98: echte Mini-Desktop-Simulation – Boot-Sequenz beim Start, Desktop-Icons für jede App, Taskleiste zeigt nur offene Fenster. Minimieren und Schließen sind jetzt getrennt: Minimiert bleibt in der Taskleiste, Geschlossen verschwindet komplett und wird über Icon/Start-Menü wieder geöffnet. Rechtsklick auf den Desktop öffnet ein kleines Menü (Fenster zurücksetzen, neu laden). Farben-Auswahl gibt es nur noch bei Cyber.'
  ] },
  { v: '2.72', d: '11.12.2026', items: [
    'Neu: Drittes Design "Deukro 98" (Umschalter neben Cyber/Schlicht) – Windows-98-Optik mit eigenen Farbvorlagen. KR/Woche, Karte und Nachrichten werden zu echten Fenstern: ziehen, minimieren, maximieren, Taskbar mit Start-Menü unten.'
  ] },
  { v: '2.71', d: '11.12.2026', items: [
    'Status-QR: Nach dem Bestätigen wird die hinterlegte KR automatisch zurückgesetzt – der gedruckte Code ist sofort wieder frei für die nächste KR, ohne "Neu zuweisen".',
    'Status-QR am Handy: "Löschen" ersetzt durch "Leermelden" (setzt nur zurück, löscht den Code nicht); echtes Löschen bleibt im Dashboard.',
    'Fix: Status-QR konnte erneut eine Benachrichtigung auslösen, obwohl schon lange bestätigt – lag daran, dass die zugehörige Meldung nach 14 Tagen aufgeräumt wurde. Der Bestätigt-Status wird jetzt dauerhaft am Code selbst vermerkt.'
  ] },
  { v: '2.70', d: '10.12.2026', items: [
    'Neu: Linke Navigationsleiste am PC – Übersicht, Kalender, Karte sowie alle Komm-Bereiche mit Schildern (Nachrichten, Chats, Podest, Überspielen, Probleme) und Accounts/Admin.',
    'Neu: Kalender mit Wochen- und Monatsansicht (eigener Bereich, Pfeiltasten ‹ › und „Heute“ gelten auch hier); Tippen auf einen Tag oder eine KR springt zurück ins Brett.',
    'Kistenzähler direkt auf der Karte: jede Position zeigt K2/K5-Anzahl, die Kopfzeile summiert den Bestand der Halle.',
    'Am Handy: Burger-Menü oben links ersetzt die Kachelwand – mehr Platz für Inhalte, Badges hängen direkt an den Menüpunkten.'
  ] },
  { v: '2.69', d: '10.12.2026', items: [
    'Fix: Auftrag 44... wurde trotz Filter noch importiert, weil diese Aufträge 8-stellig sind statt wie die anderen 7-stellig. Filter erkennt die Auftragsnummer jetzt anhand der Position, nicht der Ziffernzahl.'
  ] },
  { v: '2.68', d: '10.12.2026', items: [
    'Fix: Beim Auto-Import kam bei einer KR mit mehreren Positionen jedes Mal erneut eine Meldung, solange niemand eine Position ausgewählt hatte. Jetzt nur noch einmal, bis sich etwas ändert.'
  ] },
  { v: '2.67', d: '10.12.2026', items: [
    'MIPP-Import: Auftragsnummer wird weiterhin nicht übernommen, Zeilen mit Auftrag 44... werden jetzt aber komplett ausgeblendet (beide Importwege).'
  ] },
  { v: '2.66', d: '10.12.2026', items: [
    'Neu: Hat eine KR laut MIPP mehrere Positionen, werden jetzt beide übernommen statt die zweite zu verwerfen – mit Warnung (Dashboard: Detail-Feld, Handy: KR-Fenster) und Knopf, eine davon zu streichen.'
  ] },
  { v: '2.65', d: '10.12.2026', items: [
    'Fix: Große KR-Eingabe am Handy (Beipack) war deutlich größer als alle anderen Felder/Tasten – jetzt gleiche Größe wie der Rest, nur Schrift (Orbitron) bleibt betont.'
  ] },
  { v: '2.64', d: '09.12.2026', items: [
    'Fix: Auf Android (Chrome) wurde Text auf der Handy-Seite teils stark und unregelmäßig vergrößert angezeigt ("Schriftgrößen-Hochskalierung" des Browsers) – musste man manuell rauszoomen. Jetzt deaktiviert, Schriftgrößen stimmen wieder mit dem Design überein.'
  ] },
  { v: '2.63', d: '09.12.2026', items: [
    'Fix: Eingabefelder am Handy waren teils unter 16px – dadurch zoomte iOS Safari beim Antippen rein und die Seite blieb verzoomt/verrutscht. Jetzt überall mindestens 16px.',
    'Fix: Kisten-Zähler (K1/K2/K5/Flach) im KR-Fenster – das Label „Flach" überlappte den Minus-Knopf auf schmalen Screens.'
  ] },
  { v: '2.62', d: '09.12.2026', items: [
    'Handy: KR-Aktionsfenster (Bereit/Problem/Kisten) öffnet jetzt als Bottom-Sheet von unten statt als Box in der Mitte.',
    'Beipack-Reiter: große KR-Eingabe, besser mit dem Daumen zu treffen.',
    'Handy-Dashboard „Diese Woche"/„Alle KR": Tageskopf zeigt jetzt den zweifarbigen Fortschrittsbalken (bereit/abgeschlossen) wie am PC.'
  ] },
  { v: '2.61', d: '09.12.2026', items: [
    'Ladeanimation beim Start/Neuladen: statt dem ruckeligen Reinpoppen der Oberfläche deckt jetzt ein kurzer Ladebildschirm die Seite ab, bis die ersten Daten da sind.',
    'Handy: Kisten (jetzt K1/K2/K5/Flach) sind kein eigener Reiter mehr, sondern direkt im KR-Fenster (bei „Diese Woche"/„Alle KR") zusammen mit Bereit/Problem/Abschließen.',
    'Beipack-Reiter am Handy: Schnellauswahl-Chips für die KR von heute, ein Tipp füllt die Nummer.',
    'PC-Dashboard: Podest-Bestellungen, Anfragen Überspielen und Probleme laufen jetzt gemeinsam im Reiter „Nachrichten" statt in eigenen Reitern; offene Einträge stehen oben.',
    'PC-Dashboard: Chat-Reiter vorerst deaktiviert (ungenutzt) – lässt sich bei Bedarf leicht wieder einschalten.',
    'Fortschrittsbalken am Tageskopf (Cyber-Design) unterscheidet jetzt zwischen „bereit" (cyan) und „abgeschlossen" (grün).'
  ] },
  { v: '2.60', d: '09.12.2026', items: [
    'Status-QR-Scanseite: Design-/Farb-Umschalter entfernt, dafür ID + KR und eine kurze Terminal-Animation bis „BESTÄTIGT" – danach schließt sich die Seite nach 3 Sekunden von selbst (wo der Browser das zulässt).'
  ] },
  { v: '2.59', d: '09.12.2026', items: [
    'Status-QR-Scan bestätigt jetzt sofort beim Öffnen – keine Eingabe, kein Knopf mehr, einfach nur „Bestätigt".',
    'Status-QR-Liste im Dashboard und am Handy zeigt jetzt auch die ID je Code.'
  ] },
  { v: '2.58', d: '09.12.2026', items: [
    'Status-QR-Kacheln (Einzelkarte und Druckbogen) stark vereinfacht: rundum freier Rand für den Tacker statt nur oben, kein Titeltext mehr – nur QR-Code und ID.'
  ] },
  { v: '2.57', d: '09.12.2026', items: [
    'Status-QR: Einzelkarte drucken ist jetzt ebenfalls 100×100 mm (statt A6) – passend auf die 10×10-cm-Holzplatte.'
  ] },
  { v: '2.56', d: '09.12.2026', items: [
    'Klick auf eine KR-Karte wählt sie jetzt überall auf der Karte aus (nicht mehr nur über das kleine Positionsfeld).'
  ] },
  { v: '2.55', d: '09.12.2026', items: [
    'Status-QR: mehrere Blanko-Codes auf einmal anlegen (noch keiner KR zugewiesen, später per „Neu zuweisen" belegen).',
    'Druckbogen für mehrere Status-QR auf einmal, 100×100 mm je Code (passend auf 10×10-cm-Platten), mit freigehaltenem Streifen oben für den Tacker.'
  ] },
  { v: '2.54', d: '09.12.2026', items: [
    'Neu: Status-QR (Dashboard und mobiler Admin). Ein druckbarer QR-Code für genau eine KR – wer ihn scannt, braucht keine Anmeldung, bekommt „Bestätigt" zu sehen, und im Dashboard kommt eine Nachricht an. Die KR selbst wird dabei nicht verändert.',
    'Status-QR lässt sich beliebig oft neu zuweisen (andere KR), ohne den gedruckten Code neu zu drucken.',
    'Beim Anlegen/Neuzuweisen schlägt eine Liste offene (nicht abgeschlossene) KR vor.'
  ] },
  { v: '2.53', d: '09.12.2026', items: [
    'Wiederanmeldung mit dem eigenen Code nimmt den Platz am PC/Handy jetzt selbst ein – der Admin muss nicht mehr von Hand freigeben.',
    'Freigabe-Wartescreen zeigt Uhrzeit der Anfrage und hat einen Abbrechen-Knopf; erneutes Anfragen registriert keinen zweiten Eintrag.',
    'Neuer Hinweis „Reihe ?!" an Positionen, deren Zeile das Hallenraster nicht kennt (z. B. bei Fremdimports).',
    'Offline wird im Dashboard als deutlicher Balken angezeigt; SYNC-Ziffer färbt sich rot, wenn der Livestream stockt.',
    'Neu: Knopf „Heute" neben der Kalenderwoche und Pfeiltasten ←/→ wechseln die Woche.',
    'Zoom/Schrift-Leiste klappt hinter „ANSICHT" zu, mehr Platz für Inhalte.',
    'Karten zeigen max. drei Merkmale, der Rest steckt hinter „+N"; erledigte Positionen haben ein ✓.',
    'Chat zeigt den Zeichen-Zähler und behält auf iPhones die richtige Höhe nach dem Senden.'
  ] },
  { v: '2.46', d: '26.11.2026', items: ['MIPP-Import-Meldungen gehen jetzt auch über ntfy raus (dasselbe Thema wie „Beipack fertig, Probleme, Überspielen“).'] },
  { v: '2.45', d: '25.11.2026', items: ['„Verschoben“-Meldungen zeigen jetzt „Tag A → B“, die Kalenderwoche nur noch, wo sie zur Unterscheidung nötig ist.', 'Das Auto-Import-Fenster des Lesezeichens lässt sich zu einem kleinen, farbigen Punkt verstecken und per Klick wieder anzeigen.'] },
  { v: '2.44', d: '24.11.2026', items: ['Seltene Lieferumfang-Werte (nicht komplett/Maschine/Schrumpftunnel) werden bei Halle 6, 7, 3 und 27 jetzt übernommen statt verworfen.'] },
  { v: '2.43', d: '24.11.2026', items: ['MIPP-Import-Meldungen erscheinen jetzt auch im mobilen Dashboard: Toast, Ton und eigene Liste.'] },
  { v: '2.42', d: '19.11.2026', items: ['Im mobilen Dashboard lässt sich eine KR unter „Diese Woche“/„Alle KR“ antippen, um sie direkt auf Bereit oder Abgeschlossen zu setzen.'] },
  { v: '2.41', d: '19.11.2026', items: ['Die MIPP-Import-Meldung zeigt jetzt je KR, was sich geändert hat (neu/verschoben/geändert), nicht nur die Anzahl.'] },
  { v: '2.40', d: '19.11.2026', items: ['Ein MIPP-Import meldet sich im Dashboard mit Toast, Ton und Eintrag im Nachrichtenstrom – nur wenn sich wirklich etwas geändert hat.'] },
  { v: '2.39', d: '19.11.2026', items: ['Das Lesezeichen fragt vor dem Schließen oder Neuladen der Seite nach, solange der Auto-Import läuft, und merkt sich das gewählte Intervall.'] },
  { v: '2.38', d: '19.11.2026', items: ['PowerShell-Skript für den MIPP-Import ohne Erweiterung (Edge läuft unsichtbar im Hintergrund), Download auf der MIPP-Lesezeichen-Seite.'] },
  { v: '2.37', d: '19.11.2026', items: ['Edge-Erweiterung für den automatischen MIPP-Import mit eigenem Hintergrund-Tab, wählbarem Intervall und Steuerung im Symbol-Menü.'] },
  { v: '2.36', d: '19.11.2026', items: ['Auto-Import-Fenster verbessert: zeigt sich zuverlässiger, meldet Fehler statt zu schweigen, zeigt die Version in der Erfolgsmeldung.'] },
  { v: '2.35', d: '19.11.2026', items: ['Das MIPP-Lesezeichen kann automatisch alle 15, 30 oder 60 Minuten neu einlesen, mit einem kleinen Steuerfenster.'] },
  { v: '2.34', d: '19.11.2026', items: ['Admin-Schalter, um Schrumpftunnel-Einträge oder KR aus Halle 27 nur für die eigene Ansicht auszublenden (Import bleibt unberührt).'] },
  { v: '2.33', d: '19.11.2026', items: ['Das MIPP-Lesezeichen importiert jetzt direkt in die Datenbank, mit dem Zugang der Person, die es erzeugt hat.'] },
  { v: '2.32', d: '19.11.2026', items: ['Das Lesezeichen kopiert automatisch; das Dashboard erkennt eine MIPP-Liste in der Zwischenablage und zeigt gleich die Änderungen.'] },
  { v: '2.31', d: '19.11.2026', items: ['Schrumpftunnel und Maschine/komplett derselben KR gelten jetzt als zwei getrennte Einträge.'] },
  { v: '2.30', d: '19.11.2026', items: ['Der Admin kann für einen Account einen eigenen, einmaligen Startcode festlegen (am PC und mobil).'] },
  { v: '2.29', d: '19.11.2026', items: ['Nach dem Abmelden als Gast wird man nicht mehr automatisch wieder als Gast angemeldet.'] },
  { v: '2.28', d: '19.11.2026', items: ['Zurück-Knopf im Namensschritt der Anmeldung (Gast); mit dem eigenen Code anmelden geht jetzt auch direkt auf der Sperrseite.'] },
  { v: '2.27', d: '19.11.2026', items: ['Schrumpftunnel-Einträge aus MIPP werden jetzt angezeigt, auch zusammen mit Maschine.'] },
  { v: '2.26', d: '17.11.2026', items: ['Halle 27 kann per Account-Recht freigeschaltet werden; Anzeige, wann zuletzt aus MIPP importiert wurde.'] },
  { v: '2.25', d: '17.11.2026', items: ['Die Gelb-Einstufung der Länder (Europa, GUS-Staaten, Iran u. a.) wurde nach Vorgabe angepasst.'] },
  { v: '2.24', d: '16.11.2026', items: ['Der Admin kann Länder bearbeiten: Name, Punktfarbe, neue Länder, die drei Farben selbst (PC und mobil).'] },
  { v: '2.23', d: '16.11.2026', items: ['China als Seefracht (rot) eingestuft.'] },
  { v: '2.22', d: '16.11.2026', items: ['Länder werden ausgeschrieben, mit farbigem Punkt je Versandart: blau Sonderziele, gelb Europa/Landweg, rot Seefracht.'] },
  { v: '2.21', d: '16.11.2026', items: ['Vergangene Tage werden beim Import nur noch übernommen, wenn sich dort etwas geändert hat; die Ansicht springt danach nie mehr in eine vergangene Woche.'] },
  { v: '2.20', d: '16.11.2026', items: ['MIPP-Lesezeichen zeigt seine eigene Versionsnummer an, zur leichteren Fehlersuche.'] },
  { v: '2.6–2.19', d: '', items: ['Die Startcodes wurden rein numerisch (ohne Buchstaben und Bindestrich).', 'Das MIPP-Lesezeichen entstand: liest die Auslieferliste aus, erkennt Ländercode und Lieferumfang, zeigt sie zum Kopieren, mit vielen kleinen Verbesserungen bei der Erkennung.', 'Bildschirmschoner läuft jetzt auch, wenn der Tab im Hintergrund ist.'] },
  { v: 'davor', d: '', items: ['Grundaufbau der Seite: Cyberpunk-Design mit Farboptionen, Accounts mit QR-Code und eigenem Code, Messenger, Podest- und Kisten-Verwaltung, Halle 6 und 7.1 als Plan, mobiles Dashboard mit Karte, Hacking-Startanimation, Bildschirmschoner, PWA-Installation.'] }
];
