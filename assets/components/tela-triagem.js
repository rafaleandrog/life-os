'use strict';
/* ============ TELA: TRIAGEM ============
   Fila de `entrada` com status_triagem proposto/revisar, mais recentes primeiro, e a
   proposta do Duet lida de `resultado`. Aprovar/rejeitar é conversa com o Duet. */
const modoTriagem = () => getCfg('triagem_modo', 'ensaio');
function propostaDe(n) {
  const r = (n.resultado && typeof n.resultado === 'object') ? n.resultado : null; if (!r) return null;
  const v = (...ks) => { for (const k of ks) if (r[k] !== undefined && r[k] !== null && r[k] !== '') return r[k]; return null; };
  const nome = x => (x && typeof x === 'object') ? (x.nome || x.titulo || '') : x;
  const dur = v('duracao_min', 'estimativa_min', 'duracao', 'duracao_minutos');
  const prio = v('prioridade', 'prio');
  return { area: nome(v('area', 'area_nome')), frente: nome(v('frente', 'projeto', 'projeto_nome')), tipo: v('tipo_acao', 'tipo'),
    prio: prio !== null ? Number(String(prio).replace(/\D/g, '')) || null : null, prazo: v('prazo', 'vencimento', 'data'), hora: v('hora'),
    dur: dur !== null ? Number(dur) || null : null, urg: v('urgencia'), titulo: v('titulo'), destino: v('destino', 'tratar', 'classe'),
    meta: (byId('metas', r.meta_id) || {}).nome || null }; // só meta que existe no app
}
function cartaoTriagem(n) {
  const p = propostaDe(n), orig = ORIGEM_ENTRADA[n.origem] || n.origem;
  const campos = p ? [
    ['Área', p.area], ['Frente', p.frente], ['Meta', p.meta], ['Ação', p.tipo && (TIPO_ACAO[p.tipo] || p.tipo)], ['Prioridade', p.prio ? 'P' + p.prio : null],
    ['Prazo', p.prazo ? (/^\d{4}-\d{2}-\d{2}/.test(p.prazo) ? relData(String(p.prazo).slice(0, 10)) + ' · ' + fmtDM(String(p.prazo).slice(0, 10)) : p.prazo) + (p.hora ? ' ' + String(p.hora).slice(0, 5) : '') : null],
    ['Duração', p.dur ? fmtHoras(p.dur) : null], ['Urgência', p.urg && URGENCIA[p.urg] ? URGENCIA[p.urg].t : null]].filter(c => c[1]) : [];
  return '<article class="tg-c"><header class="tg-h"><span class="tg-o">' + esc(orig) + '</span>'
    + (n.canal ? '<span>' + esc(n.canal) + '</span>' : '') + (n.remetente ? '<span class="tg-r">' + ICO.user + esc(n.remetente) + '</span>' : '')
    + '<span class="tg-conta">' + (n.conta_origem === 'pessoal' ? 'Pessoal' : 'Profissional') + '</span>'
    + '<time>' + (n.recebido_em ? relData(spPartes(n.recebido_em).data) + ' · ' + spPartes(n.recebido_em).hm : '') + '</time></header>'
    + '<p class="tg-t">' + esc(n.texto) + '</p>'
    + '<div class="tg-p"><div class="tg-pt"><span class="tg-st ' + n.status_triagem + '">' + (n.status_triagem === 'revisar' ? 'Para revisar' : 'Proposto pelo Duet') + '</span>' + (n.motivo ? '<small>' + esc(n.motivo) + '</small>' : '') + '</div>'
    + (campos.length ? '<dl class="tg-d">' + campos.map(([k, v]) => '<div><dt>' + k + '</dt><dd>' + esc(v) + '</dd></div>').join('') + '</dl>' : '<div class="rv-v">Sem proposta estruturada.</div>') + '</div></article>';
}
reg('triagem', {
  titulo: 'Triagem',
  render: () => {
    garantirCarga();
    const fila = ordenar(T('entrada').filter(n => ['proposto', 'revisar'].includes(n.status_triagem)), n => n.recebido_em || n.criado_em || '', true);
    const faixa = modoTriagem() === 'ensaio' ? '<div class="tg-faixa" role="status">' + ICO.bolt + '<b>Modo ensaio:</b> o Duet só propõe</div>' : '';
    return '<div class="pg">' + faixa + cabecalhoTela('Triagem', fila.length + (fila.length === 1 ? ' item na fila' : ' itens na fila'))
      + '<p class="tg-nota">Somente leitura. Aprovar ou rejeitar continua sendo uma conversa com o Duet.</p>'
      + (TelaEstado.carregando && !T('entrada').length ? esqueletoHTML(4) : fila.length ? '<div class="tg-l">' + fila.map(cartaoTriagem).join('') + '</div>' : vazioHTML('Fila vazia.', 'Nada esperando decisão.')) + '</div>';
  }
});
