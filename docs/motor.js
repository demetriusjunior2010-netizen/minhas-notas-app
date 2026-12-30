// Motor de cálculo: não conhece nenhuma escola, só segue o "sistema" (as regras) recebido.
(function (G) {
  const num = s => { s = String(s ?? '').trim().replace(',', '.'); if (!/^\d+(\.\d*)?$|^\.\d+$/.test(s)) return null; return parseFloat(s); };
  const EPS = 1e-9;
  const rnd = (v, s) => {
    if (s.arred === 'meio') return Math.floor(v * 2 + 0.5 + 1e-6) / 2;
    const k = 10 ** s.dec;
    return Math.floor(v * k + (s.arred === 'baixo' ? 0 : 0.5) + 1e-6) / k;
  };
  const passo = s => s.arred === 'meio' ? 0.5 : s.dec === 0 ? (s.escala >= 50 || s.calc === 'soma' ? 1 : 0.5) : 0.1;
  const cmax = (s, c, i) => s.calc === 'soma' ? (num(c.max?.[i]) ?? 0) : s.escala;
  const mains = (s, sub) => s.comps.filter(c => c.tipo !== 'bonus' && !(sub?.skip || []).includes(c.id));
  const pmax = (s, i, sub) => s.calc === 'soma' ? mains(s, sub).reduce((a, c) => a + cmax(s, c, i), 0) : s.escala;
  const peso = (s, i) => num(s.pesos?.[i]) ?? 1;
  const junta = (s, vs) => {
    if (s.anual === 'soma') return vs.reduce((a, b) => a + b, 0);
    let t = 0, w = 0; vs.forEach((v, i) => { t += v * peso(s, i); w += peso(s, i); }); return w ? t / w : 0;
  };
  const idx = s => Array.from({ length: s.n }, (_, i) => i);
  const ymax = (s, sub) => junta(s, idx(s).map(i => pmax(s, i, sub)));
  // A meta T é dada na escala do ano; aqui vira a meta proporcional de um período.
  const metaPer = (s, T, i, sub) => T / (ymax(s) || 1) * pmax(s, i, sub);
  const metaAno = (s, T, sub) => T / (ymax(s) || 1) * ymax(s, sub);
  const val = (t, max) => { const v = num(t); return v == null || v > max + EPS ? null : v; };
  const temRec = (s, i) => s.rec.tipo !== 'nenhuma' && (i < s.n - 1 || s.rec.ultimo);
  const comRec = (s, n, r) => s.rec.tipo === 'media' ? rnd((n + r) / 2, s) : r;

  // fill: fração (0 a 1) usada no lugar do que ainda falta; recFill: nota testada na recuperação.
  function per(s, sub, i, fill, recFill) {
    const p = sub.p[i] || {}, PM = pmax(s, i, sub), ms = mains(s, sub), falta = [], comp = {};
    let tot = 0, w = 0, pt = 0, pw = 0;
    const bonus = alvo => s.comps.filter(b => b.tipo === 'bonus' && b.alvo === alvo).reduce((a, b) => a + (val(p.v?.[b.id], s.calc === 'soma' ? PM : s.escala) || 0), 0);
    for (const c of ms) {
      const M = cmax(s, c, i); let x = val(p.ov?.[c.id], M);
      if (x == null) {
        const raw = p.v?.[c.id];
        if (c.varias) {
          const a = (Array.isArray(raw) ? raw : [raw]).map(t => val(t, M)).filter(v => v != null);
          if (a.length) { x = a.reduce((m, v) => m + v, 0); if (s.calc !== 'soma') { x /= a.length; if (s.parc) x = rnd(x, s); } else x = Math.min(M, x); }
        } else x = val(Array.isArray(raw) ? raw[0] : raw, M);
      }
      comp[c.id] = x;
      const vazio = x == null;
      if (vazio) { falta.push(c); if (fill != null) x = fill * M; }
      if (x != null) { const b = bonus(c.id); if (b) { x = Math.min(M, x + b); if (s.parc) x = rnd(x, s); } }
      const k = s.calc === 'soma' ? 1 : num(c.peso) ?? 1;
      w += k; if (x != null) { tot += x * k; pt += x * k; pw += k; }
    }
    const fecha = (t, k) => rnd(Math.min(PM, (s.calc === 'soma' ? t : k ? t / k : 0) + bonus('nota')), s);
    let nota = ms.length && (!falta.length || fill != null) ? fecha(tot, w) : null;
    const pronta = val(p.nota, PM);
    if (pronta != null) { nota = pronta; falta.length = 0; }
    const parcial = nota ?? (pw ? fecha(pt, pw) : null);
    const rec = recFill ?? (temRec(s, i) ? val(p.rec, PM) : null);
    const nrec = nota != null && rec != null ? comRec(s, nota, rec) : null;
    return { comp, falta, nota, parcial, rec, nrec, fim: nota == null ? null : Math.max(nota, nrec ?? -1), max: PM, pronta: pronta != null };
  }
  const comFinal = (s, nf, r) => {
    const f = s.final;
    if (f.tipo === 'substitui') return Math.max(nf, r);
    const a = f.tipo === 'peso' ? num(f.pNF) ?? 1 : 1, b = f.tipo === 'peso' ? num(f.pRF) ?? 1 : 1;
    return rnd((nf * a + r * b) / ((a + b) || 1), s);
  };
  function ano(s, sub, fill) {
    const pc = idx(s).map(i => per(s, sub, i, fill));
    const nf = pc.every(x => x.fim != null) ? rnd(junta(s, pc.map(x => x.fim)), s) : null;
    const prf = s.final.tipo !== 'nenhuma' ? val(sub.prf, ymax(s, sub)) : null;
    const emFinal = nf != null && s.final.tipo !== 'nenhuma' && nf < metaAno(s, s.aprov, sub) - EPS;
    return { pc, nf, emFinal, prf: emFinal ? prf : null, nfr: emFinal && prf != null ? comFinal(s, nf, prf) : null };
  }
  // Menor valor de 0 a ref (no passo da escola) em que ok(valor) dá certo; null se nem o máximo serve.
  function menor(ref, st, ok) {
    let a = 0, b = Math.floor(ref / st + 1e-6); const v = k => +(k * st).toFixed(4);
    if (!ok(v(b))) return ok(ref) ? ref : null;
    while (a < b) { const m = (a + b) >> 1; ok(v(m)) ? b = m : a = m + 1; }
    return v(a);
  }
  const ge = (a, b) => a != null && a >= b - EPS;
  // Quanto falta num período. ref é o máximo possível (nota de cada avaliação, ou pontos somados).
  function precisaPer(s, sub, i, T) {
    const x = per(s, sub, i), t = metaPer(s, T, i, sub);
    if (x.falta.length) {
      const ref = s.calc === 'soma' ? x.falta.reduce((a, c) => a + cmax(s, c, i), 0) : s.escala;
      return { tipo: 'nota', falta: x.falta, ref, v: menor(ref, passo(s), k => ge(per(s, sub, i, ref ? k / ref : 0).fim, t)) };
    }
    if (x.nota != null && !ge(x.fim, t) && temRec(s, i) && x.rec == null && !ge(x.nota, metaPer(s, s.aprov, i, sub)))
      return { tipo: 'rec', falta: [], ref: x.max, v: menor(x.max, passo(s), k => ge(per(s, sub, i, null, k).fim, t)) };
    return null;
  }
  function precisaAno(s, sub, T) {
    const y = ano(s, sub), t = metaAno(s, T, sub);
    if (y.nf == null) {
      const ab = y.pc.flatMap((x, i) => x.fim == null ? x.falta.map(c => ({ c, i })) : []);
      const ref = s.calc === 'soma' ? ab.reduce((a, { c, i }) => a + cmax(s, c, i), 0) : s.escala;
      return { tipo: 'nota', falta: ab, ref, v: menor(ref, passo(s), k => ge(ano(s, sub, ref ? k / ref : 0).nf, t)) };
    }
    if (y.emFinal && y.prf == null) {
      const M = ymax(s, sub), m = metaAno(s, num(s.final.min) ?? s.aprov, sub);
      return { tipo: 'final', falta: [], ref: M, v: menor(M, passo(s), k => ge(comFinal(s, y.nf, k), m)) };
    }
    return null;
  }
  const aprovado = (s, sub, y) => y.nf == null ? null : ge(y.nf, metaAno(s, s.aprov, sub)) ? 'ok' : ge(y.nfr, metaAno(s, num(s.final.min) ?? s.aprov, sub)) ? 'recup' : 'rep';

  // Situação de um prêmio num período (ou no ano, com i = null). estado: 'sim', 'nao' ou 'aberto'.
  function premio(s, subs, p, i) {
    const Y = ymax(s), min = num(p.min), piso = num(p.piso), N = subs.length;
    const L = subs.map(sub => {
      const x = i == null ? ano(s, sub) : per(s, sub, i), M = i == null ? ymax(s, sub) : x.max, v = i == null ? x.nf : x.fim;
      const pr = T => i == null ? precisaAno(s, sub, T) : precisaPer(s, sub, i, T);
      const da = T => T == null || (v != null && ge(v, T / Y * M)) ? true : (pr(T)?.v ?? null) != null && (i != null || pr(T).tipo === 'nota');
      return { sub, v: v == null ? null : v / (M || 1) * Y, ok: T => v != null && ge(v, T / Y * M), da };
    });
    const T = p.quem === 'media' ? piso : min, bons = L.filter(l => T == null ? l.v != null : l.ok(T)), presos = T == null ? [] : L.filter(l => !l.da(T));
    if (!N) return { estado: 'aberto', bons: 0, N, faltam: [], presos: [] };
    const faltam = L.filter(l => !bons.includes(l)).map(l => l.sub), sem = L.filter(l => l.v == null).length;
    const soma = L.reduce((a, l) => a + (l.v || 0), 0), media = sem < N ? soma / (N - sem) : null;
    let precisa = null, estado;
    if (p.quem === 'media') {
      const mr = sem ? null : rnd(soma / N, s); if (sem) precisa = Math.max(0, (min * N - soma) / sem);
      estado = presos.length || (precisa != null && precisa > Y + EPS) ? 'nao' : !sem && ge(mr, min) && !faltam.length ? 'sim' : sem || faltam.length ? 'aberto' : 'nao';
    } else estado = presos.length ? 'nao' : faltam.length ? 'aberto' : 'sim';
    return { estado, bons: bons.length, N, faltam, presos: presos.map(l => l.sub), media, precisa };
  }

  const porAno = s => (s.premios || []).reduce((a, p) => a + (p.quando === 'ano' ? 1 : s.n), 0);
  // Reparte k medalhas pelo total possível de prêmios: a primeira sai logo e a última só com todos.
  function niveis(total, k) {
    if (total < 1) return [];
    if (total <= k) return Array.from({ length: k }, (_, i) => Math.ceil((i + 1) * total / k));
    const out = []; for (let i = 0; i < k; i++) out.push(Math.max(i ? out[i - 1] + 1 : 1, Math.round(1 + (total - 1) * (i / (k - 1)) ** 1.35)));
    return out;
  }

  const base = { dec: 1, arred: 'perto', parc: false, escala: 10, calc: 'media', anual: 'media', pesos: [], aprov: 6, premios: [],
    rec: { tipo: 'nenhuma', sigla: 'REC', ultimo: true }, final: { tipo: 'media', sigla: 'PF', min: '', pNF: 6, pRF: 4 } };
  const C = (id, sigla, nome, o) => ({ id, sigla, nome, tipo: 'nota', peso: 1, varias: false, max: [], ...o });
  const PRESETS = [
    { ...base, id: 'simples', nome: 'Média simples', desc: '4 bimestres; a nota é a média das provas.', n: 4, per: 'Bimestre',
      comps: [C('prova', 'Prova', 'Provas', { varias: true })], rec: { tipo: 'substitui', sigla: 'REC', ultimo: true } },
    { ...base, id: 'pesos', nome: 'Provas e trabalhos', desc: '4 bimestres; prova vale 7 e trabalho vale 3.', n: 4, per: 'Bimestre',
      comps: [C('prova', 'Prova', 'Provas', { varias: true, peso: 7 }), C('trab', 'Trab', 'Trabalhos', { varias: true, peso: 3 })], rec: { tipo: 'media', sigla: 'REC', ultimo: true } },
    { ...base, id: 'pontos', nome: 'Soma de pontos', desc: '100 pontos no ano, 25 por bimestre; passa com 60.', n: 4, per: 'Bimestre', calc: 'soma', anual: 'soma', escala: 100, aprov: 60,
      comps: [C('prova', 'Prova', 'Provas', { max: [15, 15, 15, 15] }), C('trab', 'Trab', 'Trabalhos', { max: [10, 10, 10, 10] })], final: { ...base.final, tipo: 'substitui' } },
    { ...base, id: 'facul', nome: 'Faculdade (P1 e P2)', desc: '1 semestre; média de P1 e P2, com exame final.', n: 1, per: 'Semestre',
      comps: [C('p1', 'P1', 'Prova 1'), C('p2', 'P2', 'Prova 2')], final: { ...base.final, sigla: 'EXAME', min: 5 } },
    { ...base, id: 'militar', nome: 'AP, GIP e AE', desc: '3 trimestres; 40% AP (+ GIP) e 60% AE, com AR.', n: 3, per: 'Trimestre', parc: true,
      comps: [C('ap', 'AP', 'Avaliação Parcial', { varias: true, peso: 4 }), C('gip', 'GIP', 'Participação', { tipo: 'bonus', alvo: 'ap' }), C('ae', 'AE', 'Avaliação de Estudo', { peso: 6 })],
      rec: { tipo: 'media', sigla: 'AR', ultimo: false }, final: { ...base.final, sigla: 'PRF' }, premios: [{ nome: 'Alamar', min: 8, quem: 'todas', piso: '', quando: 'periodo', obs: '' }] },
  ];
  const preset = id => JSON.parse(JSON.stringify(PRESETS.find(p => p.id === id)));
  function valida(s) {
    const e = [], ms = mains(s);
    if (!(s.n >= 1 && s.n <= 6)) e.push('Use de 1 a 6 períodos.');
    if (!ms.length) e.push('Crie pelo menos uma avaliação que valha nota.');
    if (s.comps.some(c => !c.sigla.trim())) e.push('Toda avaliação precisa de uma sigla.');
    if (new Set(s.comps.map(c => c.sigla.trim().toUpperCase())).size < s.comps.length) e.push('Há duas avaliações com a mesma sigla.');
    if (s.calc === 'soma') { if (idx(s).some(i => ms.some(c => !(cmax(s, c, i) > 0)))) e.push('Diga quantos pontos vale cada avaliação em todos os períodos.'); }
    else { if (!(s.escala > 0)) e.push('A nota máxima precisa ser maior que zero.'); if (!(ms.reduce((a, c) => a + (num(c.peso) ?? 0), 0) > 0) || ms.some(c => num(c.peso) == null)) e.push('Confira os pesos das avaliações.'); }
    if (s.anual === 'media' && !(idx(s).reduce((a, i) => a + peso(s, i), 0) > 0)) e.push('Confira os pesos dos períodos.');
    if (!e.length) { const Y = ymax(s); for (const [v, n] of [[s.aprov, 'A média para passar'], ...(s.premios || []).map(p => [num(p.min), `A nota de ${p.nome}`])]) if (!(v > 0 && v <= Y + EPS)) e.push(`${n} precisa ficar entre 0 e ${String(+Y.toFixed(2)).replace('.', ',')}.`); }
    return e;
  }
  G.Motor = { num, rnd, passo, cmax, mains, pmax, ymax, metaPer, metaAno, temRec, per, ano, precisaPer, precisaAno, aprovado, PRESETS, preset, valida, premio, porAno, niveis, ge, idx, peso };
})(typeof window === 'undefined' ? globalThis : window);
