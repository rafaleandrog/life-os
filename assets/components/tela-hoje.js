'use strict';
/* ============ TELA: HOJE ============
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
function linhaTempoHTML(data) {
  const { dia, itens } = itensDoDia(data);
  const agora = data === spHoje() ? spAgoraMin() : null;
  let html = dia.map(x => '<div class="lt-dia"><i style="background:' + corEvento(x.e) + '"></i><span>' + esc(x.e.titulo) + '</span><small>Dia inteiro</small></div>').join('');
  let marcou = agora === null;
  const marca = () => '<div class="lt-agora" aria-label="Agora"><span>' + minParaHM(agora) + '</span><i></i></div>';
  for (const it of itens) {
    if (!marcou && agora < it.ini) { html += marca(); marcou = true; }
    const hm = minParaHM(it.ini), passado = agora !== null && it.fim <= agora;
    if (it.tipo === 'ev') {
      const e = it.e, cor = corEvento(e);
      html += '<div class="lt-i ev' + (passado ? ' passou' : '') + (e.status === 'provisorio' ? ' prov' : '') + '"><span class="lt-h">' + hm + '</span><i class="lt-b" style="background:' + cor + '"></i>'
        + '<div class="lt-c"><div class="lt-t">' + esc(e.titulo) + '</div><div class="lt-s">' + hm + '–' + minParaHM(it.fim % 1440 || 1440 === it.fim ? it.fim : it.fim) + ' · ' + fmtHoras(it.fim - it.ini)
        + ' · ' + esc(e.calendario) + (e.local ? ' · ' + esc(e.local) : '') + (e.status === 'provisorio' ? ' · provisório' : '') + '</div></div></div>';
    } else {
      const t = it.t;
      html += '<div class="lt-i ta' + (passado ? ' passou' : '') + '" role="button" tabindex="0" data-act="tt-abrir" data-id="' + t.id + '"><span class="lt-h">' + hm + '</span><i class="lt-b tarefa"></i>'
        + '<div class="lt-c"><div class="lt-t">' + esc(t.titulo) + '</div><div class="lt-s">Tarefa · ' + chipPrioTxt(t) + (duracaoMin(t) ? ' · ' + fmtHoras(duracaoMin(t)) : '') + '</div></div></div>';
    }
  }
  if (!marcou) html += marca();
  return html;
}
const chipPrioTxt = t => 'P' + prioDe(t);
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
function hojeHTML() {
  const hoje0 = spHoje(), c = cargaDia(hoje0);
  const abertas = T('tarefas').filter(aberta);
  const atras = ordenar(abertas.filter(t => t.vencimento && t.vencimento < hoje0), t => t.vencimento + prioDe(t));
  const semHora = ordenar(abertas.filter(t => t.vencimento === hoje0 && !t.hora), ordLista);
  const { dia, itens } = itensDoDia(hoje0);
  const vazio = !dia.length && !itens.length && !semHora.length && !atras.length;
  const d = pDate(hoje0);
  const resumo = DIAS_SEM_FULL[d.getDay()] + ', ' + d.getDate() + ' de ' + MESES[d.getMonth()];
  const timeline = (dia.length || itens.length) ? '<div class="lt">' + linhaTempoHTML(hoje0) + '</div>' : '<div class="vazio sm"><div class="vazio-t">Nada marcado para hoje.</div></div>';
  let extra = '';
  try { extra = (typeof habitoChipsHTML === 'function' && (habitoChipsHTML() || '')) ? '<div class="hj-hab">' + habitoChipsHTML() + '</div>' : ''; } catch (_) {}
  return '<div class="pg">' + cabecalhoTela(ucfirst(resumo), esc(saudacaoSP()) + '.') + cargaBarraHTML(c)
    + (vazio && !respondeHTML() ? '<div class="vazio"><div class="vazio-t">Nada marcado para hoje.</div></div>' : '')
    + '<div class="hj-grid"><section class="hj-l"><h2 class="hj-h">Linha do tempo</h2>' + timeline + '</section>'
    + '<div class="hj-r">'
    + blocoLateral('Atrasadas', atras.length, atras.map(t => linhaTarefa(t)).join(''), 'atras')
    + blocoLateral('Hoje sem horário', semHora.length, semHora.map(t => linhaTarefa(t)).join(''))
    + respondeHTML()
    + (!atras.length && !semHora.length && !respondeHTML() ? '<section class="hj-s"><h2>Pendências</h2><div class="vazio sm"><div class="vazio-s">Sem atrasadas, sem tarefas soltas hoje.</div></div></section>' : '')
    + '</div></div>'
    + (extra ? '<details class="hj-mais"><summary>Hábitos de hoje</summary>' + extra + '</details>' : '') + '</div>';
}
reg('hoje', { titulo: 'Hoje', render: () => { garantirCarga(); return TelaEstado.carregando && !T('tarefas').length ? '<div class="pg">' + cabecalhoTela('Hoje') + esqueletoHTML(6) + '</div>' : hojeHTML(); } });
