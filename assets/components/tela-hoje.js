'use strict';
/* ============ TELA: PRINCIPAL (rota #/hoje) ============
   Carga do dia (eventos + estimativas × janela útil), linha do tempo e, ao lado,
   Atrasadas · Hoje sem horário · Responder (por destinatário). Só leitura. */
function saudacaoSP() {
  const h = Math.floor(spAgoraMin() / 60), nome = getCfg('nome', '');
  return (h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite') + (nome ? ', ' + nome : '');
}
function cargaBarraHTML(c) {
  const escala = Math.max(c.janela, c.total) || 1;
  const pct = v => (v / escala * 100).toFixed(2) + '%';
  const limite = c.janela / escala * 100;
  const base = Math.min(c.evMin, c.janela), baseT = Math.min(c.tarMin, Math.max(0, c.janela - base));
  const resto = c.total - c.janela;
  return '<div class="carga' + (c.sobrecarga ? ' alta' : '') + '" role="img" aria-label="' + esc(textoCarga(c)) + '">'
    + '<div class="carga-txt"><span class="carga-n">' + (c.sobrecarga ? ICO.alert : '') + esc(textoCarga(c)) + '</span>'
    + '<span class="carga-l"><i class="k ev"></i>Eventos ' + fmtHoras(c.evMin) + '<i class="k ta"></i>Tarefas ' + fmtHoras(c.tarMin) + '</span></div>'
    + '<div class="carga-b"><i class="ev" style="width:' + pct(base) + '"></i><i class="ta" style="width:' + pct(baseT) + '"></i>'
    + (resto > 0 ? '<i class="ex" style="width:' + pct(resto) + '"></i>' : '') + (c.sobrecarga ? '<b class="lim" style="left:' + limite.toFixed(2) + '%"></b>' : '') + '</div></div>';
}
function itensDoDia(data) {
  const { dia, timed } = eventosDoDia(data);
  const itens = [];
  for (const x of timed) itens.push({ tipo: 'ev', ini: x.ini, fim: x.fim, e: x.e });
  for (const t of tarefasAbertasDoDia(data)) if (t.hora) itens.push({ tipo: 'ta', ini: hmParaMin(t.hora), fim: hmParaMin(t.hora) + duracaoMin(t), t });
  itens.sort((a, b) => a.ini - b.ini || (a.tipo === 'ev' ? -1 : 1));
  return { dia, itens };
}
function blocoLateral(titulo, n, corpo, cls) {
  if (!n) return '';
  return '<section class="hj-s ' + (cls || '') + '"><h2>' + titulo + '<span>' + n + '</span></h2>' + corpo + '</section>';
}
function respondeHTML() {
  const tipos = ['responder', 'enviar', 'acompanhar'];
  const ts = T('tarefas').filter(t => aberta(t) && tipos.includes(t.tipo_acao) && !silenciadoAte(t));
  if (!ts.length) return '';
  const g = new Map();
  for (const t of ts) { const k = (t.responder_a || '').trim() || 'Sem destinatário'; if (!g.has(k)) g.set(k, []); g.get(k).push(t); }
  const ks = [...g.keys()].sort((a, b) => (a === 'Sem destinatário') - (b === 'Sem destinatário') || norm(a).localeCompare(norm(b)));
  return blocoLateral('Responder', ts.length, ks.map(k => '<div class="hj-resp"><div class="hj-para">' + ICO.user + esc(k) + '<span>' + g.get(k).length + '</span></div>'
    + ordenar(g.get(k), ordLista).map(t => linhaTarefa(t, { semPrio: false })).join('') + '</div>').join(''));
}

/* ---- indicadores ---- */
const feitaEm = (t, ini, fim) => t.concluida && t.concluida_em && spPartes(t.concluida_em).data >= ini && spPartes(t.concluida_em).data <= (fim || ini);
function indicadoresHTML(itens) {
  return '<dl class="ind">' + itens.map(([l, v, sub, cls]) => '<div class="' + (cls || '') + '"><dt>' + l + '</dt><dd>' + v + '</dd>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>').join('') + '</dl>';
}
function indicadoresDia(hoje0, c) {
  const doDia = T('tarefas').filter(t => !t.abandonada && t.vencimento === hoje0 || feitaEm(t, hoje0));
  const feitas = doDia.filter(t => t.concluida).length, atras = T('tarefas').filter(t => aberta(t) && t.vencimento && t.vencimento < hoje0).length;
  const livre = Math.max(0, c.janela - c.total);
  return indicadoresHTML([['Feitas hoje', feitas + '<span> de ' + doDia.length + '</span>', null],
    ['Atrasadas', String(atras), atras ? 'pedem decisão' : 'em dia', atras ? 'err' : ''],
    ['Horas livres', fmtHoras(livre), 'da janela de ' + fmtHoras(c.janela)],
    ['Reuniões e eventos', fmtHoras(c.evMin), eventosDoDia(hoje0).timed.length + ' no calendário']]);
}
function diasDaSemana(ref) { const ini = inicioSemana(ref); return Array.from({ length: 7 }, (_, i) => addDias(ini, i)); }
function indicadoresSemana(dias) {
  const ini = dias[0], fim = dias[6], hoje0 = spHoje();
  const prev = T('tarefas').filter(t => !t.abandonada && t.vencimento && t.vencimento >= ini && t.vencimento <= fim);
  const feitas = prev.filter(t => t.concluida).length;
  const cargas = dias.map(cargaDia), util = dias.filter(d => pDate(d).getDay() % 6 !== 0).length || 5;
  const tot = cargas.reduce((s, c) => s + c.total, 0), cap = cfgJanelaUtilMin() * util;
  const sobre = cargas.filter(c => c.sobrecarga).length;
  const atras = T('tarefas').filter(t => aberta(t) && t.vencimento && t.vencimento < hoje0).length;
  return indicadoresHTML([['Concluídas na semana', feitas + '<span> de ' + prev.length + '</span>', prev.length ? Math.round(feitas / prev.length * 100) + '% do previsto' : null],
    ['Horas previstas', fmtHoras(tot), 'de ' + fmtHoras(cap) + ' em ' + util + ' dias úteis'],
    ['Dias carregados', String(sobre), sobre ? 'acima da janela de ' + fmtHoras(cfgJanelaUtilMin()) : 'nenhum acima da janela', sobre ? 'warn' : ''],
    ['Atrasadas', String(atras), atras ? 'de semanas anteriores ou de hoje' : 'em dia', atras ? 'err' : '']]);
}
/* ---- painéis recolhíveis: triagem e revisão ---- */
function paineisHTML() {
  const fila = ordenar(T('entrada').filter(n => ['proposto', 'revisar'].includes(n.status_triagem)), n => n.recebido_em || '', true);
  const rv = (typeof listaRevisoes === 'function') ? listaRevisoes('noturna')[0] : null;
  const ensaio = modoTriagem() === 'ensaio' ? '<div class="tg-faixa" role="status">' + ICO.bolt + '<b>Modo ensaio:</b> o Duet só propõe</div>' : '';
  return '<div class="hj-pn">'
    + '<details class="hj-mais"' + (fila.length ? '' : '') + '><summary>' + ICO.triagem + 'Fila de triagem <span class="c">' + fila.length + '</span></summary>' + ensaio
    + '<p class="tg-nota">Somente leitura. Aprovar ou rejeitar é conversa com o Duet.</p>'
    + (fila.length ? '<div class="tg-l">' + fila.slice(0, 5).map(cartaoTriagem).join('') + '</div>' + (fila.length > 5 ? '<p><button class="btn ghost small" data-act="nav" data-r="triagem">Ver as ' + fila.length + ' da fila</button></p>' : '') : '<div class="rv-v">Fila vazia.</div>') + '</details>'
    + '<details class="hj-mais"><summary>' + ICO.revisao + 'Revisão das 22h <span class="c">' + (rv ? fmtDM(revData(rv)) : '—') + '</span></summary>'
    + (rv ? revisaoCorpoHTML(rv) + '<p><button class="btn ghost small" data-act="nav" data-r="revisao/historico">Ver histórico de revisões</button></p>' : '<div class="rv-v">Nenhuma revisão das 22h ainda.</div>') + '</details></div>';
}
/* ---- fechamento do dia (a partir de fechamento_hora, padrão 19h, fuso SP) ---- */
const fechamentoHora = () => { const h = Math.round(Number(getCfg('fechamento_hora', 19))); return h >= 0 && h <= 23 ? h : 19; };
const fechamentoAtivo = () => spAgoraMin() >= fechamentoHora() * 60;
const pendentesFechamento = (atras, doDia) => atras.concat(doDia.filter(t => aberta(t)));
function fechamentoHTML(atras, doDia) {
  if (!fechamentoAtivo()) return '';
  const pend = pendentesFechamento(atras, doDia), missao = MissaoUI.pendente(); if (!pend.length && !missao) return '';
  const n = pend.length;
  return '<div class="fc-faixa" role="status"><div class="fc-t"><i class="fa-solid fa-moon" aria-hidden="true"></i><span>Fechar o dia: ' + (n ? '<b>' + n + '</b> ' + (n === 1 ? 'tarefa pendente' : 'tarefas pendentes') : '') + (missao ? (n ? ' · ' : '') + 'missão sem resposta' : '') + '</span></div>'
    + '<div class="fc-b">' + (missao ? '<button class="btn" data-act="ms-fechar"><i class="fa-solid fa-crosshairs" aria-hidden="true"></i> Fechar a missão</button>' : '')
    + (n ? '<button class="btn" data-act="fc-todas-amanha">Tudo para amanhã</button><button class="btn ghost" data-act="fc-todas">Escolher data…</button>' : '') + '</div></div>';
}
function reagendar(ids, data) {
  const ant = ids.map(id => { const t = byId('tarefas', id); return t ? { id, v: t.vencimento } : null; }).filter(Boolean);
  for (const a of ant) dbPatch('tarefas', a.id, { vencimento: data });
  render({ manterScroll: true, semFade: true });
  toast(ant.length === 1 ? 'Tarefa reagendada para ' + relData(data) + '.' : ant.length + ' tarefas reagendadas para ' + relData(data) + '.',
    { icone: '<i class="fa-solid fa-calendar-check" aria-hidden="true"></i>', undo: () => { for (const a of ant) dbPatch('tarefas', a.id, { vencimento: a.v }); render({ manterScroll: true, semFade: true }); } });
}
function folhaReagendar(ids, titulo) {
  const amanha = addDias(spHoje(), 1);
  modal('<div class="bx-h"><div class="h2"><i class="fa-solid fa-calendar-plus" aria-hidden="true"></i> Reagendar</div><button class="iconbtn" data-act="m-close" aria-label="Fechar"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
    + '<p class="fc-ti">' + esc(titulo) + '</p>'
    + '<button class="btn primary fc-am" data-act="fc-amanha"><i class="fa-solid fa-forward" aria-hidden="true"></i> Jogar para amanhã</button>'
    + '<div class="fc-ou">ou escolher a data</div>'
    + '<div class="fc-dt"><input type="date" id="fc-data" value="' + amanha + '" min="' + spHoje() + '" aria-label="Nova data"><button class="btn" data-act="fc-salvar">Salvar</button></div>',
    { onMount: ov => {
      const fim = fn => () => { closeModal(); fn(); };
      ov.querySelector('[data-act=fc-amanha]').onclick = fim(() => reagendar(ids, amanha));
      ov.querySelector('[data-act=fc-salvar]').onclick = () => { const v = ov.querySelector('#fc-data').value; if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return; closeModal(); reagendar(ids, v); };
    } });
}
act('fc-um', el => { const t = byId('tarefas', el.dataset.id); if (t) folhaReagendar([t.id], t.titulo); });
const idsFechamento = () => { const h = spHoje(), todas = T('tarefas').filter(t => !t.abandonada && aberta(t) && t.vencimento && t.vencimento <= h); return todas.map(t => t.id); };
act('fc-todas-amanha', () => reagendar(idsFechamento(), addDias(spHoje(), 1)));
act('fc-todas', () => { const ids = idsFechamento(); folhaReagendar(ids, ids.length + ' tarefas pendentes'); });
let _fcEstado = null;
setInterval(() => { try {
  const a = fechamentoAtivo(); if (_fcEstado === null) { _fcEstado = a; return; }
  if (a !== _fcEstado) { _fcEstado = a; if (typeof rotaAtual === 'function' && rotaAtual().nome === 'hoje' && !document.hidden) render({ manterScroll: true, semFade: true }); }
} catch (_) {} }, 30000);
/* ---- avisos e planejar o dia (HojeExtras, avisos e ritual vivem em app.js) ---- */
function avisosHTML() {
  let h = ''; for (const fn of HojeExtras.alertas) { try { h += fn() || ''; } catch (_) {} } // um aviso com erro não derruba os outros
  return h;
}
function planejarBotaoHTML() {
  const ok = !!(byId('dias', spHoje()) || {}).planejado;
  return '<button class="btn hj-plan ' + (ok ? 'ok' : 'primary') + '" data-act="ritual-planejar"><i class="fa-solid fa-' + (ok ? 'check' : 'play') + '" aria-hidden="true"></i> ' + (ok ? 'Dia planejado' : 'Planejar o dia') + '</button>';
}
/* ---- dia ---- */
function diaHTML() {
  const hoje0 = spHoje(), c = cargaDia(hoje0);
  const todas = T('tarefas').filter(t => !t.abandonada);
  const atras = ordenar(todas.filter(t => aberta(t) && t.vencimento && t.vencimento < hoje0), t => t.vencimento + prioDe(t));
  const doDia = ordenar(todas.filter(t => t.vencimento === hoje0 || feitaEm(t, hoje0)), t => (t.hora ? '0' + t.hora : '1') + prioDe(t));
  const { dia, itens } = itensDoDia(hoje0);
  const vazio = !dia.length && !itens.length && !doDia.length && !atras.length;
  return avisosHTML() + planejarBotaoHTML() + MissaoUI.topoHTML() + cargaBarraHTML(c) + indicadoresDia(hoje0, c)
    + (vazio && !respondeHTML() ? '<div class="vazio"><div class="vazio-t">Nada marcado para hoje.</div></div>' : '')
    + fechamentoHTML(atras, doDia)
    + '<div class="hj-un">'
    + blocoLateral('Atrasadas', atras.length, atras.map(t => linhaTarefa(t, { reagendar: true })).join(''), 'atras')
    + blocoLateral('Hoje', doDia.length, doDia.map(t => linhaTarefa(t, { reagendar: fechamentoAtivo() && aberta(t) })).join(''))
    + respondeHTML()
    + '</div>' + paineisHTML();
}
/* ---- semana ---- */
function semanaHTML(ref) {
  const dias = diasDaSemana(ref), hoje0 = spHoje();
  const linhas = dias.map(d => {
    const dt = pDate(d), c = cargaDia(d), ev = eventosDoDia(d), ts = ordenar(T('tarefas').filter(t => !t.abandonada && t.vencimento === d), t => (t.hora ? '0' + t.hora : '1') + prioDe(t));
    const pct = Math.min(100, c.total / (Math.max(c.janela, c.total) || 1) * 100);
    const evs = ev.dia.map(x => '<div class="sm-ev"><i style="background:' + corEvento(x.e) + '"></i><span>' + esc(x.e.titulo) + '</span><small>dia inteiro</small></div>').join('')
      + ev.timed.map(x => '<div class="sm-ev"><i style="background:' + corEvento(x.e) + '"></i><span>' + esc(x.e.titulo) + '</span><small>' + minParaHM(x.ini) + '–' + minParaHM(x.fim >= 1440 ? 0 : x.fim) + '</small></div>').join('');
    return '<section class="sm-d' + (d === hoje0 ? ' hoje' : '') + (d < hoje0 ? ' passou' : '') + '"><header class="sm-h"><button class="sm-dn" data-act="nav" data-r="agenda/dia/' + d + '" aria-label="Abrir ' + d + ' na agenda"><span>' + DIAS_SEM[dt.getDay()] + '</span><b>' + dt.getDate() + '</b></button>'
      + '<div class="sm-c"><div class="sm-bar' + (c.sobrecarga ? ' alta' : '') + '"><i style="width:' + pct.toFixed(1) + '%"></i></div><small>' + (c.total ? fmtHoras(c.total) + ' de ' + fmtHoras(c.janela) : 'livre') + '</small></div></header>'
      + '<div class="sm-b">' + evs + ts.map(t => linhaTarefa(t, { semFrente: false })).join('') + (!evs && !ts.length ? '<div class="sm-v">Nada marcado</div>' : '') + '</div></section>';
  }).join('');
  return indicadoresSemana(dias) + '<div class="sm">' + linhas + '</div>';
}
reg('hoje', {
  titulo: 'Principal',
  mount: () => MissaoUI.perguntarOntem(),
  render: (params) => {
    garantirCarga();
    const modo = params[0] === 'semana' ? 'semana' : 'dia';
    const d = pDate(spHoje()), seg = [['dia', 'Dia'], ['semana', 'Semana']];
    const resumo = DIAS_SEM_FULL[d.getDay()] + ', ' + d.getDate() + ' de ' + MESES[d.getMonth()];
    const tabs = '<div class="seg" role="tablist" aria-label="Período">' + seg.map(([v, l]) => '<button role="tab" aria-selected="' + (v === modo) + '" class="' + (v === modo ? 'on' : '') + '" data-act="nav" data-r="hoje' + (v === 'semana' ? '/semana' : '') + '">' + l + '</button>').join('') + '</div>';
    if (TelaEstado.carregando && !T('tarefas').length) return '<div class="pg">' + cabecalhoTela('Principal', '', tabs) + esqueletoHTML(6) + '</div>';
    return '<div class="pg">' + cabecalhoTela(ucfirst(resumo), esc(saudacaoSP()) + '.', tabs) + (modo === 'semana' ? semanaHTML(spHoje()) : diaHTML()) + '</div>';
  }
});
