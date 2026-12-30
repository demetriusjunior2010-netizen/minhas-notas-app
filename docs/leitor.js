// Transforma palavras com posição (foto) ou texto colado numa tabela, e adivinha o que é cada coluna.
(function (G) {
  const norm = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
  const med = a => { a = [...a].sort((x, y) => x - y); return a.length ? a[a.length >> 1] : 0; };
  const limpa = t => String(t).trim().replace(/^[|[\](]+|[|[\])*]+$/g, '').replace(/^[Oo](?=[.,]\d)/, '0').replace(/([.,])[Oo]$/, '$10').replace(/^[lI](?=\d)/, '1');
  const ehNum = t => /^\d{1,3}([.,]\d{1,2})?$/.test(limpa(t));
  // Conserta vírgula perdida ("75" numa escala até 10 vira 7,5) e marca como duvidoso.
  function arruma(t, max) {
    t = limpa(t).replace('.', ','); if (!ehNum(t)) return { v: '', duv: !!t && !/^[-–—_.]*$/.test(t) };
    let v = parseFloat(t.replace(',', '.')), duv = false;
    if (v > max && !t.includes(',')) { duv = true; while (v > max) v /= 10; }
    return v > max ? { v: '', duv: true } : { v: String(+v.toFixed(2)).replace('.', ','), duv };
  }
  // Conserta caracteres que o leitor confunde ("7;5", "8,O", "S,5"). Devolve [texto, mexeu] ou null se não é número.
  function numero(t) {
    const u = limpa(t); if (ehNum(u)) return [u, false];
    const m = u.match(/^([\dOoQSsBlIZz]{1,3})[.,;:'’`´·]([\dOoQSsBlIZz]{1,2})$/); let v = null;
    if (m && /\d/.test(u)) v = m[1] + ',' + m[2]; else if (/^1[OoQ]$/.test(u)) v = '10'; if (!v) return null;
    v = v.replace(/[OoQ]/g, '0').replace(/[Ss]/g, '5').replace(/B/g, '8').replace(/[lI]/g, '1').replace(/[Zz]/g, '2'); return ehNum(v) ? [v, !/^\d+[.,;:'’`´·]\d+$/.test(u)] : null;
  }
  // Procura os valores que mais alinham os pontos: quanto mais pares na mesma linha (ou coluna), melhor.
  // choca(i, j) diz quais não podem ficar juntos (palavras uma em cima da outra não são da mesma linha).
  function alinha(n, pos, eixos, tol, choca) {
    const X = new Uint8Array(n * n); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) X[i * n + j] = i !== j && choca(i, j) ? 1 : 0;
    const v = new Float64Array(n), ord = Array.from({ length: n }, (_, i) => i), nota = q => { for (let i = 0; i < n; i++) v[i] = pos(i, q); ord.sort((a, b) => v[a] - v[b]); let s = 0; for (let i = 0; i < n; i++) for (let j = i + 1, d; j < n && (d = v[ord[j]] - v[ord[i]]) < tol; j++) s += (1 - d / tol) * (X[ord[i] * n + ord[j]] ? -4 : 1); return s - (.02 * Math.abs(s) + .15 * n / 10) * q.reduce((m, z) => m + Math.abs(z), 0) / q.length; };
    let q = eixos.map(() => 0), top = nota(q); const anda = (k, p) => { if (k === eixos.length) { const s = nota(p); if (s > top + 1e-9) { top = s; q = [...p]; } return; } for (let z = -eixos[k]; z <= eixos[k] + 1e-9; z += .5) anda(k + 1, [...p, z]); };
    anda(0, []);
    for (let p = .25; p > .04; p /= 2) for (let vez = 0; vez < 3; vez++) for (let k = 0; k < q.length; k++) for (const d of [-p, p]) { const r = [...q]; r[k] += d; const s = nota(r); if (s > top) { top = s; q = r; } }
    return q;
  }
  // Desfaz a perspectiva e a curva do papel, usando só a posição das palavras.
  function planifica(ws, H) {
    if (ws.length < 8) return ws;
    const xs = ws.map(w => w.x), ys = ws.map(w => w.y), meio = a => (Math.min(...a) + Math.max(...a)) / 2, vao = a => Math.max(1, (Math.max(...a) - Math.min(...a)) / 2);
    const cx = meio(xs), cy = meio(ys), rx = vao(xs), ry = vao(ys), U = ws.map(w => [(w.x - cx) / rx, (w.y - cy) / ry]);
    const fy = (i, q) => ws[i].y - H * (q[0] * U[i][0] + q[1] * U[i][0] * U[i][1] + q[2] * U[i][0] ** 2), qy = alinha(ws.length, fy, [1, 3.5, 3], .5 * H, (i, j) => Math.abs(ws[i].x - ws[j].x) < .35 * ((ws[i].w || H) + (ws[j].w || H)));
    let r = ws.map((w, i) => ({ ...w, y: fy(i, qy) }));
    const N = r.map((w, i) => i).filter(i => numero(r[i].t)); if (N.length < 5) return r;
    const fx = (i, q) => r[i].x - H * (q[0] * U[i][1] + q[1] * U[i][0] * U[i][1]), qx = alinha(N.length, (k, q) => fx(N[k], q), [6, 7], H, (k, z) => Math.abs(r[N[k]].y - r[N[z]].y) < .5 * H);
    return r.map((w, i) => ({ ...w, x: fx(i, qx) }));
  }
  function deFoto(ws, max) {
    ws = ws.filter(w => String(w.t).trim()); if (!ws.length) return null;
    const a = -med(ws.map(w => w.a || 0)) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    ws = ws.map(w => ({ ...w, x: w.x * c - w.y * s, y: w.x * s + w.y * c }));
    const H = med(ws.map(w => w.h)) || 1; ws = planifica(ws, H);
    const larg = w => w.w || String(w.t).length * .5 * H, junta = [];
    // "7," e "5" separados por um espacinho são o mesmo número.
    for (const w of [...ws].sort((p, q) => p.x - q.x)) {
      const k = junta.findIndex(z => Math.abs(z.y - w.y) < .5 * H && w.x - larg(w) / 2 - z.x - larg(z) / 2 < .9 * H && w.x > z.x && (/^\d{1,2}[.,]$/.test(z.t) && /^\d$/.test(w.t) || /^\d{1,2}$/.test(z.t) && /^[.,]\d$/.test(w.t)));
      if (k < 0) { junta.push({ ...w }); continue; } const z = junta[k], e = z.x - larg(z) / 2, d = w.x + larg(w) / 2; Object.assign(z, { t: z.t + w.t, x: (e + d) / 2, w: d - e });
    }
    ws = junta; const nums = [], letras = ws.filter(w => /\p{L}{2}/u.test(w.t) && !numero(w.t));
    for (const w of ws) { const n = numero(w.t); if (n) nums.push({ ...w, o: w, t: n[0], duv: n[1] }); }
    // "Física 2": número colado no nome e fora de coluna faz parte do nome.
    const perto = nums.filter(n => /^\d$/.test(n.t) && letras.some(l => Math.abs(l.y - n.y) < .5 * H && n.x > l.x && n.x - larg(n) / 2 - l.x - larg(l) / 2 < .8 * H) && nums.filter(q => q !== n && Math.abs(q.x - n.x) < 1.1 * H).length < 2);
    // Cada fileira de notas é uma matéria; o nome é o que está à esquerda, mesmo em duas linhas.
    const linhas = [];
    for (const w of nums.filter(n => !perto.includes(n) && letras.some(l => l.x < n.x && Math.abs(l.y - n.y) < 1.6 * H)).sort((p, q) => p.y - q.y)) {
      const l = linhas.filter(l => Math.abs(l.y - w.y) < 0.6 * H).sort((p, q) => Math.abs(p.y - w.y) - Math.abs(q.y - w.y))[0];
      if (l) { l.w.push(w); l.y = l.w.reduce((m, z) => m + z.y, 0) / l.w.length; } else linhas.push({ y: w.y, w: [w] });
    }
    linhas.sort((p, q) => p.y - q.y);
    const passo = linhas.length > 1 ? med(linhas.slice(1).map((l, i) => l.y - linhas[i].y)) : 3 * H, alcance = Math.max(.6 * H, Math.min(.48 * passo, 1.8 * H)), dados = linhas.map(l => ({ y: l.y, nums: l.w.sort((p, q) => p.x - q.x), pal: [] }));
    for (const w of ws) { const d = dados.reduce((m, z) => !m || Math.abs(z.y - w.y) < Math.abs(m.y - w.y) ? z : m, null); if (d && Math.abs(d.y - w.y) < alcance && /[\p{L}\d]/u.test(w.t) && !d.nums.some(n => n.o === w)) d.pal.push(w); }
    for (const d of dados) {
      const L = []; for (const w of d.pal.sort((p, q) => p.y - q.y)) { const l = L.find(l => Math.abs(l.y - w.y) < .55 * H); l ? l.w.push(w) : L.push({ y: w.y, w: [w] }); }
      const ini = Math.min(...d.pal.filter(w => /\p{L}{2}/u.test(w.t)).map(w => w.x)); d.nums = d.nums.filter(n => n.x > ini); const fim = d.nums[0]?.x;
      d.nome = L.map(l => l.w.sort((p, q) => p.x - q.x)).flatMap(l => l.filter(w => w.x >= ini - .1 || /\p{L}/u.test(w.t))).filter(w => w.x < fim).map(w => w.t).join(' ');
    }
    for (let i = dados.length; i--;) if (!dados[i].nums.length || dados[i].nome.replace(/[^\p{L}]/gu, '').length < 3) dados.splice(i, 1);
    if (!dados.length) return null;
    // Títulos como "1º BIMESTRE 2024" acima da tabela não são matérias.
    const maxN = Math.max(...dados.map(d => d.nums.length));
    while (dados.length > 1 && maxN > 2 && dados[0].nums.length < maxN / 3 && /BIM|TRI|SEM|ANO|TURMA|SERIE|ALUN|MATRIC|DATA|PERIODO/.test(norm(dados[0].nome))) dados.shift();
    const cols = [];
    for (const w of dados.flatMap(d => d.nums).sort((p, q) => p.x - q.x)) {
      const k = cols[cols.length - 1];
      if (k && w.x - k.x < 1.1 * H) { k.n++; k.x += (w.x - k.x) / k.n; } else cols.push({ x: w.x, n: 1 });
    }
    const topo = dados[0].y, dist = cols.length > 1 ? med(cols.slice(1).map((k, i) => k.x - cols[i].x)) : 6 * H;
    const cab = cols.map((k, i) => {
      const L = i ? (cols[i - 1].x + k.x) / 2 : k.x - dist / 2, R = i < cols.length - 1 ? (cols[i + 1].x + k.x) / 2 : k.x + dist / 2;
      return ws.filter(w => w.y < topo - 0.6 * H && w.y > topo - 7 * H && w.x > L && w.x < R).sort((p, q) => Math.abs(p.y - q.y) < 0.5 * H ? p.x - q.x : p.y - q.y).map(w => w.t).join(' ');
    });
    const lin = dados.map(d => {
      const cs = cols.map(() => ({ v: '', duv: false }));
      for (const w of d.nums) { let b = 0; cols.forEach((k, i) => { if (Math.abs(k.x - w.x) < Math.abs(cols[b].x - w.x)) b = i; }); const v = arruma(w.t, max); if (w.duv) v.duv = true; if (!cs[b].v) cs[b] = v; else if (v.v && v.v !== cs[b].v) cs[b].duv = true; }
      return { nome: d.nome, cs };
    });
    return { cab, lin };
  }
  function deTexto(t, max) {
    const L = t.replace(/&#x9;/gi, '\t').replace(/```\w*/g, '').split(/\r?\n/).map(l => l.split(/\t|;/).map(x => x.trim())).filter(l => l.length > 1);
    const h = L.findIndex(l => /^(DISCIPLINA|MATERIA|COMPONENTE|UNIDADE CURRICULAR)/.test(norm(l[0])));
    if (h < 0) return null;
    const cab = L[h].slice(1), lin = [];
    for (const l of L.slice(h + 1)) { if (!l[0] || !/\p{L}{2}/u.test(l[0])) break; lin.push({ nome: l[0], cs: cab.map((_, i) => arruma(l[i + 1] || '', max)) }); }
    return lin.length ? { cab, lin } : null;
  }
  // Destinos: c:id:período, m:id:período (média pronta), n:período (nota pronta), r:período, f (final), '' (ignorar)
  function mapear(cab, s, atual, lembrado) {
    const out = cab.map(h => {
      const T = norm(h).replace(/\s+/g, ' '); if (!T) return { d: '' };
      const J = T.replace(/\s/g, '');
      let m = T.match(/(\d)\s*[º°ªOA.]*\s*(BIM|TRI|SEM|PER|ETA|UNI)/); const pi = m && +m[1] <= s.n ? +m[1] - 1 : null;
      const resto = m ? T.replace(/\d\s*[º°ªOA.]*\s*(BIM|TRI|SEM|PER|ETA|UNI)\w*/, '').trim() : T;
      const esc = x => norm(x).replace(/\s/g, '').replace(/[^\w]/g, '\\$&');
      if (s.final.tipo !== 'nenhuma' && J === norm(s.final.sigla).replace(/\s/g, '')) return { d: 'f' };
      for (const c of [...s.comps, ...(s.rec.tipo !== 'nenhuma' ? [{ id: '\0rec', sigla: s.rec.sigla, nome: 'Recuperação' }] : [])]) {
        const rec = c.id === '\0rec', R = resto.replace(/\s/g, '');
        const mk = (i, media) => rec ? `r:${i}` : `${media ? 'm' : 'c'}:${c.id}:${i}`;
        if (R === norm(c.sigla).replace(/\s/g, '') || (c.nome && R === norm(c.nome).replace(/\s/g, ''))) return pi != null ? { d: mk(pi) } : { rep: c.id, mk };
        m = J.match(new RegExp('^' + esc(c.sigla) + '(\\d)(?:[-_.](\\d+))?$'));
        if (m && +m[1] >= 1 && +m[1] <= s.n) return { d: mk(+m[1] - 1, c.varias && !m[2]), so: c.varias && !m[2] ? `c:${c.id}:${+m[1] - 1}` : null };
      }
      if (pi != null && (!resto || /^(NOTA|MEDIA|N|M)$/.test(resto))) return { d: 'n:' + pi };
      m = J.match(/^(?:NOTA|MEDIA|N|B|T|MB|MT)?(\d)[º°ªO]?(?:B|T)?$/);
      if (m && J.length > 1 && +m[1] >= 1 && +m[1] <= s.n) return { d: 'n:' + (+m[1] - 1) };
      return { d: '' };
    });
    const rep = {}; out.forEach(o => { if (o.rep) (rep[o.rep] ??= []).push(o); });
    for (const l of Object.values(rep)) l.forEach((o, k) => { o.d = o.mk(l.length > 1 && l.length <= s.n ? k : atual); });
    // "AP1" sozinho é a prova; junto de "AP1-1, AP1-2" é a média oficial delas.
    out.forEach(o => { if (o.so && !out.some(q => q !== o && q.d === o.so)) o.d = o.so; });
    return out.map((o, i) => lembrado?.[norm(cab[i])] ?? o.d);
  }
  const parecido = (a, b) => { // tolera uma letra lida errada em nomes longos
    a = norm(a).replace(/[^A-Z0-9]/g, ''); b = norm(b).replace(/[^A-Z0-9]/g, ''); if (a === b) return true;
    if (a.length !== b.length || a.length < 6 || a.slice(-1) !== b.slice(-1)) return false; let d = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++; return d <= 1;
  };
  // Junta duas fotos do mesmo boletim: mais matérias (linhas) ou mais notas (colunas).
  function juntar(A, B) {
    if (!A) return B; if (!B) return A;
    const G = { cab: [...A.cab], lin: A.lin.map(l => ({ ...l, cs: l.cs.map(c => ({ ...c })) })) }, h = B.cab.map(norm), pares = B.lin.filter(l => G.lin.some(x => parecido(x.nome, l.nome))).length;
    const usados = new Set(), porNome = h.every(Boolean) && h.some(x => G.cab.some(y => norm(y) === x)), porOrdem = !porNome && pares < B.lin.length / 2 && B.cab.length === A.cab.length && !h.some(Boolean);
    const para = h.map((x, j) => { if (porOrdem) return j; if (porNome) { const k = G.cab.findIndex((y, i) => norm(y) === x && !usados.has(i)); if (k >= 0) { usados.add(k); return k; } } G.cab.push(B.cab[j]); G.lin.forEach(l => l.cs.push({ v: '', duv: false })); usados.add(G.cab.length - 1); return G.cab.length - 1; });
    for (const l of B.lin) { let m = G.lin.find(x => parecido(x.nome, l.nome)); if (!m) G.lin.push(m = { nome: l.nome, cs: G.cab.map(() => ({ v: '', duv: false })) });
      l.cs.forEach((c, j) => { const o = m.cs[para[j]]; if (!o.v) m.cs[para[j]] = { ...c }; else if (c.v && c.v !== o.v) o.duv = true; }); }
    return G;
  }
  // Duas leituras da mesma foto: uma completa a outra, e onde discordam o campo fica marcado.
  function reforca(A, B) {
    if (!A || !B) return A || B; const cheio = G => G.lin.reduce((n, l) => n + l.cs.filter(c => c.v).length, 0);
    if (cheio(B) > cheio(A)) [A, B] = [B, A]; if (A.cab.length !== B.cab.length) return A;
    const mesmo = (a, b) => parecido(a, b) || a.length > 3 && b.length > 3 && (norm(a).startsWith(norm(b) + ' ') || norm(b).startsWith(norm(a) + ' '));
    const lin = A.lin.map(l => ({ ...l, cs: l.cs.map(c => ({ ...c })) }));
    for (const l of B.lin) { const m = lin.find(x => mesmo(x.nome, l.nome)); if (!m) continue; if (/ [A-Z\d]{1,3}$/.test(m.nome) && norm(m.nome).startsWith(norm(l.nome) + ' ') && !/ (I{1,3}|IV|V)$/.test(m.nome)) m.nome = l.nome;
      l.cs.forEach((c, j) => { const o = m.cs[j]; if (!o.v && c.v) m.cs[j] = { v: c.v, duv: true }; else if (c.v && c.v !== o.v) o.duv = true; }); }
    return { cab: A.cab.map((h, j) => h || B.cab[j]), lin };
  }
  // Junta as palavras da foto em linhas de texto.
  function linhas(ws) {
    ws = ws.filter(w => String(w.t).trim()); if (!ws.length) return '';
    const a = -med(ws.map(w => w.a || 0)) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), H = med(ws.map(w => w.h)) || 1, L = [];
    for (const w of ws.map(w => ({ t: w.t, x: w.x * c - w.y * s, y: w.x * s + w.y * c })).sort((p, q) => p.y - q.y)) { const l = L.find(l => Math.abs(l.y - w.y) < 0.6 * H); l ? l.w.push(w) : L.push({ y: w.y, w: [w] }); }
    return L.map(l => l.w.sort((p, q) => p.x - q.x).map(w => w.t).join(' ')).join('\n');
  }
  const NUMS = { UM: 1, UMA: 1, DOIS: 2, DUAS: 2, TRES: 3, QUATRO: 4, CINCO: 5, SEIS: 6 };
  const PER = [['BIMESTR', 'Bimestre', 4], ['TRIMESTR', 'Trimestre', 3], ['SEMESTR', 'Semestre', 2], ['ETAPA', 'Etapa', 3], ['UNIDADE', 'Unidade', 3], ['PERIODO', 'Período', 4]];
  const VOCAB = [['PROVA', 'Prova'], ['TRABALHO', 'Trab'], ['TESTE', 'Teste'], ['SIMULADO', 'Simul'], ['PARTICIPACAO', 'Part'], ['SEMINARIO', 'Semin'], ['PROJETO', 'Projeto'], ['ATIVIDADE', 'Ativ'], ['CADERNO', 'Caderno'], ['REDACAO', 'Redação'], ['TAREFA', 'Tarefa'], ['COMPORTAMENTO', 'Comp']];
  const N = '(\\d{1,3}(?:[.,]\\d{1,2})?)', nu = t => parseFloat(String(t).replace(',', '.'));
  // Lê uma descrição das regras ("3 trimestres, prova vale 7...") ou os títulos de um boletim.
  // Devolve um rascunho para a pessoa conferir; o que não achou fica com o valor comum.
  function regras(txt, base) {
    const s = JSON.parse(JSON.stringify(base)), achou = [], T = norm(txt).replace(/\b(UMA?|DOIS|DUAS|TRES|QUATRO|CINCO|SEIS)\b/g, m => NUMS[m]);
    let m; const add = t => achou.push(t);
    for (const [k, n, d] of PER) {
      if (k !== 'TRIMESTR' && !new RegExp('(^|[^A-Z])' + k).test(T) || !T.includes(k)) continue;
      const q = T.match(new RegExp('([1-6])\\s*' + k + '\\w*S\\b')), o = [...T.matchAll(new RegExp('([1-6])\\s*[º°ªOA.]*\\s*' + k, 'g'))].map(x => +x[1]);
      s.per = n; s.n = q ? +q[1] : o.length > 1 ? Math.max(...o) : d; add(`${s.n} ${n.toLowerCase()}${s.n > 1 ? 's' : ''}`); break;
    }
    if (!achou.length && (m = [...T.matchAll(/([1-6])\s*[º°ªO]?\s*(BIM|TRI|SEM)\b/g)]).length) { const p = PER.find(p => p[0].startsWith(m[0][2])); s.per = p[1]; s.n = m.length > 1 ? Math.max(...m.map(x => +x[1])) : p[2]; add(`${s.n} ${s.per.toLowerCase()}s`); }
    const semRec = /(SEM|NAO (TEM|HA|EXISTE)) (PROVA DE )?RECUPERACAO/.test(T);
    const partes = T.split(/\n|;|,(?!\d)|\.(?!\d)|\s\+\s|\sE\s(?=[^,;\n]*\d)/).map(x => x.trim()).filter(Boolean), cs = [];
    let un = null;
    for (const p of partes) {
      if (/PASSA|APROVA|MINIM|PRECISA TIRAR/.test(p) && (m = p.match(new RegExp(N + '(?!\\s*%)')))) { s.aprov = nu(m[1]); add(`passa com ${m[1]}`); continue; }
      if (/RECUPERA|\bREC\b|EXAME|FINAL|ANUAL|MEDIA|NOTA MAXIMA|FREQUENCIA|FALTA|PREMI|MEDALHA|ALAMAR|HONRA/.test(p)) { if (/NOTA MAXIMA/.test(p) && (m = p.match(new RegExp(N)))) { s.escala = nu(m[1]); add(`nota máxima ${m[1]}`); } continue; }
      const vale = p.match(new RegExp('^(?:[-•*]\\s*)?(?:AS?|OS?)?\\s*(?:([1-9])\\s+)?([A-Z][A-Z0-9 ()/-]{0,40}?)\\s*(?:QUE\\s+)?(?:VALE[MN]?\\w*|TEM|COM|:|=|-|\\()?\\s*(PESO)?\\s*(?:DE|:|=)?\\s*' + N + '\\s*(%|PONTOS?|PTS?)?\\)?(?: CADA)?$'));
      const de = !vale && p.match(new RegExp('^(?:.*?\\s)?' + N + '\\s*(%|PONTOS?|PTS?)\\s*(?:DE|DA|DO|PARA|EM|NA|NO)?\\s*(?:AS?\\s|OS?\\s)?([A-Z][A-Z0-9 ]{1,40})$'));
      const c = vale ? { q: +vale[1] || 1, nome: vale[2], u: vale[3] || vale[5], v: nu(vale[4]) } : de ? { q: 1, nome: de[3], u: de[2], v: nu(de[1]) } : null;
      if (!c || PER.some(q => c.nome.includes(q[0])) || !/[A-Z]{2}|P\d/.test(c.nome) || !(c.v > 0)) continue;
      if (/^(PONTO|PT)/.test(c.u || '')) un = 'pontos'; cs.push(c);
    }
    const nomeia = n => { n = n.trim().replace(/\s+/g, ' '); const v = VOCAB.find(v => n.startsWith(v[0])); const resto = v ? n.slice(v[0].length).replace(/^S\b/, '').trim() : ''; return { sigla: (v ? v[1] + (/^\d$/.test(resto) ? resto : resto ? ' ' + resto.slice(0, 6) : '') : n.length <= 6 ? n : n.slice(0, 6)).trim(), nome: n.charAt(0) + n.slice(1).toLowerCase() }; };
    if (!cs.length) { // sem valores: procura quantidades ("2 provas e 1 trabalho") e siglas de boletim (AP1-1, AE1...)
      for (const [k] of VOCAB) if ((m = T.match(new RegExp('(?:([1-9])\\s+)?' + k + '(?!\\w*\\s+FINAL)(S?)')))) cs.push({ q: m[1] ? +m[1] : m[2] ? 2 : 1, nome: k, v: 1 });
      if (!cs.length) { const sg = {}; for (const x of T.matchAll(/(?:^|\s)([A-Z]{1,4})([1-6])(-\d)?(?=\s|$)/g)) { const o = sg[x[1]] ??= { n: 0, k: false }; o.n = Math.max(o.n, +x[2]); if (x[3]) o.k = true; }
        for (const k in sg) { if (/^(N|M|B|T)?(P|F|PR|PF)$|^M|^N|^F/.test(k) && !/^P$/.test(k)) continue; if (/^(AR|REC|RP|RB|RT)$/.test(k)) { s.rec = { ...s.rec, tipo: 'media', sigla: k }; add('recuperação ' + k); continue; } cs.push({ q: sg[k].k ? 2 : 1, nome: k, v: 1 }); if (!achou.length && sg[k].n > 1) { s.n = sg[k].n; add(`${s.n} períodos`); } } }
    }
    if (cs.length) {
      const us = new Set(); s.comps = cs.slice(0, 8).map((c, i) => { const n = nomeia(c.nome); let g = n.sigla, k = 2; while (us.has(g.toUpperCase())) g = n.sigla + k++; us.add(g.toUpperCase());
        return { id: 'l' + i, sigla: g, nome: n.nome, tipo: 'nota', peso: c.v, varias: c.q > 1, max: Array(6).fill(un ? c.v * (c.q > 1 && /CADA/.test(T) ? c.q : 1) : '') }; });
      add('avaliações: ' + s.comps.map((c, i) => c.sigla + (un ? ` (${cs[i].v} pontos)` : cs.some(x => x.v !== 1) ? ` (${cs[i].u === '%' ? cs[i].v + '%' : 'peso ' + String(cs[i].v).replace('.', ',')})` : '')).join(', '));
      if (un) { const tot = s.comps.reduce((a, c) => a + c.max[0], 0); s.calc = 'soma'; s.anual = s.n > 1 && s.aprov > tot || /100 PONTOS/.test(T) && tot < 100 ? 'soma' : 'media'; if (!T.match(/PASSA|APROVA|MINIM/)) s.aprov = +(0.6 * (s.anual === 'soma' ? tot * s.n : tot)).toFixed(1); } else { s.calc = 'media'; if (s.anual === 'soma') s.anual = 'media'; if (s.aprov > s.escala) s.escala = 100; }
    }
    if (semRec) { s.rec.tipo = 'nenhuma'; add('sem recuperação'); }
    else { const p = partes.find(p => /RECUPERA|\bREC\b/.test(p) && !/FINAL/.test(p)); if (p) { s.rec.tipo = /MEDIA/.test(p) ? 'media' : 'substitui'; add('recuperação que ' + (s.rec.tipo === 'media' ? 'faz média' : 'substitui a nota')); } else if (cs.length && !achou.some(a => a.startsWith('recuperação'))) s.rec.tipo = 'nenhuma'; }
    if (/PROVA FINAL|EXAME|RECUPERACAO FINAL/.test(T)) { if (s.final.tipo === 'nenhuma') s.final.tipo = 'media'; add('prova final'); } else if (achou.length) s.final.tipo = 'nenhuma';
    return { sis: s, achou };
  }
  G.Leitor = { juntar, reforca, linhas, regras, deFoto, deTexto, mapear, arruma, norm };
})(typeof window === 'undefined' ? globalThis : window);
