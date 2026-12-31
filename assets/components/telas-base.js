'use strict';
/* ============================================================
   TELAS NOVAS (Tarefas) — base compartilhada
   Fuso America/Sao_Paulo, ícones de traço, linha de tarefa, gaveta de detalhe,
   filtros e estados (carregando / erro / vazio). Tudo SOMENTE LEITURA.
   ============================================================ */

/* ---------- Fuso: sempre America/Sao_Paulo ---------- */
const TZ_SP = 'America/Sao_Paulo';
const _fmtSP = new Intl.DateTimeFormat('en-CA', { timeZone: TZ_SP, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
function spPartes(v) { // ISO/Date → {data:'AAAA-MM-DD', min:minutos desde 00:00, hm:'HH:MM'}
  const d = v instanceof Date ? v : new Date(v);
  const p = {}; for (const x of _fmtSP.formatToParts(d)) p[x.type] = x.value;
  const h = +p.hour, m = +p.minute;
  return { data: p.year + '-' + p.month + '-' + p.day, min: h * 60 + m, hm: pad2(h) + ':' + pad2(m) };
}
const spHoje = () => spPartes(new Date()).data;
const spAgoraMin = () => spPartes(new Date()).min;
const hmParaMin = hm => { if (!hm) return null; const [h, m] = String(hm).split(':').map(Number); return h * 60 + (m || 0); };
const minParaHM = m => pad2(Math.floor(m / 60) % 24) + ':' + pad2(m % 60);
const fmtHoras = min => { // 570 → "9h30"; 480 → "8h"
  min = Math.max(0, Math.round(min || 0)); const h = Math.floor(min / 60), m = min % 60;
  return h ? h + 'h' + (m ? pad2(m) : '') : m + 'min';
};
const fmtDM = iso => iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : '';

/* Vencimento relativo: hoje, amanhã, em 3 dias, ontem, há 2 dias */
function relData(iso) {
  if (!iso) return '';
  const n = diffDias(spHoje(), iso);
  if (n === 0) return 'hoje';
  if (n === 1) return 'amanhã';
  if (n === -1) return 'ontem';
  if (n > 1 && n <= 30) return 'em ' + n + ' dias';
  if (n < -1 && n >= -30) return 'há ' + (-n) + ' dias';
  return fmtDM(iso) + (iso.slice(0, 4) !== spHoje().slice(0, 4) ? '/' + iso.slice(2, 4) : '');
}

/* ---------- Ícones: Font Awesome (assets/vendor/fontawesome), sempre antes do texto ---------- */
const _i = n => '<i class="ic fa-solid fa-' + n + '" aria-hidden="true"></i>';
const ICO = {
  geral: _i('folder-tree'),
  hoje: _i('sun'),
  lista: _i('list'),
  backlog: _i('layer-group'),
  projetos: _i('folder'),
  agenda: _i('calendar-days'),
  revisao: _i('clock-rotate-left'),
  triagem: _i('filter'),
  mais: _i('ellipsis'),
  tarefas: _i('circle-check'),
  habitos: _i('repeat'),
  treino: _i('dumbbell'),
  leitura: _i('book-open'),
  escrita: _i('pen'),
  metas: _i('bullseye'),
  financas: _i('wallet'),
  dashboard: _i('chart-column'),
  retro: _i('binoculars'),
  config: _i('gear'),
  link: _i('link'),
  refresh: _i('rotate'),
  x: _i('xmark'),
  chevD: _i('chevron-down'),
  chevR: _i('chevron-right'),
  chevL: _i('chevron-left'),
  search: _i('magnifying-glass'),
  clock: _i('clock'),
  pin: _i('location-dot'),
  moon: _i('moon'),
  bell: _i('bell'),
  alert: _i('triangle-exclamation'),
  bolt: _i('bolt'),
  inbox: _i('inbox'),
  user: _i('user'),
  responder: _i('reply'),
  enviar: _i('paper-plane'),
  acompanhar: _i('eye'),
  pesquisar: _i('magnifying-glass'),
  ler: _i('book-open'),
  escrever: _i('pen'),
  revisar: _i('check'),
  analisar: _i('chart-column'),
  planejar: _i('list-check'),
  reuniao: _i('users'),
  pagar: _i('credit-card'),
  executar: _i('play')
};

const TIPO_ACAO = {
  responder: 'Responder', enviar: 'Enviar', acompanhar: 'Acompanhar', pesquisar: 'Pesquisar', ler: 'Ler',
  escrever: 'Escrever', revisar: 'Revisar', analisar: 'Analisar', planejar: 'Planejar', reuniao: 'Reunião',
  pagar: 'Pagar', executar: 'Executar'
};
const URGENCIA = {
  imediata: { t: 'Imediata', cor: 'var(--err)' }, alta: { t: 'Alta', cor: 'var(--p2)' },
  media: { t: 'Média', cor: 'var(--warn)' }, baixa: { t: 'Baixa', cor: 'var(--info)' }, nenhuma: { t: 'Nenhuma', cor: 'var(--txt3)' }
};
const ORIGEM_ENTRADA = { slack: 'Slack', email: 'E-mail', teams: 'Teams', onedrive: 'OneDrive', agenda: 'Agenda', backlog: 'Backlog', manual: 'Manual' };

/* ---------- Modelo: derivados de tarefa/projeto ---------- */
const aberta = t => !t.concluida && !t.abandonada;
const prioDe = t => Math.min(4, Math.max(1, Number(t.prioridade) || 4));
const ehBacklog = t => aberta(t) && prioDe(t) === 4 && !t.vencimento;
const ehIdeia = t => (t.etiquetas || []).some(e => norm(e) === 'ideia');
const ETQ_MANUTENCAO = 'manutencao'; // tarefa sem meta por escolha: nunca aparece como chip
const ehDuet = t => (t.etiquetas || []).includes('triagem');
function frenteDe(t) { // frente = projeto tipo 'frente', ou o pai de um projeto com fim
  const p = byId('projetos', t.projeto_id); if (!p) return null;
  if (p.tipo === 'projeto' && p.pai_id) return byId('projetos', p.pai_id) || p;
  return p;
}
const projetoFimDe = t => { const p = byId('projetos', t.projeto_id); return p && p.tipo === 'projeto' ? p : null; };
function silenciadoAte(t) { // etiqueta reavaliar:AAAA-MM-DD = não incomodar até a data
  for (const e of (t.etiquetas || [])) {
    const m = /^reavaliar:(\d{4}-\d{2}-\d{2})$/i.exec(e);
    if (m && m[1] >= spHoje()) return m[1];
  }
  return null;
}
const etiquetasVisiveis = t => (t.etiquetas || []).filter(e => e !== 'triagem' && e !== ETQ_MANUTENCAO && !/^reavaliar:/i.test(e));
const linksDe = t => (Array.isArray(t.links) ? t.links : []).filter(l => l && l.url);
const temLink = t => linksDe(t).length > 0;
const hostDe = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (_) { return u; } };
const areaNome = id => (areaDe(id) || {}).nome || '';
const areaPorNome = n => T('areas').find(a => norm(a.nome) === norm(n));
const duracaoMin = t => Number(t.estimativa_min) || 0;

/* ---------- Estados de tela ---------- */
const TelaEstado = { carregando: false, erro: null, ultima: null };
function esqueletoHTML(n) {
  let h = '<div class="skel-wrap" aria-busy="true" aria-label="Carregando">';
  for (let i = 0; i < (n || 6); i++) h += '<div class="skel-row"><i></i><b style="width:' + (38 + (i * 17) % 44) + '%"></b><em></em></div>';
  return h + '</div>';
}
function vazioHTML(msg, sub) { return '<div class="vazio"><div class="vazio-t">' + esc(msg) + '</div>' + (sub ? '<div class="vazio-s">' + esc(sub) + '</div>' : '') + '</div>'; }
function erroHTML(msg) {
  return '<div class="erro-box" role="alert"><div>' + ICO.alert + '<span>' + esc(msg || 'Não consegui carregar os dados.') + '</span></div>'
    + '<button class="btn" data-act="tt-recarregar">Tentar de novo</button></div>';
}
/* Carrega ao abrir a tela e no botão Atualizar (sem realtime). Atualiza o cache local. */
async function recarregarDados() {
  if (TelaEstado.carregando) return;
  TelaEstado.carregando = true; TelaEstado.erro = null; render({ manterScroll: true, semFade: true });
  try {
    if (!window.pullAll) throw { msg: 'Sincronização indisponível.' };
    if (!navigator.onLine) throw { msg: 'Você está offline. Mostrando os dados salvos neste aparelho.' };
    if (!usuarioAutenticado()) throw { msg: 'Entre com o Google para ler os dados do Supabase.' };
    const r = await pullAll(true);
    if (r === false) throw { msg: S.syncErr || 'Não consegui falar com o Supabase.' };
    TelaEstado.ultima = new Date();
  } catch (e) { TelaEstado.erro = (e && e.msg) || String(e); }
  TelaEstado.carregando = false;
  render({ manterScroll: true, semFade: true });
}
act('tt-recarregar', () => recarregarDados());
/* Carrega uma vez ao abrir a primeira tela nova da sessão */
let _telasCarregadas = false;
function garantirCarga() {
  if (_telasCarregadas) return; _telasCarregadas = true;
  if (window.usuarioAutenticado && usuarioAutenticado() && navigator.onLine) setTimeout(() => recarregarDados(), 50);
}
function cabecalhoTela(titulo, resumo, extra) {
  const ult = TelaEstado.ultima ? 'atualizado ' + spPartes(TelaEstado.ultima).hm : '';
  return '<header class="pg-h"><div class="pg-t"><h1>' + esc(titulo) + '</h1>' + (resumo ? '<span class="pg-s">' + resumo + '</span>' : '') + '</div>'
    + '<div class="pg-a">' + (extra || '') + (ult ? '<span class="pg-up">' + ult + '</span>' : '')
    + '<button class="btn ghost" data-act="tt-recarregar" aria-label="Atualizar dados"' + (TelaEstado.carregando ? ' disabled' : '') + '>'
    + '<span class="' + (TelaEstado.carregando ? 'girar' : '') + '">' + ICO.refresh + '</span>Atualizar</button></div></header>'
    + (TelaEstado.erro ? erroHTML(TelaEstado.erro) : '');
}

/* ---------- Componentes ---------- */
/* Chip padrão: borda 1px + fundo leve na cor da categoria, ícone Font Awesome antes do texto.
   Categorias (cores): urgência (por nível), ação (verde-água), pessoa (violeta), vencimento
   (vermelho atrasado / verde hoje), duração e link (neutros), etiqueta (cor cadastrada). */
function chipMeta(icone, texto, cor, titulo, extra) {
  return '<span class="cm' + (extra ? ' ' + extra : '') + '" style="--c:' + cor + '"' + (titulo ? ' title="' + esc(titulo) + '"' : '') + '>'
    + (icone ? '<i class="ic fa-solid fa-' + icone + '" aria-hidden="true"></i>' : '') + '<span>' + texto + '</span></span>';
}
const COR_ACAO = '#4CC9B4', COR_PESSOA = '#A78BFA';
function chipTipo(t) {
  if (!t.tipo_acao || !TIPO_ACAO[t.tipo_acao]) return '';
  const nome = { responder: 'reply', enviar: 'paper-plane', acompanhar: 'eye', pesquisar: 'magnifying-glass', ler: 'book-open', escrever: 'pen', revisar: 'check', analisar: 'chart-column', planejar: 'list-check', reuniao: 'users', pagar: 'credit-card', executar: 'play' }[t.tipo_acao] || 'bolt';
  return chipMeta(nome, TIPO_ACAO[t.tipo_acao], COR_ACAO, 'Tipo de ação');
}
function chipUrg(t) {
  const u = URGENCIA[t.urgencia]; if (!u || t.urgencia === 'nenhuma') return '';
  return chipMeta('bolt', u.t, u.cor, 'Urgência ' + u.t);
}
function chipPessoa(t) { return t.responder_a ? chipMeta('user', esc(t.responder_a), COR_PESSOA, 'Para ' + t.responder_a) : ''; }
function vencChip(t) {
  if (!t.vencimento) return '';
  const atras = t.vencimento < spHoje() && !t.concluida, hoje = t.vencimento === spHoje();
  return chipMeta('calendar', relData(t.vencimento) + (t.hora ? ' · ' + fmtHora(t.hora) : ''), atras ? 'var(--err)' : hoje ? 'var(--ok)' : 'var(--txt2)', atras ? 'Atrasada' : 'Prazo');
}
const PRIO_TXT = { 1: 'urgente (P1)', 2: 'alta (P2)', 3: 'média (P3)', 4: 'baixa (P4)' };
/* A bolinha É a prioridade (cor + espessura do anel) e conclui a tarefa ao toque. */
function anelBtn(t) {
  const p = prioDe(t), feita = t.concluida || t.abandonada;
  return '<button type="button" class="anel p' + p + (t.concluida ? ' ok' : '') + '" data-act="tt-concluir" data-id="' + t.id + '" aria-pressed="' + !!t.concluida + '"'
    + ' aria-label="' + (t.concluida ? 'Reabrir tarefa' : 'Concluir tarefa') + ', prioridade ' + PRIO_TXT[p] + '" title="' + (t.concluida ? 'Reabrir' : 'Concluir') + ' · prioridade ' + PRIO_TXT[p] + '"' + (t.abandonada ? ' disabled' : '') + '></button>';
}
act('tt-concluir', el => {
  const t = byId('tarefas', el.dataset.id); if (!t) return;
  if (t.concluida) { dbPatch('tarefas', t.id, { concluida: false, concluida_em: null }); render({ manterScroll: true, semFade: true }); if ($('#gaveta')) fechaGaveta(); }
  else { el.classList.add('ok'); setTimeout(() => { concluirTarefa(t.id); if ($('#gaveta')) fechaGaveta(); }, 160); }
});
function seloDuet() { return chipMeta('robot', 'Duet', 'var(--txt3)', 'Criada pelo Duet na triagem'); }

/* Linha de tarefa (Lista, Backlog, Projeto, Hoje). o: {semFrente, semArea, mostrarLink} */
function linhaTarefa(t, o) {
  o = o || {};
  const fr = frenteDe(t), pj = projetoFimDe(t);
  const ctx = [];
  if (!o.semFrente && fr) ctx.push(esc(fr.nome));
  if (!o.semProjeto && pj) ctx.push(esc(pj.nome));
  const sil = silenciadoAte(t);
  const subs = (t.subtarefas || []);
  const etqs = etiquetasVisiveis(t).slice(0, 3).map(e => chipMeta('tag', esc(e), etiquetaCor(e), 'Etiqueta')).join('');
  const direita = [
    window.MissaoUI ? MissaoUI.marca(t) : '',
    chipTipo(t), chipUrg(t), chipPessoa(t), etqs,
    t.abandonada ? chipMeta('ban', 'abandonada', 'var(--txt3)') : (t.concluida && t.concluida_em ? chipMeta('check', 'feita ' + relData(spPartes(t.concluida_em).data), 'var(--ok)') : vencChip(t)),
    duracaoMin(t) ? chipMeta('clock', fmtHoras(duracaoMin(t)), 'var(--txt2)', 'Duração estimada') : '',
    t.recorrencia ? chipMeta('repeat', esc(recLabel(t.recorrencia)), 'var(--txt2)', 'Repete') : '',
    temLink(t) ? chipMeta('link', 'link', 'var(--acc-txt)', 'Tem link') : '',
    ehDuet(t) ? seloDuet() : '',
    o.semMeta ? '' : mtChipTarefa(t)
  ].join('');
  return '<div class="tr p' + prioDe(t) + (t.concluida || t.abandonada ? ' feita' : '') + (sil ? ' silenciada' : '') + '" role="button" tabindex="0" data-act="tt-abrir" data-id="' + t.id + '">'
    + anelBtn(t)
    + '<div class="tr-m"><div class="tr-t">' + esc(t.titulo) + '</div>'
    + (direita ? '<div class="tr-d">' + direita + '</div>' : '')
    + ((ctx.length || sil || subs.length) ? '<div class="tr-c">'
      + (ctx.length ? '<span>' + ctx.join(' › ') + '</span>' : '')
      + (subs.length ? '<span>' + subs.filter(s => s.feito).length + '/' + subs.length + ' passos</span>' : '')
      + (sil ? '<span class="sil">silenciado até ' + fmtDM(sil) + '</span>' : '') + '</div>' : '')
    + (o.links && temLink(t) ? '<div class="tr-l">' + linksDe(t).slice(0, 3).map(l => '<a class="bk-link" href="' + esc(l.url) + '" target="_blank" rel="noopener noreferrer">' + ICO.link
      + '<span>' + esc(hostDe(l.url)) + '</span></a>').join('') + '</div>' : '')
    + '</div>'
    + (o.direcionar ? '<button type="button" class="tr-rg" data-act="bk-dir" data-id="' + t.id + '" aria-label="Direcionar tarefa" title="Direcionar"><i class="fa-solid fa-location-arrow" aria-hidden="true"></i></button>' : '')
    + (o.reagendar ? '<button type="button" class="tr-rg" data-act="fc-um" data-id="' + t.id + '" aria-label="Reagendar tarefa" title="Reagendar"><i class="fa-solid fa-calendar-plus" aria-hidden="true"></i></button>' : '')
    + '</div>';
}
/* link dentro da linha abre a página, sem abrir a gaveta */
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('a.bk-link')) e.stopPropagation(); }, true);
act('tt-abrir', el => abrirGaveta(el.dataset.id));
document.addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.tr[data-act=tt-abrir],.card-tr[data-act]')) { e.preventDefault(); e.target.click(); }
});

