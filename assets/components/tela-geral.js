'use strict';
/* ============ TELA: GERAL ============
   Módulo completo de tarefas. #/geral = pastas (Área › Frente › Projeto) com estado
   (Abertas · Backlog · Concluídas · Todas), busca e filtros. Concluídas filtram por período
   e agrupam por dia; Backlog é agrupado por projeto, com contador colorido e aviso.
   As vistas do antigo "Editar tarefas" (sem projeto, hoje, 7 dias, filtros salvos, projeto,
   etiqueta) vivem em #/geral/v/..., #/geral/filtro/..., #/geral/projeto/..., #/geral/etiqueta/...
   e #/tarefas/... redireciona para cá. */
const ordLista = t => [prioDe(t), t.vencimento || '9999-99-99', String(t.ordem || 0).padStart(6, '0'), t.titulo].join('|');
function gFiltro() {
  const f = FILTROS.geral || (FILTROS.geral = {});
  if (f.sel === undefined) f.sel = '';
  if (f.estado === undefined) f.estado = 'abertas';
  if (f.periodo === undefined) f.periodo = '30d';
  for (const k of ['de', 'ate']) if (f[k] === undefined) f[k] = '';
  for (const k of ['ideias', 'semProj']) if (f[k] === undefined) f[k] = false;
  for (const k of ['q', 'prio', 'tipo', 'etq', 'meta']) if (f[k] === undefined) f[k] = '';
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
const PERIODOS_CONCL = [['hoje', 'Hoje'], ['7d', 'Últimos 7 dias'], ['30d', 'Últimos 30 dias'], ['mes', 'Este mês'], ['tudo', 'Tudo'], ['custom', 'Intervalo…']];
function noPeriodo(t, f) { // só vale para Concluídas; usa o dia de conclusão em São Paulo
  if (f.estado !== 'concluidas' || f.periodo === 'tudo') return true;
  const d = t.concluida_em ? spPartes(t.concluida_em).data : ''; if (!d) return false;
  const h = spHoje();
  if (f.periodo === 'hoje') return d === h;
  if (f.periodo === '7d') return d >= addDias(h, -6);
  if (f.periodo === '30d') return d >= addDias(h, -29);
  if (f.periodo === 'mes') return d.slice(0, 7) === h.slice(0, 7);
  if (f.periodo === 'custom') return (!f.de || d >= f.de) && (!f.ate || d <= f.ate);
  return true;
}
function gBase(f) { // tudo menos a pasta: usado para as contagens da árvore
  const q = norm(f.q || '').trim();
  return T('tarefas').filter(t => {
    if (!passaEstado(t, f.estado)) return false;
    if (!noPeriodo(t, f)) return false;
    if (f.estado === 'backlog' && ((f.ideias && !ehIdeia(t)) || (f.semProj && t.projeto_id))) return false;
    if (f.prio && String(prioDe(t)) !== f.prio) return false;
    if (f.tipo && t.tipo_acao !== f.tipo) return false;
    if (f.etq && !(t.etiquetas || []).includes(f.etq)) return false;
    if (f.meta) { const m = metaDe(t); if (f.meta === '0' ? m : !m || m.id !== f.meta) return false; }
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
/* 1º nível dentro da área: frentes e, para não sumirem, projetos que ficaram sem frente */
const noNivelFrente = p => p.tipo !== 'projeto' || !byId('projetos', p.pai_id);
function arvorePastas(base, f) {
  const cont = { a: {}, f: {}, p: {} };
  for (const t of base) { const p = pastaDe(t); cont.a[p.a] = (cont.a[p.a] || 0) + 1; if (p.f) cont.f[p.f] = (cont.f[p.f] || 0) + 1; if (p.p) cont.p[p.p] = (cont.p[p.p] || 0) + 1; }
  const no = (sel, nome, n, nivel, cor, extra) => '<button class="pt-n n' + nivel + (f.sel === sel ? ' on' : '') + '" data-act="g-sel" data-sel="' + esc(sel) + '"' + (f.sel === sel ? ' aria-current="true"' : '') + '>'
    + (cor ? '<i class="grp-dot" style="background:' + cor + '"></i>' : '<span class="pt-ic">' + ICO.projetos + '</span>') + '<span class="pt-t">' + esc(nome) + '</span>' + (extra || '') + '<span class="pt-c">' + n + '</span></button>';
  let h = no('', 'Tudo', base.length, 0, null).replace('<span class="pt-ic">' + ICO.projetos + '</span>', '<span class="pt-ic">' + ICO.geral + '</span>');
  const areas = ordenar(T('areas'), a => (norm(a.nome) === 'trabalho' ? -1 : a.ordem || 0));
  for (const a of areas) {
    const frs = ordenar(T('projetos').filter(p => noNivelFrente(p) && p.area_id === a.id && p.status !== 'arquivado'), p => norm(p.nome));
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
    for (const fr of ordenar(T('projetos').filter(p => noNivelFrente(p) && p.area_id === a.id), p => norm(p.nome))) {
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
/* projeto/frente da pasta escolhida, e a frente em que um projeto novo nasceria */
function projetoDaPasta(f) { const [k, id] = (f.sel || ':').split(':'); return (k === 'f' || k === 'p') && byId('projetos', id) || null; }
function novoProjetoHTML(f) {
  const p = projetoDaPasta(f), fr = p && (p.tipo === 'projeto' ? byId('projetos', p.pai_id) : p);
  return '<button class="btn" data-act="proj-add"' + (fr ? ' data-pai="' + fr.id + '"' : '') + '><i class="fa-solid fa-folder-plus" aria-hidden="true"></i> Novo projeto</button>';
}
function cabecaPasta(f, lista) {
  if (!f.sel) return '';
  const p = projetoDaPasta(f);
  return cabecaPastaResumo(f, lista) + (p ? '<div class="pj-ac"><button class="btn" data-act="proj-edit" data-id="' + p.id + '"><i class="fa-solid fa-pen" aria-hidden="true"></i> Editar ' + (p.tipo === 'projeto' ? 'projeto' : 'frente') + '</button></div>' : '');
}
function cabecaPastaResumo(f, lista) {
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
/* ---- Concluídas: agrupadas pelo dia da conclusão (mais recente primeiro) ---- */
function listaConcluidas(lista) {
  const porDia = new Map();
  for (const t of ordenar(lista, t => t.concluida_em || '', true)) {
    const d = t.concluida_em ? spPartes(t.concluida_em).data : '';
    if (!porDia.has(d)) porDia.set(d, []); porDia.get(d).push(t);
  }
  return [...porDia].map(([d, ts]) => '<section class="cc-d"><h3 class="day-head">' + (d ? esc(relData(d)) + ' · ' + fmtDM(d) : 'Sem data') + '<span class="cc-n">' + ts.length + '</span></h3>'
    + ts.map(t => linhaTarefa(t, { semProjeto: false })).join('') + '</section>').join('');
}
/* ---- Backlog (#61): contador colorido, aviso, agrupado por projeto, "Direcionar" ---- */
const faixaBacklog = n => n === 0 ? 'ok' : n <= 10 ? 'acc' : n <= 25 ? 'warn' : 'err';
function backlogTopoHTML(f) {
  const todos = T('tarefas').filter(ehBacklog), n = todos.length, sem = todos.filter(t => !t.projeto_id).length;
  return '<div class="bk-top"><h2 class="bk-t"><i class="fa-solid fa-box-archive" aria-hidden="true"></i> Backlog · <span class="bk-n ' + faixaBacklog(n) + '" aria-label="' + n + ' itens">' + n + '</span></h2>'
    + (n ? '<p class="bk-av" role="status"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> ' + n + (n === 1 ? ' item sem destino' : ' itens sem destino') + ' — direcione cada um para um projeto e uma data.</p>' : '<p class="bk-av ok" role="status"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> Nada pendente de direcionamento.</p>')
    + '<div class="bk-f">' + (sem ? '<button class="btn' + (f.semProj ? ' primary' : '') + '" data-act="bk-sem" aria-pressed="' + f.semProj + '"><i class="fa-solid fa-location-arrow" aria-hidden="true"></i> Direcionar · ' + sem + ' sem projeto</button>' : '')
    + '<button class="btn' + (f.ideias ? ' primary' : ' ghost') + '" data-act="bk-ideias" aria-pressed="' + f.ideias + '"><i class="fa-solid fa-lightbulb" aria-hidden="true"></i> Só ideias</button></div></div>';
}
act('bk-sem', () => { const f = gFiltro(); f.semProj = !f.semProj; render({ manterScroll: true, semFade: true }); });
act('bk-ideias', () => { const f = gFiltro(); f.ideias = !f.ideias; render({ manterScroll: true, semFade: true }); });
function listaBacklog(lista) {
  const grupos = new Map();
  for (const t of lista) { const pj = projetoFimDe(t) || frenteDe(t), k = pj ? pj.id : ''; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(t); }
  const ord = t => (silenciadoAte(t) ? '1' : '0') + String(9e15 - new Date(t.criado_em || 0).getTime());
  const linhas = ts => ordenar(ts, ord).map(t => linhaTarefa(t, { semFrente: true, semProjeto: true, links: true, direcionar: true })).join('');
  let html = '';
  if (grupos.has('')) html += grupoHTML('bk-sp', 'Sem projeto', grupos.get('').length, linhas(grupos.get('')), { cor: 'var(--warn)' });
  const chaves = ordenar([...grupos.keys()].filter(k => k), k => { const p = byId('projetos', k), a = p && areaDe(p.area_id); return (a ? (norm(a.nome) === 'trabalho' ? '0' : '1' + String(a.ordem || 0).padStart(3, '0')) : '9') + norm(p ? p.nome : ''); });
  for (const k of chaves) {
    const p = byId('projetos', k), a = p && areaDe(p.area_id);
    html += grupoHTML('bk-' + k, (a ? esc(a.nome) + ' › ' : '') + esc(p ? p.nome : '?'), grupos.get(k).length, linhas(grupos.get(k)), { cor: a ? a.cor : null });
  }
  return html;
}
act('bk-dir', el => {
  const t = byId('tarefas', el.dataset.id); if (!t) return;
  const projs = ordenar(T('projetos').filter(p => p.status !== 'arquivado'), p => norm(p.nome));
  const opt = p => { const a = areaDe(p.area_id), pai = p.pai_id && byId('projetos', p.pai_id); return '<option value="' + p.id + '"' + (t.projeto_id === p.id ? ' selected' : '') + '>' + esc((a ? a.nome + ' › ' : '') + (pai ? pai.nome + ' › ' : '') + p.nome) + '</option>'; };
  modal('<div class="bx-h"><div class="h2"><i class="fa-solid fa-location-arrow" aria-hidden="true"></i> Direcionar</div><button class="iconbtn" data-act="m-close" aria-label="Fechar"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
    + '<p class="fc-ti">' + esc(t.titulo) + '</p>'
    + '<label class="flt"><span class="flt-l">Projeto</span><select class="flt-s" id="bk-proj"><option value="">Sem projeto</option>' + projs.map(opt).join('') + '</select></label>'
    + '<label class="flt"><span class="flt-l">Data (opcional)</span><input type="date" id="bk-data" class="flt-i" min="' + spHoje() + '" value=""></label>'
    + '<div class="bx-foot"><button class="btn ghost" data-act="m-close">Cancelar</button><button class="btn primary" data-act="bk-salvar">Salvar</button></div>',
    { onMount: ov => { ov.querySelector('[data-act=bk-salvar]').onclick = () => {
      const pid = ov.querySelector('#bk-proj').value, data = ov.querySelector('#bk-data').value;
      const ant = { projeto_id: t.projeto_id, area_id: t.area_id, vencimento: t.vencimento };
      const pj = pid && byId('projetos', pid), patch = { projeto_id: pid || null };
      if (pj && pj.area_id) patch.area_id = pj.area_id;
      if (/^\d{4}-\d{2}-\d{2}$/.test(data)) patch.vencimento = data;
      closeModal(); dbPatch('tarefas', t.id, patch); render({ manterScroll: true, semFade: true });
      toast('Tarefa direcionada.', { icone: '<i class="fa-solid fa-location-arrow" aria-hidden="true"></i>', undo: () => { dbPatch('tarefas', t.id, ant); render({ manterScroll: true, semFade: true }); } });
    }; } });
});
function gCorpoHTML(f, base) {
  if (TelaEstado.carregando && !T('tarefas').length) return esqueletoHTML(8);
  const lista = base.filter(t => naPasta(t, f.sel));
  if (!lista.length) return vazioHTML(f.estado === 'backlog' ? 'Backlog vazio nessa pasta.' : 'Nada por aqui.', f.q ? 'Tente outra busca.' : 'Troque a pasta ou o estado.');
  if (f.estado === 'backlog') return listaBacklog(lista);
  if (f.estado === 'concluidas') return listaConcluidas(lista);
  return listaPastas(lista, f, {});
}
act('g-busca', el => { const f = gFiltro(); f.q = el.value; const base = gBase(f); const c = $('#g-corpo'); if (c) c.innerHTML = gCorpoHTML(f, base); const a = $('#g-arvore'); if (a) a.innerHTML = arvorePastas(base, f); });
/* ---- card Foco: Pomodoro geral + Spotify ---- */
const PLAYLIST_PADRAO = 'https://open.spotify.com/playlist/0vvXsWCC9xrXsKd4FyS8kM';
function playlistFoco() { // só aceita links open.spotify.com; senão usa o padrão
  const u = String(getCfg('foco_playlist_url', '') || '').trim();
  return /^https:\/\/open\.spotify\.com\/(playlist|album|show|artist)\/[A-Za-z0-9]+(\?.*)?$/.test(u) ? u : PLAYLIST_PADRAO;
}
function focoCardHTML() {
  const url = playlistFoco(), emb = url.replace('open.spotify.com/', 'open.spotify.com/embed/');
  const f = Number(getCfg('pomo_foco', 15)), pz = Number(getCfg('pomo_pausa', 5));
  const rodando = TIMER && TIMER.modo === 'pomo';
  return '<section class="foco-card" aria-label="Foco"><div class="foco-l"><h2 class="foco-t"><i class="fa-solid fa-bullseye" aria-hidden="true"></i> Foco</h2>'
    + '<p class="foco-s">Pomodoro de ' + f + ' min com pausa de ' + pz + ' min. Vale para tudo que você fizer no ciclo: pode concluir várias tarefas.</p>'
    + '<div class="foco-b">' + (rodando ? '<button class="btn" data-act="timer-abrir"><i class="fa-solid fa-hourglass-half" aria-hidden="true"></i> Pomodoro em andamento</button>'
      : '<button class="btn primary" data-act="foco-iniciar"><i class="fa-solid fa-play" aria-hidden="true"></i> Iniciar foco</button>')
    + '<a class="btn" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer"><i class="fa-brands fa-spotify" aria-hidden="true"></i> Abrir lo-fi</a></div></div>'
    + '<iframe class="foco-sp" src="' + esc(emb) + '" height="152" loading="lazy" allow="encrypted-media" title="Player do Spotify" style="border:0"></iframe></section>';
}
act('foco-iniciar', () => { if (!TIMER) timerIniciar({ modo: 'pomo', rotulo: 'Pomodoro' }); render({ manterScroll: true, semFade: true }); });
const VISTAS_LEGADO = ['v', 'filtro', 'projeto', 'etiqueta'];
act('g-de', el => { gFiltro().de = el.value; render({ manterScroll: true, semFade: true }); });
act('g-ate', el => { gFiltro().ate = el.value; render({ manterScroll: true, semFade: true }); });
reg('geral', {
  titulo: 'Geral',
  render: (params) => {
    garantirCarga();
    if (VISTAS_LEGADO.includes(params[0]) && !(params[0] === 'v' && params[1] === 'feitas')) return tarefasLegadoRender(params);
    const f = gFiltro();
    if (params[0] && /^[afp]:/.test(params[0])) f.sel = params[0];
    if (params[0] === 'b') f.estado = 'backlog';
    if (params[0] === 'c' || (params[0] === 'v' && params[1] === 'feitas')) f.estado = 'concluidas';
    const etqs = [...new Set(T('tarefas').flatMap(t => etiquetasVisiveis(t)))].sort((a, b) => norm(a).localeCompare(norm(b)));
    const base = gBase(f), lista = base.filter(t => naPasta(t, f.sel));
    const nBack = T('tarefas').filter(ehBacklog).length;
    const periodo = f.estado === 'concluidas'
      ? selectHTML('periodo', 'Período', PERIODOS_CONCL, f.periodo, 'geral')
        + (f.periodo === 'custom' ? '<label class="flt"><span class="flt-l">De</span><input type="date" class="flt-i" value="' + esc(f.de) + '" data-chg="g-de" aria-label="Concluídas a partir de"></label><label class="flt"><span class="flt-l">Até</span><input type="date" class="flt-i" value="' + esc(f.ate) + '" data-chg="g-ate" aria-label="Concluídas até"></label>' : '') : '';
    const vistas = '<div class="g-vistas" role="group" aria-label="Outras vistas"><button class="chip" data-act="nav" data-r="geral/v/inbox"><i class="fa-solid fa-arrow-right-to-bracket" aria-hidden="true"></i> Sem projeto</button>'
      + '<button class="chip" data-act="nav" data-r="geral/v/hoje"><i class="fa-solid fa-sun" aria-hidden="true"></i> Hoje</button>'
      + '<button class="chip" data-act="nav" data-r="geral/v/semana"><i class="fa-solid fa-calendar-week" aria-hidden="true"></i> Próximos 7 dias</button>'
      + '<button class="chip" data-act="tar-mais-sheet"><i class="fa-solid fa-filter" aria-hidden="true"></i> Filtros e etiquetas</button></div>';
    return '<div class="pg g-pg">' + cabecalhoTela('Geral', lista.length + (lista.length === 1 ? ' tarefa' : ' tarefas'), novoProjetoHTML(f)) + focoCardHTML() + vistas
      + '<div class="filtros"><div class="seg" role="tablist" aria-label="Estado">' + ESTADOS.map(([v, l]) => '<button role="tab" aria-selected="' + (f.estado === v) + '" class="' + (f.estado === v ? 'on' : '') + '" data-act="g-estado" data-e="' + v + '">' + l + (v === 'backlog' ? ' <span class="c">' + nBack + '</span>' : '') + '</button>').join('') + '</div>'
      + seletorPastasMobile(f) + periodo
      + selectHTML('prio', 'Prioridade', [['', 'Todas'], ['1', 'P1'], ['2', 'P2'], ['3', 'P3'], ['4', 'P4']], f.prio, 'geral')
      + selectHTML('tipo', 'Ação', [['', 'Todas']].concat(Object.entries(TIPO_ACAO)), f.tipo, 'geral')
      + selectHTML('etq', 'Etiqueta', [['', 'Todas']].concat(etqs.map(e => [e, e])), f.etq, 'geral')
      + selectHTML('meta', 'Meta', mtOpcoesFiltro(f), f.meta, 'geral')
      + '<label class="flt busca"><span class="vh">Buscar</span>' + ICO.search + '<input type="search" class="flt-i" placeholder="Buscar em tudo" value="' + esc(f.q) + '" data-inp="g-busca" aria-label="Buscar tarefas"></label></div>'
      + (f.estado === 'backlog' ? backlogTopoHTML(f) : '')
      + '<div class="g-cols"><nav class="pt" id="g-arvore" aria-label="Pastas">' + arvorePastas(base, f) + '</nav>'
      + '<div class="g-main">' + cabecaPasta(f, lista) + '<div id="g-corpo" class="lst">' + gCorpoHTML(f, base) + '</div></div></div></div>';
  },
  mount: (params) => { if (VISTAS_LEGADO.includes(params[0]) && !(params[0] === 'v' && params[1] === 'feitas')) tarefasLegadoMount(); }
});
/* rotas antigas continuam funcionando */
for (const r of ['lista', 'backlog', 'projetos']) reg(r, { titulo: 'Geral', render: () => { setTimeout(() => nav('geral'), 0); return ''; } });
