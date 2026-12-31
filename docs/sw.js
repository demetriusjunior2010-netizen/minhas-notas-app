// Guarda o app no aparelho para abrir sem internet. VERSAO e ARQUIVOS são preenchidos por iphone.py.
const VERSAO = '1.10-efcfe6f98b9f', ARQUIVOS = ["app.js", "config.js", "estilo.css", "fonts/jakarta.woff2", "icone-180.png", "icone-192.png", "icone-512.png", "index.html", "leitor.js", "manifest.json", "motor.js", "nuvem.js", "ponte.js"], APP = 'app-' + VERSAO, OCR = 'ocr-cf4aa7375cba';
self.addEventListener('install', e => e.waitUntil(caches.open(APP).then(c => Promise.all(ARQUIVOS.map(async f => { const r = await fetch(f, { cache: 'reload' }); if (!r.ok) throw new Error(f); await c.put(f, r); }))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => /^(app|ocr)-/.test(k) && k !== APP && k !== OCR).map(k => caches.delete(k))))));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), base = new URL('./', location).pathname; if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(base)) return;
  const nome = u.pathname.slice(base.length) || 'index.html';
  if (nome.startsWith('ocr/')) e.respondWith(caches.open(OCR).then(async c => await c.match(nome) || fetch(e.request).then(r => { if (r.ok) c.put(nome, r.clone()); return r; })));
  else if (ARQUIVOS.includes(nome)) e.respondWith(caches.open(APP).then(async c => await c.match(nome) || fetch(e.request)));
});
