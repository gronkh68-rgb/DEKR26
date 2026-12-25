// Hauptseite (Dashboard)
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var esc = Util.esc;
  var WEEK = Util.isoWeek();   // aktuelle Kalenderwoche
  var viewWeek = WEEK;         // angezeigte Woche
  var hallIdx = 0;
  var sel = null;          // { hall, pos } oder { id } (Eintrag ohne Position)
  var seen = null;         // bereits gesehene Nachrichten-IDs
  var toastTimer = null;
  var editing = false;     // Modus: Spalten/Zeilen verschieben
  var drag = null;         // laufender Zieh-Vorgang { hall, axis, i, p0, base }
  var draft = null;        // Layout während des Ziehens

  // ---------- Kopf ----------
  function weekLabel() {
    $('week').textContent = 'KW ' + viewWeek.split('-W')[1] + (viewWeek === WEEK ? '' : ' · ' + viewWeek.split('-W')[0]);
    $('week').style.color = viewWeek === WEEK ? '' : 'var(--accent)';
  }
  weekLabel();
  function moveWeek(n) {
    if (calMonthActive()) {   // Monatsansicht: monatsweise blättern (auf die Woche des ersten Montags im Zielmonat)
      var m = Util.mondayOf(viewWeek), first = new Date(m.getFullYear(), m.getMonth() + n, 1);
      first.setDate(1 + (8 - first.getDay()) % 7);
      viewWeek = Util.isoWeek(first);
    } else viewWeek = Util.addWeeks(viewWeek, n);
    sel = null; weekLabel(); render(Store.get());
  }
  function jumpToday() { if (viewWeek === WEEK) return; viewWeek = WEEK; sel = null; weekLabel(); render(Store.get()); }
  $('weekPrev').onclick = function () { moveWeek(-1); };
  $('weekNext').onclick = function () { moveWeek(1); };
  if ($('weekToday')) $('weekToday').onclick = jumpToday;
  // B6: Ansichtsoptionen (Zoom/Schrift) zugeklappt halten
  if ($('viewToggle')) $('viewToggle').onclick = function () {
    var v = $('viewMore');
    v.hidden = !v.hidden;
    $('viewToggle').textContent = 'ANSICHT ' + (v.hidden ? '▾' : '▴');
  };
  // B10: Pfeiltasten wechseln die Woche (nur wenn kein Eingabefeld im Fokus ist)
  document.addEventListener('keydown', function (e) {
    if (editing || e.defaultPrevented) return;
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    if (document.hidden || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowLeft') { moveWeek(-1); e.preventDefault(); }
    else if (e.key === 'ArrowRight') { moveWeek(1); e.preventDefault(); }
  });
  $('mode').textContent = Store.remote ? 'Live' : 'Lokal-Demo';
  Store.subscribe(function () {
    $('mode').textContent = Store.isOffline() ? 'Offline' : Store.remote ? 'Live' : 'Lokal-Demo';
    $('mode').className = 'tag ' + (Store.isOffline() ? 'demo' : Store.remote ? 'live' : 'demo');
  });
  $('mode').className = 'tag ' + (Store.remote ? 'live' : 'demo');
  function tick() {
    var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
    $('clock').textContent = p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
  }
  tick(); setInterval(tick, 1000);

  // ---------- Formulare ----------
  $('pDay').innerHTML = [1, 2, 3, 4, 5].map(function (d) {
    return '<option value="' + d + '"' + (d === Util.todayIdx() ? ' selected' : '') + '>' + Util.DAYS[d].slice(0, 2) + '</option>';
  }).join('');
  $('pHall').innerHTML = Halls.all.map(function (h) {
    return '<option value="' + h.id + '">' + esc(h.name) + '</option>';
  }).join('');
  // Dein Name: wird bei Bestätigungen, Bestellungen und Änderungen im Dashboard verwendet
  $('me').value = Util.getName();
  $('mName').value = Util.getName();
  $('me').onchange = function () {
    Util.setName($('me').value.trim());
    $('mName').value = $('me').value.trim();
  };

  $('planToggle').onclick = function () { $('plan').hidden = !$('plan').hidden; };

  // Plant eine KR (genau eine Position). Ein früherer Eintrag derselben KR wird ersetzt, der Status bleibt.
  // Gibt die Schreib-Operationen zurück (für Store.batch).
  function planOps(kr, pos, day, hall0, extra, forceHall, week) {
    week = week || viewWeek;
    var hall = !pos ? '' : forceHall || hall0;
    var shr = !!(extra && extra.scope === 'Schrumpftunnel');   // Schrumpftunnel ist ein eigener Eintrag neben Maschine/komplett derselben KR
    var id = Util.taskId(week, kr, hall || '0', pos || '0') + (shr ? '_S' : '');
    var tasks = Store.get().tasksAll, wasDone = false, ops = [], prev = null;
    // Jede KR gibt es nur einmal (auch wochenübergreifend): frühere Einträge werden ersetzt
    Object.keys(tasks).forEach(function (tid) {
      if (tasks[tid].kr === kr && (tasks[tid].scope === 'Schrumpftunnel') === shr) {
        prev = prev || tasks[tid];
        wasDone = wasDone || !!tasks[tid].done;
        if (tid !== id) ops.push({ coll: 'tasks', id: tid, val: null });
      }
    });
    var cur = tasks[id];
    var t = { week: week, kr: kr, day: day, hall: hall, pos: pos, done: cur ? !!cur.done : wasDone };
    if (extra && extra.scope) t.scope = extra.scope;
    if (extra && extra.usa) t.usa = true;
    if (extra && extra.country) t.country = extra.country;
    if (extra && extra.from) t.from = extra.from;
    if (extra && extra.imp) t.impAt = extra.imp;
    if (extra && extra.posAlt) t.posAlt = extra.posAlt;
    if (extra && extra.posResolved) t.posResolved = true;
    var manualKis = extra && (extra.k1 || extra.k2 || extra.k5 || extra.kf);
    // Verlauf: bei jeder erkannten Verschiebung/Änderung wird der vorherige Stand angehängt (höchstens die letzten 12 Einträge)
    var carryHist = (prev && prev.hist) || [];
    if (extra && extra.chg) {
      t.chg = extra.chg; t.chgK = extra.chgK; t.chgAt = Date.now(); if (extra.movedFrom) t.movedFrom = extra.movedFrom;
      if (prev) {
        carryHist = carryHist.concat([{ at: Date.now(), week: prev.week, day: prev.day, hall: prev.hall, pos: prev.pos, scope: prev.scope, usa: prev.usa, country: prev.country }]).slice(-12);
      }
    } else if (prev && prev.chg) { t.chg = prev.chg; t.chgK = prev.chgK; t.chgAt = prev.chgAt; if (prev.movedFrom) t.movedFrom = prev.movedFrom; }
    if (carryHist.length) t.hist = carryHist;
    var src = cur || prev;   // „abgeschlossen" und Kisten bleiben bei erneutem Planen/Import erhalten
    if (manualKis) {
      if (extra.k1) t.k1 = extra.k1;
      if (extra.k2) t.k2 = extra.k2;
      if (extra.k5) t.k5 = extra.k5;
      if (extra.kf) t.kf = extra.kf;
    } else {
      if (src && src.k1) t.k1 = src.k1;
      if (src && src.k2) t.k2 = src.k2;
      if (src && src.k5) t.k5 = src.k5;
      if (src && src.kf) t.kf = src.kf;
    }
    if (src && src.closed) { t.done = true; t.closed = true; t.closedAt = src.closedAt; t.closedBy = src.closedBy; }
    ops.push({ coll: 'tasks', id: id, val: t });
    return ops;
  }

  $('plan').onsubmit = function (e) {
    e.preventDefault();
    var kr = Util.normKr($('pKr').value);
    var hall0 = $('pHall').value;
    var day = +$('pDay').value;
    var raw = $('pPos').value.trim();
    if (!kr) return;
    var pp = raw ? Util.parsePos(raw) : null;
    if (raw && !pp) { toast('Position nicht erkannt, z.B. 7 42 Z'); return; }
    var pos = pp ? pp.pos : '';
    var hallId = (pp && pp.hall && Halls.byShort(pp.hall)) || hall0;
    if (pp && !Halls.hasRow(hallId, pp.pos.charAt(0))) {
      toast('Buchstabe ' + pp.pos.charAt(0) + ' gibt es in ' + Halls.get(hallId).name + ' nicht (vorhanden: ' + Halls.rowLetters(hallId).split('').join(' ') + ')');
      return;
    }
    if (pp && !Halls.hasCol(hallId, +pp.pos.slice(1))) {
      toast('Nummer ' + pp.pos.slice(1) + ' gibt es in ' + Halls.get(hallId).name + ' nicht (1 bis ' + Halls.colCount(hallId) + ')');
      return;
    }
    var scope = $('pScope').value || null;
    var extra = (scope || +$('pK1').value || +$('pK2').value || +$('pK5').value || +$('pKf').value) ? {
      scope: scope, k1: +$('pK1').value || 0, k2: +$('pK2').value || 0, k5: +$('pK5').value || 0, kf: +$('pKf').value || 0
    } : null;
    Store.batch(planOps(kr, pos, day, hallId, extra, hallId)).catch(function () { toast('Speichern fehlgeschlagen'); });
    $('pKr').value = ''; $('pPos').value = ''; $('pScope').value = ''; $('pK1').value = ''; $('pK2').value = ''; $('pK5').value = ''; $('pKf').value = '';
  };

  // Empfänger: Dashboard (allgemein), alle QR-Besitzer oder ein bestimmter Code
  function renderRecipients(state) {
    var cur = $('mTo').value;
    var qs = Object.keys(state.qrs).map(function (id) { return { id: id, name: state.qrs[id].name, t: state.qrs[id].t }; })
      .sort(function (a, b) { return a.t - b.t; });
    $('mTo').innerHTML = '<option value="">Allgemein (Dashboard)</option><option value="all">An alle QR-Besitzer</option>' +
      qs.map(function (q) { return '<option value="' + esc(q.id) + '">An ' + esc(q.name) + '</option>'; }).join('');
    if ([].some.call($('mTo').options, function (o) { return o.value === cur; })) $('mTo').value = cur;
  }
  $('send').onsubmit = function (e) {
    e.preventDefault();
    var name = $('mName').value.trim() || 'Deufol';
    var text = $('mText').value.trim();
    if (!text) return;
    Util.setName($('mName').value.trim());
    $('me').value = $('mName').value.trim();
    var to = $('mTo').value, msg;
    if (to) {
      msg = { type: 'chat', from: 'dash', to: to, by: name, text: text };   // landet im Chat mit diesem Empfänger
    } else {
      msg = { type: 'msg', by: name, text: text };
    }
    Store.addMsg(msg).then(function () {
      if (!to) return;
      // Push an die Handys der Empfänger
      var qrs = Store.get().qrs, targets = to === 'all' ? Object.keys(qrs) : [to];
      targets.forEach(function (qid) { Push.toQr(qid, 'Nachricht von ' + name, text); });
    }).catch(function () { toast('Senden fehlgeschlagen'); });
    $('mText').value = '';
  };

  // ---------- Chats (Messenger mit den QR-Besitzern) ----------
  var chatUi = Chat.mount($('chatsDash'), {
    me: 'dash',
    state: function () { return Store.get(); },
    contacts: function (state) {
      var qs = Object.keys(state.qrs).map(function (id) { return { id: id, name: state.qrs[id].name, sub: state.qrs[id].func || '', t: state.qrs[id].t }; })
        .sort(function (a, b) { return a.t - b.t; });
      return [{ id: 'all', name: 'Alle QR-Besitzer', sub: 'Gruppenchat' }].concat(qs);
    },
    send: function (text, to) {
      var name = $('me').value.trim() || 'Deufol';
      return Store.addMsg({ type: 'chat', from: 'dash', to: to, by: name, text: text }).then(function () {
        var qrs = Store.get().qrs, targets = to === 'all' ? Object.keys(qrs) : [to];
        targets.forEach(function (id) { Push.toQr(id, 'Nachricht von ' + name, text); });
      }).catch(function (e) { toast('Senden fehlgeschlagen'); throw e; });
    },
    read: function (ids) {
      var name = $('me').value.trim() || 'Deufol';
      ids.forEach(function (id) {
        var f = {}; f['reads/dash'] = { by: name, t: Date.now() };
        Store.updateMsg(id, f).catch(function () { /* Lesebestätigung ist optional */ });
      });
    }
  });
  var chatMe = null, chatMeId = '', chatView = 'dash';   // Mein Chat: Account-Chat (wie am Handy)
  function setupChatMe(a) {
    if (!a) { chatMe = null; chatMeId = ''; $('chatsMe').innerHTML = ''; return; }
    if (chatMeId === a.id) return;
    chatMeId = a.id; $('chatsMe').innerHTML = '';
    chatMe = Chat.mount($('chatsMe'), {
      me: a.id,
      state: function () { return Store.get(); },
      contacts: function (state) {
        var qs = Object.keys(state.qrs).filter(function (id) { return id !== a.id; })
          .map(function (id) { return { id: id, name: state.qrs[id].name, sub: state.qrs[id].func || '', t: state.qrs[id].t }; })
          .sort(function (x, y) { return x.t - y.t; });
        return [{ id: 'dash', name: 'Leitstand', sub: 'Dashboard' }, { id: 'all', name: 'Alle QR-Besitzer', sub: 'Gruppenchat' }].concat(qs);
      },
      send: function (text, to) {
        var name = (Store.get().qrs[a.id] || a).name;
        return Store.addMsg({ type: 'chat', from: a.id, to: to, by: name, text: text }).then(function () {
          var qrs = Store.get().qrs, targets = to === 'all' ? Object.keys(qrs).filter(function (id) { return id !== a.id; }) : to === 'dash' ? [] : [to];
          targets.forEach(function (id) { Push.toQr(id, 'Nachricht von ' + name, text); });
          if (to === 'dash') Push.send('', 'Nachricht von ' + name, text, 3, ['speech_balloon']);
        }).catch(function (e) { toast('Senden fehlgeschlagen'); throw e; });
      },
      read: function (ids) {
        var name = (Store.get().qrs[a.id] || a).name;
        ids.forEach(function (id) {
          var f = {}; f['reads/' + a.id] = { by: name, t: Date.now() };
          Store.updateMsg(id, f).catch(function () { /* optional */ });
        });
      }
    });
  }
  function renderChats(state) {
    $('chatSeg').hidden = !chatMe;
    if (!chatMe) chatView = 'dash';
    $('chatsDash').hidden = chatView !== 'dash';
    $('chatsMe').hidden = chatView !== 'me';
    Array.prototype.forEach.call($('chatSeg').querySelectorAll('button'), function (b) { b.classList.toggle('sel', b.dataset.cs === chatView); });
    if (chatView === 'me' && chatMe) chatMe.render(state); else chatUi.render(state);
  }
  $('chatSeg').onclick = function (e) {
    var b = e.target.closest('button[data-cs]');
    if (b) { chatView = b.dataset.cs; renderChats(Store.get()); }
  };
  function chatUnread(state) {
    return Chat.unreadCount(state, 'dash') + (chatMeId ? Chat.unreadCount(state, chatMeId) : 0);
  }
  function chatAlerts(state) {
    var ids = ['dash'].concat(chatMeId ? [chatMeId] : []);
    ids.forEach(function (me) {
      Chat.newIncoming(state, me).forEach(function (m) {
        var ui = me === 'dash' ? chatUi : chatMe;
        if (tab === 'chats' && ui && ui.isOpen() === Chat.peerOf(m, me) && (me === 'dash') === (chatView === 'dash') && document.visibilityState === 'visible') return;
        toast('Nachricht von ' + m.by + ': ' + (m.text.length > 60 ? m.text.slice(0, 60) + '…' : m.text));
        Sound.play('ding');
      });
    });
  }

  // ---------- Rechte des angemeldeten Accounts (die Anmeldeseite selbst steht in js/login.js) ----------
  var prefsFor = '';
  function allowed(state, p) { return p === 'admin' ? Account.isAdmin() : Account.can(state, p); }
  function renderAccount(state) {
    var admin = Account.isAdmin(), a = admin ? null : Account.me(state);
    if (a) {
      $('me').value = a.name; $('mName').value = a.name; Util.setName(a.name);   // Meldungen laufen unter dem Account-Namen
    }
    $('me').readOnly = !!a; $('mName').readOnly = !!a;
    Account.GATES.forEach(function (g) { document.body.classList.toggle('deny-' + g, !Account.can(state, g)); });
    document.body.classList.toggle('deny-admin', !admin);
    $('viewOnly').hidden = admin || !(a || Account.session()) || Account.can(state, 'd_plan');   // nur ansehen: Hinweis oben
    setupChatMe(a);
    if (a && prefsFor !== a.id) {
      prefsFor = a.id;
      if (Account.applyPrefs(a.prefs)) location.reload();   // gespeicherte Einstellungen (Ton, Ansicht, Karte) laden
    }
  }
  var syncedLogins = false;
  Store.subscribe(function (st) {
    if (!syncedLogins && Account.isAdmin() && Store.isLoaded()) { syncedLogins = true; Account.syncLogins(st).catch(function () { syncedLogins = false; }); }
  });
  setInterval(function () { var a = Account.me(Store.get()); if (a) Account.pushPrefs(a.id); }, 20000);
  window.addEventListener('pagehide', function () { var a = Account.me(Store.get()); if (a) Account.pushPrefs(a.id); });
  // Nicht erlaubte Bedienelemente reagieren nicht (zusätzlich zum Ausblenden)
  ['click', 'submit'].forEach(function (ev) {
    document.addEventListener(ev, function (e) {
      var el = e.target.closest && e.target.closest('[data-p]');
      if (el && !allowed(Store.get(), el.dataset.p)) { e.stopPropagation(); e.preventDefault(); }
    }, true);
  });

  $('allToggle').onclick = function () { allMode = !allMode; sel = null; render(Store.get()); };
  $('krFilter').oninput = function () { krFilter = $('krFilter').value; renderAllKr(weekTasks(Store.get())); };
  $('dayBar').onclick = function (e) {
    var b = e.target.closest('button[data-dayvis]');
    if (!b) return;
    var d = b.dataset.dayvis;
    dayPrefs.hidden[d] = dayPrefs.hidden[d] ? 0 : 1;
    saveDayPrefs(); render(Store.get());
  };
  $('hallSwitch').onclick = function (e) {
    var b = e.target.closest('button[data-hall]');
    if (!b) return;
    hallIdx = Math.max(0, Halls.all.findIndex(function (x) { return x.id === b.dataset.hall; }));
    sel = null; render(Store.get());
  };

  // ---------- Hilfen ----------
  function toast(t) {
    var el = $('toast');
    el.textContent = t; el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 3500);
  }
  function weekTasks(state) {
    return Object.keys(state.tasks).map(function (id) {
      var t = state.tasks[id]; t.id = id; return t;
    }).filter(function (t) { return allMode || t.week === viewWeek; });
  }

  var openProb = {};   // KR -> offenes Problem vorhanden
  var waveKr = {};     // KR -> unbestätigte „Beipack bereit“-Meldung (Position pulsiert mit Druckwellen)
  function badges(t, noKis) {
    var fresh = t.chg && Date.now() - t.chgAt < 864e5;   // Vermerk 24 Stunden lang
    var arr = [];
    if (t.from) arr.push('<span class="badge">aus Halle ' + esc(t.from) + '</span>');
    // Admin-Ansichtsfilter: nur den Lieferumfang-Tag "Komplett"/"Maschine" ausblenden, die KR selbst bleibt sichtbar
    var scopeHidden = window.Auth && Auth.isAdmin && Auth.isAdmin() && ((t.scope === 'komplett' && localStorage.getItem('dekr26_hide_kompl') === '1') || (t.scope === 'Maschine' && localStorage.getItem('dekr26_hide_masch') === '1'));
    if (t.scope && !scopeHidden) arr.push('<span class="badge">' + esc(t.scope) + '</span>');
    var cb = Countries.badge(t.country || (t.usa ? 'US' : '')); if (cb) arr.push(cb);
    if (fresh) arr.push('<span class="badge chg" title="' + esc(t.chg) + ' – Verlauf anzeigen" data-hist="' + esc(t.id) + '">' + esc(t.chgK || 'geändert') + (t.scope && !scopeHidden ? ' · ' + esc(t.scope) : '') + (t.chgK === 'verschoben' && t.movedFrom ? ' von ' + esc(t.movedFrom) : '') + '</span>');
    // Kisten stehen bei den Karten (krCards) direkt am Stellplatz-Chip, hier nur dort zeigen, wo es keinen Chip gibt (z.B. Karten-Detail)
    if (!noKis && (t.k1 || t.k2 || t.k5 || t.kf)) arr.push('<span class="badge kis" title="Kisten">' + kistenBadgeText(t) + '</span>');
    if (openProb[t.kr]) arr.push('<span class="badge prob">Problem</span>');
    if (t.posAlt && t.posAlt.length) arr.push('<span class="badge warnrow" title="MIPP nennt mehrere Positionen: ' + esc([t.pos].concat(t.posAlt).join(' oder ')) + ' – bitte im Detail eine auswählen">Position?!</span>');
    // A7: Position liegt auf einer Zeile, die das Hallenraster nicht kennt (z. B. nach Umbau oder Importfehler)
    try {
      if (t.pos && t.hall && !Halls.rowKnown(t.hall, t.pos)) {
        var letter = t.pos.charAt(0);
        arr.push('<span class="badge warnrow" title="Reihe ' + esc(letter) + ' ist im Raster von ' + esc((Halls.get(t.hall) || {}).name || t.hall) + ' nicht angelegt – Karte zeigt diese Position nur eingeschränkt">Reihe ' + esc(letter) + '?!</span>');
      }
    } catch (e) { /* niemals die Liste blockieren */ }
    // B7: Mehr als drei Badges in eine zusammengefasste Klammer (Titel zeigt den Rest)
    if (arr.length > 3) {
      var more = arr.slice(3).map(function (x) { return x.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); }).join(' · ');
      return ' ' + arr.slice(0, 3).join(' ') + '<span class="badge more" title="' + esc(more) + '">+' + (arr.length - 3) + '</span>';
    }
    return ' ' + arr.join(' ');
  }
  // ---------- Verlauf einer KR (grafisch statt als Fließtext) ----------
  // Verlauf = frühere Stände (t.hist, je Import angehängt) plus der aktuelle Stand als letzter Schritt
  function histNodes(t) {
    return (t.hist || []).concat([{ week: t.week, day: t.day, hall: t.hall, pos: t.pos, scope: t.scope, usa: t.usa, country: t.country, from: t.from }]);
  }
  // Was sich zwischen zwei Stationen geändert hat (für die Beschriftung des Pfeils bzw. die Druckliste)
  function histDiff(a, b) {
    var parts = [];
    if (a.week !== b.week || a.day !== b.day) {
      parts.push(a.week === b.week
        ? dayShort(a.week, a.day) + ' → ' + dayShort(b.week, b.day) + ' (' + kwText(b.week) + ')'
        : dayShort(a.week, a.day) + ' (' + kwText(a.week) + ') → ' + dayShort(b.week, b.day) + ' (' + kwText(b.week) + ')');
    }
    if ((a.pos || '') !== (b.pos || '') || (a.hall || '') !== (b.hall || '') || (a.from || '') !== (b.from || '')) {
      parts.push('Position ' + (a.pos ? posText(a.hall, a.pos) : a.from ? 'Halle ' + a.from : '–') + ' → ' + (b.pos ? posText(b.hall, b.pos) : b.from ? 'Halle ' + b.from : '–'));
    }
    if ((a.scope || '') !== (b.scope || '')) parts.push('Lieferumfang ' + (a.scope || '–') + ' → ' + (b.scope || '–'));
    if (!!a.usa !== !!b.usa) parts.push(b.usa ? 'jetzt USA' : 'nicht mehr USA');
    else if ((a.country || '') !== (b.country || '')) parts.push('Land ' + (a.country ? Countries.name(a.country) : '–') + ' → ' + (b.country ? Countries.name(b.country) : '–'));
    return parts.join('; ');
  }
  function histBoxHtml(n, isNow) {
    return '<div class="hist-box' + (isNow ? ' now' : '') + '"><b>' + esc(dayShort(n.week, n.day)) + '</b><small>' + esc(kwText(n.week)) + '</small><div class="hist-chips">' +
      (n.pos ? '<span class="badge">' + esc(posText(n.hall, n.pos)) + '</span>' : n.from ? '<span class="badge">aus Halle ' + esc(n.from) + '</span>' : '<span class="badge">ohne Position</span>') +
      (n.scope ? ' <span class="badge">' + esc(n.scope) + '</span>' : '') + Countries.badge(n.country || (n.usa ? 'US' : '')) + '</div>' +
      (isNow ? '<small class="hist-now-lbl">AKTUELL</small>' : '') + '</div>';
  }
  function renderHistFlow(nodes) {
    var html = '';
    nodes.forEach(function (n, i) {
      if (i > 0) { var d = histDiff(nodes[i - 1], n); html += '<div class="hist-arrow"><span>→</span>' + (d ? '<small>' + esc(d) + '</small>' : '') + '</div>'; }
      html += histBoxHtml(n, i === nodes.length - 1);
    });
    return html;
  }
  function renderHistPrint(nodes, kr) {
    var rows = nodes.map(function (n, i) {
      var cap = i > 0 ? histDiff(nodes[i - 1], n) : 'Erster bekannter Stand';
      return '<tr><td>' + esc(dayShort(n.week, n.day)) + ' (' + esc(kwText(n.week)) + ')</td><td>' + esc(n.pos ? posText(n.hall, n.pos) : n.from ? 'Halle ' + n.from : '–') +
        '</td><td>' + esc(n.scope || '–') + '</td><td>' + esc(n.usa ? 'USA' : n.country ? Countries.name(n.country) : '–') + '</td><td>' + esc(cap) + '</td></tr>';
    }).join('');
    var scopeNow = nodes[nodes.length - 1].scope;
    return '<h2>KR ' + esc(kr) + (scopeNow ? ' (' + esc(scopeNow) + ')' : '') + ' · Verlauf</h2><table><thead><tr><th>Geplanter Tag</th><th>Position</th><th>Lieferumfang</th><th>Land</th><th>Änderung</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="hist-print-foot">Gedruckt am ' + esc(new Date().toLocaleString('de-DE')) + ' · DEUKRO26</div>';
  }
  function openHist(id) {
    var t = Store.get().tasksAll[id];
    if (!t) return;
    var nodes = histNodes(t);
    $('histTitle').textContent = 'KR ' + t.kr + (t.scope ? ' (' + t.scope + ')' : '') + ' · Verlauf';
    if (nodes.length <= 1) { $('histFlow').innerHTML = '<div class="empty">Kein aufgezeichneter Verlauf (vor dieser Funktion geändert).</div>'; $('histPrintBtn').hidden = true; }
    else { $('histFlow').innerHTML = renderHistFlow(nodes); $('histPrint').innerHTML = renderHistPrint(nodes, t.kr); $('histPrintBtn').hidden = false; }
    $('histModal').hidden = false;
  }
  document.body.addEventListener('click', function (e) {
    var b = e.target.closest('[data-hist]');
    if (b) openHist(b.dataset.hist);
  });
  $('histClose').onclick = function () { $('histModal').hidden = true; };
  $('histPrintBtn').onclick = function () {
    document.body.classList.add('print-hist');
    var done = function () { document.body.classList.remove('print-hist'); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    window.print();
    setTimeout(done, 60000);
  };

  // ---------- Übersicht: drei Reiter (letzte Änderungen / ganze KR-Liste / Verlauf aller je verschobenen KR) ----------
  var chgMode = 'changes';
  function freshList(state) {
    return Object.keys(state.tasksAll).map(function (id) { return Object.assign({ id: id }, state.tasksAll[id]); })
      .filter(function (t) { return t.chg && Date.now() - t.chgAt < 864e5; })
      .sort(function (a, b) { return b.chgAt - a.chgAt; });
  }
  // Zählt, wie oft eine KR wirklich den Tag gewechselt hat (verschoben) bzw. nur andere Felder (geändert)
  function histCounts(nodes) {
    var moves = 0, chgs = 0;
    for (var i = 1; i < nodes.length; i++) {
      if (nodes[i - 1].week !== nodes[i].week || nodes[i - 1].day !== nodes[i].day) moves++; else chgs++;
    }
    return { moves: moves, chgs: chgs };
  }
  function histList(state) {
    return Object.keys(state.tasksAll).map(function (id) { return Object.assign({ id: id }, state.tasksAll[id]); })
      .filter(function (t) { return (t.hist || []).length; })
      .map(function (t) { t._c = histCounts(histNodes(t)); return t; })
      .sort(function (a, b) { return (b.chgAt || 0) - (a.chgAt || 0); });
  }
  function allList(state) {
    return weekTasks(state).slice().sort(function (a, b) { return a.week < b.week ? -1 : a.week > b.week ? 1 : a.day - b.day; });
  }
  function chgCls(t) { return t.chgK === 'verschoben' ? 'hist-mov' : t.chgK === 'geändert' ? 'hist-chg' : 'hist-neu'; }
  function rowsFor(mode, state) {
    if (mode === 'hist') return histList(state);
    if (mode === 'all') return allList(state);
    return freshList(state);
  }
  function rowHtml(t, mode) {
    if (mode === 'hist') {
      var cnt = [t._c.moves ? t._c.moves + '× verschoben' : '', t._c.chgs ? t._c.chgs + '× geändert' : ''].filter(Boolean).join(', ') || '1× geändert';
      return '<div class="hist-row" data-hist="' + esc(t.id) + '"><b>' + esc(krLabel(t)) + '</b> <span class="badge">' + esc(cnt) + '</span>' +
        '<div class="hist-row-chg">zuletzt: ' + esc(t.chg || '–') + '</div><small>' + esc(t.chgAt ? Util.time(t.chgAt) : '') + '</small></div>';
    }
    if (mode === 'all') {
      var fresh = t.chg && Date.now() - t.chgAt < 864e5;
      return '<div class="hist-row' + (fresh ? ' ' + chgCls(t) : '') + '" data-hist="' + esc(t.id) + '"><b>' + esc(krLabel(t)) + '</b> ' +
        '<span class="badge">' + esc(dayShort(t.week, t.day)) + '</span> <span class="badge">' + esc(t.pos ? posText(t.hall, t.pos) : t.from ? 'Halle ' + t.from : '–') + '</span> ' +
        '<span class="badge">' + esc(t.closed ? 'abgeschlossen' : t.done ? 'bereit' : 'nicht bereit') + '</span>' +
        (fresh ? '<div class="hist-row-chg">' + esc(t.chgK) + ': ' + esc(t.chg) + '</div>' : '') + '</div>';
    }
    return '<div class="hist-row ' + chgCls(t) + '" data-hist="' + esc(t.id) + '"><b>' + esc(krLabel(t)) + '</b> <span class="badge chg">' + esc(t.chgK || 'geändert') + '</span>' +
      '<div class="hist-row-chg">' + esc(t.chg) + '</div><small>' + esc(Util.time(t.chgAt)) + '</small></div>';
  }
  function printRow(t, mode) {
    if (mode === 'hist') {
      var cnt = [t._c.moves ? t._c.moves + '× verschoben' : '', t._c.chgs ? t._c.chgs + '× geändert' : ''].filter(Boolean).join(', ') || '1× geändert';
      return '<tr><td>' + esc(krLabel(t)) + '</td><td>' + esc(cnt) + '</td><td>' + esc(t.chg || '–') + '</td><td>' + esc(t.chgAt ? Util.time(t.chgAt) : '–') + '</td></tr>';
    }
    if (mode === 'all') {
      return '<tr><td>' + esc(krLabel(t)) + '</td><td>' + esc(dayShort(t.week, t.day)) + ' (' + esc(kwText(t.week)) + ')</td><td>' + esc(t.pos ? posText(t.hall, t.pos) : t.from ? 'Halle ' + t.from : '–') +
        '</td><td>' + esc(t.closed ? 'abgeschlossen' : t.done ? 'bereit' : 'nicht bereit') + '</td><td>' + esc(t.chg ? (t.chgK + ': ' + t.chg) : '–') + '</td></tr>';
    }
    return '<tr><td>' + esc(krLabel(t)) + '</td><td>' + esc(t.chgK || 'geändert') + '</td><td>' + esc(t.chg) + '</td><td>' + esc(Util.time(t.chgAt)) + '</td></tr>';
  }
  var CHG_HEAD = { changes: ['KR', 'Art', 'Änderung', 'Zeit'], all: ['KR', 'Tag', 'Position', 'Status', 'Änderung'], hist: ['KR', 'Verschiebungen', 'Zuletzt', 'Zeit'] };
  // Druckliste „Ganze Liste“: nach Tag gruppiert, Datum/KW nur einmal je Tag, je KR nur Nummer und Position (ohne Lieferumfang/Status/Änderung)
  function renderAllPrint(list) {
    var byDay = {}, order = [];
    list.forEach(function (t) {
      var key = t.week + '-' + t.day;
      if (!byDay[key]) { byDay[key] = []; order.push(key); }
      byDay[key].push(t);
    });
    var body = order.map(function (key) {
      var first = byDay[key][0];
      var items = byDay[key].map(function (t) {
        return '<span class="chg-print-item">KR ' + esc(t.kr) + (t.pos ? ' · ' + esc(posText(t.hall, t.pos)) : t.from ? ' · Halle ' + esc(t.from) : '') + '</span>';
      }).join('');
      return '<div class="chg-print-day"><h3>' + esc(Util.DAYS[first.day]) + ' ' + esc(Util.dayDate(first.week, first.day)) + ' (' + esc(kwText(first.week)) + ')</h3>' +
        '<div class="chg-print-items">' + items + '</div></div>';
    }).join('');
    return '<h2>KR-Liste</h2>' + body + '<div class="hist-print-foot">Gedruckt am ' + esc(new Date().toLocaleString('de-DE')) + ' · DEUKRO26</div>';
  }
  var CHG_TITLE = { changes: 'Übersicht: neu, verschoben, geändert (24 Std.)', all: 'KR-Liste (alle)', hist: 'Verlauf-Übersicht: alle je verschobenen/geänderten KR' };
  var CHG_EMPTY = { changes: 'Nichts Neues in den letzten 24 Stunden.', all: 'Keine KR gefunden.', hist: 'Noch keine aufgezeichneten Verschiebungen.' };
  function renderChgOverview() {
    var state = Store.get(), freshN = freshList(state).length;
    $('chgCnt').hidden = !freshN; $('chgCnt').textContent = freshN || '';
    if ($('chgModal').hidden) return;
    Array.prototype.forEach.call($('chgTabs').querySelectorAll('button'), function (b) { b.classList.toggle('sel', b.dataset.mode === chgMode); });
    var list = rowsFor(chgMode, state);
    $('chgList').innerHTML = list.length ? list.map(function (t) { return rowHtml(t, chgMode); }).join('') : '<div class="empty">' + CHG_EMPTY[chgMode] + '</div>';
    $('chgPrint').innerHTML = chgMode === 'all' ? renderAllPrint(list) :
      '<h2>' + esc(CHG_TITLE[chgMode]) + '</h2><table><thead><tr>' + CHG_HEAD[chgMode].map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      list.map(function (t) { return printRow(t, chgMode); }).join('') + '</tbody></table><div class="hist-print-foot">Gedruckt am ' + esc(new Date().toLocaleString('de-DE')) + ' · DEUKRO26</div>';
    $('chgPrintBtn').hidden = !list.length;
  }
  $('chgOpen').onclick = function () { chgMode = 'changes'; $('chgModal').hidden = false; renderChgOverview(); };
  $('chgClose').onclick = function () { $('chgModal').hidden = true; };
  $('chgTabs').onclick = function (e) { var b = e.target.closest('button[data-mode]'); if (b) { chgMode = b.dataset.mode; renderChgOverview(); } };
  $('chgList').onclick = function (e) { var b = e.target.closest('[data-hist]'); if (b) { $('chgModal').hidden = true; openHist(b.dataset.hist); } };
  $('chgPrintBtn').onclick = function () {
    document.body.classList.add('print-chg');
    var done = function () { document.body.classList.remove('print-chg'); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    window.print();
    setTimeout(done, 60000);
  };

  // ---------- Status-QR: druckbarer, wiederverwendbarer Bestätigungs-Code für eine KR ----------
  function sqrStatusHtml(q) {
    var c = StatusQr.current(q);
    return c ? '<span class="st ok">✔ bestätigt ' + esc(Util.time(c.at)) + (c.by ? ' · ' + esc(c.by) : '') + '</span>' : '<span class="st open">offen</span>';
  }
  function renderSqr(state) {
    if ($('sqrModal').hidden) return;
    $('sqrKrList').innerHTML = StatusQr.openKrs(state).map(function (t) {
      return '<option value="' + esc(t.kr) + '">KR ' + esc(t.kr) + (t.pos ? ' · ' + esc(Halls.label(t.hall, t.pos)) : '') + (t.scope ? ' (' + esc(t.scope) + ')' : '') + '</option>';
    }).join('');
    var list = StatusQr.list(state);
    $('sqrList').innerHTML = list.length ? list.map(function (q) {
      return '<div class="sqr-row"><b>KR ' + esc(q.kr) + '</b> <span style="color:var(--dim)">ID-' + esc(String(q.id || '').slice(-6).toUpperCase()) + '</span> ' + sqrStatusHtml(q) +
        '<span class="acts"><button type="button" class="btn-sm" data-sqrcard="' + esc(q.id) + '">Karte</button>' +
        '<button type="button" class="btn-sm" data-sqrre="' + esc(q.id) + '">Neu zuweisen</button>' +
        '<button type="button" class="btn-sm btn-warn" data-sqrdel="' + esc(q.id) + '">Löschen</button></span></div>';
    }).join('') : '<div class="empty">Noch kein Status-QR angelegt.</div>';
  }
  // Druckbogen mit mehreren Status-QR auf einmal: 100×100 mm je Code (passend auf 10×10-cm-Holzplatten),
  // rundum Rand für den Tacker, bewusst kaum Text (nur die ID).
  function sqrTileHtml(q) {
    var qr = qrcode(0, 'M');
    qr.addData(StatusQr.url(q.id));
    qr.make();
    return '<div class="sqr-tile"><div class="sqr-tile-inner">' +
      '<div class="sqr-tile-qr">' + qr.createSvgTag(4, 0) + '</div>' +
      '<div class="sqr-tile-id">ID-' + esc(String(q.id || '').slice(-6).toUpperCase()) + '</div>' +
      '</div></div>';
  }
  function sqrSheetHtml(list) {
    if (!list.length) return '<div class="empty">Kein Status-QR vorhanden.</div>';
    return '<div class="sqr-sheet-grid">' + list.map(sqrTileHtml).join('') + '</div>';
  }
  $('sqrBulkGo').onclick = function () {
    var n = Math.max(1, Math.min(30, +$('sqrBulkN').value || 6));
    $('sqrBulkGo').disabled = true;
    StatusQr.createMany(n, Util.getName()).then(function () { renderSqr(Store.get()); toast(n + ' Status-QR angelegt'); })
      .catch(function () { toast('Anlegen fehlgeschlagen'); })
      .then(function () { $('sqrBulkGo').disabled = false; });
  };
  $('sqrSheetBtn').onclick = function () {
    $('sqrSheet').innerHTML = sqrSheetHtml(StatusQr.list(Store.get()));
    document.body.classList.add('print-sqrsheet');
    var done = function () { document.body.classList.remove('print-sqrsheet'); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    window.print();
    setTimeout(done, 60000);
  };
  $('sqrOpen').onclick = function () { $('sqrModal').hidden = false; renderSqr(Store.get()); };
  $('sqrClose').onclick = function () { $('sqrModal').hidden = true; };
  $('sqrForm').onsubmit = function (e) {
    e.preventDefault();
    var kr = Util.normKr($('sqrKr').value);
    if (!kr) return;
    StatusQr.create(kr, Util.getName()).then(function (id) { $('sqrKr').value = ''; renderSqr(Store.get()); showSqrCard(id); }).catch(function () { toast('Anlegen fehlgeschlagen'); });
  };
  $('sqrList').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.sqrcard) showSqrCard(b.dataset.sqrcard);
    else if (b.dataset.sqrre) {
      var q = Store.get().sqr[b.dataset.sqrre];
      if (!q) return;
      var kr = window.prompt('Neue KR-Nummer für diesen Status-QR (der gedruckte Code bleibt derselbe):', q.kr);
      if (kr == null) return;
      kr = Util.normKr(kr);
      if (!kr) return;
      StatusQr.reassign(Store.get(), b.dataset.sqrre, kr, Util.getName()).then(function () { renderSqr(Store.get()); toast('Neu zugewiesen: KR ' + kr); }).catch(function (x) { toast((x && x.message) || 'Fehlgeschlagen'); });
    } else if (b.dataset.sqrdel) {
      Util.armTap(b, function () { StatusQr.remove(b.dataset.sqrdel).then(function () { renderSqr(Store.get()); }).catch(function () { toast('Löschen fehlgeschlagen'); }); });
    }
  });

  // ---------- Linke Spalte ----------
  // Tage ein-/ausklappen und ausblenden (im Browser gemerkt). Standard: nur der heutige Tag ist offen.
  var DAYS_KEY = 'dekr26_days';
  var dayPrefs = { open: {}, hidden: {} };
  try { dayPrefs = Object.assign(dayPrefs, JSON.parse(localStorage.getItem(DAYS_KEY)) || {}); } catch (e) { /* ignorieren */ }
  function saveDayPrefs() { try { localStorage.setItem(DAYS_KEY, JSON.stringify(dayPrefs)); } catch (e) { /* ignorieren */ } }
  function dayKey(d) { return viewWeek + '-' + d; }
  function isOpen(d) {
    var o = dayPrefs.open[dayKey(d)];
    if (o !== undefined) return !!o;
    return viewWeek === WEEK ? d === Util.todayIdx() : d === 1;
  }
  // Status einer KR: nicht bereit (offen) -> bereit (Handy/Dashboard) -> abgeschlossen (nur Dashboard)
  function stOf(t) { return t.closed ? 'abgeschlossen' : t.done ? 'bereit' : 'nicht bereit'; }
  var showClosed = false;
  try { showClosed = localStorage.getItem('dekr26_showclosed') === '1'; } catch (e) { /* ignorieren */ }

  // Karten der KR einer Liste von Einträgen (je KR eine Karte)
  function krCards(dt) {
    var groups = {}, order = [], html = '';
    dt.forEach(function (t) {
      if (!groups[t.kr]) { groups[t.kr] = []; order.push(t.kr); }
      groups[t.kr].push(t);
    });
    order.forEach(function (kr) {
      var ts = groups[kr];
      var all = ts.every(function (t) { return t.done; }), allClosed = ts.every(function (t) { return t.closed; });
      html += '<div class="card kr ' + (allClosed ? 'closed' : all ? 'ok' : 'open') + '"><div class="kr-n"><span>KR ' + esc(kr) + badges(ts[0], true) + '</span>' +
        '<span style="color:' + (allClosed ? 'var(--dim)' : all ? 'var(--green)' : 'var(--orange)') + '">' +
        (allClosed ? 'abgeschlossen' : ts.filter(function (t) { return t.done; }).length + '/' + ts.length) + '</span></div><div class="chips">';
      ts.sort(function (a, b) { return a.pos < b.pos ? -1 : 1; }).forEach(function (t) {
        var isSel = sel && (sel.id ? sel.id === t.id : sel.hall === t.hall && sel.pos === t.pos);
        var kis = (t.k1 || t.k2 || t.k5 || t.kf) ? '<span class="kis chip-kis">' + esc(kistenBadgeText(t)) + '</span>' : '';
        html += '<span class="chip-row"><button class="chip' + (t.closed ? ' closed' : t.done ? ' done' : '') + (isSel ? ' sel' : '') +
          '" data-id="' + esc(t.id) + '">' +
          (t.pos ? esc(Halls.label(t.hall, t.pos)) : t.from ? 'Lieferung Halle ' + esc(t.from) : 'ohne Position') + '</button>' + kis + '</span>';
      });
      html += '</div></div>';
    });
    return html;
  }

  // Alle KR aller Wochen, nach Woche und Tag geordnet, mit Suchfilter (KR, Position, Lieferumfang)
  var allMode = false, krFilter = '';
  function renderAllKr(tasks) {
    var q = krFilter.trim().toLowerCase();
    var list = tasks.filter(function (t) {
      if (!q) return true;
      var hay = (t.kr + ' ' + (t.pos ? Halls.label(t.hall, t.pos) : '') + ' ' + (t.scope || '') + (t.usa ? ' usa' : '') + ' ' + (t.country || '') + ' ' + (t.country ? Countries.name(t.country) : '')).toLowerCase();
      return hay.indexOf(q) >= 0;
    }).sort(function (a, b) { return a.week < b.week ? -1 : a.week > b.week ? 1 : a.day - b.day; });
    var done = list.filter(function (t) { return t.done; }).length;
    var html = '<div class="empty" style="margin-bottom:6px">' + list.length + ' Einträge · ' + done + ' fertig' + (q ? ' (gefiltert)' : '') + '</div>';
    var last = '';
    for (var d = 0; d < list.length; d++) {
      var t = list[d], key = t.week + '-' + t.day;
      if (key !== last) {
        if (last) html += '</div>';
        var grp = list.filter(function (x) { return x.week === t.week && x.day === t.day; });
        html += '<div class="day"><div class="day-h orb"><span>' + kwText(t.week) + ' · ' + Util.DAYS[t.day] + ' ' + Util.dayDate(t.week, t.day) +
          '</span><span class="cnt">' + grp.filter(function (x) { return x.done; }).length + '/' + grp.length + '</span></div>';
        html += krCards(grp);
        last = key;
      }
    }
    if (last) html += '</div>';
    $('week-list').innerHTML = list.length ? html : '<div class="empty">Keine KR gefunden.</div>';
  }

  // Kisten pro Tag (am Handy eingetragen): kleine Anzeige am Tageskopf
  function kistenTag(dt) {
    var k1 = 0, k2 = 0, k5 = 0, kf = 0;
    dt.forEach(function (t) { k1 += +t.k1 || 0; k2 += +t.k2 || 0; k5 += +t.k5 || 0; kf += +t.kf || 0; });
    return (k1 || k2 || k5 || kf) ? '<small class="kis" title="Kisten gesamt an diesem Tag">' + kistenText(k1, k2, k5, kf) + '</small> ' : '';
  }
  // Baut den "K1 ×2 · K2 ×1 · ..."-Text für Kisten-Badges/Summen (Kisten: K1/K2/K5/Flach)
  function kistenText(k1, k2, k5, kf) {
    var parts = [];
    if (k1) parts.push('K1 ' + k1);
    if (k2) parts.push('K2 ' + k2);
    if (k5) parts.push('K5 ' + k5);
    if (kf) parts.push('Flach ' + kf);
    return parts.join(' · ');
  }
  function kistenBadgeText(t) {
    var parts = [];
    if (t.k1) parts.push('K1 ×' + t.k1);
    if (t.k2) parts.push('K2 ×' + t.k2);
    if (t.k5) parts.push('K5 ×' + t.k5);
    if (t.kf) parts.push('Flach ×' + t.kf);
    return parts.join(' · ');
  }
  // Segment-Balken neben der Tageszahl (nur im Cyber-Design sichtbar): zweifarbig – cyan „bereit", grün „abgeschlossen"
  function segHtml(done, closed, total) {
    if (!total) return '';
    var n = Math.min(total, 12);
    var fDone = Math.round(done / total * n), fClosed = Math.min(Math.round(closed / total * n), fDone);
    var h = '';
    for (var i = 0; i < n; i++) {
      if (i < fClosed) h += '<i class="on closed" style="animation-delay:' + (i * 45) + 'ms"></i>';
      else if (i < fDone) h += '<i class="on" style="animation-delay:' + (i * 45) + 'ms"></i>';
      else h += '<i></i>';
    }
    return '<span class="segs" aria-hidden="true">' + h + '</span>';
  }
  function renderWeek(tasks) {
    $('dayBar').hidden = allMode;
    $('krFilter').hidden = !allMode;
    $('allToggle').textContent = allMode ? 'Woche' : 'Alle KR';
    if (allMode) { renderAllKr(tasks); return; }
    var html = '';
    $('dayBar').innerHTML = [1, 2, 3, 4, 5].map(function (d) {
      var hid = !!dayPrefs.hidden[d];
      return '<button class="daychip' + (hid ? ' off' : '') + '" data-dayvis="' + d + '" title="' + (hid ? 'Einblenden' : 'Ausblenden') + '">' +
        Util.DAYS[d].slice(0, 2) + '</button>';
    }).join('');
    for (var d = 1; d <= 5; d++) {
      if (dayPrefs.hidden[d]) continue;
      var dt = tasks.filter(function (t) { return t.day === d; });
      var done = dt.filter(function (t) { return t.done; }).length, closed = dt.filter(function (t) { return t.closed; }).length;
      var groups = {}, order = [];
      dt.forEach(function (t) {
        if (!groups[t.kr]) { groups[t.kr] = []; order.push(t.kr); }
        groups[t.kr].push(t);
      });
      var isToday = viewWeek === WEEK && d === Util.todayIdx();
      var open = isOpen(d);
      html += '<div class="day' + (isToday ? ' today' : '') + '">' +
        '<div class="day-h orb" data-day="' + d + '"><span>' + (open ? '▾ ' : '▸ ') + Util.DAYS[d] + ' ' + Util.dayDate(viewWeek, d) + (isToday ? ' · heute' : '') +
        '</span><span class="cnt">' + kistenTag(dt) + segHtml(done, closed, dt.length) + done + '/' + dt.length + '</span></div>';
      if (!open) { html += '</div>'; continue; }
      if (!order.length) html += '<div class="empty">– keine KR –</div>';
      html += krCards(dt);
      html += '</div>';
    }
    $('week-list').innerHTML = html;
  }

  // ---------- Karte ----------
  function renderMap(tasks) {
    var hall = Halls.all[hallIdx];
    var lay = Halls.layout(hall.id, ovFor(hall.id));
    var byPos = {};
    tasks.filter(function (t) { return t.hall === hall.id; }).forEach(function (t) {
      (byPos[t.pos] = byPos[t.pos] || []).push(t);
    });
    // Abgeschlossene Positionen sind erledigt: sie stehen nur auf der Karte, wenn „Abgeschlossene zeigen" gewählt ist
    var mapPos = {};
    Object.keys(byPos).forEach(function (p) {
      var ts = byPos[p].filter(function (t) { return showClosed || !t.closed; });
      if (ts.length) mapPos[p] = ts;
    });
    var posKeys = Object.keys(mapPos);
    var activeKeys = Object.keys(byPos).filter(function (p) { return byPos[p].some(function (t) { return !t.closed; }); });
    var ready = activeKeys.filter(function (p) { return byPos[p].filter(function (t) { return !t.closed; }).every(function (t) { return t.done; }); }).length;
    var closedN = Object.keys(byPos).length - activeKeys.length;
    // Kistenbestand (K2/K5) der sichtbaren (nicht abgeschlossenen) Positionen dieser Halle
    var k2sum = 0, k5sum = 0;
    tasks.filter(function (t) { return t.hall === hall.id && !t.closed; }).forEach(function (t) { k2sum += +t.k2 || 0; k5sum += +t.k5 || 0; });

    $('hallName').textContent = hall.name;
    $('hallStat').textContent = ready + '/' + activeKeys.length + ' Positionen bereit' + (closedN ? ' · ' + closedN + ' abgeschlossen' : '') + ((k2sum || k5sum) ? ' · Kisten: K2 ' + k2sum + ' · K5 ' + k5sum : '');
    $('hallSwitch').innerHTML = Halls.all.map(function (x, i) {
      return '<button type="button" class="' + (i === hallIdx ? 'btn-main' : '') + '" data-hall="' + x.id + '">' + esc(x.name) + '</button>';
    }).join('');
    $('hallSwitch').hidden = Halls.all.length < 2;

    // Kartengröße: Zoom in Prozent der Breite (im Admin-Modus mindestens 200 %), Schrift unabhängig davon
    var effZoom = editing ? Math.max(mapZoom, 200) : mapZoom;
    var svg = '<svg class="map' + (lay.plan ? ' plan' : '') + '" style="width:' + effZoom + '%" viewBox="' + lay.vb + '">';
    if (lay.plan) svg += lay.plan;
    lay.labels.forEach(function (l) {
      if (!editing) {
        if (l.off) return;
        svg += '<text class="axis" style="font-size:' + Math.max(lay.font, 10) * mapFont + 'px" x="' + l.x + '" y="' + l.y + '">' + esc(l.t) + '</text>';
        return;
      }
      var col = l.axis === 'c';
      var lh = l.h || lay.ph;
      var rx = col ? l.x - lay.pw / 2 + 1 : l.x - 15, ry = col ? l.y - 15 : l.y - 4 - lh / 2 + 1;
      svg += '<g class="handle' + (l.off ? ' off' : '') + '" data-axis="' + l.axis + '" data-i="' + l.i + '"><rect x="' + rx + '" y="' + ry +
        '" width="' + (col ? lay.pw - 2 : 30) + '" height="' + (col ? 20 : lh - 2) + '" rx="3"/>' +
        '<text x="' + l.x + '" y="' + l.y + '" style="font-size:13px">' + esc(l.t) + '</text></g>';
    });
    // Normalansicht: nur Positionen aus der Liste; im Admin-Modus das ganze Raster
    var known = {};
    lay.positions.forEach(function (p) { known[p.id] = p; });
    var missing = [], drawn = [];
    posKeys.forEach(function (id) {
      var cell = known[id] || Halls.cellFor(hall.id, id, ovFor(hall.id));
      if (cell) drawn.push(cell); else missing.push(id);
    });
    if (editing) drawn = lay.positions.concat(drawn.filter(function (c) { return !known[c.id]; }));
    drawn.forEach(function (p) {
      var ts = mapPos[p.id];
      var cls = 'cell';
      if (ts) {
        var act = ts.filter(function (t) { return !t.closed; });
        cls += !act.length ? ' closed' : act.every(function (t) { return t.done; }) ? ' done' : ' open';
        if (act.some(function (t) { return openProb[t.kr]; })) cls += ' prob';
        else if (act.some(function (t) { return waveKr[t.kr]; })) cls += ' wave';
      }
      if (sel && sel.hall === hall.id && sel.pos === p.id) cls += ' sel';
      svg += '<g data-pos="' + esc(p.id) + '"><rect class="' + cls + '" x="' + p.x + '" y="' + p.y +
        '" width="' + p.w + '" height="' + p.h + '" rx="2"><title>' + esc(Halls.label(hall.id, p.id)) + '</title></rect>';
      if (/ (prob|wave)/.test(cls)) {
        // Druckwellen: rot bei Problem, grün bei neuer „Beipack bereit“-Meldung (bis zur Bestätigung)
        var rc = / prob/.test(cls) ? ' red' : '', cx = p.x + p.w / 2, cy = p.y + p.h / 2, rr = Math.min(p.w, p.h) / 2;
        for (var wv = 0; wv < 3; wv++) {
          svg += '<circle class="cp-ring' + rc + '" cx="' + cx + '" cy="' + cy + '" r="' + rr + '" style="animation-delay:' + (wv * 0.8) + 's"/>';
        }
      }
      if (ts) {
        svg += '<text class="cell-t" style="font-size:' + (p.f * mapFont) + 'px" x="' + (p.x + p.w / 2) + '" y="' + (p.y + p.h / 2 + p.f * mapFont / 3) + '">' + esc(Halls.label('', p.id)) + '</text>';
        // Kisten der an dieser Position stehenden KR klein unter das Kürzel
        var ck2 = 0, ck5 = 0;
        ts.forEach(function (t) { ck2 += +t.k2 || 0; ck5 += +t.k5 || 0; });
        if ((ck2 || ck5) && p.h > (p.f * mapFont) * 2.7) {
          var kt = (ck2 ? 'K2×' + ck2 : '') + (ck2 && ck5 ? ' ' : '') + (ck5 ? 'K5×' + ck5 : '');
          svg += '<text class="cell-k" style="font-size:' + (p.f * mapFont * 0.6).toFixed(1) + 'px" x="' + (p.x + p.w / 2) + '" y="' + (p.y + p.h - p.f * mapFont * 0.25) + '">' + esc(kt) + '</text>';
        }
      }
      svg += '</g>';
    });
    $('map').innerHTML = svg + '</svg>';

    renderDetail(byPos, missing);
  }

  function renderDetail(byPos, missing) {
    var el = $('detail');
    var html = '';
    if (sel && (sel.id || sel.hall === Halls.all[hallIdx].id)) {
      var ts = sel.id ? (Store.get().tasks[sel.id] ? [Object.assign({ id: sel.id }, Store.get().tasks[sel.id])] : []) : byPos[sel.pos] || [];
      html += '<div class="orb" style="font-size:12px;color:var(--accent);margin-bottom:4px">' +
        (sel.id ? (Store.get().tasks[sel.id] && Store.get().tasks[sel.id].from ? 'Lieferung aus Halle ' + esc(Store.get().tasks[sel.id].from) : 'Eintrag ohne Position') : 'Position ' + esc(Halls.label(sel.hall, sel.pos))) + '</div>';
      var notes = ts.filter(function (t) { return t.chg && Date.now() - t.chgAt < 864e5; });
      if (!ts.length) html += '<div class="empty">Kein Beipack geplant.</div>';
      notes.forEach(function (t) { html += '<div class="note">KR ' + esc(t.kr) + (t.scope ? ' (' + esc(t.scope) + ')' : '') + ' ' + esc(t.chgK || 'geändert') + ' <button type="button" class="btn-sm" data-hist="' + esc(t.id) + '">Verlauf</button></div>'; });
      ts.forEach(function (t) {
        html += '<div class="line"><span>KR ' + esc(t.kr) + badges(t) + ' · ' + Util.DAYS[t.day].slice(0, 2) + ' · <b style="color:' +
          (t.closed ? 'var(--dim)' : t.done ? 'var(--green)' : 'var(--orange)') + '">' + esc(stOf(t)) + '</b>' +
          (t.closed && t.closedBy ? ' <span class="meta">von ' + esc(t.closedBy) + '</span>' : '') + '</span><span>' +
          (t.closed
            ? '<button class="btn-sm" data-p="d_close" data-act="reopen" data-id="' + esc(t.id) + '">Wieder öffnen</button> '
            : '<button class="btn-sm" data-p="d_status" data-act="toggle" data-id="' + esc(t.id) + '">' + (t.done ? 'Nicht bereit' : 'Bereit') + '</button> ' +
              '<button class="btn-sm btn-ok" data-p="d_close" data-act="close" data-id="' + esc(t.id) + '">Abschließen</button> ') +
          '<button class="btn-sm btn-warn" data-p="d_close" data-act="del" data-id="' + esc(t.id) + '">Löschen</button></span></div>';
        if (t.posAlt && t.posAlt.length) {
          html += '<div class="note">⚠ MIPP nennt mehrere Positionen für KR ' + esc(t.kr) + ': ' +
            [t.pos].concat(t.posAlt).map(function (p) { return esc(Halls.label(t.hall, p)); }).join(' oder ') +
            '. Bitte eine auswählen, die andere wird gestrichen: ' +
            [t.pos].concat(t.posAlt).map(function (p) {
              return '<button class="btn-sm" data-p="d_close" data-act="pos" data-id="' + esc(t.id) + '" data-pos="' + esc(p) + '">' + esc(Halls.label(t.hall, p)) + ' behalten</button>';
            }).join(' ') + '</div>';
        }
      });
    } else {
      html += '<div class="empty">Position auf der Karte oder in der Liste anklicken.</div>';
    }
    if (missing.length) {
      html += '<div class="note" style="margin-top:6px">Außerhalb des Rasters: ' + missing.map(function (id) { return esc(Halls.label(Halls.all[hallIdx].id, id)); }).join(', ') + '</div>';
    }
    el.innerHTML = html;
  }

  // ---------- Nachrichten ----------
  // Chat-Nachrichten stehen im Verlauf mit Absender und Ziel
  function feedText(m) {
    if (m.type !== 'chat') return m.text;
    var q = Store.get().qrs, to = m.to === 'dash' ? 'Dashboard' : m.to === 'all' ? 'alle QR-Besitzer' : (q[m.to] ? q[m.to].name : '?');
    return m.by + ' → ' + to + ': ' + m.text;
  }
  // MIPP-Import-Meldung übersichtlicher: eine Zeile je KR statt eines langen Fließtexts, farbig nach Art
  function importFeedHtml(m) {
    var parts = String(m.text || '').split(' · ');
    if (parts.length < 2) return esc(m.text);
    var head = parts[0], rows = parts.slice(1), more = '';
    if (/^und \d+ weitere$/.test(rows[rows.length - 1])) { more = rows.pop(); }
    return '<b class="imp-head">' + esc(head) + '</b>' + rows.map(function (r) {
      var k = r.indexOf(' neu') >= 0 ? 'imp-neu' : r.indexOf(' verschoben') >= 0 ? 'imp-mov' : r.indexOf(' geändert') >= 0 ? 'imp-chg' : '';
      return '<div class="imp-row ' + k + '">' + esc(r) + '</div>';
    }).join('') + (more ? '<div class="imp-row imp-more">' + esc(more) + '</div>' : '');
  }
  // Nachrichten, Podest-Bestellungen, Überspielen und Probleme laufen gemeinsam in einem Strom (Reiter vereint);
  // offene/unbestätigte Einträge stehen immer oben, der Rest sortiert nach Zeit.
  function renderMsgs(state) {
    if (Store.isLocked()) return;   // noch keine Daten: nichts vormerken, sonst gelten später alle als neu
    var all = Object.keys(state.msgs).map(function (id) {
      var m = state.msgs[id]; m.id = id; return m;
    }).filter(function (m) { return m.type !== 'plan' && m.type !== 'order'; })   // Planung/Import und Bestellungen stehen nicht im Nachrichtenstrom
      .sort(function (a, b) { return b.t - a.t; });
    // Unbestätigte „fertig"-Meldungen stehen immer oben und pulsieren grün
    var needsAck = function (m) { return (m.type === 'done' || m.type === 'problem') && !m.ack; };
    var unack = all.filter(needsAck);
    var msgList = unack.concat(all.filter(function (m) { return !needsAck(m); }).slice(0, 70));

    var fresh = {}, focusHall = '';
    if (seen) {
      msgList.forEach(function (m) {
        if (!seen[m.id]) {
          fresh[m.id] = 1;
          if (m.type === 'done' || m.type === 'problem') { toast(m.text); Sound.play(m.type); }
          if (m.type === 'import') { toast(m.text); Sound.play('import'); }
          if (m.type === 'sqr') { toast(m.text); Sound.play('done'); }
          if (m.type === 'done' && m.kr && !editing) focusHall = m.kr;
        }
      });
    }
    seen = seen || {};
    msgList.forEach(function (m) { seen[m.id] = 1; });
    // Neue „Beipack bereit“-Meldung: Karte wechselt in die Halle dieser Position
    if (focusHall) {
      var tk = Object.keys(state.tasks).map(function (id) { return state.tasks[id]; }).filter(function (t) { return t.kr === focusHall && t.hall; })[0];
      var ix = tk ? Halls.all.findIndex(function (h) { return h.id === tk.hall; }) : -1;
      if (ix >= 0 && ix !== hallIdx) { hallIdx = ix; sel = null; renderMap(mapTasks(weekTasks(state))); }
    }

    var entries = msgList.map(function (m) {
      var pulse = needsAck(m);
      return { t: m.t, pin: pulse,
        html: '<div class="msg ' + esc(m.type) + (pulse ? ' pulse' : '') + (fresh[m.id] ? ' fresh' : '') + '">' + (m.type === 'import' ? importFeedHtml(m) : esc(feedText(m))) +
          '<small>' + Util.time(m.t) + ' · ' + esc(m.by || '') + (m.ack ? ' · ✔ bestätigt von ' + esc(m.ack.by) : '') + ((m.type === 'dm' || m.type === 'chat') && m.reads ? ' · ✔ gelesen von ' + Object.keys(m.reads).map(function (k) { return esc(m.reads[k].by); }).join(', ') : '') + '</small>' +
          '<span class="acts">' + (pulse ? '<button class="btn-sm btn-ok" data-p="d_send" data-ack="' + esc(m.id) + '">Bestätigen</button>' : '') +
          '<button class="btn-sm btn-warn" data-p="d_send" data-delmsg="' + esc(m.id) + '">Löschen</button></span></div>'
      };
    });

    // ---- Podest-Bestellungen ----
    var orderIds = Object.keys(state.orders).filter(function (id) { return state.orders[id].kind !== 'ueber'; });
    if (ordSeen) {
      orderIds.filter(function (id) { return state.orders[id].status === 'offen'; }).forEach(function (id) {
        var o = state.orders[id];
        if (!ordSeen[id] && !(o.func === 'Dashboard' && o.by === Util.getName())) { toast('Neue Podest-Bestellung: ' + o.items.join(', ') + (o.where ? ' · ' + o.where : '')); Sound.play('order'); }
      });
    }
    ordSeen = ordSeen || {};
    orderIds.forEach(function (id) { ordSeen[id] = 1; });
    $('cOrd').textContent = openOrderIds(state).length || '';
    orderIds.sort(function (a, b) { return state.orders[b].t - state.orders[a].t; }).slice(0, 40).forEach(function (id) {
      var o = state.orders[id], fin = o.status === 'erledigt';
      entries.push({ t: o.t, pin: !fin,
        html: '<div class="msg order' + (fin ? '' : ' pulse') + '"><b>Podest: ' + esc(o.items.join(', ')) + '</b><br>' + esc(o.where) +
          '<small>' + Util.time(o.t) + ' · ' + esc(o.by) + ' · <b>' + esc(o.status) + '</b>' + (o.statusBy ? ' von ' + esc(o.statusBy) : '') + '</small>' +
          '<span class="acts">' + (fin ? '' : (o.status === 'offen' ? '<button class="btn-sm" data-p="d_orders" data-oid="' + id + '" data-st="angenommen">Annehmen</button>' : '') +
            '<button class="btn-sm btn-ok" data-p="d_orders" data-oid="' + id + '" data-st="erledigt">Erledigt</button>') +
          '<button class="btn-sm btn-warn" data-p="d_orders" data-oid="' + id + '" data-st="del">Löschen</button></span></div>'
      });
    });

    // ---- Überspielen ----
    var ueIds = Object.keys(state.orders).filter(function (id) { return state.orders[id].kind === 'ueber'; });
    if (ueSeen) {
      ueIds.filter(function (id) { return state.orders[id].status === 'offen'; }).forEach(function (id) {
        if (!ueSeen[id]) { var o = state.orders[id]; toast('Neue Anfrage Überspielen: ' + o.where + ' (' + o.by + ')'); Sound.play('order'); }
      });
    }
    ueSeen = ueSeen || {};
    ueIds.forEach(function (id) { ueSeen[id] = 1; });
    $('cUeb').textContent = openUeberIds(state).length || '';
    ueIds.sort(function (a, b) { return state.orders[b].t - state.orders[a].t; }).slice(0, 40).forEach(function (id) {
      var o = state.orders[id], fin = o.status === 'erledigt';
      entries.push({ t: o.t, pin: !fin,
        html: '<div class="msg order' + (fin ? '' : ' pulse') + '"><b>Überspielen · ' + esc(o.where) + '</b>' + (o.note ? '<br>' + esc(o.note) : '') +
          '<small>' + Util.time(o.t) + ' · ' + esc(o.by) + (o.func ? ' (' + esc(o.func) + ')' : '') + ' · <b>' + esc(fin ? 'fertig' : o.status) + '</b>' + (o.statusBy ? ' von ' + esc(o.statusBy) : '') + '</small>' +
          '<span class="acts">' + (fin ? '' : (o.status === 'offen' ? '<button class="btn-sm" data-p="d_orders" data-oid="' + id + '" data-st="angenommen">Annehmen</button>' : '') +
            '<button class="btn-sm btn-ok" data-p="d_orders" data-oid="' + id + '" data-st="erledigt">Fertig melden</button>') +
          '<button class="btn-sm btn-warn" data-p="d_orders" data-oid="' + id + '" data-st="del">Löschen</button></span></div>'
      });
    });

    // ---- Probleme ----
    openProb = {};
    Object.keys(state.problems).forEach(function (id) { if (state.problems[id].status === 'offen') openProb[state.problems[id].kr] = 1; });
    $('cProb').textContent = Object.keys(openProb).length ? Object.keys(state.problems).filter(function (id) { return state.problems[id].status === 'offen'; }).length : '';
    Object.keys(state.problems).sort(function (a, b) { return state.problems[b].t - state.problems[a].t; }).slice(0, 40).forEach(function (id) {
      var p = state.problems[id], open = p.status === 'offen';
      entries.push({ t: p.t, pin: open,
        html: '<div class="msg problem' + (open ? ' pulse' : '') + '"><b>KR ' + esc(p.kr) + (p.where ? ' · ' + esc(p.where) : '') + '</b><br>' + esc(p.text) +
          '<small>' + Util.time(p.t) + ' · ' + esc(p.by) + (p.func ? ' (' + esc(p.func) + ')' : '') + ' · <b>' + esc(p.status) + '</b>' + (p.solvedBy ? ' von ' + esc(p.solvedBy) : '') + '</small>' +
          '<span class="acts">' + (open ? '<button class="btn-sm btn-ok" data-p="d_problems" data-pid="' + id + '" data-st="solve">Gelöst</button>' : '') +
          '<button class="btn-sm btn-warn" data-p="d_problems" data-pid="' + id + '" data-st="del">Löschen</button></span></div>'
      });
    });

    entries.sort(function (a, b) { return (b.pin - a.pin) || (b.t - a.t); });
    $('cMsg').textContent = entries.filter(function (e) { return e.pin; }).length || '';
    $('msgs').innerHTML = entries.length ? entries.map(function (e) { return e.html; }).join('') : '<div class="empty">Keine Nachrichten.</div>';
  }
  $('msgs').onclick = function (e) {
    var d = e.target.closest('button[data-delmsg]');
    if (d) { Store.setMsg(d.dataset.delmsg, null).catch(function () { toast('Löschen fehlgeschlagen'); }); return; }
    var b = e.target.closest('button[data-ack]');
    if (b) {
      var m = Store.get().msgs[b.dataset.ack];
      if (!m) return;
      Store.updateMsg(b.dataset.ack, { ack: { by: Util.getName() || 'Deufol', t: Date.now() } })
        .then(function () { Push.ack(m, Util.getName()); })
        .catch(function () { toast('Bestätigen fehlgeschlagen'); });
      return;
    }
    var ob = e.target.closest('button[data-oid]');
    if (ob) {
      var o = Store.get().orders[ob.dataset.oid];
      if (!o) return;
      var p = ob.dataset.st === 'del' ? Store.setOrder(ob.dataset.oid, null)
        : Store.updateOrder(ob.dataset.oid, { status: ob.dataset.st, statusBy: Util.getName() || 'Deufol', statusAt: Date.now() })
          .then(function () { if (!o.selfDone) Push.orderStatus(o, ob.dataset.st, Util.getName()); });
      p.catch(function () { toast('Speichern fehlgeschlagen'); });
      return;
    }
    var pb = e.target.closest('button[data-pid]');
    if (pb) {
      var pr = Store.get().problems[pb.dataset.pid];
      if (!pr) return;
      var p2 = pb.dataset.st === 'del' ? Store.setProblem(pb.dataset.pid, null)
        : Store.updateProblem(pb.dataset.pid, { status: 'gelöst', solvedBy: Util.getName() || 'Deufol', solvedAt: Date.now() })
          .then(function () { Push.toQr(pr.qid, 'Problem gelöst', '✔ Problem KR ' + pr.kr + ' gelöst von ' + Util.getName()); });
      p2.catch(function () { toast('Speichern fehlgeschlagen'); });
    }
  };

  var tab = 'msgs';
  function openOrderIds(state) {
    return Object.keys(state.orders).filter(function (id) { return state.orders[id].status !== 'erledigt' && state.orders[id].kind !== 'ueber'; });
  }
  function openUeberIds(state) {
    return Object.keys(state.orders).filter(function (id) { return state.orders[id].status !== 'erledigt' && state.orders[id].kind === 'ueber'; });
  }
  // Seen-Sets für Bestellungen/Überspielen (Benachrichtigungen bei neuen offenen Einträgen) – gepflegt in renderMsgs()
  var ordSeen = null, ueSeen = null;
  // ---- Podest vom Dashboard bestellen ----
  var dSel = {}, dAuto = '';
  function renderDOrder(state) {
    var names = podestList(state).map(function (p) { return p.name; });
    if (!names.length) names = (window.DEKR_CONFIG || {}).podests || [];
    $('dPdList').innerHTML = names.map(function (n) {
      return '<button type="button" class="chip pick' + (dSel[n] ? ' on' : '') + '" data-n="' + esc(n) + '">' + esc(n) + '</button>';
    }).join('') || '<span class="empty">Keine Auswahl hinterlegt – bitte Text eintragen.</span>';
    var cur = $('dKrList').childElementCount;
    var list = Object.keys(state.tasks).map(function (id) { return state.tasks[id]; });
    if (cur !== list.length) {
      $('dKrList').innerHTML = list.slice(0, 500).map(function (t) {
        return '<option value="' + esc(t.kr) + '">KR ' + esc(t.kr) + (t.pos ? ' · ' + esc(Halls.label(t.hall, t.pos)) : '') + '</option>';
      }).join('');
    }
  }
  $('dPdList').onclick = function (e) {
    var b = e.target.closest('.pick');
    if (!b) return;
    dSel[b.dataset.n] = !dSel[b.dataset.n];
    renderDOrder(Store.get());
  };
  function fillDPos() {
    var kr = Util.normKr($('dPdKr').value), ts = Object.keys(Store.get().tasks).map(function (id) { return Store.get().tasks[id]; })
      .filter(function (t) { return t.kr === kr; });
    var cur = $('dPdPos').value.trim(), auto = ts[0] && ts[0].pos ? Halls.label(ts[0].hall, ts[0].pos) : '';
    if (!cur || cur === dAuto) { $('dPdPos').value = auto; dAuto = auto; }
  }
  $('dPdKr').addEventListener('input', fillDPos);
  $('dPdPos').addEventListener('input', function () { if ($('dPdPos').value.trim() !== dAuto) dAuto = ''; });
  $('dOrder').onsubmit = function (e) {
    e.preventDefault();
    var items = Object.keys(dSel).filter(function (n) { return dSel[n]; });
    var free = $('dPdText').value.trim();
    if (free) items.push(free);
    var kr = Util.normKr($('dPdKr').value), raw = $('dPdPos').value.trim();
    if (!items.length) { toast('Bitte Podest auswählen oder Text eintragen'); return; }
    if (!kr && !raw) { toast('Bitte KR oder Position angeben'); return; }
    var pp = raw ? Util.parsePos(raw) : null;
    if (raw && !pp) { toast('Position nicht erkannt, z.B. 7 42 Z'); return; }
    var t = kr ? Object.keys(Store.get().tasks).map(function (id) { return Store.get().tasks[id]; }).filter(function (x) { return x.kr === kr; })[0] : null;
    var hallId = (pp && pp.hall && Halls.byShort(pp.hall)) || (t && t.hall) || Halls.all[0].id;
    var posL = pp ? Halls.label(hallId, pp.pos) : t && t.pos ? Halls.label(t.hall, t.pos) : '';
    var where = [kr ? 'KR ' + kr : '', posL].filter(Boolean).join(' · ');
    var name = Util.getName();
    // Doppelte Bestellung verhindern (gleiche ID bei Wiederholung, gleiche Bestellung in den letzten 2 Minuten)
    var all = Store.get().orders, key = items.join('|');
    if (!dOrderId) dOrderId = Util.uid();
    var dup = Object.keys(all).some(function (id) {
      var o = all[id];
      return id !== dOrderId && o.func === 'Dashboard' && o.by === name && o.where === where && o.items.join('|') === key && Date.now() - o.t < 12e4;
    });
    if (dup) { toast('Diese Bestellung wurde gerade schon aufgegeben'); return; }
    var btn = $('dOrder').querySelector('.btn-main');
    btn.disabled = true;
    Store.setOrder(dOrderId, { items: items, kr: kr, where: where, by: name, func: 'Dashboard', qid: '', t: Date.now(), status: 'offen' })
      .then(function () {
        dOrderId = null;
        Push.send('podest', 'Podest-Bestellung', 'Podest bestellt: ' + items.join(', ') + ' für ' + where + ' (' + name + ')', 3, ['package']);
        dSel = {}; dAuto = ''; $('dPdText').value = ''; $('dPdKr').value = ''; $('dPdPos').value = '';
        renderDOrder(Store.get()); toast('Bestellt');
      }).catch(function () { toast('Bestellen fehlgeschlagen'); }).then(function () { btn.disabled = false; });
  };
  var dOrderId = null;

  function renderTabs() {
    var ids = { msgs: 'msgs', chats: 'chats', orders: 'orders', ueber: 'uebs', probs: 'probs' };
    Object.keys(ids).forEach(function (k) { $(ids[k]).hidden = k !== tab; });
    $('send').hidden = tab !== 'msgs';
    $('dOrder').hidden = tab !== 'orders';
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (b) { b.classList.toggle('sel', b.dataset.tab === tab); });
    if (tab === 'chats') renderChats(Store.get());
  }
  document.querySelector('.tabs').onclick = function (e) {
    var b = e.target.closest('.tab');
    if (b) { tab = b.dataset.tab; renderTabs(); }
  };

  function mapTasks(tasks) {
    return allMode ? tasks : tasks.filter(function (t) { return !dayPrefs.hidden[t.day]; });
  }
  function renderMipp(state) {
    var a = Util.mippAge(state.tasks), el = $('mippAge');
    el.textContent = a.text; el.title = a.title || ''; el.style.color = a.old ? 'var(--orange, #ff9a3d)' : '';
  }
  setInterval(function () { renderMipp(Store.get()); }, 30000);
  function render(state) {
    Countries.use((state.settings || {}).countries);
    renderMipp(state);
    renderAccount(state);
    StatusQr.watch(state);
    renderSqr(state);
    // openProb wird hier (vor renderWeek/renderMap) gebraucht; Zähler/Listen für Bestellungen/Überspielen/Probleme laufen gemeinsam in renderMsgs() weiter unten
    openProb = {};
    Object.keys(state.problems).forEach(function (id) { if (state.problems[id].status === 'offen') openProb[state.problems[id].kr] = 1; });
    renderChgOverview();
    renderRecipients(state);
    renderDOrder(state);
    renderTabs();
    $('cChat').textContent = chatUnread(state) || '';
    chatAlerts(state);
    waveKr = {};
    Object.keys(state.msgs).forEach(function (id) {
      var m = state.msgs[id];
      if (m.type === 'done' && !m.ack && m.kr) waveKr[m.kr] = 1;
    });
    var tasks = weekTasks(state);
    renderWeek(tasks);
    // Ausgeblendete Tage verschwinden auch von der Karte (in der Ansicht „Alle KR" gilt das nicht)
    renderMap(mapTasks(tasks));
    renderMsgs(state);
    if (typeof Cal !== 'undefined') Cal.render(state);
  }

  // ---------- Spalten / Zeilen verschieben ----------
  function clone(o) { return JSON.parse(JSON.stringify(o || {})); }
  function ovFor(hallId) {
    if (drag && drag.hall === hallId) return draft;
    return Store.get().layout[hallId] || Halls.get(hallId).layout || {};
  }
  function toSvg(svg, e) {
    var pt = svg.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    return pt.matrixTransform(svg.getScreenCTM().inverse());
  }
  function setEdit(on) {
    editing = on;
    $('editBar').hidden = !on;
    $('editToggle').textContent = on ? 'Fertig' : 'Admin-Modus';
    $('editToggle').className = on ? 'btn-ok' : '';
    render(Store.get());
  }
  function onMove(e) {
    var svg = $('map').querySelector('svg');
    if (!drag || !svg) return;
    var p = toSvg(svg, e);
    var d = Math.round((drag.axis === 'c' ? p.x - drag.p0.x : p.y - drag.p0.y) * 2) / 2;
    var lay = Halls.layout(drag.hall);
    var keys = drag.axis === 'c' ? lay.colKeys : lay.rowKeys, coll = drag.axis === 'c' ? 'cols' : 'rows';
    var last = $('follow').checked ? keys.length - 1 : drag.i;
    if (Math.abs(d) >= 1) drag.moved = true;
    draft = clone(drag.base);
    draft[coll] = draft[coll] || {};
    for (var j = drag.i; j <= last; j++) {
      draft[coll][keys[j]] = ((drag.base[coll] || {})[keys[j]] || 0) + d;
    }
    render(Store.get());
  }
  // Layout speichern; leere Angaben werden entfernt
  function saveOv(hall, ov) {
    var out = { cols: {}, rows: {}, off: {} }, n = 0;
    ['cols', 'rows', 'off'].forEach(function (c) {
      Object.keys(ov[c] || {}).forEach(function (k) {
        if (ov[c][k]) { out[c][k] = ov[c][k]; n++; }
      });
    });
    // Alles eingeblendet, obwohl die Halle ein Standardlayout hat: ausdrücklich merken
    if (!n && Halls.get(hall).layout) { out.all = 1; n = 1; }
    Store.setLayout(hall, n ? out : null).catch(function () { toast('Speichern fehlgeschlagen'); });
  }
  function onUp() {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    if (!drag) return;
    var d = drag;
    drag = null;
    if (d.moved) {
      saveOv(d.hall, draft);
    } else {
      // Klick ohne Ziehen: Spalte/Zeile ein- bzw. ausblenden
      var lay = Halls.layout(d.hall);
      var key = (d.axis === 'c' ? lay.colKeys : lay.rowKeys)[d.i];
      var base = clone(d.base);
      base.off = base.off || {};
      base.off[key] = base.off[key] ? 0 : 1;
      saveOv(d.hall, base);
    }
    render(Store.get());
  }
  // Spalten im Raster behalten, z.B. jede 3. ab Spalte 1 (1, 4, 7, ...)
  function keepEvery(step, start) {
    var hall = Halls.all[hallIdx].id, lay = Halls.layout(hall), ov = clone(ovFor(hall));
    ov.off = {};
    lay.colKeys.forEach(function (k, i) {
      if (step > 1 && ((((i + 1 - start) % step) + step) % step) !== 0) ov.off[k] = 1;
    });
    saveOv(hall, ov);
  }
  $('keep3').onclick = function () { keepEvery(3, +$('keepStart').value); };
  $('keepAll').onclick = function () { keepEvery(1, 1); };
  $('editToggle').onclick = function () { setEdit(!editing); };
  $('editExport').onclick = function () {
    var hall = Halls.all[hallIdx];
    var ov = ovFor(hall.id);
    var text = 'layout: ' + JSON.stringify({ cols: ov.cols || {}, rows: ov.rows || {}, off: ov.off || {} }) + ',';
    var done = function () { toast('Layout von ' + hall.name + ' kopiert'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { window.prompt('Kopieren mit Strg+C:', text); });
    } else {
      window.prompt('Kopieren mit Strg+C:', text);
    }
  };
  $('editReset').onclick = function () {
    if (confirm('Verschiebungen dieser Halle zurücksetzen?')) {
      Store.setLayout(Halls.all[hallIdx].id, null).catch(function () { toast('Speichern fehlgeschlagen'); });
    }
  };
  $('map').addEventListener('pointerdown', function (e) {
    var h = editing && e.target.closest('.handle');
    if (!h) return;
    e.preventDefault();
    var hall = Halls.all[hallIdx].id;
    drag = { hall: hall, axis: h.dataset.axis, i: +h.dataset.i, p0: toSvg($('map').querySelector('svg'), e), base: clone(ovFor(hall)) };
    draft = clone(drag.base);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  });

  // Kartengröße (Zoom und Schrift) im Browser gemerkt
  function loadNum(key, def, min, max) {
    try { var v = parseFloat(localStorage.getItem(key)); if (v >= min && v <= max) return v; } catch (e) { /* ignorieren */ }
    return def;
  }
  var mapZoom = loadNum('dekr26_mapzoom', 100, 50, 400), mapFont = loadNum('dekr26_mapfont', 1, 0.6, 2.4);
  function setMapSize(zoom, font) {
    mapZoom = Math.max(50, Math.min(400, Math.round(zoom)));
    mapFont = Math.max(0.6, Math.min(2.4, Math.round(font * 100) / 100));
    try { localStorage.setItem('dekr26_mapzoom', mapZoom); localStorage.setItem('dekr26_mapfont', mapFont); } catch (e) { /* ignorieren */ }
    $('zVal').textContent = mapZoom + '%';
    render(Store.get());
  }
  $('zOut').onclick = function () { setMapSize(mapZoom - 20, mapFont); };
  $('zIn').onclick = function () { setMapSize(mapZoom + 20, mapFont); };
  $('zFit').onclick = function () { setMapSize(100, 1); };
  $('fOut').onclick = function () { setMapSize(mapZoom, mapFont / 1.2); };
  $('fIn').onclick = function () { setMapSize(mapZoom, mapFont * 1.2); };
  $('zVal').textContent = mapZoom + '%';
  // Strg + Mausrad über der Karte zoomt
  $('map').addEventListener('wheel', function (e) {
    if (!e.ctrlKey) return;
    e.preventDefault();
    setMapSize(mapZoom + (e.deltaY < 0 ? 20 : -20), mapFont);
  }, { passive: false });

  // Abgeschlossene auf der Karte zeigen/verbergen
  $('showClosed').checked = showClosed;
  $('showClosed').onchange = function () {
    showClosed = $('showClosed').checked;
    try { localStorage.setItem('dekr26_showclosed', showClosed ? '1' : '0'); } catch (e) { /* ignorieren */ }
    render(Store.get());
  };

  // ---------- Klicks ----------
  $('week-list').onclick = function (e) {
    var h = !allMode && e.target.closest('.day-h');
    if (h) {
      var d = +h.dataset.day;
      dayPrefs.open[dayKey(d)] = isOpen(d) ? 0 : 1;
      saveDayPrefs(); render(Store.get());
      return;
    }
    // Klick auf einen bestimmten Chip (Position) wählt genau diesen Eintrag
    var b = e.target.closest('.chip');
    if (b) {
      var t = Store.get().tasks[b.dataset.id];
      if (!t) return;
    } else {
      // Klick irgendwo sonst auf der KR-Karte wählt den ersten Eintrag dieser KR (ohne erst das kleine Positionsfeld treffen zu müssen)
      var card = e.target.closest('.card.kr');
      if (!card) return;
      var firstChip = card.querySelector('.chip[data-id]');
      if (!firstChip) return;
      b = firstChip;
      t = Store.get().tasks[b.dataset.id];
      if (!t) return;
    }
    if (t.pos) {
      hallIdx = Math.max(0, Halls.all.findIndex(function (h) { return h.id === t.hall; }));
      sel = { hall: t.hall, pos: t.pos };
    } else {
      sel = { id: b.dataset.id };
    }
    render(Store.get());
  };
  $('map').onclick = function (e) {
    if (editing) return;
    var g = e.target.closest('g[data-pos]');
    if (!g) return;
    sel = { hall: Halls.all[hallIdx].id, pos: g.dataset.pos };
    render(Store.get());
  };
  $('detail').onclick = function (e) {
    var b = e.target.closest('button[data-act]');
    if (!b) return;
    var t = Store.get().tasks[b.dataset.id];
    if (!t) return;
    var p;
    if (b.dataset.act === 'del') {
      if (!confirm('KR ' + t.kr + ' / ' + t.pos + ' löschen?')) return;
      p = Store.removeTask(b.dataset.id);
    } else if (b.dataset.act === 'pos') {
      p = Store.updateTask(b.dataset.id, { pos: b.dataset.pos, posResolved: true, posAlt: null });
    } else p = setTaskStatus(b.dataset.id, b.dataset.act === 'toggle' ? (t.done ? 'notready' : 'ready') : b.dataset.act);
    p.catch(function () { toast('Speichern fehlgeschlagen'); });
  };
  // Status einer KR setzen: 'ready' | 'notready' | 'close' | 'reopen' (Knöpfe im Detail-Feld und Befehlszeile im Terminal-Design)
  function setTaskStatus(id, act) {
    var t = Store.get().tasks[id], who = Util.getName() || 'Deufol';
    // „Abgeschlossen" setzen nur wir am Dashboard (nicht am Handy)
    if (act === 'close') return Store.updateTask(id, { done: true, doneAt: t.doneAt || Date.now(), doneBy: t.doneBy || who, closed: true, closedAt: Date.now(), closedBy: who });
    if (act === 'reopen') return Store.updateTask(id, { closed: null, closedAt: null, closedBy: null });
    var nd = act === 'ready';
    return Store.updateTask(id, { done: nd, doneAt: nd ? Date.now() : null, doneBy: nd ? who : null });
  }

  // ---------- Import (Kopieren und Einfügen) ----------
  // Nur die gewählten Spalten werden verarbeitet; alles andere wird verworfen und nie gespeichert.
  // Gespeichert werden: KR, Tag, Halle, Position, Lieferumfang (Maschine/komplett) und ein USA-Hinweis (Land = US).
  var ROLES = [['', 'ignorieren'], ['kr', 'KR'], ['year', 'Jahr'], ['kw', 'KW'], ['day', 'Tag'], ['date', 'Datum'], ['hall', 'Halle'], ['num', 'Nummer'],
    ['letter', 'Buchstabe'], ['pos', 'Position (A14)'], ['scope', 'Lieferumfang'], ['country', 'Land (US = USA)'], ['posalt', 'Weitere Position(en)']];
  var imp = { rows: [], cols: [] };
  var MAP_KEY = 'dekr26_impmap';
  var DAY_KEYS = { mo: 1, di: 2, mi: 3, do: 4, fr: 5 };
  function parseDay(s) {
    s = String(s || '').trim().toLowerCase();
    var m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})?/);
    if (m) {
      var y = m[3] ? +m[3] : new Date().getFullYear();
      if (y < 100) y += 2000;
      var d = new Date(y, +m[2] - 1, +m[1]).getDay();
      return d >= 1 && d <= 5 ? d : 0;
    }
    return DAY_KEYS[s.slice(0, 2)] || 0;
  }
  // Kopie der Arbeitsliste: jede Zelle steht in einer eigenen Zeile, die Spaltenzahl wechselt je Eintrag
  // (z.B. optionale Zelle "bestätigt", mehrere Spots). Ein Eintrag beginnt mit: Nr, Jahr, KW, Wochentag.
  function indexWhere(arr, re, from) {
    for (var i = from || 0; i < arr.length; i++) if (re.test(arr[i])) return i;
    return -1;
  }
  function parseRecords(text) {
    var L = text.split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean);
    var starts = [], j;
    for (j = 0; j + 3 < L.length; j++) {
      if (/^\d+$/.test(L[j]) && /^20\d\d$/.test(L[j + 1]) && /^\d{1,2}$/.test(L[j + 2]) &&
        /^(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)$/i.test(L[j + 3])) starts.push(j);
    }
    if (!starts.length) return null;
    var rows = [['KR', 'Jahr', 'KW', 'Tag', 'Datum', 'Halle', 'Nummer', 'Buchstabe', 'Lieferumfang', 'Land', 'Weitere']];
    rows.multi = 0; rows.ord44 = 0;
    starts.forEach(function (s, i) {
      var rec = L.slice(s, i + 1 < starts.length ? starts[i + 1] : L.length);
      var t = indexWhere(rec, /Uhr$/), seg = indexWhere(rec, /^\d{5}$/, t + 1);
      var krI = seg < 0 ? -1 : indexWhere(rec, /^KR[0-9A-Z]+$/i, seg);
      if (t < 0 || seg < 0 || krI < 0) return;
      // Auftragsnummer (direkt nach dem 5-stelligen Code, vor der KR-Nummer; meist 7-stellig/70..., manchmal 8-stellig/44...):
      // wird nicht übernommen, aber Aufträge, die mit 44 beginnen, blenden die ganze Zeile aus.
      var ordRaw = seg + 1 < krI ? rec[seg + 1] : '';
      if (/^\d+$/.test(ordRaw) && /^44/.test(ordRaw)) { rows.ord44++; return; }
      // Spot-Bereich: [Hallen][Nummern][Buchstaben], bei mehreren Spots je k Zellen
      var a = t + 1;
      while (a < seg && !/^\d{1,2}(\.\d)?$/.test(rec[a])) a++;
      var R = rec.slice(a, seg), k = R.length % 3 === 0 ? R.length / 3 : 0;
      if (k > 1) rows.multi++;
      var num0 = k ? R[k] : '', let0 = k ? R[2 * k] : '';
      var mainPos = ((String(let0).toUpperCase().match(/[A-Z]/) || [''])[0]) + ((String(num0).match(/\d+/) || [''])[0]);
      // Weitere Spots derselben KR: nicht verwerfen, sondern als Zusatzspalte mitnehmen (Warnung + Auswahl statt Verlust)
      var alt = [];
      for (var ai = 1; ai < k; ai++) {
        var aPos = ((String(R[2 * k + ai] || '').toUpperCase().match(/[A-Z]/) || [''])[0]) + ((String(R[k + ai] || '').match(/\d+/) || [''])[0]);
        if (aPos.length >= 2 && aPos !== mainPos && alt.indexOf(aPos) < 0) alt.push(aPos);
      }
      var c = indexWhere(rec, /^[A-Za-z]{2}(?:$|[\s\-–:,(])/, krI + 1);
      var sc = indexWhere(rec, /^(komplett|maschine|schrumpftunnel)/i, c >= 0 ? c + 2 : krI + 1);
      var dt = /^\d{1,2}\.\d{1,2}\.(\d{4}|\d{2})$/.test(rec[4] || '') ? 4 : -1;   // Datum steht direkt hinter dem Wochentag
      rows.push([rec[krI], rec[1], rec[2], rec[3], dt >= 0 ? rec[dt] : '', R[0] || '', num0, let0, sc >= 0 ? rec[sc] : '',
        rec.slice(krI + 1).some(function (x) { return /^(US|USA)$/i.test(x); }) ? 'US' : (c >= 0 ? rec[c].slice(0, 2).toUpperCase() : ''), alt.join(',')]);
    });
    return rows;
  }
  function parseTable(text) {
    var lines = text.split(/\r?\n/).filter(function (l) { return l.trim(); });
    // Eine echte Tabelle hat in (fast) jeder Zeile Tabs; einzelne Tab-Zeilen in der Zellen-pro-Zeile-Liste zählen nicht
    var tabLines = lines.filter(function (l) { return /\S\t\S/.test(l); }).length;
    if (tabLines * 5 < lines.length) {
      var rec = parseRecords(text);
      if (rec) return rec;
    }
    var sep = /\t/.test(text) ? /\t/ : /;/.test(text) ? /;/ : /\s{2,}/;
    return lines.map(function (l) { return l.split(sep).map(function (c) { return c.trim(); }); });
  }
  function guess(h) {
    h = String(h || '').toLowerCase().trim();
    if (/^kr(\W|$)|kr-?nr/.test(h)) return 'kr';
    if (h === 'tag') return 'day';
    if (/^datum|^date$/.test(h)) return 'date';
    if (/^jahr/.test(h)) return 'year';
    if (h === 'kw') return 'kw';
    if (/^spot|^halle/.test(h)) return 'hall';
    if (/^nummer/.test(h)) return 'num';
    if (/^buchstabe/.test(h)) return 'letter';
    if (/lieferumfang/.test(h)) return 'scope';
    if (/^land/.test(h)) return 'country';
    if (/^pos|^platz/.test(h)) return 'pos';
    if (/^weitere/.test(h)) return 'posalt';
    return '';
  }
  function sigOf(row) { return (row || []).join('|'); }
  function autoCols(rows, n, head) {
    var cols = [], c;
    for (c = 0; c < n; c++) cols.push(head ? guess(rows[0][c]) : '');
    if (head) {
      try {
        var saved = JSON.parse(localStorage.getItem(MAP_KEY));
        if (saved && saved.sig === sigOf(rows[0])) return saved.cols;
      } catch (e) { /* ignorieren */ }
      // "Spot" überspannt drei Spalten: Halle | Nummer | Buchstabe
      cols.forEach(function (v, i) {
        if (v === 'hall') {
          if (!cols[i + 1] && !rows[0][i + 1]) cols[i + 1] = 'num';
          if (!cols[i + 2] && !rows[0][i + 2]) cols[i + 2] = 'letter';
        }
      });
    }
    return cols;
  }
  // Ergebnis je Zeile: { skip: Grund } oder { kr, day, hall, pos, scope, usa }
  var DELIVERED_HALL = '3', HALL27 = '27';   // Halle 3 gehört nicht zu uns: KR werden nur geliefert
  function readRow(r, ci, dayDef) {
    var g = function (role) { return ci[role] >= 0 ? (r[ci[role]] || '') : ''; };
    var kr = Util.normKr(g('kr'));
    if (!kr) return { skip: 'leer' };
    var hall = '', from = '';
    if (ci.hall >= 0) {
      var major = g('hall').trim().split('.')[0];
      hall = Halls.byShort(major);   // Hallen 6 und 7 (eigene Hallen)
      // Aus Halle 3 wird nur geliefert: Eintrag ohne Position, mit Hinweis auf die Herkunft
      if (!hall && (major === DELIVERED_HALL || (major === HALL27 && Store.canHall27()))) from = major;
      else if (!hall) return { skip: 'andere Halle' };
    }
    var scope = '';
    if (ci.scope >= 0) {
      var scRaw = g('scope').trim(), sc = scRaw.toLowerCase();
      var mach = /maschine/.test(sc), schr = /schrumpf/.test(sc);
      // Andere, seltene Lieferumfang-Werte werden nicht verworfen, sondern unverändert übernommen (nur eine leere Zelle wird übersprungen)
      scope = /komplett/.test(sc) ? 'komplett' : mach ? 'Maschine' : schr ? 'Schrumpftunnel' : scRaw;
      if (!scope) return { skip: 'Lieferumfang' };
    }
    var pos = '';
    if (from) { /* Lieferung: keine Position */ }
    else if (ci.pos >= 0) pos = Util.normPos(g('pos'));
    else if (ci.num >= 0 && ci.letter >= 0) {
      var letter = (g('letter').toUpperCase().match(/[A-Z]/) || [''])[0];
      var num = (g('num').match(/\d+/) || [''])[0];
      if (letter && num) pos = letter + num;
    }
    var posAlt = [];
    if (pos && ci.posalt >= 0) {
      posAlt = g('posalt').split(',').map(function (s) { return Util.normPos(s.trim()); }).filter(function (p) { return p && p !== pos; });
    }
    var usa = g('country').trim().toUpperCase() === 'US';
    var yr = (g('year').match(/\d{4}/) || [''])[0], kw = (g('kw').match(/\d{1,2}/) || [''])[0];
    var week = yr && kw ? yr + '-W' + (kw.length < 2 ? '0' : '') + kw : viewWeek;
    var day = ci.day >= 0 ? parseDay(g('day')) || dayDef : dayDef;
    // Ein Datum hat Vorrang: es legt Kalenderwoche und Wochentag eindeutig fest (mehrere Wochen haben jeweils einen Montag)
    var dm = ci.date >= 0 ? g('date').match(/(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})/) : null;
    if (dm) {
      var dy = +dm[3] < 100 ? +dm[3] + 2000 : +dm[3], dd = new Date(dy, +dm[2] - 1, +dm[1]);
      if (dd.getFullYear() === dy && dd.getMonth() === +dm[2] - 1 && dd.getDate() === +dm[1]) {
        week = Util.isoWeek(dd);
        if (dd.getDay() >= 1 && dd.getDay() <= 5) day = dd.getDay();
      }
    }
    var cc = (g('country').trim().toUpperCase().match(/^[A-Z]{2,3}$/) || [''])[0];
    return { week: week, kr: kr, day: day, hall: hall, pos: pos, scope: scope, usa: usa, from: from, country: usa ? 'US' : cc, posAlt: posAlt.length ? posAlt : undefined };
  }
  function roleIdx() {
    var ci = {};
    ROLES.forEach(function (r) { if (r[0]) ci[r[0]] = imp.cols.indexOf(r[0]); });
    return ci;
  }
  // Liest die eingefügte Liste aus: gültige Einträge (je KR der erste) und Zähler der übersprungenen
  function collect() {
    var ci = roleIdx(), head = $('impHead').checked, dayDef = +$('impDay').value;
    var out = { items: [], hall: 0, scope: 0 }, seen = {};
    if (ci.kr < 0) return out;
    imp.rows.slice(head ? 1 : 0).forEach(function (r) {
      var x = readRow(r, ci, dayDef);
      if (x.skip === 'andere Halle') out.hall++;
      else if (x.skip === 'Lieferumfang') out.scope++;
      else if (!x.skip && seen[x.kr + (x.scope === 'Schrumpftunnel' ? '~S' : '')]) { /* dieselbe KR im selben Umfang: der erste Eintrag zählt */
      } else if (!x.skip) {
        seen[x.kr + (x.scope === 'Schrumpftunnel' ? '~S' : '')] = x;
        x.hallEff = x.pos ? (x.hall || Halls.all[0].id) : '';
        out.items.push(x);
      }
    });
    return out;
  }
  function posText(hall, pos) {
    return Halls.label(hall, pos);
  }
  function kwText(w) { return 'KW ' + w.split('-W')[1]; }
  // z.B. "Mo 26.10." – ohne Woche, für die kurze Schreibweise bei einer Verschiebung
  function dayShort(w, d) { return Util.DAYS[d].slice(0, 2) + ' ' + Util.dayDate(w, d); }
  // z.B. "Mo 26.10. (KW 44)" – das Datum macht gleiche Wochentage verschiedener Wochen unterscheidbar
  function dayText(w, d) { return dayShort(w, d) + ' (' + kwText(w) + ')'; }
  // Liegt der Tag vor heute? Vergangenes wird beim Import nur übernommen, wenn sich dort etwas geändert hat.
  function isPastDay(week, day) {
    var d = Util.mondayOf(week), t = new Date();
    d.setDate(d.getDate() + day - 1);
    return d < new Date(t.getFullYear(), t.getMonth(), t.getDate());
  }
  // Vergleicht die Liste mit dem gespeicherten Stand: neu, verschoben, geändert, entfallen
  // Schrumpftunnel und Maschine/komplett derselben KR sind getrennte Einträge
  function kk(t) { return t.kr + (t.scope === 'Schrumpftunnel' ? '~S' : ''); }
  function diffItems(items) {
    var tasks = Store.get().tasksAll, byKr = {}, weeks = {}, inList = {};
    var res = { neu: [], moved: [], chg: [], gone: [], same: 0, past: 0 };
    Object.keys(tasks).forEach(function (id) {
      var t = Object.assign({ id: id }, tasks[id]);
      (byKr[kk(t)] = byKr[kk(t)] || []).push(t);
    });
    items.forEach(function (x) {
      inList[kk(x)] = 1; weeks[x.week] = 1;
      var ex = byKr[kk(x)], e0 = ex && ex[0];
      // Mehrere Positionen erkannt: vorherige Auswahl respektieren, sonst erste nehmen + Warnung setzen
      var cand = [x.pos].concat(x.posAlt || []);
      if (cand.length > 1 && e0 && e0.posResolved && cand.indexOf(e0.pos) >= 0) { x.pos = e0.pos; x.posResolved = true; x.posAlt = undefined; }
      else if (cand.length > 1) { x.posAlt = cand.filter(function (p) { return p !== x.pos; }); x.posResolved = false; }
      else { x.posAlt = undefined; }
      if (!ex) { x.how = 'neu'; if (isPastDay(x.week, x.day)) { x.skip = true; res.past++; return; } res.neu.push(x); return; }
      var e = ex[0], moved = [], ch = [];
      if (e.week !== x.week || e.day !== x.day) {
        var sameWk = e.week === x.week;
        // Einheitlich wie die anderen Felder als „Label A → B“: Woche nur zeigen, wo sie zur Unterscheidung nötig ist
        moved.push('Tag ' + dayShort(e.week, e.day) + (sameWk ? '' : ' (' + kwText(e.week) + ')') + ' → ' + dayShort(x.week, x.day) + ' (' + kwText(x.week) + ')');
        x.movedFrom = dayShort(e.week, e.day) + (sameWk ? '' : ' (' + kwText(e.week) + ')');
      }
      if ((e.pos || '') !== (x.pos || '') || (e.pos && (e.hall || '') !== x.hallEff)) {
        ch.push('Position ' + posText(e.hall, e.pos) + ' → ' + posText(x.hallEff, x.pos));
      }
      if ((e.scope || '') !== (x.scope || '')) ch.push('Lieferumfang ' + (e.scope || '–') + ' → ' + (x.scope || '–'));
      if (!!e.usa !== !!x.usa) ch.push(x.usa ? 'jetzt USA' : 'nicht mehr USA');
      x.chg = moved.concat(ch).join('; ');
      x.how = moved.length ? 'verschoben' : ch.length ? 'geändert' : 'gleich';
      x.chgK = x.how;
      if (x.how === 'verschoben') res.moved.push(x);
      else if (x.how === 'geändert') res.chg.push(x);
      else if (isPastDay(x.week, x.day)) { x.skip = true; res.past++; }
      else res.same++;
    });
    Object.keys(byKr).forEach(function (kr) {
      byKr[kr].forEach(function (t) {
        if (!inList[kr] && weeks[t.week] && !t.done && !isPastDay(t.week, t.day)) res.gone.push(t);
      });
    });
    return res;
  }
  function renderDiff(d) {
    var any = d.moved.length || d.chg.length || d.gone.length;
    var li = function (cls, kr, txt) { return '<li class="' + cls + '"><b>KR ' + esc(kr) + '</b> ' + esc(txt) + '</li>'; };
    var html = '<div class="diff-sum"><span class="b-new">Neu ' + d.neu.length + '</span> <span class="b-mov">Verschoben ' +
      d.moved.length + '</span> <span class="b-chg">Geändert ' + d.chg.length + '</span> <span class="b-gone">Entfallen ' +
      d.gone.length + '</span> <span>Unverändert ' + d.same + '</span></div>';
    if (any) {
      html += '<ul class="diff-list">' +
        d.moved.map(function (x) { return li('b-mov', x.kr, 'verschoben: ' + x.chg); }).join('') +
        d.chg.map(function (x) { return li('b-chg', x.kr, 'geändert: ' + x.chg); }).join('') +
        d.gone.map(function (t) { return li('b-gone', t.kr, 'steht nicht mehr in der Liste (' + dayText(t.week, t.day) + ')'); }).join('') +
        '</ul>';
    }
    $('impDiff').innerHTML = html;
    $('impDropRow').hidden = !d.gone.length;
  }
  function renderImp() {
    var rows = parseTable($('impText').value);
    imp.rows = rows;
    var n = rows.reduce(function (m, r) { return Math.max(m, r.length); }, 0);
    var head = $('impHead').checked;
    if (!n) {
      imp.cols = []; $('impPreview').innerHTML = ''; $('impGo').disabled = true; $('impInfo').textContent = '';
      $('impDiff').innerHTML = ''; $('impList').innerHTML = ''; $('impShort').value = ''; $('impDropRow').hidden = true; return;
    }
    if (imp.cols.length !== n) imp.cols = autoCols(rows, n, head);
    var html = '<table class="imp"><tr>' + imp.cols.map(function (v, c) {
      return '<th><select data-c="' + c + '">' + ROLES.map(function (o) {
        return '<option value="' + o[0] + '"' + (o[0] === v ? ' selected' : '') + '>' + o[1] + '</option>';
      }).join('') + '</select></th>';
    }).join('') + '</tr>';
    rows.slice(0, 8).forEach(function (r, i) {
      html += '<tr class="' + (i === 0 && head ? 'dim' : '') + '">' + imp.cols.map(function (v, c) {
        return '<td class="' + (v ? '' : 'dim') + '">' + esc(r[c] || '') + '</td>';
      }).join('') + '</tr>';
    });
    $('impPreview').innerHTML = html + '</table>';
    var ok = imp.cols.indexOf('kr') >= 0;
    $('impGo').disabled = !ok;
    if (!ok) { $('impAdv').open = true; $('impInfo').textContent = 'Format nicht erkannt. Bitte unter „erweitert" über der KR-Spalte „KR" wählen.'; $('impDiff').innerHTML = ''; $('impList').innerHTML = ''; $('impShort').value = ''; return; }
    var c = collect(), weeks = {};
    c.items.forEach(function (x) { weeks[x.week] = 1; });
    $('impInfo').textContent = c.items.length + ' KR (' + Object.keys(weeks).sort().map(function (w) { return kwText(w) + ' ' + Util.dayDate(w, 1) + '–' + Util.dayDate(w, 5); }).join(', ') + ') · ' +
      c.hall + ' andere Halle · ' + c.items.filter(function (x) { return x.from; }).length + ' Lieferungen aus Halle 3/27 (ohne Position) · ' + c.scope + ' ohne Lieferumfang (übersprungen) · ' +
      c.items.filter(function (x) { return x.usa; }).length + ' USA' +
      (rows.multi ? ' · ' + rows.multi + ' mit mehreren Spots (alle übernommen, mit Warnung)' : '') +
      (rows.ord44 ? ' · ' + rows.ord44 + ' mit Auftrag 44... ausgeblendet' : '') +
      ' · nicht gewählte Spalten werden verworfen.';
    var d = diffItems(c.items);
    var keep = c.items.filter(function (x) { return !x.skip; });
    renderDiff(d);
    renderList(keep);
    $('impShort').value = shortText(keep);
    if (d.past) $('impInfo').textContent += ' · ' + d.past + ' aus der Vergangenheit übersprungen (unverändert oder neu).';
    var warnCount = keep.filter(function (x) { return x.posAlt && x.posAlt.length; }).length;
    if (warnCount) $('impInfo').textContent += ' · ⚠ ' + warnCount + ' mit mehreren Positionen (Auswahl im Dashboard nach dem Import).';
  }
  // Kurzformat: nur das Wichtigste, eine Zeile je KR. Wird beim Einfügen wieder erkannt (Überschrift wie unten).
  // SHORT_HEAD_CORE bleibt stabil, damit auch ältere MIPP-Lesezeichen (ohne „Weitere"-Spalte) erkannt werden.
  var SHORT_HEAD_CORE = 'KR;Datum;Halle;Position;Lieferumfang;Land', SHORT_HEAD = SHORT_HEAD_CORE + ';Weitere';
  function fullDate(w, d) {
    var m = Util.mondayOf(w), p = function (x) { return (x < 10 ? '0' : '') + x; };
    m.setDate(m.getDate() + d - 1);
    return p(m.getDate()) + '.' + p(m.getMonth() + 1) + '.' + m.getFullYear();
  }
  function hallShort(x) {
    var id = x.from ? '' : (x.hall || x.hallEff), h = id ? Halls.get(id) : null;
    return x.from || (h && h.short) || Halls.all[0].short;
  }
  function shortText(items) {
    if (!items.length) return '';
    return [SHORT_HEAD].concat(items.map(function (x) {
      return [x.kr, fullDate(x.week, x.day), hallShort(x), x.pos, x.scope, x.country || '', (x.posAlt || []).join(',')].join(';');
    })).join('\n');
  }
  function renderList(items) {
    var MAX = 60;
    var head = '<tr><th>KR</th><th>Tag</th><th>Position</th><th>Umfang</th><th>Land</th><th>Status</th></tr>';
    var rowsH = items.slice(0, MAX).map(function (x) {
      var st = [x.how === 'neu' ? 'neu' : x.how === 'gleich' ? '' : x.how, x.usa ? 'USA' : '', x.from ? 'aus Halle ' + x.from : '', x.posAlt && x.posAlt.length ? '⚠ mehrere Positionen' : ''].filter(Boolean).join(', ');
      return '<tr><td><b>' + esc(x.kr) + '</b></td><td>' + esc(dayText(x.week, x.day)) + '</td><td>' + esc(x.from ? '–' : posText(x.hallEff, x.pos)) +
        '</td><td>' + esc(x.scope || '–') + '</td><td>' + (x.country ? Countries.badge(x.country) : '–') + '</td><td>' + esc(st || 'unverändert') + '</td></tr>';
    }).join('');
    $('impList').innerHTML = items.length ? '<table class="imp">' + head + rowsH + '</table>' + (items.length > MAX ? '<div class="empty">… und ' + (items.length - MAX) + ' weitere</div>' : '') : '';
  }
  $('impPaste').onclick = function () {
    var fail = function () { toast('Zwischenablage nicht lesbar – bitte im Feld mit Strg+V einfügen'); try { $('impText').focus(); } catch (e) { /* ignorieren */ } };
    try {
      navigator.clipboard.readText().then(function (t) {
        if (!t || !t.trim()) { toast('Zwischenablage ist leer'); return; }
        $('impText').value = t; imp.cols = []; renderImp();
      }, fail);
    } catch (e) { fail(); }
  };
  $('impCopyShort').onclick = function () {
    var t = $('impShort').value;
    if (!t) return;
    try { navigator.clipboard.writeText(t).then(function () { toast('Kurzformat kopiert'); }, function () { $('impShort').select(); }); } catch (e) { $('impShort').select(); }
  };
  // Was genau sich geändert hat, kurz je KR, für die Meldung im Nachrichtenstrom (nicht nur die Zahlen)
  // „KR 11111“ oder, wenn Maschine/komplett und Schrumpftunnel nebeneinander vorkommen können, „KR 11111 (Schrumpftunnel)“ zur Unterscheidung
  function krLabel(x) { return 'KR ' + x.kr + (x.scope ? ' (' + x.scope + ')' : ''); }
  function impDetailText(d) {
    var lines = [];
    d.neu.forEach(function (x) {
      lines.push(krLabel(x) + ' neu (' + dayText(x.week, x.day) + (x.pos ? ', ' + posText(x.hallEff, x.pos) : x.from ? ', aus Halle ' + x.from : '') + ')');
    });
    d.moved.forEach(function (x) { lines.push(krLabel(x) + ' verschoben: ' + x.chg); });
    d.chg.forEach(function (x) { lines.push(krLabel(x) + ' geändert: ' + x.chg); });
    var MAX = 8, extra = lines.length - MAX;
    return lines.slice(0, MAX).join(' · ') + (extra > 0 ? ' · und ' + extra + ' weitere' : '');
  }
  $('impOpen').onclick = function () { $('impModal').hidden = false; };
  $('impClose').onclick = function () { $('impModal').hidden = true; };
  $('impText').oninput = function () { imp.cols = []; renderImp(); };
  $('impHead').onchange = function () { imp.cols = []; renderImp(); };
  $('impDay').onchange = renderImp;
  $('impPreview').onchange = function (e) {
    var sel = e.target.closest('select[data-c]');
    if (!sel) return;
    imp.cols[+sel.dataset.c] = sel.value;
    if (sel.value) imp.cols = imp.cols.map(function (v, c) { return c !== +sel.dataset.c && v === sel.value ? '' : v; });
    renderImp();
  };
  $('impGo').onclick = function () {
    var c = collect(), head = $('impHead').checked;
    if (!c.items.length) { toast('Keine KR gefunden'); return; }
    var d = diffItems(c.items), ops = [], firstWeek = '';
    var nowWeek = Util.isoWeek(), impTs = Date.now();
    c.items.forEach(function (x) {
      if (x.skip) return;
      if (x.week >= nowWeek && (!firstWeek || x.week < firstWeek)) firstWeek = x.week;
      var extra = { scope: x.scope, usa: x.usa, from: x.from, country: x.country, imp: impTs };
      if (x.how === 'verschoben' || x.how === 'geändert') { extra.chg = x.chg; extra.chgK = x.how; extra.movedFrom = x.movedFrom || ''; }
      if (x.posAlt) extra.posAlt = x.posAlt;
      if (x.posResolved) extra.posResolved = true;
      ops = ops.concat(planOps(x.kr, x.pos, x.day, x.hallEff || Halls.all[0].id, extra, x.hallEff, x.week));
    });
    if ($('impDrop').checked) d.gone.forEach(function (t) { ops.push({ coll: 'tasks', id: t.id, val: null }); });
    if (head) {
      try { localStorage.setItem(MAP_KEY, JSON.stringify({ sig: sigOf(imp.rows[0]), cols: imp.cols })); } catch (e) { /* ignorieren */ }
    }
    $('impGo').disabled = true;
    var impChg = d.neu.length + d.moved.length + d.chg.length, impSummary = d.neu.length + ' neu, ' + d.moved.length + ' verschoben, ' + d.chg.length + ' geändert';
    Store.batch(ops).then(function () {
      // Bei Änderungen übernimmt die Meldung im Nachrichtenstrom (fresh()) den Hinweis samt Ton; ohne Änderungen reicht ein Toast.
      if (impChg > 0) {
        var impText = 'MIPP-Import: ' + impSummary + ' · ' + impDetailText(d);
        Store.addMsg({ type: 'import', by: Util.getName() || 'Import', text: impText });
        Push.send('', 'MIPP-Import', impText, 3, ['package']);
      }
      else toast('Import: ' + impSummary);
      if (firstWeek) viewWeek = firstWeek;   // nie in einer vergangenen Woche landen
      weekLabel(); render(Store.get());
      $('impText').value = ''; imp.cols = []; renderImp();
      $('impModal').hidden = true;
    }).catch(function () { toast('Import fehlgeschlagen'); renderImp(); });
  };
  $('impDay').innerHTML = $('pDay').innerHTML;
  // Die MIPP-Lesezeichen legt die Liste (Kurzformat) in die Zwischenablage. Beim Öffnen oder Zurückkehren zur Seite zeigt das Dashboard sie mit den Änderungen an.
  var CLIP_KEY = 'dekr26_lastclip';
  function clipHash(t) { var h = 0, i; for (i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return String(h) + ':' + t.length; }
  function clipCheck() {
    try { if (localStorage.getItem('dekr26_clipoff') === '1') return; } catch (e) { return; }
    if (!allowed(Store.get(), 'd_plan') || !Store.isLoaded() || !$('impModal').hidden || document.visibilityState === 'hidden') return;
    if (!navigator.clipboard || !navigator.clipboard.readText) return;
    navigator.clipboard.readText().then(function (t) {
      if (!t || t.indexOf(SHORT_HEAD_CORE) !== 0) return;
      var h = clipHash(t), last = '';
      try { last = localStorage.getItem(CLIP_KEY) || ''; } catch (e) { last = ''; }
      if (h === last) return;
      try { localStorage.setItem(CLIP_KEY, h); } catch (e) { /* ignorieren */ }
      $('impText').value = t; imp.cols = []; $('impModal').hidden = false; renderImp();
      toast('Neue Liste aus MIPP gefunden: bitte die Änderungen prüfen');
    }).catch(function () { /* keine Berechtigung oder kein Fokus: dann manuell einfügen */ });
  }
  window.addEventListener('focus', function () { setTimeout(clipCheck, 300); });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') setTimeout(clipCheck, 300); });
  setTimeout(clipCheck, 4000);
  $('impClip').checked = (function () { try { return localStorage.getItem('dekr26_clipoff') !== '1'; } catch (e) { return true; } })();
  $('impClip').onchange = function () { try { localStorage.setItem('dekr26_clipoff', this.checked ? '0' : '1'); } catch (e) { /* ignorieren */ } };


  // ---------- QR-Codes ----------
  // Der Code enthält nur die ID (?q=...). Name, Funktion und Rechte lassen sich daher jederzeit ändern,
  // ohne dass ausgedruckte Codes ungültig werden.
  var PERM_LABELS = [['report', 'Beipack melden (bereit/Problem)'], ['order', 'Podest bestellen'], ['kisten', 'Kisten je KR eintragen (K1/K2/K5/Flach)'].concat([]),
    ['podest', 'Bestellungen bearbeiten'], ['solve', 'Probleme lösen'], ['status', 'Bereit/Nicht bereit setzen'],
    ['dash', 'Mobiles Dashboard'], ['ueber', 'Anfrage Überspielen'], ['hall27', 'KR aus Halle 27 anzeigen']].concat(Account.DPERMS);
  var PRESETS = [
    ['standard', 'Standard (melden + bestellen)', '', { report: 1, order: 1 }],
    ['kisten', 'Kisten K1/K2/K5/Flach eintragen', '', { report: 1, kisten: 1 }],
    ['podest', 'Podest-Empfänger', 'Podest-Empfänger', { podest: 1, order: 1 }],
    ['elektriker', 'Elektriker', 'Elektriker', { report: 1, status: 1 }],
    ['ueber', 'Anfrage Überspielen', '', { report: 1, ueber: 1 }],
    ['mobil', 'Mobiles Dashboard (Push)', 'Dashboard mobil', { dash: 1 }],
    ['leitstand', 'Leitstand (Dashboard bearbeiten)', 'Leitstand', { dash: 1, dashEdit: 1 }],
    ['alles', 'Alle Rechte', '', { report: 1, order: 1, podest: 1, solve: 1, status: 1, dash: 1, ueber: 1, kisten: 1, hall27: 1, dashEdit: 1 }]
  ];
  function permsOf(q) { return q.perms && Object.keys(q.perms).length ? q.perms : { report: 1, order: 1 }; }
  // n/f/p sind nur ein Rückfall, falls das Handy die QR-Daten nicht aus der Datenbank laden kann
  // Der QR-Code führt zur Anmeldeseite mit diesem Profil (?p=ID). Der Anmelde-Code der Geräte-Freigabe (k) wird mitgegeben.
  function scanUrl(q) {
    var u = new URL('index.html', location.href);
    u.searchParams.set('p', q.id);
    var k = (Store.get().settings || {}).regcode;   // Zugangscode für neue Geräte: Anfrage geht dann automatisch raus
    if (k) u.searchParams.set('k', k);
    return u.href;
  }
  // Zustand des Anmeldecodes eines Accounts für die Admin-Karte
  // Genutzte Geräte eines Accounts: vorgesehen sind ein PC und ein Handy
  function devLines(q) {
    if (q.guest) return '<div class="no-print acct-line">👤 Gast (anonym, ohne Code)</div>';
    var d = q.dev || {};
    return '<div class="no-print acct-devs">' + ['pc', 'mobile'].map(function (sl) {
      var x = d[sl];
      return '<div class="acct-dev"><span>' + (sl === 'pc' ? '🖥 PC' : '📱 Handy') + ': ' + (x ? '<b>' + esc(x.label || 'Gerät') + '</b> · seit ' + new Date(x.t || 0).toLocaleDateString('de-DE') : '<i>frei</i>') + '</span>' +
        (x ? ' <button class="btn-sm btn-warn" data-devrm="' + esc(q.id) + '|' + sl + '">Zurücksetzen</button>' : '') + '</div>';
    }).join('') + '</div>';
  }
  function acctLine(q) {
    if (q.guest) return '';
    var nc = Account.newCodes()[q.id];
    if (!Account.usable(q)) return '⚠ noch kein Code';
    if (q.codeInit) return '🔑 Startcode' + (nc ? ': <b>' + esc(nc) + '</b> (nur jetzt sichtbar)' : ' vergeben, wartet auf den eigenen Code');
    return '🔑 eigener Code gesetzt';
  }
  function presetOptions(sel) {
    return PRESETS.map(function (p) { return '<option value="' + p[0] + '"' + (p[0] === sel ? ' selected' : '') + '>' + esc(p[1]) + '</option>'; }).join('');
  }
  function renderQr(state) {
    var list = Object.keys(state.qrs).map(function (id) {
      var q = state.qrs[id]; q.id = id; return q;
    }).sort(function (a, b) { return a.t - b.t; });
    $('qrWarn').hidden = Store.remote;
    $('qrHint').textContent = list.length ? '' : 'Noch keine QR-Codes. Name eintragen, Vorlage wählen und „Hinzufügen" klicken.';
    $('qrGrid').innerHTML = list.map(function (q) {
      var qr = qrcode(0, 'M'), pm = permsOf(q);
      qr.addData(scanUrl(q));
      qr.make();
      return '<div class="card qr-card" data-id="' + esc(q.id) + '">' +
        '<h3 class="print-only">' + esc(q.name) + '</h3>' +
        (q.func ? '<div class="print-only">' + esc(q.func) + '</div>' : '') +
        '<input class="no-print" data-f="name" value="' + esc(q.name) + '" maxlength="40" placeholder="Name">' +
        '<input class="no-print" data-f="func" value="' + esc(q.func || '') + '" maxlength="40" placeholder="Funktion">' +
        '<select class="no-print" data-preset><option value="">Vorlage anwenden …</option>' + presetOptions('') + '</select>' +
        '<div class="perms no-print">' + PERM_LABELS.map(function (p) {
          return '<label><input type="checkbox" data-perm="' + p[0] + '"' + (pm[p[0]] ? ' checked' : '') + '>' + esc(p[1]) + '</label>';
        }).join('') + '</div>' +
        (q.guest ? '' : qr.createSvgTag(4, 2)) +
        '<div class="no-print acct-line">' + acctLine(q) + (q.guest ? '' : ' <button class="btn-sm" data-gencode="' + esc(q.id) + '">' + (Account.usable(q) ? 'Neuen Startcode erzeugen' : 'Startcode erzeugen') + '</button>') + (q.guest ? '' : ' <span class="own-code"><input data-codein inputmode="numeric" maxlength="10" size="10" placeholder="eigener Startcode" autocomplete="off"> <button class="btn-sm" data-setcode="' + esc(q.id) + '">Setzen</button></span>') + '</div>' +
        devLines(q) +
        '<div class="no-print qr-links">' + (q.guest ? '' : '<a href="' + esc(scanUrl(q)) + '" target="_blank" rel="noopener">Seite am PC testen ↗</a> ' +
        '<button class="btn-sm" data-card="' + esc(q.id) + '">Karte drucken</button> ') +
        '<button class="btn-sm btn-warn" data-del="' + esc(q.id) + '">Löschen</button></div></div>';
    }).join('');
    renderPodestEdit(state);
  }
  // Einzelne Karte mit Gestaltung drucken (Name, Funktion, QR-Code, Rechte)
  var CARD_DO = { report: 'Beipack melden', status: 'Bereit setzen', order: 'Podest bestellen', podest: 'Bestellungen bearbeiten',
    solve: 'Probleme lösen', dash: 'Mobiles Dashboard', ueber: 'Anfrage Überspielen' };
  function cardHtml(q) {
    var qr = qrcode(0, 'M'), pm = permsOf(q);
    qr.addData(scanUrl(q));
    qr.make();
    var dos = Object.keys(CARD_DO).filter(function (k) { return pm[k]; }).map(function (k) { return '<li>' + esc(CARD_DO[k]) + '</li>'; }).join('');
    return '<div class="pcard' + ($('cardDark').checked ? '' : ' light') + '">' +
      '<svg class="pc-frame" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true"><polygon points="1,1 88,1 99,12 99,139 12,139 1,128" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>' +
      '<div class="pc-top"><b>DEUKRO26</b><span>BEIPACK-ABHOLUNG</span></div>' +
      '<div class="pc-hz"></div>' +
      '<div class="pc-name">' + esc(q.name) + '</div>' +
      (q.func ? '<div class="pc-func">' + esc(q.func) + '</div>' : '<div class="pc-func">&nbsp;</div>') +
      '<div class="pc-qr">' + qr.createSvgTag(4, 2) + '</div>' +
      '<div class="pc-scan">&#9654; MIT DER HANDY-KAMERA SCANNEN</div>' +
      (Account.newCodes()[q.id] && q.codeInit ? '<div class="pc-code">STARTCODE <b>' + esc(Account.newCodes()[q.id]) + '</b></div>' : '') +
      (dos ? '<ul class="pc-do">' + dos + '</ul>' : '') +
      '<div class="pc-bar"></div>' +
      '<div class="pc-foot"><span>ID-' + esc(String(q.id || '').slice(-6).toUpperCase()) + '</span><span>' + esc(location.host) + '</span></div>' +
      '<i class="pc-c c1"></i><i class="pc-c c2"></i><i class="pc-c c3"></i><i class="pc-c c4"></i></div>';
  }
  var cardId = '', cardKind = 'acc';
  function showCard(id) {
    var q = Store.get().qrs[id];
    if (!q) return;
    cardId = id; cardKind = 'acc';
    $('cardBox').innerHTML = cardHtml(Object.assign({ id: id }, q));
    $('cardModal').hidden = false;
    $('cardDarkRow').hidden = false;
    $('cardHint').textContent = 'Im Druckdialog „Hintergrundgrafiken“ einschalten. Die Karte wird 105 mm breit (A6) gedruckt, bei A6-Papier füllt sie die Seite, bei A4 steht sie oben mittig.';
  }
  // Druckbare Karte eines Status-QR: dieselbe Kachel wie im Mehrfach-Druckbogen (sqrTileHtml),
  // nur einzeln – 100×100 mm, rundum Rand für den Tacker, kaum Text (nur die ID).
  function showSqrCard(id) {
    var q = Store.get().sqr[id];
    if (!q) return;
    cardId = id; cardKind = 'sqr';
    $('cardBox').innerHTML = sqrTileHtml(Object.assign({ id: id }, q));
    $('cardModal').hidden = false;
    $('cardDarkRow').hidden = true;
    $('cardHint').textContent = 'Im Druckdialog „Hintergrundgrafiken“ einschalten. Die Karte wird 100×100 mm gedruckt – passend auf die Holzplatte.';
  }
  $('qrGrid').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-card]');
    if (b) showCard(b.dataset.card);
  });
  $('cardDark').onchange = function () { if (!cardId) return; if (cardKind === 'sqr') showSqrCard(cardId); else showCard(cardId); };
  $('cardClose').onclick = function () { $('cardModal').hidden = true; };
  $('cardPrint').onclick = function () {
    document.body.classList.add('print-card');
    var done = function () { document.body.classList.remove('print-card'); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    window.print();
    setTimeout(done, 60000);
  };
  $('qrOpen').onclick = function () { $('qrModal').hidden = false; renderQr(Store.get()); };
  $('qrClose').onclick = function () { $('qrModal').hidden = true; };
  $('qrPrint').onclick = function () {
    document.body.classList.add('print-qr');
    window.print();
    document.body.classList.remove('print-qr');
  };
  $('qrPreset').innerHTML = presetOptions('standard');
  $('qrForm').onsubmit = function (e) {
    e.preventDefault();
    var name = $('qrName').value.trim();
    if (!name) return;
    var pre = PRESETS.filter(function (p) { return p[0] === $('qrPreset').value; })[0];
    var func = $('qrFunc').value.trim() || pre[2];
    var id = Util.uid(), code = Account.gen();
    Store.setQr(id, { name: name, func: func, t: Date.now(), perms: Object.assign({}, pre[3]) }).then(function () {
      return Account.setStartCode(id, code);
    }).then(function () {
      Account.rememberCode(id, code);
      toast('Account angelegt, Startcode: ' + code);
      renderQr(Store.get());
    }).catch(function () { toast('Speichern fehlgeschlagen'); });
    $('qrName').value = ''; $('qrFunc').value = '';
  };
  $('qrGrid').onclick = function (e) {
    var b = e.target.closest('button[data-del]');
    if (b && confirm('Account löschen? Seine Geräte verlieren den Zugang.')) { Account.remove(Store.get(), b.dataset.del).catch(function () { toast('Löschen fehlgeschlagen'); }); return; }
    var dr = e.target.closest('button[data-devrm]');
    if (dr) {
      var pr = dr.dataset.devrm.split('|');
      Util.armTap(dr, function () { Account.removeDevice(Store.get(), pr[0], pr[1]).catch(function () { toast('Zurücksetzen fehlgeschlagen'); }); });
      return;
    }
    var sc = e.target.closest('button[data-setcode]');
    if (sc) {
      var inp = sc.parentNode.querySelector('input[data-codein]'), sid = sc.dataset.setcode;
      Account.setCustomStartCode(Store.get(), sid, inp.value).then(function (code) {
        Account.rememberCode(sid, code);
        toast('Startcode gesetzt: ' + code);
        renderQr(Store.get());
      }).catch(function (x) { toast((x && x.message) || 'Speichern fehlgeschlagen'); });
      return;
    }
    var g = e.target.closest('button[data-gencode]');
    if (g) {
      var q = Store.get().qrs[g.dataset.gencode];
      if (q && Account.usable(q) && !confirm('Neuen Startcode erzeugen? Der bisherige Code gilt dann nicht mehr. Die Person legt beim nächsten Anmelden einen neuen eigenen Code fest.')) return;
      var code = Account.gen();
      Account.setStartCode(g.dataset.gencode, code).then(function () {
        Account.rememberCode(g.dataset.gencode, code);
        toast('Neuer Startcode: ' + code);
        renderQr(Store.get());
      }).catch(function () { toast('Speichern fehlgeschlagen'); });
    }
  };
  // Codes für alle Accounts ohne Code erzeugen (einmalig anzeigen)
  $('qrCodesAll').onclick = function () {
    var st = Store.get(), todo = Object.keys(st.qrs).filter(function (id) { return !Account.usable(st.qrs[id]); });
    if (!todo.length) { toast('Alle Accounts haben schon einen Code'); return; }
    Promise.all(todo.map(function (id) {
      var code = Account.gen();
      return Account.setStartCode(id, code).then(function () { Account.rememberCode(id, code); return st.qrs[id].name + ': ' + code; });
    })).then(function (lines) {
      renderQr(Store.get());
      window.alert('Startcodes (nur jetzt sichtbar, auch auf den Karten beim Drucken):\n\n' + lines.join('\n'));
    }).catch(function () { toast('Speichern fehlgeschlagen'); });
  };
  $('qrGrid').onchange = function (e) {
    var card = e.target.closest('.qr-card');
    var q = card && Store.get().qrs[card.dataset.id];
    if (!q) return;
    var upd = { name: q.name, func: q.func || '', t: q.t, perms: permsOf(q) };   // Code-Prüfwert und Einstellungen bleiben unberührt (updateQr mischt)
    var t = e.target;
    if (t.matches('input[data-f]')) {
      upd[t.dataset.f] = t.value.trim();
    } else if (t.matches('input[data-perm]')) {
      upd.perms = {};
      Array.prototype.forEach.call(card.querySelectorAll('input[data-perm]'), function (c) { if (c.checked) upd.perms[c.dataset.perm] = 1; });
    } else if (t.matches('select[data-preset]')) {
      var pre = PRESETS.filter(function (p) { return p[0] === t.value; })[0];
      if (!pre) return;
      upd.perms = Object.assign({}, pre[3]);
      if (pre[2]) upd.func = pre[2];
    } else {
      return;
    }
    if (!upd.name) { toast('Name darf nicht leer sein'); renderQr(Store.get()); return; }
    if (!Object.keys(upd.perms).length) { toast('Mindestens eine Funktion auswählen'); renderQr(Store.get()); return; }
    Store.updateQr(card.dataset.id, upd).catch(function () { toast('Speichern fehlgeschlagen'); });
  };

  // Podest-Auswahl für die Handys (Vorgabe aus js/config.js, bis hier etwas gespeichert wird)
  function podestList(state) {
    return Object.keys(state.podests).map(function (id) { var p = state.podests[id]; return { id: id, name: p.name, t: p.t }; })
      .sort(function (a, b) { return a.t - b.t; });
  }
  function renderPodestEdit(state) {
    var list = podestList(state), defs = (window.DEKR_CONFIG || {}).podests || [];
    var chips = list.length ? list.map(function (p) { return { id: p.id, name: p.name }; }) : defs.map(function (n) { return { id: '', name: n }; });
    $('pdEdit').innerHTML = chips.map(function (p) {
      return '<span class="chip">' + esc(p.name) + '<button data-pdel="' + esc(p.id) + '" data-pname="' + esc(p.name) + '" title="Entfernen">×</button></span>';
    }).join('') || '<span class="empty">Keine Auswahl – nur Texteingabe am Handy.</span>';
  }
  // Beim ersten Ändern wird die Vorgabe in die Datenbank übernommen
  function seedPodests() {
    var st = Store.get();
    if (podestList(st).length) return [];
    return ((window.DEKR_CONFIG || {}).podests || []).map(function (n, i) { return Store.setPodest('d' + i, { name: n, t: i }); });
  }
  $('pdAdd').onclick = function () {
    var name = $('pdName').value.trim();
    if (!name) return;
    var jobs = seedPodests();
    jobs.push(Store.setPodest(Util.uid(), { name: name, t: Date.now() }));
    Promise.all(jobs).catch(function () { toast('Speichern fehlgeschlagen'); });
    $('pdName').value = '';
  };
  // Ersetzt die gespeicherte Auswahl durch die Standardliste aus js/config.js
  $('pdReset').onclick = function () {
    if (!window.confirm('Podest-Auswahl auf die Standardliste zurücksetzen? Die bisherige Liste wird ersetzt.')) return;
    var st = Store.get().podests, defs = (window.DEKR_CONFIG || {}).podests || [];
    var jobs = Object.keys(st).map(function (id) { return Store.setPodest(id, null); });
    defs.forEach(function (n, i) { jobs.push(Store.setPodest('d' + i, { name: n, t: i })); });
    Promise.all(jobs).then(function () { toast('Standardliste geladen'); }).catch(function () { toast('Speichern fehlgeschlagen'); });
  };
  $('pdEdit').onclick = function (e) {
    var b = e.target.closest('button[data-pname]');
    if (!b) return;
    var jobs = seedPodests();
    Promise.all(jobs).then(function () {
      var st = Store.get().podests;
      var id = Object.keys(st).filter(function (k) { return st[k].name === b.dataset.pname; })[0];
      return id ? Store.setPodest(id, null) : null;
    }).catch(function () { toast('Speichern fehlgeschlagen'); });
  };
  Store.subscribe(function (state) {
    var typing = document.activeElement && $('qrGrid').contains(document.activeElement);
    if (!$('qrModal').hidden && !typing) renderQr(state);
  });

  // ---------- Admin: Anmeldung und Geräte-Freigabe (nur mit authApiKey) ----------
  // Gerätebeschreibung aus Browser-Kennung und (falls vorhanden) Modellangabe
  function uaText(ua, x) {
    ua = String(ua || '');
    var os = '', m;
    if ((m = /Android ([\d.]+)/.exec(ua))) os = 'Android ' + m[1];
    else if ((m = /(?:iPhone|CPU) OS ([\d_]+)/.exec(ua)) && /iPhone|iPad/.test(ua)) os = (/iPad/.test(ua) ? 'iPadOS ' : 'iOS ') + m[1].replace(/_/g, '.');
    else if (/Windows NT/.test(ua)) os = 'Windows';
    else if (/Mac OS X/.test(ua)) os = 'macOS';
    else if (/Linux/.test(ua)) os = 'Linux';
    var br = '';
    if ((m = /Edg\/([\d]+)/.exec(ua))) br = 'Edge ' + m[1];
    else if ((m = /Firefox\/([\d]+)/.exec(ua))) br = 'Firefox ' + m[1];
    else if ((m = /(?:Chrome|CriOS)\/([\d]+)/.exec(ua))) br = 'Chrome ' + m[1];
    else if ((m = /Version\/([\d]+).*Safari/.exec(ua))) br = 'Safari ' + m[1];
    // Chrome meldet in der Kennung nur noch eine feste Android-Version; die echte steht in den Geräteangaben
    if (x && x.os) os = x.os.replace(/(\d+(?:\.\d+)?)(?:\.0)*$/, '$1');
    var model = x && x.model ? x.model : /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : '';
    return [model, os, br].filter(Boolean).join(' · ');
  }
  function doLogin(mail, pw, errEl) {
    errEl.textContent = '';
    var oldUid = '';
    Auth.login(mail.value.trim(), pw.value).then(function (old) {
      oldUid = old;
      pw.value = '';
      return Store.reconnect();
    }).then(function () {
      // Die Anfrage des Geräts vor der Admin-Anmeldung ist überflüssig
      if (oldUid) Store.setDevice(oldUid, null).catch(function () { /* nicht schlimm */ });
      applyRoleUi();
      renderAdmin();
    }).catch(function (e) {
      errEl.textContent = 'Anmeldung fehlgeschlagen' + (e && e.message ? ' (' + e.message + ')' : '');
    });
  }
  $('lockLogin').onsubmit = function (e) { e.preventDefault(); doLogin($('lockMail'), $('lockPw'), $('lockErr')); };
  $('admLogin').onsubmit = function (e) { e.preventDefault(); doLogin($('admMail'), $('admPw'), $('admErr')); };
  var pendingDev = 0;
  function loadDevices() {
    if (!Auth.isAdmin()) return;
    Store.devices().then(function (d) {
      var ids = Object.keys(d).sort(function (a, b) { return (d[a].ok === true) - (d[b].ok === true) || d[b].t - d[a].t; });
      pendingDev = ids.filter(function (id) { return d[id].ok !== true; }).length;
      $('admOpen').textContent = 'Admin' + (pendingDev ? ' (' + pendingDev + ')' : '');
      $('devList').innerHTML = ids.length ? ids.map(function (id) {
        var x = d[id], ok = x.ok === true;
        return '<div class="item' + (ok ? ' ok' : '') + '"><b>' + esc(x.n || 'Unbenannt') + ' · Code ' + esc(id.slice(-6).toUpperCase()) + '</b>' +
          '<span class="meta"><b>' + esc(uaText(x.ua, x) || 'Unbekanntes Gerät') + '</b></span>' +
          '<span class="meta">Bildschirm ' + esc(x.scr || '–') + ' · Sprache ' + esc(x.lang || '–') + ' · Zeitzone ' + esc(x.tz || '–') + '</span>' +
          '<span class="meta">angemeldet ' + new Date(x.t).toLocaleString('de-DE') + (ok ? ' · freigegeben' + (x.by ? ' von ' + esc(x.by) : '') : ' · wartet auf Freigabe') + '</span>' +
          '<span class="acts">' + (ok ? '' : '<button class="btn-sm btn-ok" data-dev="' + esc(id) + '" data-act="ok">Freigeben</button>') +
          '<button class="btn-sm btn-warn" data-dev="' + esc(id) + '" data-act="del">' + (ok ? 'Sperren' : 'Ablehnen') + '</button></span></div>';
      }).join('') : '<div class="empty">Keine Geräte.</div>';
    }).catch(function () { /* keine Berechtigung oder offline */ });
  }
  $('devList').onclick = function (e) {
    var b = e.target.closest('button[data-dev]');
    if (!b) return;
    Store.devices().then(function (d) {
      var x = d[b.dataset.dev] || {};
      return Store.setDevice(b.dataset.dev, b.dataset.act === 'ok' ? Object.assign({}, x, { ok: true, by: Util.getName(), at: Date.now() }) : null);
    }).then(loadDevices).catch(function () { toast('Fehlgeschlagen (Admin angemeldet?)'); });
  };
  function renderAdmin() {
    var adm = Auth.isAdmin();
    $('admLogin').hidden = adm;
    $('admBody').hidden = !adm;
    $('admWho').textContent = adm ? 'Angemeldet als ' + Auth.email() : '';
    if (adm) {
      loadDevices();
      var rc = (Store.get().settings || {}).regcode || '';
      if (document.activeElement !== $('codeIn')) $('codeIn').value = rc;
      $('hideShr').checked = localStorage.getItem('dekr26_hide_shr') === '1'; $('hide27').checked = localStorage.getItem('dekr26_hide_27') === '1';
      $('hideKompl').checked = localStorage.getItem('dekr26_hide_kompl') === '1'; $('hideMasch').checked = localStorage.getItem('dekr26_hide_masch') === '1';
      if (!$('ctyRoot').firstChild) CtyEdit.mount($('ctyRoot')); else CtyEdit.refresh($('ctyRoot'));
      $('codeInfo').textContent = rc ? 'Aktiver Code: ' + rc + ' (steckt in neu erzeugten QR-Links)' : 'Kein Code: Jedes Gerät, das die Seite öffnet, kann eine Anfrage senden.';
    }
  }
  // Anmelde-Code für neue Geräte (Regeln prüfen ihn serverseitig)
  function saveCode(v) {
    Store.setSetting('regcode', v || null).then(function () { renderAdmin(); toast(v ? 'Code gespeichert' : 'Code entfernt'); })
      .catch(function () { toast('Speichern fehlgeschlagen (Regeln mit Code-Prüfung veröffentlicht?)'); });
  }
  $('codeSave').onclick = function () { saveCode($('codeIn').value.trim().replace(/[^A-Za-z0-9_-]/g, '')); };
  $('codeRand').onclick = function () {
    var v = '', chars = 'abcdefghjkmnpqrstuvwxyz23456789';
    for (var i = 0; i < 8; i++) v += chars.charAt(Math.floor(Math.random() * chars.length));
    $('codeIn').value = v; saveCode(v);
  };
  $('codeOff').onclick = function () { $('codeIn').value = ''; saveCode(''); };
  $('devClear').onclick = function () {
    Store.devices().then(function (d) {
      var ids = Object.keys(d).filter(function (id) { return d[id].ok !== true; });
      if (!ids.length) { toast('Keine wartenden Geräte'); return null; }
      if (!confirm(ids.length + ' wartende Geräte ablehnen?')) return null;
      return Store.clearDevices(ids).then(loadDevices);
    }).catch(function () { toast('Fehlgeschlagen (Admin angemeldet?)'); });
  };
  // Ansichtsfilter des Admins: nur die Anzeige, importiert und gespeichert wird weiter alles
  var HIDE_LS = { hideShr: 'dekr26_hide_shr', hide27: 'dekr26_hide_27', hideKompl: 'dekr26_hide_kompl', hideMasch: 'dekr26_hide_masch' };
  Object.keys(HIDE_LS).forEach(function (id) {
    $(id).onchange = function () { try { localStorage.setItem(HIDE_LS[id], this.checked ? '1' : '0'); } catch (e) { /* ignorieren */ } Store.refresh(); };
  });
  // Datenbereinigung: KR mit Halle/Herkunft, die es heute gar nicht (mehr) gibt (z.B. alte Reste vor der heutigen Hallen-Logik)
  function orphanTasks() {
    var ownIds = Halls.all.map(function (h) { return h.id; }), fromOk = [DELIVERED_HALL, HALL27];
    var tasks = Store.get().tasksAll;
    return Object.keys(tasks).map(function (id) { var t = tasks[id]; t.id = id; return t; })
      .filter(function (t) { return t && t.kr && ((t.hall && ownIds.indexOf(t.hall) < 0) || (t.from && fromOk.indexOf(t.from) < 0)); })
      .sort(function (a, b) { return (a.week + a.day) < (b.week + b.day) ? -1 : 1; });
  }
  function renderOrphans(list) {
    var root = $('orphList');
    if (!list) { root.innerHTML = ''; return; }
    if (!list.length) { root.innerHTML = '<div class="empty">Keine verwaisten Einträge gefunden.</div>'; return; }
    root.innerHTML = '<div class="empty">' + list.length + ' gefunden:</div><table class="imp"><tr><th>KR</th><th>Woche/Tag</th><th>Halle/Herkunft</th><th>Lieferumfang</th><th></th></tr>' +
      list.map(function (t) {
        return '<tr><td><b>' + esc(t.kr) + '</b></td><td>' + esc(dayText(t.week, t.day)) + '</td><td>' + esc(t.hall || t.from || '–') +
          (t.pos ? ' ' + esc(t.pos) : '') + '</td><td>' + esc(t.scope || '–') + '</td><td><button type="button" class="btn-sm btn-warn" data-orphdel="' + esc(t.id) + '">Löschen</button></td></tr>';
      }).join('') + '</table><div class="qr-add" style="margin-top:8px"><button type="button" class="btn-sm btn-warn" id="orphDelAll">Alle ' + list.length + ' löschen</button></div>';
  }
  var orphCache = [];
  $('orphScan').onclick = function () { orphCache = orphanTasks(); renderOrphans(orphCache); };
  $('orphList').addEventListener('click', function (e) {
    var b = e.target.closest('[data-orphdel]');
    if (b) {
      Store.batch([{ coll: 'tasks', id: b.dataset.orphdel, val: null }]).then(function () {
        orphCache = orphCache.filter(function (t) { return t.id !== b.dataset.orphdel; });
        renderOrphans(orphCache); toast('Gelöscht');
      }).catch(function () { toast('Löschen fehlgeschlagen'); });
      return;
    }
    if (e.target.id === 'orphDelAll') {
      if (!orphCache.length || !confirm(orphCache.length + ' Einträge wirklich löschen?')) return;
      Store.batch(orphCache.map(function (t) { return { coll: 'tasks', id: t.id, val: null }; })).then(function () {
        orphCache = []; renderOrphans(orphCache); toast('Gelöscht');
      }).catch(function () { toast('Löschen fehlgeschlagen'); });
    }
  });
  // Vom MIPP-Import als "nicht mehr in der Liste" markierte KR (t.missingAt, siehe js/mipp.js) – zum Prüfen/Löschen, nicht automatisch entfernt
  function missingTasks() {
    var tasks = Store.get().tasksAll;
    return Object.keys(tasks).map(function (id) { var t = tasks[id]; t.id = id; return t; })
      .filter(function (t) { return t && t.kr && t.missingAt; })
      .sort(function (a, b) { return b.missingAt - a.missingAt; });
  }
  function renderMissing(list) {
    var root = $('missList');
    if (!list) { root.innerHTML = ''; return; }
    if (!list.length) { root.innerHTML = '<div class="empty">Keine gemeldeten KR.</div>'; return; }
    root.innerHTML = '<div class="empty">' + list.length + ' gefunden:</div><table class="imp"><tr><th>KR</th><th>Woche/Tag</th><th>Halle/Herkunft</th><th>Lieferumfang</th><th></th></tr>' +
      list.map(function (t) {
        return '<tr><td><b>' + esc(t.kr) + '</b></td><td>' + esc(dayText(t.week, t.day)) + '</td><td>' + esc(t.pos ? Halls.label(t.hall, t.pos) : t.from ? 'aus Halle ' + t.from : '–') +
          '</td><td>' + esc(t.scope || '–') + '</td><td><button type="button" class="btn-sm" data-missok="' + esc(t.id) + '" title="Meldung aufheben, KR bleibt">Ignorieren</button> <button type="button" class="btn-sm btn-warn" data-missdel="' + esc(t.id) + '">Löschen</button></td></tr>';
      }).join('') + '</table><div class="qr-add" style="margin-top:8px"><button type="button" class="btn-sm btn-warn" id="missDelAll">Alle ' + list.length + ' löschen</button></div>';
  }
  var missCache = [];
  $('missScan').onclick = function () { missCache = missingTasks(); renderMissing(missCache); };
  $('missList').addEventListener('click', function (e) {
    var del = e.target.closest('[data-missdel]'), ok = e.target.closest('[data-missok]');
    if (del) {
      Store.batch([{ coll: 'tasks', id: del.dataset.missdel, val: null }]).then(function () {
        missCache = missCache.filter(function (t) { return t.id !== del.dataset.missdel; });
        renderMissing(missCache); toast('Gelöscht');
      }).catch(function () { toast('Löschen fehlgeschlagen'); });
      return;
    }
    if (ok) {
      var id = ok.dataset.missok, t = Object.assign({}, Store.get().tasksAll[id]);
      delete t.missingAt;
      Store.batch([{ coll: 'tasks', id: id, val: t }]).then(function () {
        missCache = missCache.filter(function (x) { return x.id !== id; });
        renderMissing(missCache); toast('Meldung aufgehoben');
      }).catch(function () { toast('Fehlgeschlagen'); });
      return;
    }
    if (e.target.id === 'missDelAll') {
      if (!missCache.length || !confirm(missCache.length + ' Einträge wirklich löschen?')) return;
      Store.batch(missCache.map(function (t) { return { coll: 'tasks', id: t.id, val: null }; })).then(function () {
        missCache = []; renderMissing(missCache); toast('Gelöscht');
      }).catch(function () { toast('Löschen fehlgeschlagen'); });
    }
  });
  // Datei-Übertragung zwischen 2 PCs über getrennte Netze (z.B. SAP-PC -> DEUKRO -> XSCS-PC via Lesezeichen)
  $('xscsSave').onclick = function () {
    var t = $('xscsText').value;
    if (!t.trim()) { toast('Nichts zum Speichern'); return; }
    Store.setSetting('xscsTransfer', { text: t, at: Date.now(), by: Util.getName() || '' }).then(function () {
      $('xscsInfo').textContent = 'Gespeichert ' + new Date().toLocaleTimeString();
      toast('Gespeichert');
    }).catch(function () { toast('Speichern fehlgeschlagen'); });
  };
  $('xscsOpen').onclick = function (e) {
    e.preventDefault();
    window.open('https://scs.xendra.ai', 'xscsWin', 'width=1200,height=800,noopener');
  };
  $('admOpen').onclick = function () { $('admModal').hidden = false; renderAdmin(); };
  $('admClose').onclick = function () { $('admModal').hidden = true; };
  // Komplette Daten als Datei herunterladen (Sicherung)
  $('admBackup').onclick = function () {
    var blob = new Blob([JSON.stringify(Store.get(), null, 2)], { type: 'application/json' });
    var link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'deukro26-sicherung-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(function () { URL.revokeObjectURL(link.href); }, 2000);
  };
  $('admLogout').onclick = function () { Auth.logout(); location.reload(); };
  // Alles auf Anfang: Accounts, Codes, Gäste, Geräte-Anmeldungen (Platz PC/Handy) und Chats löschen. Aufgaben und Einstellungen bleiben.
  $('admReset').onclick = function () {
    if (!confirm('ALLE Accounts, Codes, Gäste, Geräte-Anmeldungen und Chats löschen? Alle müssen sich danach neu anmelden.')) return;
    if (!confirm('Wirklich alles zurücksetzen? Das lässt sich nicht rückgängig machen.')) return;
    var st = Store.get(), ops = [];
    Object.keys(st.qrs).forEach(function (id) { ops.push({ coll: 'qrs', id: id, val: null }); });
    Object.keys(st.logins || {}).forEach(function (h) { ops.push({ coll: 'logins', id: h, val: null }); });
    Object.keys(st.msgs).forEach(function (id) { if (st.msgs[id].type === 'chat') ops.push({ coll: 'msgs', id: id, val: null }); });
    (Store.remote ? Store.devices() : Promise.resolve({})).then(function (d) {
      Object.keys(d || {}).forEach(function (u) { ops.push({ coll: 'devices', id: u, val: null }); });
      return Store.batch(ops);
    }).then(function () {
      Account.logout();
      toast('Alles zurückgesetzt');
      setTimeout(function () { location.reload(); }, 900);
    }).catch(function () { toast('Zurücksetzen fehlgeschlagen'); });
  };
  if (Store.secure) {
    $('admOpen').hidden = false;
    $('lockCode').textContent = Auth.code();
    setInterval(function () { if (Auth.isAdmin()) loadDevices(); }, 10000);
    Store.subscribe(function () {
      $('lockModal').hidden = !Store.isLocked();
      $('lockCode').textContent = Auth.code();
      $('lockReq').hidden = Store.isRequested();
      $('lockWait').hidden = !Store.isRequested();
    });
    // Anmelden mit dem eigenen Code (ohne Freigabe): das Gerät trägt sich über den Code selbst ein
    $('lockAcct').onsubmit = function (e) {
      e.preventDefault();
      $('lockAcctErr').textContent = '';
      Account.claim(Store.get(), $('lockAcctCode').value, $('lockAcctZg').value.trim() || '').then(function () { location.reload(); })
        .catch(function (x) { $('lockAcctErr').textContent = (x && x.message) || 'Anmeldung fehlgeschlagen.'; });
    };

    // Freigabe anfragen erst auf Tippen (nicht automatisch), mit Zugangscode falls vorhanden
    $('lockReq').onsubmit = function (e) {
      e.preventDefault();
      $('lockReqErr').textContent = '';
      Store.requestAccess($('lockCodeIn').value).catch(function (err) {
        $('lockReqErr').textContent = err && err.message === 'code' ? 'Zugangscode falsch oder fehlt.' : 'Keine Verbindung – bitte erneut versuchen.';
      });
    };
    // Das Gerät trägt sich mit dem gemerkten Namen zur Freigabe ein
    Store.setDeviceLabel('Dashboard ' + Util.getName());
  }

  // Ton an/aus (im Browser gemerkt)
  function soundLabel() { $('soundBtn').textContent = Sound.label(); }
  window.DEKR_NTFY = function () {
    return [{ label: 'Beipack fertig, Probleme, Überspielen, MIPP-Import', sub: '' }, { label: 'Neue Podest-Bestellungen', sub: 'podest' }];
  };
  $('soundBtn').onclick = function () { Sound.panel(); };
  document.addEventListener('dekr-sound', soundLabel);
  soundLabel();

  // Nur der Admin ändert Layout und QR-Codes (die Datenbank-Regeln erzwingen es; hier werden die Knöpfe ausgeblendet)
  function applyRoleUi() {
    var adm = !Store.secure || Auth.isAdmin();
    $('editToggle').hidden = !adm;
    $('qrOpen').hidden = !adm;
  }
  applyRoleUi();

  // Alte Einträge werden einmal pro Sitzung aufgeräumt (nur Admin): Nachrichten > 14 Tage, erledigte Bestellungen und
  // gelöste Probleme > 30 Tage, KR-Einträge von Wochen, die mehr als 8 Wochen zurückliegen. Hält die Datenmenge klein.
  var pruned = false;
  function pruneOld(state) {
    if (pruned || Store.isLocked() || (Store.secure && !Auth.isAdmin())) return;
    if (!Object.keys(state.tasks).length && !Object.keys(state.msgs).length) return;
    pruned = true;
    var now = Date.now(), day = 864e5, ops = [], cutoff = Util.addWeeks(WEEK, -8);
    // Chat-Nachrichten gehören zum Profil und bleiben 180 Tage, alle anderen Meldungen 14 Tage
    Object.keys(state.msgs).forEach(function (id) { if (now - state.msgs[id].t > (state.msgs[id].type === 'chat' ? 180 : 14) * day) ops.push({ coll: 'msgs', id: id, val: null }); });
    Object.keys(state.orders).forEach(function (id) {
      var o = state.orders[id];
      if (o.status === 'erledigt' && now - (o.statusAt || o.t) > 30 * day) ops.push({ coll: 'orders', id: id, val: null });
    });
    Object.keys(state.problems).forEach(function (id) {
      var p = state.problems[id];
      if (p.status !== 'offen' && now - (p.solvedAt || p.t) > 30 * day) ops.push({ coll: 'problems', id: id, val: null });
    });
    Object.keys(state.tasks).forEach(function (id) { if (state.tasks[id].week < cutoff) ops.push({ coll: 'tasks', id: id, val: null }); });
    if (ops.length) Store.batch(ops).catch(function () { /* nächstes Mal */ });
  }
  // MIPP-Lesezeichen: nimmt den gelesenen Listentext entgegen und öffnet damit den Import (gespeichert wird erst mit „Importieren")
  function mippOriginOk(origin) {
    var extra = (window.DEKR_CONFIG && window.DEKR_CONFIG.mippOrigins) || [];
    if (extra.indexOf(origin) >= 0) return true;
    try { var u = new URL(origin); return u.protocol === 'https:' && /(^|\.)krones-group\.com$/.test(u.hostname); } catch (e) { return false; }
  }
  window.addEventListener('message', function (e) {
    var d = e.data;
    if (!window.opener || e.source !== window.opener || !mippOriginOk(e.origin)) return;
    if (!d || d.t !== 'dekr-mipp' || typeof d.text !== 'string' || d.text.length > 3000000) return;
    $('impText').value = d.text; imp.cols = [];
    $('impModal').hidden = false;
    renderImp();
    toast('Liste aus MIPP übernommen – bitte prüfen und importieren');
  });
  if (window.opener && /[?&]mipp=/.test(location.search)) {
    try { window.opener.postMessage({ t: 'dekr-ready' }, '*'); } catch (e) { /* ignorieren */ }
  }

  // ================= Rail (linke Navigation) + Kalender =================
  var MODE_KEY = 'dekr26_mode';
  function appEl() { return document.querySelector('.app'); }
  function setMode(m) {
    var app = appEl();
    app.classList.toggle('mode-cal', m === 'cal');
    app.classList.toggle('mode-map', m === 'map');
    $('calSec').hidden = m !== 'cal' && !(window.Win98 && Win98.active());   // im 98-Design ist der Kalender ein eigenes Fenster
    try { localStorage.setItem(MODE_KEY, m); } catch (e) { /* ignorieren */ }
    Array.prototype.forEach.call(document.querySelectorAll('.r-it[data-r]'), function (b) {
      b.classList.toggle('on', b.dataset.r === m || (m === 'map' && b.dataset.r === 'map') || (m === 'board' && b.dataset.r === 'board'));
    });
    if (m === 'cal') Cal.render(Store.get());
  }
  function restoreMode() {
    var m = 'board';
    try { m = localStorage.getItem(MODE_KEY) || 'board'; } catch (e) { /* ignorieren */ }
    if (m !== 'board' && m !== 'cal' && m !== 'map') m = 'board';
    if (m !== 'board') setMode(m);
  }
  $('rail').addEventListener('click', function (e) {
    var b = e.target.closest('.r-it');
    if (!b) return;
    if (b.dataset.r) {
      if (window.Win98 && Win98.active()) {   // 98-Design: eigenes Fenster öffnen/fokussieren statt Vollbild-Modus
        Win98.openOrFocus(b.dataset.r === 'cal' ? 'calSec' : b.dataset.r === 'map' ? 'colMap' : 'colWeek');
        return;
      }
      setMode(b.dataset.r); return;
    }
    if (b.dataset.t) {                       // Komm-Bereiche: Brett zeigen + passenden Tab öffnen
      if (window.Win98 && Win98.active()) Win98.openOrFocus('colMsgs'); else setMode('board');
      tab = b.dataset.t;
      renderTabs();
      syncRail();
      return;
    }
    if (b.dataset.x === 'accounts' && !$('qrOpen').hidden) $('qrOpen').click();
    if (b.dataset.x === 'admin' && !$('admOpen').hidden) $('admOpen').click();
  });
  function syncRail() {
    var map = { msgs: 'cMsg', chats: 'cChat', orders: 'cOrd', ueber: 'cUeb', probs: 'cProb' };
    Object.keys(map).forEach(function (k) {
      var el = document.querySelector('[data-rc="' + k + '"]');
      var src = $(map[k]);
      if (!el || !src) return;
      el.textContent = src.textContent;
      el.hidden = !src.textContent;
    });
    var tabOn = tab, boardLike = !appEl().classList.contains('mode-cal') && !appEl().classList.contains('mode-map');
    Array.prototype.forEach.call(document.querySelectorAll('.r-it[data-t]'), function (b) {
      b.classList.toggle('on', boardLike && b.dataset.t === tabOn);
    });
    Array.prototype.forEach.call(document.querySelectorAll('.r-it[data-r]'), function (b) {
      b.classList.toggle('on', b.dataset.r === (appEl().classList.contains('mode-cal') ? 'cal' : appEl().classList.contains('mode-map') ? 'map' : 'board'));
    });
    var adm = Account.isAdmin();   // wie die Knöpfe oben (data-p="admin"): nur für den Admin
    if ($('railAdm')) $('railAdm').hidden = !adm || $('admOpen').hidden;
    if ($('railAcc')) $('railAcc').hidden = !adm || $('qrOpen').hidden;
  }
  document.querySelector('.tabs').addEventListener('click', function () { setTimeout(syncRail, 0); });

  // ---------- Kalender ----------
  var calTab = 'week';
  function calMonthActive() {
    var in98 = window.Win98 && Win98.active();
    return calTab === 'month' && (in98 ? $('calSec').classList.contains('active') : appEl().classList.contains('mode-cal'));
  }
  function calRows(all) {                 // gefilterte Tasks (core.viewTasks beachtet Schrumpftunnel/H27-Schalter), gruppiert nach Woche/Tag
    var out = {};
    all.forEach(function (t) {
      var wk = out[t.week] = out[t.week] || {};
      (wk[t.day] = wk[t.day] || []).push(t);
    });
    Object.keys(out).forEach(function (w) {
      Object.keys(out[w]).forEach(function (d) {
        out[w][d].sort(function (a, b) { return (a.kr + '').localeCompare(b.kr + '') || (a.pos + '').localeCompare(b.pos + ''); });
      });
    });
    return out;
  }
  function blkHtml(t, isProb) {
    var kk = (+t.k2 ? 'K2×' + t.k2 + ' ' : '') + (+t.k5 ? 'K5×' + t.k5 : '');
    var cls = t.closed || t.done ? 'done' : '';
    if (isProb) cls = 'warn';
    var meta = t.pos ? esc(Halls.label(t.hall, t.pos)) : t.from ? 'aus Halle ' + esc(t.from) : '';
    return '<div class="cblk ' + cls + '" data-kr="' + esc(t.kr) + '" data-id="' + esc(t.id) + '" title="KR ' + esc(t.kr) + ' · ' + (t.done ? 'bereit' : t.closed ? 'abgeschlossen' : 'offen') + (kk ? ' · ' + kk : '') + '">' +
      '<span>' + esc(t.kr) + (kk ? ' <span class="kk">' + kk + '</span>' : '') + '</span>' +
      (meta ? '<small>' + meta + '</small>' : '') + '</div>';
  }
  function heatHtml(counts) {
    var max = Math.max.apply(null, counts.concat([0])), n = counts.reduce(function (a, b) { return a + b; }, 0);
    if (!n) return '<div class="cheat">' + '<i></i>'.repeat(5) + '</div>';
    return '<div class="cheat">' + counts.map(function (c) {
      var l = !c ? '' : c === max ? 'l3' : c >= max * 0.55 ? 'l2' : 'l1';
      return '<i class="' + l + '"' + (c ? ' title="' + c + ' KR"' : '') + '></i>';
    }).join('') + '</div>';
  }
  var Cal = {
    render: function (state) {
      if (!$('calSec') || $('calSec').hidden) return;
      // state.tasks = Ansichtsliste (Admin-Schalter Schrumpftunnel / Halle 27 wirken auch hier)
      var all = Object.keys(state.tasks || {}).map(function (id) { return Object.assign({ id: id }, state.tasks[id]); });
      if (!all.length) { $('calWeek').innerHTML = ''; $('calMonth').innerHTML = '<div class="empty">Noch keine KR geplant.</div>'; return; }
      var rows = calRows(all);
      if (calTab === 'week') this.renderWeek(rows); else this.renderMonth(rows, all);
    },
    renderWeek: function (rows) {
      var wk = rows[viewWeek] || {}, counts = [], cells = [];
      var tot = 0, done = 0, k2 = 0, k5 = 0;
      for (var d = 1; d <= 7; d++) {
        var wknd = d > 5, ts = wknd ? [] : (wk[d] || []);
        counts.push(ts.length);
        ts.forEach(function (t) { tot++; if (t.done || t.closed) done++; k2 += +t.k2 || 0; k5 += +t.k5 || 0; });
        var isToday = viewWeek === WEEK && !wknd && d === Util.todayIdx();
        // voller Platz: die Spalte streckt sich über die Höhe — alle Einträge zeigen, Limit nur bei sehr vielen
        var maxShow = 14;
        var shown = ts.slice(0, maxShow), more = ts.length - shown.length;
        var body = '';
        if (!ts.length) body += '<div class="empty">–</div>';
        shown.forEach(function (t) { body += blkHtml(t, !!openProb[t.kr]); });
        if (more > 0) body += '<div class="cmore">+' + more + ' weitere</div>';
        cells.push('<div class="cdy' + (wknd ? (d === 6 ? ' sat' : ' sun') : '') + (isToday ? ' today' : '') + '">' +
          '<h5><span class="wdy">' + (wknd ? ['Samstag', 'Sonntag'][d - 6] : Util.DAYS[d]).slice(0, 2).toUpperCase() + '</span> ' + Util.dayDate(viewWeek, d) +
          (isToday ? ' · heute' : '') + '<small>' + (ts.length || '') + '</small></h5>' + body + heatHtml(wknd ? [] : counts.slice()) + '</div>');
      }
      $('calWeek').innerHTML = cells.join('');
      $('calTitle').textContent = 'KW ' + viewWeek.split('-W')[1] + (viewWeek === WEEK ? '' : ' · ' + viewWeek.split('-W')[0]);
      $('calRange').textContent = 'Mo ' + Util.dayDate(viewWeek, 1) + ' — So ' + Util.dayDate(viewWeek, 7);
      $('calSum').textContent = tot ? tot + ' KR · ' + done + ' fertig' + ((k2 || k5) ? ' · K2 ' + k2 + ' · K5 ' + k5 : '') : 'keine KR';
      $('calWeek').hidden = false; $('calMonth').hidden = true;
    },
    renderMonth: function (rows, all) {
      var mon = Util.mondayOf(viewWeek);
      var y = mon.getFullYear(), mo = mon.getMonth();
      var first = new Date(y, mo, 1), last = new Date(y, mo + 1, 0);
      var startW = Util.isoWeek(first), endW = Util.isoWeek(last);
      var wKeys = [], wk = startW;
      while (true) { wKeys.push(wk); if (wk === endW) break; wk = Util.addWeeks(wk, 1); }
      var TODAY = Util.isoWeek(), TDAY = Util.todayIdx();
      var html = '', tot = 0;
      wKeys.forEach(function (wKey) {
        var wkRows = rows[wKey] || {};
        var cnt = 0; Object.keys(wkRows).forEach(function (d) { cnt += wkRows[d].length; });
        html += '<div class="cmowk"><b>' + wKey.split('-W')[1] + '</b> ' + cnt + ' KR</div>';
        for (var d = 1; d <= 7; d++) {
          var date = new Date(Util.mondayOf(wKey)); date.setDate(date.getDate() + d - 1);
          var out = date.getMonth() !== mo;
          var ts = wkRows[d] || [];
          tot += ts.length;
          var hasProb = ts.some(function (t) { return openProb[t.kr]; });
          var allDone = ts.length > 0 && ts.every(function (t) { return t.done || t.closed; });
          var dot = hasProb ? 'rd' : allDone ? 'gr' : ts.length ? 'cy' : '';
          var isToday = wKey === TODAY && d === TDAY;
          html += '<div class="cmcell' + (out ? ' out' : '') + (isToday ? ' today' : '') + (ts.length ? ' has' : '') + '" data-wk="' + wKey + '" data-d="' + d + '">' +
            '<div class="num">' + date.getDate() + '</div>' +
            (ts.length ? '<div class="sum">' + ts.length + ' KR' + (hasProb ? ' · W!' : '') + '</div>' : '') +
            (dot ? '<div class="cmdots"><i class="' + dot + '"></i></div>' : '') + '</div>';
        }
      });
      $('calMonth').innerHTML = html;
      $('calTitle').textContent = mon.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
      $('calRange').textContent = 'KW ' + startW.split('-W')[1] + ' — KW ' + endW.split('-W')[1];
      $('calSum').textContent = tot ? tot + ' KR im Monat' : 'keine KR im Monat';
      $('calWeek').hidden = true; $('calMonth').hidden = false;
    }
  };
  Array.prototype.forEach.call(document.querySelectorAll('.cal-tab'), function (b) {
    b.onclick = function () {
      calTab = b.dataset.ct;
      Array.prototype.forEach.call(document.querySelectorAll('.cal-tab'), function (x) { x.classList.toggle('on', x === b); });
      // Anzeige strikt trennen: Woche zeigt nur Woche, Monat nur Monat
      $('calWeek').hidden = calTab !== 'week';
      $('calMonth').hidden = calTab !== 'month';
      Cal.render(Store.get());
    };
  });
  $('calBody').addEventListener('click', function (e) {
    var cell = e.target.closest('.cmcell[data-wk]');
    if (cell && calTab === 'month' && !cell.classList.contains('out')) {
      viewWeek = cell.dataset.wk; sel = null; weekLabel();
      Array.prototype.forEach.call(document.querySelectorAll('.cal-tab'), function (x) { x.classList.toggle('on', x.dataset.ct === 'week'); });
      calTab = 'week';
      Cal.render(Store.get());
      return;
    }
    var blk = e.target.closest('.cblk[data-kr]');
    if (blk) {                       // KRT-BLOCK -> zurück ins Brett, gefiltert auf diese KR
      if (window.Win98 && Win98.active()) Win98.openOrFocus('colWeek'); else setMode('board');
      allMode = true;                // „Alle KR“ mit sichtbarem Suchfeld: der Filter übersteht Live-Updates
      krFilter = $('krFilter').value = blk.dataset.kr;
      var ct = Store.get().tasks[blk.dataset.id];
      if (ct && ct.pos) {
        hallIdx = Math.max(0, Halls.all.findIndex(function (h) { return h.id === ct.hall; }));
        sel = { hall: ct.hall, pos: ct.pos };
      } else sel = ct ? { id: blk.dataset.id } : null;
      render(Store.get());
    }
  });
  var modeRestored = false;
  function restoreModeOnce() {
    if (modeRestored) return;
    modeRestored = true;
    restoreMode();
    syncRail();
  }
  // ================= Ende Rail/Kalender =================

  // Schnittstelle für die Befehlszeile im Terminal-Design (js/term.js)
  window.Dash = {
    can: function (p) { return allowed(Store.get(), p); },
    week: function () { return viewWeek; },
    setWeek: function (w) { viewWeek = w; sel = null; allMode = false; weekLabel(); render(Store.get()); },
    hall: function () { return Halls.all[hallIdx]; },
    setHall: function (id) { hallIdx = Math.max(0, Halls.all.findIndex(function (h) { return h.id === id; })); sel = null; render(Store.get()); },
    // Eintrag in Liste und Karte markieren: springt in seine Woche und Halle und klappt den Tag auf
    select: function (id) {
      var t = Store.get().tasks[id];
      if (!t) return;
      viewWeek = t.week; allMode = false; weekLabel();
      dayPrefs.open[dayKey(t.day)] = 1; dayPrefs.hidden[t.day] = 0; saveDayPrefs();
      if (t.pos) { hallIdx = Math.max(0, Halls.all.findIndex(function (h) { return h.id === t.hall; })); sel = { hall: t.hall, pos: t.pos }; } else sel = { id: id };
      render(Store.get());
    },
    search: function (q) { setMode('board'); allMode = !!q; krFilter = $('krFilter').value = q; sel = null; render(Store.get()); },
    setStatus: setTaskStatus,
    mode: setMode
  };

  Store.subscribe(pruneOld);

  Store.subscribe(function (state) { render(state); syncRail(); restoreModeOnce(); });
  Store.start();
})();
