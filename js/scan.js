// Handy-Seite: Beipack melden, Podest bestellen, Bestellungen bearbeiten, Probleme lösen
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var esc = Util.esc;
  var WEEK = Util.isoWeek();
  var params = new URLSearchParams(location.search);
  var RECENT_KEY = 'dekr26_recent_' + ((Account.session() || {}).id || new URLSearchParams(location.search).get('q') || 'x');
  var recent = [];
  try { recent = JSON.parse(localStorage.getItem(RECENT_KEY)) || []; } catch (e) { recent = []; }
  var PERM_KEYS = ['report', 'order', 'podest', 'solve', 'status', 'dash', 'ueber', 'kisten'];
  var VIEWS = ['beipack', 'podest', 'ueber', 'orders', 'problems', 'dash', 'admin'];
  // Kisten je KR: Feld-Schlüssel -> Anzeigename. Wird im KR-Popup (openKrAct) gezählt, kein eigener Reiter mehr.
  var KISTEN = [['k1', 'K1'], ['k2', 'K2'], ['k5', 'K5'], ['kf', 'Flach']];

  // Name, Funktion und Rechte kommen vom QR-Code (?q=ID, im Dashboard gepflegt).
  // n/f/p im Link sind nur Rückfall, falls die Daten nicht aus der Datenbank kommen.
  // Wer angemeldet ist (Code), nutzt sein Profil; ?q=ID bleibt nur für alte QR-Links. Der Admin hat alle Rechte.
  var qid = (Account.session() || {}).id || params.get('q') || '';
  if (!qid && Account.isAdmin()) qid = 'admin';
  var urlName = (params.get('n') || '').trim();
  // Rückfall nur ohne gemeinsame Datenbank (Demo): sonst muss ein gelöschter QR-Code ungültig werden
  var urlQr = urlName && !Store.remote ? { name: urlName, func: (params.get('f') || '').trim(), perms: toPerms(params.get('p')) } : null;
  var qr = urlQr, view = '', pdSel = {};
  var urlKey = (params.get('k') || '').trim(), autoAsked = false;
    // Anmelden mit dem eigenen Code (ohne Freigabe): das Gerät trägt sich über den Code selbst ein
    $('lockAcct').onsubmit = function (e) {
      e.preventDefault();
      $('lockAcctErr').textContent = '';
      Account.claim(Store.get(), $('lockAcctCode').value, $('lockAcctZg').value.trim() || urlKey).then(function () { location.reload(); })
        .catch(function (x) { $('lockAcctErr').textContent = (x && x.message) || 'Anmeldung fehlgeschlagen.'; });
    };
  $('lockReq').onsubmit = function (e) {
    e.preventDefault();
    $('lockReqErr').textContent = '';
    Store.requestAccess($('lockCodeIn').value || urlKey).catch(function (err) {
      $('lockReqErr').textContent = err && err.message === 'code' ? 'Zugangscode falsch oder fehlt.' : 'Keine Verbindung – bitte erneut versuchen.';
    });
  };

  function toPerms(s) {
    var o = {};
    String(s || '').split(',').forEach(function (k) { if (PERM_KEYS.indexOf(k) >= 0) o[k] = 1; });
    return o;
  }
  function perms() {
    var p = (qr && qr.perms) || {};
    return Object.keys(p).length ? p : { report: 1, order: 1 };   // Vorgabe für ältere Codes
  }
  function who() { return qr.func ? qr.name + ' · ' + qr.func : qr.name; }
  function toast(t, bad) {
    var el = $('toast');
    el.textContent = t;
    el.style.borderColor = el.style.color = bad ? 'var(--red)' : 'var(--green)';
    el.classList.add('show');
    setTimeout(function () { el.classList.remove('show'); }, 3500);
  }
  AdminM.setToast(toast);
  function fail() { toast('Fehler – bitte erneut versuchen', true); }
  function renderRecent() {
    $('hist').innerHTML = recent.length
      ? '<div class="col-title orb" style="margin-bottom:6px">Zuletzt</div>' + recent.slice(0, 15).map(function (m) {
        return '<div class="msg done">' + esc(m.text) + '<small>' + Util.time(m.t) + '</small></div>';
      }).join('') : '';
  }
  // Die Liste bleibt über Neuladen und Schließen erhalten (nur im Browser dieses Handys)
  function done(text) {
    recent.unshift({ t: Date.now(), text: text });
    recent = recent.slice(0, 30);
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(recent)); } catch (e) { /* ignorieren */ }
    renderRecent();
  }
  renderRecent();

  // ---------- Benachrichtigungen ----------
  function canNotify() { return 'Notification' in window && Notification.permission === 'granted'; }
  function notify(title, body, tag, kind) {
    Sound.play(kind || 'ding');
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    if (!canNotify()) return;
    var plain = function () { try { new Notification(title, { body: body, tag: tag }); } catch (e) { /* ignorieren */ } };
    if (navigator.serviceWorker && navigator.serviceWorker.ready) {
      var timeout = new Promise(function (_, rej) { setTimeout(rej, 2000); });
      Promise.race([navigator.serviceWorker.ready, timeout]).then(function (reg) { reg.showNotification(title, { body: body, tag: tag }); }).catch(plain);
    } else plain();
  }
  function notifState() {
    var el = $('notifInfo'), b = $('notifBtn');
    if (!('Notification' in window)) { el.textContent = 'Dieser Browser unterstützt keine Benachrichtigungen.'; b.hidden = true; return; }
    b.hidden = Notification.permission === 'granted';
    el.textContent = Notification.permission === 'granted'
      ? 'Benachrichtigungen sind aktiv, solange diese Seite geöffnet ist.'
      : Notification.permission === 'denied' ? 'Benachrichtigungen sind im Browser blockiert.' : '';
  }
  $('notifBtn').onclick = function () {
    if (navigator.serviceWorker) navigator.serviceWorker.register('sw.js').catch(function () { /* ignorieren */ });
    Notification.requestPermission().then(notifState);
  };
  if (canNotify() && navigator.serviceWorker) navigator.serviceWorker.register('sw.js').catch(function () { /* ignorieren */ });

  // Bestätigungen für den Melder: ✔ „KR … bestätigt von …"
  function ackSeen() {
    try { return JSON.parse(localStorage.getItem('dekr26_ackseen')) || {}; } catch (e) { return {}; }
  }
  function checkAcks(state) {
    if (!qid) return;
    var seenA = ackSeen(), changed = false;
    Object.keys(state.msgs).forEach(function (id) {
      var m = state.msgs[id];
      if (m.qid !== qid || !m.ack || seenA[id]) return;
      seenA[id] = 1; changed = true;
      if (Date.now() - m.ack.t > 864e5) return;
      var text = m.type === 'problem' ? '✔ Problem KR ' + m.kr + ': Empfang bestätigt von ' + m.ack.by
        : '✔ ' + (m.kr ? 'KR ' + m.kr + ' ' : '') + 'bestätigt von ' + m.ack.by;
      done(text); toast(text); notify('Bestätigt', text, 'ack' + id);
    });
    if (changed) { try { localStorage.setItem('dekr26_ackseen', JSON.stringify(seenA)); } catch (e) { /* ignorieren */ } }
  }

  // Rückmeldung zur eigenen Podest-Bestellung (angenommen / erledigt)
  function checkOrders(state) {
    if (!qid) return;
    var seenO;
    try { seenO = JSON.parse(localStorage.getItem('dekr26_ordseen')) || {}; } catch (e) { seenO = {}; }
    var changed = false;
    Object.keys(state.orders).forEach(function (id) {
      var o = state.orders[id], key = id + ':' + o.status;
      if (o.qid !== qid || o.status === 'offen' || o.selfDone || seenO[key]) return;
      seenO[key] = 1; changed = true;
      if (Date.now() - (o.statusAt || 0) > 864e5) return;
      var ue = o.kind === 'ueber';
      var text = ue ? '✔ Anfrage Überspielen (' + o.where + ') ' + (o.status === 'erledigt' ? 'fertig' : o.status) + ' von ' + (o.statusBy || 'Deufol')
        : '✔ Podest-Bestellung (' + o.items.join(', ') + (o.where ? ' · ' + o.where : '') + ') ' + o.status + ' von ' + (o.statusBy || 'Deufol');
      done(text); toast(text); notify(ue ? 'Überspielen ' + o.status : 'Podest ' + o.status, text, 'ord' + key);
    });
    if (changed) { try { localStorage.setItem('dekr26_ordseen', JSON.stringify(seenO)); } catch (e) { /* ignorieren */ } }
  }

  // Rückmeldung zum eigenen Problem: gelöst
  function checkProblems(state) {
    if (!qid) return;
    var seenP;
    try { seenP = JSON.parse(localStorage.getItem('dekr26_probseen')) || {}; } catch (e) { seenP = {}; }
    var changed = false;
    Object.keys(state.problems).forEach(function (id) {
      var p = state.problems[id];
      if (p.qid !== qid || p.status !== 'gelöst' || p.selfDone || seenP[id]) return;
      seenP[id] = 1; changed = true;
      if (Date.now() - (p.solvedAt || 0) > 864e5) return;
      var text = '✔ Problem KR ' + p.kr + ' gelöst von ' + (p.solvedBy || 'Deufol');
      done(text); toast(text); notify('Problem gelöst', text, 'prob' + id);
    });
    if (changed) { try { localStorage.setItem('dekr26_probseen', JSON.stringify(seenP)); } catch (e) { /* ignorieren */ } }
  }

  // ---------- Karte im mobilen Dashboard (nur ansehen, mit Optionen) ----------
  var mmHall = 0, mmZoom = 170, mmSel = '', mmWeek = Util.isoWeek(), mmDay = 0, mmStat = '', mmQ = '';   // Startzoom 170 %: Zellen am Handy tappbar
  function mmOv(id) { return Store.get().layout[id] || Halls.get(id).layout || {}; }
  function renderMobMap(state) {
    if (view !== 'dash' || dashTab !== 'map') return;
    var hall = Halls.all[mmHall] || Halls.all[0], lay = Halls.layout(hall.id, mmOv(hall.id)), now = Util.isoWeek(), q = mmQ.trim().toLowerCase();
    var probs = {}, byPos = {}, perDay = [0, 0, 0, 0, 0, 0];
    Object.keys(state.problems).forEach(function (id) { if (state.problems[id].status === 'offen') probs[state.problems[id].kr] = 1; });
    Object.keys(state.tasks).forEach(function (id) {
      var t = Object.assign({ id: id }, state.tasks[id]);
      if (t.week !== mmWeek || (kHide && t.closed)) return;
      if (t.hall === hall.id && t.pos) perDay[t.day] = (perDay[t.day] || 0) + 1;
      if (t.hall !== hall.id || !t.pos) return;
      if (mmDay && t.day !== mmDay) return;
      var st = probs[t.kr] ? 'prob' : t.done ? 'done' : 'open';
      if (mmStat && mmStat !== st) return;
      if (q && (t.kr + ' ' + Halls.label(t.hall, t.pos)).toLowerCase().indexOf(q) < 0) return;
      (byPos[t.pos] = byPos[t.pos] || []).push(t);
    });
    var known = {}, drawn = [], keys = Object.keys(byPos), ready = 0;
    lay.positions.forEach(function (p) { known[p.id] = p; });
    keys.forEach(function (id) {
      var c = known[id] || Halls.cellFor(hall.id, id, mmOv(hall.id)); if (c) drawn.push(c);
      if (byPos[id].every(function (t) { return t.done; })) ready++;
    });
    $('mmWk').textContent = 'KW ' + mmWeek.split('-W')[1] + (mmWeek === now ? ' · diese Woche' : '') + ' · ' + Util.dayDate(mmWeek, 1) + '–' + Util.dayDate(mmWeek, 5);
    $('mmDays').innerHTML = ['Alle', 'Mo', 'Di', 'Mi', 'Do', 'Fr'].map(function (n, d) {
      var c = d ? perDay[d] : perDay[1] + perDay[2] + perDay[3] + perDay[4] + perDay[5];
      return '<button type="button" class="btn-sm' + (mmDay === d ? ' sel' : '') + (d && mmWeek === now && d === Util.todayIdx() ? ' today' : '') + '" data-md="' + d + '">' + n + '<small>' + c + '</small></button>';
    }).join('');
    $('mmSt').innerHTML = [['', 'Alle'], ['open', 'Offen'], ['done', 'Bereit'], ['prob', 'Probleme']].map(function (x) {
      return '<button type="button" class="btn-sm' + (mmStat === x[0] ? ' sel' : '') + '" data-ms="' + x[0] + '">' + x[1] + '</button>';
    }).join('');
    $('mmHalls').innerHTML = Halls.all.map(function (h, i) { return '<button type="button" class="btn-sm' + (i === mmHall ? ' sel' : '') + '" data-mh="' + i + '">' + esc(h.name) + '</button>'; }).join('');
    $('mmStat').textContent = ready + '/' + keys.length + ' Positionen bereit · Tippen für Details';
    var svg = '<svg class="map plan" style="width:' + mmZoom + '%" viewBox="' + lay.vb + '">' + (lay.plan || '');
    drawn.forEach(function (p) {
      var ts = byPos[p.id], cls = 'cell ' + (ts.every(function (t) { return t.done; }) ? 'done' : 'open') + (ts.some(function (t) { return probs[t.kr]; }) ? ' prob' : '') + (mmSel === p.id ? ' sel' : '');
      svg += '<g data-pos="' + esc(p.id) + '"><rect class="' + cls + '" x="' + p.x + '" y="' + p.y + '" width="' + p.w + '" height="' + p.h + '" rx="2"/>' +
        '<text class="cell-t" style="font-size:' + p.f * 1.1 + 'px" x="' + (p.x + p.w / 2) + '" y="' + (p.y + p.h / 2 + p.f * .37) + '">' + esc(Halls.label('', p.id)) + '</text></g>';
    });
    var box = $('mmBox'), sx = box.scrollLeft, sy = box.scrollTop;
    box.innerHTML = svg + '</svg>'; box.scrollLeft = sx; box.scrollTop = sy;
    var ts = byPos[mmSel] || [];
    $('mmInfo').innerHTML = mmSel && ts.length ? '<div class="col-title orb" style="margin:8px 0 4px">Position ' + esc(Halls.label(hall.id, mmSel)) + '</div>' + ts.map(function (t) {
      // Auch am Handy öffnet der Tippen auf die Zeile direkt das Bereit/Abschließen-Fenster (wie in „Diese Woche"/„Alle KR")
      return '<div class="krrow tappable' + (t.closed ? ' closed' : t.done ? ' ok' : '') + '" data-krid="' + esc(t.id) + '"><span><b>KR ' + esc(t.kr) + '</b>' + (t.scope ? ' <span class="badge">' + esc(t.scope) + '</span>' : '') +
        (probs[t.kr] ? ' <span class="badge prob">Problem</span>' : '') + (t.k1 || t.k2 || t.k5 || t.kf ? ' <span class="badge kis">' + [t.k1 ? 'K1 ×' + t.k1 : '', t.k2 ? 'K2 ×' + t.k2 : '', t.k5 ? 'K5 ×' + t.k5 : '', t.kf ? 'Flach ×' + t.kf : ''].filter(Boolean).join(' · ') + '</span>' : '') +
        '<small>' + esc(Util.DAYS[t.day] || '') + ' ' + esc(Util.dayDate(t.week, t.day)) + '</small></span><span class="st">' + (t.closed ? 'abgeschlossen' : t.done ? 'bereit' : 'nicht bereit') + '</span></div>';
    }).join('') : '';
  }
  $('dashMap').addEventListener('click', function (e) {
    // Zeile in der Positionsinfo antippen: direkter Bereit/Abschließen-Dialog (selber wie aus der Liste)
    var kr = e.target.closest('.krrow[data-krid]');
    if (kr) { openKrAct(kr.dataset.krid); return; }
    var h = e.target.closest('button[data-mh]'), g = e.target.closest('g[data-pos]'), d = e.target.closest('button[data-md]'), st = e.target.closest('button[data-ms]');
    if (h) { mmHall = +h.dataset.mh; mmSel = ''; }
    else if (d) mmDay = +d.dataset.md;
    else if (st) mmStat = st.dataset.ms;
    else if (e.target.closest('#mmWkP')) { mmWeek = Util.addWeeks(mmWeek, -1); mmSel = ''; }
    else if (e.target.closest('#mmWkN')) { mmWeek = Util.addWeeks(mmWeek, 1); mmSel = ''; }
    else if (e.target.closest('#mmIn')) mmZoom = Math.min(400, mmZoom + 40);
    else if (e.target.closest('#mmOut')) mmZoom = Math.max(100, mmZoom - 40);
    else if (e.target.closest('#mmFit')) mmZoom = 170;
    else if (g) mmSel = g.getAttribute('data-pos');
    else return;
    renderMobMap(Store.get());
  });
  $('mmFilter').addEventListener('input', function () { mmQ = $('mmFilter').value; mmSel = ''; renderMobMap(Store.get()); });

  // ---------- Kisten je KR (K1/K2/K5/Flach) – im KR-Popup (openKrAct), kein eigener Reiter mehr ----------
  var kHide = true;   // abgeschlossene KR ausblenden (im Browser gemerkt)
  try { kHide = localStorage.getItem('dekr26_khide') !== '0'; } catch (e) { /* ignorieren */ }
  // Eine gemeinsame Einstellung für Dashboard-Listen und KR-Vorschläge
  function setKHide(v) {
    kHide = v;
    $('allHide').checked = v;
    try { localStorage.setItem('dekr26_khide', v ? '1' : '0'); } catch (e) { /* ignorieren */ }
    lastKrHtml = '';
    var st = Store.get();
    fillKrList(st); renderAllList(st);
  }
  $('allHide').checked = kHide;
  $('allHide').onchange = function () { setKHide($('allHide').checked); };
  function kistenHtml(t) {
    var tid = t.id || '';
    return KISTEN.map(function (f) {
      return '<div class="kcount"><b>' + esc(f[1]) + '</b><button type="button" class="big-gray" data-tid="' + esc(tid) + '" data-kf="' + f[0] + '" data-kd="-1">−</button>' +
        '<span class="kn">' + (t[f[0]] || 0) + '</span><button type="button" class="btn-ok big" data-tid="' + esc(tid) + '" data-kf="' + f[0] + '" data-kd="1">+</button></div>';
    }).join('');
  }

  // ---------- Messenger (für alle QR-Codes immer aktiv) ----------
  var chatUi = null;
  function chatContacts(state) {
    var l = [{ id: 'dash', name: 'Dashboard', sub: 'Büro / Leitstand' }];
    var others = Object.keys(state.qrs).filter(function (id) { return id !== qid; })
      .map(function (id) { return { id: id, name: state.qrs[id].name, sub: state.qrs[id].func || '', t: state.qrs[id].t }; })
      .sort(function (a, b) { return a.t - b.t; });
    if (others.length) l.push({ id: 'all', name: 'Alle QR-Besitzer', sub: 'Gruppenchat' });
    return l.concat(others);
  }
  function setupChat() {
    if (chatUi || !qid) return;
    chatUi = Chat.mount($('chatRoot'), {
      me: qid,
      state: function () { return Store.get(); },
      contacts: chatContacts,
      send: function (text, to) {
        var msg = { type: 'chat', from: qid, to: to, by: qr.name, text: text };
        return Store.addMsg(msg).then(function () {
          var all = Store.get().qrs, targets = to === 'all' ? Object.keys(all).filter(function (id) { return id !== qid; }) : to === 'dash' ? [] : [to];
          targets.forEach(function (id) { Push.toQr(id, 'Nachricht von ' + qr.name, text); });
          if (to === 'dash') Push.send('', 'Nachricht von ' + qr.name, text, 3, ['speech_balloon']);
        }).catch(function (e) { fail(); throw e; });
      },
      read: function (ids) {
        ids.forEach(function (id) {
          var f = {}; f['reads/' + qid] = { by: qr.name, t: Date.now() };
          Store.updateMsg(id, f).catch(function () { /* Lesebestätigung ist optional */ });
        });
      }
    });
  }

  // Neue Chat-Nachrichten melden (Hinweis + Ton), die Anzeige selbst macht der Messenger
  function renderInbox(state) {
    $('inbox').innerHTML = '';
    if (!qid) return;
    Chat.newIncoming(state, qid).forEach(function (m) {
      var open = chatUi && chatUi.isOpen() === Chat.peerOf(m, qid) && view === 'chat' && document.visibilityState === 'visible';
      if (open) return;   // gerade im Chat: kein zusätzlicher Hinweis
      toast('Nachricht von ' + m.by + ': ' + (m.text.length > 60 ? m.text.slice(0, 60) + '…' : m.text));
      notify('Nachricht von ' + m.by, m.text, m.id);
    });
  }

  // ---------- Mobiles Dashboard ----------
  var notifSeen = null;   // bereits gesehene Fertig-Meldungen (für neue Benachrichtigungen)
  function doneMsgs(state) {
    return Object.keys(state.msgs).map(function (id) { return Object.assign({ id: id }, state.msgs[id]); })
      .filter(function (m) { return m.type === 'done' || m.type === 'problem'; }).sort(function (a, b) { return b.t - a.t; });
  }
  function watchDone(state) {
    if (!perms().dash) return;
    var ms = doneMsgs(state);
    if (notifSeen) {
      ms.forEach(function (m) { if (!notifSeen[m.id] && !m.ack) notify(m.type === 'problem' ? 'Beipack: Problem' : 'Beipack bereit', m.text, m.id, m.type === 'problem' ? 'problem' : 'done'); });
    }
    notifSeen = notifSeen || {};
    ms.forEach(function (m) { notifSeen[m.id] = 1; });
  }
  // MIPP-Import: keine Bestätigung nötig, nur Hinweis (Toast, Ton, Benachrichtigung) und eine kurze Liste
  var impSeen = null;
  function importMsgs(state) {
    return Object.keys(state.msgs).map(function (id) { return Object.assign({ id: id }, state.msgs[id]); })
      .filter(function (m) { return m.type === 'import'; }).sort(function (a, b) { return b.t - a.t; });
  }
  function watchImports(state) {
    if (!perms().dash) return;
    var ms = importMsgs(state);
    if (impSeen) {
      ms.forEach(function (m) { if (!impSeen[m.id]) { toast(m.text); notify('MIPP-Import', m.text, m.id, 'import'); } });
    }
    impSeen = impSeen || {};
    ms.forEach(function (m) { impSeen[m.id] = 1; });
  }
  function renderDash(state) {
    var ms = doneMsgs(state), un = ms.filter(function (m) { return !m.ack; }), ac = ms.filter(function (m) { return m.ack; }).slice(0, 5);
    var imp = importMsgs(state).slice(0, 5);
    var today = Object.keys(state.tasks).map(function (id) { return state.tasks[id]; })
      .filter(function (t) { return t.week === WEEK && t.day === Util.todayIdx(); });
    var open = today.filter(function (t) { return !t.done; });
    var item = function (m, pulse) {
      return '<div class="item ' + (pulse ? 'pulse' : 'ok') + '"><b>' + esc(m.text) + '</b><span class="meta">' + Util.time(m.t) + ' · ' + esc(m.by || '') +
        (m.ack ? ' · ✔ bestätigt von ' + esc(m.ack.by) : '') + '</span>' +
        (pulse ? '<span class="acts"><button class="btn-ok" data-ackm="' + m.id + '">Bestätigen</button></span>' : '') + '</div>';
    };
    $('dashList').innerHTML =
      '<div class="col-title orb" style="margin:8px 0">Neu gemeldet (' + un.length + ')</div>' +
      (un.length ? un.map(function (m) { return item(m, true); }).join('') : '<div class="empty">Nichts Neues.</div>') +
      '<div class="col-title orb" style="margin:12px 0 8px">Heute: ' + (today.length - open.length) + '/' + today.length + ' fertig</div>' +
      (open.length ? '<div class="chips">' + open.slice(0, 40).map(function (t) {
        return '<span class="chip">KR ' + esc(t.kr) + (t.pos ? ' · ' + esc(Halls.label(t.hall, t.pos)) : '') + '</span>';
      }).join('') + '</div>' : '') +
      (ac.length ? '<div class="col-title orb" style="margin:12px 0 8px">Zuletzt bestätigt</div>' + ac.map(function (m) { return item(m, false); }).join('') : '') +
      (imp.length ? '<div class="col-title orb" style="margin:12px 0 8px">MIPP-Import</div>' + imp.map(function (m) { return item(m, false); }).join('') : '');
    notifState();
    renderAllList(state);
  }
  // Ton an/aus und Bildschirm anlassen (Wake Lock)
  function soundLabel() { $('soundBtn').textContent = Sound.label(); }
  window.DEKR_NTFY = function () {
    var l = [], p = perms();
    if (qid) l.push({ label: 'Rückmeldungen und Nachrichten an dieses Handy', sub: 'q' + qid });
    if (p.dash) l.push({ label: 'Beipack fertig, Probleme, Überspielen, MIPP-Import', sub: '' });
    if (p.podest) l.push({ label: 'Neue Podest-Bestellungen', sub: 'podest' });
    return l;
  };
  $('soundBtn').onclick = function () { Sound.panel(); };
  document.addEventListener('dekr-sound', soundLabel);
  soundLabel();
  var wakeLock = null, wantWake = false;
  try { wantWake = localStorage.getItem('dekr26_wake') === '1'; } catch (e) { /* ignorieren */ }
  function wakeOn() {
    if (!navigator.wakeLock || wakeLock) return;
    navigator.wakeLock.request('screen').then(function (l) {
      wakeLock = l;
      l.addEventListener('release', function () { wakeLock = null; });
    }).catch(function () { /* nicht erlaubt */ });
  }
  if (navigator.wakeLock) {
    $('wakeRow').hidden = false;
    $('wakeChk').checked = wantWake;
    $('wakeChk').onchange = function () {
      wantWake = $('wakeChk').checked;
      try { localStorage.setItem('dekr26_wake', wantWake ? '1' : '0'); } catch (e) { /* ignorieren */ }
      if (wantWake) wakeOn(); else if (wakeLock) wakeLock.release();
    };
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && wantWake) wakeOn(); });
    if (wantWake) wakeOn();
  }

  // Alle KR aller Wochen mit Suche
  var dashTab = 'new';
  // Ohne Dashboard-Recht gibt es keine Meldungen: Karte und KR-Listen bleiben
  function fixDashTabs() {
    var dashOk = !!perms().dash, nb = $('v-dash').querySelector('button[data-dt="new"]');
    if (nb) nb.hidden = !dashOk;
    if (!dashOk && dashTab === 'new') {
      dashTab = 'map';
      Array.prototype.forEach.call($('v-dash').querySelectorAll('button[data-dt]'), function (x) { x.classList.toggle('sel', x.dataset.dt === dashTab); });
      $('dashNew').hidden = true; $('dashAll').hidden = true; $('dashMap').hidden = false;
    }
  }
  // Segment-Balken je Tag (nur im Cyber-Design sichtbar): cyan „bereit", grün „abgeschlossen" – wie in app.js
  function segHtml(done, closed, total) {
    if (!total) return '';
    var n = Math.min(total, 12);
    var fDone = Math.round(done / total * n), fClosed = Math.min(Math.round(closed / total * n), fDone);
    var h = '';
    for (var i = 0; i < n; i++) {
      if (i < fClosed) h += '<i class="on closed"></i>';
      else if (i < fDone) h += '<i class="on"></i>';
      else h += '<i></i>';
    }
    return '<span class="segs" aria-hidden="true">' + h + '</span>';
  }
  function renderAllList(state) {
    if ($('dashAll').hidden) return;
    var q = $('allFilter').value.trim().toLowerCase();
    var thisWeek = Util.isoWeek();
    var probs = {};
    Object.keys(state.problems).forEach(function (id) { if (state.problems[id].status === 'offen') probs[state.problems[id].kr] = 1; });
    var list = Object.keys(state.tasks).map(function (id) { return Object.assign({ id: id }, state.tasks[id]); }).filter(function (t) {
      // „Diese Woche“: nur die laufende Woche; „Alle KR“: vergangene Wochen ausgeblendet
      if (dashTab === 'week' ? t.week !== thisWeek : t.week < thisWeek) return false;
      if (kHide && t.closed) return false;
      if (!q) return true;
      return (t.kr + ' ' + (t.pos ? Halls.label(t.hall, t.pos) : '') + ' ' + (t.scope || '') + (t.usa ? ' usa' : '') + ' ' + (t.country || '') + ' ' + (t.country ? Countries.name(t.country) : '')).toLowerCase().indexOf(q) >= 0;
    }).sort(function (a, b) { return a.week < b.week ? -1 : a.week > b.week ? 1 : a.day - b.day; });
    var html = '<div class="empty" style="margin-bottom:6px">' + (dashTab === 'week' ? 'KW ' + thisWeek.split('-W')[1] + ' · ' : 'Ab dieser Woche · ') + list.length + ' Einträge · ' + list.filter(function (t) { return t.done; }).length + ' fertig</div>', last = '';
    list.slice(0, 300).forEach(function (t, i) {
      var key = t.week + '-' + t.day;
      if (key !== last) {
        var dayTasks = list.filter(function (x) { return x.week === t.week && x.day === t.day; });
        var done = dayTasks.filter(function (x) { return x.done; }).length, closed = dayTasks.filter(function (x) { return x.closed; }).length;
        html += '<div class="daysep">KW ' + esc(t.week.split('-W')[1]) + ' · ' + esc(Util.DAYS[t.day]) + ' ' + esc(Util.dayDate(t.week, t.day)) +
          '<span style="float:right">' + segHtml(done, closed, dayTasks.length) + done + '/' + dayTasks.length + '</span></div>';
        last = key;
      }
      html += '<div class="krrow' + (t.closed ? ' closed' : t.done ? ' ok' : '') + '" data-id="' + esc(t.id) + '"><span><b>KR ' + esc(t.kr) + '</b>' +
        (t.scope ? ' <span class="badge">' + esc(t.scope) + '</span>' : '') + Countries.badge(t.country || (t.usa ? 'US' : '')) +
        (probs[t.kr] ? ' <span class="badge prob">Problem</span>' : '') +
        (t.posAlt && t.posAlt.length ? ' <span class="badge warnrow">Position?!</span>' : '') +
        '<small>' + (t.pos ? esc(Halls.label(t.hall, t.pos)) : t.from ? 'Lieferung aus Halle ' + esc(t.from) : 'ohne Position') + '</small></span><span class="st">' + (t.closed ? 'abgeschlossen' : t.done ? 'bereit' : 'nicht bereit') + '</span></div>';
    });
    $('allList').innerHTML = list.length ? html : '<div class="empty">Keine KR gefunden.</div>';
  }
  $('allFilter').addEventListener('input', function () { renderAllList(Store.get()); });
  // KR in „Diese Woche“/„Alle KR“ antippen: Bereit/Nicht bereit für alle, die melden dürfen; Abschließen/Wieder öffnen nur mit Dashboard-Bearbeiten
  function openKrAct(id) {
    var t = Store.get().tasks[id];
    if (!t) return;
    var p = perms(), canStatus = !!(p.report || p.status) || Account.can(Store.get(), 'd_status'), canClose = Account.can(Store.get(), 'd_close'), canKisten = !!p.kisten;
    if (!canStatus && !canClose && !canKisten) { toast('Keine Berechtigung zum Ändern'); return; }
    $('krActTitle').textContent = 'KR ' + t.kr;
    $('krActInfo').textContent = (t.pos ? Halls.label(t.hall, t.pos) : t.from ? 'Lieferung aus Halle ' + t.from : 'ohne Position') + ' · ' +
      Util.DAYS[t.day] + ' ' + Util.dayDate(t.week, t.day) + ' · ' + (t.closed ? 'abgeschlossen' : t.done ? 'bereit' : 'nicht bereit');
    if (canClose && t.posAlt && t.posAlt.length) {
      $('krActWarn').hidden = false;
      $('krActWarn').innerHTML = '⚠ MIPP nennt mehrere Positionen: bitte eine auswählen, die andere wird gestrichen.<br>' +
        [t.pos].concat(t.posAlt).map(function (p) {
          return '<button type="button" class="btn-sm" data-act="pos" data-pos="' + esc(p) + '" style="margin:4px 4px 0 0">' + esc(Halls.label(t.hall, p)) + ' behalten</button>';
        }).join('');
    } else { $('krActWarn').hidden = true; $('krActWarn').innerHTML = ''; }
    var btns = '';
    if (t.closed) {
      if (canClose) btns += '<button type="button" class="btn-sm" data-act="reopen">Wieder öffnen</button>';
    } else {
      if (canStatus) btns += '<button type="button" class="btn-sm btn-ok" data-act="toggle">' + (t.done ? 'Nicht bereit' : 'Bereit') + '</button>';
      if (canClose) btns += '<button type="button" class="btn-sm" data-act="close">Abschließen</button>';
    }
    $('krActBtns').innerHTML = btns;
    $('krActKisten').innerHTML = canKisten ? kistenHtml(t) : '';
    $('krActModal').dataset.id = id;
    $('krActModal').hidden = false;
  }
  $('allList').addEventListener('click', function (e) {
    var row = e.target.closest('.krrow[data-id]');
    if (row) openKrAct(row.dataset.id);
  });
  $('krActClose').onclick = function () { $('krActModal').hidden = true; };
  $('krActWarn').onclick = function (e) {
    var b = e.target.closest('button[data-act="pos"]'), id = $('krActModal').dataset.id;
    if (!b || !id) return;
    $('krActWarn').hidden = true;
    Store.updateTask(id, { pos: b.dataset.pos, posResolved: true, posAlt: null }).catch(function () { toast('Speichern fehlgeschlagen'); });
  };
  $('krActBtns').onclick = function (e) {
    var b = e.target.closest('button[data-act]'), id = $('krActModal').dataset.id, t = id && Store.get().tasks[id];
    if (!b || !t) return;
    var p;
    if (b.dataset.act === 'close') {
      var who = qr.name || Util.getName() || 'Deufol';
      p = Store.updateTask(id, { done: true, doneAt: t.doneAt || Date.now(), doneBy: t.doneBy || who, closed: true, closedAt: Date.now(), closedBy: who });
    } else if (b.dataset.act === 'reopen') {
      p = Store.updateTask(id, { closed: null, closedAt: null, closedBy: null });
    } else {
      var nd = !t.done;
      p = Store.updateTask(id, { done: nd, doneAt: nd ? Date.now() : null, doneBy: nd ? (qr.name || Util.getName() || 'Deufol') : null });
    }
    $('krActModal').hidden = true;
    p.catch(function () { toast('Speichern fehlgeschlagen'); });
  };
  $('krActKisten').onclick = function (e) {
    var c = e.target.closest('button[data-kf]');
    if (!c) return;
    var tid = c.dataset.tid || $('krActModal').dataset.id;   // Fallback: offenes Popup weiß, welche KR gemeint ist
    if (!tid) { toast('Keine KR gewählt', true); return; }
    c.disabled = true;
    Store.addTaskKisten(tid, c.dataset.kf, +c.dataset.kd).catch(fail).then(function () {
      c.disabled = false;
      var t = Store.get().tasks[tid];
      if (t) {
        t = Object.assign({ id: tid }, t);                    // kistenHtml braucht die id
        $('krActKisten').innerHTML = kistenHtml(t);
      }
    });
  };
  $('v-dash').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-dt]');
    if (!b) return;
    dashTab = b.dataset.dt;
    Array.prototype.forEach.call($('v-dash').querySelectorAll('button[data-dt]'), function (x) { x.classList.toggle('sel', x.dataset.dt === dashTab); });
    $('dashNew').hidden = dashTab !== 'new';
    $('dashAll').hidden = dashTab !== 'week' && dashTab !== 'all';
    $('dashMap').hidden = dashTab !== 'map';
    renderAllList(Store.get()); renderMobMap(Store.get());
  });
  $('v-dash').onclick = function (e) {
    var b = e.target.closest('button[data-ackm]');
    var m = b && Store.get().msgs[b.dataset.ackm];
    if (!m) return;
    Store.updateMsg(b.dataset.ackm, { ack: { by: qr.name, t: Date.now() } }).then(function () { Push.ack(m, qr.name); }).catch(fail);
  };

  // ---------- KR-Daten ----------
  function tasksOf(kr) {
    var all = Store.get().tasks;
    return Object.keys(all).filter(function (id) { return all[id].kr === kr; }).map(function (id) {
      return Object.assign({ id: id }, all[id]);
    });
  }
  // aktuelle Woche, sonst nächste kommende, sonst letzte vergangene
  function weekOf(list) {
    var ws = {};
    list.forEach(function (t) { ws[t.week] = 1; });
    var wk = Object.keys(ws).sort();
    return ws[WEEK] ? WEEK : wk.filter(function (w) { return w > WEEK; })[0] || wk[wk.length - 1] || WEEK;
  }
  function openProblems(kr) {
    var ps = Store.get().problems;
    return Object.keys(ps).filter(function (id) { return ps[id].status === 'offen' && (!kr || ps[id].kr === kr); });
  }
  function fillKrList(state) {
    var list = Object.keys(state.tasks).map(function (id) { return state.tasks[id]; }).filter(function (t) { return !(kHide && t.closed); });
    list.sort(function (a, b) { return a.week < b.week ? -1 : a.week > b.week ? 1 : a.day - b.day; });
    var html = list.slice(0, 500).map(function (t) {
      return '<option value="' + esc(t.kr) + '">KR ' + esc(t.kr) + (t.pos ? ' · ' + esc(Halls.label(t.hall, t.pos)) : '') +
        ' · ' + esc(Util.DAYS[t.day].slice(0, 2)) + (t.closed ? ' · abgeschlossen' : t.done ? ' · bereit' : '') + '</option>';
    }).join('');
    if (html !== lastKrHtml) { lastKrHtml = html; $('krlist').innerHTML = html; }   // nur bei Änderung, sonst flackert die Auswahl
  }
  var lastKrHtml = '';
  function krInfo() { showKrInfo($('kr'), $('krInfo')); }
  function showKrInfo(input, box) {
    var kr = Util.normKr(input.value);
    if (!kr) { box.hidden = true; return; }
    var ts = tasksOf(kr);
    box.hidden = false;
    if (!ts.length) { box.innerHTML = 'KR ' + esc(kr) + ' steht nicht in der Liste.'; return; }
    var t = ts[0], np = openProblems(kr).length;
    box.innerHTML = '<b>KR ' + esc(kr) + '</b> · ' + (t.pos ? esc(Halls.label(t.hall, t.pos)) : t.from ? 'Lieferung aus Halle ' + esc(t.from) : 'ohne Position') + ' · ' +
      esc(Util.DAYS[t.day]) + (t.scope ? ' · ' + esc(t.scope) : '') + ' · <b style="color:' +
      (t.closed ? 'var(--dim)' : t.done ? 'var(--green)' : 'var(--orange)') + '">' + (t.closed ? 'abgeschlossen' : t.done ? 'bereit' : 'nicht bereit') + '</b>' +
      (np ? ' · <b style="color:var(--red)">' + np + ' Problem(e)</b>' : '');
  }

  // Alle Positionen der KR bereit bzw. wieder nicht bereit; ohne Eintrag entsteht einer ohne Position
  function markKr(kr, isDone) {
    var mine = tasksOf(kr), useWeek = weekOf(mine), ops = [], places = [];
    var ids = mine.filter(function (t) { return t.week === useWeek; });
    // „Abgeschlossen" setzt nur das Dashboard; am Handy ändert sich daran nichts mehr
    if (ids.length && ids.every(function (t) { return t.closed; })) return { blocked: true, ops: [], where: '' };
    ids = ids.filter(function (t) { return !t.closed; });
    if (!ids.length && isDone) {
      ops.push({ coll: 'tasks', id: Util.taskId(useWeek, kr, '0', '0'), val: {
        week: useWeek, kr: kr, day: Util.todayIdx(), hall: '', pos: '', done: true, doneAt: Date.now(), doneBy: qr.name } });
    }
    ids.forEach(function (t) {
      if (t.pos) places.push(Halls.label(t.hall, t.pos));
      if (!!t.done === isDone) return;
      ops.push({ coll: 'tasks', id: t.id, val: { done: isDone, doneAt: isDone ? Date.now() : null, doneBy: isDone ? qr.name : null }, patch: true });
    });
    return { ops: ops, where: places.length ? ' · ' + places.join(', ') : '' };
  }

  // ---------- Menü ----------
  function allowed() {
    var p = perms(), v = [];
    if (p.report || p.status) v.push(['beipack', 'Beipack bereit melden']);
    if (p.order) v.push(['podest', 'Podest bestellen']);
    if (p.ueber) v.push(['ueber', 'Anfrage Überspielen']);
    if (p.podest) v.push(['orders', 'Bestellungen']);
    if (p.solve) v.push(['problems', 'Probleme']);
    v.push(['dash', p.dash ? 'Dashboard' : 'Karte & KR']);   // Karte und KR-Listen sind für alle da, die Meldungen nur für Dashboard-Accounts
    // Kisten (K1/K2/K5/Flach) haben keinen eigenen Reiter mehr, siehe openKrAct()
    // Messenger ist vorerst deaktiviert (ungenutzt) – siehe js/chat.js, leicht reaktivierbar
    if (Account.isAdmin()) v.push(['admin', 'Admin']);
    return v;
  }
  function renderMenu() {
    var v = allowed(), ord = openOrders().length, pr = openProblems().length;
    if (!v.some(function (x) { return x[0] === view; })) {
      // Empfänger starten bei den Bestellungen, Problemlöser bei den Problemen
      var p0 = perms(), pref = p0.dash && !p0.report ? 'dash' : p0.podest ? 'orders' : p0.solve && !p0.report ? 'problems' : '';
      view = v.some(function (x) { return x[0] === pref; }) ? pref : v.length ? v[0][0] : '';
    }
    $('menu').innerHTML = v.map(function (x) {
      var cnt = x[0] === 'orders' ? ord : x[0] === 'problems' ? pr : x[0] === 'chat' && qid ? Chat.unreadCount(Store.get(), qid) : 0;
      return '<button type="button" class="menu-btn' + (x[0] === view ? ' sel' : '') + '" data-view="' + x[0] + '">' +
        esc(x[1]) + (cnt ? '<span class="cnt">' + cnt + '</span>' : '') + '</button>';
    }).join('');
    VIEWS.forEach(function (k) { $('v-' + k).hidden = k !== view; });
    var p = perms();
    $('bOk').hidden = !(p.report || p.status);
    $('bProb').hidden = !p.report;
    $('bNot').hidden = !p.status;
    $('bBtns').style.gridTemplateColumns = $('bProb').hidden ? '1fr' : '1fr 1fr';
  }
  // ---------- Drawer (Burger-Menü) ----------
  function drawerOpen() { return document.body.classList.contains('drawer-open'); }
  function setDrawer(on) {
    if (on) { $('drawer').hidden = false; $('scrim').hidden = false; }
    document.body.classList.toggle('drawer-open', on);
    if (!on) {
      $('scrim').hidden = true;
      setTimeout(function () { if (!drawerOpen()) $('drawer').hidden = true; }, 240);
    }
  }
  $('burger').onclick = function () { setDrawer(!drawerOpen()); };
  $('scrim').onclick = function () { setDrawer(false); };
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && drawerOpen()) setDrawer(false); });

  $('menu').onclick = function (e) {
    var b = e.target.closest('button[data-view]');
    if (!b) return;
    view = b.dataset.view;
    setDrawer(false);
    renderMenu(); renderLists(); renderMobMap(Store.get());
    if (chatUi && view === 'chat') chatUi.render(Store.get());
    if (view === 'admin') AdminM.render($('v-admin'), Store.get());
  };

  // ---------- Beipack ----------
  // Schnellauswahl: KR von heute, die noch nicht abgeschlossen sind – ein Tipp füllt das KR-Feld
  function renderBeipChips(state) {
    var today = Util.todayIdx();
    var list = Object.keys(state.tasks).map(function (id) { return state.tasks[id]; })
      .filter(function (t) { return t.week === WEEK && t.day === today && !t.closed; });
    var seenKr = {}, krs = [];
    list.forEach(function (t) { if (!seenKr[t.kr]) { seenKr[t.kr] = 1; krs.push(t); } });
    $('beipChips').innerHTML = krs.slice(0, 24).map(function (t) {
      return '<button type="button" class="chip pick' + (t.done ? ' done' : '') + '" data-kr="' + esc(t.kr) + '">KR ' + esc(t.kr) + '</button>';
    }).join('');
  }
  $('beipChips').onclick = function (e) {
    var b = e.target.closest('button[data-kr]');
    if (!b) return;
    $('kr').value = b.dataset.kr; krInfo(); $('kr').focus();
  };
  $('kr').addEventListener('input', krInfo);
  function needKr() {
    var kr = Util.normKr($('kr').value);
    if (!kr) { toast('Bitte KR-Nummer eintragen', true); $('kr').focus(); }
    return kr;
  }
  function busy(on) { ['bOk', 'bProb', 'bNot', 'probSend'].forEach(function (id) { $(id).disabled = on; }); }
  function setStatus(isDone) {
    var kr = needKr();
    if (!kr) return;
    // Tippfehler abfangen: eine unbekannte KR nur nach Rückfrage anlegen
    if (isDone && !tasksOf(kr).length && !confirm('KR ' + kr + ' steht nicht in der Liste. Trotzdem anlegen und als bereit melden?')) { $('kr').focus(); return; }
    var m = markKr(kr, isDone);
    if (m.blocked) { toast('KR ' + kr + ' ist bereits abgeschlossen.', true); return; }
    busy(true);
    var text = 'KR ' + kr + m.where + (isDone ? ' bereit' : ' nicht bereit') + ' (' + who() + ')';
    Store.batchUpdate(m.ops).then(function () {
      return Store.addMsg({ type: isDone ? 'done' : 'info', by: qr.name, text: text, kr: kr, qid: qid || '' });
    }).then(function () {
      done(text); toast((isDone ? 'Bereit gemeldet: KR ' : 'Zurückgenommen: KR ') + kr);
      if (isDone) Push.send('', 'Beipack bereit', text, 3, ['white_check_mark']);
      $('kr').value = ''; $('probBox').hidden = true; krInfo(); $('kr').focus();
    }).catch(fail).then(function () { busy(false); });
  }
  $('bOk').onclick = function () { setStatus(true); };
  $('bNot').onclick = function () { setStatus(false); };
  $('bProb').onclick = function () {
    if (!needKr()) return;
    $('probBox').hidden = false;
    $('probText').focus();
  };
  $('probSend').onclick = function () {
    var kr = needKr(), text = $('probText').value.trim();
    if (!kr) return;
    if (!text) { toast('Bitte das Problem beschreiben', true); return; }
    busy(true);
    var ts = tasksOf(kr), t = ts[0];
    var where = t && t.pos ? Halls.label(t.hall, t.pos) : '';
    var msg = '⚠ Problem KR ' + kr + (where ? ' · ' + where : '') + ': ' + text + ' (' + who() + ')';
    Store.setProblem(Util.uid(), { kr: kr, where: where, text: text, by: qr.name, func: qr.func || '', qid: qid || '', t: Date.now(), status: 'offen' })
      .then(function () { return Store.addMsg({ type: 'problem', by: qr.name, text: msg, kr: kr, qid: qid || '' }); })
      .then(function () {
        done(msg); toast('Problem gemeldet');
        Push.send('', 'Problem', msg, 4, ['warning']);
        $('kr').value = ''; $('probText').value = ''; $('probBox').hidden = true; krInfo();
      }).catch(fail).then(function () { busy(false); });
  };

  // ---------- Podest bestellen ----------
  function podestNames(state) {
    var st = Object.keys(state.podests).map(function (id) { return state.podests[id]; })
      .sort(function (a, b) { return a.t - b.t; }).map(function (p) { return p.name; });
    return st.length ? st : ((window.DEKR_CONFIG || {}).podests || []);
  }
  function renderPodestList(state) {
    $('pdList').innerHTML = podestNames(state).map(function (n) {
      return '<button type="button" class="chip pick' + (pdSel[n] ? ' on' : '') + '" data-n="' + esc(n) + '">' + esc(n) + '</button>';
    }).join('') || '<span class="empty">Keine Auswahl hinterlegt – bitte Text eintragen.</span>';
  }
  $('pdList').onclick = function (e) {
    var b = e.target.closest('.pick');
    if (!b) return;
    pdSel[b.dataset.n] = !pdSel[b.dataset.n];
    renderPodestList(Store.get());
  };
  // KR gewählt -> hinterlegte Position wird eingetragen (solange sie nicht von Hand geändert wurde)
  var pdAuto = '';   // zuletzt automatisch eingetragene Position
  function fillPdPos() {
    var kr = Util.normKr($('pdKr').value), t = kr ? tasksOf(kr)[0] : null;
    var cur = $('pdPos').value.trim();
    var auto = t && t.pos ? Halls.label(t.hall, t.pos) : '';
    if (!cur || cur === pdAuto) {
      $('pdPos').value = auto;
      pdAuto = auto;
    }
  }
  $('pdKr').addEventListener('input', fillPdPos);
  $('pdKr').addEventListener('change', fillPdPos);
  $('pdPos').addEventListener('input', function () { if ($('pdPos').value.trim() !== pdAuto) pdAuto = ''; });
  $('pdGo').onclick = function () {
    var items = Object.keys(pdSel).filter(function (n) { return pdSel[n]; });
    var free = $('pdText').value.trim();
    if (free) items.push(free);
    var kr = Util.normKr($('pdKr').value), raw = $('pdPos').value.trim();
    if (!items.length) { toast('Bitte Podest auswählen oder Text eintragen', true); return; }
    if (!kr && !raw) { toast('Bitte KR oder Position angeben', true); return; }
    var pp = raw ? Util.parsePos(raw) : null;
    if (raw && !pp) { toast('Position nicht erkannt, z.B. 7 42 Z', true); return; }
    var t = kr ? tasksOf(kr)[0] : null;
    var hallId = (pp && pp.hall && Halls.byShort(pp.hall)) || (t && t.hall) || Halls.all[0].id;
    var posL = pp ? Halls.label(hallId, pp.pos) : t && t.pos ? Halls.label(t.hall, t.pos) : '';
    var where = [kr ? 'KR ' + kr : '', posL].filter(Boolean).join(' · ');
    var msg = 'Podest bestellt: ' + items.join(', ') + ' für ' + where + ' (' + who() + ')';
    // Doppelte Bestellung verhindern: gleiche Bestellung dieses Geräts in den letzten 2 Minuten
    var all = Store.get().orders, key = items.join('|');
    if (!orderId) orderId = Util.uid();   // bei erneutem Tippen/Wiederholung dieselbe ID: es entsteht nur ein Eintrag
    var dup = Object.keys(all).some(function (id) {
      var o = all[id];
      return id !== orderId && o.qid === (qid || '') && o.where === where && o.items.join('|') === key && Date.now() - o.t < 12e4;
    });
    if (dup) { toast('Diese Bestellung wurde gerade schon aufgegeben', true); return; }
    $('pdGo').disabled = true;
    Store.setOrder(orderId, { items: items, kr: kr, where: where, by: qr.name, func: qr.func || '', qid: qid || '', t: Date.now(), status: 'offen' })
      .then(function () {
        done(msg); toast('Bestellt');
        Push.send('podest', 'Podest-Bestellung', msg, 3, ['package']);
        orderId = null;
        pdSel = {}; $('pdText').value = ''; $('pdKr').value = ''; $('pdPos').value = ''; pdAuto = '';
        renderPodestList(Store.get());
      }).catch(fail).then(function () { $('pdGo').disabled = false; });
  };
  var orderId = null;

  // ---------- Anfrage Überspielen: KR wählen, Anfrage geht ans Dashboard (annehmen, fertig melden) ----------
  var uId = null;
  $('ukr').addEventListener('input', function () { showKrInfo($('ukr'), $('ukrInfo')); });
  $('uGo').onclick = function () {
    var kr = Util.normKr($('ukr').value), note = $('unote').value.trim();
    if (!kr) { toast('Bitte eine KR-Nummer wählen', true); $('ukr').focus(); return; }
    var t = tasksOf(kr)[0];
    if (!t) { toast('Diese KR steht nicht in der Liste – bitte aus der Auswahl wählen', true); return; }
    var where = 'KR ' + kr + (t.pos ? ' · ' + Halls.label(t.hall, t.pos) : '');
    // Doppelte Anfrage verhindern (gleiche ID bei Wiederholung, gleiche KR in den letzten 2 Minuten)
    var all = Store.get().orders;
    if (!uId) uId = Util.uid();
    var dup = Object.keys(all).some(function (id) {
      var o = all[id];
      return id !== uId && o.kind === 'ueber' && o.kr === kr && o.qid === (qid || '') && Date.now() - o.t < 12e4;
    });
    if (dup) { toast('Diese Anfrage wurde gerade schon gesendet', true); return; }
    $('uGo').disabled = true;
    Store.setOrder(uId, { kind: 'ueber', items: ['Anfrage Überspielen'], kr: kr, where: where, note: note, by: qr.name, func: qr.func || '', qid: qid || '', t: Date.now(), status: 'offen' })
      .then(function () {
        done('Anfrage Überspielen gesendet: ' + where + (note ? ' (' + note + ')' : '') + ' (' + who() + ')');
        toast('Anfrage gesendet');
        Push.send('', 'Anfrage Überspielen', where + (note ? ' (' + note + ')' : '') + ' (' + who() + ')', 3, ['floppy_disk']);
        uId = null; $('ukr').value = ''; $('unote').value = ''; $('ukrInfo').hidden = true;
      }).catch(fail).then(function () { $('uGo').disabled = false; });
  };
  function renderMyUeber(state) {
    var ids = qid ? Object.keys(state.orders).filter(function (id) {
      var o = state.orders[id];
      return o.kind === 'ueber' && o.qid === qid && o.status !== 'erledigt';
    }).sort(function (a, b) { return state.orders[b].t - state.orders[a].t; }) : [];
    $('myUeber').innerHTML = ids.length
      ? '<div class="col-title orb" style="margin-bottom:8px">Meine offenen Anfragen</div>' + ids.map(function (id) {
        var o = state.orders[id];
        return '<div class="item"><b>' + esc(o.where) + '</b>' + (o.note ? '<span>' + esc(o.note) + '</span>' : '') +
          '<span class="meta">' + Util.time(o.t) + ' · <b>' + esc(o.status) + '</b>' + (o.statusBy ? ' von ' + esc(o.statusBy) : '') + '</span></div>';
      }).join('') : '';
  }

  // Eigene offene Bestellungen: der Besteller kann sie selbst als erledigt abhaken
  function renderMyOrders(state) {
    var ids = qid ? Object.keys(state.orders).filter(function (id) {
      return state.orders[id].qid === qid && state.orders[id].status !== 'erledigt' && state.orders[id].kind !== 'ueber';
    }).sort(function (a, b) { return state.orders[b].t - state.orders[a].t; }) : [];
    $('myOrders').innerHTML = ids.length
      ? '<div class="col-title orb" style="margin-bottom:8px">Meine offenen Bestellungen</div>' + ids.map(function (id) {
        var o = state.orders[id];
        return '<div class="item"><b>' + esc(o.items.join(', ')) + '</b><span>' + esc(o.where) + '</span><span class="meta">' + Util.time(o.t) +
          ' · <b>' + esc(o.status) + '</b>' + (o.statusBy ? ' von ' + esc(o.statusBy) : '') + '</span>' +
          '<span class="acts"><button class="btn-ok" data-mine="' + id + '">Erledigt</button></span></div>';
      }).join('') : '';
  }
  $('myOrders').onclick = function (e) {
    var b = e.target.closest('button[data-mine]');
    var o = b && Store.get().orders[b.dataset.mine];
    if (!o) return;
    b.disabled = true;
    Store.updateOrder(b.dataset.mine, { status: 'erledigt', statusBy: qr.name, statusAt: Date.now(), selfDone: 1 })
      .then(function () { done('Podest-Bestellung (' + o.items.join(', ') + (o.where ? ' · ' + o.where : '') + ') erledigt'); toast('Als erledigt markiert'); })
      .catch(fail);
  };

  // Empfänger werden über neue offene Bestellungen anderer benachrichtigt (einmal pro Bestellung)
  var ordSeen = null;
  function watchOrders(state) {
    if (!perms().podest) return;
    var ids = Object.keys(state.orders).filter(function (id) { return state.orders[id].status === 'offen' && state.orders[id].kind !== 'ueber'; });
    if (ordSeen) {
      ids.forEach(function (id) {
        var o = state.orders[id];
        if (ordSeen[id] || (qid && o.qid === qid)) return;
        var text = 'Neue Podest-Bestellung: ' + o.items.join(', ') + (o.where ? ' · ' + o.where : '');
        toast(text); notify('Podest-Bestellung', text, 'ord-' + id, 'order');
      });
    }
    ordSeen = ordSeen || {};
    ids.forEach(function (id) { ordSeen[id] = 1; });
  }

  // ---------- Bestellungen bearbeiten / Probleme lösen ----------
  function openOrders() {
    var o = Store.get().orders;
    return Object.keys(o).filter(function (id) { return o[id].status !== 'erledigt' && o[id].kind !== 'ueber'; });
  }
  function renderLists() {
    var s = Store.get();
    if (view === 'orders') {
      var ids = Object.keys(s.orders).filter(function (id) { return s.orders[id].kind !== 'ueber'; }).sort(function (a, b) { return s.orders[b].t - s.orders[a].t; }).slice(0, 40);
      ids.sort(function (a, b) { return (s.orders[a].status === 'erledigt') - (s.orders[b].status === 'erledigt'); });
      $('v-orders').innerHTML = ids.length ? ids.map(function (id) {
        var o = s.orders[id], fin = o.status === 'erledigt';
        return '<div class="item' + (fin ? ' ok' : '') + '"><b>' + esc(o.items.join(', ')) + '</b><span>' + esc(o.where) + '</span>' +
          '<span class="meta">' + Util.time(o.t) + ' · ' + esc(o.by) + (o.func ? ' (' + esc(o.func) + ')' : '') + ' · <b>' + esc(o.status) + '</b>' +
          (o.statusBy ? ' von ' + esc(o.statusBy) : '') + '</span>' +
          (fin ? '' : '<span class="acts">' + (o.status === 'offen' ? '<button data-oid="' + id + '" data-st="angenommen">Annehmen</button>' : '') +
            '<button class="btn-ok" data-oid="' + id + '" data-st="erledigt">Erledigt</button></span>') + '</div>';
      }).join('') : '<div class="empty">Keine Bestellungen.</div>';
    } else if (view === 'problems') {
      var pids = Object.keys(s.problems).sort(function (a, b) { return s.problems[b].t - s.problems[a].t; }).slice(0, 40);
      pids.sort(function (a, b) { return (s.problems[a].status !== 'offen') - (s.problems[b].status !== 'offen'); });
      $('v-problems').innerHTML = pids.length ? pids.map(function (id) {
        var p = s.problems[id], open = p.status === 'offen';
        return '<div class="item ' + (open ? 'prob' : 'ok') + '"><b>KR ' + esc(p.kr) + (p.where ? ' · ' + esc(p.where) : '') + '</b><span>' + esc(p.text) + '</span>' +
          '<span class="meta">' + Util.time(p.t) + ' · ' + esc(p.by) + (p.func ? ' (' + esc(p.func) + ')' : '') + ' · <b>' + esc(p.status) + '</b>' +
          (p.solvedBy ? ' von ' + esc(p.solvedBy) : '') + '</span>' +
          (open ? '<span class="acts"><button class="btn-ok" data-pid="' + id + '">Gelöst</button></span>' : '') + '</div>';
      }).join('') : '<div class="empty">Keine Probleme.</div>';
    }
  }
  $('v-orders').onclick = function (e) {
    var b = e.target.closest('button[data-oid]');
    var o = b && Store.get().orders[b.dataset.oid];
    if (!o) return;
    b.disabled = true;
    Store.updateOrder(b.dataset.oid, { status: b.dataset.st, statusBy: qr.name, statusAt: Date.now() })
      .then(function () { if (!o.selfDone) Push.orderStatus(o, b.dataset.st, qr.name); }).catch(fail);
  };
  $('v-problems').onclick = function (e) {
    var b = e.target.closest('button[data-pid]');
    var p = b && Store.get().problems[b.dataset.pid];
    if (!p) return;
    Store.updateProblem(b.dataset.pid, { status: 'gelöst', solvedBy: qr.name, solvedAt: Date.now() }).then(function () {
      Push.toQr(p.qid, 'Problem gelöst', '✔ Problem KR ' + p.kr + ' gelöst von ' + qr.name);
      return Store.addMsg({ type: 'info', by: qr.name, text: 'Problem KR ' + p.kr + ' gelöst (' + who() + ')' });
    }).catch(fail);
  };

  // ---------- Start ----------
  var prefsFor = '';
  setInterval(function () { var a = Account.me(Store.get()); if (a) Account.pushPrefs(a.id); }, 20000);
  window.addEventListener('pagehide', function () { var a = Account.me(Store.get()); if (a) Account.pushPrefs(a.id); });
  function renderMipp(state) {
    var a = Util.mippAge(state.tasks), el = $('mippAgeM');
    el.textContent = a.text + (a.title ? ' (' + a.title.replace('Letzter MIPP-Import: ', '') + ')' : ''); el.style.color = a.old ? 'var(--orange, #ff9a3d)' : '';
  }
  setInterval(function () { renderMipp(Store.get()); }, 30000);
  function apply(state) {
    Countries.use((state.settings || {}).countries);
    renderMipp(state);
    $('lockCover').hidden = !Store.isLocked();
    if (Store.isLocked()) {
      $('lockCode2').textContent = Auth.code();
      $('whoName').textContent = urlName;
      $('who').hidden = true;
      $('note').textContent = 'Dieses Gerät braucht eine Freigabe durch den Admin. Gerätecode: ' + Auth.code();
      $('lockReq').hidden = Store.isRequested();
      $('lockWait').hidden = !Store.isRequested();
      // Mit Code im Link (aus dem QR-Code) wird die Anfrage automatisch gestellt, sonst erst auf Tippen
      if (urlKey && !Store.isRequested() && !autoAsked) { autoAsked = true; Store.requestAccess(urlKey).catch(function () { $('lockReqErr').textContent = 'Zugangscode falsch oder abgelaufen.'; }); }
      $('menu').innerHTML = ''; $('inbox').innerHTML = '';
      VIEWS.forEach(function (k) { $('v-' + k).hidden = true; });
      return;
    }
    qr = (qid && state.qrs[qid]) || urlQr || (Auth.isAdmin() ? { name: Util.getName(), func: 'Admin', perms: toPerms(PERM_KEYS.join(',')) } : null);
    var ok = !!qr;
    if (!ok && Store.isOffline()) {
      $('note').textContent = 'Keine Verbindung – bitte Internet prüfen und die Seite neu laden.';
      return;
    }
    // Persönliche Daten (Ton, Design, Farben, Filter, „Zuletzt“) aus dem Profil laden; Änderungen gehen automatisch ins Profil zurück
    var meAcc = Account.me(state);
    if (meAcc && prefsFor !== meAcc.id) {
      prefsFor = meAcc.id;
      if (Account.applyPrefs(meAcc.prefs)) { location.reload(); return; }
    }
    $('whoName').textContent = ok ? qr.name : '';
    $('who').textContent = ok && qr.func ? qr.func : '';
    $('who').hidden = !(ok && qr.func);
    if (!ok) {
      $('note').textContent = qid ? 'QR-Code unbekannt oder gelöscht.' : 'Bitte über einen QR-Code öffnen.';
      $('menu').innerHTML = '';
      VIEWS.forEach(function (k) { $('v-' + k).hidden = true; });
      $('inbox').innerHTML = '';
      return;
    }
    $('note').textContent = Store.remote ? '' : 'Demo-Modus: Meldungen erreichen das Dashboard nicht.';
    fillKrList(state);
    renderMenu();
    renderBeipChips(state);
    renderPodestList(state);
    renderLists();
    krInfo();
    renderMyOrders(state);
    renderMyUeber(state);
    watchOrders(state);
    renderInbox(state);
    // Messenger vorerst deaktiviert (ungenutzt) – setupChat()/chatUi bewusst nicht mehr aufgerufen
    fixDashTabs();
    if (view === 'admin' && Account.isAdmin()) AdminM.render($('v-admin'), state);
    renderDash(state);
    renderMobMap(state);
    watchDone(state);
    watchImports(state);
    StatusQr.watch(state);
    checkAcks(state);
    checkOrders(state);
    checkProblems(state);
  }
  Store.setDeviceLabel(urlName || (qid ? 'QR ' + qid : 'Handy'));
  if (qid && !urlQr) $('note').textContent = 'Lädt …';
  Store.subscribe(apply);
  if (!qid && !urlQr) apply(Store.get());
  Store.start();
})();
