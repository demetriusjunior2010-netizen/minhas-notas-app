(() => {
const M = Motor, $ = id => document.getElementById(id), { num } = M;
const VISIT = 'minhas-notas', ANTIGO = 'calc-notas-v1', UID = 'minhas-notas-uid', CONV = 'minhas-notas-convidado';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = x => JSON.parse(JSON.stringify(x));
const norm = Leitor.norm;

/* ---------- estado ---------- */
const novaMat = (name, p = []) => ({ name, skip: [], p, prf: '' });
function exemplo(sis) {
  const N = [8, 5.5, 9, 7.2, 4.8, 8.6], ms = M.mains(sis);
  return ['Português', 'Matemática', 'História', 'Geografia', 'Física', 'Inglês'].map((n, j) => novaMat(n, M.idx(sis).map(i => {
    const v = {}; if (i < Math.max(1, sis.n - 1)) ms.forEach((c, k) => { if (i === sis.n - 2 && k === ms.length - 1 && ms.length > 1 || sis.n === 1 && k) return; const x = fmtIn(Math.round((N[j] + (i + k) % 2 * 0.5) / 10 * M.cmax(sis, c, i) * 2) / 2); v[c.id] = c.varias ? [x] : x; });
    return { v };
  })));
}
const fmtIn = v => v == null ? '' : String(+(+v).toFixed(2)).replace('.', ',');
const novo = () => { const sis = M.preset('simples'); return { v: 2, sis, visto: false, modelos: [], anos: 7, goal: 'ap', custom: '', modo: 'per', per: -1, theme: 'auto', noite: '', dark: 'auto', subs: exemplo(sis), years: [], sample: true, t: 0, mapa: {} }; };
// Aceita os dados do app antigo (CM Notas) e traduz para o formato novo.
const premioNovo = o => ({ nome: 'Prêmio', min: '', quem: 'todas', piso: '', quando: 'periodo', obs: '', ...o });
// Garante que o sistema tem a lista de prêmios, com campos simples.
function arrumaSis(x) {
  if (!x || !Array.isArray(x.comps)) return x; const { destaque, ...s } = x, t = v => String(v ?? '').slice(0, 200);
  s.premios = (Array.isArray(s.premios) ? s.premios : destaque ? [premioNovo({ nome: s.id === 'militar' ? 'Alamar' : 'Destaque', min: destaque })] : []).slice(0, 5)
    .map(p => ({ nome: t(p.nome), min: num(p.min) ?? '', quem: p.quem === 'media' ? 'media' : 'todas', piso: num(p.piso) ?? '', quando: p.quando === 'ano' ? 'ano' : 'periodo', obs: t(p.obs) }));
  return s;
}
function migra(o) {
  if (!o || !Array.isArray(o.subs)) return null;
  if (o.sis) o = { ...o, sis: arrumaSis(o.sis), modelos: (Array.isArray(o.modelos) ? o.modelos : []).map(arrumaSis).filter(m => { try { return m.comps.every(c => /^[\w-]{1,40}$/.test(c.id)) && ['n', 'dec', 'escala', 'aprov'].every(k => typeof m[k] === 'number') && !M.valida(m).length; } catch (e) { return false; } }), goal: o.goal === 'de' ? 'p0' : o.goal };
  // Dados vindos de arquivo ou da conta: só passa o que tem o formato esperado.
  const nn = v => v == null || !isFinite(v) ? null : Number(v);
  if (o.sis && !(o.sis.comps || []).every(c => /^[\w-]{1,40}$/.test(c.id) && (c.alvo == null || /^[\w-]{1,40}$/.test(c.alvo)))) return null;
  if (o.sis) for (const k of ['n', 'dec', 'escala', 'aprov']) if (typeof o.sis[k] !== 'number') return null;
  o = { ...o, years: (Array.isArray(o.years) ? o.years : []).map(y => ({ ...y, ano: nn(y.ano) || 0, al: nn(y.al) || 0, med: nn(y.med), subs: (y.subs || []).map(x => ({ ...x, name: String(x.name ?? ''), b: (x.b || []).map(nn), nf: nn(x.nf), prf: nn(x.prf), nfr: nn(x.nfr) })) })) };
  if (o.v === 2) { if (!o.sis || !Array.isArray(o.sis.comps) || M.valida(o.sis).length) return null; const d = novo(); return { ...d, ...o, anos: Math.min(12, Math.max(1, Math.round(nn(o.anos) || 7))), mapa: o.mapa || {}, years: o.years || [], subs: o.subs.map(s => ({ ...novaMat(''), ...s })) }; }
  if (o.sample && !(o.years || []).length) return null;
  const ef = s => s.noae ?? /educa[cç][aã]o\s*f[ií]sica|^ed\.?\s*f[ií]s|^ef$/i.test(String(s.name || '').trim());
  return { ...novo(), sample: false, sis: M.preset('militar'), goal: o.goal === 6 ? 'ap' : o.goal === 8 || o.goal == null ? 'p0' : 'meta', custom: o.custom || '', modo: o.mode === 'ano' ? 'ano' : 'per', per: o.tri ?? -1,
    theme: o.theme || 'auto', dark: o.dark || 'auto', years: o.years || [], t: o.t || 0,
    subs: o.sample ? [] : o.subs.map(s => ({ ...novaMat(s.name), skip: ef(s) ? ['ae'] : [], prf: s.prf || '', p: (s.p || []).map(p => ({ v: { ap: p.aps || [], gip: p.gip ?? '', ae: p.ae ?? '' }, ov: { ap: p.map ?? '' }, rec: p.ar ?? '' })) })) };
}
const le = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
let conta = null, chave = VISIT, S, undo = null, ultimo = '', pronto = false;
const abertas = new Set(); let aba = 'notas';
// Movimento: mesma curva e tempos do estilo.css. RAPIDA nos toques de toda hora, NORMAL no resto.
const RAPIDA = 180, NORMAL = 340, calmo = matchMedia('(prefers-reduced-motion: reduce)');
const move = (el, quadros, ms) => calmo.matches || !el.animate ? null : el.animate(quadros, { duration: ms, easing: 'cubic-bezier(.45,.02,.15,1)' });
const desliza = (el, lado) => move(el, [{ opacity: .2, transform: `translateX(${lado * 22}px)` }, { opacity: 1, transform: 'none' }], RAPIDA);
// Matérias, prêmios e "Editar matéria" abrem e fecham crescendo, em vez de pular.
document.addEventListener('click', e => {
  const s = e.target.closest('summary'), d = s?.parentElement; if (!d || calmo.matches || !d.animate) return; e.preventDefault();
  const de = d.offsetHeight, abrir = !d.open || d.fechando; d.mov?.cancel(); d.fechando = !abrir; d.open = true;
  if (d.classList.contains('sj')) { const k = +d.id.slice(1); abrir ? abertas.add(k) : abertas.delete(k); d.classList.toggle('indo', !abrir); }
  const cheio = d.offsetHeight, borda = cheio - d.clientHeight, a = d.mov = d.animate([{ height: de + 'px', overflow: 'hidden' }, { height: (abrir ? cheio : s.offsetHeight + borda + parseFloat(getComputedStyle(d).paddingTop)) + 'px', overflow: 'hidden' }], { duration: d.classList.contains('sj') ? RAPIDA : NORMAL, easing: 'cubic-bezier(.45,.02,.15,1)' });
  a.onfinish = () => { if (d.mov !== a) return; d.mov = null; if (d.fechando) d.open = false; d.fechando = false; d.classList.remove('indo'); };
});
const uidSalvo = localStorage.getItem(UID);
if (uidSalvo && le(VISIT + ':' + uidSalvo)) chave = VISIT + ':' + uidSalvo;
S = migra(le(chave)) || (chave === VISIT && migra(le(ANTIGO))) || novo();
const grava = () => { try { localStorage.setItem(chave, JSON.stringify(S)); } catch (e) { $('sync').textContent = 'Não consegui salvar: o celular está sem espaço.'; } };
const nucleo = () => JSON.stringify({ ...S, t: 0 });
function save() { const j = nucleo(); if (j === ultimo) return; ultimo = j; if (pronto) S.t = Date.now(); grava(); if (pronto) agenda(); }
function troca(s) { S = s; ultimo = nucleo(); grava(); undo = null; $('aviso').hidden = true; abertas.clear(); render(); if (S.visto && !tp.hidden && tp.classList.contains('cheia')) fecha(); }
let sumir;
// Guarda como estava e mostra um aviso com Desfazer por alguns segundos.
const snap = txt => { undo = JSON.stringify(S); $('avisot').textContent = txt; $('aviso').hidden = false; clearTimeout(sumir); sumir = setTimeout(() => { $('aviso').hidden = true; undo = null; }, 12000); };

/* ---------- textos ---------- */
const f2 = v => v == null ? '–' : S.sis.arred === 'meio' ? fmtIn(v) : v.toFixed(S.sis.dec).replace('.', ',');
const g = fmtIn;
const fem = () => /^(etapa|unidade)$/i.test(S.sis.per);
const ord = i => (i + 1) + (fem() ? 'ª' : 'º');
const perN = i => `${ord(i)} ${S.sis.per.toLowerCase()}`;
const doP = i => (fem() ? 'da ' : 'do ') + perN(i), noP = i => (fem() ? 'na ' : 'no ') + perN(i);
const lista = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' e ' + a.at(-1);
const plain = h => { const d = document.createElement('div'); d.innerHTML = h; return d.textContent; };
const PZ = k => /^p\d$/.test(k) ? S.sis.premios[+k[1]] : null;
const metaV = k => k === 'ap' ? num(S.sis.aprov) : k === 'meta' ? num(S.custom) : num(PZ(k)?.min);
const metaN = k => k === 'ap' ? 'passar' : PZ(k) ? PZ(k).nome : 'a meta ' + g(metaV('meta'));
const metaC = k => k === 'ap' ? 'Passar' : PZ(k)?.nome || 'Meta';
const metas = () => ['ap', ...S.sis.premios.map((_, i) => 'p' + i), ...(metaV('meta') != null ? ['meta'] : [])];
const regraP = (p, s) => `${p.quem === 'media' ? `média geral de ${g(num(p.min))} ou mais${num(p.piso) != null ? `, sem nenhuma matéria abaixo de ${g(num(p.piso))}` : ''}` : `${g(num(p.min))} ou mais em todas as matérias`}, ${p.quando === 'ano' ? 'na média final' : 'em cada ' + s.per.toLowerCase()}`;
function curPer() {
  if (S.per >= 0 && S.per < S.sis.n) return S.per; let c = 0;
  S.subs.forEach(s => M.idx(S.sis).forEach(i => { if (M.per(S.sis, s, i).parcial != null) c = Math.max(c, i); })); return c;
}
function regras(s) {
  const ms = M.mains(s), un = x => x.map(c => esc(c.sigla)), pl = s.per.toLowerCase() + (s.n > 1 ? 's' : ''), out = [];
  const b = s.comps.filter(c => c.tipo === 'bonus');
  if (s.calc === 'soma') out.push(`A nota de cada ${esc(s.per.toLowerCase())} é a soma dos pontos de ${lista(un(ms))}.`);
  else { const w = ms.reduce((a, c) => a + (num(c.peso) || 0), 0); out.push(ms.length === 1 ? `A nota de cada ${esc(s.per.toLowerCase())} é ${ms[0].varias ? 'a média de ' : ''}${un(ms)}.` : `Nota de cada ${esc(s.per.toLowerCase())} = ${ms.map(c => `${Math.round((num(c.peso) || 0) / w * 100)}% ${esc(c.sigla)}`).join(' + ')}.`); }
  const vs = ms.filter(c => c.varias); if (vs.length && ms.length > 1) out.push(`Quando há mais de uma nota de ${lista(un(vs))}, vale a ${s.calc === 'soma' ? 'soma' : 'média'} delas.`);
  b.forEach(c => out.push(`${esc(c.sigla)} é bônus: soma ${c.alvo === 'nota' ? 'na nota do período' : 'em ' + esc(s.comps.find(x => x.id === c.alvo)?.sigla || '')}, sem passar do máximo.`));
  if (s.rec.tipo !== 'nenhuma') out.push(`Recuperação (${esc(s.rec.sigla)})${s.rec.ultimo ? '' : `, que não existe no último ${esc(s.per.toLowerCase())}`}: ${s.rec.tipo === 'media' ? 'faz média com a nota' : 'substitui a nota'}, e vale sempre a maior.`);
  if (s.n > 1) { const p = M.idx(s).map(i => M.peso(s, i)); out.push(s.anual === 'soma' ? `A média final é a soma dos ${s.n} ${esc(pl)}.` : `A média final é a média dos ${s.n} ${esc(pl)}${p.some(x => x !== p[0]) ? ' com pesos ' + p.map(g).join(', ') : ''}.`); }
  if (s.final.tipo !== 'nenhuma') { const f = s.final, m = num(f.min) ?? s.aprov; out.push(`Abaixo de ${g(s.aprov)}, há prova final (${esc(f.sigla)}): ${f.tipo === 'substitui' ? 'ela substitui a média se for maior' : f.tipo === 'peso' ? `a média vale ${g(num(f.pNF))} e a prova ${g(num(f.pRF))}` : 'faz média com a nota do ano'}. Passa com ${g(m)}.`); }
  out.push(`Para passar: ${g(s.aprov)} de ${g(M.ymax(s))}.`);
  s.premios.forEach(p => out.push(`Prêmio ${esc(p.nome)}: ${esc(regraP(p, s))}.${p.obs ? ' Também exige: ' + esc(p.obs) + '.' : ''}`));
  out.push(`${s.arred === 'meio' ? 'Notas arredondadas de 0,5 em 0,5' : `Notas com ${s.dec} casa${s.dec === 1 ? '' : 's'} decimal${s.dec === 1 ? '' : 'is'}${s.arred === 'baixo' ? ', sem arredondar para cima' : ''}`}.`);
  return out;
}

/* ---------- situação de cada matéria ---------- */
function pedido(q, i) { // texto do que falta tirar
  const soma = S.sis.calc === 'soma', v = g(q.v), st = M.passo(S.sis), val = st === 0.1 ? q.v.toFixed(1).replace('.', ',') : v;
  if (q.tipo === 'rec') return { t: `${S.sis.rec.sigla} ≥ ${val}`, w: `na ${S.sis.rec.sigla} ${doP(i)}`, val };
  if (q.tipo === 'final') return { t: `${S.sis.final.sigla} ≥ ${val}`, w: `na prova final`, val };
  const a = q.falta.map(x => x.c || x), um = a.length === 1, sg = [...new Set(a.map(c => c.sigla))];
  if (i == null) { const u = q.falta[0]; if (um) return { t: `${u.c.sigla} ${doP(u.i)} ≥ ${val}`, w: `em ${u.c.sigla} ${doP(u.i)}`, val }; return soma ? { t: `${val} dos ${g(q.ref)} pontos que faltam`, w: `dos ${g(q.ref)} pontos que faltam`, val } : { t: `média ${val} em tudo o que falta`, w: 'em tudo o que falta', val }; }
  if (soma && !um) return { t: `${val} de ${g(q.ref)} pontos (${sg.join(' + ')})`, w: `de ${g(q.ref)} pontos ${noP(i)}`, val };
  return { t: `${sg.join(' e ')} ≥ ${val}`, w: `em ${lista(sg)} ${doP(i)}`, val };
}
function situacao(s, k, modo, i) {
  const sis = S.sis, T = metaV(k), o = { st: 'go', txt: '', hard: null }, perto = q => q.v / (q.ref || 1) > Math.min(1, T / (M.ymax(sis) || 1)) + 0.1;
  const poe = (q, i) => { if (q.v <= 0) { o.st = 'ok'; o.txt = 'Garantida: qualquer nota serve'; return; } const p = pedido(q, i); o.txt = `Precisa: <b>${esc(p.t)}</b>`; o.hard = { ...p, f: q.v / (q.ref || 1) }; o.st = perto(q) || q.tipo !== 'nota' ? 'risk' : 'go'; };
  if (modo === 'per') {
    const x = M.per(sis, s, i), t = M.metaPer(sis, T, i, s), q = M.precisaPer(sis, s, i, T);
    o.v = x.fim ?? x.parcial; o.max = x.max; o.lab = x.fim != null ? (x.nrec != null && x.nrec > x.nota ? 'com ' + sis.rec.sigla : 'nota ' + doP(i)) : x.parcial != null ? 'até agora' : 'sem notas';
    if (M.ge(x.fim, t)) { o.st = 'ok'; o.txt = 'Garantida'; }
    else if (q && q.v != null) { poe(q, i); if (q.tipo === 'rec') o.txt = o.txt.replace('Precisa', 'Recuperação'); }
    else { o.st = 'risk'; o.txt = q ? (q.tipo === 'rec' ? `Nem com o máximo na ${esc(sis.rec.sigla)} chega a ${g(+t.toFixed(2))}` : `Nem com o máximo chega a ${g(+t.toFixed(2))}`) : `Ficou abaixo de ${g(+t.toFixed(2))}`; }
  } else {
    const y = M.ano(sis, s), t = M.metaAno(sis, T, s), q = M.precisaAno(sis, s, T); o.max = M.ymax(sis, s);
    const ps = y.pc.filter(x => x.fim != null).map(x => x.fim);
    o.v = y.nfr ?? y.nf ?? (ps.length ? (sis.anual === 'soma' ? ps.reduce((a, b) => a + b, 0) : M.rnd(ps.reduce((a, b) => a + b, 0) / ps.length, sis)) : null);
    o.lab = y.nfr != null ? 'após prova final' : y.nf != null ? 'média final' : ps.length ? 'até agora' : 'sem notas';
    if (M.ge(y.nf, t)) { o.st = 'ok'; o.txt = 'Garantida'; }
    else if (y.nfr != null) { const r = M.aprovado(sis, s, y) === 'recup'; o.st = r ? 'ok' : 'risk'; o.txt = r ? 'Aprovado na prova final' : 'Não alcançou na prova final'; }
    else if (q && q.v != null) { poe(q); if (q.tipo === 'final') o.txt = o.txt.replace('Precisa', 'Prova final'); }
    else { o.st = 'risk'; o.txt = !q ? `Média ${f2(y.nf)}: abaixo da meta` : q.tipo === 'final' ? `Nem com o máximo na ${esc(sis.final.sigla)} passa` : 'Nem com o máximo no que falta. Veja se dá para usar a recuperação'; }
  }
  return o;
}

/* ---------- temas ---------- */
const MET={iron:"--a:#1e2124;--b:#6a7077;--c:#d6dade;--d:#141618",bronze:"--a:#4a2a12;--b:#a0642e;--c:#f2c08a;--d:#3b2210",silver:"--a:#2c3138;--b:#8d97a3;--c:#f4f7fa;--d:#23272d",gold:"--a:#4a3305;--b:#c99a17;--c:#fff0b3;--d:#3a2803",diamond:"--a:#0f2a44;--b:#5fb3e6;--c:#ffffff;--d:#0b1f33",emerald:"--a:#042a1c;--b:#14b374;--c:#b8ffe0;--d:#021c12",sapphire:"--a:#061a4a;--b:#1f5ae6;--c:#c8dcff;--d:#030f2e",ruby:"--a:#3a030c;--b:#d0163a;--c:#ffc0cb;--d:#24020a",amethyst:"--a:#260a40;--b:#9a4ae0;--c:#ecd2ff;--d:#16052a",obsidian:"--a:#000;--b:#2a2633;--c:#a89cc8;--d:#050506",opal:"--a:#6f8aa6;--b:#c9b8ff;--c:#ffffff;--d:#7fd6c8",stellar:"--a:#02040f;--b:#2c1a66;--c:#b9c8ff;--d:#151f5a",phoenix:"--a:#3a0800;--b:#e4501a;--c:#ffe08a;--d:#9e1f00",legend:"--a:#2a0b4a;--b:#c0378f;--c:#fff6c8;--d:#2f6fd0",marshal:"--a:#3a2a00;--b:#e0b43a;--c:#ffffff;--d:#b08209"};
const TIERS=[['iron','Ferro',1],['bronze','Bronze',2],['silver','Prata',3],['gold','Ouro',4],['diamond','Diamante',5],['emerald','Esmeralda',7],['sapphire','Safira',9],['ruby','Rubi',11],['amethyst','Ametista',14],['obsidian','Obsidiana',17],['opal','Opala',20],['stellar','Estelar',24],['phoenix','Fênix',28],['legend','Lendário',32],['marshal','Mestre',35]];
const TC={iron:['#4a5056','#2e3236'],bronze:['#8a5426','#5c3818'],silver:['#5f6873','#3d434b'],gold:['#9a7410','#64490a'],diamond:['#2f6f9e','#1f4d70'],emerald:['#0b6a45','#074a30'],sapphire:['#1a4fd0','#103a9e'],ruby:['#9e0f26','#6a0a1a'],amethyst:['#6e2fb0','#4a1f7a'],obsidian:['#2a2633','#17141d'],opal:['#5f7f9e','#3d566e'],stellar:['#2c1a66','#151f5a'],phoenix:['#b8360d','#7e2008'],legend:['#6a2fb0','#46207a'],marshal:['#9a7410','#64490a']};
(function(){const fx=document.getElementById('fx');let h='';
 for(let k=0;k<16;k++)h+=`<i class="tw" style="left:${(k*37+11)%97}%;top:${(k*53+7)%88}%;animation-delay:${(k*0.37)%2.6}s;transform:scale(${.6+(k%3)*.2})"></i>`;
 for(let k=0;k<18;k++)h+=`<i class="em" style="left:${(k*29+5)%98}%;--dx:${(k%2?1:-1)*(10+k*3)}px;animation-delay:${(k*0.41)%7}s;animation-duration:${5+(k%4)}s"></i>`;
 fx.innerHTML=h;
})();

const temPremio = () => S.sis.premios.length > 0;
const totalP = () => M.porAno(S.sis) * S.anos;
// As cores especiais dependem dos prêmios do modelo: sem prêmio, não há conquista.
const niveis = () => { const n = M.niveis(totalP(), TIERS.length); return TIERS.map((t, i) => [t[0], t[1], n[i] ?? Infinity]); };
const tierOf = n => { let t = null; if (n > 0) niveis().forEach(x => { if (n >= x[2]) t = x; }); return t; };
const pl = n => `${n} conquista${n === 1 ? '' : 's'}`;
const THEMES = [['auto', 'Automática'], ['blue', 'Azul', '#2454d3', '#1b3a8c'], ['teal', 'Petróleo', '#0f5560', '#0a3940'], ['green', 'Verde', '#1f6b45', '#12432b'], ['purple', 'Roxo', '#4b2a7a', '#2f1a4d'], ['pink', 'Rosa', '#a02c62', '#661a3d'], ['red', 'Vermelho', '#8c1c24', '#5a0f16'], ['orange', 'Laranja', '#a34a12', '#69300c'], ['graphite', 'Grafite', '#33363b', '#1f2124'], ['black', 'Preto', '#111111', '#0a0a0a'], ];
const temas = () => [...THEMES, ...niveis().map(t => [t[0], t[1], TC[t[0]][0], TC[t[0]][1], t[2]])];
let preview = null, corDe = 'dia'; // corDe: qual cor a grade está mudando
const corAtual = () => corDe === 'noite' && S.noite ? S.noite : S.theme;
function destaques() {
  if (!S.subs.length || S.sample) return 0; return S.sis.premios.reduce((a, p) => a + (p.quando === 'ano' ? [null] : M.idx(S.sis)).filter(i => M.premio(S.sis, S.subs, p, i).estado === 'sim').length, 0);
}
const totalD = () => !temPremio() ? 0 : S.years.reduce((a, y) => a + (y.al || 0), 0) + destaques();
function applyTheme() {
  const tot = totalD(), tr = tierOf(tot), dark = S.dark === 'dark' || S.dark !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches, tema = dark && S.noite || S.theme, pick = preview || (tema === 'auto' ? (tr ? tr[0] : 'blue') : tema), th = temas().find(t => t[0] === pick && t[2] && (preview || !t[4] || tot >= t[4])) || THEMES[1];
  const de = document.documentElement; if (S.dark === 'auto') delete de.dataset.mode; else de.dataset.mode = S.dark;
  $('dianoite').innerHTML = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${dark ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500L19 19M5 19l1.500-1.500M17.500 6.500L19 5"/>' : '<path d="M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z"/>'}</svg>`; $('dianoite').setAttribute('aria-label', dark ? 'Mudar para o tema do dia' : 'Mudar para o tema da noite'); $('dianoite').onclick = () => { S.dark = dark ? 'light' : 'dark'; applyTheme(); save(); };
  const cor = dark ? th[3] : th[2];
  de.style.setProperty('--cor', cor); window.Ponte?.cor(cor);
  const med = MET[th[0]] ? th[0] : '', rk = med ? TIERS.findIndex(x => x[0] === med) + 1 : 0;
  [2, 3, 4, 5, 7, 9, 11, 13, 15].forEach(n => de.classList.toggle('r' + n, rk >= n));

  if (med) de.dataset.medal = med; else delete de.dataset.medal;
  $('cortxt').textContent = temPremio() ? `${pl(tot)}${tr ? ' · ' + tr[1] : ''}` : 'Dia, noite e a cor do app';
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
const botaoTema = t => { const tot = totalD(), lock = t[4] && tot < t[4], met = MET[t[0]]; return `<button class="cor" data-th="${t[0]}" aria-pressed="${corAtual() === t[0]}"${lock ? ` data-lock="1" aria-label="${t[1]}, bloqueada, precisa de ${pl(t[4])}"` : ''}><span class="sw${t[0] === 'auto' ? ' auto' : ''}${met ? ' metal' : ''}" style="${met || (t[2] ? 'background:' + t[2] : '')}"></span><b>${t[1]}</b>${t[4] ? `<small>${lock ? t[4] : '✓'}</small>` : ''}</button>`; };
function painelNiveis(tot) {
  const s = S.sis, T = totalP(), porA = M.porAno(s), px = niveis().find(t => tot < t[2]), semestre = s.n === 1 && /semestre/i.test(s.per), un = semestre ? 'semestre' : 'ano';
  const series = ['6º ano', '7º ano', '8º ano', '9º ano', '1º do médio', '2º do médio', '3º do médio'], ops = Array.from({ length: 12 }, (_, i) => i + 1).map(a => `<option value="${a}"${a === S.anos ? ' selected' : ''}>${a} ${un}${a > 1 ? 's' : ''}${!semestre && a <= 7 ? ` (do ${series[7 - a]} ao fim do médio)` : ''}</option>`).join('');
  return `<div class="nx"><b>${tot} de ${T} conquistas</b><div class="meter"><i style="width:${Math.min(100, tot / T * 100)}%"></i></div>${px ? `Próxima: <b>${px[1]}</b>, com ${px[2]}.` : 'Todas as cores liberadas!'}</div>
  <label class="campo"><span>Quanto tempo você fica na escola</span><select id="tanos">${ops}</select><small>${porA} por ${un} × ${S.anos} = ${T}. Conte a partir de quando começou a usar o app.</small></label><p class="shp">O número é quantas conquistas cada cor pede. Toque para ver como fica.</p><div class="cores">${temas().filter(t => MET[t[0]]).map(botaoTema).join('')}</div>`;
}
function toolTemas() {
  const tot = totalD();
  tb.innerHTML = `<h3 class="sec">Dia ou noite</h3><div class="modes">${[['light', 'Dia'], ['dark', 'Noite'], ['auto', 'Automático']].map(([k, n]) => `<button data-md="${k}" aria-pressed="${S.dark === k}">${n}</button>`).join('')}</div>
  <p class="shp" style="margin-top:8px">Automático segue o modo claro ou escuro do celular.</p>
  <h3 class="sec">Cor</h3><label class="chk"><input type="checkbox" id="duas"${S.noite ? ' checked' : ''}>Usar outra cor à noite</label>${S.noite ? `<div class="modes" style="margin-bottom:10px">${[['dia', 'Cor do dia'], ['noite', 'Cor da noite']].map(([k, n]) => `<button data-qc="${k}" aria-pressed="${corDe === k}">${n}</button>`).join('')}</div>` : ''}<div class="cores">${temas().filter(t => !MET[t[0]] && (t[0] !== 'auto' || temPremio())).map(botaoTema).join('')}</div>
  <h3 class="sec">Cores especiais</h3>${temPremio() ? painelNiveis(tot) : `<p class="shp">Estas cores são liberadas com prêmios, e o modelo <b>${esc(S.sis.nome)}</b> não tem nenhum. Se a sua escola tiver, cadastre em Prêmios.</p><button class="btn" data-tool="premios">Cadastrar prêmio</button>`}`;
  if ($('tanos')) { $('tanos').onchange = e => { S.anos = +e.target.value; applyTheme(); save(); guarda(toolTemas); }; }
  $('duas').onchange = e => { S.noite = e.target.checked ? S.theme : ''; corDe = e.target.checked ? 'noite' : 'dia'; applyTheme(); save(); guarda(toolTemas); };
  tb.querySelectorAll('[data-qc]').forEach(b => b.onclick = () => { corDe = b.dataset.qc; guarda(toolTemas); });
  tb.querySelectorAll('[data-md]').forEach(b => b.onclick = () => { S.dark = b.dataset.md; applyTheme(); save(); toolTemas(); });
  tb.querySelectorAll('[data-th]').forEach(b => b.onclick = () => {
    if (b.dataset.lock) { const t = temas().find(x => x[0] === b.dataset.th); preview = t[0]; applyTheme(); fecha(); mostra('notas'); $('pvtxt').textContent = `Prévia: ${t[1]}. Precisa de ${pl(t[4])} para usar.`; $('pvbar').hidden = false; scrollTo({ top: 0 }); return; }
    preview = null; $('pvbar').hidden = true; if (corDe === 'noite' && S.noite) S.noite = b.dataset.th; else S.theme = b.dataset.th; applyTheme(); save(); const y = tp.firstElementChild.scrollTop; toolTemas(); tp.firstElementChild.scrollTop = y;
  });
}
$('pvback').onclick = () => { preview = null; $('pvbar').hidden = true; applyTheme(); };

/* ---------- quadro de matérias ---------- */
const board = $('board');
function render() {
  const s = S.sis, bon = s.comps;
  board.innerHTML = S.subs.map((m, k) => `<details class="sj" id="s${k}"${abertas.has(k) ? ' open' : ''}><summary><span class="anel" id="nf${k}"></span><div class="nm"><span>${esc(m.name)}</span><div class="need" id="nd${k}"></div></div><svg class="ic ir" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg></summary>
  <div class="ed">${M.idx(s).map(i => { const p = m.p[i] || {}, d = `data-k="${k}" data-i="${i}"`; return `<div class="per" id="pe${k}_${i}"><h3>${esc(perN(i))}<span id="pb${k}_${i}"></span></h3>${bon.filter(c => !m.skip.includes(c.id)).map(c => {
    const M_ = s.calc === 'soma' && c.tipo !== 'bonus' ? ` <small>(até ${g(M.cmax(s, c, i))})</small>` : '', L = `${esc(c.sigla)}${c.tipo === 'bonus' ? ' <small>(bônus)</small>' : M_}`, raw = p.v?.[c.id];
    if (!c.varias) return `<div class="f"><label for="v${k}_${i}_${c.id}">${L}</label><input id="v${k}_${i}_${c.id}" inputmode="decimal" value="${esc(Array.isArray(raw) ? raw[0] : raw)}" ${d} data-c="${c.id}" data-f="v"></div>`;
    const a = [].concat(raw ?? []), n = Math.max(a.length, 2);
    return `<div class="f"><label>${L}</label><div class="aps">${Array.from({ length: n }, (_, j) => `<input inputmode="decimal" value="${esc(a[j])}" ${d} data-c="${c.id}" data-j="${j}" data-f="vs" aria-label="${esc(c.sigla)} ${j + 1}, ${esc(perN(i))}">`).join('')}<button class="btn" data-act="mais" ${d} data-c="${c.id}" aria-label="Mais uma nota de ${esc(c.sigla)}">+</button></div></div>${p.ov?.[c.id] ? `<div class="f"><label>Média ${esc(c.sigla)}</label><input inputmode="decimal" value="${esc(p.ov[c.id])}" ${d} data-c="${c.id}" data-f="ov" aria-label="Média oficial de ${esc(c.sigla)}"></div>` : ''}`; }).join('')}
  ${M.temRec(s, i) ? `<div class="f"><label for="r${k}_${i}">${esc(s.rec.sigla)}</label><input id="r${k}_${i}" inputmode="decimal" value="${esc(p.rec)}" ${d} data-f="rec"></div>` : ''}
  <div class="f"><label for="n${k}_${i}">Nota pronta</label><input id="n${k}_${i}" inputmode="decimal" placeholder="opcional" value="${esc(p.nota)}" ${d} data-f="nota"></div>
  <div class="pede" id="nx${k}_${i}" hidden></div></div>`; }).join('')}
  <div class="per" id="fi${k}"><h3>Final</h3><div class="fins" id="fn${k}"></div>${s.final.tipo !== 'nenhuma' ? `<div class="f"><label for="prf${k}">Prova final (${esc(s.final.sigla)})</label><input id="prf${k}" inputmode="decimal" value="${esc(m.prf)}" data-k="${k}" data-f="prf"></div>` : ''}</div>
  <details class="cfg"><summary>Editar matéria</summary><label class="campo"><span>Nome</span><input value="${esc(m.name)}" data-k="${k}" data-f="name"></label>${M.mains(s).length > 1 ? M.mains(s).map(c => `<label class="chk"><input type="checkbox" data-k="${k}" data-c="${c.id}" data-f="skip"${m.skip.includes(c.id) ? '' : ' checked'}>Tem ${esc(c.sigla)}</label>`).join('') : ''}<button class="btn perigo" data-act="del" data-k="${k}">Remover matéria</button></details></div></details>`).join('') || '<p class="vazio">Nenhuma matéria ainda.<br>Toque em <b>+ Adicionar</b>.</p>';
  const fim = s.n > 1 || s.final.tipo !== 'nenhuma';
  $('tris').innerHTML = fim ? M.idx(s).map(i => `<button data-t="${i}" aria-label="${esc(perN(i))}">${s.n > 1 ? ord(i) : esc(s.per)}</button>`).join('') + '<button data-t="fim">Final</button>' : '';
  $('subtxt').textContent = `${s.nome} · passa com ${g(s.aprov)}`; $('premtxt').textContent = s.premios.length ? lista(s.premios.map(p => p.nome)) : 'Nenhum';
  if (!fim) S.modo = 'per';
  update();
}
function update() {
  const s = S.sis; if (!metas().includes(S.goal)) S.goal = 'ap';
  const per = S.modo === 'per', i = curPer(), n = { ok: 0, go: 0, risk: 0 }, okn = []; let hard = null;
  $('tris').hidden = aba !== 'notas' || !$('tris').childElementCount; $('tris').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === (per ? String(i) : 'fim'))); $('tris').style.setProperty('--n', $('tris').childElementCount || 1); $('tris').style.setProperty('--i', per ? M.idx(s).indexOf(i) : $('tris').childElementCount - 1);
  $('goalg').innerHTML = metas().map(k => `<option value="${k}"${S.goal === k ? ' selected' : ''}>${esc(metaC(k))}: ${g(metaV(k))}</option>`).join('') + `<option value="nova">${metaV('meta') == null ? 'Outra meta…' : 'Mudar minha meta…'}</option>`;
  painelPremios(per ? i : null); $('sample').hidden = !S.sample;
  S.subs.forEach((m, k) => {
    const o = situacao(m, S.goal, S.modo, i); n[o.st]++; if (o.st === 'ok') okn.push(m.name); if (o.hard && (!hard || o.hard.f > hard.f)) hard = { ...o.hard, name: m.name };
    $('s' + k).className = 'sj ' + o.st + ($('s' + k).fechando ? ' indo' : ''); $('nf' + k).style.setProperty('--p', o.v == null ? 0 : Math.min(100, o.v / (o.max || 1) * 100)); $('nf' + k).textContent = f2(o.v); $('nd' + k).innerHTML = o.txt;
    $('fi' + k).hidden = per; $('fn' + k).innerHTML = M.idx(s).map(j => `<button data-t="${j}"><span>${esc(perN(j))}</span><b>${f2(M.per(s, m, j).fim)}</b></button>`).join('');
    M.idx(s).forEach(j => { const x = M.per(s, m, j); $(`pb${k}_${j}`).textContent = x.fim != null ? 'Nota ' + f2(x.fim) : x.parcial != null ? 'Até agora ' + f2(x.parcial) : '';
      const L = metas().map(q => [q, M.precisaPer(s, m, j, metaV(q))]).filter(z => z[1]), el = $(`nx${k}_${j}`); el.hidden = !L.length || x.parcial == null; $(`pe${k}_${j}`).hidden = !per || j !== i;
      el.innerHTML = L.map(([q, z]) => `${esc(metaC(q))} (${g(metaV(q))}): <b>${z.v == null ? 'não dá mais' : z.v <= 0 ? 'qualquer nota' : esc(pedido(z, j).t)}</b>`).join('<br>'); });
  });
  board.querySelectorAll('input[inputmode]').forEach(marca);
  const N = S.subs.length;
  $('painel').hidden = !N; $('big').textContent = `${n.ok} de ${N}`; $('bigcap').textContent = `garantida${n.ok === 1 ? '' : 's'} ${per ? (s.n > 1 ? noP(i) : '') : 'no ano'}`;
  $('barra').innerHTML = ['ok', 'go', 'risk'].filter(k => n[k]).map(k => `<i class="${k}" style="flex:${n[k]}"></i>`).join('');
  $('dificil').innerHTML = hard ? `Mais difícil: <b>${esc(hard.t)}</b> em ${esc(hard.name)}` : n.ok === N ? 'Tudo garantido! 🎉' : 'As que faltam já não alcançam esta meta.';
  applyTheme(); save();
}
function painelPremios(i) {
  const s = S.sis; $('premiado').innerHTML = S.subs.length ? s.premios.map(p => {
    const q = p.quando === 'ano' ? null : i ?? curPer(), r = M.premio(s, S.subs, p, q), onde = q == null ? 'no ano' : noP(q), nomes = a => esc(lista(a.slice(0, 4).map(m => m.name))) + (a.length > 4 ? ` e mais ${a.length - 4}` : '');
    const t = r.estado === 'sim' ? 'Conquistado! 🏅' : r.estado === 'nao' ? `Não dá mais ${esc(onde)}${r.presos.length ? `: ${nomes(r.presos)} não ${r.presos.length > 1 ? 'chegam' : 'chega'} à nota` : ''}.` : p.quem === 'media' ? `${r.media != null ? `Média geral até agora: <b>${f2(M.rnd(r.media, s))}</b>. ` : ''}${r.precisa != null ? `Precisa de média <b>${(Math.ceil(r.precisa * 10 - 1e-6) / 10).toFixed(1).replace('.', ',')}</b> nas que faltam.` : `Falta recuperar ${nomes(r.faltam)}.`}` : `<b>${r.bons} de ${r.N}</b> matérias já chegaram. Faltam: ${nomes(r.faltam)}.`;
    return `<details class="pz ${r.estado}"><summary><span>🏅 ${esc(p.nome)}</span><b>${r.estado === 'sim' ? 'Conquistado' : r.estado === 'nao' ? 'Não dá mais' : p.quem === 'media' ? 'Em jogo' : `${r.bons} de ${r.N}`}</b></summary><p>${t}</p><small>${esc(regraP(p, s))}${p.obs ? `. Também exige: ${esc(p.obs)} (o app não confere isso)` : ''}</small></details>`; }).join('') : '';
}
function marca(t) { // avisa quando a nota não é um número ou passa do máximo
  const d = t.dataset, s = S.sis, m = S.subs[+d.k]; if (!m) return; const i = +d.i, c = s.comps.find(c => c.id === d.c);
  const max = d.f === 'prf' ? M.ymax(s, m) : d.f === 'rec' || d.f === 'nota' || c?.tipo === 'bonus' ? M.pmax(s, i, m) : M.cmax(s, c, i), v = num(t.value), ruim = t.value.trim() !== '' && (v == null || v > max + 1e-9);
  t.setAttribute('aria-invalid', ruim); t.title = ruim ? `Use um número de 0 a ${g(max)}` : '';
}
board.addEventListener('input', e => {
  const t = e.target, d = t.dataset; if (!d.f || t.type === 'checkbox') return; const m = S.subs[+d.k]; S.sample = false;
  if (d.f === 'name') { m.name = t.value; t.closest('details').querySelector('.nm span').textContent = t.value; save(); return; }
  if (d.f === 'prf') m.prf = t.value;
  else { for (let j = 0; j <= +d.i; j++) m.p[j] ??= {}; const p = m.p[+d.i];
    if (d.f === 'vs') { const a = [].concat((p.v ??= {})[d.c] ?? []); for (let j = 0; j < +d.j; j++) a[j] ??= ''; a[+d.j] = t.value; p.v[d.c] = a; } else if (d.f === 'v') (p.v ??= {})[d.c] = t.value; else if (d.f === 'ov') (p.ov ??= {})[d.c] = t.value; else p[d.f] = t.value; }
  update();
});
board.addEventListener('change', e => { const d = e.target.dataset; if (d.f !== 'skip') return; const m = S.subs[+d.k]; const nv = m.skip.filter(x => x !== d.c); if (!e.target.checked) nv.push(d.c); if (M.mains(S.sis, { skip: nv }).length) { m.skip = nv; S.sample = false; } render(); });
board.addEventListener('toggle', e => { if (!e.target.classList.contains('sj') || e.target.fechando) return; const k = +e.target.id.slice(1); e.target.open ? abertas.add(k) : abertas.delete(k); }, true);
board.addEventListener('click', e => { const f = e.target.closest('[data-t]'); if (f) { periodo(f.dataset.t); return; } const b = e.target.closest('[data-act]'); if (!b) return; const d = b.dataset, m = S.subs[+d.k];
  if (d.act === 'mais') { for (let j = 0; j <= +d.i; j++) m.p[j] ??= {}; const v = m.p[+d.i].v ??= {}, a = [].concat(v[d.c] ?? []); while (a.length < 2) a.push(''); a.push(''); v[d.c] = a; }
  if (d.act === 'del') { snap(`${m.name} removida.`); S.subs.splice(+d.k, 1); abertas.clear(); S.sample = false; } render(); });
$('goalg').onchange = e => { const k = e.target.value; if (k === 'nova') { update(); abre('meta'); } else { S.goal = k; update(); } };
const periodo = t => { const era = S.modo === 'per' ? curPer() : 99, vai = t === 'fim' ? 99 : +t; if (t === 'fim') S.modo = 'ano'; else { S.modo = 'per'; S.per = +t; } update(); if (era !== vai) for (const x of [$('board'), $('big').parentElement]) desliza(x, vai > era ? 1 : -1); };
$('tris').onclick = e => { const b = e.target.closest('[data-t]'); if (b) periodo(b.dataset.t); };
const larguraTela = () => document.documentElement.clientWidth;
const ABAS = ['notas', 'analise', 'ajustes'], topoTela = document.querySelector('header');
let passando = null; // termina na hora a passagem de tela que ainda estiver andando
// Põe uma tela por cima do lugar dela, sem ocupar espaço, para as duas andarem lado a lado.
const solta = (el, x, y) => { el.hidden = false; el.classList.add('solta'); el.style.transform = `translate(${x}px,${y}px)`; };
const prende = el => { el.classList.remove('solta'); el.style.transform = ''; el.hidden = el.id !== 'aba-' + aba; };
// Anda com as duas telas até o lugar. "curva" muda quando o dedo já deu o impulso.
function passa(velha, nova, x0, xv, xn, y, ms, curva) {
  const o = { duration: ms, easing: curva || 'cubic-bezier(.45,.02,.15,1)' }, L = calmo.matches || !velha.animate ? [] : [velha.animate([{ transform: `translate(${x0}px,${y}px)` }, { transform: `translate(${xv}px,${y}px)` }], o), nova.animate([{ transform: `translate(${x0 + xn - xv}px,0)` }, { transform: `translate(${xn}px,0)` }], o)];
  const fim = passando = () => { if (passando !== fim) return; passando = null; L.forEach(a => a.cancel()); prende(velha); prende(nova); };
  L.length ? L[0].onfinish = fim : fim();
}
// dx: quanto o dedo já arrastou a tela
function mostra(a, dx) {
  passando?.(); const lado = Math.sign(ABAS.indexOf(a) - ABAS.indexOf(aba)), velha = $('aba-' + aba), y0 = scrollY, h0 = topoTela.offsetHeight; aba = a; for (const x of ['notas', 'analise', 'ajustes']) $('aba-' + x).hidden = x !== a;
  document.querySelectorAll('[data-aba]').forEach(b => b.dataset.aba === a ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  $('titulo').textContent = { notas: 'Minhas Notas', analise: 'Análise', ajustes: 'Ajustes' }[a]; $('tris').hidden = a !== 'notas' || !$('tris').childElementCount; scrollTo(0, 0); if (!lado) return;
  const nova = $('aba-' + a), W = larguraTela(), visto = Math.max(0, h0 - y0), h1 = topoTela.offsetHeight, solto = dx != null;
  if (visto !== h1) move(topoTela, [{ height: visto + 'px', overflow: 'hidden' }, { height: h1 + 'px', overflow: 'hidden' }], RAPIDA);
  const y = Math.min(0, h0 - y0); solta(velha, dx || 0, y); passa(velha, nova, dx || 0, -lado * W, 0, y, solto ? 240 : RAPIDA, solto && 'cubic-bezier(.2,.65,.2,1)');
}
// Deslizar o dedo para o lado troca de tela: Notas, Análise, Ajustes.
{
  const area = document.querySelector('main'); let g = null;
  const larga = () => { const q = g; g = null; if (!q?.viz) return; const velha = $('aba-' + aba), W = larguraTela(), x = q.x; velha.style.transform = ''; if (q.viz === velha) { move(velha, [{ transform: `translateX(${x}px)` }, { transform: 'none' }], NORMAL); return; }
    solta(velha, x, 0); velha.classList.remove('solta'); const a = q.viz; passa(a, velha, x + q.lado * W, q.lado * W, 0, q.y, 240, 'cubic-bezier(.2,.65,.2,1)'); };
  area.addEventListener('touchstart', e => {
    if (e.touches.length > 1) { larga(); return; } const t = e.touches[0];
    // As beiradas são do gesto de voltar do celular; com o teclado aberto a pessoa está digitando.
    if (t.clientX < 24 || t.clientX > larguraTela() - 24 || document.body.classList.contains('teclado')) { g = null; return; }
    g = { x0: t.clientX, y0: t.clientY, x: 0, pts: [[e.timeStamp, t.clientX]] };
  }, { passive: true });
  area.addEventListener('touchmove', e => {
    if (!g) return; const t = e.touches[0]; let x = t.clientX - g.x0; const y = t.clientY - g.y0;
    if (!g.indo) { if (Math.hypot(x, y) < 10) return; if (Math.abs(x) < 1.3 * Math.abs(y)) { g = null; return; } passando?.(); g.indo = true; g.x0 += Math.sign(x) * 10; x = t.clientX - g.x0; g.y = Math.max(0, scrollY - topoTela.offsetHeight); }
    if (e.cancelable) e.preventDefault();
    g.pts.push([e.timeStamp, t.clientX]); while (g.pts.length > 2 && e.timeStamp - g.pts[0][0] > 90) g.pts.shift();
    const velha = $('aba-' + aba), lado = x < 0 ? 1 : -1, id = ABAS[ABAS.indexOf(aba) + lado], viz = id ? $('aba-' + id) : velha;
    if (g.viz && g.viz !== viz && g.viz !== velha) prende(g.viz);
    if (viz === velha) x *= .2; // não tem tela desse lado: segura, como um elástico
    g.viz = viz; g.id = id; g.lado = lado; g.x = x; velha.style.transform = `translateX(${x}px)`; if (viz !== velha) solta(viz, x + lado * larguraTela(), g.y);
  }, { passive: false });
  area.addEventListener('touchend', e => {
    if (!g?.indo || !g.viz) { g = null; return; } const [a, b] = [g.pts[0], g.pts.at(-1)], v = e.timeStamp - b[0] > 80 ? 0 : (b[1] - a[1]) / Math.max(1, b[0] - a[0]), W = larguraTela();
    const vai = g.id && (Math.abs(g.x) > W * .3 && v * g.lado < .3 || Math.abs(g.x) > 24 && -v * g.lado > .35); if (!vai) { larga(); return; }
    const { id, x, viz } = g; g = null; $('aba-' + aba).style.transform = ''; prende(viz); mostra(id, x);
  });
  area.addEventListener('touchcancel', larga);
}
document.querySelector('.abas').onclick = e => { const b = e.target.closest('[data-aba]'); if (b) mostra(b.dataset.aba); };
// Com o teclado aberto, a barra de baixo sai da frente.
let alto = innerHeight, largo = innerWidth; addEventListener('resize', () => { if (innerWidth !== largo) { largo = innerWidth; alto = 0; } alto = Math.max(alto, innerHeight); document.body.classList.toggle('teclado', innerHeight < alto * .78); });
const limpaEx = () => { if (S.sample) { S.subs = []; S.sample = false; } };
const addS = () => { const v = $('newname').value.trim(); if (!v) { $('newname').focus(); return; } if (S.sample) snap('Exemplo trocado pelas suas matérias.'); limpaEx(); S.subs.push(novaMat(v)); abertas.clear(); abertas.add(S.subs.length - 1); render(); fecha(); mostra('notas'); $('s' + (S.subs.length - 1)).scrollIntoView({ block: 'center' }); };
$('undo').onclick = () => { if (!undo) return; S = JSON.parse(undo); undo = null; $('aviso').hidden = true; render(); if (!tp.hidden) fecha(); };
function toolAdd() {
  tb.innerHTML = `<div class="cartao" id="photo"><h3>Pelo boletim</h3><div class="mrow"><button class="btn pri" id="foto">Escolher fotos</button><button class="btn" id="camera">Tirar foto</button></div><p class="shp" id="pst" role="status">${DICA}</p><button class="link" data-tool="colar">Colar o texto do site da escola</button></div>
  <div class="cartao"><h3>Só uma matéria</h3><div class="mrow"><input id="newname" placeholder="Nome da matéria" aria-label="Nome da nova matéria" style="flex:1"><button class="btn pri" id="add">Adicionar</button></div></div>`;
  $('foto').onclick = () => foto(false); $('camera').onclick = () => foto(true); $('add').onclick = addS; $('newname').onkeydown = e => { if (e.key === 'Enter') addS(); };
}
function toolLimpa() {
  tb.innerHTML = '<div class="cartao"><p>Apaga as notas de todas as matérias deste ano. As matérias, os anos guardados e as suas configurações ficam.</p><button class="btn perigo" id="clear">Apagar todas as notas</button></div>';
  $('clear').onclick = () => { snap('Notas apagadas.'); S.sample = false; S.subs.forEach(s => { s.p = []; s.prf = ''; }); render(); fecha(); mostra('notas'); };
}
const toolRegras = () => { tb.innerHTML = `<div class="cartao" id="regras">${regras(S.sis).map(t => `<p>${t}</p>`).join('')}</div>`; };

/* ---------- janelas ---------- */
const tp = $('toolp'), tb = $('toolbody'); let volta = null;
const DICA = 'Pode escolher várias. Você confere tudo antes de salvar.';
let bv = false; // tela de boas-vindas aberta
const janela = (titulo, cheia) => { bv = false; $('aviso').hidden = true; undo = null; $('tooltitle').textContent = titulo; tp.classList.toggle('cheia', !!cheia); tp.hidden = false; topo(); };
const topo = () => { tp.scrollTop = 0; tp.firstElementChild.scrollTop = 0; };
const guarda = f => { const y = tp.firstElementChild.scrollTop, z = tp.scrollTop; f(); tp.firstElementChild.scrollTop = y; tp.scrollTop = z; };
const fecha = () => { tp.hidden = true; tp.classList.remove('cheia'); if (semEscolha() || !S.visto) { inicio(); return; } volta?.focus(); };
$('toolclose').onclick = fecha;
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !tp.hidden) window.__voltar(); });
window.__voltar = () => { if (!tp.hidden && bv) return false; if (!tp.hidden && !S.visto && tp.classList.contains('cheia')) { if (passo === 0) return false; inicio(); return true; } if (!tp.hidden) { fecha(); return true; } if (!$('pvbar').hidden) { $('pvback').click(); return true; } if (aba !== 'notas') { mostra('notas'); return true; } return false; };
function abre(k, b) { volta = b || null; tp.classList.toggle('rapida', k === 'add'); janela(TOOLS[k][0]); TOOLS[k][1](); $('toolclose').focus(); }
document.addEventListener('click', e => { const b = e.target.closest('[data-tool]'); if (b) abre(b.dataset.tool, b); });
const copia = async (t, msg, ok) => { try { await (window.Ponte ? Ponte.copiar(t) : navigator.clipboard.writeText(t)); msg.textContent = ok; } catch (e) { msg.textContent = 'Não consegui copiar.'; } };

