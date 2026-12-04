// Kopiert die Seite samt Bild und Schrift nach app/ (Schriftpfad wird angepasst).
const fs = require('fs');
const path = require('path');
const src = path.join(__dirname, '..');
const dst = path.join(__dirname, 'app');
fs.rmSync(dst, { recursive: true, force: true });
fs.mkdirSync(path.join(dst, 'fonts'), { recursive: true });
let html = fs.readFileSync(path.join(src, 'index.html'), 'utf8');
html = html.split('../fonts/').join('fonts/');
fs.writeFileSync(path.join(dst, 'index.html'), html);
fs.copyFileSync(path.join(src, 'skull.jpg'), path.join(dst, 'skull.jpg'));
fs.copyFileSync(path.join(src, '..', 'fonts', 'inter-400.woff2'), path.join(dst, 'fonts', 'inter-400.woff2'));
console.log('app/ aktualisiert');
