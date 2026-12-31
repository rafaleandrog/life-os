'use strict';
/* ============ TELA: AGENDA ============
   Dia · Semana · Agenda (lista), no estilo do Google Agenda. Grade de 24h com 48px por
   hora, rola até agenda_janela.inicio. Eventos de `eventos` (status ≠ cancelado) em
   America/Sao_Paulo; dia inteiro numa faixa no topo; cor por calendário com legenda que
   liga/desliga; provisório tracejado; tarefas (vencimento+hora+duração) como bloco de
   outra cor; total de horas por dia (âmbar acima da janela útil); sobreposição lado a lado. */
const AG = { ocultos: new Set(), timer: null };
const PXH_AG = 48;
const ehMobile = () => matchMedia('(max-width:899px)').matches;
function rotaAgenda(params) {
  const visao = ['dia', 'semana', 'agenda'].includes(params[0]) ? params[0] : (ehMobile() ? 'agenda' : 'semana');
  const data = /^\d{4}-\d{2}-\d{2}$/.test(params[1] || '') ? params[1] : spHoje();
  return { visao, data };
}
const hrefAg = (visao, data) => 'agenda/' + visao + '/' + data;
function tituloPeriodo(visao, data) {
  const d = pDate(data);
  if (visao === 'dia') return DIAS_SEM_FULL[d.getDay()] + ', ' + d.getDate() + ' de ' + MESES[d.getMonth()] + ' de ' + d.getFullYear();
  if (visao === 'agenda') return MESES[d.getMonth()] + ' de ' + d.getFullYear();
  const a = pDate(inicioSemana(data)), b = pDate(addDias(inicioSemana(data), 6));
  return a.getMonth() === b.getMonth() ? a.getDate() + '–' + b.getDate() + ' de ' + MESES[a.getMonth()] + ' de ' + a.getFullYear()
    : a.getDate() + ' ' + MESES_C[a.getMonth()] + ' – ' + b.getDate() + ' ' + MESES_C[b.getMonth()] + ' ' + b.getFullYear();
}
function passoAgenda(visao) { return visao === 'dia' ? 1 : 7; }
function legendaAgenda() {
  const chaves = FRENTES_AGENDA.slice();
  const temSem = eventosAtivos().some(e => chaveCalendario(e) === SEM_FRENTE) || T('tarefas').some(t => aberta(t) && t.vencimento && chaveTarefa(t) === SEM_FRENTE);
  if (temSem) chaves.push(SEM_FRENTE);
  if (habitosAtivos().some(h => h.hora)) chaves.push(ROTINAS_AG);
  return '<div class="ag-leg" role="group" aria-label="Frentes">' + chaves.map(k => {
    const off = AG.ocultos.has(k);
    return '<button class="ag-lg' + (off ? ' off' : '') + '" data-act="ag-leg" data-k="' + esc(k) + '" aria-pressed="' + !off + '"><i style="--c:' + (k === ROTINAS_AG ? COR_ROTINA : corCalendario(k)) + '"></i>' + esc(k) + '</button>';
  }).join('') + '</div>';
}
act('ag-leg', el => { const k = el.dataset.k; if (AG.ocultos.has(k)) AG.ocultos.delete(k); else AG.ocultos.add(k); render({ manterScroll: true, semFade: true }); });
const visivel = e => !AG.ocultos.has(chaveCalendario(e));
const tarefaVisivel = t => !AG.ocultos.has(chaveTarefa(t));
const rotinasDoDiaAg = d => AG.ocultos.has(ROTINAS_AG) ? [] : rotinasDoDia(d);
const tarefasDoDiaAg = d => tarefasAbertasDoDia(d).filter(tarefaVisivel);
function cabecalhoAgenda(visao, data) {
  const seg = [['dia', 'Dia'], ['semana', 'Semana'], ['agenda', 'Lista']];
  return '<header class="ag-h"><div class="ag-nav">'
    + '<button class="btn" data-act="nav" data-r="' + hrefAg(visao, spHoje()) + '">Hoje</button>'
    + '<button class="iconbtn" data-act="nav" data-r="' + hrefAg(visao, addDias(data, -passoAgenda(visao))) + '" aria-label="Anterior">' + ICO.chevL + '</button>'
    + '<button class="iconbtn" data-act="nav" data-r="' + hrefAg(visao, addDias(data, passoAgenda(visao))) + '" aria-label="Próximo">' + ICO.chevR + '</button>'
    + '<h1 class="ag-t">' + esc(tituloPeriodo(visao, data)) + '</h1></div>'
    + '<div class="pg-a"><div class="seg" role="tablist">' + seg.map(([v, l]) => '<button role="tab" aria-selected="' + (v === visao) + '" class="' + (v === visao ? 'on' : '') + '" data-act="nav" data-r="' + hrefAg(v, data) + '">' + l + '</button>').join('') + '</div>'
    + '<button class="btn ghost" data-act="tt-recarregar" aria-label="Atualizar dados"' + (TelaEstado.carregando ? ' disabled' : '') + '><span class="' + (TelaEstado.carregando ? 'girar' : '') + '">' + ICO.refresh + '</span><span class="ag-at">Atualizar</span></button></div></header>'
    + (TelaEstado.erro ? erroHTML(TelaEstado.erro) : '');
}
function totalDiaHTML(c) { if (!c.total) return '<span class="ag-tot">&nbsp;</span>'; return '<span class="ag-tot' + (c.sobrecarga ? ' alta' : '') + '" title="' + esc(textoCarga(c)) + '">' + fmtHoras(c.total) + '</span>'; }
/* faixa "dia inteiro" + "sem horário" */
function faixaDia(data) {
  const ev = eventosDoDia(data, eventosAtivos().filter(visivel)).dia;
  const semHora = tarefasDoDiaAg(data).filter(t => !blocoDeTarefa(t) && !prazoDeTarefa(t));
  return ev.map(x => '<div class="ag-ad" style="--c:' + corEvento(x.e) + '" title="' + esc(x.e.titulo) + '">' + esc(x.e.titulo) + '</div>').join('')
    + semHora.map(t => '<button class="ag-sh" style="--c:' + corTarefa(t) + '" data-act="tt-abrir" data-id="' + t.id + '" title="' + esc(t.titulo) + '"><i class="fa-solid fa-check" aria-hidden="true"></i>' + esc(t.titulo) + '</button>').join('');
}
function blocosAgendaDia(data) {
  const blocos = [], pz = [];
  for (const x of eventosDoDia(data, eventosAtivos().filter(visivel)).timed) blocos.push({ tipo: 'ev', ini: x.ini, fim: x.fim, e: x.e });
  for (const t of tarefasDoDiaAg(data)) { const b = blocoDeTarefa(t); if (b) blocos.push({ tipo: 'ta', ini: b.ini, fim: b.fim, t }); else { const z = prazoDeTarefa(t); if (z) pz.push({ tipo: 'pz', ini: z.ini, fim: z.fim, t, col: 0, cols: 1 }); } }
  for (const r of rotinasDoDiaAg(data)) blocos.push({ tipo: 'ro', ini: r.ini, fim: r.fim, h: r.h, feita: r.feita, data });
  return layoutBlocos(blocos).concat(pz);
}
function blocoHTML(b) {
  const top = b.ini / 60 * PXH_AG, h = Math.max(18, (b.fim - b.ini) / 60 * PXH_AG - 2);
  const w = 100 / b.cols, esq = b.col * w;
  const pos = 'top:' + top.toFixed(1) + 'px;height:' + h.toFixed(1) + 'px;left:calc(' + esq.toFixed(3) + '% + 1px);width:calc(' + w.toFixed(3) + '% - 3px)';
  const hm = minParaHM(b.ini) + '–' + minParaHM(b.fim >= 1440 ? 0 : b.fim);
  if (b.tipo === 'ev') {
    const e = b.e, curto = (b.fim - b.ini) <= 30;
    return '<div class="ag-ev' + (e.status === 'provisorio' ? ' prov' : '') + (curto ? ' curto' : '') + '" style="' + pos + ';--c:' + corEvento(e) + '" title="' + esc(e.titulo + ' · ' + hm + (e.local ? ' · ' + e.local : '')) + '">'
      + '<b>' + esc(e.titulo) + '</b>' + (curto ? '<span>' + minParaHM(b.ini) + '</span>' : '<span>' + hm + '</span>' + (e.local && h > 52 ? '<span>' + esc(e.local) + '</span>' : '')) + '</div>';
  }
  if (b.tipo === 'ro') return '<button class="ag-ev ag-ta ag-ro' + (b.feita ? ' feita' : '') + (b.fim - b.ini <= 30 ? ' curto' : '') + '" style="' + pos + ';--c:' + COR_ROTINA + '" data-act="ag-rotina" data-id="' + b.h.id + '" data-d="' + b.data + '" title="' + esc('Rotina: ' + b.h.nome + ' · ' + hm + (b.feita ? ' · feita' : '')) + '"><b><i class="fa-solid fa-' + (b.feita ? 'check' : 'repeat') + '" aria-hidden="true"></i> ' + nomeRotina(b.h) + '</b><span>' + (b.fim - b.ini <= 30 ? minParaHM(b.ini) : hm) + '</span></button>';
  const t = b.t, curto = (b.fim - b.ini) <= 30;
  if (b.tipo === 'pz') return '<button class="ag-ev ag-pz curto" style="top:' + (top - 11).toFixed(1) + 'px;--c:' + corTarefa(t) + '" data-act="tt-abrir" data-id="' + t.id + '" title="' + esc('Prazo ' + minParaHM(b.ini) + ': ' + t.titulo) + '"><i class="fa-solid fa-flag" aria-hidden="true"></i><b>' + minParaHM(b.ini) + ' · ' + esc(t.titulo) + '</b></button>';
  return '<button class="ag-ev ag-ta' + (curto ? ' curto' : '') + '" style="' + pos + ';--c:' + corTarefa(t) + '" data-act="tt-abrir" data-id="' + t.id + '" title="' + esc('Tarefa: ' + t.titulo + ' · ' + hm) + '"><b><i class="fa-solid fa-check" aria-hidden="true"></i> ' + esc(t.titulo) + '</b><span>' + (curto ? minParaHM(b.ini) : hm) + '</span></button>';
}
function colunaDia(data) {
  const grid = Array.from({ length: 24 }, (_, i) => '<i style="top:' + i * PXH_AG + 'px"></i>').join('');
  const agora = data === spHoje() ? '<div class="ag-now" style="top:' + (spAgoraMin() / 60 * PXH_AG).toFixed(1) + 'px"></div>' : '';
  return '<div class="ag-col' + (data === spHoje() ? ' hoje' : '') + '" data-d="' + data + '">' + grid + blocosAgendaDia(data).map(blocoHTML).join('') + agora + '</div>';
}
function gradeAgendaHTML(dias) {
  const horas = Array.from({ length: 24 }, (_, i) => i === 0 ? '' : '<span style="top:' + i * PXH_AG + 'px">' + pad2(i) + ':00</span>').join('');
  const n = dias.length;
  return '<div class="ag-box" style="--n:' + n + '"><div class="ag-scroll" id="ag-scroll"><div class="ag-in">'
    + '<div class="ag-hd"><div class="ag-gut"></div>' + dias.map(d => {
      const dt = pDate(d), c = cargaDia(d);
      return '<button class="ag-dh' + (d === spHoje() ? ' hoje' : '') + '" data-act="nav" data-r="' + hrefAg('dia', d) + '"><span class="ag-ds">' + DIAS_SEM[dt.getDay()] + '</span><span class="ag-dn">' + dt.getDate() + '</span>' + totalDiaHTML(c) + '</button>';
    }).join('') + '</div>'
    + '<div class="ag-fx"><div class="ag-gut"><span>dia inteiro</span></div>' + dias.map(d => '<div class="ag-fc">' + faixaDia(d) + '</div>').join('') + '</div>'
    + '<div class="ag-body"><div class="ag-gut" style="height:' + 24 * PXH_AG + 'px">' + horas + '</div>' + dias.map(colunaDia).join('') + '</div>'
    + '</div></div></div>';
}
function listaAgendaHTML(data) {
  const dias = Array.from({ length: 21 }, (_, i) => addDias(data, i));
  let html = '', alguma = false;
  for (const d of dias) {
    const { dia, timed } = eventosDoDia(d, eventosAtivos().filter(visivel));
    const ts = tarefasDoDiaAg(d), c = cargaDia(d);
    const linhas = [];
    for (const x of dia) linhas.push({ k: -1, h: '<div class="al-i"><span class="al-h">Dia inteiro</span><i class="al-b" style="--c:' + corEvento(x.e) + '"></i><div class="al-c"><b>' + esc(x.e.titulo) + '</b><small>' + esc(chaveCalendario(x.e)) + '</small></div></div>' });
    for (const x of timed) linhas.push({ k: x.ini, h: '<div class="al-i' + (x.e.status === 'provisorio' ? ' prov' : '') + '"><span class="al-h">' + minParaHM(x.ini) + '<small>' + minParaHM(x.fim >= 1440 ? 0 : x.fim) + '</small></span><i class="al-b" style="--c:' + corEvento(x.e) + '"></i><div class="al-c"><b>' + esc(x.e.titulo) + '</b><small>' + esc(chaveCalendario(x.e)) + (x.e.local ? ' · ' + esc(x.e.local) : '') + (x.e.status === 'provisorio' ? ' · provisório' : '') + '</small></div></div>' });
    for (const t of ts) linhas.push({ k: t.hora ? hmParaMin(t.hora) : 2000, h: '<div class="al-i ta" role="button" tabindex="0" data-act="tt-abrir" data-id="' + t.id + '"><span class="al-h">' + (t.hora ? fmtHora(t.hora) : 'Sem horário') + '</span><i class="al-b tarefa" style="--c:' + corTarefa(t) + '"></i><div class="al-c"><b>' + esc(t.titulo) + '</b><small>' + ICO.revisar + ' ' + esc(chaveTarefa(t)) + (duracaoMin(t) ? ' · ' + fmtHoras(duracaoMin(t)) : (t.hora ? ' · prazo' : '')) + '</small></div></div>' });
    for (const r of rotinasDoDiaAg(d)) linhas.push({ k: r.ini, h: '<div class="al-i ta' + (r.feita ? ' feita' : '') + '" role="button" tabindex="0" data-act="ag-rotina" data-id="' + r.h.id + '" data-d="' + d + '"><span class="al-h">' + fmtHora(r.h.hora) + '</span><i class="al-b tarefa" style="--c:' + COR_ROTINA + '"></i><div class="al-c"><b>' + nomeRotina(r.h) + '</b><small><i class="fa-solid fa-' + (r.feita ? 'check' : 'repeat') + '" aria-hidden="true"></i> Rotina' + (r.feita ? ' · feita' : '') + (r.h.duracao_min ? ' · ' + fmtHoras(r.h.duracao_min) : '') + '</small></div></div>' });
    if (!linhas.length && d !== data) continue;
    alguma = alguma || linhas.length > 0;
    const dt = pDate(d);
    html += '<section class="al-d"><header class="al-dh' + (d === spHoje() ? ' hoje' : '') + '"><span class="al-dn">' + dt.getDate() + '</span><span class="al-dt">' + DIAS_SEM_FULL[dt.getDay()] + ', ' + MESES_C[dt.getMonth()] + (d === spHoje() ? ' · hoje' : '') + '</span>' + (linhas.length ? totalDiaHTML(c) : '') + '</header>'
      + (linhas.length ? linhas.sort((a, b) => a.k - b.k).map(l => l.h).join('') : '<div class="al-v">Nada marcado</div>') + '</section>';
  }
  return html || vazioHTML('Nada na agenda nos próximos dias.');
}
/* toque na rotina: ver, marcar (hoje ou dias passados) e editar */
act('ag-rotina', el => {
  const h = byId('habitos', el.dataset.id), d = el.dataset.d; if (!h) return;
  const feita = diaFeito(h, d), m = byId('metas', h.meta_id);
  modal('<div class="bx-h"><div class="h2">' + nomeRotina(h) + '</div><button class="iconbtn" data-act="m-close" aria-label="Fechar"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
    + '<p class="muted">' + fmtData(d) + ' às ' + fmtHora(h.hora) + (h.duracao_min ? ' · ' + fmtHoras(h.duracao_min) : '') + (m ? '<br>Meta: ' + esc(m.nome) : '') + (h.versao_minima ? '<br>Versão mínima: ' + esc(h.versao_minima) : '') + '</p>'
    + '<div class="bx-foot"><button class="btn ghost" data-act="ag-rotina-editar" data-id="' + h.id + '"><i class="fa-solid fa-pen" aria-hidden="true"></i> Editar</button>'
    + (d <= spHoje() && !h.fonte_auto ? '<button class="btn primary" data-act="ag-rotina-marcar" data-id="' + h.id + '" data-d="' + d + '"><i class="fa-solid fa-' + (feita ? 'rotate-left' : 'check') + '" aria-hidden="true"></i> ' + (feita ? 'Desmarcar' : 'Marcar como feita') + '</button>' : '') + '</div>');
});
act('ag-rotina-editar', el => { closeModal(); Actions['hab-edit'](el); });
act('ag-rotina-marcar', el => {
  const h = byId('habitos', el.dataset.id), d = el.dataset.d; if (!h) return;
  const r = regDoDia(h, d), v = r ? Number(r.valor) || 0 : 0; // por quantidade: completa o que falta, ou zera
  marcarHabito(h, h.tipo === 'quantidade' ? (diaFeito(h, d) ? -v : Number(h.meta_quantidade || 1) - v) : undefined, d);
  closeModal(); render({ manterScroll: true, semFade: true });
});
reg('agenda', {
  titulo: 'Agenda',
  render: (params) => {
    garantirCarga();
    const { visao, data } = rotaAgenda(params);
    let corpo;
    if (TelaEstado.carregando && !T('eventos').length && !T('tarefas').length) corpo = esqueletoHTML(8);
    else if (visao === 'agenda') corpo = '<div class="al">' + listaAgendaHTML(data) + '</div>';
    else corpo = gradeAgendaHTML(visao === 'dia' ? [data] : Array.from({ length: 7 }, (_, i) => addDias(inicioSemana(data), i)));
    const semEventos = !T('eventos').length ? '<p class="ag-aviso">Nenhum evento sincronizado ainda. As tarefas com data aparecem aqui assim que o Duet espelhar os calendários.</p>' : '';
    return '<div class="pg ag-pg ag-' + visao + '">' + cabecalhoAgenda(visao, data) + legendaAgenda() + semEventos + corpo + '</div>';
  },
  mount: (params) => {
    const sc = $('#ag-scroll'); if (sc && !sc.dataset.ok) { sc.dataset.ok = '1'; sc.scrollTop = Math.max(0, cfgAgendaJanela().ini / 60 * PXH_AG - 8); }
    if (AG.timer) clearInterval(AG.timer);
    AG.timer = setInterval(() => { if (rotaAtual().nome !== 'agenda') { clearInterval(AG.timer); AG.timer = null; return; }
      const n = $('.ag-col.hoje .ag-now'); if (n) n.style.top = (spAgoraMin() / 60 * PXH_AG).toFixed(1) + 'px'; }, 30000);
    const now = $('.ag-col.hoje .ag-now');
    if (sc && now && !sc.dataset.agora) { sc.dataset.agora = '1'; const y = parseFloat(now.style.top); const ini = cfgAgendaJanela().ini / 60 * PXH_AG; if (y > sc.clientHeight + ini - 80) sc.scrollTop = Math.max(0, y - sc.clientHeight / 3); }
  }
});
