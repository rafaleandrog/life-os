'use strict';
/* ============ MISSÃO DO DIA (Fase 4) ============
   Uma tarefa ou rotina por dia, ligada a uma meta-chave do trimestre, com hora e versão mínima.
   Fica em `dias`: missao_tipo, missao_id, missao_resultado, missao_motivo.
   Para fora saem window.Missao (API das outras fases) e window.MissaoUI (pedaços de tela da Principal e do Planejar). */
(function () {
  const ic = n => '<i class="fa-solid fa-' + n + '" aria-hidden="true"></i>';
  const MOTIVO = { tempo: ['clock', 'Faltou tempo'], clareza: ['circle-question', 'Faltou clareza'], energia: ['battery-quarter', 'Faltou energia'], sentido: ['compass', 'Não faz mais sentido'] };
  const CAMPOS = ['missao_tipo', 'missao_id', 'missao_resultado', 'missao_motivo'];
  const TAB = { tarefa: 'tarefas', rotina: 'habitos' };

  /* ---------- dados ---------- */
  const linhaDe = data => { const d = byId('dias', data); return d && d.missao_tipo && d.missao_id ? d : null; };
  const gravarDia = (data, patch) => dbUpsert('dias', { ...(byId('dias', data) || {}), ...patch, data });
  const itemDe = (tipo, id) => (TAB[tipo] && byId(TAB[tipo], id)) || null;
  const metaDoItem = (tipo, item) => !item ? null : tipo === 'tarefa' ? metaDe(item) : byId('metas', item.meta_id) || null;
  const nomeDe = (tipo, item) => tipo === 'tarefa' ? item.titulo : item.nome;
  /* no dia `data`: o trimestre pode virar até lá, e com ele as metas-chave agendadas na revisão */
  const ehChave = (m, data) => !!m && (data && data !== spHoje() ? fsMetasChaveEm(data) : metasChaveAgora()).some(x => x.id === m.id);
  const podeSer = (tipo, item, data) => !!item && ehChave(metaDoItem(tipo, item), data) && (tipo === 'tarefa' ? aberta(item) : item.ativo !== false);
  function ler(data) {
    const d = linhaDe(data); if (!d) return null;
    const item = itemDe(d.missao_tipo, d.missao_id);
    return { data, tipo: d.missao_tipo, id: d.missao_id, item, meta: metaDoItem(d.missao_tipo, item), resultado: d.missao_resultado || null, motivo: d.missao_motivo || null };
  }
  /* devolve a função que põe de volta os valores de agora */
  function guardar(t, id, campos) {
    const r = byId(t, id) || {}, v = {}; for (const c of campos) v[c] = r[c] === undefined ? null : r[c];
    return () => t === 'dias' ? gravarDia(id, v) : dbPatch(t, id, v);
  }
  /* A data que a tarefa tinha antes de o app mudá-la, por dia de missão (configuracoes.missao_antes, os 4 últimos dias):
     { dia: { id, de: data de antes da missão, para, volta, amanha } } — `para` e `volta` são a mudança da resposta
     (mínima ou "não deu") e `amanha` diz se a missão do dia seguinte foi marcada por ela. */
  const antesLer = data => objOu(getCfg('missao_antes', {}))[data] || null;
  function antesGravar(data, v) {
    const todos = { ...objOu(getCfg('missao_antes', {})) }, era = todos[data]; if (v) todos[data] = v; else delete todos[data];
    for (const k of Object.keys(todos).sort().slice(0, -4)) delete todos[k];
    if (v || era) setCfg('missao_antes', todos);
    return () => antesGravar(data, era);
  }
  /* a missão de hoje que sairia e a data para onde ela volta; null se não foi a missão que mudou a data */
  function anteriorVolta(idNovo) {
    const d = linhaDe(spHoje()), a = d && d.missao_tipo === 'tarefa' && d.missao_id !== idNovo && antesLer(d.data), t = a && a.id === d.missao_id && byId('tarefas', a.id);
    return t && aberta(t) && t.vencimento === d.data && a.de !== d.data ? { t, de: a.de || null } : null;
  }
  const dataTxt = d => ['hoje', 'amanhã', 'ontem'].includes(relData(d)) ? relData(d) : fmtDM(d);
  const voltaTxt = v => v.de ? 'volta para ' + dataTxt(v.de) : 'volta a ficar sem data';
  const redesenhar = () => render({ manterScroll: true, semFade: true });
  const desfazer = fs => () => { for (const f of fs.slice().reverse()) f(); redesenhar(); };

  /* extra: {hora, versao_minima, fica}; fica: a missão trocada continua para hoje, em vez de voltar para a data que tinha */
  function definir(tipo, id, extra) {
    const item = itemDe(tipo, id); if (!podeSer(tipo, item)) return null; // tarefa sem meta-chave nunca vira missão
    const sai = extra && extra.fica ? null : anteriorVolta(id);
    const h = spHoje(), ant = linhaDe(h), patch = {}, mesma = ant && ant.missao_id === id;
    for (const c of ['hora', 'versao_minima']) if (extra && extra[c]) patch[c] = extra[c];
    if (tipo === 'tarefa') Object.assign(patch, recMover(item, h));
    const volta = [guardar('dias', h, CAMPOS), guardar(TAB[tipo], id, Object.keys(patch))], reg = antesLer(h);
    if (sai) { volta.push(guardar('tarefas', sai.t.id, ['vencimento', 'recorrencia'])); dbPatch('tarefas', sai.t.id, recMover(sai.t, sai.de)); }
    if (!(reg && reg.id === id)) volta.push(antesGravar(h, tipo === 'tarefa' ? { id, de: item.vencimento || null } : null));
    if (Object.keys(patch).length) dbPatch(TAB[tipo], id, patch);
    gravarDia(h, { missao_tipo: tipo, missao_id: id,
      missao_resultado: mesma ? ant.missao_resultado || null : tipo === 'rotina' && diaFeito(item, h) ? 'completa' : null,
      missao_motivo: mesma ? ant.missao_motivo || null : null });
    return () => { for (const f of volta) f(); };
  }

  /* ---------- resultado ---------- */
  /* o que havia antes de virar completa: se a conclusão for desfeita, a mínima registrada volta em vez de sumir */
  function marcarCompleta(data) {
    const d = linhaDe(data); if (!d || d.missao_resultado === 'completa') return;
    if (d.missao_resultado) { FLAGS.missaoAntes = { data, id: d.missao_id, resultado: d.missao_resultado, motivo: d.missao_motivo || null }; saveFlags(); }
    gravarDia(data, { missao_resultado: 'completa', missao_motivo: null });
  }
  function reabrir(data) {
    const d = linhaDe(data), a = FLAGS.missaoAntes, vale = a && a.data === data && a.id === d.missao_id;
    gravarDia(data, { missao_resultado: vale ? a.resultado : null, missao_motivo: vale ? a.motivo : null });
    if (vale) { delete FLAGS.missaoAntes; saveFlags(); }
  }
  window.aoConcluirTarefa = t => { const d = linhaDe(spHoje()); if (d && d.missao_tipo === 'tarefa' && d.missao_id === t.id) marcarCompleta(d.data); };

  /* Chamada por dbPatch/dbUpsert/dbDelete (store.js): pega conclusão desfeita e rotina marcada em qualquer tela */
  let _mudo = false, _apagando = null;
  window.aoMudarDado = (t, antes, depois) => { try {
    if (_mudo) return;
    if (t === 'tarefas' && antes && depois && antes.concluida && !depois.concluida) {
      const d = ordenar(T('dias').filter(x => x.missao_tipo === 'tarefa' && x.missao_id === depois.id && x.missao_resultado === 'completa'), x => x.data).pop();
      if (d) reabrir(d.data);
    } else if (t === 'habito_registros') {
      const r = depois || antes, h = r && byId('habitos', r.habito_id), d = r && linhaDe(r.data);
      if (!h || !d || d.missao_tipo !== 'rotina' || d.missao_id !== h.id) return;
      const feito = diaFeito(h, r.data);
      if (feito && d.missao_resultado !== 'minima') marcarCompleta(r.data);
      else if (!feito && d.missao_resultado === 'completa') {
        _apagando = { id: h.id, data: r.data }; Promise.resolve().then(() => { _apagando = null; });
        reabrir(r.data);
      }
    } else if (t === 'habitos' && !depois && _apagando && _apagando.id === antes.id) marcarCompleta(_apagando.data); // rotina excluída junto com os registros: o resultado do dia continua
  } catch (e) { console.error(e); } };

  /* marca a rotina no dia e devolve o desfazer; a automática só o módulo dela marca.
     Sem `qtd`, completa o que falta no dia; com `qtd` (mínima da rotina de quantidade), soma só o que foi feito. */
  function marcarRotina(h, data, qtd) {
    const reg = regDoDia(h, data), falta = Number(h.meta_quantidade || 1) - (reg ? Number(reg.valor) || 0 : 0);
    delete FLAGS.missaoMarcou; saveFlags();
    if (h.fonte_auto || (qtd === undefined ? diaFeito(h, data) : !qtd)) return () => {};
    if (h.tipo !== 'quantidade' && reg) dbDelete('habito_registros', reg.id); // registro zerado: marcarHabito o apagaria em vez de marcar
    const soma = qtd === undefined ? falta : qtd; marcarHabito(h, soma, data);
    FLAGS.missaoMarcou = { data, id: h.id, soma, criou: !reg }; saveFlags();
    return () => desmarcarRotina(h, data);
  }
  /* tira só o que o fechamento acrescentou: o que veio antes ou depois dele fica */
  function desmarcarRotina(h, data) {
    const m = FLAGS.missaoMarcou, meu = m && m.data === data && m.id === h.id, reg = regDoDia(h, data);
    if (meu) { delete FLAGS.missaoMarcou; saveFlags(); }
    if (h.fonte_auto || !reg) return;
    if (h.tipo !== 'quantidade') { if (diaFeito(h, data)) marcarHabito(h, undefined, data); return; }
    if (!meu) return;
    const resto = Math.max(0, Math.round((Number(reg.valor) - m.soma) * 1e6) / 1e6);
    if (!resto && m.criou) dbDelete('habito_registros', reg.id); else dbPatch('habito_registros', reg.id, { valor: resto });
  }
  const semAviso = f => { _mudo = true; try { return f(); } finally { _mudo = false; } };

  function fecharFeita(data) {
    const m = ler(data); if (!m || !m.item) return;
    if (m.tipo === 'tarefa' && !m.item.concluida) {
      concluirTarefa(m.id); // já mostra o aviso com Desfazer
      if (data !== spHoje()) { dbPatch('tarefas', m.id, { concluida_em: new Date(data + 'T23:59:00-03:00').toISOString() }); marcarCompleta(data); } // feita ontem conta ontem
      redesenhar(); return;
    }
    const volta = [guardar('dias', data, CAMPOS)];
    if (m.tipo === 'rotina') volta.push(marcarRotina(m.item, data));
    marcarCompleta(data); redesenhar();
    toast('Missão cumprida.' + (m.tipo === 'rotina' && m.item.fonte_auto && !diaFeito(m.item, data) ? ' A rotina é automática: ela se marca quando você registrar a atividade.' : ''), { icone: ic('circle-check'), undo: desfazer(volta) });
  }
  function fecharMinima(data, qtd) {
    const m = ler(data); if (!m || !m.item) return;
    const volta = [guardar('dias', data, CAMPOS)]; let txt = 'Versão mínima registrada. O dia conta como cumprido.';
    gravarDia(data, { missao_resultado: 'minima', missao_motivo: null });
    if (m.tipo === 'rotina') { const f = semAviso(() => marcarRotina(m.item, data, m.item.tipo === 'quantidade' ? qtd || 0 : undefined)); volta.push(() => semAviso(f)); }
    else if (aberta(m.item)) {
      const d = addDias(data, 1); volta.push(...moverPelaResposta(m, data, d));
      txt += ' A tarefa continua aberta, para ' + relData(d) + '.';
    }
    redesenhar(); toast(txt, { icone: ic('circle-half-stroke'), undo: desfazer(volta), desfaz: m.tipo === 'tarefa' ? 'Desfazer tira a resposta e devolve a data.' : '', ms: 5000 });
  }
  /* a resposta empurra a tarefa para outro dia; fica anotado para "Mudar resposta" devolver a data */
  function moverPelaResposta(m, data, para, patch, amanha) {
    const p = { ...patch, ...recMover(m.item, para) }, a = antesLer(data);
    const volta = [guardar('tarefas', m.id, Object.keys(p)), antesGravar(data, { ...(a && a.id === m.id ? a : { id: m.id, de: m.item.vencimento || null }), para, volta: m.item.vencimento || null, amanha: !!amanha })];
    dbPatch('tarefas', m.id, p); return volta;
  }
  function devolverDaResposta(m, data) {
    const a = antesLer(data); if (!a || a.id !== m.id || !a.para) return;
    const { para, volta, amanha, ...resto } = a, d = linhaDe(para);
    if (amanha && d && d.missao_id === m.id && !d.missao_resultado) gravarDia(para, { missao_tipo: null, missao_id: null });
    if (aberta(m.item) && m.item.vencimento === para) dbPatch('tarefas', m.id, recMover(m.item, volta)); // remarcada depois disso: fica como está
    antesGravar(data, resto);
  }
  function mudarResposta(data) {
    const m = ler(data); if (!m) return;
    if (m.resultado === 'completa' && m.tipo === 'tarefa' && m.item && m.item.concluida) reabrirTarefa(m.id); // a próxima da série, se intocada, sai junto
    else {
      if (m.tipo === 'tarefa' && m.item) {
        if (m.motivo === 'sentido' && m.item.abandonada) dbPatch('tarefas', m.id, { abandonada: false });
        devolverDaResposta(m, data);
      }
      if (m.tipo === 'rotina' && m.item && m.resultado !== 'nao_feita') semAviso(() => desmarcarRotina(m.item, data));
      delete FLAGS.missaoAntes; saveFlags(); gravarDia(data, { missao_resultado: null, missao_motivo: null });
    }
    redesenhar();
  }

  /* ---------- modais ---------- */
  const cab = t => '<div class="bx-h"><div class="h2">' + t + '</div><button class="iconbtn" data-act="m-close" aria-label="Fechar">' + ic('xmark') + '</button></div>';
  const erroMs = '<p class="ms-err" role="alert" hidden></p>';
  function falhar(box, msg, campo) { const e = box.querySelector('.ms-err'); e.textContent = msg; e.hidden = false; const c = box.querySelector(campo); if (c) c.focus(); }
  const campoHora = (v, r) => '<div class="field"><label for="ms-hora">' + (r || 'Hora') + '</label><input type="time" class="input" id="ms-hora" value="' + esc(fmtHora(v)) + '"></div>';
  const campoMin = v => '<div class="field"><label for="ms-min">Versão mínima</label><input class="input" id="ms-min" autocomplete="off" value="' + esc(v || '') + '" placeholder="ex.: abrir o arquivo e escrever uma linha">'
    + '<span class="ms-dica">O menor passo que ainda conta num dia ruim.</span></div>';
  const valor = (box, s) => { const e = box.querySelector(s); return e ? e.value.trim() : ''; };

  /* ---- escolha: serve ao cartão e ao Planejar o dia (que só grava no fim) ---- */
  let E = null;      // escolha aberta: {plano, passo, sel, voltar}
  let _plano = null; // escolhida dentro do Planejar, ainda não gravada
  const boxE = () => E && (E.plano ? $('#plan-box') : $('#ms-box'));
  const minhasDe = m => ({ tarefas: T('tarefas').filter(t => aberta(t) && MetasCalc.metaIdDe(t, projetoPorId) === m.id), rotinas: T('habitos').filter(h => h.ativo !== false && h.meta_id === m.id) });
  const semNada = m => { const x = minhasDe(m); return !x.tarefas.length && !x.rotinas.length; };
  const candidatas = () => MetasCalc.candidatasMissao({ metasChave: metasChaveAgora(), tarefas: T('tarefas'), habitos: T('habitos'), registros: T('habito_registros'), hoje: spHoje(), projetoPorId, esforcoDe: id => esforcoMeta(id) });
  function opcaoHTML(tipo, id, marca) {
    const x = itemDe(tipo, id); if (!x) return ''; const m = metaDoItem(tipo, x);
    const sub = [tipo === 'rotina' ? 'Rotina' : x.vencimento ? ucfirst(relData(x.vencimento)) : 'Sem data', x.hora ? fmtHora(x.hora) : '', m ? esc(m.nome) : ''].filter(Boolean).join(' · ');
    return '<button type="button" class="ms-op" data-act="ms-pegar" data-tipo="' + tipo + '" data-id="' + id + '">' + ic(tipo === 'rotina' ? 'repeat' : 'circle-check')
      + '<span><b>' + esc(nomeDe(tipo, x)) + '</b><small>' + (marca ? '<em>' + marca + '</em> · ' : '') + sub + '</small></span></button>';
  }
  function desenharEscolha() {
    const box = boxE(); if (!box) return;
    const metas = metasChaveAgora(), at = Missao.hoje(), atual = at && at.item && podeSer(at.tipo, at.item) ? at : null;
    const pe = (extra, ok) => '<div class="bx-foot"><button class="btn ghost" data-act="m-close">Cancelar</button>' + (extra || '') + (ok || '') + '</div>';
    if (E.passo === 'devolver') {
      const v = E.volta;
      box.classList.add('ms-m'); box.innerHTML = cab(ic('shuffle') + ' ' + (E.plano ? passo('missao') : '') + 'Trocar a missão') + '<p class="ms-nome">' + esc(v.t.titulo) + '</p>'
        + '<p class="ms-p">Ela veio para hoje porque era a missão. Agora ela ' + voltaTxt(v) + '?</p>'
        + '<div class="bx-foot"><button type="button" class="btn" data-act="ms-devolver" data-v="fica">Deixar para hoje</button><button type="button" class="btn primary" data-act="ms-devolver" data-v="volta">' + ic('rotate-left') + (v.de ? ' Voltar para ' + dataTxt(v.de) : ' Voltar a ficar sem data') + '</button></div>';
      return;
    }
    const pular = E.plano ? '<button class="btn" data-act="ms-pular">Pular</button>' : '';
    const voltar = '<button class="btn" data-act="ms-voltar">' + ic('arrow-left') + ' Voltar</button>';
    const tit = ic('crosshairs') + ' ' + (E.plano ? passo('missao') : '');
    let h = '';
    if (E.passo === 'lista') {
      const cs = candidatas().filter(c => !atual || c.id !== atual.id), vazias = metas.filter(semNada);
      h = cab(tit + 'Missão do dia') + '<p class="ms-p">Qual tarefa ou rotina decide o dia de hoje?</p>'
        + (at && at.resultado ? '<p class="ms-p">A missão de hoje já tem resposta. Escolher outra troca esse registro.</p>' : '')
        + '<div class="ms-ops">' + (atual ? opcaoHTML(atual.tipo, atual.id, 'Missão atual') : '') + cs.map(c => opcaoHTML(c.tipo, c.id)).join('') + '</div>'
        + (!atual && !cs.length ? '<p class="ms-p">Nada pendente ligado às metas-chave do trimestre.</p>' : '')
        + vazias.map(m => '<button type="button" class="ms-op ms-novo" data-act="ms-novo" data-id="' + m.id + '">' + ic('plus') + '<span><b>Escrever o próximo passo</b><small>' + esc(m.nome) + ' ainda não tem nada ligado</small></span></button>').join('')
        + (metas.some(m => !semNada(m)) ? '<button type="button" class="btn ms-larga" data-act="ms-buscar">' + ic('magnifying-glass') + ' Escolher outra tarefa</button>' : '')
        + pe(pular);
    } else if (E.passo === 'busca') {
      h = cab(tit + 'Escolher outra') + '<div class="field"><label for="ms-q">Buscar nas metas-chave</label><input class="input" id="ms-q" data-inp="ms-q" autocomplete="off" placeholder="nome da tarefa ou rotina"></div><div class="ms-ops" id="ms-achados"></div>' + pe(voltar);
    } else if (E.passo === 'novo') {
      const m = byId('metas', E.meta);
      h = cab(tit + 'Próximo passo') + '<p class="ms-p">Qual é a próxima ação concreta para <b>' + esc(m ? m.nome : '') + '</b>?</p><form data-sub="ms-novo-ok">'
        + '<div class="field"><label for="ms-tit">Próximo passo</label><input class="input" id="ms-tit" autocomplete="off" placeholder="ex.: ligar para marcar a consulta"></div>' + erroMs + pe(E.direto ? '' : voltar, '<button class="btn primary" type="submit">' + (E.direto ? 'Criar tarefa' : 'Continuar') + '</button>') + '</form>';
    } else {
      const s = E.sel, x = s.novo || itemDe(s.tipo, s.id); if (!x) { E.passo = 'lista'; return desenharEscolha(); }
      const prox = minParaHM(Math.min(23, Math.floor(spAgoraMin() / 60) + 1) * 60);
      h = cab(tit + 'Missão do dia') + '<p class="ms-nome">' + esc(s.novo ? s.novo.titulo : nomeDe(s.tipo, x)) + '</p><form data-sub="ms-ok">'
        + (E.tudo || !x.hora ? campoHora(x.hora || prox, 'Hora de começar') : '') + (E.tudo || !x.versao_minima ? campoMin(x.versao_minima) : '')
        + (s.tipo === 'rotina' ? '<p class="ms-dica">Ficam guardadas na rotina e valem para os próximos dias.</p>' : '') + erroMs
        + pe(voltar, '<button class="btn primary" type="submit">' + ic('check') + (E.plano ? ' Continuar' : ' Definir missão') + '</button>') + '</form>';
    }
    box.classList.add('ms-m'); box.innerHTML = h;
    if (E.passo === 'busca') desenharAchados('');
    const foco = box.querySelector('#ms-q,#ms-tit'); if (foco) foco.focus();
  }
  function desenharAchados(q) {
    const c = $('#ms-achados'); if (!c) return; const n = norm(q).trim(), out = [];
    for (const m of metasChaveAgora()) { const x = minhasDe(m);
      for (const t of x.tarefas) if (norm(t.titulo).includes(n)) out.push(['tarefa', t.id, t.vencimento || '9999']);
      for (const h of x.rotinas) if (norm(h.nome).includes(n)) out.push(['rotina', h.id, '0']); }
    const vis = ordenar(out, o => o[2]).slice(0, 30);
    c.innerHTML = vis.map(o => opcaoHTML(o[0], o[1])).join('') + (vis.length ? '' : '<p class="ms-p">Nada encontrado nas metas-chave.</p>') + (out.length > 30 ? '<p class="ms-dica">Mostrando 30 de ' + out.length + '. Escreva parte do nome para achar as outras.</p>' : '');
  }
  function criarPasso(titulo, metaId, base, venc) {
    const m = byId('metas', metaId);
    return dbUpsert('tarefas', { titulo, descricao: null, area_id: (base && base.area_id) || (m && m.area_id) || null, projeto_id: (base && base.projeto_id) || null, secao_id: null, meta_id: metaId || null,
      vencimento: venc || null, hora: null, prioridade: 4, estimativa_min: 5, recorrencia: null, subtarefas: [], etiquetas: [], comentarios: [], links: [], ordem: Date.now() % 100000,
      origem: null, abandonada: false, concluida: false, concluida_em: null, bloco_id: null });
  }
  /* grava a escolha; tarefa nova só passa a existir aqui */
  function aplicar(s) {
    if (!s.novo) return definir(s.tipo, s.id, s);
    const t = criarPasso(s.novo.titulo, s.novo.meta_id, null, null), f = definir('tarefa', t.id, s);
    return () => { if (f) f(); dbDelete('tarefas', t.id); };
  }
  function escolhido(s) {
    const v = s.fica === undefined && anteriorVolta(s.novo ? null : s.id);
    if (v) { E.passo = 'devolver'; E.final = s; E.volta = v; desenharEscolha(); return; }
    if (E.plano) { _plano = s; E = null; planejarProjetos(); return; }
    closeModal(); const f = aplicar(s); redesenhar();
    if (f) toast('Missão do dia definida.', { icone: ic('crosshairs'), undo: desfazer([f]), desfaz: 'Desfazer devolve a missão e as datas de antes.', ms: 5000 });
  }
  act('ms-devolver', el => escolhido({ ...E.final, fica: el.dataset.v === 'fica' }));
  function pegar(tipo, id) {
    const x = itemDe(tipo, id); if (!x) return;
    if (x.hora && x.versao_minima && !E.tudo) return escolhido({ tipo, id });
    E.sel = { tipo, id }; E.passo = 'detalhe'; desenharEscolha();
  }
  act('ms-escolher', () => escolher());
  act('ms-pegar', el => { E.tudo = false; pegar(el.dataset.tipo, el.dataset.id); });
  act('ms-buscar', () => { E.passo = 'busca'; desenharEscolha(); });
  act('ms-q', el => desenharAchados(el.value));
  act('ms-voltar', () => { E.passo = 'lista'; E.tudo = false; desenharEscolha(); });
  act('ms-novo', el => { E.meta = el.dataset.id; E.passo = 'novo'; desenharEscolha(); });
  act('ms-novo-meta', el => { E = { passo: 'novo', meta: el.dataset.id, direto: true }; abrirE(); });
  act('ms-novo-ok', f => {
    const titulo = valor(f, '#ms-tit'); if (!titulo) return falhar(f, 'Escreva o próximo passo.', '#ms-tit');
    if (!E.direto) { E.sel = { tipo: 'tarefa', novo: { titulo, meta_id: E.meta } }; E.passo = 'detalhe'; return desenharEscolha(); }
    const t = criarPasso(titulo, E.meta, null, null); closeModal(); redesenhar();
    toast('Próximo passo criado.', { icone: ic('circle-check'), undo: desfazer([() => dbDelete('tarefas', t.id)]) });
  });
  act('ms-ok', f => {
    const s = { ...E.sel }, x = s.novo || itemDe(s.tipo, s.id) || {};
    s.hora = f.querySelector('#ms-hora') ? valor(f, '#ms-hora') : x.hora; s.versao_minima = f.querySelector('#ms-min') ? valor(f, '#ms-min') : x.versao_minima;
    if (!s.hora) return falhar(f, 'Escolha a hora de começar.', '#ms-hora');
    if (!s.versao_minima) return falhar(f, 'Escreva a versão mínima.', '#ms-min');
    escolhido(s);
  });
  const abrirE = () => modal('<div id="ms-box"></div>', { fixo: true, onMount: () => desenharEscolha(), onClose: () => { E = null; } });
  function escolher(idPreferido) {
    if (!metasChaveAgora().length) {
      modal('<div class="ms-m">' + cab(ic('crosshairs') + ' Missão do dia') + '<p class="ms-p">A missão vem de uma meta-chave, e este trimestre ainda não tem nenhuma.</p><div class="bx-foot"><button class="btn ghost" data-act="m-close">Agora não</button><button class="btn primary" data-act="nav-close" data-r="metas">' + ic('bullseye') + ' Ir para Metas</button></div></div>');
      return;
    }
    E = { passo: 'lista' };
    if (idPreferido) {
      const tipo = ['tarefa', 'rotina'].find(k => podeSer(k, itemDe(k, idPreferido)));
      if (tipo) E = { passo: 'detalhe', sel: { tipo, id: idPreferido }, tudo: true };
      else toast('Só uma tarefa aberta ou rotina ativa ligada a uma meta-chave pode ser a missão.', { icone: ic('circle-info') });
    }
    abrirE();
  }

  /* ---- Planejar o dia: atrasadas, missão, projetos ---- */
  const temEtapa = () => { const m = Missao.hoje(); return metasChaveAgora().length > 0 && !(m && m.resultado); };
  function passo(qual) {
    const A = window._planAtr, es = [A && A.lista && A.lista.length && 'atrasadas', temEtapa() && 'missao', 'projetos'].filter(Boolean);
    return es.length > 1 ? (es.indexOf(qual) + 1) + '/' + es.length + ' · ' : '';
  }
  function planejar() {
    if (!temEtapa()) { planejarProjetos(); return; }
    E = { plano: true, passo: 'lista' };
    if ($('#plan-box')) desenharEscolha(); else modal('<div id="plan-box"></div>', { fixo: true, onMount: () => desenharEscolha() });
  }
  act('ms-pular', () => { _plano = null; E = null; planejarProjetos(); });
  act('ms-plan-voltar', () => planejar());
  function planoAvisoHTML() { // a escolhida agora ou, se pulou a etapa, a que já estava definida
    if (!temEtapa()) return '';
    const at = _plano || Missao.hoje() || {}, x = at.novo || itemDe(at.tipo, at.id), nome = x && (at.novo ? x.titulo : nomeDe(at.tipo, x));
    return '<div class="banner acc ms-pl">' + ic('crosshairs') + '<span class="bn-t">' + (nome ? 'Missão: ' + esc(nome) : 'Dia sem missão, por enquanto.') + '</span><button class="btn small ghost" data-act="ms-plan-voltar">' + (nome ? 'trocar' : 'escolher') + '</button></div>';
  }
  const aplicarPlano = () => { const s = _plano; _plano = null; return s ? aplicar(s) : null; };
  /* dia sem nenhuma tarefa além da missão: não há projetos a escolher */
  function concluirSoMissao() {
    if (!_plano) return false;
    const h = spHoje(), volta = [guardar('dias', h, ['planejado'])], f = aplicarPlano(); if (f) volta.push(f);
    gravarDia(h, { planejado: true }); closeModal(true); render();
    toast('Dia planejado com a missão.', { icone: ic('crosshairs'), undo: desfazer(volta), desfaz: 'Desfazer tira a missão e o planejamento.', ms: 5000 });
    return true;
  }

  /* ---- fechar: hoje pela faixa das 19h, ontem uma única vez ---- */
  function perguntar(data) {
    const m = ler(data); if (!m || !m.item) return; const ontem = data !== spHoje();
    modal('<div class="ms-m">' + cab(ic('crosshairs') + (ontem ? ' A missão de ontem' : ' Fechar a missão')) + '<p class="ms-nome">' + esc(nomeDe(m.tipo, m.item)) + '</p>'
      + (m.item.versao_minima ? '<p class="ms-p">Versão mínima: ' + esc(m.item.versao_minima) + '</p>' : '') + '<p class="ms-p">Como foi?</p>' + botoesHTML(data)
      + '<div class="bx-foot"><button class="btn ghost" data-act="m-close">' + (ontem ? 'Deixar em branco' : 'Depois') + '</button></div></div>');
  }
  const botoesHTML = data => '<div class="ms-bt"><button class="btn primary" data-act="ms-feita" data-d="' + data + '">' + ic('check') + ' Feita</button><button class="btn" data-act="ms-minima" data-d="' + data + '">' + ic('circle-half-stroke') + ' Fiz a mínima</button><button class="btn" data-act="ms-nao" data-d="' + data + '">' + ic('xmark') + ' Não deu</button></div>';
  const doModal = el => { if (el.closest('.overlay')) closeModal(); };
  act('ms-feita', el => { doModal(el); fecharFeita(el.dataset.d); });
  act('ms-minima', el => {
    const data = el.dataset.d, m = ler(data); doModal(el); if (!m || !m.item) return;
    if (m.tipo !== 'rotina' || m.item.tipo !== 'quantidade' || m.item.fonte_auto) return fecharMinima(data);
    const h = m.item, reg = regDoDia(h, data), un = h.unidade ? ' ' + esc(h.unidade) : '';
    modal('<div class="ms-m">' + cab(ic('circle-half-stroke') + ' Fiz a mínima') + '<p class="ms-nome">' + esc(h.nome) + '</p>'
      + (reg && Number(reg.valor) ? '<p class="ms-p">Já registrado no dia: ' + fmtNum(reg.valor, 2) + un + '. O que você escrever soma a isso.</p>' : '')
      + '<form data-sub="ms-minima-ok" data-d="' + data + '" novalidate><div class="field"><label for="ms-qtd">Quanto foi feito' + (h.unidade ? ', em ' + esc(h.unidade) : '') + '? (opcional)</label><input type="number" class="input" id="ms-qtd" inputmode="decimal" min="0" step="any" autocomplete="off">'
      + '<span class="ms-dica">Em branco, o dia conta como cumprido na versão mínima e nenhuma quantidade é registrada.</span></div>' + erroMs
      + '<div class="bx-foot"><button type="button" class="btn ghost" data-act="m-close">Cancelar</button><button class="btn primary" type="submit">Registrar mínima</button></div></form></div>');
  });
  act('ms-minima-ok', f => {
    const c = f.querySelector('#ms-qtd'), q = Number(c.value);
    if (c.validity.badInput || !(q >= 0)) return falhar(f, 'Escreva um número a partir de zero ou deixe em branco.', '#ms-qtd');
    closeModal(); fecharMinima(f.dataset.d, q);
  });
  act('ms-mudar', () => mudarResposta(spHoje()));
  act('ms-fechar', () => perguntar(spHoje()));

  let R = null; // resposta ao "não deu": {data, m, motivo, feito}
  act('ms-nao', el => {
    doModal(el); const m = ler(el.dataset.d); if (!m || !m.item) return;
    const r = { data: el.dataset.d, m };
    modal('<div id="ms-nao" class="ms-m">' + cab('O que faltou?') + '<p class="ms-nome">' + esc(nomeDe(m.tipo, m.item)) + '</p><div class="ms-ops">'
      + Object.entries(MOTIVO).map(([k, [i, t]]) => '<button type="button" class="ms-op" data-act="ms-motivo" data-k="' + k + '">' + ic(i) + '<span><b>' + t + '</b></span></button>').join('') + '</div></div>',
      { onClose: () => { if (R === r) R = null; if (r.motivo && !r.feito) toast('Registrado: ' + MOTIVO[r.motivo][1].toLowerCase() + '.', { icone: ic('circle-info'), undo: desfazer([r.volta]) }); } });
    R = r;
  });
  const amanha = () => addDias(spHoje(), 1);
  /* próximo dia em que o item cabe: a rotina pode não ser ativa amanhã */
  function proximoDia(m) { let d = amanha(); if (m.tipo === 'rotina') for (let i = 0; i < 7 && !diaAtivo(m.item, d); i++) d = addDias(d, 1); return d; }
  act('ms-motivo', el => {
    const r = R; if (!r) return; const m = r.m, k = r.motivo = el.dataset.k;
    r.volta = guardar('dias', r.data, CAMPOS); gravarDia(r.data, { missao_resultado: 'nao_feita', missao_motivo: k }); redesenhar();
    const d = r.dia = proximoDia(m), quando = relData(d), outra = linhaDe(d), naoVira = porQueNaoVira(m, d);
    const nota = '<p class="ms-dica">' + (naoVira ? naoVira + ' Ela é só remarcada para ' + quando + '.' : outra && outra.missao_id !== m.id ? 'A missão de ' + quando + ' já está escolhida e não muda.' : 'Fica como a missão de ' + quando + '; dá para trocar ao planejar o dia.') + (m.tipo === 'rotina' ? ' A nova hora vale para a rotina também nos outros dias.' : '') + '</p>';
    const pe = ok => erroMs + '<div class="bx-foot"><button type="button" class="btn ghost" data-act="m-close">Agora não</button><button class="btn primary" type="submit">' + ok + '</button></div></form>';
    const h = k === 'tempo' ? '<p class="ms-p">Que tal ' + quando + ', na primeira hora, só com a versão mínima?</p><form data-sub="ms-remarcar">' + campoHora(minParaHM(cfgAgendaJanela().ini)) + campoMin(m.item.versao_minima) + nota + pe('Marcar para ' + quando)
      : k === 'energia' ? '<p class="ms-p">Em que horário você costuma ter mais energia? Vale para ' + quando + '.</p><form data-sub="ms-remarcar">' + campoHora('', 'Novo horário') + nota + pe('Marcar para ' + quando)
      : k === 'clareza' ? '<p class="ms-p">Escreva só o próximo passo. Ele vira uma tarefa para amanhã' + (m.meta ? ', ligada a <b>' + esc(m.meta.nome) + '</b>' : '') + '.</p><form data-sub="ms-passo"><div class="field"><label for="ms-tit">Próximo passo</label><input class="input" id="ms-tit" autocomplete="off" placeholder="ex.: pedir o modelo do contrato"></div>' + pe('Criar tarefa')
      : '<p class="ms-p">O que fazer com isso?</p><div class="ms-ops">' + (m.tipo === 'tarefa' ? '<button type="button" class="ms-op" data-act="ms-abandonar">' + ic('box-archive') + '<span><b>Abandonar a tarefa</b><small>Sai das listas e fica no histórico</small></span></button>' : '')
        + (m.meta ? '<button type="button" class="ms-op" data-act="ms-rever">' + ic('bullseye') + '<span><b>Rever a meta</b><small>Anota ' + esc(m.meta.nome) + ' para a próxima revisão</small></span></button>' : '') + '</div><div class="bx-foot"><button type="button" class="btn ghost" data-act="m-close">Agora não</button></div>';
    $('#ms-nao').innerHTML = cab(MOTIVO[k][1]) + h;
  });
  /* a missão de outro dia segue a mesma regra da de hoje: item ligado a uma meta que será meta-chave naquele dia */
  const porQueNaoVira = (m, d) => podeSer(m.tipo, itemDe(m.tipo, m.id), d) ? ''
    : 'Não vira a missão de ' + relData(d) + ': ' + (m.meta ? 'a meta ' + esc(m.meta.nome) + ' não é meta-chave nesse dia.' : 'não está ligada a uma meta.');
  function responder(volta, txt, icone, desfaz) { R.feito = true; closeModal(); redesenhar(); toast(txt, { icone: ic(icone), undo: desfazer(volta), desfaz: desfaz || '', ms: 6000 }); }
  act('ms-remarcar', f => {
    const { m, motivo, dia: d, data } = R, hora = valor(f, '#ms-hora'), vm = valor(f, '#ms-min');
    if (!hora) return falhar(f, 'Escolha o horário.', '#ms-hora');
    if (motivo === 'tempo' && !vm) return falhar(f, 'Escreva a versão mínima.', '#ms-min');
    const patch = { hora }; if (vm) patch.versao_minima = vm;
    const naoVira = porQueNaoVira(m, d), vira = !naoVira && !linhaDe(d);
    let volta;
    if (m.tipo === 'tarefa') {
      const de = (antesLer(data) || {}).id === m.id ? antesLer(data).de : m.item.vencimento || null;
      volta = moverPelaResposta(m, data, d, patch, vira); if (vira) volta.push(antesGravar(d, { id: m.id, de }));
    } else { volta = [guardar(TAB[m.tipo], m.id, Object.keys(patch))]; dbPatch(TAB[m.tipo], m.id, patch); }
    if (vira) { volta.push(guardar('dias', d, CAMPOS)); gravarDia(d, { missao_tipo: m.tipo, missao_id: m.id, missao_resultado: null, missao_motivo: null }); }
    responder(volta, 'Marcada para ' + relData(d) + ' às ' + fmtHora(hora) + '.' + (naoVira ? ' ' + naoVira : ''), 'calendar-check', 'Desfazer devolve a data e a hora. A resposta fica.');
  });
  act('ms-passo', f => {
    const titulo = valor(f, '#ms-tit'); if (!titulo) return falhar(f, 'Escreva o próximo passo.', '#ms-tit');
    const t = criarPasso(titulo, R.m.meta && R.m.meta.id, R.m.item, amanha());
    responder([() => dbDelete('tarefas', t.id)], 'Próximo passo criado para amanhã.', 'circle-check');
  });
  act('ms-abandonar', () => { const v = guardar('tarefas', R.m.id, ['abandonada']); dbPatch('tarefas', R.m.id, { abandonada: true }); responder([v], 'Tarefa abandonada. Abandonar também é decidir.', 'box-archive', 'Desfazer traz a tarefa de volta. A resposta fica.'); });
  act('ms-rever', () => {
    const x = { meta_id: R.m.meta.id, data: R.data }, lista = () => { const l = getCfg('metas_para_revisao', []); return Array.isArray(l) ? l : []; };
    const igual = y => y.meta_id === x.meta_id && y.data === x.data, ja = lista().some(igual);
    if (!ja) setCfg('metas_para_revisao', [...lista(), x]);
    responder([() => { if (!ja) setCfg('metas_para_revisao', lista().filter(y => !igual(y))); }], 'Meta anotada para a revisão.', 'bullseye');
  });

  /* O dia virou sem resposta: pergunta uma vez, só no dia seguinte. Quem já perguntou fica em configuracoes,
     para o outro aparelho não repetir; por isso espera a primeira leitura da nuvem. */
  let _espera = null, _tentativas = 0;
  function perguntarOntem() {
    clearTimeout(_espera); _espera = null;
    const r = rotaAtual(); if (r.nome !== 'hoje' || r.params[0] === 'semana') return;
    const o = addDias(spHoje(), -1), m = ler(o);
    if (!m || !m.item || m.resultado || String(getCfg('missao_perguntada', '')) >= o) return;
    const A = (window.LifeOSAuth || {}).state || {}, lendo = CFG.url && navigator.onLine && (!A.ready || A.user) && !S.lastPull && !S.syncErr && _tentativas < 15;
    if (lendo || TelaEstado.carregando || _modals.length || $('#gaveta')) { _tentativas++; _espera = setTimeout(perguntarOntem, 1000); return; }
    setCfg('missao_perguntada', o); perguntar(o);
  }

  /* ---------- tela ---------- */
  function trimestreHTML() {
    const h = spHoje(), ano = Number(h.slice(0, 4)), tri = MetasCalc.trimestreDe(h), frase = temporada(ano)[tri];
    return '<div class="ms-tri"><b>' + tri + 'º trimestre de ' + ano + '</b><span>Semana ' + MetasCalc.semanaDoTrimestre(h) + ' de ' + MetasCalc.semanaDoTrimestre(MetasCalc.limitesTrimestre(ano, tri).fim) + '</span>' + (frase ? '<p>' + esc(frase) + '</p>' : '') + '</div>';
  }
  function metaHTML(m) {
    const p = metaProgresso(m), un = m.unidade ? ' ' + esc(m.unidade) : '', pct = p.semDados ? 0 : Math.round(p.pct * 100);
    const v = m.tipo === 'sim_nao' ? (p.passos.total ? p.passos.feitas + ' de ' + p.passos.total + (p.passos.total === 1 ? ' tarefa' : ' tarefas') : 'nenhuma tarefa ligada')
      : p.semDados ? metaSemDadosTxt(m, p) : fmtNum(p.atual, 1) + ' de ' + fmtNum(p.alvo, 1) + un;
    const ritmo = p.status === 'batida' ? 'batida' : metaRitmoTxt(m, p) || (p.status === 'risco' ? 'em risco' : p.status === 'vencida' ? 'prazo vencido' : '');
    return '<button type="button" class="ms-meta ' + p.status + '" data-act="nav" data-r="metas/ver/' + m.id + '"><span class="ms-mn">' + esc(m.nome) + '</span><span class="ms-mb"><i style="width:' + pct + '%"></i></span><span class="ms-mv">' + v + (ritmo ? ' · ' + ritmo : '') + '</span></button>'
      + (semNada(m) ? '<button type="button" class="btn ghost ms-px" data-act="ms-novo-meta" data-id="' + m.id + '">' + ic('plus') + ' Escrever o próximo passo</button>' : '');
  }
  function cartaoHTML() {
    const m = Missao.hoje(), h = spHoje(), wrap = (c, cls) => '<section class="ms-c' + (cls || '') + '" aria-label="Missão do dia"><h2>' + ic('crosshairs') + ' Missão do dia</h2>' + c + '</section>';
    const bt = (a, i, t, cls) => '<button class="btn ' + (cls || 'ghost') + '" data-act="' + a + '">' + ic(i) + ' ' + t + '</button>';
    if (!m) return wrap('<p class="ms-p">Qual tarefa ou rotina decide o dia de hoje?</p>' + bt('ms-escolher', 'crosshairs', 'Escolher a missão', 'ms-larga'));
    const res = { completa: ['circle-check', 'Missão cumprida.'], minima: ['circle-half-stroke', 'Cumprida na versão mínima.'], nao_feita: ['circle-info', 'Hoje não deu' + (MOTIVO[m.motivo] ? ': ' + MOTIVO[m.motivo][1].toLowerCase() : '') + '.'] }[m.resultado];
    const estado = res ? '<p class="ms-r">' + ic(res[0]) + ' ' + res[1] + '</p>' : '';
    if (!m.item) return wrap('<p class="ms-p">' + (m.tipo === 'rotina' ? 'A rotina' : 'A tarefa') + ' desta missão não está mais na lista.</p>' + estado + (res ? '' : bt('ms-escolher', 'crosshairs', 'Escolher outra', 'ms-larga')));
    const nome = esc(nomeDe(m.tipo, m.item)), sub = [m.item.hora ? fmtHora(m.item.hora) : '', m.tipo === 'rotina' ? 'Rotina' : '', m.meta ? esc(m.meta.nome) : ''].filter(Boolean).join(' · ');
    return wrap((m.tipo === 'tarefa' ? '<button type="button" class="ms-nome ms-abre" data-act="tt-abrir" data-id="' + m.id + '">' + nome + '</button>' : '<p class="ms-nome">' + nome + '</p>')
      + (sub ? '<p class="ms-p">' + sub + '</p>' : '') + (m.item.versao_minima ? '<p class="ms-p">Versão mínima: ' + esc(m.item.versao_minima) + '</p>' : '')
      + (res ? estado + bt('ms-mudar', 'rotate-left', 'Mudar resposta') : botoesHTML(h) + bt('ms-escolher', 'shuffle', 'Trocar a missão')), res ? ' fechada' : '');
  }
  function topoHTML() {
    const ms = metasChaveAgora().slice(0, 3);
    if (!ms.length) return '<button type="button" class="ms-convite" data-act="nav" data-r="metas">' + ic('bullseye') + '<span>Sem metas-chave neste trimestre. Criar a primeira</span></button>' + (Missao.hoje() ? '<div class="ms">' + cartaoHTML() + '</div>' : '');
    return '<div class="ms">' + trimestreHTML() + '<div class="ms-metas">' + ms.map(metaHTML).join('') + '</div>' + cartaoHTML() + '</div>';
  }
  ROTAS_COM_METAS.add('hoje'); // redesenha quando chegam os números de Finanças

  window.Missao = {
    hoje: () => ler(spHoje()), definir, escolher,
    voltaAoTrocar: () => { const v = anteriorVolta(null); return v ? voltaTxt(v) : ''; }, // '' se trocar a missão de hoje não mexe em data nenhuma
    ehMissao: t => { const d = t && linhaDe(spHoje()); return !!d && d.missao_tipo === 'tarefa' && d.missao_id === t.id; },
    ligadaAMetaChave: t => !!t && ehChave(metaDe(t)),
    daSemana: (ini, fim) => ordenar(T('dias').filter(d => d.missao_tipo && d.missao_id && d.data >= ini && d.data <= fim), d => d.data)
  };
  window.MissaoUI = {
    topoHTML, perguntarOntem, planejar, planoAvisoHTML, aplicarPlano, concluirSoMissao,
    passoPlano: passo,
    iniciarPlano: () => { _plano = null; },
    noPlano: t => !!_plano && _plano.tipo === 'tarefa' && _plano.id === t.id,
    pendente: () => { const m = Missao.hoje(); return !!m && !!m.item && !m.resultado; },
    marca: t => Missao.ehMissao(t) ? chipMeta('crosshairs', 'Missão do dia', 'var(--acc-txt)', 'Esta tarefa é a missão do dia', 'ms-mk') : ''
  };
})();
