/* Navegação geral, ações fora do motor de estudo e partida. */
let web=false;
function draw(){if(resT)guardaRes();const[a]=partes();let h,nav="";
  if(fase!="dentro")h=vLogin();
  else if(a=="novo")h=vNovo();else if(a=="conta")h=vConta();
  else if(a&&a!="cursos"&&(C?.id==a||FIXOS[a]||Object.hasOwn(MEUS,a))){if(C?.id!=a)abreCurso(a);[h,nav]=telaCurso()}
  else h=(a&&a!="cursos"?`<p class="warn" role="alert">Este curso não está na sua conta.</p>`:"")+vCursos();
  $("app").innerHTML=`<div id="av"></div>`+h;aviso();$("nav").innerHTML=nav;$("abas").hidden=!nav}
/* Ações que não dependem do curso aberto. Devolve true se tratou o clique. */
function acaoGeral(a,b){const fica=()=>{const y=scrollY;draw();scrollTo(0,y)};
  switch(a){
    case"tentar":abreConta();break;
    case"local":lsPoe("local",1);lsPoe("saiu",null);abreConta();break;
    case"usaconta":fechaCurso();lsPoe("local",null);lsPoe("saiu",null);PF=null;MEUS={};RES={};location.hash="cursos";abreConta();break;
    case"voltar":lsPoe("saiu",null);fase="dentro";draw();scrollTo(0,0);break;
    case"sair":sair();break;
    case"cor":salvaPerfil({...PF,cor:b.dataset.c}).then(fica,()=>{$("okp").textContent="Não consegui salvar agora."});break;
    case"nv":NV[b.dataset.k]=isNaN(b.dataset.v)?b.dataset.v:+b.dataset.v;b.parentNode.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",x==b));break;
    case"ideia":NV.prova=$("nprova").value=b.dataset.v;$("nprova").focus();break;
    case"nvpara":NV.ctl?.abort();break;
    case"datas":fica();confereDatas();break;
    case"detalha":if(MT[C.id]?.err)delete MT[C.id];detalha(C.id);fica();break;
    case"dprova":mudaData();break;
    case"apagacurso":sobre="apaga";fica();break;
    case"apaganao":sobre="";fica();break;
    case"apagasim":apagaCurso();break;
    default:return false}
  return true}
document.addEventListener("submit",ev=>{ev.preventDefault();const f=ev.target.dataset.f;
  if(f=="conta")criaConta();if(f=="novo")criaCurso();
  if(f=="perfil"){const n=nomeOk($("nome").value),ok=$("okp");if(!n){ok.textContent="Escreva um nome.";return}salvaPerfil({...PF,nome:n}).then(()=>{delete rasc.nome;ok.textContent="Nome salvo."},()=>{ok.textContent="Não consegui salvar agora. Tente de novo."})}});
document.addEventListener("input",e=>{const t=e.target;if(t.dataset?.n)NV[t.dataset.n]=t.value;if(t.id=="nome")rasc.nome=t.value});
addEventListener("hashchange",()=>{if(resT)guardaRes();const[a]=partes();if(C&&C.id!=a)fechaCurso();delete rasc.nome;conf=null;sobre="";tab="ex";aberto.clear();draw();scrollTo(0,0)});
/* bruto: a IA direta. sample: a mesma, mas descarta a resposta se a pessoa já trocou de curso. */
const usa=n=>Promise.resolve().then(()=>claude.use(n)).catch(()=>null);
const bruto=usa("sample");dl=usa("downloads");
const vigia=async f=>{const e=E;try{const r=await f();if(e!=E)throw 0;return r}catch(x){throw e!=E?{code:"trocou"}:x}};
sample=bruto.then(s=>{if(!s)return null;const w=(...a)=>vigia(()=>s(...a));w.json=(...a)=>vigia(()=>s.json(...a));return w});
bruto.then(async s=>{try{web=!!(await s?.limits())?.webSearch}catch{}if(web&&(partes()[0]=="novo"||C)&&!/INPUT|TEXTAREA/.test(document.activeElement?.tagName))draw()});
const hot=self.claude?.hot;
hot?.snapshot?.(()=>{const{ctl,fase,err,...n}=NV;return{c:{...rasc},o:[...aberto],tab,n}});
if(hot?.ready)hot.ready(d=>{if(d?.n)Object.assign(NV,d.n);if(d?.c)volta=d;abreConta()});else abreConta();
