// Status-QR: ein druckbarer, wiederverwendbarer QR-Code für genau eine KR (siehe status.html).
// Scannen braucht keine Anmeldung, zeigt dem Scannenden „Bestätigt" und löst beim nächsten offenen
// Dashboard eine Nachricht aus – die KR selbst (Status, Position …) wird dadurch nicht verändert.
// Die Zuweisung am Status-QR-Code selbst wird nach der Bestätigung automatisch zurückgesetzt (siehe
// watch()/clear()), der gedruckte Code ist dann sofort wieder frei für die nächste KR.
// Die Zuordnung (welche KR) lässt sich jederzeit neu setzen (reassign), ohne den gedruckten Code zu ändern.
// Jede Zuweisung hat eine eigene Generation „gen" (als Text, z.B. '1', '2', …); bestätigt wird unter
// sqr/<id>/g/<gen>, nie am Eintrag selbst – so kann ein zwischenzeitlich veralteter Scan (alte Generation)
// serverseitig nie mehr etwas bestätigen, auch nicht durch einen Schreibzugriff ohne die App.
window.StatusQr = (function () {
  'use strict';

  function list(state) {
    return Object.keys(state.sqr || {}).map(function (id) { return Object.assign({ id: id }, state.sqr[id]); })
      .sort(function (a, b) { return (b.updated || b.created || 0) - (a.updated || a.created || 0); });
  }
  // Bestätigung der aktuellen Zuweisung (frühere Generationen bleiben als Verlauf in q.g stehen)
  function current(q) { return q && q.g && q.g[q.gen]; }
  // KR-Nummern für die Autovervollständigung beim Anlegen/Neuzuweisen: abgeschlossene KR werden nicht angeboten
  function openKrs(state) {
    return Object.keys(state.tasksAll || {}).map(function (id) { return state.tasksAll[id]; })
      .filter(function (t) { return t && !t.closed; })
      .sort(function (a, b) { return String(a.kr).localeCompare(String(b.kr), 'de', { numeric: true }); });
  }
  function url(id) {
    var u = new URL('status.html', location.href);
    u.searchParams.set('s', id);
    return u.href;
  }
  function create(kr, by) {
    var id = Util.uid();
    return Store.setSqr(id, { kr: String(kr).trim().slice(0, 20), by: String(by || '').trim().slice(0, 40), gen: '1', created: Date.now() }).then(function () { return id; });
  }
  // Neu zuweisen: andere KR, neue Generation – eine noch offene, aber schon geladene alte Scan-Seite
  // kann die vorherige Generation serverseitig nicht mehr bestätigen (siehe firebase-rules.json).
  function reassign(state, id, kr, by) {
    var q = (state.sqr || {})[id];
    if (!q) return Promise.reject(new Error('Status-QR nicht gefunden.'));
    var gen = String((parseInt(q.gen, 10) || 1) + 1);
    return Store.updateSqr(id, { kr: String(kr).trim().slice(0, 20), by: String(by || '').trim().slice(0, 40), gen: gen, updated: Date.now() });
  }
  function remove(id) { return Store.removeSqr(id); }
  // Leermelden: Zuweisung zurücksetzen (wie reassign auf "–"), der gedruckte Code und seine ID bleiben
  // bestehen und sind sofort wieder frei für die nächste KR – im Unterschied zu remove() kein echtes Löschen.
  function clear(state, id, by) { return reassign(state, id, '–', by); }
  // Mehrere Blanko-Codes auf einmal anlegen (noch keiner KR zugewiesen, siehe "–"); n Stück nacheinander,
  // damit keine zwei dieselbe Util.uid() bekommen.
  function createMany(n, by) {
    var ids = [], i = 0;
    function next() {
      if (i >= n) return Promise.resolve(ids);
      i++;
      return create('–', by).then(function (id) { ids.push(id); return next(); });
    }
    return next();
  }

  // Jede Bestätigung der aktuellen Generation wird genau einmal als Nachricht gemeldet (Feed/Ton), auch wenn beim
  // Scannen kein Dashboard offen war. Reihenfolge: Nachricht schreiben, dann als gemeldet vermerken, erst dann die
  // Zuweisung zurücksetzen (siehe clear()) – sonst wäre die KR-Nummer weg, bevor sie jemand gesehen hat.
  // Ob schon gemeldet wurde, steht dauerhaft am Eintrag selbst (q.notified = "gen@at"), denn Nachrichten werden nach
  // 14 Tagen aufgeräumt. Die feste Nachrichten-ID verhindert Doppelte, wenn mehrere Geräte gleichzeitig melden.
  // Das Zurücksetzen braucht Admin-Rechte (siehe firebase-rules.json) – klappt zuverlässig, solange
  // irgendein Dashboard mit Admin-Anmeldung offen ist; andere Geräte dürfen es versuchen, schadet nicht.
  var MAX_AGE = 14 * 864e5, RETRY = 30000;
  var handled = {};
  function report(state, id, t, c, mark) {
    var msgId = 'sqr_' + id + '_' + t.gen, at = Math.min(+c.at || Date.now(), Date.now());
    if (t.notified === mark || t.kr === '–') return Promise.resolve();
    var known = (state.msgs || {})[msgId] || Date.now() - at > MAX_AGE;
    var written = known ? Promise.resolve() : Store.setMsg(msgId, {
      type: 'sqr', kr: t.kr, sqrId: id, sqrGen: t.gen, by: c.by || 'Status-QR', t: at,
      text: 'KR ' + t.kr + ' bestätigt' + (c.by ? ' von ' + c.by : '') + ' (Status-QR)'
    });
    return written.then(function () {
      return Store.updateSqr(id, { notified: mark }).catch(function () { /* die feste Nachrichten-ID verhindert Doppelte */ });
    });
  }
  function watch(state) {
    var sq = state.sqr || {};
    Object.keys(sq).forEach(function (id) {
      var t = sq[id], c = current(t);
      if (!t || !c) return;
      var mark = t.gen + '@' + c.at;
      if (handled[id] === mark) return;
      handled[id] = mark;
      report(state, id, t, c, mark).then(function () {
        if (t.kr === '–') return null;
        // Inzwischen von Hand neu zugewiesen? Dann nicht überschreiben.
        var now = (Store.get().sqr || {})[id];
        if (!now || now.gen !== t.gen) return null;
        return clear(Store.get(), id, '').catch(function () { /* nur ein Dashboard mit Admin-Rechten kann das wirklich schreiben */ });
      }, function () {
        // Nachricht nicht gespeichert (z.B. offline): nicht zurücksetzen, später erneut versuchen
        setTimeout(function () { if (handled[id] === mark) delete handled[id]; watch(Store.get()); }, RETRY);
      });
    });
  }

  return { list: list, current: current, openKrs: openKrs, url: url, create: create, createMany: createMany, reassign: reassign, clear: clear, remove: remove, watch: watch };
})();