function toolMeta() {
  const Y = M.ymax(S.sis);
  tb.innerHTML = `<p class="shp">Escolha a média que você quer alcançar em cada matéria (até ${g(Y)}).</p><div class="mrow"><label for="metain" style="color:var(--ink)">Minha meta</label><input id="metain" inputmode="decimal" value="${esc(g(metaV('meta')))}"><button class="btn pri" id="metaok">Usar esta meta</button>${metaV('meta') != null ? '<button class="btn" id="metadel">Remover meta</button>' : ''}</div><p class="shp erro" id="metamsg"></p>`;
  $('metaok').onclick = () => { const v = num($('metain').value); if (!(v > 0 && v <= Y)) { $('metamsg').textContent = `Digite uma nota até ${g(Y)}.`; return; } S.custom = String(v); S.goal = 'meta'; update(); fecha(); };
  if ($('metadel')) $('metadel').onclick = () => { S.custom = ''; S.goal = 'ap'; update(); fecha(); };
}

/* ---------- sistema de avaliação ---------- */
let D = null;
const campo = (l, k, v, o = {}) => `<label class="campo"><span>${l}</span><input data-s="${k}" value="${esc(v)}"${o.txt ? '' : ' inputmode="decimal"'}>${o.h ? `<small>${o.h}</small>` : ''}</label>`;
const sel = (l, k, v, ops) => `<label class="campo"><span>${l}</span><select data-s="${k}">${ops.map(([a, b]) => `<option value="${a}"${String(v) === String(a) ? ' selected' : ''}>${b}</option>`).join('')}</select></label>`;
const chk = (l, k, v) => `<label class="chk"><input type="checkbox" data-s="${k}"${v ? ' checked' : ''}>${l}</label>`;
let passo = 0, achado = null, ajusta = false; // ajusta: campos do modelo abertos
const cartao = (id, nome, desc, extra = '') => `<button class="opt" data-ed="${id}"${extra}><span>${esc(nome)}<small>${desc}</small></span></button>`;
function toolSistema() {
  passo = 0; D = null; achado = null; ajusta = false; const meu = !S.sample || S.visto;
  tb.innerHTML = `<p class="shp">Escolha o mais parecido, ou crie o seu.${meu ? ' Trocar não apaga notas, mas não converte a escala delas.' : ''}</p>
  <div class="opts">${meu ? cartao('atual', 'Continuar com o atual: ' + S.sis.nome, regras(S.sis)[0], ' aria-pressed="true"') : ''}
  <button class="opt novo" id="criarM"><span class="mais" aria-hidden="true">+</span><span>Criar o modelo da minha escola<small>Com foto ou digitando</small></span></button>
  ${S.modelos.map((m, k) => `<div class="linha">${cartao('m' + k, m.nome, regras(m)[0])}<button class="btn sm" data-rmm="${k}" aria-label="Remover o modelo ${esc(m.nome)}">Remover</button></div>`).join('')}
  ${M.PRESETS.map(p => cartao(p.id, p.nome, p.desc)).join('')}</div>${!S.visto && N && !conta ? '<p class="shp" style="margin-top:16px">Já usa o app em outro celular? <button class="btn sm" data-tool="conta">Entrar na minha conta</button></p>' : ''}`;
  tb.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => { const k = b.dataset.ed; D = k === 'atual' ? clone(S.sis) : /^m\d+$/.test(k) ? clone(S.modelos[+k.slice(1)]) : M.preset(k); topo(); editor(); });
  tb.querySelectorAll('[data-rmm]').forEach(b => b.onclick = () => { S.modelos.splice(+b.dataset.rmm, 1); save(); guarda(toolSistema); });
  $('criarM').onclick = criar;
}
// Falta escolher entre conta e convidado (só quando o login está ligado).
const semEscolha = () => !!N && !conta && !localStorage.getItem(UID) && !localStorage.getItem(CONV);
function bemVindo() {
  volta = null; janela('Como você quer usar?', true); bv = true;
  tb.innerHTML = `<p class="shp">Escolha onde guardar as suas notas. Dá para mudar depois.</p><div class="opts"><button class="opt novo" data-tool="conta"><span>Entrar ou criar conta<small>Suas notas aparecem em qualquer celular em que você entrar</small></span></button><button class="opt" id="convidado"><span>Continuar como convidado<small>Sem e-mail e sem senha. As notas ficam só neste celular</small></span></button></div><p class="shp" style="margin-top:16px">Como convidado, se você desinstalar o app ou perder o celular, as notas se perdem. Dá para criar uma conta depois sem perder nada.</p>`;
  $('convidado').onclick = () => { localStorage.setItem(CONV, '1'); fecha(); };
}
const inicio = () => { if (semEscolha()) { bemVindo(); return; } volta = null; janela('Como sua escola avalia?', true); toolSistema(); };
function criar() {
  passo = 1; topo();
  tb.innerHTML = `<p class="shp">Mostre as regras e o app monta um rascunho para você conferir.</p><h3 class="sec">Com foto</h3><p class="shp">Das regras de avaliação ou do boletim. Pode ser mais de uma.</p><div class="mrow"><button class="btn pri" data-mf="0">Escolher fotos</button><button class="btn" data-mf="1">Tirar foto</button></div>
  <h3 class="sec">Digitando</h3><textarea class="res" id="mtxt" style="min-height:130px" aria-label="Regras da escola" placeholder="Ex.: 3 trimestres. Prova vale 7, trabalho vale 3. Passa com 6. Recuperação substitui a nota. Tem prova final."></textarea><div class="mrow"><button class="btn pri" id="mler">Montar modelo</button></div><p class="shp" id="cmsg" role="status"></p>
  <h3 class="sec">Do zero</h3><div class="mrow"><button class="btn" id="mzero">Preencher tudo à mão</button><button class="btn" id="mvolta">Voltar</button></div>`;
  const vai = txt => { const base = { ...M.preset('simples'), id: 'meu', nome: 'Minha escola' }, r = Leitor.regras(txt, base); if (!r.achou.length) return false; D = r.sis; achado = r.achou; ajusta = true; topo(); editor(); return true; };
  $('mler').onclick = () => { if (!vai($('mtxt').value)) $('cmsg').textContent = 'Não entendi. Escreva como no exemplo: quantos períodos, quanto vale cada avaliação e a nota para passar.'; };
  $('mzero').onclick = () => { D = { ...M.preset('simples'), id: 'meu', nome: 'Minha escola' }; achado = null; ajusta = true; topo(); editor(); }; $('mvolta').onclick = () => { topo(); toolSistema(); };
  tb.querySelectorAll('[data-mf]').forEach(b => b.onclick = async () => { const msg = $('cmsg'); if (!window.Ponte?.foto) { msg.textContent = 'A leitura de foto só funciona no app instalado no celular.'; return; } msg.textContent = 'Lendo…';
    try { const cam = b.dataset.mf === '1', { fotos } = await Ponte.foto(cam), t = fotos.map(Leitor.linhas).join('\n').trim(), cx = $('mtxt'), junto = [cx.value.trim(), t].filter(Boolean).join('\n').slice(0, 6000);
      if (!t) msg.textContent = 'Não achei texto nessa foto. Tente mais perto e com boa luz.'; else if (cam) { cx.value = junto; msg.textContent = 'Li a foto e pus o texto na caixa acima. Se faltou algo, tire outra; se está tudo aí, toque em Montar modelo.'; } else if (!vai(junto)) { cx.value = junto; msg.textContent = 'Li o texto, mas não entendi as regras. Ajuste o texto na caixa acima ou preencha à mão.'; } }
    catch (e) { msg.textContent = e.message === 'cancelado' ? 'Nenhuma foto escolhida.' : 'Não consegui ler essa imagem. Tente outra ou digite.'; } });
}
function editaPremios(fim, rotulo) {
  passo = 2; const s = D, Y = M.ymax(s);
  tb.innerHTML = `<p class="shp">Alamar, medalha, quadro de honra… Se a sua escola não tem, deixe vazio.</p>${s.premios.map((p, k) => `<div class="per" style="margin-bottom:10px">${campo('Nome do prêmio', `${k}.nome`, p.nome, { txt: 1 })}${sel('Como se ganha', `${k}.quem`, p.quem, [['todas', 'Nota mínima em todas as matérias'], ['media', 'Média geral de todas as matérias']])}<div class="g2">${campo(p.quem === 'media' ? 'Média geral mínima' : 'Nota mínima', `${k}.min`, g(num(p.min)), { h: `De 0 a ${g(Y)}` })}${sel('Quando', `${k}.quando`, p.quando, [['periodo', 'A cada ' + esc(s.per.toLowerCase())], ['ano', 'No fim do ano']])}</div>${p.quem === 'media' ? campo('Nenhuma matéria abaixo de', `${k}.piso`, g(num(p.piso)), { h: 'Opcional' }) : ''}${campo('Outras exigências', `${k}.obs`, p.obs, { txt: 1, h: 'Opcional. Ex.: bom comportamento. O app só lembra você, não confere.' })}<button class="btn sm" data-rp="${k}">Remover prêmio</button></div>`).join('')}
  ${s.premios.length < 5 ? '<button class="opt novo" id="maisP"><span class="mais" aria-hidden="true">+</span><span>Adicionar prêmio</span></button>' : ''}<p class="erro" id="erroP" role="status"></p><div class="mrow"><button class="btn pri" id="okP">${rotulo || (s.premios.length ? 'Concluir' : 'Minha escola não tem prêmio')}</button><button class="btn" id="voltaP">Voltar</button></div>`;
  tb.querySelectorAll('[data-s]').forEach(t => { const [k, c] = t.dataset.s.split('.'); t.addEventListener('input', () => { s.premios[+k][c] = t.value; $('erroP').textContent = ''; }); if (t.dataset.s.endsWith('quem')) t.addEventListener('change', () => guarda(() => editaPremios(fim, rotulo))); });
  tb.querySelectorAll('[data-rp]').forEach(b => b.onclick = () => { s.premios.splice(+b.dataset.rp, 1); guarda(() => editaPremios(fim, rotulo)); });
  if ($('maisP')) $('maisP').onclick = () => { s.premios.push(premioNovo({ nome: s.premios.length ? 'Prêmio ' + (s.premios.length + 1) : 'Prêmio', min: +(Y * .8).toFixed(1) })); guarda(() => editaPremios(fim, rotulo)); };
  $('voltaP').onclick = () => rotulo ? fecha() : (topo(), $('tooltitle').textContent = 'Avaliação', editor());
  $('okP').onclick = () => { const e = [...M.valida(s), ...(s.premios.some(p => !p.nome.trim()) ? ['Todo prêmio precisa de um nome.'] : []), ...(s.premios.some(p => p.piso !== '' && !(num(p.piso) <= Y)) ? ['Confira o campo "Nenhuma matéria abaixo de".'] : [])]; if (e.length) { $('erroP').textContent = e.join(' '); return; } D = arrumaSis(s); fim(); };
}
function toolPremios() { D = clone(S.sis); editaPremios(() => { snap('Prêmios salvos.'); S.sis = D; render(); fecha(); }, 'Salvar'); }
function usaSistema() {
  if (S.visto) snap('Modelo trocado.'); const ex = S.sample; S.sis = clone(D); S.visto = true; S.per = -1; if (metaV('meta') > M.ymax(S.sis)) S.custom = '';
  if (S.sis.id === 'meu') S.sis.id = 'meu-' + Date.now().toString(36);
  if (/^meu/.test(S.sis.id)) { const k = S.modelos.findIndex(m => m.id === S.sis.id); if (k < 0) S.modelos.push(clone(S.sis)); else S.modelos[k] = clone(S.sis); }
  S.goal = S.sis.premios.length ? 'p0' : 'ap'; if (ex) S.subs = exemplo(S.sis); S.subs.forEach(m => { if (!M.mains(S.sis, m).length) m.skip = []; }); render(); fecha();
}
function editor() {
  passo = 2; const s = D, soma = s.calc === 'soma', bs = M.mains(s);
  tb.innerHTML = `${achado ? `<p class="shp"><b>Entendi isto:</b> ${esc(achado.join('; '))}. Confira tudo abaixo antes de continuar, porque a leitura pode errar.</p>` : ''}<div class="nx" id="resumoS"></div><p class="erro" id="erroS"></p><div class="mrow"><button class="btn pri" data-usar>Continuar</button><button class="btn" id="voltaS">Ver modelos</button></div>
  <details class="cfg" id="ajustaD"${ajusta ? ' open' : ''}><summary>Ajustar as regras</summary><h3 class="sec">Geral</h3>${campo('Nome (ex.: nome da escola)', 'nome', s.nome, { txt: 1 })}<div class="g2">${sel('O ano é dividido em', 'per', s.per, ['Bimestre', 'Trimestre', 'Semestre', 'Etapa', 'Unidade', 'Período'].map(x => [x, x + 's']))}${sel('Quantos', 'n', s.n, [1, 2, 3, 4, 5, 6].map(x => [x, x]))}
  ${sel('Como a nota é formada', 'calc', s.calc, [['media', 'Média com pesos'], ['soma', 'Soma de pontos']])}${soma ? '' : campo('Nota máxima', 'escala', g(s.escala))}${campo('Média para passar', 'aprov', g(num(s.aprov)))}</div>
  <h3 class="sec">Avaliações de cada ${esc(s.per.toLowerCase())}</h3>${s.comps.map((c, k) => `<div class="per" style="margin-bottom:10px"><div class="g2">${campo('Sigla', `comps.${k}.sigla`, c.sigla, { txt: 1 })}${campo('Nome', `comps.${k}.nome`, c.nome, { txt: 1 })}${sel('Tipo', `comps.${k}.tipo`, c.tipo, [['nota', 'Vale nota'], ['bonus', 'Bônus (ponto extra)']])}
   ${c.tipo === 'bonus' ? sel('Soma em', `comps.${k}.alvo`, c.alvo, [['nota', 'Nota do período'], ...bs.map(b => [b.id, esc(b.sigla)])]) : soma ? '' : campo('Peso', `comps.${k}.peso`, g(num(c.peso)))}</div>
   ${c.tipo !== 'bonus' && soma ? `<span style="font-size:14px">Quantos pontos vale em cada ${esc(s.per.toLowerCase())}</span><div class="pts">${M.idx(s).map(i => `<input data-s="comps.${k}.max.${i}" inputmode="decimal" value="${esc(g(num(c.max?.[i])))}" aria-label="Pontos ${i + 1}">`).join('')}</div>` : ''}
   ${c.tipo !== 'bonus' ? chk(`Pode ter várias notas (vale a ${soma ? 'soma' : 'média'})`, `comps.${k}.varias`, c.varias) : ''}<button class="btn sm" data-rm="${k}">Remover ${esc(c.sigla)}</button></div>`).join('')}<button class="btn" id="maisC">Adicionar avaliação</button>
  <h3 class="sec">Recuperação do ${esc(s.per.toLowerCase())}</h3>${sel('Como funciona', 'rec.tipo', s.rec.tipo, [['nenhuma', 'Não tem'], ['media', 'Faz média com a nota'], ['substitui', 'Substitui a nota, se for maior']])}${s.rec.tipo === 'nenhuma' ? '' : `${campo('Sigla', 'rec.sigla', s.rec.sigla, { txt: 1 })}${chk('Também existe no último período', 'rec.ultimo', s.rec.ultimo)}`}
  <h3 class="sec">Fim do ano</h3>${s.n > 1 ? sel('A média final é', 'anual', s.anual, [['media', 'A média dos períodos'], ['soma', 'A soma dos períodos']]) + (s.anual === 'media' ? `<span style="font-size:14px">Peso de cada período</span><div class="pts" style="margin-bottom:12px">${M.idx(s).map(i => `<input data-s="pesos.${i}" inputmode="decimal" value="${esc(g(M.peso(s, i)))}" aria-label="Peso ${i + 1}">`).join('')}</div>` : '') : ''}
  ${sel('Prova final (para quem não passou)', 'final.tipo', s.final.tipo, [['nenhuma', 'Não tem'], ['media', 'Faz média com a nota do ano'], ['peso', 'Média com pesos'], ['substitui', 'Substitui, se for maior']])}${s.final.tipo === 'nenhuma' ? '' : `<div class="g2">${campo('Sigla', 'final.sigla', s.final.sigla, { txt: 1 })}${campo('Mínimo para passar', 'final.min', g(num(s.final.min)), { h: 'Vazio: igual à média para passar' })}${s.final.tipo === 'peso' ? campo('Peso da nota do ano', 'final.pNF', g(num(s.final.pNF))) + campo('Peso da prova final', 'final.pRF', g(num(s.final.pRF))) : ''}</div>`}
  <h3 class="sec">Arredondamento</h3><div class="g2">${sel('Casas decimais', 'dec', s.dec, [[0, 'Nenhuma (8)'], [1, 'Uma (7,5)'], [2, 'Duas (7,25)']])}${sel('Como arredonda', 'arred', s.arred, [['perto', 'Para o mais próximo'], ['baixo', 'Nunca para cima'], ['meio', 'De 0,5 em 0,5']])}</div>${chk('Arredondar também as médias parciais', 'parc', s.parc)}
  <div class="mrow"><button class="btn pri" data-usar>Continuar</button></div></details>`;
  $('ajustaD').ontoggle = e => { ajusta = e.target.open; };
  const pinta = () => { const e = M.valida({ ...D, premios: [] }); $('erroS').textContent = e.join(' '); $('resumoS').innerHTML = e.length ? 'Corrija os campos abaixo para continuar.' : regras(D).join('<br>'); tb.querySelectorAll('[data-usar]').forEach(b => b.disabled = !!e.length); };
  const numerico = /^(escala|aprov|n|dec)$/;
  const poe = t => { const c = t.dataset.s.split('.'), u = c.pop(); let o = D; c.forEach(x => o = o[x] ??= []); o[u] = t.type === 'checkbox' ? t.checked : numerico.test(t.dataset.s) ? num(t.value) ?? 0 : t.value; if (D.n === 1) D.anual = 'media'; };
  tb.querySelectorAll('[data-s]').forEach(t => { t.addEventListener('input', () => { poe(t); pinta(); }); if (t.tagName === 'SELECT') t.addEventListener('change', () => { 
    if (t.dataset.s === 'calc' && D.calc === 'soma') D.comps.forEach(c => { if (!c.max?.length) c.max = M.idx(D).map(() => ''); });
    if (/tipo$/.test(t.dataset.s)) D.comps.forEach(c => { if (c.tipo === 'bonus') { c.varias = false; c.alvo ||= 'nota'; } });
    alvos(); guarda(editor); }); });
  const alvos = () => D.comps.forEach(c => { if (c.tipo === 'bonus' && c.alvo !== 'nota' && !M.mains(D).some(b => b.id === c.alvo)) c.alvo = 'nota'; });
  tb.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { D.comps.splice(+b.dataset.rm, 1); alvos(); guarda(editor); });
  $('maisC').onclick = () => { let k = 1; while (D.comps.some(c => c.sigla === 'N' + k)) k++; D.comps.push({ id: 'c' + Date.now().toString(36), sigla: 'N' + k, nome: 'Avaliação ' + k, tipo: 'nota', peso: 1, varias: false, max: [] }); guarda(editor); };
  $('voltaS').onclick = () => { topo(); toolSistema(); };
  tb.querySelectorAll('[data-usar]').forEach(b => b.onclick = () => { if (M.valida({ ...D, premios: [] }).length) return; $('tooltitle').textContent = 'Prêmios'; topo(); editaPremios(usaSistema); });
  pinta();
}

