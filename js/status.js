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

  function load() {
    Store.raw('/sqr/' + id).then(function (r) { return r.ok ? r.json() : null; }).then(function (q) {
      if (!q) { show(HEAD + '<div class="sq-note sq-bad">Dieser Code ist nicht mehr gültig.</div>'); return; }
      var c = q.g && q.g[q.gen];
      if (c) {
        show('<div class="sq-ok">✔</div><h1>Bereits bestätigt</h1><div class="sq-kr">KR ' + esc(q.kr) + '</div><div class="sq-note">Bestätigt am ' +
          esc(new Date(c.at).toLocaleString('de-DE')) + (c.by ? ' von ' + esc(c.by) : '') + '</div>');
        return;
      }
      show(HEAD + '<div class="sq-kr">KR ' + esc(q.kr) + '</div>' +
        '<div class="sq-note">Bestätigen, dass diese Sendung angekommen bzw. abgeholt ist.</div>' +
        '<input id="sqBy" maxlength="40" placeholder="Name/Firma (optional)" autocomplete="off">' +
        '<button class="btn-main" id="sqGo" style="width:100%">Jetzt bestätigen</button>' +
        '<div class="sq-note sq-bad" id="sqErr"></div>');
      $('sqGo').onclick = function () {
        $('sqGo').disabled = true;
        var by = ($('sqBy').value || '').trim().slice(0, 40);
        Store.raw('/sqr/' + id + '/g/' + q.gen, { method: 'PUT', body: JSON.stringify({ at: Date.now(), by: by || null }) }).then(function (r) {
          if (!r.ok) throw new Error(r.status === 403 ? 'Dieser Code wurde inzwischen schon bestätigt oder neu zugewiesen. Bitte neu laden.' : 'Keine Verbindung, bitte erneut versuchen.');
          window.Push.send('', 'Status-QR bestätigt', 'KR ' + q.kr + ' bestätigt' + (by ? ' von ' + by : '') + ' (Status-QR)', 3, ['white_check_mark']);
          show('<div class="sq-ok">✔</div><h1>Bestätigt</h1><div class="sq-kr">KR ' + esc(q.kr) + '</div><div class="sq-note">Danke, die Bestätigung wurde gespeichert.</div>');
        }).catch(function (e) {
          $('sqGo').disabled = false;
          $('sqErr').textContent = (e && e.message) || 'Fehler, bitte erneut versuchen.';
        });
      };
    }).catch(function () { show(HEAD + '<div class="sq-note sq-bad">Keine Verbindung – bitte Internet prüfen und neu laden.</div>'); });
  }
  load();
})();
