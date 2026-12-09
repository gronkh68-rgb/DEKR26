// Status-QR: ein druckbarer, wiederverwendbarer QR-Code für genau eine KR (siehe status.html).
// Scannen braucht keine Anmeldung, zeigt dem Scannenden „Bestätigt" und löst beim nächsten offenen
// Dashboard eine Nachricht aus – die KR selbst (Status, Position …) wird dadurch nicht verändert.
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

  // Ein offenes Dashboard merkt sich den letzten bekannten Bestätigungsstand und meldet jede neue
  // Bestätigung der jeweils aktuellen Generation als Nachricht (Feed/Ton). Beim ersten Durchlauf nach
  // dem Laden werden vorhandene Bestätigungen nicht nachträglich gemeldet.
  var seen = null;
  function watch(state) {
    var sq = state.sqr || {}, first = !seen;
    seen = seen || {};
    Object.keys(sq).forEach(function (id) {
      var t = sq[id], c = current(t);
      if (!t || !c) return;
      var mark = t.gen + '@' + c.at;
      if (seen[id] === mark) return;
      seen[id] = mark;
      if (first) return;
      var already = Object.keys(state.msgs || {}).some(function (mid) {
        var m = state.msgs[mid]; return m && m.type === 'sqr' && m.sqrId === id && m.sqrGen === t.gen;
      });
      if (already) return;
      Store.addMsg({
        type: 'sqr', kr: t.kr, sqrId: id, sqrGen: t.gen, by: c.by || 'Status-QR',
        text: 'KR ' + t.kr + ' bestätigt' + (c.by ? ' von ' + c.by : '') + ' (Status-QR)'
      }).catch(function () { /* nächster Durchlauf versucht es erneut */ });
    });
  }

  return { list: list, current: current, openKrs: openKrs, url: url, create: create, createMany: createMany, reassign: reassign, remove: remove, watch: watch };
})();
