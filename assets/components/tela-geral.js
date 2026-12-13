'use strict';
/* ============ TELA: GERAL ============
   O histórico de tudo, organizado pelas pastas: Área › Frente › Projeto com fim.
   À esquerda a árvore de pastas (com contagens); à direita as tarefas da pasta escolhida,
   com estado (Abertas · Backlog · Concluídas · Todas), busca e filtros. Substitui as
   antigas Lista, Backlog e Projetos. Só leitura. */
const ordLista = t => [prioDe(t), t.vencimento || '9999-99-99', String(t.ordem || 0).padStart(6, '0'), t.titulo].join('|');
function gFiltro() {
  const f = FILTROS.geral || (FILTROS.geral = {});
  if (f.sel === undefined) f.sel = '';
  if (f.estado === undefined) f.estado = 'abertas';
  for (const k of ['q', 'prio', 'tipo', 'etq']) if (f[k] === undefined) f[k] = '';
  return f;
}
const ESTADOS = [['abertas', 'Abertas'], ['backlog', 'Backlog'], ['concluidas', 'Concluídas'], ['todas', 'Todas']];
function passaEstado(t, e) {
  if (e === 'abertas') return aberta(t) && !ehBacklog(t);
  if (e === 'backlog') return ehBacklog(t);
  if (e === 'concluidas') return !!t.concluida;
  return true;
}
/* qual pasta contém a tarefa: {a: areaId, f: frenteId, p: projetoId} */
function pastaDe(t) {
  const fr = frenteDe(t), pj = projetoFimDe(t);
  return { a: t.area_id || (fr && fr.area_id) || '', f: fr ? fr.id : '', p: pj ? pj.id : '' };
}
function gBase(f) { // tudo menos a pasta: usado para as contagens da árvore
  const q = norm(f.q || '').trim();
  return T('tarefas').filter(t => {
    if (!passaEstado(t, f.estado)) return false;
    if (f.prio && String(prioDe(t)) !== f.prio) return false;
    if (f.tipo && t.tipo_acao !== f.tipo) return false;
    if (f.etq && !(t.etiquetas || []).includes(f.etq)) return false;
    if (q && !norm([t.titulo, t.descricao, t.responder_a, (t.etiquetas || []).join(' ')].join(' ')).includes(q)) return false;
    return true;
  });
}
function naPasta(t, sel) {
  if (!sel) return true;
  const [k, id] = sel.split(':'), p = pastaDe(t);
  return k === 'a' ? p.a === id : k === 'f' ? p.f === id : p.p === id;
}
/* ---- árvore ---- */
function arvorePastas(base, f) {
  const cont = { a: {}, f: {}, p: {} };
  for (const t of base) { const p = pastaDe(t); cont.a[p.a] = (cont.a[p.a] || 0) + 1; if (p.f) cont.f[p.f] = (cont.f[p.f] || 0) + 1; if (p.p) cont.p[p.p] = (cont.p[p.p] || 0) + 1; }
  const no = (sel, nome, n, nivel, cor, extra) => '<button class="pt-n n' + nivel + (f.sel === sel ? ' on' : '') + '" data-act="g-sel" data-sel="' + esc(sel) + '"' + (f.sel === sel ? ' aria-current="true"' : '') + '>'
    + (cor ? '<i class="grp-dot" style="background:' + cor + '"></i>' : '<span class="pt-ic">' + ICO.projetos + '</span>') + '<span class="pt-t">' + esc(nome) + '</span>' + (extra || '') + '<span class="pt-c">' + n + '</span></button>';
  let h = no('', 'Tudo', base.length, 0, null).replace('<span class="pt-ic">' + ICO.projetos + '</span>', '<span class="pt-ic">' + ICO.geral + '</span>');
  const areas = ordenar(T('areas'), a => (norm(a.nome) === 'trabalho' ? -1 : a.ordem || 0));
  for (const a of areas) {
    const frs = ordenar(T('projetos').filter(p => p.tipo !== 'projeto' && p.area_id === a.id && p.status !== 'arquivado'), p => norm(p.nome));
    if (!cont.a[a.id] && !frs.length) continue;
    h += no('a:' + a.id, a.nome, cont.a[a.id] || 0, 1, a.cor);
    for (const fr of frs) {
      h += no('f:' + fr.id, fr.nome, cont.f[fr.id] || 0, 2, null);
      for (const pj of ordenar(T('projetos').filter(p => p.pai_id === fr.id && p.tipo === 'projeto' && p.status !== 'arquivado'), p => norm(p.nome))) {
        const ps = passosDoProjeto(pj.id);
        h += no('p:' + pj.id, pj.nome, cont.p[pj.id] || 0, 3, null, '<span class="pt-pg"><i style="width:' + (ps.length ? Math.round(ps.filter(x => x.concluida).length / ps.length * 100) : 0) + '%"></i></span>');
      }
    }
  }
  if (cont.a['']) h += no('a:', 'Sem área', cont.a[''], 1, 'var(--txt3)');
  return h;
}
function seletorPastasMobile(f) {
  const ops = [['', 'Tudo']];
  for (const a of ordenar(T('areas'), a => (norm(a.nome) === 'trabalho' ? -1 : a.ordem || 0))) {
    ops.push(['a:' + a.id, a.nome]);
    for (const fr of ordenar(T('projetos').filter(p => p.tipo !== 'projeto' && p.area_id === a.id), p => norm(p.nome))) {
      ops.push(['f:' + fr.id, '   ' + fr.nome]);
      for (const pj of T('projetos').filter(p => p.pai_id === fr.id && p.tipo === 'projeto')) ops.push(['p:' + pj.id, '      ' + pj.nome]);
    }
  }
  return '<label class="flt pt-m"><span class="flt-l">Pasta</span><select class="flt-s" data-chg="g-sel-m" aria-label="Pasta">' + ops.map(([v, t]) => '<option value="' + esc(v) + '"' + (f.sel === v ? ' selected' : '') + '>' + esc(t).replace(/ /g, '&nbsp;') + '</option>').join('') + '</select></label>';
}
act('g-sel', el => { gFiltro().sel = el.dataset.sel; render({ manterScroll: false, semFade: true }); });
act('g-sel-m', el => { gFiltro().sel = el.value; render({ semFade: true }); });
act('g-estado', el => { gFiltro().estado = el.dataset.e; render({ manterScroll: true, semFade: true }); });
/* ---- lista ---- */
function listaPastas(lista, f, o) {
  o = o || {};
  const [selK] = (f.sel || ':').split(':');
  const porArea = new Map();
  for (const t of lista) { const p = pastaDe(t); if (!porArea.has(p.a)) porArea.set(p.a, new Map()); const m = porArea.get(p.a); if (!m.has(p.f)) m.set(p.f, []); m.get(p.f).push(t); }
  const ordItem = f.estado === 'concluidas' ? t => String(9e15 - new Date(t.concluida_em || 0).getTime())
    : o.backlog ? t => (silenciadoAte(t) ? '1' : '0') + String(9e15 - new Date(t.criado_em || 0).getTime()) : ordLista;
  const linha = (t, sem) => linhaTarefa(t, { semFrente: true, semProjeto: sem, links: o.backlog, semPrio: o.backlog });
  let html = '';
  const pre = o.pre || '';
  for (const aid of ordenar([...porArea.keys()], id => { const a = areaDe(id); return a ? (norm(a.nome) === 'trabalho' ? -1 : a.ordem || 0) : 999; })) {
    const a = areaDe(aid), frs = porArea.get(aid);
    let corpoA = '';
    for (const fk of ordenar([...frs.keys()], k => { const p = byId('projetos', k); return p ? norm(p.nome) : '~'; })) {
      const fr = byId('projetos', fk), tl = frs.get(fk);
      const soltas = tl.filter(t => !projetoFimDe(t)), porProj = new Map();
      for (const t of tl) { const p = projetoFimDe(t); if (p) { if (!porProj.has(p.id)) porProj.set(p.id, []); porProj.get(p.id).push(t); } }
      let corpo = ordenar(soltas, ordItem).map(t => linha(t, true)).join('');
      for (const [pid, ptl] of porProj) {
        const p = byId('projetos', pid), pass = passosDoProjeto(pid);
        corpo += grupoHTML(pre + 'gp-' + pid, esc(p.nome), ptl.length, ordenar(ptl, t => f.estado === 'abertas' ? (t.ordem || 0) + ordLista(t) : ordItem(t)).map(t => linha(t, true)).join(''),
          { sub: true, extra: '<span class="grp-p">' + barraProgresso(pass.filter(x => x.concluida).length, pass.length) + '</span>' });
      }
      corpoA += selK === 'f' || selK === 'p' ? corpo : grupoHTML(pre + 'gf-' + aid + fk, fr ? esc(fr.nome) : 'Sem frente', tl.length, corpo, { sub: true });
    }
    const n = [...frs.values()].reduce((s, l) => s + l.length, 0);
    html += selK === 'a' || selK === 'f' || selK === 'p' ? corpoA : grupoHTML(pre + 'ga-' + aid, a ? esc(a.nome) : 'Sem área', n, corpoA, { cor: a ? a.cor : null });
  }
  return html;
}
function cabecaPasta(f, lista) {
  if (!f.sel) return '';
  const [k, id] = f.sel.split(':');
  if (k === 'p') {
    const p = byId('projetos', id); if (!p) return '';
    const pass = passosDoProjeto(id), fe = pass.filter(x => x.concluida), ab = pass.filter(aberta);
    const rest = ab.reduce((s, t) => s + duracaoMin(t), 0), pai = p.pai_id && byId('projetos', p.pai_id);
    return '<div class="pj-resumo"><div><dt>' + (pai ? esc(pai.nome) + ' › ' : '') + esc(p.nome) + (p.prazo ? ' · prazo ' + fmtDM(p.prazo) : '') + '</dt><dd>' + barraProgresso(fe.length, pass.length, { grande: true }) + '</dd></div>'
      + '<div><dt>Passos restantes</dt><dd>' + ab.length + '</dd></div><div><dt>Horas estimadas restantes</dt><dd>' + fmtHoras(rest) + '</dd></div></div>';
  }
  const ab = lista.filter(aberta), pv = proximoVenc(lista);
  return '<div class="pj-resumo"><div><dt>Pasta</dt><dd class="pj-nome">' + esc(k === 'a' ? (areaNome(id) || 'Sem área') : (byId('projetos', id) || {}).nome || '') + '</dd></div>'
    + '<div><dt>Abertas</dt><dd>' + ab.length + '</dd></div><div><dt>Próximo vencimento</dt><dd class="' + (pv && pv < spHoje() ? 'err' : '') + '">' + (pv ? relData(pv) : '—') + '</dd></div></div>';
}
function proximoVenc(lista) { return lista.filter(t => aberta(t) && t.vencimento).map(t => t.vencimento).sort()[0] || null; }
function gCorpoHTML(f, base) {
  if (TelaEstado.carregando && !T('tarefas').length) return esqueletoHTML(8);
  const lista = base.filter(t => naPasta(t, f.sel));
  if (!lista.length) return vazioHTML(f.estado === 'backlog' ? 'Backlog vazio nessa pasta.' : 'Nada por aqui.', f.q ? 'Tente outra busca.' : 'Troque a pasta ou o estado.');
  if (f.estado === 'backlog') {
    const ideias = lista.filter(ehIdeia), resto = lista.filter(t => !ehIdeia(t));
    const sec = (tit, l, pre) => l.length ? '<section class="bk-sec"><h2 class="bk-h">' + tit + '<span>' + l.length + '</span></h2>' + listaPastas(l, f, { backlog: true, pre }) + '</section>' : '';
    return sec('Ideias', ideias, 'i-') + sec('Para fazer ou ler', resto, 'r-');
  }
  return listaPastas(lista, f, {});
}
act('g-busca', el => { const f = gFiltro(); f.q = el.value; const base = gBase(f); const c = $('#g-corpo'); if (c) c.innerHTML = gCorpoHTML(f, base); const a = $('#g-arvore'); if (a) a.innerHTML = arvorePastas(base, f); });
reg('geral', {
  titulo: 'Geral',
  render: (params) => {
    garantirCarga();
    const f = gFiltro();
    if (params[0] && /^[afp]:/.test(params[0])) f.sel = params[0];
    const etqs = [...new Set(T('tarefas').flatMap(t => etiquetasVisiveis(t)))].sort((a, b) => norm(a).localeCompare(norm(b)));
    const base = gBase(f), lista = base.filter(t => naPasta(t, f.sel));
    const nBack = T('tarefas').filter(ehBacklog).length;
    return '<div class="pg g-pg">' + cabecalhoTela('Geral', lista.length + (lista.length === 1 ? ' tarefa' : ' tarefas'))
      + '<div class="filtros"><div class="seg" role="tablist" aria-label="Estado">' + ESTADOS.map(([v, l]) => '<button role="tab" aria-selected="' + (f.estado === v) + '" class="' + (f.estado === v ? 'on' : '') + '" data-act="g-estado" data-e="' + v + '">' + l + (v === 'backlog' ? ' <span class="c">' + nBack + '</span>' : '') + '</button>').join('') + '</div>'
      + seletorPastasMobile(f)
      + selectHTML('prio', 'Prioridade', [['', 'Todas'], ['1', 'P1'], ['2', 'P2'], ['3', 'P3'], ['4', 'P4']], f.prio, 'geral')
      + selectHTML('tipo', 'Ação', [['', 'Todas']].concat(Object.entries(TIPO_ACAO)), f.tipo, 'geral')
      + selectHTML('etq', 'Etiqueta', [['', 'Todas']].concat(etqs.map(e => [e, e])), f.etq, 'geral')
      + '<label class="flt busca"><span class="vh">Buscar</span>' + ICO.search + '<input type="search" class="flt-i" placeholder="Buscar em tudo" value="' + esc(f.q) + '" data-inp="g-busca" aria-label="Buscar tarefas"></label></div>'
      + '<div class="g-cols"><nav class="pt" id="g-arvore" aria-label="Pastas">' + arvorePastas(base, f) + '</nav>'
      + '<div class="g-main">' + cabecaPasta(f, lista) + '<div id="g-corpo" class="lst">' + gCorpoHTML(f, base) + '</div></div></div></div>';
  }
});
/* rotas antigas continuam funcionando */
for (const r of ['lista', 'backlog', 'projetos']) reg(r, { titulo: 'Geral', render: () => { setTimeout(() => nav('geral'), 0); return ''; } });