/* ---------- gráfico, resumo, simulador, plano ---------- */
const PAL = ['#c0392b', '#1f6fb2', '#2e8b57', '#d68910', '#7d3c98', '#17a2a8', '#e0607e', '#5d6d7e', '#a0522d', '#6b8e23', '#2c3e91', '#b8860b', '#8e44ad', '#16a085', '#d35400'];
let hi = -1, RO = null;
function toolGraf() {
  const s = S.sis, Y = M.ymax(s);
  tb.innerHTML = `<p class="shp">Toque numa matéria para destacar.</p><div id="gfig"><svg id="gsvg" role="img" aria-label="Gráfico de evolução das notas"></svg></div><div id="gleg" class="gr6" style="margin-top:12px"></div>`;
  const rows = S.subs.map((m, j) => ({ name: m.name, j, c: PAL[j % PAL.length], x: M.idx(s).map(i => M.per(s, m, i)) })), svg = $('gsvg');
  const draw = () => {
    const W = svg.clientWidth, H = svg.clientHeight; if (!W) return; const m = { l: 40, r: 20, t: 18, b: 30 }, all = rows.flatMap(r => r.x.filter(x => x.fim != null).map(x => x.fim / x.max * 100)), lo = Math.min(50, Math.floor(Math.min(100, ...all) / 10) * 10);
    const X = j => s.n === 1 ? W / 2 : m.l + (W - m.l - m.r) * j / (s.n - 1), Yy = v => m.t + (H - m.t - m.b) * (1 - (v - lo) / (100 - lo)); let h = '';
    for (let v = lo; v <= 100; v += 10) h += `<line x1="${m.l}" x2="${W - m.r}" y1="${Yy(v)}" y2="${Yy(v)}" stroke="currentColor" stroke-opacity=".08"/><text x="${m.l - 6}" y="${Yy(v) + 4}" text-anchor="end" font-size="12" fill="currentColor" fill-opacity=".6">${v}%</text>`;
    [[s.aprov, 'currentColor'], ...s.premios.slice(0, 1).map(p => [num(p.min), 'var(--gold)'])].forEach(([v, c]) => { v = v / Y * 100; if (v >= lo) h += `<line x1="${m.l}" x2="${W - m.r}" y1="${Yy(v)}" y2="${Yy(v)}" stroke="${c}" stroke-dasharray="5 4"/>`; });
    M.idx(s).forEach(j => h += `<text x="${X(j)}" y="${H - 8}" text-anchor="middle" font-size="13" fill="currentColor">${ord(j)}</text>`);
    for (const r of [...rows].sort((a, b) => (a.j === hi) - (b.j === hi))) { const p = r.x.map((x, j) => x.fim == null ? null : [X(j), Yy(x.fim / x.max * 100), x.fim]).filter(Boolean), op = hi >= 0 && hi !== r.j ? .15 : 1;
      h += `<polyline points="${p.map(q => q[0] + ',' + q[1]).join(' ')}" fill="none" stroke="${r.c}" stroke-width="${hi === r.j ? 4 : 2.2}" stroke-opacity="${op}"/>` + p.map(q => `<circle cx="${q[0]}" cy="${q[1]}" r="${hi === r.j ? 5 : 3.5}" fill="${r.c}" fill-opacity="${op}"/>${hi === r.j ? `<text x="${q[0]}" y="${q[1] - 10}" text-anchor="middle" font-size="13" font-weight="600" fill="currentColor">${f2(q[2])}</text>` : ''}`).join(''); }
    svg.innerHTML = h;
  };
  const leg = () => $('gleg').innerHTML = rows.map(r => `<button class="btn sm" data-gj="${r.j}" aria-pressed="${hi === r.j}"${hi === r.j ? ' style="border-color:var(--ink);font-weight:600"' : ''}><span style="display:inline-block;width:14px;height:4px;margin-right:6px;vertical-align:middle;background:${r.c}"></span>${esc(r.name)}</button>`).join('');
  $('gleg').onclick = e => { const b = e.target.closest('[data-gj]'); if (b) { hi = hi === +b.dataset.gj ? -1 : +b.dataset.gj; leg(); draw(); } };
  leg(); RO?.disconnect(); RO = new ResizeObserver(draw); RO.observe(svg); draw();
}
const linhas = () => S.subs.map(s => ({ s, o: situacao(s, S.goal, S.modo, curPer()) }));
function toolResumo() {
  const R = linhas(), ok = R.filter(r => r.o.st === 'ok'), t = [`Minhas Notas · ${S.modo === 'per' ? perN(curPer()) : 'média final'} · meta: ${metaC(S.goal).toLowerCase()} (${g(metaV(S.goal))})`, '', `Garantidas: ${ok.length}/${R.length}`, '', ...R.map(({ s, o }) => `• ${s.name}: ${f2(o.v)} · ${plain(o.txt)}`)].join('\n');
  tb.innerHTML = `<textarea class="res" readonly aria-label="Resumo">${esc(t)}</textarea><div class="mrow"><button class="btn" id="rescopy">Copiar resumo</button><a class="wa" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(t)}">Abrir no WhatsApp</a></div><p class="shp" id="resmsg" role="status"></p>`;
  $('rescopy').onclick = () => copia(t, $('resmsg'), 'Copiado!');
}
let sim = null;
function toolSim() {
  if (!S.subs.length) { tb.innerHTML = '<p class="shp">Adicione matérias primeiro.</p>'; return; }
  if (!sim || !S.subs[sim.k] || sim.i >= S.sis.n) sim = { k: 0, i: curPer() };
  const s = S.sis, { k, i } = sim, m = clone(S.subs[k]); for (let j = 0; j <= i; j++) m.p[j] ??= {};
  const x = M.per(s, m, i), q = M.precisaPer(s, m, i, metaV(S.goal)), p = m.p[i], V = {}, campos = [];
  s.comps.filter(c => !m.skip.includes(c.id)).forEach(c => { const mx = c.tipo === 'bonus' ? M.pmax(s, i, m) / 5 : M.cmax(s, c, i); V[c.id] = c.tipo === 'bonus' ? num(p.v?.[c.id]) ?? 0 : x.comp[c.id] ?? (q?.tipo === 'nota' && q.v != null ? +(q.v / (q.ref || 1) * mx).toFixed(2) : mx); campos.push([c.id, c.sigla, mx]); });
  let rec = num(p.rec); if (M.temRec(s, i)) campos.push(['\0r', s.rec.sigla, x.max]);
  tb.innerHTML = `<p class="shp">Teste à vontade: suas notas salvas não mudam.</p><div class="mrow"><select id="simsj" aria-label="Matéria" style="width:auto">${S.subs.map((y, j) => `<option value="${j}"${j === k ? ' selected' : ''}>${esc(y.name)}</option>`).join('')}</select><select id="simp" aria-label="Período" style="width:auto">${M.idx(s).map(j => `<option value="${j}"${j === i ? ' selected' : ''}>${esc(perN(j))}</option>`).join('')}</select></div>
  ${campos.map(([id, n, mx], j) => `<div class="f" style="grid-template-columns:5em minmax(0,1fr) 4.6em"><label>${esc(n)}</label><input type="range" min="0" max="${mx}" step="${M.passo(s) === 1 ? 1 : 0.1}" value="${id === '\0r' ? rec ?? 0 : V[id]}" data-j="${j}" aria-label="${esc(n)}" style="accent-color:var(--cor);border:0;padding:0"><input inputmode="decimal" value="${g(id === '\0r' ? rec : V[id])}" data-j="${j}" aria-label="${esc(n)}, número"></div>`).join('')}<div id="simres"></div>`;
  $('simsj').onchange = e => { sim.k = +e.target.value; toolSim(); }; $('simp').onchange = e => { sim.i = +e.target.value; toolSim(); };
  const calc = () => { const t = clone(m); t.p[i] = { v: Object.fromEntries(Object.entries(V).map(([a, b]) => [a, String(b ?? '')])), rec: rec == null ? '' : String(rec) }; const r = M.per(s, t, i), y = M.ano(s, t);
    $('simres').innerHTML = `<div class="slab" style="color:var(--mute)">Nota ${esc(doP(i))}</div><div class="big" style="font-size:48px">${f2(r.fim)}</div><div class="gr6">${metas().map(z => { const a = M.ge(r.fim, M.metaPer(s, metaV(z), i, t)); return `<b style="color:var(--${a ? 'ok' : 'risk'})">${esc(metaC(z))}: ${a ? 'chega' : 'não chega'}</b>`; }).join('')}</div>${s.n > 1 ? `<p class="shp">${y.nf != null ? `Média final com os outros períodos como estão: <b>${f2(y.nf)}</b>` : 'A média final aparece quando todos os períodos tiverem nota.'}</p>` : ''}`; };
  tb.querySelectorAll('[data-j]').forEach(el => el.oninput = () => { const [id] = campos[+el.dataset.j], v = num(el.value); if (id === '\0r') rec = v; else V[id] = v; tb.querySelectorAll(`[data-j="${el.dataset.j}"]`).forEach(o => { if (o !== el && v != null) o.value = o.type === 'range' ? v : g(v); }); calc(); });
  calc();
}
function toolPlano() {
  const R = linhas(), go = R.filter(r => r.o.hard).sort((a, b) => b.o.hard.f - a.o.hard.f), W = go.map(r => Math.max(r.o.hard.f - .3, .1)), tot = W.reduce((a, b) => a + b, 0), ok = R.filter(r => r.o.st === 'ok'), no = R.filter(r => r.o.st !== 'ok' && !r.o.hard);
  tb.innerHTML = `<p class="shp">Meta: <b>${esc(metaN(S.goal))} (${g(metaV(S.goal))})</b>. As do topo pedem mais estudo.</p>` + (go.map((r, k) => { const f = r.o.hard.f, [l, c] = f >= .9 ? ['Foco máximo', '#c0392b'] : f >= .7 ? ['Estudar bem', '#d68910'] : ['Manter o ritmo', '#1f7a4d'], pc = Math.round(W[k] / tot * 100); return `<div class="nx" style="margin-top:8px"><b>${k + 1}. ${esc(r.s.name)}</b> <span style="color:${c};font-weight:600">${l}</span><div>${r.o.txt}</div><div style="display:flex;align-items:center;gap:8px"><div style="flex:1;height:8px;border-radius:4px;background:var(--line)"><div style="width:${pc}%;height:100%;border-radius:4px;background:${c}"></div></div><small>${pc}% do tempo</small></div></div>`; }).join('') || '<p class="shp">Nenhuma matéria precisa de nota agora.</p>')
    + (no.length ? `<h3 class="sec">Meta fora de alcance</h3>${no.map(r => `<div class="nx" style="margin-top:6px"><b>${esc(r.s.name)}</b>: ${r.o.txt}</div>`).join('')}` : '') + (ok.length ? `<h3 class="sec">Já garantidas</h3><p class="shp">${ok.map(r => esc(r.s.name)).join(', ')}</p>` : '');
}

