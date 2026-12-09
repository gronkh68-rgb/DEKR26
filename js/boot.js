// Boot-Overlay: deckt das ruckelige Reinpoppen der Oberfläche beim ersten Laden zu (Neuladen/Start),
// bis die erste echte Antwort von Store da ist (lokal geladen oder vom Server) – siehe #appBoot.
(function () {
  'use strict';
  var el = document.getElementById('appBoot');
  if (!el) return;
  var shown = Date.now(), MIN = 450, done = false;
  function hide() {
    if (done) return;
    done = true;
    var wait = Math.max(0, MIN - (Date.now() - shown));
    setTimeout(function () {
      el.classList.add('out');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 500);
    }, wait);
  }
  function check() {
    if (done) return;
    if (window.Store && Store.ready && Store.ready()) { hide(); return; }
    setTimeout(check, 50);
  }
  check();
  if (window.Store && Store.subscribe) Store.subscribe(check);
  setTimeout(hide, 6000);   // Sicherheitsnetz, falls irgendwas hängt
})();
