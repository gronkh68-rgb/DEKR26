// Erzeugt das DEUKRO-Recorder-Lesezeichen. Universelles Werkzeug: auf einer beliebigen Seite ausfuehren, zeichnet
// Klicks/Felder/Hinweise als Ablauf auf (ueberlebt Seitenwechsel innerhalb derselben Seite ueber sessionStorage),
// und kopiert am Ende eine lesbare Liste + JSON zum Weitergeben. Greift nirgendwo ein, liest/schreibt nichts
// ausser der eigenen Aufzeichnung. Das Programm darf keine Zeilenkommentare und keine Doppel-Schraegstriche
// enthalten (werden beim Erzeugen entfernt).
(function () {
  'use strict';
  var SRC = function () {
    var KEY = '__dekrRecSteps';
    var steps = [];
    try { steps = JSON.parse(sessionStorage.getItem(KEY)) || []; } catch (e) { steps = []; }
    function save() { try { sessionStorage.setItem(KEY, JSON.stringify(steps)); } catch (e) { /* ignorieren */ } }
    function esc(s) { return String(s == null ? '' : s); }
    function selectorOf(el) {
      if (el.id) return '#' + el.id;
      var parts = [], e = el, n = 0;
      while (e && e.nodeType === 1 && n < 6) {
        var part = e.tagName.toLowerCase();
        if (e.className && typeof e.className === 'string' && e.className.trim()) part += '.' + e.className.trim().split(/\s+/).slice(0, 3).join('.');
        var idx = 1, sib = e;
        while ((sib = sib.previousElementSibling)) if (sib.tagName === e.tagName) idx++;
        part += ':nth-of-type(' + idx + ')';
        parts.unshift(part);
        e = e.parentElement; n++;
      }
      return parts.join('>');
    }
    var mode = 'idle', box = null, panel = null, list = null, labelIn = null, hint = null, old = location.href;
    function toast(t) { if (hint) hint.textContent = t; }
    function renderList() {
      if (!list) return;
      list.innerHTML = steps.map(function (s, i) {
        if (s.type === 'nav') return '<div style="border-bottom:1px solid #333;padding:4px 0;color:#00f0ff">' + (i + 1) + '. [Seite] ' + esc(s.url) + '</div>';
        if (s.type === 'note') return '<div style="border-bottom:1px solid #333;padding:4px 0">' + (i + 1) + '. [Hinweis] ' + esc(s.label) + ': ' + esc(s.note) + '</div>';
        return '<div style="border-bottom:1px solid #333;padding:4px 0">' + (i + 1) + '. [' + (s.type === 'click' ? 'Klick' : 'Feld') + '] ' + esc(s.label) + ' - &lt;' + esc(s.tag) + '&gt; "' + esc(s.text || '') + '"</div>';
      }).join('');
    }
    function addStep(s) {
      if (location.href !== old) { steps.push({ type: 'nav', url: location.href }); old = location.href; }
      steps.push(s);
      save(); renderList();
    }
    function onClick(ev) {
      if (box && box.contains(ev.target)) return;
      if (panel && panel.contains(ev.target)) return;
      if (mode === 'idle') return;
      var el = ev.target, lab = labelIn.value.trim();
      if (mode === 'click') addStep({ type: 'click', label: lab || 'Klick', tag: el.tagName.toLowerCase(), text: (el.textContent || '').trim().slice(0, 60), selector: selectorOf(el), id: el.id || '', name: el.getAttribute('name') || '' });
      else if (mode === 'field') addStep({ type: 'field', label: lab || 'Feld', tag: el.tagName.toLowerCase(), selector: selectorOf(el), id: el.id || '', name: el.getAttribute('name') || '' });
      mode = 'idle'; toast('Bereit.'); labelIn.value = '';
    }
    document.addEventListener('click', onClick, true);
    box = document.createElement('div');
    box.style.cssText = 'position:fixed;left:0;top:0;right:0;z-index:2147483647;background:#05060b;color:#e8f9ff;font:12px monospace;padding:8px 10px;display:flex;gap:6px;align-items:center;flex-wrap:wrap;box-shadow:0 2px 10px rgba(0,0,0,.6)';
    var BTN = 'font:700 11px monospace;padding:5px 9px;border:1px solid #fcee09;background:#0b0e16;color:#fcee09;cursor:pointer';
    function mk(txt, fn) { var b = document.createElement('button'); b.type = 'button'; b.style.cssText = BTN; b.textContent = txt; b.addEventListener('click', fn); box.appendChild(b); return b; }
    var title = document.createElement('b'); title.textContent = 'DEUKRO-Recorder'; title.style.color = '#fcee09'; box.appendChild(title);
    labelIn = document.createElement('input');
    labelIn.placeholder = 'Beschreibung (z.B. Liste oeffnen)';
    labelIn.style.cssText = 'font:12px monospace;padding:4px 6px;min-width:200px;background:#0b0e16;color:#e8f9ff;border:1px solid #3a3d18';
    box.appendChild(labelIn);
    mk('Klick aufzeichnen', function () { mode = 'click'; toast('Naechsten Klick aufzeichnen ...'); });
    mk('Feld markieren', function () { mode = 'field'; toast('Naechsten Klick als Feld markieren ...'); });
    mk('Freitext-Schritt', function () {
      var t = prompt('Was passiert hier (z.B. "Strg+A druecken, dann kopieren")?');
      if (t) addStep({ type: 'note', label: labelIn.value.trim() || 'Hinweis', note: t });
    });
    mk('Liste zeigen', function () { panel.style.display = panel.style.display === 'none' ? 'block' : 'none'; renderList(); });
    mk('Kopieren', function () {
      var out = steps.map(function (s, i) {
        if (s.type === 'nav') return (i + 1) + '. [Seite] ' + s.url;
        if (s.type === 'note') return (i + 1) + '. [Hinweis] ' + s.label + ': ' + s.note;
        return (i + 1) + '. [' + (s.type === 'click' ? 'Klick' : 'Feld') + '] ' + s.label + ' - <' + s.tag + (s.id ? ' id=' + s.id : '') + (s.name ? ' name=' + s.name : '') + '> "' + s.text + '" Selektor: ' + s.selector;
      }).join('\n') + '\n\nJSON:\n' + JSON.stringify(steps);
      var ta = document.createElement('textarea');
      ta.value = out; ta.style.cssText = 'position:fixed;left:5%;top:5%;width:90%;height:85%;z-index:2147483647;background:#111;color:#0f0;font:12px monospace;padding:10px';
      document.body.appendChild(ta); ta.focus(); ta.select();
      try { document.execCommand('copy'); toast('Kopiert! Fenster schliessen und mir schicken.'); } catch (e) { toast('Bitte manuell markieren und kopieren.'); }
      var close = document.createElement('button'); close.textContent = 'Schliessen'; close.style.cssText = 'position:fixed;right:6%;top:6%;z-index:2147483647;padding:8px 14px;cursor:pointer';
      close.addEventListener('click', function () { ta.remove(); close.remove(); });
      document.body.appendChild(close);
    });
    mk('Leeren', function () { if (confirm('Aufzeichnung wirklich leeren?')) { steps = []; save(); renderList(); } });
    mk('Beenden', function () { document.removeEventListener('click', onClick, true); box.remove(); panel.remove(); });
    hint = document.createElement('span'); hint.style.color = '#2dffb3'; box.appendChild(hint);
    document.body.appendChild(box);
    panel = document.createElement('div');
    panel.style.cssText = 'position:fixed;left:0;top:40px;right:0;max-height:40vh;overflow:auto;z-index:2147483646;background:#0b0e16;color:#e8f9ff;font:11px monospace;padding:8px 10px;display:none';
    list = document.createElement('div'); panel.appendChild(list);
    document.body.appendChild(panel);
    toast(steps.length ? (steps.length + ' Schritte geladen (Aufzeichnung geht weiter).') : 'Bereit.');
    renderList();
  };
  var body = SRC.toString().replace(/\/\/[^\n]*\n/g, '\n').replace(/\s*\n\s*/g, ' ');
  var code = '(' + body + ')()';
  var url = 'javascript:' + encodeURIComponent(code);
  document.getElementById('bm').setAttribute('href', url);
  document.getElementById('bmCode').value = url;
  document.getElementById('copyBm').onclick = function () {
    var info = document.getElementById('copyInfo');
    try { navigator.clipboard.writeText(url).then(function () { info.textContent = 'Kopiert.'; }, function () { info.textContent = 'Bitte Code im Feld markieren und kopieren.'; }); } catch (e) { info.textContent = 'Bitte Code im Feld markieren und kopieren.'; }
  };
  document.getElementById('bm').onclick = function (e) { e.preventDefault(); alert('Diesen Knopf in die Lesezeichenleiste ziehen, nicht hier klicken.'); };
})();
