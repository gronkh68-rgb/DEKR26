// Erzeugt das XSCS-Lesezeichen (Bookmarklet). Liest die zuletzt im Dashboard gespeicherte Übertragungs-Liste aus Firebase
// und fügt sie als Datei in das Datei-Feld der aktuellen Seite ein (z.B. die XSCS-Upload-Fläche). Keine Verbindung zum
// Dashboard-Tab nötig. Das Programm darf keine Zeilenkommentare und keine Doppel-Schrägstriche enthalten (werden beim
// Erzeugen entfernt).
(function () {
  'use strict';
  var SRC = function () {
    var VER = '__VER__', CFG = __CFG__;
    function toast(txt, bad) {
      var t = document.createElement('div');
      t.style.cssText = 'position:fixed;right:16px;top:16px;z-index:2147483647;max-width:380px;padding:12px 18px;background:#05060b;color:' + (bad ? '#ff2a55' : '#2dffb3') + ';border:2px solid ' + (bad ? '#ff2a55' : '#2dffb3') + ';font:700 13px monospace;letter-spacing:.03em;box-shadow:0 0 16px rgba(0,0,0,.6)';
      t.textContent = txt;
      document.body.appendChild(t);
      setTimeout(function () { t.remove(); }, 6000);
    }
    if (!CFG) { toast('Kein Zugang im Lesezeichen - auf der Seite "XSCS-Übertragung" im Dashboard angemeldet neu ziehen.', true); return; }
    var tok = '';
    fetch('https:' + '/' + '/securetoken.googleapis.com/v1/token?key=' + encodeURIComponent(CFG.key), { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(CFG.refresh) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error((j.error && j.error.message) || 'Anmeldung HTTP ' + r.status); return j.id_token || j.idToken; }); })
      .then(function (t) { tok = t; return fetch(CFG.db + '/settings/xscsTransfer.json?auth=' + encodeURIComponent(tok)); })
      .then(function (r) { if (!r.ok) throw new Error('Lesen HTTP ' + r.status); return r.json(); })
      .then(function (d) {
        if (!d || !d.text) { toast('Keine gespeicherte Liste gefunden - zuerst im Dashboard unter Admin > Datei-Übertragung etwas speichern.', true); return; }
        var inp = document.querySelector('input[type=file]');
        if (!inp) { toast('Kein Datei-Feld auf dieser Seite gefunden.', true); return; }
        var file = new File([d.text], 'transfer.csv', { type: 'text/csv' });
        var dt = new DataTransfer();
        dt.items.add(file);
        inp.files = dt.files;
        inp.dispatchEvent(new Event('change', { bubbles: true }));
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        var age = Math.max(0, Math.round((Date.now() - (d.at || Date.now())) / 60000));
        toast('✔ Datei eingefügt (gespeichert vor ' + age + ' Min' + (d.by ? ' von ' + d.by : '') + '). Bitte prüfen und absenden. v' + VER, false);
      }, function (er) { toast('✖ ' + String((er && er.message) || er), true); });
  };
  var body = SRC.toString().replace(/\/\/[^\n]*\n/g, '\n').replace(/\s*\n\s*/g, ' ');
  var ver = (window.DEKR_VERSION && window.DEKR_VERSION.n) || '?';
  document.getElementById('bmVer').textContent = 'v' + ver;
  var A = {}, C = window.DEKR_CONFIG || {};
  try { A = JSON.parse(localStorage.getItem('dekr26_auth')) || {}; } catch (e) { A = {}; }
  var haveAuth = !!(A.refresh && C.authApiKey && C.firebaseUrl);
  var url = '', cfg = haveAuth ? { key: C.authApiKey, db: C.firebaseUrl, refresh: A.refresh } : null;
  var code = '(' + body.replace('__VER__', ver).replace('__CFG__', function () { return JSON.stringify(cfg); }) + ')()';
  url = 'javascript:' + encodeURIComponent(code);
  document.getElementById('bm').setAttribute('href', url);
  document.getElementById('bmCode').value = url;
  document.getElementById('bmAuth').textContent = haveAuth
    ? 'Zugang enthalten. Klick auf der Zielseite fügt die zuletzt gespeicherte Liste automatisch ins Datei-Feld ein.'
    : 'Kein Zugang gefunden: Öffne diese Seite in dem Browser, in dem du im Dashboard angemeldet bist.';
  document.getElementById('copyBm').onclick = function () {
    var info = document.getElementById('copyInfo');
    try { navigator.clipboard.writeText(url).then(function () { info.textContent = 'Kopiert.'; }, function () { info.textContent = 'Bitte Code im Feld markieren und kopieren.'; }); } catch (e) { info.textContent = 'Bitte Code im Feld markieren und kopieren.'; }
  };
  document.getElementById('bm').onclick = function (e) { e.preventDefault(); alert('Diesen Knopf in die Lesezeichenleiste ziehen, nicht hier klicken.'); };
})();