/* ---------- galeria de anos ---------- */
let conf = null;
function toolAnos() {
  const Y = [...S.years].sort((a, b) => b.ano - a.ano), def = new Date().getFullYear(), v = x => x == null ? '–' : g(x);
  tb.innerHTML = `${temPremio() ? `<div class="stats"><div><div class="slab" style="color:var(--mute)">Conquistas no total</div><div class="big" style="font-size:48px">${totalD()}</div></div><div><div class="slab" style="color:var(--mute)">Neste ano</div><div class="big" style="font-size:48px">${destaques()}</div></div></div>` : ''}<div class="per"><b>Fechar o ano</b><p class="shp">Guarda as notas deste ano e limpa para o próximo. As matérias ficam.</p><div class="mrow"><label for="yano">Ano</label><input id="yano" inputmode="numeric" value="${def}"><button class="btn" id="ysave">${conf === 'save' ? 'Confirmar: guardar e limpar' : 'Guardar o ano'}</button></div><p class="shp" id="ymsg" role="status"></p></div><h3 class="sec">Galeria</h3>${Y.map(y => `<details class="nx" style="margin-top:8px"><summary style="cursor:pointer;min-height:32px"><b>${y.ano}</b> · média ${v(y.med)} ${y.al ? ' · ' + pl(y.al) : ''}</summary><div class="tab"><table><tr><th>Matéria</th>${(y.subs[0]?.b || []).map((_, i) => `<th>${i + 1}º</th>`).join('')}<th>Final</th></tr>${y.subs.map(x => `<tr><td>${esc(x.name)}</td>${x.b.map(n => `<td>${v(n)}</td>`).join('')}<td><b>${v(x.nfr ?? x.nf)}</b></td></tr>`).join('')}</table></div><button class="btn sm" data-ydel="${y.ano}">${conf === 'd' + y.ano ? 'Toque de novo para apagar' : 'Apagar este ano'}</button></details>`).join('') || '<p class="shp">Nenhum ano guardado ainda.</p>'}`;
  $('ysave').onclick = () => { const ano = parseInt($('yano').value, 10), msg = $('ymsg'); const er = !(ano > 1990 && ano < 2200) ? 'Digite um ano válido.' : S.years.some(y => y.ano === ano) ? `${ano} já está na galeria.` : !S.subs.length || S.sample ? 'Lance suas notas primeiro.' : '';
    if (er) { msg.textContent = er; return; }
    const A = S.subs.map(m => ({ m, y: M.ano(S.sis, m) })), falta = A.filter(({ y }) => y.nf == null || y.emFinal && y.prf == null); if (falta.length) { msg.textContent = 'Ainda falta lançar notas em: ' + falta.map(x => x.m.name).join(', ') + '.'; return; }
    if (conf !== 'save') { conf = 'save'; toolAnos(); $('yano').value = ano; return; } conf = null; snap(`${ano} guardado.`);
    S.years.push({ ano, em: Date.now(), al: destaques(), med: M.rnd(A.reduce((a, x) => a + x.y.nf, 0) / A.length, S.sis), sis: S.sis.nome, max: M.ymax(S.sis), subs: A.map(({ m, y }) => ({ name: m.name, b: y.pc.map(x => x.fim), nf: y.nf, prf: y.prf, nfr: y.nfr, ok: M.aprovado(S.sis, m, y) !== 'rep' })) });
    S.subs.forEach(m => { m.p = []; m.prf = ''; }); render(); toolAnos(); };
  tb.querySelectorAll('[data-ydel]').forEach(b => b.onclick = () => { const k = 'd' + b.dataset.ydel; if (conf !== k) { conf = k; toolAnos(); return; } conf = null; snap(`${b.dataset.ydel} apagado.`); S.years = S.years.filter(y => String(y.ano) !== b.dataset.ydel); update(); toolAnos(); });
}

