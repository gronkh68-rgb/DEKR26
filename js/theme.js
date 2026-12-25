// Designs: Cyberpunk und schlicht. Umschalter (Auswahl im Browser gespeichert) und Klick-Effekt
(function () {
  'use strict';
  var link = document.getElementById('cpCss'), w98link = document.getElementById('w98Css'), termLink = document.getElementById('termCss');
  var THEMES = ['cp', '98', 'term', 'plain'], NAMES = { cp: 'Design: Cyber', '98': 'Design: 98', term: 'Design: Terminal', plain: 'Design: Schlicht' };
  var KEY = 'dekr-theme';
  function flag(k) { try { return localStorage.getItem(k) === '1'; } catch (e) { return false; } }
  function setFlag(k, v) { try { localStorage.setItem(k, v ? '1' : '0'); } catch (e) { /* nur für diese Sitzung */ } }
  function get() { try { var v = localStorage.getItem(KEY); return THEMES.indexOf(v) >= 0 ? v : 'cp'; } catch (e) { return 'cp'; } }
  // Farben: Hauptfarbe (Akzent) und Nebenfarbe, als Vorlage oder frei gewählt (im Browser gemerkt). Nur im Cyber-Design wählbar –
  // 98 hat sein eigenes festes Farbschema (siehe css/win98.css :root), keine Auswahl, passt zum Desktop-Charakter.
  var CKEY = 'dekr-colors';
  var PRESETS = [
    ['gelb', 'Gelb · Cyan', '#fcee09', '#00f0ff'], ['cyan', 'Cyan · Magenta', '#00f0ff', '#ff2a9d'], ['magenta', 'Magenta · Cyan', '#ff2a9d', '#00f0ff'],
    ['gruen', 'Grün · Violett', '#39ff14', '#b14bff'], ['orange', 'Orange · Blau', '#ff7a1a', '#3ea0ff'], ['violett', 'Violett · Cyan', '#b14bff', '#00f0ff'],
    ['rot', 'Rot · Gelb', '#ff2a55', '#fcee09'], ['offrot', 'Off-Rot (Spiel-HUD)', '#ff4d3a', '#ff9a8a'], ['eier', 'Eierschale (Upgrade-Menü)', '#e9e2c8', '#b9b196']
  ];
  function rgbOf(hex) {
    var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '');
    return m ? parseInt(m[1], 16) + ',' + parseInt(m[2], 16) + ',' + parseInt(m[3], 16) : '252,238,9';
  }
  function getColors() {
    try { var c = JSON.parse(localStorage.getItem(CKEY)); if (c && /^#[0-9a-f]{6}$/i.test(c.a) && /^#[0-9a-f]{6}$/i.test(c.b)) return c; } catch (e) { /* Standard */ }
    return { a: PRESETS[0][2], b: PRESETS[0][3] };
  }
  function applyColors(t) {
    var st = document.documentElement.style, names = ['--accent', '--acc-rgb', '--cyan', '--cy-rgb'];
    if (t !== 'cp') { names.forEach(function (n) { st.removeProperty(n); }); return; }
    var c = getColors();
    st.setProperty('--accent', c.a); st.setProperty('--acc-rgb', rgbOf(c.a)); st.setProperty('--cyan', c.b); st.setProperty('--cy-rgb', rgbOf(c.b));
  }
  function apply(t) {
    if (link) link.disabled = (t !== 'cp');
    if (w98link) w98link.disabled = (t !== '98');
    if (termLink) termLink.disabled = (t !== 'term');
    document.documentElement.setAttribute('data-theme', t);
    applyColors(t);
    document.documentElement.classList.toggle('fx-low', !!flag('dekr-fxlow'));
    document.documentElement.classList.toggle('lens-on', t === 'cp' && !!flag('dekr-lens'));
    var cb = document.getElementById('cpColor');
    if (cb) cb.hidden = (t !== 'cp');
    var pn = document.getElementById('cpColorPanel');
    if (pn && t === 'plain') pn.hidden = true;
    if (window.Win98) Win98.setActive(t === '98');
    document.dispatchEvent(new Event('dekr-theme'));   // js/term.js zeigt oder versteckt die Befehlszeile
  }
  apply(get());
  document.addEventListener('DOMContentLoaded', function () {
    var host = document.querySelector('.top') || document.querySelector('.sub') || document.body;
    var b = document.createElement('button');
    b.id = 'cpTheme';
    b.type = "button"; b.className = "btn-sm";
    b.title = 'Design umschalten';
    function label() { b.textContent = NAMES[get()]; }
    label();
    function set(t) {
      try { localStorage.setItem(KEY, t); } catch (e) { /* ohne Speicher nur für diese Sitzung */ }
      apply(t); label();
    }
    b.onclick = function () { set(THEMES[(THEMES.indexOf(get()) + 1) % THEMES.length]); };
    window.DekrTheme = { set: set, get: get };
    host.appendChild(b);
    // Farb-Auswahl (bei Cyber und 98 sichtbar, je mit eigener Vorlagenliste)
    var cb = document.createElement('button');
    cb.id = 'cpColor'; cb.type = 'button'; cb.className = 'btn-sm'; cb.textContent = 'Farben'; cb.title = 'Farben des Designs wählen';
    cb.hidden = get() !== 'cp';
    host.appendChild(cb);
    var pn = document.createElement('div');
    pn.id = 'cpColorPanel'; pn.hidden = true;
    function renderPanel() {
      pn.innerHTML = '<div class="cc-title">Farben</div><div class="cc-grid">' + PRESETS.map(function (p) {
        return '<button type="button" class="cc-sw" data-a="' + p[2] + '" data-b="' + p[3] + '" title="' + p[1] + '"><i style="background:' + p[2] + '"></i><i style="background:' + p[3] + '"></i><span>' + p[1] + '</span></button>';
      }).join('') + '</div><div class="cc-own"><label>Hauptfarbe <input type="color" id="ccA"></label><label>Nebenfarbe <input type="color" id="ccB"></label></div>' +
        '<label class="cc-chk"><input type="checkbox" id="ccLens"> Linseneffekt (Farbsäume, leichte Wölbung)</label>' +
        '<label class="cc-chk"><input type="checkbox" id="ccFx"> Weniger Effekte (ruhiger, für schwache Geräte)</label>' +
        '<button type="button" class="cc-reset" id="ccReset">Zurücksetzen</button>';
    }
    document.body.appendChild(pn);
    function save(a, b) {
      try { localStorage.setItem(CKEY, JSON.stringify({ a: a, b: b })); } catch (e) { /* nur für diese Sitzung */ }
      applyColors(get()); sync();
    }
    function sync() {
      renderPanel();
      var c = getColors();
      pn.querySelector('#ccA').value = c.a; pn.querySelector('#ccB').value = c.b;
      var cl = pn.querySelector('#ccLens'), cf = pn.querySelector('#ccFx');
      if (cl) cl.checked = flag('dekr-lens'); if (cf) cf.checked = flag('dekr-fxlow');
    }
    cb.onclick = function () { sync(); pn.hidden = !pn.hidden; };
    pn.addEventListener('click', function (e) {
      var sw = e.target.closest('.cc-sw');
      if (sw) { save(sw.dataset.a, sw.dataset.b); return; }
      if (e.target.id === 'ccReset') { var p0 = PRESETS[0]; save(p0[2], p0[3]); }
    });
    pn.addEventListener('input', function (e) {
      if (e.target.id === 'ccLens') { setFlag('dekr-lens', e.target.checked); apply(get()); }
      if (e.target.id === 'ccFx') { setFlag('dekr-fxlow', e.target.checked); apply(get()); }
      if (e.target.id === 'ccA' || e.target.id === 'ccB') save(pn.querySelector('#ccA').value, pn.querySelector('#ccB').value);
    });
    document.addEventListener('pointerdown', function (e) {
      if (!pn.hidden && !pn.contains(e.target) && e.target !== cb) pn.hidden = true;
    }, true);
    if (window.Win98) Win98.setActive(get() === '98');
  });
  document.addEventListener('pointerdown', function (e) {
    if (get() === 'plain' || get() === 'term') return;
    var el = e.target.closest ? e.target.closest('button') : null;
    if (!el || el.disabled) return;
    var r = el.getBoundingClientRect();
    var s = document.createElement('span');
    s.className = 'rip';
    s.style.left = (e.clientX - r.left) + 'px';
    s.style.top = (e.clientY - r.top) + 'px';
    el.appendChild(s);
    setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 600);
  }, true);

  // ---- Gimmicks (nur bei aktivem CP-Design) ----
  function on() { return get() === 'cp' && !flag('dekr-fxlow'); }
  function $(id) { return document.getElementById(id); }

  // 2: Scramble-Text für neue Meldungen
  var CH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&@$';
  function scramble(node) {
    var txt = node.nodeValue, n = txt.length, step = 0, steps = 14;
    if (!n) return;
    var t = setInterval(function () {
      step++;
      var keep = Math.floor(n * step / steps), out = '';
      for (var i = 0; i < n; i++) out += (i < keep || txt[i] === ' ') ? txt[i] : CH[Math.floor(Math.random() * CH.length)];
      node.nodeValue = out;
      if (step >= steps) { clearInterval(t); node.nodeValue = txt; }
    }, 40);
  }
  function watchMsgs() {
    var box = $('msgs');
    if (!box) return;
    var first = true;
    new MutationObserver(function () {
      if (first) { first = false; return; }
      if (!on()) return;
      var fresh = box.querySelectorAll('.msg.fresh:not([data-sc])');
      Array.prototype.forEach.call(fresh, function (m) {
        m.setAttribute('data-sc', '1');
        var n = m.firstChild;
        if (n && n.nodeType === 3) scramble(n);
      });
    }).observe(box, { childList: true, subtree: true });
    first = false;
  }

  // 3: Zähler zählen hoch
  function countUp(el) {
    if (!el) return;
    var last = '';
    var busy = false;
    new MutationObserver(function () {
      if (busy) return;
      var txt = el.textContent;
      if (txt === last) return;
      var m = /^(\d+)\/(\d+)(.*)$/.exec(txt);
      var old = /^(\d+)\//.exec(last);
      last = txt;
      if (!m || !on()) return;
      var from = old ? +old[1] : 0, to = +m[1];
      if (from === to) return;
      var t0 = Date.now();
      busy = true;
      var iv = setInterval(function () {
        var k = Math.min(1, (Date.now() - t0) / 450);
        el.textContent = Math.round(from + (to - from) * k) + '/' + m[2] + m[3];
        if (k >= 1) { clearInterval(iv); busy = false; last = el.textContent; }
      }, 30);
    }).observe(el, { childList: true, characterData: true, subtree: true });
  }

  // 4: Alarm-Modus bei offenen Problemen
  function alertMode() {
    var top = document.querySelector('.top');
    var cp = $('cProb');
    if (!top || !cp) return;
    var band = document.createElement('div');
    band.id = 'cpAlert';
    band.hidden = true;
    top.parentNode.insertBefore(band, top.nextSibling);
    function upd() {
      var n = parseInt(cp.textContent, 10) || 0;
      var open = document.querySelectorAll('#msgs .msg.problem.pulse').length;
      var act = n > 0 || open > 0;
      document.body.classList.toggle('cp-alert', act);   // Seite färbt sich rot (in beiden Designs, stärker im CP-Design)
      band.hidden = !(act && on());
      band.textContent = '⚠ ALERT · ' + (n || open) + ' OFFENE' + ((n || open) === 1 ? 'S PROBLEM' : ' PROBLEME');
    }
    new MutationObserver(upd).observe(cp, { childList: true, characterData: true, subtree: true });
    if ($('msgs')) new MutationObserver(upd).observe($('msgs'), { childList: true, subtree: true });
    upd();
  }

  // 5: Sonar-Ping bei neu bereiten Positionen
  function pings() {
    var map = $('map');
    if (!map) return;
    var seen = null;
    function scan() {
      var now = {};
      Array.prototype.forEach.call(map.querySelectorAll('g[data-pos] > rect.done'), function (r) {
        var id = r.parentNode.getAttribute('data-pos');
        now[id] = r;
      });
      if (seen && on()) {
        Object.keys(now).forEach(function (id) {
          if (seen[id] || now[id].classList.contains('wave')) return;
          var r = now[id], svg = r.ownerSVGElement;
          if (!svg) return;
          var cx = +r.getAttribute('x') + +r.getAttribute('width') / 2, cy = +r.getAttribute('y') + +r.getAttribute('height') / 2;
          for (var k = 0; k < 3; k++) {
            var c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            c.setAttribute('cx', cx); c.setAttribute('cy', cy); c.setAttribute('r', 10);
            c.setAttribute('class', 'cp-ping');
            c.style.animationDelay = (k * 0.35) + 's';
            svg.appendChild(c);
            (function (n) { setTimeout(function () { if (n.parentNode) n.parentNode.removeChild(n); }, 2200); })(c);
          }
        });
      }
      seen = now;
    }
    new MutationObserver(scan).observe(map, { childList: true, subtree: true });
    scan();
  }

  // 6: Statusleiste unten
  function statusBar() {
    if (!$('week-list')) return;
    var bar = document.createElement('div');
    bar.id = 'cpBar';
    document.body.appendChild(bar);
    document.body.classList.add('cp-sb');
    var sync = new Date();
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function upd() {
      var S = window.Store, st = S && S.get ? S.get() : null;
      var mode = $('mode') ? $('mode').textContent.trim() : '';
      var off = (S && S.isOffline && S.isOffline()) || navigator.onLine === false;
      var open = st ? Object.keys(st.problems || {}).filter(function (k) { return st.problems[k].status === 'offen'; }).length : 0;
      var ord = st ? Object.keys(st.orders || {}).filter(function (k) { return st.orders[k].status === 'offen'; }).length : 0;
      var stale = !off && S && S.remote && S.beatAge && S.beatAge() > 120000;   // B14: kein Lebenszeichen seit >2 min
      bar.innerHTML = '<span class="' + (off ? 'bad' : 'good') + '">● ' + (off ? 'OFFLINE' : 'ONLINE') + '</span>' +
        '<span>' + (mode || '—') + '</span><span class="sync' + (stale ? ' bad' : '') + '" title="' + (stale ? 'Kein Stream-Lebenszeichen seit über 2 Minuten' : 'Letztes Zeichen des Live-Streams') + '">SYNC ' + pad(sync.getHours()) + ':' + pad(sync.getMinutes()) + ':' + pad(sync.getSeconds()) + (stale ? ' (prüfe …)' : '') + '</span>' +
        '<span>OFFENE PROBLEME ' + open + '</span><span>OFFENE BESTELLUNGEN ' + ord + '</span><span class="sp"></span><span>DEUKRO26 // NIGHT CITY EDITION</span>';
    }
    if (window.Store && Store.subscribe) Store.subscribe(function () { sync = new Date(); upd(); });
    window.addEventListener('online', upd); window.addEventListener('offline', upd);
    upd();
  }

  // 7: Glitch beim Hallenwechsel, 8/9: Scan-Linie und HUD-Ecken
  function hud() {
    var sw = $('hallSwitch'), map = $('map');
    if (sw) sw.addEventListener('click', function (e) {
      if (!on() || !e.target.closest('button')) return;
      [map, $('hallName')].forEach(function (el) {
        if (!el) return;
        el.classList.remove('cp-glitch');
        void el.offsetWidth;
        el.classList.add('cp-glitch');
        setTimeout(function () { el.classList.remove('cp-glitch'); }, 500);
      });
    });
    if (!map || !map.parentNode) return;
    var par = map.parentNode;
    if (getComputedStyle(par).position === 'static') par.style.position = 'relative';
    var ov = document.createElement('div');
    ov.id = 'cpHud';
    ov.innerHTML = '<i class="scan"></i><b class="c1"></b><b class="c2"></b><b class="c3"></b><b class="c4"></b>';
    par.appendChild(ov);
    var last = '';
    function fit() {
      var v = map.offsetLeft + ',' + map.offsetTop + ',' + map.offsetWidth + ',' + map.offsetHeight;
      if (v === last) return;
      last = v;
      ov.style.left = map.offsetLeft + 'px'; ov.style.top = map.offsetTop + 'px';
      ov.style.width = map.offsetWidth + 'px'; ov.style.height = map.offsetHeight + 'px';
    }
    fit();
    // Größe und Lage prüfen: Layout kann sich ohne Größenänderung verschieben (Alarm-Band, Schriften, Zoom)
    if (window.ResizeObserver) { var ro = new ResizeObserver(fit); ro.observe(map); ro.observe(par); }
    window.addEventListener('resize', fit);
    setInterval(fit, 300);
  }

  // Bildschirmschoner nach 10 Minuten ohne Eingabe (Maus, Tastatur, Touch), endet bei Bewegung. Nur im Cyber-Design ohne „Weniger Effekte“.
  function screensaver() {
    var IDLE = 600000;
    try { var o = +localStorage.getItem('dekr-idle-ms'); if (o >= 1000) IDLE = o; } catch (e) { /* Standard */ }
    var timer = null, el = null, raf = 0, shownAt = 0, lastX = -1, lastY = -1, clockIv = null;
    function arm() { clearTimeout(timer); if (!el) timer = setTimeout(show, IDLE); }
    function show() {
      if (!on()) { arm(); return; }   // startet auch im Hintergrund-Tab, damit er beim Zurückkehren schon läuft
      var cs = getComputedStyle(document.documentElement), acc = (cs.getPropertyValue('--accent') || '#fcee09').trim(), cy = (cs.getPropertyValue('--cyan') || '#00f0ff').trim();
      el = document.createElement('div'); el.id = 'cpSaver'; shownAt = Date.now();
      el.innerHTML = '<canvas id="svCv"></canvas><div class="sv-haz top"></div><div class="sv-haz bot"></div><div class="sv-box" id="svBox"><div class="sv-st">STANDBY // KEINE AKTIVITÄT</div>' +
        '<div class="sv-time" id="svTime">00:00</div><div class="sv-date" id="svDate"></div><div class="sv-info" id="svInfo"></div></div>' +
        '<div class="sv-radar"><i></i></div><div class="sv-wake">BEWEGUNG ODER TASTE = AUFWACHEN</div>';
      document.body.appendChild(el);
      var cv = document.getElementById('svCv'), cx = cv.getContext('2d'), W, H, fs = 18, cols, drops, glyphs = 'アイウエオカキクケコ0123456789ABCDEF<>/\\|#$%'.split('');
      function size() { W = cv.width = window.innerWidth; H = cv.height = window.innerHeight; cols = Math.ceil(W / fs); drops = []; for (var c = 0; c < cols; c++) drops.push(Math.random() * -60); }
      size(); el._size = size; window.addEventListener('resize', size);
      function frame() {
        if (!el) return;
        cx.fillStyle = 'rgba(3,4,9,.10)'; cx.fillRect(0, 0, W, H); cx.font = fs + 'px "Share Tech Mono", monospace';
        for (var c = 0; c < cols; c++) {
          if (Math.random() < .55) { drops[c] += .35; continue; }
          cx.globalAlpha = .38; cx.fillStyle = c % 6 === 0 ? cy : acc; cx.fillText(glyphs[Math.floor(Math.random() * glyphs.length)], c * fs, drops[c] * fs); cx.globalAlpha = 1;
          if (drops[c] * fs > H && Math.random() > .98) drops[c] = Math.random() * -20; drops[c] += 1;
        }
        raf = requestAnimationFrame(frame);
      }
      frame();
      function tick() {
        var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
        document.getElementById('svTime').textContent = p(d.getHours()) + ':' + p(d.getMinutes()) + (d.getSeconds() % 2 ? '' : '');
        document.getElementById('svDate').textContent = ['SONNTAG', 'MONTAG', 'DIENSTAG', 'MITTWOCH', 'DONNERSTAG', 'FREITAG', 'SAMSTAG'][d.getDay()] + ' · ' + p(d.getDate()) + '.' + p(d.getMonth() + 1) + '.' + d.getFullYear();
        var S = window.Store ? Store.get() : null, info = '';
        if (S) {
          var pr = Object.keys(S.problems).filter(function (k) { return S.problems[k].status === 'offen'; }).length, W0 = Util.isoWeek(), td = Util.todayIdx();
          var today = Object.keys(S.tasks).map(function (k) { return S.tasks[k]; }).filter(function (x) { return x.week === W0 && x.day === td && !x.closed; });
          info = 'HEUTE ' + today.filter(function (x) { return x.done; }).length + '/' + today.length + ' BEREIT' + (pr ? ' · <b class="bad">⚠ ' + pr + ' OFFENES PROBLEM' + (pr > 1 ? 'E' : '') + '</b>' : '');
          el.classList.toggle('alert', pr > 0);
        }
        document.getElementById('svInfo').innerHTML = info;
        var b = document.getElementById('svBox'); if (b) { var m = (Date.now() / 1000) % 90; b.style.transform = 'translate(' + Math.round(Math.sin(m / 90 * 6.283) * 12) + 'vw,' + Math.round(Math.cos(m / 90 * 6.283 * 1.3) * 8) + 'vh)'; }
      }
      tick(); clockIv = setInterval(tick, 1000);
    }
    function hide() {
      if (!el) return;
      cancelAnimationFrame(raf); clearInterval(clockIv);
      var e = el; el = null; e.classList.add('out'); window.removeEventListener('resize', e._size);
      setTimeout(function () { if (e.parentNode) e.parentNode.removeChild(e); }, 380);
    }
    function activity(ev) {
      if (el) {
        if (Date.now() - shownAt < 700) return;   // Erschütterungen direkt nach dem Start ignorieren
        if (ev.type === 'pointermove' || ev.type === 'mousemove') {
          if (lastX < 0) { lastX = ev.clientX; lastY = ev.clientY; return; }
          if (Math.abs(ev.clientX - lastX) + Math.abs(ev.clientY - lastY) < 6) return;
        }
        lastX = -1; hide();
      } else { lastX = ev.clientX == null ? -1 : ev.clientX; lastY = ev.clientY == null ? -1 : ev.clientY; }
      arm();
    }
    ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'].forEach(function (n) { window.addEventListener(n, activity, { passive: true, capture: true }); });
    window.DekrSaver = { show: function () { clearTimeout(timer); show(); }, hide: hide };
    arm();
  }

  // 12: Überschriften entschlüsseln sich beim Laden
  function decodeTitles() {
    setTimeout(function () {
      if (!on()) return;
      Array.prototype.forEach.call(document.querySelectorAll('.top h1, #hallName, .col-title > span:first-child, .mobile h1'), function (el) {
        var n = el.firstChild; if (n && n.nodeType === 3 && n.nodeValue.trim()) scramble(n);
      });
    }, 350);
  }

  // 10: Meldungen (Toast) tippen sich wie ein eingehender Anruf zeichenweise ein
  function typedToast() {
    var el = $('toast'); if (!el || !window.MutationObserver) return;
    var mine = null, iv = null;
    new MutationObserver(function () {
      var txt = el.textContent;
      if (txt === mine || !txt || !on()) return;   // eigene Änderung oder nichts zu tippen
      clearInterval(iv); el.classList.add('typing');
      var i = 0; mine = ''; el.textContent = '';
      iv = setInterval(function () {
        mine = txt.slice(0, ++i); el.textContent = mine;
        if (i >= txt.length) { clearInterval(iv); el.classList.remove('typing'); }
      }, 22);
    }).observe(el, { childList: true, characterData: true, subtree: true });
  }

  // 4: Scanner – Strahl läuft zur gewählten Position, Hologramm-Label mit Linie zeigt die Daten
  var scanEl = null, scanTimer = null;
  function clearScan() { clearTimeout(scanTimer); if (scanEl && scanEl.parentNode) scanEl.parentNode.removeChild(scanEl); scanEl = null; }
  function scanner() {
    var map = $('map'); if (!map) return;
    map.addEventListener('click', function (e) {
      var g = e.target.closest('g[data-pos]');
      if (!g) { clearScan(); return; }
      var id = g.getAttribute('data-pos');
      setTimeout(function () { if (on()) scan(id); }, 40);
    });
    document.addEventListener('pointerdown', function (e) { if (scanEl && !e.target.closest('#map')) clearScan(); });
  }
  function scan(id) {
    clearScan();
    var mapEl = $('map'), rect = mapEl.querySelector('g[data-pos="' + id + '"] rect'); if (!rect) return;
    var r = rect.getBoundingClientRect(), mr = mapEl.getBoundingClientRect();
    var tasks = window.Store ? Store.get().tasks : {}, k1 = 0, k2 = 0, k5 = 0, kf = 0, krs = [], n = 0;
    Object.keys(tasks).forEach(function (t) { var x = tasks[t]; if (x.pos === id) { krs.push('KR ' + x.kr); k1 += +x.k1 || 0; k2 += +x.k2 || 0; k5 += +x.k5 || 0; kf += +x.kf || 0; n++; } });
    var line = document.querySelector('#detail .line > span:first-child');
    var info = (line ? line.textContent.replace(/\s+/g, ' ').trim() : '') || krs.join(', ') || id;
    var d = document.createElement('div'); d.id = 'scanFx'; d.setAttribute('aria-hidden', 'true');
    var cxp = r.left + r.width / 2, cyp = r.top + r.height / 2;
    var lw = 230, lx = cxp + 60 + lw > window.innerWidth - 8 ? cxp - 60 - lw : cxp + 60, ly = cyp - 70 < mr.top + 6 ? cyp + 36 : cyp - 70;
    var lcx = lx + (lx > cxp ? 0 : lw), lcy = ly + 22, dx = lcx - cxp, dy = lcy - cyp;
    d.innerHTML = '<i class="sf-beam" style="left:' + mr.left + 'px;width:' + mr.width + 'px;top:' + mr.top + 'px"></i>' +
      '<i class="sf-ring" style="left:' + cxp + 'px;top:' + cyp + 'px"></i>' +
      '<i class="sf-lead" style="left:' + cxp + 'px;top:' + cyp + 'px;width:' + Math.sqrt(dx * dx + dy * dy) + 'px;transform:rotate(' + Math.atan2(dy, dx) + 'rad)"></i>' +
      '<div class="sf-holo" style="left:' + lx + 'px;top:' + ly + 'px;width:' + lw + 'px"><b>' + Util.esc(info) + '</b>' +
      (n > 1 ? '<br>' + n + ' KR an dieser Position' : '') + ((k1 || k2 || k5 || kf) ? '<br>Kisten: ' + [k1 ? 'K1 ' + k1 : '', k2 ? 'K2 ' + k2 : '', k5 ? 'K5 ' + k5 : '', kf ? 'Flach ' + kf : ''].filter(Boolean).join(' · ') : '') + '</div>';
    document.body.appendChild(d); scanEl = d;
    var beam = d.querySelector('.sf-beam');
    if (beam.animate) beam.animate([{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(' + (cyp - mr.top) + 'px)', opacity: 1, offset: .85 }, { transform: 'translateY(' + (cyp - mr.top) + 'px)', opacity: 0 }], { duration: 650, easing: 'ease-out', fill: 'forwards' });
    scanTimer = setTimeout(clearScan, 5000);
  }

  // 1: Quickhack-Kreismenü (Rechtsklick oder langes Tippen auf eine Position)
  var radEl = null;
  function closeRadial() { if (radEl && radEl.parentNode) radEl.parentNode.removeChild(radEl); radEl = null; }
  function radial() {
    var map = $('map'); if (!map) return;
    function open(g, x, y) {
      if (!on()) return;
      g.dispatchEvent(new MouseEvent('click', { bubbles: true }));   // Position auswählen (zeigt die Details)
      setTimeout(function () {
        closeRadial(); clearScan();
        var det = $('detail'), t1 = det && (det.querySelector('button[data-act="toggle"]') || det.querySelector('button[data-act="reopen"]')), t2 = det && det.querySelector('button[data-act="close"]');
        var items = [
          { l: t1 ? t1.textContent.trim() : '–', f: t1 ? function () { t1.click(); } : null, p: t1 && t1.dataset.p },
          { l: 'Abschließen', f: t2 ? function () { t2.click(); } : null, p: 'd_close' },
          { l: 'Details', f: function () {} },
          { l: 'Chat', f: function () { var c = document.querySelector('[data-tab="chats"]'); if (c) c.click(); } }
        ];
        var w = document.createElement('div'); w.id = 'radialFx'; var cx0 = Math.max(90, Math.min(window.innerWidth - 90, x)), cy0 = Math.max(90, Math.min(window.innerHeight - 90, y));
        w.style.left = cx0 + 'px'; w.style.top = cy0 + 'px';
        w.innerHTML = '<u></u>' + items.map(function (it, i) {
          var dis = !it.f || (it.p && document.body.classList.contains('deny-' + it.p));
          return '<i class="rd rd' + i + (dis ? ' dis' : '') + '" data-i="' + i + '">' + Util.esc(it.l) + '</i>';
        }).join('');
        document.body.appendChild(w); radEl = w;
        setTimeout(function () { w.classList.add('open'); }, 10);
        w.addEventListener('click', function (ev) { var it = ev.target.closest('.rd'); if (!it || it.classList.contains('dis')) return; var a = items[+it.dataset.i]; closeRadial(); if (a.f) a.f(); });
      }, 60);
    }
    map.addEventListener('contextmenu', function (e) { var g = e.target.closest('g[data-pos]'); if (!g) return; e.preventDefault(); open(g, e.clientX, e.clientY); });
    var lp = null;   // langes Tippen
    map.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'touch') return;
      var g = e.target.closest('g[data-pos]'); if (!g) return;
      var x = e.clientX, y = e.clientY; clearTimeout(lp); lp = setTimeout(function () { open(g, x, y); }, 550);
    });
    ['pointerup', 'pointermove', 'pointercancel'].forEach(function (ev) { map.addEventListener(ev, function () { clearTimeout(lp); }); });
    document.addEventListener('pointerdown', function (e) { if (radEl && !e.target.closest('#radialFx')) closeRadial(); }, true);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeRadial(); });
  }

  // 11: Bedien-Töne (Hover, Klick, Bestätigen, Fehler) – ein/aus im Ton-Fenster
  function uiSounds() {
    var last = null;
    document.addEventListener('mouseover', function (e) {
      var b = e.target.closest && e.target.closest('button, .menu-btn, .chat-row'); if (!b || b === last) return; last = b;
      if (window.Sound && Sound.blip) Sound.blip('hover');
    });
    document.addEventListener('mouseout', function (e) { if (!e.relatedTarget || !e.relatedTarget.closest || e.relatedTarget.closest('button, .menu-btn, .chat-row') !== last) last = null; });
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button, .menu-btn, .chat-row'); if (!b || b.disabled || !window.Sound || !Sound.blip) return;
      Sound.blip(b.classList.contains('btn-ok') ? 'ok' : b.classList.contains('btn-warn') ? 'err' : 'click');
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    watchMsgs(); countUp($('hallStat')); alertMode(); pings(); statusBar(); hud(); decodeTitles(); typedToast(); scanner(); radial(); uiSounds(); screensaver();
  });

  // ---- Deukro-98-Fenstermanager: macht KR/Woche, Karte und Nachrichten zu echten, verschiebbaren
  // Fenstern (ziehen, minimieren, maximieren, Taskbar + Start-Menü + Desktop-Icons, Boot-Sequenz beim
  // Aktivieren), nur aktiv im 98-Design. Greift nur die drei immer vorhandenen Panels an (nie versteckte/
  // wechselnde wie den Kalender), ändert an ihrem Inhalt nichts – app.js rendert weiterhin in dieselben
  // inneren IDs (#week-list, #map, #msgs, …). Minimieren (_) und Schließen (X) sind zwei verschiedene
  // Zustände: minimiert bleibt in der Taskleiste (ausgegraut, Klick stellt wieder her), geschlossen
  // verschwindet aus der Taskleiste komplett und ist nur noch über das Desktop-Icon oder das Start-Menü
  // wieder zu öffnen – wie bei einem echten Desktop.
  window.Win98 = (function () {
    var DEFS = [
      { id: 'colWeek', sel: '#colWeek', title: 'KR / WOCHE.EXE' },
      { id: 'calSec', sel: '#calSec', title: 'KALENDER.EXE' },
      { id: 'colMap', sel: '.col.map-wrap', title: 'KARTE.EXE' },
      { id: 'colMsgs', sel: '#colMsgs', title: 'NACHRICHTEN.EXE' }
    ];
    var POSKEY = 'dekr-98-pos';
    var built = false, windows = [], Z_BASE = 100, clockIv = null, focusedId = null, bootTimer = null, ctxEl = null, bootWaitMo = null, railHome = null;
    function loadPos() { try { return JSON.parse(localStorage.getItem(POSKEY)) || {}; } catch (e) { return {}; } }
    function savePos(all) { try { localStorage.setItem(POSKEY, JSON.stringify(all)); } catch (e) { /* nur für diese Sitzung */ } }
    function persist(win) {
      var all = loadPos();
      all[win.def.id] = { x: parseInt(win.el.style.left, 10) || 0, y: parseInt(win.el.style.top, 10) || 0, w: win.el.offsetWidth, h: win.el.offsetHeight };
      savePos(all);
    }
    function defaultRect(i) {
      var vw = window.innerWidth, vh = window.innerHeight;
      return { x: Math.max(8, 10 + i * 26), y: Math.max(8, 64 + i * 22), w: Math.min(440, vw - 20), h: Math.min(480, vh - 130) };
    }
    function findWin(id) { for (var i = 0; i < windows.length; i++) if (windows[i].def.id === id) return windows[i]; return null; }
    function bringFront(win) {
      // Reihenfolge neu durchnummerieren statt endlos hochzuzählen: Fenster bleiben immer unter Taskleiste und Dialogen (css/win98.css)
      windows.filter(function (w) { return w !== win; }).sort(function (a, b) { return a.el.style.zIndex - b.el.style.zIndex; })
        .concat(win).forEach(function (w, i) { w.el.style.zIndex = Z_BASE + 1 + i; });
      focusedId = win.def.id;
      windows.forEach(function (w) { w.el.classList.toggle('active', w === win); });
      renderTaskbar();
    }
    function wireDrag(win) {
      function onDown(e) {
        if (e.target.closest && e.target.closest('.w98-btns')) return;
        bringFront(win);
        var p = e.touches ? e.touches[0] : e, sx = p.clientX, sy = p.clientY;
        var rect = win.el.getBoundingClientRect(), ox = rect.left, oy = rect.top;
        function onMove(ev) {
          var q = ev.touches ? ev.touches[0] : ev;
          win.el.style.left = Math.max(0, Math.min(window.innerWidth - 60, ox + (q.clientX - sx))) + 'px';
          win.el.style.top = Math.max(0, Math.min(window.innerHeight - 60, oy + (q.clientY - sy))) + 'px';
        }
        function onUp() {
          document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp);
          document.removeEventListener('touchmove', onMove); document.removeEventListener('touchend', onUp);
          persist(win);
        }
        document.addEventListener('mousemove', onMove); document.addEventListener('mouseup', onUp);
        document.addEventListener('touchmove', onMove, { passive: false }); document.addEventListener('touchend', onUp);
      }
      win.bar.addEventListener('mousedown', onDown);
      win.bar.addEventListener('touchstart', onDown, { passive: true });
    }
    function wireResize(win) {
      function onDown(e) {
        e.stopPropagation(); bringFront(win);
        var p = e.touches ? e.touches[0] : e, sx = p.clientX, sy = p.clientY;
        var ow = win.el.offsetWidth, oh = win.el.offsetHeight;
        function onMove(ev) {
          var q = ev.touches ? ev.touches[0] : ev;
          win.el.style.width = Math.max(260, ow + (q.clientX - sx)) + 'px';
          win.el.style.height = Math.max(200, oh + (q.clientY - sy)) + 'px';
        }
        function onUp() {
          document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp);
          document.removeEventListener('touchmove', onMove); document.removeEventListener('touchend', onUp);
          persist(win);
        }
        document.addEventListener('mousemove', onMove); document.addEventListener('mouseup', onUp);
        document.addEventListener('touchmove', onMove, { passive: false }); document.addEventListener('touchend', onUp);
      }
      win.resize.addEventListener('mousedown', onDown);
      win.resize.addEventListener('touchstart', onDown, { passive: true });
    }
    function toggleMax(win) {
      var el = win.el;
      if (el.dataset.maxed === '1') {
        el.style.left = el.dataset.pl; el.style.top = el.dataset.pt; el.style.width = el.dataset.pw; el.style.height = el.dataset.ph;
        el.dataset.maxed = '';
      } else {
        el.dataset.pl = el.style.left; el.dataset.pt = el.style.top; el.dataset.pw = el.style.width; el.dataset.ph = el.style.height;
        el.style.left = '10px'; el.style.top = '54px'; el.style.width = (window.innerWidth - 20) + 'px'; el.style.height = (window.innerHeight - 110) + 'px';
        el.dataset.maxed = '1';
      }
      bringFront(win); persist(win);
    }
    function minimizeWin(win) {
      win.el.classList.add('hidden-win'); win.state = 'min';
      if (focusedId === win.def.id) { focusedId = null; win.el.classList.remove('active'); }
      renderTaskbar();
    }
    function closeWin(win) {
      win.el.classList.add('hidden-win'); win.state = 'closed';
      if (focusedId === win.def.id) { focusedId = null; win.el.classList.remove('active'); }
      renderTaskbar();
    }
    function openWin(win) { win.el.classList.remove('hidden-win'); win.state = 'open'; bringFront(win); }
    function toggleTask(id) {
      var win = findWin(id); if (!win) return;
      if (win.state !== 'open') openWin(win);
      else if (focusedId === id) minimizeWin(win);
      else bringFront(win);
    }
    function renderTaskbar() {
      var cont = document.getElementById('w98Tasks'); if (!cont) return;
      cont.innerHTML = windows.filter(function (w) { return w.state !== 'closed'; }).map(function (w) {
        return '<div class="w98-task' + (focusedId === w.def.id ? ' on' : '') + (w.state === 'min' ? ' min' : '') + '" data-wid="' + w.def.id + '">▣ ' + w.def.title + '</div>';
      }).join('');
    }
    function tickClock() {
      var el = document.getElementById('w98Clock'); if (!el) return;
      var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
      el.textContent = p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
    }
    function resetAll() {
      savePos({});
      windows.forEach(function (win, i) {
        var r = defaultRect(i);
        win.el.style.left = r.x + 'px'; win.el.style.top = r.y + 'px'; win.el.style.width = r.w + 'px'; win.el.style.height = r.h + 'px';
        win.el.dataset.maxed = ''; openWin(win);
      });
    }
    // ---- Desktop-Icons: Start-Symbole für jede App, immer sichtbar, öffnen/fokussieren das zugehörige Fenster ----
    function buildIcons() {
      var desk = document.createElement('div'); desk.id = 'w98Icons';
      desk.innerHTML = windows.map(function (w, i) {
        return '<div class="w98-icon" data-wid="' + w.def.id + '" style="top:' + (64 + i * 84) + 'px"><i class="w98-ico"></i><span>' + w.def.title + '</span></div>';
      }).join('');
      document.body.appendChild(desk);
      desk.addEventListener('click', function (e) {
        var ic = e.target.closest('.w98-icon'); if (!ic) return;
        var win = findWin(ic.dataset.wid); if (!win) return;
        if (win.state === 'open') bringFront(win); else openWin(win);
      });
    }
    // ---- Rechtsklick auf den Desktop-Hintergrund: kleines Kontextmenü, wie bei einem echten Desktop ----
    function closeCtx() { if (ctxEl && ctxEl.parentNode) ctxEl.parentNode.removeChild(ctxEl); ctxEl = null; }
    function wireDesktopContext() {
      function onCtx(e) {
        if (e.target.closest('.w98-win, #w98Bar, #w98Menu, #w98Icons, #w98Ctx')) { closeCtx(); return; }
        e.preventDefault(); closeCtx();
        var m = document.createElement('div'); m.id = 'w98Ctx'; m.className = 'w98-ctx';
        m.style.left = Math.min(e.clientX, window.innerWidth - 190) + 'px'; m.style.top = Math.min(e.clientY, window.innerHeight - 90) + 'px';
        m.innerHTML = '<div class="w98-mi" data-act="reset">Fenster zurücksetzen</div><div class="w98-mi" data-act="reload">Desktop neu laden</div>';
        document.body.appendChild(m); ctxEl = m;
        m.addEventListener('click', function (ev) {
          var mi = ev.target.closest('.w98-mi'); if (!mi) return; closeCtx();
          if (mi.dataset.act === 'reset') resetAll(); else location.reload();
        });
      }
      document.addEventListener('contextmenu', onCtx);
      document.addEventListener('pointerdown', function (e) { if (ctxEl && !e.target.closest('#w98Ctx')) closeCtx(); });
      wireDesktopContext._off = function () { document.removeEventListener('contextmenu', onCtx); };
    }
    // ---- Boot-Sequenz: kurzer Textaufbau beim Aktivieren (auch bei jedem Neuladen), überdeckt den schon fertig
    // aufgebauten Desktop kurz, Klick/Taste überspringt sofort ----
    function bootSequence() {
      var el = document.createElement('div'); el.id = 'w98Boot';
      var lines = ['DEUKRO98 BIOS · KR-VERWALTUNG', 'Speichertest ... OK', 'Lade KR / WOCHE.EXE ...', 'Lade KALENDER.EXE ...', 'Lade KARTE.EXE ...', 'Lade NACHRICHTEN.EXE ...', 'Starte Shell ...'];
      el.innerHTML = '<div class="w98-boot-lines"></div><div class="w98-boot-cur"></div>';
      document.body.appendChild(el);
      var box = el.querySelector('.w98-boot-lines'), i = 0, done = false;
      function finish() {
        if (done) return; done = true; clearTimeout(bootTimer); bootTimer = null;
        if (el.parentNode) el.parentNode.removeChild(el);
      }
      function step() {
        if (i >= lines.length) { bootTimer = setTimeout(finish, 240); return; }
        box.textContent += (i ? '\n' : '') + lines[i++];
        bootTimer = setTimeout(step, 150);
      }
      bootTimer = setTimeout(step, 120);
      el.addEventListener('pointerdown', finish);
      document.addEventListener('keydown', finish, { once: true });
      bootSequence._off = finish;
    }
    // Der generische App-Lader (#appBoot, höherer z-index) deckt alles ab, bis Store bereit ist oder sein
    // 6s-Sicherheitsnetz greift – unsere BIOS-Zeilen sollen erst DANACH laufen, sonst laufen sie unsichtbar
    // dahinter ab und sind beim ersten Laden nie zu sehen.
    function startBoot() {
      var ab = document.getElementById('appBoot');
      if (!ab) { bootSequence(); return; }
      bootWaitMo = new MutationObserver(function () {
        if (!document.getElementById('appBoot')) { bootWaitMo.disconnect(); bootWaitMo = null; bootSequence(); }
      });
      bootWaitMo.observe(document.body, { childList: true });
    }
    // Die linke Navigation (#rail: Kalender, Admin, Chats, Probleme, Accounts, …) ist kein Fenster, sondern
    // die normale App-Navigation von app.js (Klick-Logik hängt an #rail selbst, per Delegation) – beim 98-Design
    // wandert sie als echtes Element (nicht kopiert!) ins Start-Menü, damit sie erreichbar bleibt, aber dem
    // Desktop nicht mehr fest im Weg steht. Die Klick-Logik bleibt unverändert funktionsfähig, da sie am
    // Element selbst hängt, nicht an seiner Position im Baum.
    function moveRailIn(slot) {
      var rail = document.getElementById('rail');
      if (!rail || !slot) return;
      railHome = { parent: rail.parentNode, next: rail.nextSibling };
      rail.classList.add('w98-railmenu');
      slot.appendChild(rail);
    }
    function moveRailOut() {
      var rail = document.getElementById('rail');
      if (!rail || !railHome) return;
      rail.classList.remove('w98-railmenu');
      railHome.parent.insertBefore(rail, railHome.next);
      railHome = null;
    }
    function buildTaskbar() {
      var bar = document.createElement('div'); bar.id = 'w98Bar';
      bar.innerHTML = '<div class="w98-start" id="w98StartBtn"><span class="w98-flag"></span>START</div>' +
        '<div id="w98Tasks" class="w98-tasks"></div><div class="w98-clock" id="w98Clock">00:00</div>';
      document.body.appendChild(bar);
      var menu = document.createElement('div'); menu.id = 'w98Menu'; menu.className = 'hidden-win';
      menu.innerHTML = '<div class="w98-mgroup">' + windows.map(function (w) { return '<div class="w98-mi" data-wid="' + w.def.id + '"><span class="w98-ck"></span>' + w.def.title + ' öffnen</div>'; }).join('') +
        '</div><div class="w98-sep"></div><div id="w98RailSlot"></div><div class="w98-sep"></div><div class="w98-mi" data-reset="1"><span class="w98-ck"></span>Fenster zurücksetzen</div>';
      document.body.appendChild(menu);
      moveRailIn(menu.querySelector('#w98RailSlot'));
      renderTaskbar();
      bar.addEventListener('click', function (e) {
        var t = e.target.closest('.w98-task'); if (t) { toggleTask(t.dataset.wid); return; }
        if (e.target.closest('#w98StartBtn')) {
          menu.classList.toggle('hidden-win');
          bar.querySelector('.w98-start').classList.toggle('open', !menu.classList.contains('hidden-win'));
        }
      });
      menu.addEventListener('click', function (e) {
        if (e.target.closest('.r-it')) {   // Navigation aus der Rail: app.js erledigt die Logik selbst, wir schließen nur das Menü
          menu.classList.add('hidden-win'); bar.querySelector('.w98-start').classList.remove('open');
          return;
        }
        var mi = e.target.closest('.w98-mi'); if (!mi) return;
        menu.classList.add('hidden-win'); bar.querySelector('.w98-start').classList.remove('open');
        if (mi.dataset.reset) { resetAll(); return; }
        var win = findWin(mi.dataset.wid); if (win) openWin(win);
      });
      document.addEventListener('click', function (e) {
        if (!menu.classList.contains('hidden-win') && !e.target.closest('#w98Menu') && !e.target.closest('#w98StartBtn')) {
          menu.classList.add('hidden-win'); bar.querySelector('.w98-start').classList.remove('open');
        }
      });
      tickClock(); clockIv = setInterval(tickClock, 1000);
    }
    function build() {
      if (built) return;
      var saved = loadPos();
      windows = [];
      DEFS.forEach(function (def, i) {
        var el = document.querySelector(def.sel);
        if (!el) return;
        el.hidden = false;   // z.B. Kalender ist außerhalb des 98-Designs per hidden-Attribut ausgeblendet
        el.classList.add('w98-win');
        var bar = document.createElement('div');
        bar.className = 'w98-bar';
        bar.innerHTML = '<span>' + def.title + '</span><span class="w98-btns"><b data-w98min title="Minimieren">_</b><b data-w98max title="Maximieren">▢</b><b data-w98close title="Schließen">X</b></span>';
        el.insertBefore(bar, el.firstChild);
        var resize = document.createElement('div'); resize.className = 'w98-resize';
        el.appendChild(resize);
        var r = saved[def.id] || defaultRect(i);
        el.style.left = r.x + 'px'; el.style.top = r.y + 'px'; el.style.width = r.w + 'px'; el.style.height = r.h + 'px';
        el.style.zIndex = Z_BASE + 1 + i;   // jedes Fenster braucht von Anfang an einen z-index über den Desktop-Icons, sonst scheinen die durch
        var win = { def: def, el: el, bar: bar, resize: resize, state: 'open' };
        windows.push(win);
        wireDrag(win); wireResize(win);
        bar.querySelector('[data-w98min]').onclick = function (e) { e.stopPropagation(); minimizeWin(win); };
        bar.querySelector('[data-w98max]').onclick = function (e) { e.stopPropagation(); toggleMax(win); };
        bar.querySelector('[data-w98close]').onclick = function (e) { e.stopPropagation(); closeWin(win); };
        bar.addEventListener('dblclick', function (e) { if (!e.target.closest('.w98-btns')) toggleMax(win); });
        el.addEventListener('mousedown', function () { bringFront(win); });
      });
      buildIcons();
      buildTaskbar();
      wireDesktopContext();
      if (windows.length) bringFront(windows[windows.length - 1]);
      built = true;
      startBoot();
    }
    function teardown() {
      if (!built) return;
      clearInterval(clockIv);
      if (bootWaitMo) { bootWaitMo.disconnect(); bootWaitMo = null; }
      if (bootSequence._off) { bootSequence._off(); bootSequence._off = null; }
      closeCtx();
      if (wireDesktopContext._off) { wireDesktopContext._off(); wireDesktopContext._off = null; }
      var appNode = document.querySelector('.app');
      var modeCal = appNode && appNode.classList.contains('mode-cal');
      windows.forEach(function (win) {
        win.el.classList.remove('w98-win', 'hidden-win', 'active');
        ['left', 'top', 'width', 'height', 'zIndex'].forEach(function (k) { win.el.style[k] = ''; });
        delete win.el.dataset.maxed; delete win.el.dataset.pl; delete win.el.dataset.pt; delete win.el.dataset.pw; delete win.el.dataset.ph;
        if (win.def.id === 'calSec') win.el.hidden = !modeCal;   // außerhalb des 98-Designs gilt wieder die normale Ansicht-Umschaltung
        if (win.bar.parentNode) win.bar.parentNode.removeChild(win.bar);
        if (win.resize.parentNode) win.resize.parentNode.removeChild(win.resize);
      });
      windows = []; focusedId = null;
      moveRailOut();
      var bar = document.getElementById('w98Bar'); if (bar) bar.remove();
      var menu = document.getElementById('w98Menu'); if (menu) menu.remove();
      var icons = document.getElementById('w98Icons'); if (icons) icons.remove();
      built = false;
    }
    function openOrFocus(id) {
      var win = findWin(id); if (!win) return;
      if (win.state === 'open') bringFront(win); else openWin(win);
    }
    return {
      setActive: function (on) { if (on) build(); else teardown(); },
      active: function () { return built; },
      openOrFocus: openOrFocus
    };
  })();
})();