/* Cabeçalho de grupo recolhível (estado guardado na sessão) */
const _fechados = new Set();
function grupoHTML(chave, titulo, n, corpo, o) {
  o = o || {};
  const fechado = _fechados.has(chave);
  return '<section class="grp' + (o.sub ? ' sub' : '') + (fechado ? ' fechado' : '') + '">'
    + '<button class="grp-h" data-act="tt-grupo" data-k="' + esc(chave) + '" aria-expanded="' + (!fechado) + '">'
    + '<span class="grp-seta">' + ICO.chevD + '</span>'
    + (o.cor ? '<i class="grp-dot" style="background:' + o.cor + '"></i>' : '')
    + '<span class="grp-n">' + titulo + '</span><span class="grp-c">' + n + '</span>' + (o.extra || '') + '</button>'
    + '<div class="grp-b">' + corpo + '</div></section>';
}
act('tt-grupo', el => {
  const k = el.dataset.k; if (_fechados.has(k)) _fechados.delete(k); else _fechados.add(k);
  const s = el.closest('.grp'); s.classList.toggle('fechado'); el.setAttribute('aria-expanded', !s.classList.contains('fechado'));
});

function barraProgresso(feitos, total, o) {
  const pct = total ? Math.round(feitos / total * 100) : 0;
  return '<span class="prog' + ((o && o.grande) ? ' g' : '') + '" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100" aria-label="Progresso">'
    + '<i style="width:' + pct + '%"></i></span><span class="prog-n">' + feitos + '/' + total + '</span>';
}
/* progresso do projeto: passos concluídos / total, ordenados por `ordem` */
function passosDoProjeto(pid) { return ordenar(T('tarefas').filter(t => t.projeto_id === pid && !t.abandonada), t => t.ordem || 0); }

