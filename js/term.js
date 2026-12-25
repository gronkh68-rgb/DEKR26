// Befehlszeile für das Terminal-Design (nur Dashboard). Führt Befehle über window.Dash (js/app.js) und Store aus;
// es gelten dieselben Rechte wie für die Knöpfe. Bewusst kein Befehl zum Löschen.
(function () {
  'use strict';
  var esc = Util.esc, HIST = 'dekr-term-hist';
  var DAY = { mo: 1, di: 2, mi: 3, do: 4, fr: 5 };
  var hist = [], hi = 0, out, inp, ghost, box, booted = false;
  try { hist = JSON.parse(localStorage.getItem(HIST)) || []; } catch (e) { hist = []; }

  function active() { return document.documentElement.getAttribute('data-theme') === 'term'; }
  // ---------- Ausgabe ----------
  // cls: c = Eingabe, d = gedimmt, w = Warnung, e = Fehler, g = hell. html ist bereits maskiert.
  function line(html, cls) {
    var d = document.createElement('div');
    if (cls) d.className = cls;
    d.innerHTML = html || '&nbsp;';
    out.appendChild(d);
    while (out.childElementCount > 400) out.removeChild(out.firstChild);
    out.scrollTop = out.scrollHeight;
  }
  function say(t, cls) { line(esc(t), cls); }
  function pad(s, n) { s = String(s); return s.length >= n ? s.slice(0, n) : s + ' '.repeat(n - s.length); }
  function bar(a, b) { var n = 20, f = b ? Math.round(a / b * n) : 0; return '[' + '#'.repeat(f) + '.'.repeat(n - f) + ']'; }

  // ---------- Daten ----------
  function tasks() {
    var all = Store.get().tasks;
    return Object.keys(all).map(function (id) { return Object.assign({}, all[id], { id: id }); });
  }
  function inWeek() { var w = Dash.week(); return tasks().filter(function (t) { return t.week === w; }); }
  function stat(t) { return t.closed ? 'abgeschlossen' : t.done ? 'bereit' : 'nicht bereit'; }
  function place(t) { return t.pos ? Halls.label(t.hall, t.pos) : t.from ? 'aus H' + t.from : '-'; }
  function dayTxt(t) { return Util.DAYS[t.day].slice(0, 2) + ' ' + Util.dayDate(t.week, t.day); }
  function kw(w) { return 'KW ' + w.split('-W')[1]; }
  function probs() { var p = Store.get().problems; return Object.keys(p).map(function (k) { return p[k]; }).filter(function (x) { return x.status === 'offen'; }); }
  function row(t) {
    var c = t.closed ? 'd' : t.done ? 'g' : 'w';
    line('  <a data-cmd="kr ' + esc(t.kr) + '">' + esc(t.kr) + '</a>' + ' '.repeat(Math.max(1, 11 - t.kr.length)) + esc(pad(place(t), 10) + pad(dayTxt(t), 11) + pad(t.scope || '-', 15)) + stat(t), c);
  }
  function table(list) {
    if (!list.length) { say('Keine Treffer.', 'd'); return; }
    say('  ' + pad('KR', 11) + pad('PLATZ', 10) + pad('TAG', 11) + pad('UMFANG', 15) + 'STATUS', 'd');
    list.sort(function (a, b) { return a.week < b.week ? -1 : a.week > b.week ? 1 : a.day - b.day || String(a.kr).localeCompare(String(b.kr)); });
    list.slice(0, 60).forEach(row);
    if (list.length > 60) say('  … und ' + (list.length - 60) + ' weitere', 'd');
    say(list.length + ' Einträge', 'd');
  }
  function find(arg) {
    var kr = Util.normKr(arg || '');
    if (!kr) { say('Welche KR? Zum Beispiel: kr 81004', 'w'); return null; }
    var l = tasks().filter(function (t) { return t.kr === kr; });
    if (!l.length) { say('KR ' + kr + ' nicht gefunden.', 'e'); return null; }
    return l;
  }
  function need(p) { if (Dash.can(p)) return true; say('Keine Berechtigung (dieser Account darf nur ansehen).', 'e'); return false; }
  // Status aller passenden Einträge einer KR ändern
  function change(arg, act, perm, ok, text) {
    if (!need(perm)) return;
    var l = find(arg);
    if (!l) return;
    var todo = l.filter(ok);
    if (!todo.length) { say('KR ' + l[0].kr + ' ist ' + stat(l[0]) + ', nichts geändert.', 'w'); return; }
    Dash.select(todo[0].id);
    Promise.all(todo.map(function (t) { return Dash.setStatus(t.id, act); }))
      .then(function () { say('OK  KR ' + l[0].kr + ' ' + text, 'g'); }, function () { say('Speichern fehlgeschlagen.', 'e'); });
  }

  // ---------- Befehle ----------
  // [Name, Aufruf, Beschreibung, Funktion(arg, rohtext), andere Namen]
  var CMDS = [
    ['liste', 'liste [mo-fr|offen|bereit]', 'KR der Woche auflisten', function (a) {
      var l = inWeek(); a = a.toLowerCase();
      if (DAY[a.slice(0, 2)]) l = l.filter(function (t) { return t.day === DAY[a.slice(0, 2)]; });
      else if (a === 'offen') l = l.filter(function (t) { return !t.done && !t.closed; });
      else if (a === 'bereit') l = l.filter(function (t) { return t.done && !t.closed; });
      else if (a) { say('Unbekannter Filter: ' + a, 'e'); return; }
      table(l);
    }, ['ls', 'dir']],
    ['kr', 'kr <nummer>', 'KR anzeigen und auf der Karte markieren', function (a) {
      var l = find(a); if (!l) return;
      Dash.mode(document.querySelector('.app').classList.contains('mode-map') ? 'map' : 'board');
      Dash.select(l[0].id);
      l.forEach(function (t) {
        say('KR ' + t.kr + '  ' + (t.scope || ''), 'g');
        say('  Platz   ' + place(t) + '\n  Tag     ' + dayTxt(t) + ' (' + kw(t.week) + ')');
        say('  Status  ' + stat(t) + (t.doneBy ? ', gemeldet von ' + t.doneBy : ''), t.done ? 'g' : 'w');
        var k = [['K1', t.k1], ['K2', t.k2], ['K5', t.k5], ['Flach', t.kf]].filter(function (x) { return x[1]; }).map(function (x) { return x[0] + ' x' + x[1]; }).join('  ');
        if (k) say('  Kisten  ' + k);
      });
      probs().filter(function (p) { return p.kr === l[0].kr; }).forEach(function (p) { say('  Problem ' + p.text + ' (' + p.by + ')', 'e'); });
    }, ['scan']],
    ['bereit', 'bereit <nummer>', 'KR als bereit melden', function (a) { change(a, 'ready', 'd_status', function (t) { return !t.done && !t.closed; }, 'ist bereit'); }],
    ['zurueck', 'zurueck <nummer>', 'Bereit-Meldung zurücknehmen', function (a) { change(a, 'notready', 'd_status', function (t) { return t.done && !t.closed; }, 'ist nicht bereit'); }],
    ['fertig', 'fertig <nummer>', 'KR abschließen', function (a) { change(a, 'close', 'd_close', function (t) { return !t.closed; }, 'ist abgeschlossen'); }, ['close']],
    ['oeffnen', 'oeffnen <nummer>', 'Abgeschlossene KR wieder öffnen', function (a) { change(a, 'reopen', 'd_close', function (t) { return t.closed; }, 'ist wieder offen'); }, ['open']],
    ['plan', 'plan <nummer> <platz> [mo-fr]', 'KR planen, z.B. plan 81004 7 42 B di', function (a) {
      if (!need('d_plan')) return;
      var w = a.split(/\s+/), kr = Util.normKr(w.shift() || ''), last = (w[w.length - 1] || '').toLowerCase(), d = DAY[last];
      if (!kr) { say('Aufruf: plan <nummer> <platz> [mo-fr]', 'w'); return; }
      if (d) w.pop();
      var g = function (i) { return document.getElementById(i); };
      g('pKr').value = kr; g('pPos').value = w.join(' '); g('pDay').value = d || Util.todayIdx();
      g('plan').requestSubmit();
      if (g('pKr').value) { g('pKr').value = ''; return; }   // abgelehnt: der Grund steht schon als Meldung da
      var t = tasks().filter(function (x) { return x.kr === kr; })[0];
      if (t) { Dash.select(t.id); say('OK  KR ' + kr + ' geplant: ' + place(t) + ', ' + dayTxt(t), 'g'); }
    }],
    ['suche', 'suche <text>', 'Alle Wochen durchsuchen (leer = zurück)', function (a) {
      Dash.search(a);
      if (!a) return;
      var q = a.toLowerCase();
      table(tasks().filter(function (t) { return (t.kr + ' ' + place(t) + ' ' + (t.scope || '')).toLowerCase().indexOf(q) >= 0; }));
    }, ['find', 'grep']],
    ['status', 'status', 'Stand der Woche', function () {
      var l = inWeek();
      say(kw(Dash.week()) + ' // ' + l.length + ' KR', 'g');
      for (var d = 1; d <= 5; d++) {
        var x = l.filter(function (t) { return t.day === d; }), n = x.filter(function (t) { return t.done; }).length;
        say('  ' + Util.DAYS[d].slice(0, 2) + ' ' + bar(n, x.length) + ' ' + n + '/' + x.length, x.length && n === x.length ? 'g' : '');
      }
      var p = probs().length;
      say('  Offene Probleme: ' + p, p ? 'e' : 'd');
    }, ['top']],
    ['halle', 'halle <7|6>', 'Halle wechseln', function (a) {
      var id = Halls.byShort(a.split('.')[0]);
      if (!id) { say('Hallen: ' + Halls.all.map(function (h) { return h.short; }).join(', '), 'w'); return; }
      Dash.setHall(id); say(Halls.get(id).name, 'g');
    }, ['cd']],
    ['woche', 'woche <+|-|heute|nr>', 'Woche wechseln', function (a) {
      var cur = Dash.week(), y = cur.split('-W')[0], w = a === '+' ? Util.addWeeks(cur, 1) : a === '-' ? Util.addWeeks(cur, -1) : !a || a === 'heute' ? Util.isoWeek() : '';
      if (!w && /^\d{1,2}$/.test(a) && +a >= 1 && +a <= 53) {
        w = y + '-W' + ('0' + a).slice(-2);
        if (Util.addWeeks(w, 0) !== w) w = '';   // KW 53 gibt es nicht in jedem Jahr
      }
      if (!w) { say('Aufruf: woche +, woche -, woche heute oder woche 52', 'w'); return; }
      Dash.setWeek(w); say(kw(w) + ' // ' + Util.dayDate(w, 1) + ' bis ' + Util.dayDate(w, 5) + ' // ' + inWeek().length + ' KR', 'g');
    }],
    ['karte', 'karte', 'Karte groß', function () { Dash.mode('map'); }],
    ['kalender', 'kalender', 'Kalender', function () { Dash.mode('cal'); }],
    ['board', 'board', 'Zurück zur Übersicht', function () { Dash.search(''); }],
    ['probleme', 'probleme', 'Offene Probleme', function () {
      var p = probs();
      if (!p.length) say('Keine offenen Probleme.', 'g');
      p.forEach(function (x) { line('  <a data-cmd="kr ' + esc(x.kr) + '">' + esc(x.kr) + '</a>  ' + esc(x.text + ' (' + x.by + ', ' + Util.time(x.t) + ')'), 'e'); });
    }],
    ['sag', 'sag <text>', 'Nachricht ans Dashboard schreiben', function (a) {
      if (!need('d_send')) return;
      if (!a) { say('Aufruf: sag <text>', 'w'); return; }
      Store.addMsg({ type: 'msg', by: Util.getName() || 'Deufol', text: a.slice(0, 300) }).then(function () { say('OK  gesendet', 'g'); }, function () { say('Senden fehlgeschlagen.', 'e'); });
    }, ['echo']],
    ['import', 'import', 'MIPP-Import öffnen', function () { if (need('d_plan')) document.getElementById('impOpen').click(); }],
    ['patchnotes', 'patchnotes', 'Was ist neu', function () { document.getElementById('verTag').click(); }],
    ['design', 'design <cyber|98|schlicht>', 'Design wechseln', function (a) {
      var t = { cyber: 'cp', '98': '98', schlicht: 'plain', terminal: 'term' }[a.toLowerCase()];
      if (t) DekrTheme.set(t); else say('Designs: cyber, 98, schlicht, terminal', 'w');
    }],
    ['matrix', 'matrix', 'Folge dem weißen Kaninchen', function () { rain(); }],
    ['clear', 'clear', 'Ausgabe leeren', function () { out.innerHTML = ''; }, ['cls']],
    ['hilfe', 'hilfe', 'Diese Liste', function () {
      line(CMDS.map(function (c) {
        return '<div><a data-fill="' + c[0] + '">' + esc(c[1]) + '</a>' + ' '.repeat(Math.max(1, 31 - c[1].length)) + '<span class="d">' + esc(c[2]) + '</span></div>';
      }).join(''), window.innerWidth > 1200 ? 'cols2' : '');
      say('TAB ergänzt, Pfeil hoch/runter holt alte Befehle, ESC schließt Fenster.', 'd');
    }, ['help', '?', 'man']]
  ];
  function lookup(n) { return CMDS.filter(function (c) { return c[0] === n || (c[4] || []).indexOf(n) >= 0; })[0]; }

  function run(raw) {
    raw = raw.trim();
    if (!raw) return;
    say('> ' + raw, 'c');
    if (hist[hist.length - 1] !== raw) { hist.push(raw); hist = hist.slice(-50); }
    hi = hist.length;
    try { localStorage.setItem(HIST, JSON.stringify(hist)); } catch (e) { /* nur für diese Sitzung */ }
    var m = /^(\S+)\s*([\s\S]*)$/.exec(raw), c = lookup(m[1].toLowerCase().replace(/ö/g, 'oe').replace(/ü/g, 'ue'));
    // Nur eine KR-Nummer getippt: direkt anzeigen
    if (!c && !m[2] && tasks().some(function (t) { return t.kr === Util.normKr(raw); })) { c = lookup('kr'); m[2] = raw; }
    if (!c) { say('Unbekannter Befehl: ' + m[1] + '. „hilfe“ zeigt alle Befehle.', 'e'); return; }
    try { c[3](m[2].trim()); } catch (e) { say('Fehler: ' + e.message, 'e'); }
  }

  // ---------- Vervollständigung ----------
  var ARGS = {
    liste: ['mo', 'di', 'mi', 'do', 'fr', 'offen', 'bereit'], woche: ['heute'], design: ['cyber', '98', 'schlicht'],
    halle: Halls.all.map(function (h) { return h.short; })
  };
  function krFor(cmd) {
    return tasks().filter(function (t) {
      return cmd === 'bereit' ? !t.done && !t.closed : cmd === 'zurueck' ? t.done && !t.closed : cmd === 'fertig' ? !t.closed : cmd === 'oeffnen' ? t.closed : cmd === 'kr';
    }).map(function (t) { return t.kr; }).sort();
  }
  function options(v) {
    var m = /^(\S+)\s+(\S*)$/.exec(v);
    if (!m) return /^\S+$/.test(v) ? CMDS.map(function (c) { return c[0]; }).filter(function (n) { return n.indexOf(v.toLowerCase()) === 0; }) : [];
    var c = lookup(m[1].toLowerCase());
    if (!c) return [];
    var seen = {};
    return (ARGS[c[0]] || krFor(c[0])).filter(function (o) { return o.toLowerCase().indexOf(m[2].toLowerCase()) === 0 && !seen[o] && (seen[o] = 1); });
  }
  function complete(v) { var o = options(v)[0]; return o ? v.slice(0, v.length - (/\S*$/.exec(v)[0].length)) + o : ''; }
  function drawGhost() {
    var v = inp.value, c = v && complete(v);
    ghost.textContent = c && c.length > v.length ? ' '.repeat(v.length) + c.slice(v.length) : '';
  }

  // ---------- Matrix-Regen ----------
  var rainIv = null;
  function rain() {
    var cv = document.getElementById('termRain');
    if (!cv) { cv = document.createElement('canvas'); cv.id = 'termRain'; document.body.appendChild(cv); }
    cv.hidden = false; cv.width = innerWidth; cv.height = innerHeight;
    var g = cv.getContext('2d'), S = 18, n = Math.ceil(cv.width / S), y = [], i;
    var krs = inWeek().map(function (t) { return t.kr; }).join('') || 'DEUKRO26';
    for (i = 0; i < n; i++) y.push(Math.floor(Math.random() * -40));
    g.font = S + "px 'Share Tech Mono', monospace";
    clearInterval(rainIv);
    rainIv = setInterval(function () {
      g.fillStyle = 'rgba(0,0,0,.09)'; g.fillRect(0, 0, cv.width, cv.height);
      for (var c = 0; c < n; c++) {
        g.fillStyle = '#39ff14'; g.fillText(krs[(c * 7 + y[c] + 400) % krs.length], c * S, (y[c] - 1) * S);
        g.fillStyle = '#e6ffe0'; g.fillText(krs[(c * 7 + y[c] + 401) % krs.length], c * S, y[c] * S);
        if (++y[c] * S > cv.height && Math.random() > .96) y[c] = 0;
      }
    }, 55);
    var stop = function (e) {
      if (e) { e.preventDefault(); e.stopPropagation(); }
      clearInterval(rainIv); cv.hidden = true;
      document.removeEventListener('keydown', stop, true); document.removeEventListener('pointerdown', stop, true);
    };
    setTimeout(function () { document.addEventListener('keydown', stop, true); document.addEventListener('pointerdown', stop, true); }, 200);
  }

  // ---------- Aufbau ----------
  function build() {
    box = document.createElement('section');
    box.id = 'term'; box.hidden = true; box.setAttribute('aria-label', 'Befehlszeile');
    box.innerHTML = '<div id="termOut" role="log" tabindex="0" aria-label="Ausgabe"></div><form id="termF" autocomplete="off"><label for="termIn">deukro26:~$</label>' +
      '<span class="t-in"><span id="termGhost" aria-hidden="true"></span><input id="termIn" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="340"></span></form>';
    document.querySelector('.appmain').appendChild(box);
    out = document.getElementById('termOut'); inp = document.getElementById('termIn'); ghost = document.getElementById('termGhost');
    hi = hist.length;
    document.getElementById('termF').onsubmit = function (e) { e.preventDefault(); var v = inp.value; inp.value = ''; drawGhost(); run(v); };
    inp.oninput = drawGhost;
    inp.onkeydown = function (e) {
      if (e.key === 'Tab' && !e.shiftKey && inp.value) {
        var o = options(inp.value), c = complete(inp.value);
        e.preventDefault();
        if (o.length > 1 && /\s$/.test(inp.value)) say(o.slice(0, 40).join('  '), 'd');
        else if (c) inp.value = c + (options(c + ' ').length ? ' ' : '');
        drawGhost();
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        hi = Math.max(0, Math.min(hist.length, hi + (e.key === 'ArrowUp' ? -1 : 1)));
        inp.value = hist[hi] || ''; drawGhost();
      }
    };
    box.addEventListener('click', function (e) {
      var a = e.target.closest('a');
      if (a && a.dataset.cmd) run(a.dataset.cmd);
      if (a && a.dataset.fill) { inp.value = a.dataset.fill + ' '; drawGhost(); }
      if (a || !String(window.getSelection())) inp.focus();
    });
    // Lostippen landet immer in der Befehlszeile; ESC schließt das offene Fenster
    document.addEventListener('keydown', function (e) {
      if (!active() || e.defaultPrevented || document.documentElement.classList.contains('lgn-open')) return;
      var open = Array.prototype.filter.call(document.querySelectorAll('.modal'), function (m) { return !m.hidden; }).pop();
      if (open) { if (e.key === 'Escape') { open.hidden = true; inp.focus(); } return; }
      if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1 || e.key === ' ' || document.querySelector('.prf-wrap')) return;
      if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
      inp.focus();
    });
    // Eingehende Meldungen auch ins Protokoll schreiben
    var toast = document.getElementById('toast');
    new MutationObserver(function () {
      if (active() && toast.textContent) say('[' + Util.time(Date.now()) + '] ' + toast.textContent, 'w');
    }).observe(toast, { childList: true });
  }
  function boot() {
    if (booted || !active() || !Store.isLoaded() || document.documentElement.classList.contains('lgn-open')) return;
    booted = true;
    say('DEUKRO26 TERMINAL ' + (window.DEKR_VERSION ? 'v' + DEKR_VERSION.n : ''), 'g');
    say('Verbindung ' + (Store.isOffline() ? 'OFFLINE' : Store.remote ? 'LIVE' : 'LOKAL-DEMO') + ' // Benutzer ' + (Util.getName() || '-'), 'd');
    run('status');
    hist.pop(); hi = hist.length;   // der automatische Aufruf gehört nicht in den Verlauf
    line('Tippe <a data-cmd="hilfe">hilfe</a> für alle Befehle.', 'd');
    if (window.innerWidth > 950) inp.focus();
  }
  function sync() { box.hidden = !active(); boot(); }

  build();
  document.addEventListener('dekr-theme', sync);
  Store.subscribe(boot);
  sync();
})();
