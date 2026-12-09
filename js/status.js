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

  if (!Store.remote) { show(HEAD + '<div class="sq-note sq-bad">Diese Seite braucht eine gemeinsame Datenbank.</div>'); return; }
  if (!id) { show(HEAD + '<div class="sq-note sq-bad">Kein Code angegeben.</div>'); return; }

  // Keine Eingabe, kein Knopf: das Scannen selbst ist die Bestätigung. Jeder, der den Code kennt,
  // kann bestätigen (serverseitig durch die aktuelle Generation vor doppeltem/veraltetem Scan geschützt).
  function load() {
    show(HEAD + '<div class="sq-note">Bestätige …</div>');
    Store.raw('/sqr/' + id).then(function (r) { return r.ok ? r.json() : null; }).then(function (q) {
      if (!q) { show(HEAD + '<div class="sq-note sq-bad">Dieser Code ist nicht mehr gültig.</div>'); return; }
      var c = q.g && q.g[q.gen];
      if (c) {
        show('<div class="sq-ok">✔</div><h1>Bestätigt</h1><div class="sq-note">Bestätigt am ' +
          esc(new Date(c.at).toLocaleString('de-DE')) + '</div>');
        return;
      }
      Store.raw('/sqr/' + id + '/g/' + q.gen, { method: 'PUT', body: JSON.stringify({ at: Date.now() }) }).then(function (r) {
        if (!r.ok) throw new Error(r.status === 403 ? 'Dieser Code wurde inzwischen schon bestätigt oder neu zugewiesen.' : 'Keine Verbindung.');
        window.Push.send('', 'Status-QR bestätigt', 'KR ' + q.kr + ' bestätigt (Status-QR)', 3, ['white_check_mark']);
        show('<div class="sq-ok">✔</div><h1>Bestätigt</h1>');
      }).catch(function (e) {
        show(HEAD + '<div class="sq-note sq-bad">' + esc((e && e.message) || 'Fehler, bitte neu laden.') + '</div>');
      });
    }).catch(function () { show(HEAD + '<div class="sq-note sq-bad">Keine Verbindung – bitte Internet prüfen und neu laden.</div>'); });
  }
  load();
})();
