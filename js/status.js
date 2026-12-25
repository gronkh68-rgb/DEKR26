// Öffentliche Bestätigungs-Seite für einen Status-QR (siehe js/sqr.js). Keine Anmeldung nötig:
// jeder, der den gedruckten Code scannt, kann die zugeordnete KR genau einmal bestätigen.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = Util.esc;
  var id = new URLSearchParams(location.search).get('s') || '';
  var box = $('sqBox');
  function show(html) { box.innerHTML = html; }
  var HEAD = '<h1>DEUKRO26 · Status-QR</h1>';
  function header(q) { return '<div class="sq-id">ID-' + esc(String(id).slice(-6).toUpperCase()) + '</div><div class="sq-kr">KR ' + esc(q.kr) + '</div>'; }

  if (!Store.remote) { show(HEAD + '<div class="sq-note sq-bad">Diese Seite braucht eine gemeinsame Datenbank.</div>'); return; }
  if (!id) { show(HEAD + '<div class="sq-note sq-bad">Kein Code angegeben.</div>'); return; }

  // Terminal-Zeilen nacheinander einblenden, am Ende der große grüne Haken + „BESTÄTIGT",
  // danach schließt sich der Tab von selbst (klappt nur, wenn der Browser das zulässt).
  function runTerm(term, lines, done) {
    var i = 0;
    (function next() {
      if (i >= lines.length) { setTimeout(done, 250); return; }
      var li = document.createElement('i');
      li.textContent = lines[i];
      if (i === lines.length - 1) li.className = 'done';
      term.appendChild(li);
      i++;
      setTimeout(next, 380);
    })();
  }
  function finish(q) {
    var term = document.createElement('div');
    term.className = 'sq-term';
    box.insertAdjacentElement('beforeend', term);
    runTerm(term, ['> Code ' + String(id).slice(-6).toUpperCase() + ' erkannt', '> KR ' + q.kr + ' zugeordnet', '> Bestätigung gespeichert'], function () {
      box.insertAdjacentHTML('beforeend', '<div class="sq-ok">✔</div><div class="sq-done">BESTÄTIGT</div>');
      setTimeout(function () { window.close(); }, 3000);
    });
  }

  // Keine Eingabe, kein Knopf: das Scannen selbst ist die Bestätigung. Jeder, der den Code kennt,
  // kann bestätigen (serverseitig durch die aktuelle Generation vor doppeltem/veraltetem Scan geschützt).
  function load() {
    show(HEAD + '<div class="sq-note">Bestätige …</div>');
    Store.raw('/sqr/' + id).then(function (r) { return r.ok ? r.json() : null; }).then(function (q) {
      if (!q) { show(HEAD + '<div class="sq-note sq-bad">Dieser Code ist nicht mehr gültig.</div>'); return; }
      var c = q.g && q.g[q.gen];
      if (c) { show(header(q)); finish(q); return; }
      // Blanko-Code oder nach einer Bestätigung schon wieder freigegeben: nichts zu bestätigen
      if (q.kr === '–') { show(HEAD + '<div class="sq-note sq-bad">Diesem Code ist gerade keine KR zugewiesen.</div>'); return; }
      Store.raw('/sqr/' + id + '/g/' + q.gen, { method: 'PUT', body: JSON.stringify({ at: Date.now() }) }).then(function (r) {
        if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? 'Dieser Code wurde inzwischen schon bestätigt oder neu zugewiesen.' : 'Keine Verbindung.');
        window.Push.send('', 'Status-QR bestätigt', 'KR ' + q.kr + ' bestätigt (Status-QR)', 3, ['white_check_mark']);
        show(header(q));
        finish(q);
      }).catch(function (e) {
        show(HEAD + '<div class="sq-note sq-bad">' + esc((e && e.message) || 'Fehler, bitte neu laden.') + '</div>');
      });
    }).catch(function () { show(HEAD + '<div class="sq-note sq-bad">Keine Verbindung – bitte Internet prüfen und neu laden.</div>'); });
  }
  load();
})();