/* ---------- backup ---------- */
function toolBkp() {
  let lido = null; const dia = new Date().toLocaleDateString('sv'), nome = x => `minhas-notas-${dia}.${x}`;
  tb.innerHTML = `<p class="shp">Uma cópia das notas, do modelo e dos anos guardados.</p><div class="mrow"><button class="btn" id="bkj">Salvar backup</button><button class="btn" id="bkc">Salvar planilha (Excel)</button></div><div class="per"><b>Restaurar backup</b><div class="mrow"><label class="btn" style="cursor:pointer;color:var(--ink)">Escolher arquivo<input type="file" id="bkfile" hidden></label><button class="btn pri" id="bkr" hidden>Restaurar</button></div></div><p class="shp" id="bkmsg" role="status"></p>`;
  const msg = $('bkmsg'), salva = async (n, t) => { try { if (window.Ponte) await Ponte.salvar(n, t); else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t])); a.download = n; a.click(); } msg.textContent = `Arquivo ${n} salvo.`; } catch (e) { msg.textContent = 'O arquivo não foi salvo.'; } };
  $('bkj').onclick = () => salva(nome('json'), JSON.stringify({ app: 'Minhas Notas', versao: 2, salvoEm: new Date().toISOString(), dados: S }));
  $('bkc').onclick = () => { const q = x => { x = String(x ?? ''); if (/^[=+@-]/.test(x)) x = "'" + x; return /[;"\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; }, mx = Math.max(S.sis.n, ...S.years.map(y => y.subs[0]?.b.length || 0)), L = [['Ano', 'Matéria', ...Array.from({ length: mx }, (_, i) => i + 1 + 'º'), 'Média final', 'Prova final']], add = (a, n, b, nf, p) => L.push([a, n, ...Array.from({ length: mx }, (_, i) => g(b[i])), g(nf), g(p)]);
    S.subs.forEach(m => { const y = M.ano(S.sis, m); add('atual', m.name, y.pc.map(x => x.fim), y.nf, y.prf); }); S.years.forEach(y => y.subs.forEach(x => add(y.ano, x.name, x.b, x.nf, x.prf))); salva(nome('csv'), '\ufeff' + L.map(l => l.map(q).join(';')).join('\r\n')); };
  $('bkfile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { lido = migra(JSON.parse(await f.text()).dados); } catch (x) { lido = null; } $('bkr').hidden = !lido; msg.textContent = lido ? `Backup com ${lido.subs.length} matérias e ${lido.years.length} ano(s) na galeria. Restaurar substitui as notas de agora.` : 'Esse arquivo não é um backup válido, ou só tem notas de exemplo.'; };
  $('bkr').onclick = () => { snap('Backup restaurado.'); S = { ...lido, visto: true }; abertas.clear(); render(); $('bkr').hidden = true; msg.textContent = ''; };
}

/* ---------- foto e texto colado ---------- */
const PEDIDO = () => { const s = S.sis, c = M.idx(s).flatMap(i => [...s.comps.flatMap(c => c.varias ? [1, 2, 3].map(j => `${c.sigla}${i + 1}-${j}`) : [`${c.sigla}${i + 1}`]), ...(M.temRec(s, i) ? [s.rec.sigla + (i + 1)] : [])]); return `Leia a foto do meu boletim e responda SOMENTE com uma tabela em texto, colunas separadas por ponto e vírgula. A primeira linha deve ser exatamente: Disciplina;${c.join(';')}. O número depois da sigla é o ${s.per.toLowerCase()}. Depois, uma linha por matéria. Deixe vazio o que não aparecer. Não invente notas.`; };
const escMax = () => S.sis.calc === 'soma' ? Math.max(...M.idx(S.sis).map(i => M.pmax(S.sis, i))) : S.sis.escala;
function toolColar() {
  tb.innerHTML = `<p class="shp">Copie a tabela do boletim no site da escola e cole aqui. A primeira coluna precisa se chamar Disciplina ou Matéria.</p><textarea class="res" id="ctxt" aria-label="Texto do boletim"></textarea><div class="mrow"><button class="btn pri" id="cler">Ler texto</button></div><p class="shp" id="cmsg" role="status"></p><details class="nx"><summary style="min-height:44px;cursor:pointer">A leitura da foto errou muito? Peça a uma IA</summary><p>Copie o pedido, cole no Claude ou em outra IA junto com a foto, e traga a resposta para a caixa acima.</p><button class="btn" id="cped">Copiar pedido</button></details>`;
  $('cped').onclick = () => copia(PEDIDO(), $('cmsg'), 'Pedido copiado.');
  $('cler').onclick = () => { const G = Leitor.deTexto($('ctxt').value, escMax()); if (G) conferir(G); else $('cmsg').textContent = 'Não reconheci a tabela. Copie desde a linha dos títulos (Disciplina…).'; };
}
function destinos() { const s = S.sis, o = [['', 'Ignorar']]; M.idx(s).forEach(i => { s.comps.forEach(c => { o.push([`c:${c.id}:${i}`, `${ord(i)} · ${c.sigla}`]); if (c.varias) o.push([`m:${c.id}:${i}`, `${ord(i)} · média ${c.sigla}`]); }); if (M.temRec(s, i)) o.push([`r:${i}`, `${ord(i)} · ${s.rec.sigla}`]); o.push([`n:${i}`, `${ord(i)} · nota pronta`]); }); if (s.final.tipo !== 'nenhuma') o.push(['f', s.final.sigla]); return o; }
function conferir(G, colunas) {
  volta = null; janela('Confira as notas');
  const ops = destinos(), validos = new Set(ops.map(o => o[0])), mp = Leitor.mapear(G.cab, S.sis, curPer(), S.mapa).map((d, j) => colunas?.[j] ?? (validos.has(d) ? d : ''));
  tb.innerHTML = `<p class="shp">Compare com o boletim e diga o que é cada coluna. Confira tudo, principalmente os campos amarelos.</p><div class="tab"><table><tr><th></th><th>Matéria</th>${G.cab.map((h, j) => `<th><div>${esc(h) || 'Coluna ' + (j + 1)}</div><select data-col="${j}" aria-label="O que é a coluna ${j + 1}">${ops.map(([a, b]) => `<option value="${a}"${a === mp[j] ? ' selected' : ''}>${esc(b)}</option>`).join('')}</select></th>`).join('')}</tr>${G.lin.map((l, r) => `<tr><td><input type="checkbox" checked data-ln="${r}" aria-label="Usar esta linha"></td><td><input class="tn" data-nm="${r}" value="${esc(l.nome)}" aria-label="Matéria"></td>${l.cs.map((c, j) => `<td><input inputmode="decimal" data-cel="${r}_${j}" value="${esc(c.v)}"${c.duv ? ' class="duv"' : ''} aria-label="${esc(l.nome)}, coluna ${j + 1}"></td>`).join('')}</tr>`).join('')}</table></div><div class="mrow"><button class="btn pri" id="cok">Salvar no boletim</button></div><h3 class="sec">Faltou alguma parte?</h3><div class="mrow"><button class="btn" data-mais="0">Escolher mais fotos</button><button class="btn" data-mais="1">Tirar outra foto</button></div><p class="shp" id="cmsg" role="status"></p>`;
  tb.querySelectorAll('[data-mais]').forEach(b => b.onclick = async () => {
    const at = { cab: G.cab, lin: G.lin.map((l, r) => ({ nome: tb.querySelector(`[data-nm="${r}"]`).value, cs: l.cs.map((c, j) => { const v = tb.querySelector(`[data-cel="${r}_${j}"]`).value.trim(); return { v, duv: c.duv && v === c.v }; }) })).filter((_, r) => tb.querySelector(`[data-ln="${r}"]`).checked) }, col = G.cab.map((_, j) => tb.querySelector(`[data-col="${j}"]`).value);
    const msg = $('cmsg'); msg.textContent = 'Lendo…'; try { const { grade, ruins } = await leFotos(b.dataset.mais === '1'); if (!grade) { msg.textContent = NAOLI; return; } conferir(Leitor.juntar(at, grade), col); $('cmsg').textContent = `Fotos juntadas.${ruins ? ` ${ruins} não deu para ler.` : ''}`; } catch (e) { msg.textContent = e.message === 'cancelado' ? '' : NAOLI; } });
  $('cok').onclick = () => {
    const col = G.cab.map((_, j) => tb.querySelector(`[data-col="${j}"]`).value); if (!col.some(Boolean)) { $('cmsg').textContent = 'Diga o que é pelo menos uma coluna.'; return; }
    snap('Notas adicionadas.'); limpaEx(); let q = 0;
    G.lin.forEach((_, r) => { if (!tb.querySelector(`[data-ln="${r}"]`).checked) return; const nome = tb.querySelector(`[data-nm="${r}"]`).value.trim(); if (!nome) return;
      let m = S.subs.find(x => norm(x.name) === norm(nome)); if (!m) S.subs.push(m = novaMat(nome)); q++; const ls = {};
      col.forEach((d, j) => { const v = tb.querySelector(`[data-cel="${r}_${j}"]`).value.trim(); if (!d || !v) return; if (d === 'f') { m.prf = v; return; }
        const [t, a, b] = d.split(':'), i = +(b ?? a); for (let k = 0; k <= i; k++) m.p[k] ??= {}; const p = m.p[i];
        if (t === 'n') p.nota = v; else if (t === 'r') p.rec = v; else if (t === 'm') (p.ov ??= {})[a] = v; else if (S.sis.comps.find(c => c.id === a)?.varias) { (ls[d] ??= []).push(v); (p.v ??= {})[a] = ls[d]; } else (p.v ??= {})[a] = v; });
    });
    G.cab.forEach((h, j) => { if (norm(h)) S.mapa[norm(h)] = col[j]; });
    if (new Set(G.cab.map(norm)).size < G.cab.length) G.cab.forEach(h => delete S.mapa[norm(h)]);
    $('avisot').textContent = `${q} matéria${q === 1 ? '' : 's'} do boletim salva${q === 1 ? '' : 's'}.`; abertas.clear(); render(); fecha(); mostra('notas');
  };
}
const NAOLI = 'Não encontrei uma tabela de notas. Tente uma foto de frente, com boa luz e só a tabela, ou um print.';
async function leFotos(camera) { // uma ou várias fotos, juntadas numa tabela só
  const { fotos, falhas } = await Ponte.foto(camera), gs = fotos.map(f => Leitor.reforca(Leitor.deFoto(f, escMax()), f.outra ? Leitor.deFoto(f.outra, escMax()) : null)), ok = gs.filter(Boolean);
  return { grade: ok.reduce((a, b) => Leitor.juntar(a, b), null), ruins: falhas + gs.length - ok.length, total: ok.length };
}
async function foto(camera) {
  const diz = t => { if ($('pst')) $('pst').textContent = t; };
  if (!window.Ponte?.foto) { diz('A leitura de foto só funciona no app instalado no celular.'); return; }
  try { const { grade, ruins, total } = await leFotos(camera); if (!$('photo')) return; diz(grade ? DICA : NAOLI); if (grade) { conferir(grade); $('cmsg').textContent = `${total > 1 ? `${total} fotos juntadas. ` : ''}${ruins ? `${ruins} foto${ruins > 1 ? 's' : ''} não deu para ler.` : ''}`; } }
  catch (e) { diz(e.message === 'cancelado' ? DICA : 'Não consegui ler essa imagem. Tente outra foto ou um print.'); }
  finally { $('photo')?.classList.remove('busy'); }
}
document.addEventListener('lendo', () => { if ($('photo')) { $('photo').classList.add('busy'); $('pst').textContent = 'Lendo…'; } });

/* ---------- conta ---------- */
const N = window.Nuvem, msgS = t => $('sync').textContent = t; let timer, ocupado = false, denovo = false, liberado = false, vez = 0;
const erroC = e => ({ 'auth/invalid-credential': 'E-mail ou senha errados.', 'auth/wrong-password': 'E-mail ou senha errados.', 'auth/user-not-found': 'E-mail ou senha errados.', 'auth/invalid-email': 'Esse e-mail não é válido.', 'auth/email-already-in-use': 'Já existe uma conta com esse e-mail. Toque em Entrar.', 'auth/weak-password': 'Use uma senha com pelo menos 6 caracteres.', 'auth/missing-password': 'Digite a senha.', 'auth/network-request-failed': 'Sem internet agora. Tente de novo.', 'auth/too-many-requests': 'Muitas tentativas. Espere um pouco e tente de novo.' }[e?.code] || 'Não deu certo agora. Tente de novo.');
const agenda = () => { if (conta) { clearTimeout(timer); timer = setTimeout(sincroniza, 1500); } };
async function sincroniza() {
  if (!conta || !liberado) return false; if (ocupado) { denovo = true; return false; } ocupado = true; const eu = vez, uid = conta.uid; let foi = false;
  try { const r = await N.ler(uid); if (eu !== vez) return false; const rem = r && migra(JSON.parse(r.s));
    if (rem && r.t > (S.t || 0)) { troca({ ...rem, t: r.t }); } else if (!S.sample && (!r || (S.t || 0) > r.t)) { await N.gravar(uid, JSON.stringify(S), S.t || 1); }
    if (eu === vez) { msgS('Salvo na sua conta.'); foi = !denovo; }
  } catch (e) { if (eu === vez) msgS('Salvo no celular. Vai para a sua conta quando houver internet.'); }
  finally { ocupado = false; if (denovo) { denovo = false; agenda(); } }
  return foi;
}
async function entrou(u) {
  const eu = ++vez; conta = u; liberado = false; $('contat').textContent = u ? 'Minha conta' : 'Entrar ou criar conta'; clearTimeout(timer);
  if (!u) { localStorage.removeItem(UID); if (chave !== VISIT) { chave = VISIT; troca(migra(le(VISIT)) || novo()); } msgS(N ? 'Modo convidado: salvo só neste celular.' : 'Salvo só neste celular.'); if (tp.hidden && semEscolha()) inicio(); return; }
  const k = VISIT + ':' + u.uid; localStorage.setItem(UID, u.uid); localStorage.removeItem(CONV); if (!tp.hidden && bv) fecha();
  if (le(k)) { if (chave !== k) { chave = k; troca(migra(le(k)) || novo()); } liberado = true; sincroniza(); return; }
  msgS('Buscando as notas da sua conta…'); let r;
  try { r = await N.ler(u.uid); } catch (e) { if (eu === vez) msgS('Não consegui falar com a sua conta. Tento de novo quando houver internet.'); return; }
  if (eu !== vez) return; const rem = r && migra(JSON.parse(r.s)), tem = !S.sample && S.subs.length;
  const usa = (s, levou) => { if (eu !== vez) return; if (levou) localStorage.removeItem(VISIT), localStorage.removeItem(ANTIGO); chave = k; troca(s); liberado = true; sincroniza(); };
  if (rem && tem) { volta = null; janela('Quais notas usar?'); tb.innerHTML = `<p class="shp">Sua conta já tem ${rem.subs.length} matérias, e este celular tem ${S.subs.length}. Enquanto você não escolher, nada é trocado.</p><div class="opts"><button class="opt" id="qc"><span>Usar as da conta<small>As deste celular voltam se você sair da conta</small></span></button><button class="opt" id="ql"><span>Usar as deste celular<small>Substitui as que estão na conta</small></span></button></div>`; $('qc').onclick = () => { fecha(); usa({ ...rem, t: r.t }); }; $('ql').onclick = () => { fecha(); usa({ ...S, t: Date.now() }, true); }; }
  else if (rem) usa({ ...rem, t: r.t }); else usa(tem ? { ...S, t: Date.now() } : S, tem);
}
function toolConta() {
  if (!N) { tb.innerHTML = '<p class="shp">O login ainda não foi ligado nesta versão do app. Por enquanto, as notas ficam só neste celular; use o Backup para guardar uma cópia.</p>'; return; }
  if (conta) {
    tb.innerHTML = `<p class="shp">Você entrou como <b>${esc(conta.email)}</b>. Entre com o mesmo e-mail em outro celular para ver estas notas.</p><div class="mrow"><button class="btn" id="csync">Sincronizar agora</button><button class="btn" id="csair">Sair da conta</button></div><p class="shp" id="cmsg" role="status"></p><details class="nx"><summary style="min-height:44px;cursor:pointer">Apagar minha conta</summary><p>Apaga a conta e as notas guardadas nela. Não dá para desfazer.</p><label class="campo"><span>Sua senha</span><input type="password" id="cs" autocomplete="current-password"></label><button class="btn" id="capagar">Apagar conta e notas</button></details>`;
    $('csync').onclick = async () => { $('cmsg').textContent = 'Sincronizando…'; if (liberado) await sincroniza(); else await entrou(conta); if ($('cmsg')) $('cmsg').textContent = $('sync').textContent; };
    $('csair').onclick = async e => { // sair apaga a cópia deste celular, mas só depois de ela estar salva na conta
      const k = VISIT + ':' + conta.uid, b = e.currentTarget; clearTimeout(timer); $('cmsg').textContent = 'Salvando…'; const ok = liberado && await sincroniza();
      if (!ok && !S.sample && b.dataset.certeza !== '1') { b.dataset.certeza = '1'; b.textContent = 'Sair mesmo assim'; $('cmsg').textContent = 'Não consegui salvar as últimas notas na conta. Conecte à internet antes de sair, ou elas ficam guardadas neste celular até você entrar de novo.'; return; }
      await N.sair(); if (ok) localStorage.removeItem(k); fecha(); };
    $('capagar').onclick = async () => { const k = VISIT + ':' + conta.uid; clearTimeout(timer); liberado = false; try { await N.apagar($('cs').value); localStorage.removeItem(k); fecha(); } catch (e) { liberado = true; $('cmsg').textContent = erroC(e); } };
    return;
  }
  tb.innerHTML = `<form id="cform"><p class="shp">Com uma conta, suas notas aparecem em qualquer celular em que você entrar. As notas ficam guardadas no Firebase, do Google, e quem administra este app consegue ver esses dados.</p><label class="campo"><span>E-mail</span><input type="email" id="ce" autocomplete="email" required></label><label class="campo"><span>Senha</span><input type="password" id="cs" autocomplete="current-password" minlength="6" required></label><div class="mrow"><button class="btn pri" id="centrar">Entrar</button><button class="btn" type="button" id="ccriar">Criar conta</button><button class="btn" type="button" id="cesq">Esqueci a senha</button></div><p class="shp" id="cmsg" role="status"></p></form>`;
  const faz = async f => { const m = $('cmsg'); m.textContent = 'Um momento…'; $('cform').classList.add('busy'); try { await f($('ce').value.trim(), $('cs').value); fecha(); } catch (e) { m.textContent = erroC(e); } finally { $('cform')?.classList.remove('busy'); } };
  $('cform').onsubmit = e => { e.preventDefault(); faz(N.entrar); }; $('ccriar').onclick = () => { if (!$('cform').reportValidity()) return; if ($('cs').value.length < 8) { $('cmsg').textContent = 'Para criar a conta, use uma senha com pelo menos 8 caracteres, diferente das que você usa em outros lugares.'; return; } faz(N.criar); };
  $('cesq').onclick = async () => { if (!$('ce').reportValidity()) return; try { await N.esqueci($('ce').value.trim()); $('cmsg').textContent = 'Se houver conta com esse e-mail, chega uma mensagem para trocar a senha. Veja também o spam.'; } catch (e) { $('cmsg').textContent = erroC(e); } };
}
addEventListener('online', () => liberado ? sincroniza() : conta && entrou(conta));
document.addEventListener('visibilitychange', () => { if (!conta) return; if (liberado) sincroniza(); else if (!document.hidden && tp.hidden) entrou(conta); });

/* ---------- aviso de versão nova ---------- */
const FONTE = window.ATUALIZACAO; let nova = null, vista = 0, baixando = false;
async function procuraVersao(agora) {
  if (!FONTE || !window.Ponte?.versao || !agora && (baixando || Date.now() - vista < 30 * 6e4)) return;
  try {
    const r = await fetch(`${FONTE}/versao.json?t=${Date.now()}`, { cache: 'no-store' }); if (!r.ok) return 'erro';
    const v = await r.json(); vista = Date.now(); if (baixando && !agora) return;
    if (!(v.codigo > Ponte.versao()) || !/^[\w.-]+\.apk$/.test(v.arquivo) || !/^[0-9a-f]{64}$/.test(v.sha256)) return 'igual';
    nova = v; $('novat').innerHTML = `<b>Nova versão disponível: ${esc(v.nome)}</b><br>${esc(v.novidades)}`; $('novav').hidden = false; return 'nova';
  } catch (e) { return 'erro'; /* sem internet: tenta na próxima vez */ }
}
document.addEventListener('baixando', e => { $('novat').textContent = `Baixando a atualização… ${e.detail}%`; });
const versaoTxt = () => window.VERSAO ? `Você está na versão ${VERSAO}` : '';
$('atualiza').hidden = !FONTE || !window.Ponte?.versao; $('vertxt').textContent = versaoTxt();
$('procura').onclick = async () => { if (baixando) { mostra('notas'); return; } $('vertxt').textContent = 'Procurando…'; const r = await procuraVersao(true); $('vertxt').textContent = r === 'erro' ? 'Não consegui procurar. Confira a internet.' : r === 'igual' ? `Você já tem a mais nova${window.VERSAO ? ` (${VERSAO})` : ''}.` : versaoTxt(); if (r === 'nova') mostra('notas'); };
$('novad').onclick = () => { $('novav').hidden = true; };
$('novab').onclick = async () => {
  baixando = true; $('novab').disabled = true; $('novat').textContent = 'Baixando a atualização…';
  await procuraVersao(true); $('novat').textContent = 'Baixando a atualização…'; // pode ter saído outra depois do aviso: vai direto na mais nova
  try { await Ponte.atualizar(`${FONTE}/${nova.arquivo}`, nova.sha256); $('novat').textContent = 'Confirme a instalação na tela do Android. Suas notas continuam aqui.'; }
  catch (e) { $('novat').textContent = e.message === 'permissao' ? 'Permita que o Minhas Notas instale apps, volte para cá e toque em Atualizar de novo.' : 'Não consegui baixar a atualização. Confira a internet e tente de novo.'; }
  finally { baixando = false; $('novab').disabled = false; }
};
document.addEventListener('visibilitychange', () => { if (!document.hidden) procuraVersao(); });

const TOOLS = { add: ['Adicionar', toolAdd], limpa: ['Apagar notas', toolLimpa], regras: ['Como a conta é feita', toolRegras], conta: ['Conta', toolConta], premios: ['Prêmios', toolPremios], sistema: ['Avaliação', toolSistema], meta: ['Minha meta', toolMeta], temas: ['Tema e cores', toolTemas], sim: ['Simulador', toolSim], plano: ['Plano de estudo', toolPlano], graf: ['Gráfico', toolGraf], resumo: ['Resumo para WhatsApp', toolResumo], anos: ['Anos', toolAnos], bkp: ['Backup', toolBkp], colar: ['Colar texto do site', toolColar] };
ultimo = nucleo(); render(); grava(); pronto = true;
if (N) N.ouvir(entrou); else msgS('Salvo só neste celular.');
if (semEscolha() || !S.visto) inicio();
procuraVersao();
})();
