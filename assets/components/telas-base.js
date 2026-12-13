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

/* ---------- Ícones (traço 1,6px, currentColor) ---------- */
const _i = (d, o) => '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (o || '') + '>' + d + '</svg>';
const ICO = {
  geral: _i('<path d="M3 7.5A1.5 1.5 0 0 1 4.5 6H9l2 2h8.5A1.5 1.5 0 0 1 21 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/><path d="M8 13h8"/>'),
  hoje: _i('<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>'),
  lista: _i('<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r=".6"/><circle cx="4" cy="12" r=".6"/><circle cx="4" cy="18" r=".6"/>'),
  backlog: _i('<path d="M4 7h16M6 12h12M8 17h8"/>'),
  projetos: _i('<path d="M3 7.5A1.5 1.5 0 0 1 4.5 6H9l2 2h8.5A1.5 1.5 0 0 1 21 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/>'),
  agenda: _i('<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
  revisao: _i('<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v4h-4"/><path d="M12 8v4l2.5 1.5"/>'),
  triagem: _i('<path d="M4 5h16l-6 8v5l-4 2v-7z"/>'),
  mais: _i('<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'),
  tarefas: _i('<circle cx="12" cy="12" r="8.5"/><path d="m8.5 12.2 2.4 2.4 4.6-5"/>'),
  habitos: _i('<path d="M4 12a8 8 0 0 1 13.6-5.7L20 8.5"/><path d="M20 4v4.5h-4.5"/><path d="M20 12a8 8 0 0 1-13.6 5.7L4 15.5"/><path d="M4 20v-4.5h4.5"/>'),
  treino: _i('<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>'),
  leitura: _i('<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z"/>'),
  escrita: _i('<path d="M4 20l1-4L16.5 4.5a2 2 0 0 1 3 3L8 19z"/><path d="M14.5 6.5l3 3"/>'),
  metas: _i('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8"/>'),
  financas: _i('<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6.5 9.5v.01M17.5 14.5v.01"/>'),
  dashboard: _i('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
  retro: _i('<path d="M3 17h18M6 17a6 6 0 0 1 12 0M12 5v3M5 9l2 1.6M19 9l-2 1.6"/>'),
  config: _i('<circle cx="12" cy="12" r="3"/><path d="M19.4 14a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V20a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H4a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H10a1.7 1.7 0 0 0 1-1.5V4a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V10a1.7 1.7 0 0 0 1.5 1H20a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  link: _i('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
  refresh: _i('<path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v5h-5"/>'),
  x: _i('<path d="M6 6l12 12M18 6 6 18"/>'),
  chevD: _i('<path d="m6 9 6 6 6-6"/>'),
  chevR: _i('<path d="m9 6 6 6-6 6"/>'),
  chevL: _i('<path d="m15 6-6 6 6 6"/>'),
  search: _i('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4-4"/>'),
  clock: _i('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  pin: _i('<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>'),
  moon: _i('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>'),
  bell: _i('<path d="M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15z"/><path d="M10 21h4"/>'),
  alert: _i('<path d="M12 4 3 19.5h18z"/><path d="M12 10v4.5M12 17.2v.01"/>'),
  bolt: _i('<path d="M13 3 5 13.5h6L10 21l8-10.5h-6z"/>'),
  inbox: _i('<path d="M4 13l2.5-7.5A1.5 1.5 0 0 1 8 4.5h8a1.5 1.5 0 0 1 1.5 1L20 13v5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18z"/><path d="M4 13h4.5l1 2.5h5l1-2.5H20"/>'),
  user: _i('<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>'),
  // tipo_acao
  responder: _i('<path d="M9 7 4 12l5 5"/><path d="M4 12h9a7 7 0 0 1 7 7"/>'),
  enviar: _i('<path d="M21 3 10.5 13.5M21 3l-6.5 18-4-7.5L3 9.5z"/>'),
  acompanhar: _i('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.6"/>'),
  pesquisar: _i('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4-4"/>'),
  ler: _i('<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z"/>'),
  escrever: _i('<path d="M4 20l1-4L16.5 4.5a2 2 0 0 1 3 3L8 19z"/>'),
  revisar: _i('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  analisar: _i('<path d="M4 20V10M10 20V4M16 20v-7"/>'),
  planejar: _i('<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 13h5"/>'),
  reuniao: _i('<circle cx="9" cy="9" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0M16 6.5a3 3 0 0 1 0 5.5M17.5 14.5A5.5 5.5 0 0 1 21 19"/>'),
  pagar: _i('<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18"/>'),
  executar: _i('<path d="m7 5 12 7-12 7z"/>')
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
const etiquetasVisiveis = t => (t.etiquetas || []).filter(e => e !== 'triagem' && !/^reavaliar:/i.test(e));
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
function chipPrio(t) { const p = prioDe(t); return '<span class="chip-p p' + p + '" title="Prioridade ' + p + '">P' + p + '</span>'; }
function chipTipo(t) {
  if (!t.tipo_acao || !TIPO_ACAO[t.tipo_acao]) return '';
  return '<span class="chip-t" title="Tipo de ação">' + (ICO[t.tipo_acao] || '') + TIPO_ACAO[t.tipo_acao] + '</span>';
}
function pontoUrg(t) {
  const u = URGENCIA[t.urgencia]; if (!u || t.urgencia === 'nenhuma') return '';
  return '<span class="urg" title="Urgência: ' + u.t + '" style="--c:' + u.cor + '"><i></i><span class="vh">Urgência ' + u.t + '</span></span>';
}
function vencChip(t) {
  if (!t.vencimento) return '';
  const atras = t.vencimento < spHoje() && !t.concluida;
  return '<span class="venc' + (atras ? ' atras' : t.vencimento === spHoje() ? ' hoje' : '') + '">' + relData(t.vencimento) + (t.hora ? ' · ' + fmtHora(t.hora) : '') + '</span>';
}
function seloDuet() { return '<span class="selo-duet" title="Criada pelo Duet na triagem">Duet</span>'; }

/* Linha de tarefa (Lista, Backlog, Projeto, Hoje). o: {semFrente, semArea, mostrarLink} */
function linhaTarefa(t, o) {
  o = o || {};
  const fr = frenteDe(t), pj = projetoFimDe(t);
  const ctx = [];
  if (!o.semFrente && fr) ctx.push(esc(fr.nome));
  if (!o.semProjeto && pj) ctx.push(esc(pj.nome));
  const sil = silenciadoAte(t);
  const subs = (t.subtarefas || []);
  const direita = [
    chipTipo(t), pontoUrg(t), o.semPrio ? '' : chipPrio(t), t.abandonada ? '<span class="venc">abandonada</span>' : (t.concluida && t.concluida_em ? '<span class="venc">feita ' + relData(spPartes(t.concluida_em).data) + '</span>' : vencChip(t)),
    duracaoMin(t) ? '<span class="dur">' + ICO.clock + fmtHoras(duracaoMin(t)) + '</span>' : '',
    temLink(t) ? '<span class="lk" title="Tem link">' + ICO.link + '<span class="vh">Tem link</span></span>' : '',
    ehDuet(t) ? seloDuet() : ''
  ].join('');
  return '<div class="tr p' + prioDe(t) + (t.concluida || t.abandonada ? ' feita' : '') + (sil ? ' silenciada' : '') + '" role="button" tabindex="0" data-act="tt-abrir" data-id="' + t.id + '">'
    + '<span class="anel" aria-hidden="true"></span>'
    + '<div class="tr-m"><div class="tr-t">' + esc(t.titulo) + '</div>'
    + ((ctx.length || t.responder_a || sil || subs.length) ? '<div class="tr-c">'
      + (t.responder_a ? '<span class="para">para: ' + esc(t.responder_a) + '</span>' : '')
      + (ctx.length ? '<span>' + ctx.join(' › ') + '</span>' : '')
      + (subs.length ? '<span>' + subs.filter(s => s.feito).length + '/' + subs.length + ' passos</span>' : '')
      + (sil ? '<span class="sil">silenciado até ' + fmtDM(sil) + '</span>' : '') + '</div>' : '')
    + (o.links && temLink(t) ? '<div class="tr-l">' + linksDe(t).slice(0, 3).map(l => '<a class="bk-link" href="' + esc(l.url) + '" target="_blank" rel="noopener noreferrer">' + ICO.link
      + '<span>' + esc(hostDe(l.url)) + '</span></a>').join('') + '</div>' : '')
    + '</div><div class="tr-d">' + direita + '</div></div>';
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
  const fr = frenteDe(t), pj = projetoFimDe(t), ar = areaDe(t.area_id) || (fr && areaDe(fr.area_id));
  const sil = silenciadoAte(t);
  const subs = t.subtarefas || [], coms = t.comentarios || [], lks = linksDe(t);
  const estado = t.concluida ? 'Concluída' : t.abandonada ? 'Abandonada' : 'Aberta';
  const html = '<div class="g-scrim" data-act="tt-fechar"></div><aside class="g-box" role="dialog" aria-modal="true" aria-label="Detalhe da tarefa">'
    + '<div class="g-grab"></div>'
    + '<div class="g-h"><div class="g-chips">' + chipPrio(t) + chipTipo(t) + pontoUrg(t) + (ehDuet(t) ? seloDuet() : '') + '</div>'
    + '<button class="iconbtn" data-act="tt-fechar" aria-label="Fechar">' + ICO.x + '</button></div>'
    + '<h2 class="g-t">' + esc(t.titulo) + '</h2>'
    + (t.responder_a ? '<div class="g-para">' + ICO.user + 'para: ' + esc(t.responder_a) + '</div>' : '')
    + (lks.length ? '<div class="g-sec"><h3>Links</h3>' + lks.map(l => '<a class="g-link" href="' + esc(l.url) + '" target="_blank" rel="noopener noreferrer">' + ICO.link
      + '<span><b>' + esc(l.titulo && l.titulo !== l.url ? l.titulo : hostDe(l.url)) + '</b><small>' + esc(hostDe(l.url)) + '</small></span></a>').join('') + '</div>' : '')
    + (t.descricao ? '<div class="g-sec"><h3>Descrição</h3><div class="g-desc">' + linkify(t.descricao) + '</div></div>' : '')
    + (subs.length ? '<div class="g-sec"><h3>Subtarefas <span class="c">' + subs.filter(s => s.feito).length + '/' + subs.length + '</span></h3>'
      + subs.map(s => '<div class="g-sub' + (s.feito ? ' f' : '') + '"><span class="anel' + (s.feito ? ' ok' : '') + '"></span>' + esc(s.texto || s.titulo || '') + '</div>').join('') + '</div>' : '')
    + (coms.length ? '<div class="g-sec"><h3>Comentários <span class="c">' + coms.length + '</span></h3>'
      + coms.map(c => '<div class="g-com"><small>' + (c.criado_em ? fmtDM(spPartes(c.criado_em).data) + ' ' + spPartes(c.criado_em).hm : '') + '</small>' + linkify(c.texto || '') + '</div>').join('') + '</div>' : '')
    + '<div class="g-sec"><h3>Propriedades</h3><dl class="props">'
    + propHTML('Estado', estado)
    + propHTML('Área', ar ? esc(ar.nome) : '')
    + propHTML('Frente', fr ? esc(fr.nome) : '')
    + propHTML('Projeto', pj ? esc(pj.nome) : '')
    + propHTML('Prioridade', 'P' + prioDe(t))
    + propHTML('Tipo de ação', t.tipo_acao ? (TIPO_ACAO[t.tipo_acao] || esc(t.tipo_acao)) : '')
    + propHTML('Urgência', t.urgencia && URGENCIA[t.urgencia] ? URGENCIA[t.urgencia].t : '')
    + propHTML('Para', t.responder_a ? esc(t.responder_a) : '')
    + propHTML('Vencimento', t.vencimento ? relData(t.vencimento) + ' · ' + fmtDM(t.vencimento) + '/' + t.vencimento.slice(0, 4) : '')
    + propHTML('Hora', t.hora ? fmtHora(t.hora) : '')
    + propHTML('Duração', duracaoMin(t) ? fmtHoras(duracaoMin(t)) : '')
    + propHTML('Etiquetas', etiquetasVisiveis(t).map(e => '<span class="etq">' + esc(e) + '</span>').join(' '))
    + propHTML('Silenciada', sil ? 'até ' + fmtDM(sil) : '')
    + propHTML('Origem', t.origem ? esc(t.origem) : '')
    + propHTML('Ordem', t.ordem != null ? String(t.ordem) : '')
    + propHTML('Criada em', t.criado_em ? fmtDM(spPartes(t.criado_em).data) + '/' + spPartes(t.criado_em).data.slice(0, 4) : '')
    + propHTML('Concluída em', t.concluida_em ? fmtDM(spPartes(t.concluida_em).data) : '')
    + '</dl></div></aside>';
  const ex = $('#gaveta'); if (ex) ex.remove();
  const g = document.createElement('div'); g.id = 'gaveta'; g.innerHTML = html; document.body.appendChild(g);
  requestAnimationFrame(() => { g.classList.add('on'); const b = g.querySelector('.g-h .iconbtn'); if (b) b.focus(); });
}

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
function blocoDeTarefa(t) { // só tarefa com vencimento + hora + estimativa vira bloco na grade
  if (!t.vencimento || !t.hora || !duracaoMin(t)) return null;
  const ini = hmParaMin(t.hora); return { t, ini, fim: Math.min(1440, ini + duracaoMin(t)) };
}
function unirMin(intervalos) { // minutos cobertos pela união de intervalos
  const o = intervalos.slice().sort((a, b) => a[0] - b[0]); let tot = 0, fim = -1, ini = 0;
  for (const [a, b] of o) { if (a > fim) { if (fim > ini) tot += fim - ini; ini = a; fim = b; } else if (b > fim) fim = b; }
  return tot + (fim > ini ? fim - ini : 0);
}
/* Horas ocupadas do dia = eventos (união, sem dobrar sobreposição) + estimativas das tarefas com vencimento no dia */
function cargaDia(data) {
  const ev = eventosDoDia(data).timed, ts = tarefasAbertasDoDia(data);
  const evMin = unirMin(ev.map(x => [x.ini, x.fim])), tarMin = ts.reduce((s, t) => s + duracaoMin(t), 0);
  return { evMin, tarMin, total: evMin + tarMin, janela: cfgJanelaUtilMin(), sobrecarga: evMin + tarMin > cfgJanelaUtilMin() };
}
const textoCarga = c => (c.sobrecarga ? 'Dia carregado: ' : '') + fmtHoras(c.total) + ' de ' + fmtHoras(c.janela);

/* Cor por calendário/conta: usa o mapeamento triagem_calendarios quando existir */
const COR_CAL = { 'Tipolis': '#5B9DF5', 'Urbitá': '#E0894B', 'Pessoal': '#B38AF0' };
const COR_CAL_EXTRA = ['#4FB8A8', '#D4B24A', '#E5718F', '#8FB75A', '#6C8CE0'];
function chaveCalendario(e) {
  const cfg = getCfg('triagem_calendarios', []);
  const m = Array.isArray(cfg) ? cfg.find(c => c.calendario === e.calendario && (!c.conta || !e.conta || c.conta === e.conta)) : null;
  if (m && m.projeto) return m.projeto;
  if (m && m.calendario && COR_CAL[m.calendario]) return m.calendario;
  if (COR_CAL[e.calendario]) return e.calendario;
  const pj = e.projeto_id && byId('projetos', e.projeto_id); if (pj && COR_CAL[pj.nome]) return pj.nome;
  const ar = e.area_id && areaDe(e.area_id); if (ar && COR_CAL[ar.nome]) return ar.nome;
  return e.calendario || e.conta || 'Outros';
}
function corCalendario(chave) {
  if (COR_CAL[chave]) return COR_CAL[chave];
  let h = 0; for (const c of String(chave)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return COR_CAL_EXTRA[h % COR_CAL_EXTRA.length];
}
const corEvento = e => corCalendario(chaveCalendario(e));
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
