'use strict';
/* ============ TELA: LISTA ============
   Todas as tarefas abertas agrupadas por área › frente (projetos com fim viram
   subgrupos recolhíveis com barra de progresso). Filtros no topo. Só leitura. */
function lstFiltro() {
  const f = FILTROS.lista || (FILTROS.lista = {});
  if (f.area === undefined) { const tr = areaPorNome('Trabalho'); f.area = tr ? tr.id : ''; }
  for (const k of ['frente', 'prio', 'tipo', 'urg', 'etq', 'q']) if (f[k] === undefined) f[k] = '';
  if (f.backlog === undefined) f.backlog = 'sem';
  return f;
}
function lstTarefas(f) {
  const q = norm(f.q || '').trim();
  return T('tarefas').filter(t => {
    if (!aberta(t)) return false;
    if (f.backlog === 'sem' && ehBacklog(t)) return false;
    const fr = frenteDe(t);
    const areaId = t.area_id || (fr && fr.area_id) || null;
    if (f.area && areaId !== f.area) return false;
    if (f.frente && !(fr && fr.id === f.frente)) return false;
    if (f.prio && String(prioDe(t)) !== f.prio) return false;
    if (f.tipo && t.tipo_acao !== f.tipo) return false;
    if (f.urg && t.urgencia !== f.urg) return false;
    if (f.etq && !(t.etiquetas || []).includes(f.etq)) return false;
    if (q && !norm([t.titulo, t.descricao, t.responder_a, (t.etiquetas || []).join(' ')].join(' ')).includes(q)) return false;
    return true;
  });
}
const ordLista = t => [prioDe(t), t.vencimento || '9999-99-99', String(t.ordem || 0).padStart(6, '0'), t.titulo].join('|');
function lstCorpoHTML() {
  const f = lstFiltro();
  if (TelaEstado.carregando && !T('tarefas').length) return esqueletoHTML(8);
  const ts = lstTarefas(f);
  if (!ts.length) return vazioHTML('Nenhuma tarefa com esses filtros.', f.q ? 'Tente outra busca.' : 'Ajuste os filtros acima.');
  // área › frente › (projeto com fim | tarefa solta)
  const porArea = new Map();
  for (const t of ts) {
    const fr = frenteDe(t);
    const aid = t.area_id || (fr && fr.area_id) || '';
    if (!porArea.has(aid)) porArea.set(aid, new Map());
    const m = porArea.get(aid), fk = fr ? fr.id : '';
    if (!m.has(fk)) m.set(fk, []);
    m.get(fk).push(t);
  }
  const areasOrd = ordenar([...porArea.keys()], id => { const a = areaDe(id); return a ? (a.ordem || 0) : 999; });
  let html = '';
  for (const aid of areasOrd) {
    const a = areaDe(aid), frentes = porArea.get(aid);
    const total = [...frentes.values()].reduce((s, l) => s + l.length, 0);
    const frOrd = ordenar([...frentes.keys()], k => { const p = byId('projetos', k); return p ? norm(p.nome) : '~'; });
    let corpoArea = '';
    for (const fk of frOrd) {
      const fr = byId('projetos', fk), lista = frentes.get(fk);
      const soltas = lista.filter(t => !projetoFimDe(t));
      const porProj = new Map();
      for (const t of lista) { const p = projetoFimDe(t); if (p) { if (!porProj.has(p.id)) porProj.set(p.id, []); porProj.get(p.id).push(t); } }
      let corpo = ordenar(soltas, ordLista).map(t => linhaTarefa(t, { semFrente: true })).join('');
      for (const [pid, tl] of porProj) {
        const p = byId('projetos', pid), pass = passosDoProjeto(pid), feitos = pass.filter(x => x.concluida).length;
        corpo += grupoHTML('lp-' + pid, esc(p.nome), tl.length, ordenar(tl, t => [t.ordem || 0, ordLista(t)].join('|')).map(t => linhaTarefa(t, { semFrente: true, semProjeto: true })).join(''),
          { sub: true, extra: '<span class="grp-p">' + barraProgresso(feitos, pass.length) + '</span>' });
      }
      corpoArea += grupoHTML('lf-' + aid + '-' + fk, fr ? esc(fr.nome) : 'Sem frente', lista.length, corpo, { sub: true });
    }
    html += grupoHTML('la-' + aid, a ? esc(a.nome) : 'Sem área', total, corpoArea, { cor: a ? a.cor : null });
  }
  return html;
}
function lstOpcoes() {
  const f = lstFiltro();
  const areas = [['', 'Todas as áreas']].concat(ordenar(T('areas'), a => a.ordem || 0).map(a => [a.id, a.nome]));
  const frentes = [['', 'Todas as frentes']].concat(ordenar(T('projetos').filter(p => p.tipo !== 'projeto' && (!f.area || p.area_id === f.area)), p => norm(p.nome)).map(p => [p.id, p.nome]));
  const etqs = [...new Set(T('tarefas').flatMap(t => etiquetasVisiveis(t)))].sort((a, b) => norm(a).localeCompare(norm(b)));
  return '<div class="filtros" role="search">'
    + selectHTML('area', 'Área', areas, f.area, 'lista')
    + selectHTML('frente', 'Frente', frentes, f.frente, 'lista')
    + selectHTML('prio', 'Prioridade', [['', 'Todas'], ['1', 'P1'], ['2', 'P2'], ['3', 'P3'], ['4', 'P4']], f.prio, 'lista')
    + selectHTML('tipo', 'Ação', [['', 'Todas']].concat(Object.entries(TIPO_ACAO)), f.tipo, 'lista')
    + selectHTML('urg', 'Urgência', [['', 'Todas']].concat(Object.entries(URGENCIA).map(([k, v]) => [k, v.t])), f.urg, 'lista')
    + selectHTML('etq', 'Etiqueta', [['', 'Todas']].concat(etqs.map(e => [e, e])), f.etq, 'lista')
    + selectHTML('backlog', 'Backlog', [['sem', 'Ocultar'], ['com', 'Incluir']], f.backlog, 'lista')
    + '<label class="flt busca"><span class="vh">Buscar</span>' + ICO.search + '<input type="search" class="flt-i" placeholder="Buscar tarefas" value="' + esc(f.q) + '" data-inp="tt-lista-busca" aria-label="Buscar tarefas"></label>'
    + '</div>';
}
act('tt-lista-busca', el => { lstFiltro().q = el.value; const c = $('#lst-corpo'); if (c) c.innerHTML = lstCorpoHTML(); const n = $('#lst-n'); if (n) n.textContent = lstResumo(); });
function lstResumo() { const n = lstTarefas(lstFiltro()).length; return n + (n === 1 ? ' tarefa aberta' : ' tarefas abertas'); }
reg('lista', {
  titulo: 'Lista',
  render: () => {
    garantirCarga();
    return '<div class="pg">' + cabecalhoTela('Lista', '<span id="lst-n">' + lstResumo() + '</span>') + lstOpcoes()
      + '<div id="lst-corpo" class="lst">' + lstCorpoHTML() + '</div></div>';
  }
});