/* ---------- Gaveta de detalhe (painel lateral; folha no celular) ---------- */
function linkify(txt) {
  return esc(txt).replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)])/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>').replace(/\n/g, '<br>');
}
function fechaGaveta() {
  const g = $('#gaveta'); if (!g) return;
  g.classList.remove('on'); setTimeout(() => { const x = $('#gaveta'); if (x && !x.classList.contains('on')) x.remove(); }, 180);
  if (window._gavetaFoco && document.contains(window._gavetaFoco)) window._gavetaFoco.focus();
}
act('tt-fechar', () => fechaGaveta());
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#gaveta')) fechaGaveta(); });
function propHTML(k, v) { return v ? '<div class="pr"><dt>' + k + '</dt><dd>' + v + '</dd></div>' : ''; }
function abrirGaveta(id) {
  const t = byId('tarefas', id); if (!t) return;
  window._gavetaFoco = document.activeElement;
  const coms = t.comentarios || [], lks = linksDe(t);
  const prazo = t.vencimento ? relData(t.vencimento) + ' · ' + fmtDM(t.vencimento) + '/' + t.vencimento.slice(0, 4) + (t.hora ? ' às ' + fmtHora(t.hora) : '') : '';
  const atras = t.vencimento && t.vencimento < spHoje() && !t.concluida;
  /* Só o que importa: título, prazo, tipo de ação, comentário e links. */
  const html = '<div class="g-scrim" data-act="tt-fechar"></div><aside class="g-box" role="dialog" aria-modal="true" aria-labelledby="g-tit">'
    + '<div class="g-grab"></div>'
    + '<div class="g-h">' + anelBtn(t) + '<span class="g-h-s">' + (t.concluida ? 'Concluída' : t.abandonada ? 'Abandonada' : 'Aberta') + '</span>'
    + '<button class="iconbtn" data-act="tt-fechar" aria-label="Fechar">' + ICO.x + '</button></div>'
    + '<h2 class="g-t" id="g-tit">' + esc(t.titulo) + '</h2>'
    + '<div class="g-meta">'
    + (prazo ? chipMeta('calendar', prazo + '', atras ? 'var(--err)' : t.vencimento === spHoje() ? 'var(--ok)' : 'var(--txt2)', 'Prazo de entrega') : '')
    + chipTipo(t) + mtChipTarefa(t, true) + '</div>'
    + (t.versao_minima ? '<p class="g-min"><b>Versão mínima:</b> ' + esc(t.versao_minima) + '</p>' : '')
    + (coms.length || t.descricao ? '<div class="g-sec"><h3>Comentário</h3>'
      + (t.descricao ? '<div class="g-desc">' + linkify(t.descricao) + '</div>' : '')
      + coms.map(c => '<div class="g-com"><small>' + (c.criado_em ? fmtDM(spPartes(c.criado_em).data) + ' ' + spPartes(c.criado_em).hm : '') + '</small>' + linkify(c.texto || '') + '</div>').join('') + '</div>' : '')
    + (lks.length ? '<div class="g-sec"><h3>Links</h3>' + lks.map(l => '<a class="g-link" href="' + esc(l.url) + '" target="_blank" rel="noopener noreferrer"><i class="ic fa-solid fa-link" aria-hidden="true"></i>'
      + '<span><b>' + esc(l.titulo && l.titulo !== l.url ? l.titulo : hostDe(l.url)) + '</b><small>' + esc(hostDe(l.url)) + '</small></span></a>').join('') + '</div>' : '')
    + '<div class="g-acoes"><button class="btn" data-act="tt-editar" data-id="' + t.id + '"><i class="fa-solid fa-pen" aria-hidden="true"></i> Editar</button></div>'
    + '</aside>';
  const ex = $('#gaveta'); if (ex) ex.remove();
  const g = document.createElement('div'); g.id = 'gaveta'; g.innerHTML = html; document.body.appendChild(g);
  requestAnimationFrame(() => { g.classList.add('on'); const b = g.querySelector('.g-h .iconbtn'); if (b) b.focus(); });
}
act('tt-editar', el => { const id = el.dataset.id; fechaGaveta(); setTimeout(() => abrirTarefa(id), 200); });

