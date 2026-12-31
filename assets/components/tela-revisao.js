'use strict';
/* ============ TELA: REVISÃO ============
   Última revisão das 22h (revisoes.tipo = 'noturna') + histórico. As colunas jsonb
   (metricas, respostas) são lidas pelas chaves que existirem; chave ausente nunca
   quebra a tela. #/revisao/semanal e #/revisao/trimestre são desenhadas por fechamento-semana.js. */
const revData = r => r.periodo_fim || r.periodo_inicio || (r.criado_em || '').slice(0, 10);
const objOu = v => (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
function primeiro(o, chaves) { for (const k of chaves) if (o[k] !== undefined && o[k] !== null && o[k] !== '') return o[k]; return undefined; }
function itensDe(v) { // número → contagem; lista de ids/objetos/textos → itens
  if (v === undefined || v === null) return null;
  if (typeof v === 'number') return { n: v, itens: [] };
  if (Array.isArray(v)) return { n: v.length, itens: v.map(x => {
    if (typeof x === 'string') { const t = byId('tarefas', x); return t ? { titulo: t.titulo, t } : { titulo: x }; }
    if (x && typeof x === 'object') { const t = x.id && byId('tarefas', x.id); return { titulo: x.titulo || x.nome || (t && t.titulo) || JSON.stringify(x), t }; }
    return { titulo: String(x) };
  }) };
  if (typeof v === 'string') return { n: null, itens: [{ titulo: v }] };
  return null;
}
function colunaRev(titulo, dados, cls) {
  if (!dados) return '<div class="rv-c ' + cls + '"><h3>' + titulo + '<span>—</span></h3><div class="rv-v">Sem registro.</div></div>';
  return '<div class="rv-c ' + cls + '"><h3>' + titulo + '<span>' + (dados.n ?? dados.itens.length) + '</span></h3>'
    + (dados.itens.length ? '<ul>' + dados.itens.map(i => '<li>' + (i.t ? '<button class="rv-l" data-act="tt-abrir" data-id="' + i.t.id + '">' + esc(i.titulo) + '</button>' : esc(i.titulo)) + '</li>').join('') + '</ul>' : '')
    + '</div>';
}
function horasTeoria(m) {
  for (const [k, v] of Object.entries(m)) {
    if (typeof v !== 'number') continue;
    if (/^horas?(_|$)/i.test(k) && /(teor|trabalh|total|^horas?$)/i.test(k)) return v * 60;
    if (/(teor|trabalh).*(min)|min.*(teor|trabalh)/i.test(k)) return v;
  }
  return null;
}
function texto2(v) { if (v === undefined || v === null || v === '') return ''; return typeof v === 'string' ? v : (Array.isArray(v) ? v.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join('\n') : JSON.stringify(v, null, 2)); }
function progressoSemanaRev(m, dataRef) {
  const ps = primeiro(m, ['progresso_semana', 'semana']);
  let feitas, total, calculado = false;
  if (ps && typeof ps === 'object' && !Array.isArray(ps)) { feitas = primeiro(ps, ['feitas', 'concluidas']); total = primeiro(ps, ['total', 'planejadas']); }
  if (!(typeof feitas === 'number' && typeof total === 'number' && total > 0)) {
    const ini = inicioSemana(dataRef), fim = addDias(ini, 6);
    const feitasN = T('tarefas').filter(t => t.concluida && t.concluida_em && spPartes(t.concluida_em).data >= ini && spPartes(t.concluida_em).data <= fim).length;
    const rest = T('tarefas').filter(t => aberta(t) && t.vencimento && t.vencimento >= ini && t.vencimento <= fim).length;
    feitas = feitasN; total = feitasN + rest; calculado = true;
  }
  return { feitas, total, calculado, ini: inicioSemana(dataRef) };
}
const CHAVES_USADAS = ['feitas', 'concluidas', 'tarefas_feitas', 'adiadas', 'adiadas_ids', 'canceladas', 'abandonadas', 'plano_ids', 'progresso_semana', 'semana'];
function revisaoCorpoHTML(r) {
  const m = objOu(r.metricas), rs = objOu(r.respostas), data = revData(r);
  const feitas = itensDe(primeiro(m, ['feitas', 'concluidas', 'tarefas_feitas'])), adiadas = itensDe(primeiro(m, ['adiadas', 'adiadas_ids']));
  const canc = itensDe(primeiro(m, ['canceladas', 'abandonadas']));
  const hMin = horasTeoria(m);
  const diag = texto2(primeiro(rs, ['diagnostico', 'diagnóstico', 'diagnostico_rapido', 'diagnostico_texto']));
  const rev = texto2(primeiro(rs, ['revisao', 'revisão', 'texto', 'resumo', 'revisao_texto']));
  const planoIds = Array.isArray(m.plano_ids) ? m.plano_ids : [];
  const plano = planoIds.map(id => byId('tarefas', id)).filter(Boolean);
  const semana = progressoSemanaRev(m, data);
  const usadosM = new Set(CHAVES_USADAS);
  const extrasM = Object.entries(m).filter(([k, v]) => !usadosM.has(k) && !/^horas?/i.test(k) && v !== null && typeof v !== 'object');
  const outrosTxt = Object.entries(rs).filter(([k]) => !['diagnostico', 'diagnóstico', 'diagnostico_rapido', 'diagnostico_texto', 'revisao', 'revisão', 'texto', 'resumo', 'revisao_texto'].includes(k));
  return '<div class="rv-m">'
    + '<div><dt>Feitas</dt><dd>' + (feitas ? (feitas.n ?? feitas.itens.length) : '—') + '</dd></div>'
    + '<div><dt>Adiadas</dt><dd>' + (adiadas ? (adiadas.n ?? adiadas.itens.length) : '—') + '</dd></div>'
    + '<div><dt>Canceladas</dt><dd>' + (canc ? (canc.n ?? canc.itens.length) : '—') + '</dd></div>'
    + '<div><dt>Horas trabalhadas (em teoria)</dt><dd>' + (hMin !== null ? fmtHoras(hMin) : '—') + '</dd></div></div>'
    + '<div class="rv-3">' + colunaRev('Feito', feitas, 'f') + colunaRev('Adiado', adiadas, 'a') + colunaRev('Cancelado', canc, 'c') + '</div>'
    + (diag ? '<section class="rv-s"><h2>Diagnóstico rápido</h2><p class="rv-tx">' + linkify(diag) + '</p></section>' : '')
    + (rev ? '<section class="rv-s"><h2>Revisão</h2><p class="rv-tx">' + linkify(rev) + '</p></section>' : '')
    + '<section class="rv-s"><h2>Plano do dia seguinte<span>' + plano.length + '</span></h2>'
    + (plano.length ? plano.map(t => linhaTarefa(t)).join('') : '<div class="rv-v">' + (planoIds.length ? 'As tarefas do plano não estão mais disponíveis.' : 'Sem plano registrado.') + '</div>') + '</section>'
    + '<section class="rv-s"><h2>Progresso da semana</h2><div class="rv-prog">' + barraProgresso(semana.feitas, semana.total, { grande: true }) + '</div>'
    + '<div class="rv-v">Semana de ' + fmtDM(semana.ini) + (semana.calculado ? ' · calculado a partir das tarefas (a revisão não trouxe esse número)' : '') + '</div></section>'
    + ((extrasM.length || outrosTxt.length) ? '<details class="rv-x"><summary>Outros dados da revisão</summary><dl class="props">'
      + extrasM.map(([k, v]) => propHTML(esc(k), esc(String(v)))).join('') + outrosTxt.map(([k, v]) => propHTML(esc(k), linkify(texto2(v)))).join('') + '</dl></details>' : '');
}
function nomeRev(r) {
  const d = revData(r);
  if (r.tipo === 'noturna') return 'Revisão das 22h';
  if (r.tipo === 'semanal') return r.periodo_inicio && r.periodo_fim ? 'Semana de ' + fmtDM(r.periodo_inicio) + ' a ' + fmtDM(r.periodo_fim) : 'Revisão semanal';
  if (r.tipo === 'trimestral' && d) return MetasCalc.trimestreDe(d) + 'º trimestre de ' + d.slice(0, 4);
  if (r.tipo === 'anual' && d) return 'Ano de ' + d.slice(0, 4);
  return 'Revisão ' + (r.tipo || '');
}
function resumoRev(r) { // o que aparece à direita na lista do histórico
  const m = objOu(r.metricas);
  if (r.tipo === 'semanal') return typeof m.tarefas === 'number' ? m.tarefas + (m.tarefas === 1 ? ' feita' : ' feitas') : '';
  const f = itensDe(primeiro(m, ['feitas', 'concluidas', 'tarefas_feitas']));
  return r.tipo === 'noturna' && f ? (f.n ?? f.itens.length) + ' feitas' : '';
}
function tituloRev(r) { const d = revData(r); return nomeRev(r) + (['trimestral', 'anual'].includes(r.tipo) || !d ? '' : r.tipo === 'semanal' && r.periodo_inicio ? '/' + d.slice(0, 4) : ' · ' + fmtDM(d) + '/' + d.slice(0, 4)); }
function abasRev(atual) {
  const aba = (k, l) => '<button class="' + (atual === k ? 'on' : '') + '" data-act="nav" data-r="revisao/' + k + '">' + l + '</button>';
  return '<div class="seg rv-ab" role="tablist"><button class="' + (atual === 'ultima' ? 'on' : '') + '" data-act="nav" data-r="revisao">Última</button>'
    + aba('historico', 'Histórico') + aba('semanal', 'Semana') + aba('trimestre', 'Trimestre') + '</div>';
}
function listaRevisoes(tipo) { return ordenar(T('revisoes').filter(r => !tipo || r.tipo === tipo), r => revData(r) + (r.criado_em || ''), true); }
reg('revisao', {
  titulo: 'Revisão',
  render: (params) => {
    if (params[0] === 'semanal') return fechamentoSemanaHTML(params[1]);
    if (params[0] === 'trimestre') return revisaoTrimestreHTML(params[1]);
    garantirCarga();
    if (params[0] === 'historico') {
      const rs = listaRevisoes(null);
      return '<div class="pg">' + cabecalhoTela('Histórico', rs.length + (rs.length === 1 ? ' revisão' : ' revisões'), abasRev('historico')) + '<div class="lst">'
        + (rs.length ? rs.map(r => '<button class="rv-h" data-act="nav" data-r="revisao/ver/' + r.id + '"><span class="rv-hd">' + fmtDM(revData(r)) + '/' + revData(r).slice(2, 4) + '</span><span class="rv-ht">' + esc(nomeRev(r)) + '</span><span class="rv-hs">' + resumoRev(r) + '</span>' + ICO.chevR + '</button>').join('') : vazioHTML('Nenhuma revisão ainda.', 'A primeira aparece depois da revisão das 22h.')) + '</div></div>';
    }
    if (params[0] === 'ver') { const r = byId('revisoes', params[1]);
      return '<div class="pg"><nav class="mig"><button class="btn ghost small" data-act="nav" data-r="revisao/historico">' + ICO.chevL + 'Histórico</button></nav>' + cabecalhoTela(r ? tituloRev(r) : 'Revisão não encontrada') + (r ? (r.tipo && r.tipo !== 'noturna' ? fsRevisaoGravadaHTML(r) : revisaoCorpoHTML(r)) : vazioHTML('Essa revisão não existe mais.')) + '</div>'; }
    if (TelaEstado.carregando && !T('revisoes').length) return '<div class="pg">' + cabecalhoTela('Revisão') + esqueletoHTML(5) + '</div>';
    const r = listaRevisoes('noturna')[0];
    return '<div class="pg">' + cabecalhoTela(r ? tituloRev(r) : 'Revisão das 22h', r ? 'gerada ' + relData(spPartes(r.criado_em || r.periodo_fim).data) : '', abasRev('ultima'))
      + (r ? revisaoCorpoHTML(r) : vazioHTML('Nenhuma revisão das 22h ainda.', 'Quando o Duet fizer a primeira, ela aparece aqui.')) + '</div>';
  }
});
