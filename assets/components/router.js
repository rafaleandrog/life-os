'use strict';
/* ============ ROTEADOR HASH ============ */
const Views = {};   // nome → {titulo, render(params) → html, mount(params)?}
function reg(nome, v) { Views[nome] = v; }
function nav(h) {
  if (location.hash === '#/'+h) { render(); return; }
  // modal fechado neste mesmo clique: a rota nova ocupa a entrada de histórico dele. Empilhar outra faria o
  // history.go(-1) do fechamento desfazer a navegação (salvar e ir para a página do projeto voltava para trás)
  if (_histReal > _modals.length) { _histReal = _modals.length; location.replace('#/' + h); return; }
  location.hash = '#/' + h;
}
function rotaAtual() {
  const h = decodeURIComponent(location.hash.replace(/^#\/?/, '')) || 'hoje';
  const [nome, ...params] = h.split('/');
  return { nome: nome || 'hoje', params };
}
let _renderizando = false;
/* No mobile quem rola é o #main (app shell), no desktop é a janela.
   Ler/escrever nos dois cobre os dois casos: no elemento que não rola vira no-op. */
function scrollAtual() { const m = $('#main'); return (m && m.scrollTop) || window.scrollY || window.pageYOffset || 0; }
function irParaScroll(y) { const m = $('#main'); if (m) m.scrollTop = y; window.scrollTo(0, y); }
// opts.manterScroll: não volta o scroll ao topo (sincronização em background)
// opts.semFade: sem animação de entrada (evita "piscar" no refresh em background)
function render(opts) {
  if (_renderizando) return; _renderizando = true;
  const manterScroll = !!(opts && opts.manterScroll);
  const semFade = !!(opts && opts.semFade);
  const sy = manterScroll ? scrollAtual() : 0;
  try {
    const r = rotaAtual();
    const v = Views[r.nome] || Views.hoje;
    $('#main').innerHTML = (semFade ? '<div>' : '<div class="fadein">') + v.render(r.params) + '</div>';
    if (v.mount) v.mount(r.params);
    renderNav(r.nome);
    if (window.renderTimerPill) renderTimerPill();
    irParaScroll(manterScroll ? sy : 0);
  } finally { _renderizando = false; }
}
window.addEventListener('hashchange', () => render()); // navegação por hash sempre volta ao topo

/* ============ NAVEGAÇÃO / LAYOUT ============ */
const MENU = [
  // telas de tarefas: só três (o resto é painel dentro delas)
  ['hoje','','Principal'], ['agenda','','Agenda'], ['geral','','Geral'],
  // demais módulos
  ['habitos','','Rotinas'], ['treino','','Treino'], ['leitura','','Leitura'],
  ['escrita','','Escrita'], ['metas','','Metas'], ['financas','','Finanças'], ['dashboard','','Dashboard'],
  ['retro','','Retro'], ['config','','Config'],
  // rotas internas (abertas de dentro da Principal): fora do menu
  ['revisao','','Revisão'], ['triagem','','Triagem']
];
const MENU_PRINCIPAL = ['hoje','agenda','geral'];
const MENU_OCULTO = ['revisao','triagem'];
const iconeMenu = r => (typeof ICO !== 'undefined' && ICO[r]) || '';
function renderNav(atual) {
  const base = atual.split('/')[0];
  const item = ([r, , l]) => '<button class="navit'+(base===r?' on':'')+'" data-act="nav" data-r="'+r+'"'+(base===r?' aria-current="page"':'')+'><span class="em">'+iconeMenu(r)+'</span><span class="nl">'+l+'</span></button>';
  $('#sidebar').innerHTML = '<div class="logo"><span class="mark">L</span><span class="logo-t">Life OS</span><button class="sb-x" data-act="sb-toggle" title="Recolher menu" aria-label="Recolher menu">'+(typeof ICO!=='undefined'?ICO.chevL:'«')+'</button></div>'
    + '<nav class="nav-p" aria-label="Principal">'+MENU.filter(m => MENU_PRINCIPAL.includes(m[0])).map(item).join('')+'</nav>'
    + '<div class="nav-sec">Mais módulos</div><nav class="nav-s" aria-label="Módulos">'+MENU.filter(m => !MENU_PRINCIPAL.includes(m[0]) && !MENU_OCULTO.includes(m[0])).map(item).join('')+'</nav>'
    + '<div class="foot" data-act="nav" data-r="config">'+syncDotHTML()+'<span id="synclabel">'+syncLabel()+'</span></div>';
  const tit = (Views[base] && Views[base].titulo) || 'Life OS';
  $('#topbar').innerHTML = '<span class="mark">L</span><span class="t">'+esc(tit)+'</span>'
    + '<span class="row" data-act="nav" data-r="config" style="cursor:pointer">'+syncDotHTML()+'</span>';
  const tabs = ['hoje','agenda','geral'].map(r => MENU.find(m => m[0] === r)).concat([['mais','','Mais']]);
  $('#tabbar').innerHTML = tabs.map(t => '<button class="tb'+(base===t[0]||(t[0]==='mais'&&!MENU_PRINCIPAL.includes(base))?' on':'')+'" data-act="'+(t[0]==='mais'?'menu-mais':'nav')+'" data-r="'+t[0]+'"><span class="em">'+(t[0]==='mais'?iconeMenu('mais'):iconeMenu(t[0]))+'</span>'+t[2]+'</button>').join('');
  let fd = $('#fabdesk');
  if (!fd && matchMedia('(min-width:900px)').matches) {
    fd = document.createElement('button'); fd.id = 'fabdesk'; fd.className = 'fab-desktop'; fd.innerHTML = '<i class="fa-solid fa-plus" aria-hidden="true"></i>';
    fd.setAttribute('data-act','fab'); fd.setAttribute('aria-label','Adicionar'); fd.title = 'Adicionar'; document.body.appendChild(fd);
  }
}
function syncDotHTML() {
  const st = window.syncStatus ? syncStatus() : 'off';
  return '<span class="sync-dot '+st+'" title="estado da sincronização"></span>';
}
function syncLabel() {
  if (!window.syncStatus) return 'modo local';
  return {ok:'sincronizado', pend:'sincronizando…', err:'itens c/ erro — ver Saúde', pausado:'sinc. pausada — retomar', auth:'entrar p/ sincronizar', off:'Supabase indisponível'}[syncStatus()];
}
act('nav', el => nav(el.dataset.r));
act('menu-mais', () => {
  const itens = MENU.filter(([r]) => !MENU_PRINCIPAL.includes(r) && !MENU_OCULTO.includes(r));
  modal('<div class="bx-h"><div class="h2">Mais</div></div><div class="fabmenu">'
    + itens.map(([r,em,l]) => '<button data-act="nav-close" data-r="'+r+'"><span class="em">'+iconeMenu(r)+'</span>'+l+'</button>').join('')
    + '<button data-act="fab"><span class="em"><i class="fa-solid fa-plus" aria-hidden="true"></i></span>Adicionar</button></div>');
});
act('nav-close', el => { closeModal(); nav(el.dataset.r); });

/* ============ MENU + (registro em ≤ 2 toques) ============ */
const FAB_ITENS = [
  ['qa-tarefa','circle-check','Tarefa'], ['qa-missao','crosshairs','Missão de hoje'], ['qa-avanco','bullseye','Avanço de meta'],
  ['qa-habito','repeat','Rotina'], ['qa-treino','dumbbell','Treino'],
  ['qa-corrida','person-running','Corrida'], ['qa-leitura','book-open','Leitura'], ['qa-gasto','money-bill-transfer','Gasto'],
  ['qa-aporte','chart-line','Aporte'], ['qa-peso','scale-balanced','Peso']
  // ['qa-bloco','stopwatch','Bloco']  // OCULTO junto com a Agenda (blocos de tempo desativados)
];
act('fab', () => {
  modal('<div class="bx-h"><div class="h2">Adicionar</div></div><div class="fabmenu">'
    + FAB_ITENS.map(([a,em,l]) => '<button data-act="'+a+'"><span class="em"><i class="fa-solid fa-'+em+'" aria-hidden="true"></i></span>'+l+'</button>').join('') + '</div>');
});
// Handlers padrão (substituídos pelos módulos nas próximas etapas)
FAB_ITENS.forEach(([a,,l]) => { if (!Actions[a]) act(a, () => { closeModal(); toast('“'+l+'” chega nas próximas etapas'); }); });

/* ============ PLACEHOLDERS (substituídos a cada etapa) ============ */
MENU.forEach(([r, em, l]) => {
  reg(r, {
    titulo: l,
    render: () => '<div class="h1">'+em+' '+l+'</div><div class="card"><div class="empty"><span class="em"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i></span>'
      + 'O módulo <b>'+l+'</b> será entregue em uma próxima etapa do roteiro (seção 8 do spec).<br><span class="small muted">Etapa atual: 1 — base do app.</span></div></div>'
  });
});