/* ---------- Filtro simples guardado por tela ---------- */
const FILTROS = {};
function selectHTML(chave, rotulo, opcoes, atual, tela) {
  return '<label class="flt"><span class="flt-l">' + rotulo + '</span><select class="flt-s" data-chg="tt-filtro" data-tela="' + tela + '" data-k="' + chave + '" aria-label="' + rotulo + '">'
    + opcoes.map(([v, t]) => '<option value="' + esc(v) + '"' + (String(atual) === String(v) ? ' selected' : '') + '>' + esc(t) + '</option>').join('') + '</select></label>';
}
act('tt-filtro', el => { FILTROS[el.dataset.tela] = FILTROS[el.dataset.tela] || {}; FILTROS[el.dataset.tela][el.dataset.k] = el.value; render({ manterScroll: true, semFade: true }); });

/* ============ AGENDA: eventos, carga do dia, cores ============ */
const cfgJanelaUtilMin = () => Math.max(1, Number(getCfg('janela_util', 8)) || 8) * 60;
function cfgAgendaJanela() {
  const j = getCfg('agenda_janela', null) || {};
  return { ini: hmParaMin(j.inicio || '07:00') ?? 420, fim: hmParaMin(j.fim || '22:00') ?? 1320 };
}
const eventosAtivos = () => T('eventos').filter(e => e.status !== 'cancelado');
/* Dia inteiro (Google): início no 1º dia, fim EXCLUSIVO. Guardado como meia-noite UTC ou de
   São Paulo — nos dois casos o dia certo é o da data que aparece no instante, lido no fuso em
   que ele cai à meia-noite. */
