// Versão para iPhone (e navegador): faz no navegador o que o app do Android faz por fora.
(() => {
  const inst = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || /Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1;
  let pend = null, leitor = null;
  const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
  // O leitor (uns 5 MB) só é baixado na primeira foto e depois fica guardado no aparelho.
  const abre = () => leitor ??= (async () => {
    if (!window.Tesseract) await script('ocr/tesseract.min.js');
    const b = new URL('ocr', location.href).href, w = await Tesseract.createWorker('por', 1, { workerPath: b + '/worker.min.js', corePath: b, langPath: b, workerBlobURL: false, cacheMethod: 'none' });
    await w.setParameters({ tessedit_pageseg_mode: '11', user_defined_dpi: '200' }); return w;
  })().catch(e => { leitor = null; throw e; });
  // Iguala a luz da foto (sombras) e marca o que é escuro em relação à vizinhança.
  function luz(c) {
    const x = c.getContext('2d', { willReadFrequently: true }), W = c.width, H = c.height, d = x.getImageData(0, 0, W, H), a = d.data, n = W * H, P = W + 1, cinza = new Uint8Array(n), soma = new Float64Array(P * (H + 1)), esc = new Uint8Array(n), R = Math.round(W / 50);
    for (let y = 0; y < H; y++) { let s = 0; for (let q = 0; q < W; q++) { const i = y * W + q; cinza[i] = (a[i * 4] * 3 + a[i * 4 + 1] * 6 + a[i * 4 + 2]) / 10; s += cinza[i]; soma[(y + 1) * P + q + 1] = soma[y * P + q + 1] + s; } }
    for (let y = 0; y < H; y++) for (let q = 0; q < W; q++) {
      const x0 = Math.max(0, q - R), x1 = Math.min(W, q + R + 1), y0 = Math.max(0, y - R), y1 = Math.min(H, y + R + 1), m = (soma[y1 * P + x1] - soma[y0 * P + x1] - soma[y1 * P + x0] + soma[y0 * P + x0]) / ((x1 - x0) * (y1 - y0)), i = y * W + q, r = cinza[i] / (m || 1);
      if (r < .85) esc[i] = 1; a[i * 4] = a[i * 4 + 1] = a[i * 4 + 2] = Math.max(0, Math.min(255, (r - .35) * 425)); a[i * 4 + 3] = 255;
    }
    return { x, d, a, esc, W, H };
  }
  // Quanto a foto está torta: o ângulo em que o escuro mais se junta em linhas.
  function torto({ esc, W, H }) {
    const k = Math.max(1, Math.round(W / 700)), pts = []; for (let y = 0; y < H; y += k) for (let q = 0; q < W; q += k) if (esc[y * W + q]) pts.push(q / k, y / k);
    let melhor = 0, nota = -1; const mede = g => { const t = Math.tan(g * Math.PI / 180), h = new Float64Array(Math.ceil((H + W) / k) + 400); for (let i = 0; i < pts.length; i += 2) h[Math.round(pts[i + 1] - pts[i] * t) + 200]++; let n = 0; for (let i = 1; i < h.length; i++) n += (h[i] - h[i - 1]) ** 2; if (n > nota) { nota = n; melhor = g; } };
    for (let g = -10; g <= 10; g += .5) mede(g); const c = melhor; for (let g = c - .4; g < c + .45; g += .1) mede(g); return melhor;
  }
  function semLinhas({ x, d, a, esc, W, H }) { // com as linhas da tabela o leitor pula células
    const min = Math.round(W * .045), linha = new Uint8Array(W * H);
    const corre = (o, passo, len) => { let k = 0; for (let i = 0; i <= len; i++) { if (i < len && esc[o + i * passo]) k++; else { if (k >= min) for (let j = i - k; j < i; j++) linha[o + j * passo] = 1; k = 0; } } };
    for (let y = 0; y < H; y++) corre(y * W, 1, W); for (let q = 0; q < W; q++) corre(q, W, H);
    for (let y = 0; y < H; y++) for (let q = 0; q < W; q++) if (linha[y * W + q]) for (let Y = Math.max(0, y - 2); Y <= Math.min(H - 1, y + 2); Y++) for (let X = Math.max(0, q - 2); X <= Math.min(W - 1, q + 2); X++) { const z = (Y * W + X) * 4; a[z] = a[z + 1] = a[z + 2] = 255; }
    x.putImageData(d, 0, 0);
  }
  const tela = (im, w, h, tam, g = 0) => { const e = Math.min(2.5, tam / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * e); c.height = Math.round(h * e); const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.translate(c.width / 2, c.height / 2); x.rotate(-g * Math.PI / 180); x.drawImage(im, -c.width / 2, -c.height / 2, c.width, c.height); return c; };
  // Inclinação da foto, em graus: a que melhor alinha as palavras em linhas.
  function inclina(ws) {
    if (ws.length < 6) return ws; const h = ws.map(w => w.h).sort((p, q) => p - q)[ws.length >> 1] || 1; let melhor = 0, nota = -1;
    for (let k = 0; k <= 40; k++) for (const g of k ? [k / 4, -k / 4] : [0]) { const t = Math.tan(g * Math.PI / 180), ys = ws.map(w => w.y - w.x * t); let n = 0; for (const p of ys) for (const q of ys) { const d = Math.abs(p - q) / h; if (d < .5) n += 1 - 2 * d; } if (n > nota + 1e-6) { nota = n; melhor = g; } }
    return ws.map(w => ({ ...w, a: melhor }));
  }
  async function prepara(f) { // endireita e limpa a foto, em dois tamanhos
    const u = URL.createObjectURL(f), im = new Image(); im.src = u;
    try { await im.decode(); const w = im.naturalWidth, h = im.naturalHeight, g = torto(luz(tela(im, w, h, 1400))); return [2000, 1500].map(t => { const c = tela(im, w, h, t, g); semLinhas(luz(c)); return c; }); } finally { URL.revokeObjectURL(u); }
  }
  const palavras = d => inclina((d.blocks || []).flatMap(b => b.paragraphs).flatMap(p => p.lines).flatMap(l => l.words).filter(w => w.confidence > 20).map(w => ({ t: w.text, x: (w.bbox.x0 + w.bbox.x1) / 2, y: (w.bbox.y0 + w.bbox.y1) / 2, w: w.bbox.x1 - w.bbox.x0, h: w.bbox.y1 - w.bbox.y0, a: 0 })));
  async function ler(arqs) {
    document.dispatchEvent(new Event('lendo')); const w = await abre(), fotos = []; let falhas = 0;
    for (const f of [...arqs].slice(0, 10)) { try { const [p, q] = await prepara(f), le = async c => palavras((await w.recognize(c, {}, { blocks: true, text: false })).data), r = await le(p); r.outra = await le(q); fotos.push(r); } catch (e) { falhas++; } }
    if (!fotos.length) throw new Error('imagem'); return { fotos, falhas };
  }
  const foto = camera => new Promise((ok, no) => {
    pend?.(new Error('cancelado')); pend = no; document.getElementById('arqfoto')?.remove();
    const i = document.createElement('input'); i.type = 'file'; i.id = 'arqfoto'; i.accept = 'image/*'; i.hidden = true; if (camera) i.setAttribute('capture', 'environment'); else i.multiple = true;
    i.onchange = () => { pend = null; const a = i.files; i.remove(); a.length ? ler(a).then(ok, no) : no(new Error('cancelado')); };
    i.oncancel = () => { pend = null; i.remove(); no(new Error('cancelado')); };
    document.body.append(i); i.click();
  });
  async function salvar(nome, texto) {
    const f = new File([texto], nome, { type: nome.endsWith('csv') ? 'text/csv' : 'application/json' });
    if (ios && navigator.canShare?.({ files: [f] })) return navigator.share({ files: [f] });
    const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  window.Ponte = { salvar, foto, copiar: t => navigator.clipboard.writeText(t), cor: c => { document.querySelector('meta[name=theme-color]').content = c; } };
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.storage?.persist?.();
  addEventListener('DOMContentLoaded', () => { // no iPhone, instalar vem antes: o app instalado guarda as notas separado do Safari
    if (!ios || inst || sessionStorage.getItem('semInstalar')) return;
    const d = document.createElement('div'); d.className = 'ov cheia'; d.id = 'instala'; d.style.zIndex = 40;
    d.innerHTML = `<div class="folha"><div class="shh"><h2>Instale no seu iPhone</h2></div><div class="cartao"><ol><li>Abra esta página no <b>Safari</b>.</li><li>Toque em <b>Compartilhar</b> (quadrado com a seta para cima). Se não aparecer, toque antes nos três pontinhos.</li><li>Escolha <b>Adicionar à Tela de Início</b> e confirme.</li><li>Abra o app pelo ícone novo.</li></ol></div><p class="shp">Faça isso antes de lançar notas: o que for salvo aqui na página não passa para o app instalado, a não ser que você use uma conta.</p><button class="link">Usar pela página mesmo assim</button></div>`;
    d.querySelector('button').onclick = () => { sessionStorage.setItem('semInstalar', '1'); d.remove(); }; document.body.append(d);
  });
})();