function diasDiaInteiro(e) {
  const a = new Date(e.inicio), b = new Date(e.fim);
  const dia = d => (d.getUTCHours() === 0 && d.getUTCMinutes() === 0) ? d.toISOString().slice(0, 10) : spPartes(d).data;
  const d0 = dia(a); let d1 = addDias(dia(b), -1); if (d1 < d0) d1 = d0;
  return [d0, d1];
}
/* Eventos de um dia (America/Sao_Paulo): {e, ini, fim} em minutos; dia inteiro à parte. */
function eventosDoDia(data, lista) {
  const dia = [], timed = [];
  for (const e of (lista || eventosAtivos())) {
    if (e.dia_inteiro) { const [d0, d1] = diasDiaInteiro(e); if (d0 <= data && data <= d1) dia.push({ e }); continue; }
    const s = spPartes(e.inicio), f = spPartes(e.fim);
    if (s.data > data || f.data < data) continue;
    if (f.data === data && f.min === 0 && s.data < data) continue;
    let ini = s.data === data ? s.min : 0, fim = f.data === data ? f.min : 1440;
    if (fim <= ini) fim = Math.min(1440, ini + 15);
    timed.push({ e, ini, fim });
  }
  timed.sort((a, b) => a.ini - b.ini || b.fim - a.fim);
  return { dia, timed };
}
const tarefasAbertasDoDia = data => T('tarefas').filter(t => aberta(t) && t.vencimento === data);
function prazoDeTarefa(t) { // tarefa com hora e sem estimativa = marcador de prazo ("até 10h")
  if (!t.vencimento || !t.hora || duracaoMin(t)) return null;
  const ini = hmParaMin(t.hora); return { t, ini, fim: Math.min(1440, ini + 30) };
}
function blocoDeTarefa(t) { // só tarefa com vencimento + hora + estimativa vira bloco na grade
  if (!t.vencimento || !t.hora || !duracaoMin(t)) return null;
  const ini = hmParaMin(t.hora); return { t, ini, fim: Math.min(1440, ini + duracaoMin(t)) };
}
/* Rotinas com hora: entram na agenda nos dias ativos. A semanal sai quando a cota da semana já foi cumprida. */
const ROTINAS_AG = 'Rotinas', COR_ROTINA = '#4CC9B4', nomeRotina = h => esc(h.nome);
function rotinasDoDia(data) {
  return habitosAtivos().filter(h => h.hora && diaAtivo(h, data) && (!h.criado_em || spPartes(h.criado_em).data <= data || diaFeito(h, data))
    && (h.tipo !== 'semanal' || diaFeito(h, data)
      || T('habito_registros').filter(r => r.habito_id === h.id && Number(r.valor) > 0 && r.data >= inicioSemana(data) && r.data <= fimSemana(data)).length < (Number(h.freq_semanal) || 1)))
    .map(h => { const ini = hmParaMin(h.hora); return { h, ini, fim: Math.min(1440, ini + (Number(h.duracao_min) || 30)), feita: diaFeito(h, data) }; });
}
function unirMin(intervalos) { // minutos cobertos pela união de intervalos
  const o = intervalos.slice().sort((a, b) => a[0] - b[0]); let tot = 0, fim = -1, ini = 0;
  for (const [a, b] of o) { if (a > fim) { if (fim > ini) tot += fim - ini; ini = a; fim = b; } else if (b > fim) fim = b; }
  return tot + (fim > ini ? fim - ini : 0);
}
/* Horas ocupadas do dia = eventos (união, sem dobrar sobreposição) + estimativas das tarefas com vencimento no dia
   + rotinas com hora ainda por fazer. tarMin já inclui rotMin; a rotina feita sai, como a tarefa concluída. */
function cargaDia(data) {
  const ev = eventosDoDia(data).timed, ts = tarefasAbertasDoDia(data);
  const evMin = unirMin(ev.map(x => [x.ini, x.fim])), rotMin = rotinasDoDia(data).reduce((s, r) => s + (r.feita ? 0 : Number(r.h.duracao_min) || 0), 0);
  const tarMin = ts.reduce((s, t) => s + duracaoMin(t), 0) + rotMin;
  return { evMin, tarMin, rotMin, total: evMin + tarMin, janela: cfgJanelaUtilMin(), sobrecarga: evMin + tarMin > cfgJanelaUtilMin() };
}
const textoCarga = c => (c.sobrecarga ? 'Dia carregado: ' : '') + fmtHoras(c.total) + ' de ' + fmtHoras(c.janela);

/* Cor por frente (= projeto): Tipolis, Urbitá, Nobi. Eventos e tarefas usam o projeto_id.
   Projeto filho herda a frente do pai (pai_id). Sem projeto → "Sem frente" (cinza). */
const COR_CAL = { 'Tipolis': '#5B9DF5', 'Urbitá': '#E0894B', 'Nobi': '#B38AF0' };
const FRENTES_AGENDA = Object.keys(COR_CAL), SEM_FRENTE = 'Sem frente', COR_SEM_FRENTE = '#8A9490';
const semAcento = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function frenteDeProjeto(projetoId) {
  let p = projetoId && byId('projetos', projetoId), n = 0;
  while (p && n++ < 6) {
    const f = FRENTES_AGENDA.find(x => semAcento(x) === semAcento(p.nome)); if (f) return f;
    p = p.pai_id && byId('projetos', p.pai_id);
  }
  return null;
}
const chaveCalendario = e => frenteDeProjeto(e.projeto_id) || SEM_FRENTE;
const chaveTarefa = t => frenteDeProjeto(t.projeto_id) || SEM_FRENTE;
const corCalendario = chave => COR_CAL[chave] || COR_SEM_FRENTE;
const corEvento = e => corCalendario(chaveCalendario(e));
const corTarefa = t => corCalendario(chaveTarefa(t));
/* Sobreposição lado a lado (como no Google Agenda): devolve cada bloco com col/cols */
function layoutBlocos(blocos) {
  const o = blocos.slice().sort((a, b) => a.ini - b.ini || b.fim - a.fim); const out = []; let cluster = [], fimCluster = -1;
  const fechar = () => { if (!cluster.length) return; const cols = []; for (const b of cluster) { let c = cols.findIndex(f => f <= b.ini); if (c < 0) { c = cols.length; cols.push(0); } cols[c] = b.fim; b.col = c; } for (const b of cluster) b.cols = cols.length; out.push(...cluster); cluster = []; };
  for (const b of o) { if (cluster.length && b.ini >= fimCluster) { fechar(); fimCluster = -1; } cluster.push(b); fimCluster = Math.max(fimCluster, b.fim); }
  fechar(); return out;
}

/* ============ ATUALIZAÇÃO PERIÓDICA (sem realtime no banco) ============
   Com a tela aberta, recarrega do Supabase a cada 60 s e só redesenha se algo mudou. */
const TELAS_VIVAS = ['hoje', 'agenda', 'geral'];
setInterval(async () => {
  try {
    if (document.visibilityState !== 'visible' || TelaEstado.carregando) return;
    if (!TELAS_VIVAS.includes(rotaAtual().nome)) return;
    if (!window.usuarioAutenticado || !usuarioAutenticado() || !navigator.onLine) return;
    if ($('#gaveta')) return; // não redesenha por baixo da gaveta aberta
    const r = await pullAll(true);
    TelaEstado.ultima = new Date();
    if (r === true) render({ manterScroll: true, semFade: true });
  } catch (_) {}
}, 60000);
