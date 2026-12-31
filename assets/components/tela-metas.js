'use strict';
/* ============ TELA: METAS (Fase 3) ============
   #/metas (Trimestre), #/metas/ano/<ano>, #/metas/fila, #/metas/ver/<id>, #/metas/ligar.
   Regras: concluida = (status === 'batida') sempre; meta sem rotina, projeto nem tarefa (ou vínculo automático)
   não é ativada; no máximo 3 metas-chave por trimestre; a meta da tarefa é lida do projeto/frente, nunca copiada. */
const mtIco = n => '<i class="fa-solid fa-' + n + '" aria-hidden="true"></i>';
const mtN = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
const mtRedesenhar = () => render({ manterScroll: true, semFade: true });
const mtAviso = msg => toast(msg, { icone: mtIco('triangle-exclamation'), ms: 6000 });

/* Aplica várias mudanças de uma vez, com um único Desfazer que devolve só os campos mexidos.
   lista: [{ t: tabela, id, patch }] */
function mtAplicar(lista, msg) {
  const antes = [];
  for (const x of lista) {
    const linha = byId(x.t, x.id); if (!linha) continue;
    const patch = {}; for (const k of Object.keys(x.patch)) patch[k] = linha[k];
    antes.unshift({ t: x.t, id: x.id, patch });
    dbPatch(x.t, x.id, x.patch);
  }
  mtRedesenhar();
  if (msg) toast(msg, { icone: mtIco('circle-check'), ms: 8000, desfaz: antes.length > 1 ? 'Desfazer devolve os ' + antes.length + ' itens como estavam.' : '',
    undo: () => { mtDevolver(antes.filter(a => a.t === 'metas').map(a => a.id), () => { for (const a of antes) dbPatch(a.t, a.id, a.patch); }); mtRedesenhar(); } });
}
/* Desfazer que devolve metas: entre a mudança e o Desfazer outra pode ter ocupado a vaga. A meta volta, mas sem o
   trimestre que já tem 3, e a tela avisa. ids: as metas devolvidas; devolver: o que as põe de volta. */
const mtChaveEm = id => { const m = byId('metas', id); return m && metaAtiva(m) ? (m.trimestres_chave || []).map(Number).filter(t => MetasCalc.anoDaMeta(m)).map(t => MetasCalc.anoDaMeta(m) + '-' + t) : []; };
const mtChaves = k => { const [a, t] = k.split('-').map(Number); return MetasCalc.metasChave(T('metas'), MetasCalc.limitesTrimestre(a, t).ini); };
function mtDevolver(ids, devolver) {
  const tinha = new Map(ids.map(id => [id, mtChaveEm(id)])), perdeu = [];
  devolver();
  for (const id of ids) {
    const cheios = mtChaveEm(id).filter(k => !tinha.get(id).includes(k) && mtChaves(k).length > 3); if (!cheios.length) continue;
    const m = byId('metas', id), ts = cheios.map(k => Number(k.split('-')[1]));
    dbPatch('metas', id, { trimestres_chave: m.trimestres_chave.filter(t => !ts.includes(Number(t))) });
    perdeu.push('"' + esc(m.nome) + '" voltou sem o ' + ts.map(t => t + 'º').join(' e o ') + ' trimestre, que já tem 3 metas-chave.');
  }
  if (perdeu.length) mtAviso(perdeu.join(' '));
}

/* ---------- o que está ligado ---------- */
const mtVinculoAuto = m => m.tipo !== 'sim_nao' && !!m.vinculo_tipo && m.vinculo_tipo !== 'manual';
function mtLigados(id) {
  return { projetos: T('projetos').filter(p => p.meta_id === id && p.status !== 'arquivado'),
    rotinas: T('habitos').filter(h => h.meta_id === id && h.ativo !== false),
    tarefas: T('tarefas').filter(t => !t.abandonada && MetasCalc.metaIdDe(t, projetoPorId) === id) };
}
/* "tem algo ligado": a regra é fsTemLigacao, em fechamento-semana.js, uma só para todas as telas */
/* de onde viria a meta de uma tarefa sem meta própria neste projeto */
function mtHeranca(projetoId) {
  const p = byId('projetos', projetoId), pai = p && byId('projetos', p.pai_id);
  const de = p && p.meta_id ? p : pai && pai.meta_id ? pai : null, meta = de && byId('metas', de.meta_id);
  return meta ? { meta, de } : null;
}

/* ---------- opções e chips ---------- */
/* metas que podem receber vínculo: ativas e da fila, mais a atual (mesmo batida ou encerrada) */
function mtOpcoes(atual, vazio) {
  const rot = { fila: ' (na fila)', batida: ' (batida)', encerrada: ' (encerrada)' }, st = m => MetasCalc.statusDe(m);
  const ms = T('metas').filter(m => m.id === atual || st(m) === 'ativa' || st(m) === 'fila');
  return [{ v: '', t: vazio || '— sem meta —' }].concat(ordenar(ms, m => (st(m) === 'ativa' ? '0' : '1') + norm(m.nome)).map(m => ({ v: m.id, t: m.nome + (rot[st(m)] || '') })));
}
function mtOpcoesFiltro(f) {
  if (f.meta && f.meta !== '0' && !byId('metas', f.meta)) f.meta = ''; // meta excluída não deixa a lista vazia
  const usadas = new Set(T('tarefas').map(t => MetasCalc.metaIdDe(t, projetoPorId)));
  const ms = T('metas').filter(m => usadas.has(m.id) || m.id === f.meta || metaAtiva(m));
  return [['', 'Todas'], ['0', 'Sem meta']].concat(ordenar(ms, m => norm(m.nome)).map(m => [m.id, m.nome]));
}
const mtOptHTML = (ops, atual) => ops.map(o => '<option value="' + esc(o.v) + '"' + (String(o.v) === String(atual || '') ? ' selected' : '') + '>' + esc(o.t) + '</option>').join('');
/* chip com a meta da tarefa; completo (gaveta): diz também de onde ela veio */
function mtChipTarefa(t, completo) {
  const m = metaDe(t); if (!m) return '';
  const h = !t.meta_id && mtHeranca(t.projeto_id);
  return chipMeta('bullseye', esc(m.nome), 'var(--acc-txt)', 'Meta: ' + m.nome + (h ? ' (herdada de ' + h.de.nome + ')' : ''), 'cm-meta')
    + (completo && h ? '<span class="mt-her">herdada de ' + esc(h.de.nome) + '</span>' : '');
}

/* ---------- meta e versão mínima no formulário da tarefa ---------- */
function mtHerancaTxt(projetoId, propria) {
  const h = mtHeranca(projetoId);
  if (!h) return propria ? '' : 'Tarefa sem meta também vale: é manutenção.';
  return propria ? 'No lugar da herdada de ' + esc(h.de.nome) + ' (' + esc(h.meta.nome) + ').' : mtIco('bullseye') + ' ' + esc(h.meta.nome) + ', herdada de ' + esc(h.de.nome);
}
function mtCampoTarefaHTML(t) {
  return '<div class="field"><label for="td-meta">Meta</label><select class="select" id="td-meta" data-chg="mt-td-meta">'
    + mtOptHTML(mtOpcoes(t.meta_id, mtHeranca(t.projeto_id) ? '— a do projeto ou da frente —' : '— sem meta —'), t.meta_id) + '</select>'
    + '<span class="tiny muted" id="td-meta-her" role="status">' + mtHerancaTxt(t.projeto_id, t.meta_id) + '</span></div>'
    + '<div class="field"><label for="td-min">Versão mínima</label><input class="input" id="td-min" value="' + esc(t.versao_minima || '') + '" placeholder="ex.: escrever só o primeiro parágrafo"></div>';
}
function mtAtualizarHeranca() {
  const s = $('#td-meta'), h = $('#td-meta-her'); if (!s || !h) return;
  const pid = $('#td-proj').value || null;
  s.options[0].textContent = mtHeranca(pid) ? '— a do projeto ou da frente —' : '— sem meta —';
  h.innerHTML = mtHerancaTxt(pid, s.value);
}
act('mt-td-meta', () => mtAtualizarHeranca());
function mtLerCampoTarefa(t) {
  const v = $('#td-meta').value || null, h = mtHeranca($('#td-proj').value || null);
  // escolher a mesma meta do projeto é o mesmo que herdar: não vira cópia
  return { meta_id: v && v !== t.meta_id && h && h.meta.id === v ? null : v, versao_minima: $('#td-min').value.trim() || null };
}

/* ---------- metas-chave: no máximo 3 por trimestre ---------- */
/* m: a meta como vai ficar. Se algum trimestre já tem 3, pergunta qual sai; ok(lista) recebe as saídas. */
function mtVagaChave(m, ok, saem) {
  saem = saem || [];
  const ano = MetasCalc.anoDaMeta(m), tris = [...(m.trimestres_chave || [])].map(Number).sort();
  if (MetasCalc.statusDe(m) === 'ativa' && ano) for (const tri of tris) {
    const noTri = MetasCalc.metasChave(T('metas'), MetasCalc.limitesTrimestre(ano, tri).ini);
    const outras = noTri.filter(x => x.id !== m.id && !saem.some(s => s.id === x.id && s.tri === tri));
    if (outras.length < 3 || noTri.some(x => x.id === m.id)) continue;
    modal('<div class="bx-h"><div class="h2">Qual meta sai do ' + tri + 'º trimestre?</div><button class="iconbtn" data-act="m-close" aria-label="Fechar">' + mtIco('xmark') + '</button></div>'
      + '<p class="muted">São no máximo 3 metas-chave por trimestre. Para <b>' + esc(m.nome) + '</b> entrar, uma destas deixa de ser meta-chave. Ela continua ativa.</p>'
      + '<div class="mt-esc">' + outras.map(x => '<button type="button" class="btn" data-sai="' + x.id + '">' + mtIco('arrow-right-from-bracket') + ' <span>' + esc(x.nome) + '</span></button>').join('') + '</div>'
      + '<div class="bx-foot"><button class="btn ghost" data-act="m-close">Cancelar</button></div>',
      { onMount: ov => ov.addEventListener('click', e => { const b = e.target.closest('[data-sai]'); if (!b) return;
        closeModal(); mtVagaChave(m, ok, saem.concat({ id: b.dataset.sai, tri })); }) });
    return;
  }
  const por = new Map();
  for (const s of saem) por.set(s.id, (por.get(s.id) || []).concat(s.tri));
  ok([...por].map(([id, ts]) => ({ t: 'metas', id, patch: { trimestres_chave: (byId('metas', id).trimestres_chave || []).filter(x => !ts.includes(Number(x))) } })));
}
const mtSaiuTxt = saem => saem.length ? ' ' + saem.map(s => 'Saiu das metas-chave: ' + esc(byId('metas', s.id).nome) + '.').join(' ') : '';
const mtSemVinculoTxt = 'Uma meta só fica ativa quando tem um projeto, uma rotina ou uma tarefa que a faça andar.';

/* ---------- mudar a situação ---------- */
const MT_ST_MSG = { ativa: 'Meta ativada.', fila: 'Meta na fila.', batida: 'Meta batida!', encerrada: 'Meta encerrada. O histórico continua aqui.' };
function mtMudarStatus(id, status) {
  const m = byId('metas', id); if (!m) return;
  if (status === 'ativa' && !fsTemLigacao(m)) { mtModalSemLigacao(m); return; }
  const patch = { status, concluida: status === 'batida' };
  mtVagaChave({ ...m, ...patch }, saem => mtAplicar(saem.concat({ t: 'metas', id, patch }), MT_ST_MSG[status] + mtSaiuTxt(saem)));
}
act('mt-status', el => mtMudarStatus(el.dataset.id, el.dataset.st));
act('mt-reabrir', el => {
  const m = byId('metas', el.dataset.id); if (!m) return;
  if (fsTemLigacao(m)) { mtMudarStatus(m.id, 'ativa'); return; }
  mtAplicar([{ t: 'metas', id: m.id, patch: { status: 'fila', concluida: false } }], 'Reaberta na fila. ' + mtSemVinculoTxt);
});
function mtBotoesCriar(id) {
  return '<button class="btn" data-act="mt-novo-proj" data-id="' + id + '">' + mtIco('folder-plus') + ' Criar projeto</button>'
    + '<button class="btn" data-act="mt-nova-rotina" data-id="' + id + '">' + mtIco('repeat') + ' Criar rotina</button>'
    + '<button class="btn" data-act="mt-nova-tarefa" data-id="' + id + '">' + mtIco('circle-check') + ' Criar tarefa</button>'
    + '<button class="btn" data-act="mt-ligar-existente" data-id="' + id + '">' + mtIco('link') + ' Ligar existente</button>';
}
function mtModalSemLigacao(m) {
  modal('<div class="bx-h"><div class="h2">Falta ligar algo a esta meta</div><button class="iconbtn" data-act="m-close" aria-label="Fechar">' + mtIco('xmark') + '</button></div>'
    + '<p class="muted"><b>' + esc(m.nome) + '</b> continua na fila. ' + mtSemVinculoTxt + ' Crie ou ligue o primeiro e depois ative.</p>'
    + '<div class="mt-esc">' + mtBotoesCriar(m.id) + '</div>');
}

/* ---------- criar a partir da meta ---------- */
act('mt-novo-proj', el => {
  const m = byId('metas', el.dataset.id); if (!m) return; closeModal();
  projModal({ titulo: 'Novo projeto', vals: { tipo: optsFrentes().length > 1 ? 'projeto' : 'frente', meta_id: m.id, area_id: m.area_id, status: 'ativo' },
    onSave: v => { dbUpsert('projetos', v); mtRedesenhar(); toast('Projeto criado.', { icone: mtIco('folder') }); } });
});
act('mt-nova-rotina', el => { const m = byId('metas', el.dataset.id); if (!m) return; closeModal(); novaRotina({ meta_id: m.id, area_id: m.area_id }); });
act('mt-nova-tarefa', el => {
  const m = byId('metas', el.dataset.id), p = byId('projetos', el.dataset.proj); if (!m) return; closeModal();
  modal('<div class="bx-h"><div class="h2">' + mtIco('circle-check') + ' Nova tarefa</div><button class="iconbtn" data-act="m-close" aria-label="Fechar">' + mtIco('xmark') + '</button></div>'
    + '<p class="muted small" style="margin-top:0">Meta: <b>' + esc(m.nome) + '</b>' + (p ? '<br>Projeto: <b>' + esc(p.nome) + '</b>' : '') + '</p>'
    + quickAddHTML(p ? { projeto_id: p.id, ph: 'ex.: Pedir orçamento hoje d30 !missao' } : { meta_id: m.id, area_id: m.area_id, ph: 'ex.: Marcar consulta hoje 9h d30 !missao' })
    + '<p class="tiny muted" style="margin:10px 2px 0">Enter cria e deixa pronto para a próxima. <b>!missao</b> faz dela a missão de hoje; <b>&gt;nome da meta</b> liga a outra meta; <b>d30</b> é a duração em minutos.</p>'
    + '<div class="bx-foot"><button class="btn ghost" data-act="m-close">Fechar</button><button class="btn primary" data-act="qa-sub-modal">Criar tarefa</button></div>',
    { onMount: ov => setTimeout(() => { const i = ov.querySelector('.qa-inp'); if (i) i.focus(); }, 80) });
});

/* ---------- ligar o que já existe (projetos, rotinas e tarefas abertas) ---------- */
act('mt-ligar-existente', el => {
  const m = byId('metas', el.dataset.id); if (!m) return; closeModal();
  const sel = new Set(), nomeMeta = id => (byId('metas', id) || {}).nome;
  const itens = T('projetos').filter(p => p.status !== 'arquivado' && p.status !== 'concluido' && p.meta_id !== m.id)
    .map(p => ({ k: 'projetos:' + p.id, g: 'Projetos e frentes', n: p.nome, s: [p.tipo === 'projeto' ? 'projeto' : 'frente', p.pai_id && (byId('projetos', p.pai_id) || {}).nome].filter(Boolean).join(' de '), m: nomeMeta(p.meta_id) }))
    .concat(habitosAtivos().filter(h => h.meta_id !== m.id).map(h => ({ k: 'habitos:' + h.id, g: 'Rotinas', n: h.nome, s: areaNome(h.area_id), m: nomeMeta(h.meta_id) })))
    .concat(ordenar(T('tarefas').filter(t => aberta(t) && MetasCalc.metaIdDe(t, projetoPorId) !== m.id), ordLista)
      .map(t => ({ k: 'tarefas:' + t.id, g: 'Tarefas abertas', n: t.titulo, s: (byId('projetos', t.projeto_id) || {}).nome || areaNome(t.area_id), m: (metaDe(t) || {}).nome })));
  const MAX = 40;
  const listaHTML = q => {
    const ach = itens.filter(i => !q || norm(i.n + ' ' + i.s).includes(q)); let h = '';
    for (const g of ['Projetos e frentes', 'Rotinas', 'Tarefas abertas']) {
      const l = ach.filter(i => i.g === g); if (!l.length) continue;
      h += '<h3 class="mt-gh">' + g + ' <span>' + l.length + '</span></h3>' + l.slice(0, MAX).map(i => '<label class="mt-ck"><input type="checkbox" value="' + i.k + '"' + (sel.has(i.k) ? ' checked' : '') + '><span><b>' + esc(i.n) + '</b><small>'
        + esc([i.s, i.m ? 'hoje na meta ' + i.m : ''].filter(Boolean).join(' · ')) + '</small></span></label>').join('')
        + (l.length > MAX ? '<p class="tiny muted">Mostrando ' + MAX + ' de ' + l.length + '. Busque pelo nome para achar os outros.</p>' : '');
    }
    return h || '<p class="muted">Nada encontrado.</p>';
  };
  modal('<div class="bx-h"><div class="h2">Ligar a ' + esc(m.nome) + '</div><button class="iconbtn" data-act="m-close" aria-label="Fechar">' + mtIco('xmark') + '</button></div>'
    + '<input class="input" type="search" id="mt-lig-q" placeholder="Buscar projeto, rotina ou tarefa" aria-label="Buscar projeto, rotina ou tarefa">'
    + '<div class="mt-lig" id="mt-lig-l">' + listaHTML('') + '</div>'
    + '<div class="bx-foot"><button class="btn ghost" data-act="m-close">Cancelar</button><button class="btn primary" id="mt-lig-ok" disabled>Ligar</button></div>',
    { onMount: ov => {
      const bt = ov.querySelector('#mt-lig-ok');
      ov.querySelector('#mt-lig-q').addEventListener('input', e => { ov.querySelector('#mt-lig-l').innerHTML = listaHTML(norm(e.target.value).trim()); });
      ov.addEventListener('change', e => { if (e.target.type !== 'checkbox') return;
        if (e.target.checked) sel.add(e.target.value); else sel.delete(e.target.value);
        bt.disabled = !sel.size; bt.textContent = sel.size ? 'Ligar ' + sel.size : 'Ligar'; });
      bt.onclick = () => { closeModal(); mtLigar([...sel].map(k => k.split(':')), m); };
    } });
});
/* pares: [[tabela, id]]. Tarefa que já passa a herdar do projeto ligado junto não ganha cópia da meta. */
function mtLigar(pares, m) {
  const projs = new Set(pares.filter(p => p[0] === 'projetos').map(p => p[1]));
  const futuro = id => { const p = byId('projetos', id); return p && projs.has(id) ? { ...p, meta_id: m.id } : p; };
  const lista = pares.map(([t, id]) => {
    const herda = t === 'tarefas' && MetasCalc.metaIdDe({ ...byId(t, id), meta_id: null }, futuro) === m.id;
    return { t, id, patch: { meta_id: herda ? null : m.id } };
  });
  mtAplicar(lista, mtN(lista.length, 'item ligado', 'itens ligados') + ' a ' + esc(m.nome) + '.');
}
act('mt-soltar', el => mtAplicar([{ t: el.dataset.t, id: el.dataset.id, patch: { meta_id: null } }], 'Desligado da meta. Continua onde estava.'));

/* ---------- frase do ano e dos trimestres ---------- */
act('mt-frase', el => {
  const { ano, k } = el.dataset, rot = k === 'frase' ? 'Frase de ' + ano : 'Frase do ' + k + 'º trimestre de ' + ano;
  editModal({ titulo: rot, fields: [{ k: 'texto', t: 'ta', l: 'O que este período representa', rows: 3, ph: 'ex.: Construir a base antes de acelerar' }], vals: { texto: temporada(ano)[k] },
    onSave: v => { salvarTemporada(ano, { [k]: v.texto || '' }); mtRedesenhar(); } });
});
function mtFraseHTML(ano, k) {
  const f = temporada(ano)[k];
  return '<button type="button" class="mt-frase" data-act="mt-frase" data-ano="' + ano + '" data-k="' + k + '">' + (f ? '<span>' + esc(f) + '</span>' : '<span class="muted">Escreva a frase ' + (k === 'frase' ? 'do ano' : 'do trimestre') + '</span>')
    + mtIco('pen') + '<span class="vh">Editar frase</span></button>';
}

/* ---------- objetivos ---------- */
/* áreas que recebem coisas novas, mais a atual de quem está sendo editado */
function mtOpcoesArea(atual, vazio) {
  const perm = areasComMeta(), as = ordenar(T('areas').filter(a => perm.includes(a.id) || a.id === atual), a => a.ordem || 0);
  return [{ v: '', t: vazio || '— escolha a área —' }].concat(as.map(a => ({ v: a.id, t: a.nome })));
}
function mtObjetivoModal(o, pre) {
  const v0 = o || { ano: anoDe(spHoje()), status: 'ativo', ...pre };
  editModal({ titulo: (o ? 'Editar' : 'Novo') + ' objetivo', vals: v0, fields: [
    { k: 'nome', l: 'Nome', req: 1, foco: 1, ph: 'ex.: Ter energia para o dia inteiro' },
    { k: 'area_id', t: 'sel', l: 'Área', req: o && !o.area_id ? 0 : 1, meia: 1, opts: mtOpcoesArea(v0.area_id) },
    { k: 'ano', t: 'num', l: 'Ano', req: 1, meia: 1, step: '1' },
    { k: 'status', t: 'sel', l: 'Situação', opts: [{ v: 'ativo', t: 'Ativo' }, { v: 'concluido', t: 'Concluído' }, { v: 'encerrado', t: 'Encerrado' }] }],
    validar: v => { v.ano = Math.round(v.ano); return v.ano >= 2000 && v.ano <= 2100 ? '' : 'Informe um ano válido.'; },
    onSave: v => {
      if (!o) { dbUpsert('objetivos', { ...v, ordem: T('objetivos').length }); mtRedesenhar(); return; }
      // a área da meta é a do objetivo: mudou aqui, muda nas metas dele
      const metas = o.area_id !== v.area_id ? T('metas').filter(m => m.objetivo_id === o.id) : [];
      mtAplicar([{ t: 'objetivos', id: o.id, patch: v }].concat(metas.map(m => ({ t: 'metas', id: m.id, patch: { area_id: v.area_id } }))), 'Objetivo salvo.');
    },
    onDelete: o ? () => {
      const bkp = { ...o }, ids = T('metas').filter(m => m.objetivo_id === o.id).map(m => m.id);
      ids.forEach(id => dbPatch('metas', id, { objetivo_id: null })); dbDelete('objetivos', o.id); mtRedesenhar();
      toast('Objetivo excluído.' + (ids.length ? ' ' + mtN(ids.length, 'meta continua', 'metas continuam') + ', sem objetivo.' : ''), { ms: 8000,
        undo: () => { dbUpsert('objetivos', bkp); ids.forEach(id => { const m = byId('metas', id); if (m && !m.objetivo_id) dbPatch('metas', id, { objetivo_id: bkp.id }); }); mtRedesenhar(); } });
    } : null });
}
act('mt-obj-add', el => mtObjetivoModal(null, { ano: Number(el.dataset.ano) || anoDe(spHoje()), area_id: el.dataset.area || null }));
act('mt-obj-edit', el => { const o = byId('objetivos', el.dataset.id); if (o) mtObjetivoModal(o); });

/* ---------- formulário da meta ---------- */
/* a opção atual aparece mesmo pausada ou apagada: salvar não pode trocar o vínculo em silêncio */
function mtVincOpts(tipo, atual) {
  if (tipo !== 'habito' && tipo !== 'categoria_financeira') return [];
  const tab = tipo === 'habito' ? 'habitos' : 'categorias_financeiras';
  const l = T(tab).filter(x => tipo !== 'habito' || x.ativo !== false || x.id === atual).map(x => ({ v: x.id, t: x.nome + (x.ativo === false ? ' (pausada)' : '') }));
  return atual && !byId(tab, atual) ? [{ v: atual, t: 'vínculo atual (não encontrado)' }].concat(l) : l;
}
function metaModal(m, pre) { // m: editar; pre: valores iniciais de uma meta nova
  const anoP = Number(pre && pre.ano) || anoDe(spHoje());
  const v = m || { direcao: 'aumentar', tipo: 'numero', valor_inicial: 0, fator_conversao: 1, status: 'ativa', trimestres_chave: [], ano: anoP, prazo: anoP + '-12-31', ...pre };
  const st = MetasCalc.statusDe(v), simNao = v.tipo === 'sim_nao', perm = areasComMeta(), obj = byId('objetivos', v.objetivo_id), auto = v.vinculo_tipo || '';
  const objs = ordenar(T('objetivos').filter(o => o.id === v.objetivo_id || (perm.includes(o.area_id) && (o.status || 'ativo') === 'ativo')), o => norm(areaNome(o.area_id) + o.nome));
  const vincs = VINCULOS_META.map(([x, t]) => ({ v: x, t })); if (auto && !vincs.some(x => x.v === auto)) vincs.push({ v: auto, t: auto });
  const vo = mtVincOpts(auto, v.vinculo_id), campo = (id, rot, inp) => '<div class="field"><label for="' + id + '">' + rot + '</label>' + inp + '</div>';
  const num = (id, val) => '<input class="input" type="number" inputmode="decimal" step="any" id="' + id + '" value="' + esc(val ?? '') + '">';
  modal('<div class="bx-h"><div class="h2">' + (m ? 'Editar' : 'Nova') + ' meta</div><button class="iconbtn" data-act="m-close" aria-label="Fechar">' + mtIco('xmark') + '</button></div>'
    + campo('mt-nome', 'Nome *', '<input class="input" id="mt-nome" value="' + esc(v.nome || '') + '" autofocus placeholder="ex.: Correr 300 km no ano">')
    + campo('mt-obj', 'Objetivo', '<select class="select" id="mt-obj" data-chg="mt-obj-chg">' + mtOptHTML([{ v: '', t: '— sem objetivo —' }].concat(objs.map(o => ({ v: o.id, t: (areaNome(o.area_id) ? areaNome(o.area_id) + ': ' : '') + o.nome + ' (' + o.ano + ')' }))), v.objetivo_id) + '</select>')
    + campo('mt-area', 'Área' + (m && !m.area_id ? '' : ' *'), '<select class="select" id="mt-area"' + (obj && obj.area_id ? ' disabled' : '') + '>' + mtOptHTML(mtOpcoesArea(obj && obj.area_id || v.area_id, m && !m.area_id ? '— sem área —' : ''), obj && obj.area_id || v.area_id) + '</select><span class="tiny muted">Com objetivo, a área é a dele.</span>')
    + campo('mt-tipo', 'Tipo de resultado', '<select class="select" id="mt-tipo" data-chg="mt-tipo-chg">' + mtOptHTML([{ v: 'numero', t: 'Número (km, livros, reais…)' }, { v: 'sim_nao', t: 'Sim ou não (aconteceu ou não)' }], simNao ? 'sim_nao' : 'numero') + '</select>')
    + '<div id="mt-num"' + (simNao ? ' style="display:none"' : '') + '><div class="frow">'
    + campo('mt-ini', 'Valor inicial *', num('mt-ini', v.valor_inicial ?? 0)) + campo('mt-alvo', 'Alvo *', num('mt-alvo', v.valor_alvo)) + '</div>'
    + '<div class="frow">' + campo('mt-dir', 'Direção', '<select class="select" id="mt-dir">' + mtOptHTML([{ v: 'aumentar', t: 'aumentar' }, { v: 'reduzir', t: 'reduzir' }], v.direcao || 'aumentar') + '</select>')
    + campo('mt-uni', 'Unidade', '<input class="input" id="mt-uni" value="' + esc(v.unidade || '') + '" placeholder="km, livros, R$…">') + '</div>'
    + '<div class="frow">' + campo('mt-vinc', 'Atualização', '<select class="select" id="mt-vinc" data-chg="mt-vinc-chg" data-tipo="' + esc(auto) + '" data-id="' + esc(v.vinculo_id || '') + '">' + mtOptHTML(vincs, auto) + '</select>')
    + campo('mt-fator', 'Fator de conversão', num('mt-fator', v.fator_conversao ?? 1)) + '</div>'
    + '<div class="field" id="mt-vinc-id-box" style="' + (vo.length ? '' : 'display:none') + '"><label for="mt-vinc-id">Qual?</label><select class="select" id="mt-vinc-id">' + mtOptHTML(vo, v.vinculo_id) + '</select></div></div>'
    + '<div class="frow">' + campo('mt-prazo', 'Prazo' + (m && !m.prazo ? '' : ' *'), '<input class="input" type="date" id="mt-prazo" data-chg="mt-prazo-chg" value="' + esc(v.prazo || '') + '">')
    + campo('mt-ano', 'Ano', '<input class="input" type="number" inputmode="numeric" step="1" id="mt-ano" data-chg="mt-ano-chg" value="' + esc(v.ano || '') + '">') + '</div>'
    + '<div class="field" role="group" aria-labelledby="mt-tris-l"><span class="lb" id="mt-tris-l">Meta-chave nos trimestres</span><div class="mt-tris" id="mt-tris" data-ano="' + (m ? MetasCalc.anoDaMeta(m) || '' : '') + '">' + mtTrisHTML(v.trimestres_chave) + '</div><span class="tiny muted" id="mt-tris-av" role="status">No máximo 3 metas-chave por trimestre.</span></div>'
    + campo('mt-mentor', 'Mentor', '<input class="input" id="mt-mentor" value="' + esc(v.mentor || '') + '" placeholder="quem ajuda ou serve de referência">')
    + campo('mt-st', 'Situação', '<select class="select" id="mt-st">' + mtOptHTML([{ v: 'ativa', t: 'Ativa' }, { v: 'fila', t: 'Na fila' }, { v: 'encerrada', t: 'Encerrada' }], st === 'batida' ? 'ativa' : st) + '</select>')
    + (m ? '<label class="checkline"><input type="checkbox" id="mt-conc"' + (st === 'batida' ? ' checked' : '') + '> marcar como batida</label>' : '')
    + '<div class="bx-foot">' + (m ? '<button class="btn danger" data-act="meta-excluir" data-id="' + m.id + '">Excluir</button><span class="sp"></span>' : '')
    + '<button class="btn ghost" data-act="m-close">Cancelar</button><button class="btn primary" data-act="meta-save" data-id="' + (m ? m.id : '') + '">Salvar</button></div>');
}
const mtTrisHTML = sel => [1, 2, 3, 4].map(n => { const on = (sel || []).map(Number).includes(n);
  return '<button type="button" class="chip' + (on ? ' sel' : '') + '" data-act="mt-tri" data-n="' + n + '" aria-pressed="' + on + '">' + n + 'º tri</button>'; }).join('');
const mtLerTris = caixa => [...caixa.querySelectorAll('.chip.sel')].map(c => Number(c.dataset.n));
act('mt-tri', el => el.setAttribute('aria-pressed', el.classList.toggle('sel')));
act('mt-tipo-chg', el => { $('#mt-num').style.display = el.value === 'sim_nao' ? 'none' : ''; });
act('mt-prazo-chg', el => { if (/^\d{4}-/.test(el.value)) $('#mt-ano').value = anoDe(el.value); mtConferirAno(); });
/* as marcas de meta-chave são do ano da meta: em outro ano valeriam em trimestres que ninguém escolheu */
function mtConferirAno() {
  const c = $('#mt-tris'), de = Number(c.dataset.ano), ano = Math.round(Number($('#mt-ano').value)) || anoDe($('#mt-prazo').value || '') || 0;
  if (!de || !(ano >= 2000 && ano <= 2100) || ano === de) return '';
  const tinha = mtLerTris(c); c.dataset.ano = ano; if (!tinha.length) return '';
  c.innerHTML = mtTrisHTML([]);
  return $('#mt-tris-av').textContent = 'O ano mudou de ' + de + ' para ' + ano + ': ' + (tinha.length === 1 ? 'o trimestre marcado saiu' : 'os trimestres marcados saíram') + '. Marque os de ' + ano + ', se for o caso.';
}
act('mt-ano-chg', () => mtConferirAno());
act('mt-obj-chg', el => {
  const o = byId('objetivos', el.value), a = $('#mt-area');
  if (o && o.area_id && ![...a.options].some(x => x.value === o.area_id)) a.add(new Option(areaNome(o.area_id), o.area_id));
  if (o && o.area_id) a.value = o.area_id;
  a.disabled = !!(o && o.area_id);
});
act('mt-vinc-chg', el => {
  const id = el.value === el.dataset.tipo ? el.dataset.id : '', ops = mtVincOpts(el.value, id);
  $('#mt-vinc-id-box').style.display = ops.length ? '' : 'none'; $('#mt-vinc-id').innerHTML = mtOptHTML(ops, id);
  if (el.value === 'peso') $('#mt-dir').value = 'reduzir';
});
act('meta-add', el => metaModal(null, { ano: Number(el.dataset.ano) || undefined, objetivo_id: el.dataset.obj || null, status: el.dataset.st || 'ativa' }));
act('meta-edit', el => { const m = byId('metas', el.dataset.id); if (m) metaModal(m); });
/* lê e confere o formulário; devolve a meta como vai ficar ou uma mensagem de erro */
function mtLerForm(ant) {
  const val = id => $(id).value.trim(), num = id => val(id) === '' ? null : Number(val(id));
  const o = byId('objetivos', val('#mt-obj')), simNao = val('#mt-tipo') === 'sim_nao', prazo = val('#mt-prazo') || null;
  const v = { nome: val('#mt-nome'), objetivo_id: o ? o.id : null, area_id: (o && o.area_id) || val('#mt-area') || null, tipo: simNao ? 'sim_nao' : 'numero',
    prazo, ano: Math.round(num('#mt-ano')) || (prazo ? anoDe(prazo) : null), trimestres_chave: mtLerTris($('#mt-tris')), mentor: val('#mt-mentor') || null };
  if (!v.nome) return 'Dê um nome à meta.';
  if (!v.area_id && !(ant && !ant.area_id)) return 'Escolha a área ou um objetivo.';
  if (!prazo && !(ant && !ant.prazo)) return 'Toda meta precisa de um prazo.';
  if (v.trimestres_chave.length && !v.ano) return 'Informe o ano para escolher os trimestres.';
  if (simNao) Object.assign(v, { valor_inicial: 0, valor_alvo: 1, unidade: null, direcao: 'aumentar', vinculo_tipo: null, vinculo_id: null, fator_conversao: 1 });
  else {
    const alvo = num('#mt-alvo'), ini = num('#mt-ini'), dir = val('#mt-dir'), fator = num('#mt-fator'), tipo = val('#mt-vinc') || null;
    if (alvo === null || !Number.isFinite(alvo)) return 'Informe o alvo.';
    if (ini === null || !Number.isFinite(ini)) return 'Informe o valor inicial: é o ponto de partida.';
    if (alvo === ini) return 'O alvo precisa ser diferente do valor inicial.';
    if (dir === 'reduzir' && ini < alvo) return 'Para reduzir, o valor inicial precisa ser maior que o alvo.';
    if (dir !== 'reduzir' && ini > alvo) return 'O alvo é menor que o valor inicial. Se a ideia é diminuir, escolha a direção reduzir.';
    const semQual = $('#mt-vinc-id-box').style.display === 'none';
    if ((tipo === 'habito' || tipo === 'categoria_financeira') && semQual) return tipo === 'habito' ? 'Crie a rotina antes de usá-la na atualização automática.' : 'Crie a categoria financeira antes de usá-la.';
    Object.assign(v, { valor_inicial: ini, valor_alvo: alvo, unidade: val('#mt-uni') || null, direcao: dir, vinculo_tipo: tipo,
      vinculo_id: semQual ? null : $('#mt-vinc-id').value || null, fator_conversao: fator || 1 });
  }
  const conc = $('#mt-conc'); v.status = conc && conc.checked ? 'batida' : val('#mt-st');
  return v;
}
act('meta-save', el => {
  const ant = el.dataset.id ? byId('metas', el.dataset.id) : null, stAnt = ant ? MetasCalc.statusDe(ant) : null;
  const saiuTri = mtConferirAno(), v = mtLerForm(ant); if (typeof v === 'string') { mtAviso(v); return; }
  // ativar pede algo ligado. Quem já estava ativa, ou só teve o "batida" desmarcado, não é rebaixada em silêncio
  const semNada = v.status === 'ativa' && stAnt !== 'ativa' && stAnt !== 'batida' && !fsTemLigacao({ id: ant ? ant.id : '', ...v });
  if (semNada) v.status = 'fila';
  v.concluida = v.status === 'batida';
  const antes = ant && { ...ant }, mudouAno = !!ant && MetasCalc.anoDaMeta(ant) !== v.ano && (ant.trimestres_chave || []).length > 0;
  mtVagaChave({ ...ant, ...v }, saem => {
    closeModal();
    const porque = semNada ? 'Meta salva na fila. ' + mtSemVinculoTxt : '';
    if (ant) { mtAplicar(saem.concat({ t: 'metas', id: ant.id, patch: v }), saem.length || semNada || mudouAno ? (porque || 'Meta salva.') + (mudouAno ? ' ' + (saiuTri || 'As marcas de ' + MetasCalc.anoDaMeta(antes) + ' não valem para ' + v.ano + '.') : '') + mtSaiuTxt(saem) : ''); return; }
    const novo = dbUpsert('metas', { valor_atual: 0, ...v });
    mtAplicar(saem, saem.length ? 'Meta salva.' + mtSaiuTxt(saem) : '');
    if (semNada) toast(porque, { icone: mtIco('hourglass-start'), ms: 8000 });
    if (rotaAtual().nome === 'metas') nav('metas/ver/' + novo.id);
  });
});

/* ---------- excluir (e a sugestão de encerrar) ---------- */
act('meta-excluir', el => {
  const m = byId('metas', el.dataset.id); if (!m) return; closeModal(true);
  const n = t => T(t).filter(x => x.meta_id === m.id).length, regs = n('meta_registros');
  const lig = [[n('projetos'), 'projeto', 'projetos'], [n('habitos'), 'rotina', 'rotinas'], [n('tarefas'), 'tarefa', 'tarefas']].filter(x => x[0]).map(x => mtN(...x));
  modal('<div class="bx-h"><div class="h2">Excluir ' + esc(m.nome) + '?</div><button class="iconbtn" data-act="m-close" aria-label="Fechar">' + mtIco('xmark') + '</button></div>'
    + '<p class="muted">' + (lig.length ? 'Ligados a ela: <b>' + lig.join(', ') + '</b>. Nada disso é apagado, só fica sem meta.' : 'Não há projeto, rotina nem tarefa ligados diretamente a ela.')
    + (regs ? ' ' + (regs === 1 ? 'O registro de avanço some' : 'Os ' + regs + ' registros de avanço somem') + ' junto.' : '') + '</p>'
    + (MetasCalc.statusDe(m) !== 'encerrada' ? '<p class="muted">Prefira <b>encerrar</b>: a meta sai da frente e o histórico fica guardado.</p>' : '')
    + '<div class="bx-foot"><button class="btn danger" data-act="meta-del" data-id="' + m.id + '">Excluir</button><span class="sp"></span><button class="btn ghost" data-act="m-close">Cancelar</button>'
    + (MetasCalc.statusDe(m) !== 'encerrada' ? '<button class="btn primary" data-act="mt-encerrar" data-id="' + m.id + '">Encerrar</button>' : '') + '</div>');
});
act('mt-encerrar', el => { closeModal(true); mtMudarStatus(el.dataset.id, 'encerrada'); });
act('meta-del', el => {
  const orig = byId('metas', el.dataset.id); if (!orig) return;
  const m = { ...orig }, regs = T('meta_registros').filter(r => r.meta_id === m.id).map(r => ({ ...r }));
  const presos = ['projetos', 'habitos', 'tarefas'].flatMap(t => T(t).filter(x => x.meta_id === m.id).map(x => [t, x.id]));
  presos.forEach(([t, id]) => dbPatch(t, id, { meta_id: null }));
  regs.forEach(r => dbDelete('meta_registros', r.id));
  dbDelete('metas', m.id); closeModal(true);
  if (location.hash.includes('metas/ver/' + m.id)) nav('metas'); else render();
  toast('Meta excluída.' + (presos.length ? ' ' + mtN(presos.length, 'item ligado continua', 'itens ligados continuam') + ', sem meta.' : ''), { ms: 8000, desfaz: 'Desfazer traz a meta' + (regs.length ? ', os registros' : '') + (presos.length ? ' e as ligações' : '') + ' de volta.', undo: () => {
    mtDevolver([m.id], () => dbUpsert('metas', m)); regs.forEach(r => dbUpsert('meta_registros', r));
    presos.forEach(([t, id]) => { const x = byId(t, id); if (x && !x.meta_id) dbPatch(t, id, { meta_id: m.id }); }); // religada a outra nesse meio-tempo: fica como está
    render();
  } });
});

/* ---------- registro de avanço ---------- */
function mtRegistroModal(m, r) { // r: registro em edição
  const total = MetasCalc.atualManual(m, T('meta_registros')), un = m.unidade ? ' ' + esc(m.unidade) : '';
  modal('<div class="bx-h"><div class="h2">' + (r ? 'Editar registro' : esc(m.nome)) + '</div><button class="iconbtn" data-act="m-close" aria-label="Fechar">' + mtIco('xmark') + '</button></div>'
    + (r ? '' : '<p class="muted small" style="margin-top:0">Hoje: <b>' + fmtNum(total, 2) + un + '</b></p><div class="field"><label for="mr-modo">O que você vai informar</label><select class="select" id="mr-modo" data-chg="mr-modo"><option value="somar">Quanto somar</option><option value="total">O total até agora</option></select></div>')
    + '<div class="frow"><div class="field"><label for="mr-val" id="mr-val-l">Quanto somar</label><input class="input" type="number" inputmode="decimal" step="any" id="mr-val" value="' + esc(r ? r.valor : '') + '" autofocus></div>'
    + '<div class="field"><label for="mr-data">Data</label><input class="input" type="date" id="mr-data" value="' + esc(r ? r.data : spHoje()) + '"></div></div>'
    + '<div class="field"><label for="mr-nota">Nota</label><input class="input" id="mr-nota" value="' + esc((r && r.nota) || '') + '"></div>'
    + '<div class="bx-foot"><button class="btn ghost" data-act="m-close">Cancelar</button><button class="btn primary" data-act="meta-reg-save" data-id="' + m.id + '" data-reg="' + (r ? r.id : '') + '">' + mtIco('check') + ' ' + (r ? 'Salvar' : 'Registrar') + '</button></div>');
}
act('mr-modo', el => { $('#mr-val-l').textContent = el.value === 'total' ? 'Total até agora' : 'Quanto somar'; });
act('meta-reg', el => { const m = byId('metas', el.dataset.id); if (m) mtRegistroModal(m); });
act('mt-reg-edit', el => { const r = byId('meta_registros', el.dataset.id), m = r && byId('metas', r.meta_id); if (m) mtRegistroModal(m, r); });
act('meta-reg-save', el => {
  const m = byId('metas', el.dataset.id), txt = $('#mr-val').value; if (!m) return;
  const modo = $('#mr-modo'), total = !!modo && modo.value === 'total';
  let v = Number(txt); if (txt === '' || !Number.isFinite(v)) { mtAviso('Informe o valor.'); return; }
  if (total) { v = MetasCalc.diferencaParaTotal(m, T('meta_registros'), v); if (!v) { mtAviso('Esse já é o total registrado.'); return; } }
  if (!v) { mtAviso('Informe um valor diferente de zero.'); return; }
  const dados = { data: $('#mr-data').value || spHoje(), valor: v, nota: $('#mr-nota').value.trim() || null };
  closeModal();
  if (el.dataset.reg) { mtAplicar([{ t: 'meta_registros', id: el.dataset.reg, patch: dados }], 'Registro alterado.'); return; }
  const r = dbUpsert('meta_registros', { meta_id: m.id, ...dados }); render({ manterScroll: true, semFade: true });
  const p = metaProgresso(m);
  toast(p.atingida ? 'Meta ' + esc(m.nome) + ' batida!' : 'Avanço registrado (' + Math.round(p.pct * 100) + '%).', { icone: mtIco(p.atingida ? 'flag-checkered' : 'circle-check'), ms: 6000, undo: () => { dbDelete('meta_registros', r.id); mtRedesenhar(); } });
});
act('mt-reg-del', el => {
  const r = byId('meta_registros', el.dataset.id); if (!r) return; const bkp = { ...r };
  dbDelete('meta_registros', r.id); mtRedesenhar();
  toast('Registro excluído.', { ms: 8000, undo: () => { if (byId('metas', bkp.meta_id)) dbUpsert('meta_registros', bkp); mtRedesenhar(); } });
});

/* ---------- escolher os trimestres-chave ---------- */
act('mt-chave', el => {
  const m = byId('metas', el.dataset.id); if (!m) return; const ano = MetasCalc.anoDaMeta(m);
  if (!ano) { mtAviso('Edite a meta e informe o ano ou o prazo antes.'); return; }
  modal('<div class="bx-h"><div class="h2">Meta-chave em ' + ano + '</div><button class="iconbtn" data-act="m-close" aria-label="Fechar">' + mtIco('xmark') + '</button></div>'
    + '<p class="muted">Em quais trimestres <b>' + esc(m.nome) + '</b> é uma das 3 prioridades?</p><div class="mt-tris" id="mt-ch">' + mtTrisHTML(m.trimestres_chave) + '</div>'
    + '<div class="bx-foot"><button class="btn ghost" data-act="m-close">Cancelar</button><button class="btn primary" data-act="mt-chave-ok" data-id="' + m.id + '">Salvar</button></div>');
});
act('mt-chave-ok', el => { const tris = mtLerTris($('#mt-ch')); closeModal(); mtDefinirChave(el.dataset.id, tris); });
function mtDefinirChave(id, tris) {
  const patch = { trimestres_chave: tris };
  mtVagaChave({ ...byId('metas', id), ...patch }, saem => mtAplicar(saem.concat({ t: 'metas', id, patch }), (tris.length ? 'Meta-chave: ' + tris.map(n => n + 'º').join(', ') + ' trimestre.' : 'Deixou de ser meta-chave.') + mtSaiuTxt(saem)));
}
act('mt-chave-escolher', el => {
  const ano = Number(el.dataset.ano), tri = Number(el.dataset.tri);
  const ms = T('metas').filter(m => metaAtiva(m) && MetasCalc.anoDaMeta(m) === ano && !(m.trimestres_chave || []).map(Number).includes(tri));
  modal('<div class="bx-h"><div class="h2">Escolher meta-chave</div><button class="iconbtn" data-act="m-close" aria-label="Fechar">' + mtIco('xmark') + '</button></div>'
    + (ms.length ? '<div class="mt-esc">' + ms.map(m => '<button type="button" class="btn" data-id="' + m.id + '">' + mtIco('star') + ' <span>' + esc(m.nome) + '</span></button>').join('') + '</div>'
      : '<p class="muted">Não há outra meta ativa em ' + ano + '. Crie uma meta ou ative uma da fila.</p>'),
    { onMount: ov => ov.addEventListener('click', e => { const b = e.target.closest('.mt-esc [data-id]'); if (!b) return; closeModal();
      mtDefinirChave(b.dataset.id, [...(byId('metas', b.dataset.id).trimestres_chave || []).map(Number), tri].sort()); }) });
});

/* ---------- abas ---------- */
const mtTarefasSemMeta = () => T('tarefas').filter(t => aberta(t) && !(t.etiquetas || []).includes(ETQ_MANUTENCAO) && !metaDe(t));
function mtCabecalho(aba, ano) {
  const n = mtTarefasSemMeta().length, tab = (k, r, l) => '<button role="tab" aria-selected="' + (aba === k) + '" class="' + (aba === k ? 'on' : '') + '" data-act="nav" data-r="' + r + '">' + l + '</button>';
  return '<header class="pg-h"><div class="pg-t"><h1>Metas</h1></div><div class="pg-a mt-ac">' + (typeof importarMetasBotaoHTML === 'function' ? importarMetasBotaoHTML() : '')
    + '<button class="btn" data-act="nav" data-r="metas/ligar">' + mtIco('link') + ' Organizar tarefas' + (n ? ' <span class="badge">' + n + '</span>' : '') + '</button>'
    + '<button class="btn primary" data-act="meta-add" data-ano="' + ano + '"' + (aba === 'fila' ? ' data-st="fila"' : '') + '>' + mtIco('plus') + ' Meta</button></div></header>'
    + '<div class="seg mt-abas" role="tablist" aria-label="Período">' + tab('tri', 'metas', 'Trimestre') + tab('ano', 'metas/ano', 'Ano') + tab('fila', 'metas/fila', 'Fila') + '</div>';
}
function mtPasso(antes, titulo, depois, sub) {
  return '<div class="mt-passo"><button class="iconbtn" data-act="nav" data-r="' + antes + '" aria-label="Anterior">' + ICO.chevL + '</button><div><b>' + titulo + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>'
    + '<button class="iconbtn" data-act="nav" data-r="' + depois + '" aria-label="Próximo">' + ICO.chevR + '</button></div>';
}
/* dois aparelhos podem ter escolhido metas diferentes sem se ver: a pessoa decide qual sai */
function mtExcessoHTML(ano, tri) {
  const ks = [...new Set(T('metas').flatMap(m => mtChaveEm(m.id)))].filter(k => mtChaves(k).length > 3 && (k === ano + '-' + tri || k >= anoDe(spHoje()) + '-' + MetasCalc.trimestreDe(spHoje()))).sort();
  return ks.map(k => '<div class="banner warn mt-exc" role="status">' + mtIco('triangle-exclamation') + '<span class="bn-t">O ' + k.slice(5) + 'º trimestre de ' + k.slice(0, 4) + ' está com ' + mtChaves(k).length + ' metas-chave. O limite é 3.</span><button type="button" class="btn small" data-act="mt-excesso" data-k="' + k + '">Escolher qual sai</button></div>').join('');
}
act('mt-excesso', el => {
  const k = el.dataset.k, tri = Number(k.slice(5)), ms = mtChaves(k); if (ms.length <= 3) { mtRedesenhar(); return; }
  modal('<div class="bx-h"><div class="h2">Qual meta sai do ' + tri + 'º trimestre?</div><button class="iconbtn" data-act="m-close" aria-label="Fechar">' + mtIco('xmark') + '</button></div>'
    + '<p class="muted">São ' + ms.length + ' metas-chave e o limite é 3. A que sair continua ativa.</p>'
    + '<div class="mt-esc">' + ms.map(x => '<button type="button" class="btn" data-sai="' + x.id + '">' + mtIco('arrow-right-from-bracket') + ' <span>' + esc(x.nome) + '</span></button>').join('') + '</div>',
    { onMount: ov => ov.addEventListener('click', e => { const b = e.target.closest('[data-sai]'); if (!b) return; closeModal();
      const m = byId('metas', b.dataset.sai); if (m) mtAplicar([{ t: 'metas', id: m.id, patch: { trimestres_chave: (m.trimestres_chave || []).filter(t => Number(t) !== tri) } }], '"' + esc(m.nome) + '" saiu das metas-chave.'); }) });
});
const mtGrupo = (ms, icone, rotulo) => ms.length ? '<details class="help"><summary>' + mtIco(icone) + ' ' + rotulo + ' (' + ms.length + ')</summary>' + ms.map(mtCartao).join('') + '</details>' : '';
function mtCartao(m) { // cartão comum + Ativar para quem está na fila
  return metaCardHTML(m, MetasCalc.statusDe(m) === 'fila' ? '<button class="btn small" data-act="mt-status" data-st="ativa" data-id="' + m.id + '" style="margin:8px 0 0 8px">' + mtIco('play') + ' Ativar</button>' : '');
}
function mtTrimestreHTML(params) {
  const h = spHoje(), ano = Number(params[1]) || anoDe(h), tri = [1, 2, 3, 4].includes(Number(params[2])) ? Number(params[2]) : MetasCalc.trimestreDe(h);
  const atual = ano === anoDe(h) && tri === MetasCalc.trimestreDe(h), lim = MetasCalc.limitesTrimestre(ano, tri);
  const rota = (a, t) => 'metas/trimestre/' + (t < 1 ? (a - 1) + '/4' : t > 4 ? (a + 1) + '/1' : a + '/' + t);
  const chave = MetasCalc.metasChave(T('metas'), atual ? h : lim.ini);
  const outras = T('metas').filter(m => metaAtiva(m) && !chave.includes(m) && (atual || MetasCalc.anoDaMeta(m) === ano || !MetasCalc.anoDaMeta(m)));
  const com = st => T('metas').filter(m => MetasCalc.statusDe(m) === st);
  return mtCabecalho('tri', ano) + mtPasso(rota(ano, tri - 1), tri + 'º trimestre de ' + ano, rota(ano, tri + 1), fmtDM(lim.ini) + ' a ' + fmtDM(lim.fim) + (atual ? ' · semana ' + MetasCalc.semanaDoTrimestre(h) : ''))
    + mtFraseHTML(ano, tri)
    + mtExcessoHTML(ano, tri) + ((atual ? fsAgendas() : fsAgendas().filter(v => v.ano === ano && v.tri === tri)).filter(v => v.ini > h).map(fsAgendaHTML).join(''))
    + '<h2 class="mt-h">Metas-chave <span>' + chave.length + ' de 3</span></h2>'
    + chave.map(m => { const e = atual ? esforcoMeta(m.id) : null; return metaCardHTML(m, e && e.previstas ? '<p class="mt-esf">Esta semana: <b>' + e.feitas + ' de ' + e.previstas + '</b> ações</p>' : ''); }).join('')
    + (chave.length < 3 ? '<button class="btn mt-vaga" data-act="mt-chave-escolher" data-ano="' + ano + '" data-tri="' + tri + '">' + mtIco('star') + ' Escolher meta-chave</button>' : '')
    + (outras.length ? '<h2 class="mt-h">Outras metas ativas <span>' + outras.length + '</span></h2>' + outras.map(mtCartao).join('') : '')
    + (!chave.length && !outras.length ? vazioHTML('Nenhuma meta ativa.', 'Crie uma meta ou ative uma da fila.') : '')
    + mtGrupo(com('fila'), 'hourglass-start', 'Na fila') + mtGrupo(com('batida'), 'flag-checkered', 'Concluídas') + mtGrupo(com('encerrada'), 'box-archive', 'Encerradas');
}
function mtAnoHTML(params) {
  const esteAno = anoDe(spHoje()), ano = Number(params[1]) || esteAno, perm = areasComMeta(), ord = { ativa: 0, fila: 1, batida: 2 };
  const anoM = m => MetasCalc.anoDaMeta(m), todas = T('metas').filter(m => anoM(m) === ano || (ano === esteAno && !anoM(m)));
  const encerradas = todas.filter(m => MetasCalc.statusDe(m) === 'encerrada'), vivas = ordenar(todas.filter(m => !encerradas.includes(m)), m => ord[MetasCalc.statusDe(m)]);
  const objs = ordenar(T('objetivos').filter(o => Number(o.ano) === ano || vivas.some(m => m.objetivo_id === o.id)), o => o.ordem || 0);
  const batidas = todas.filter(metaBatida).length, stObj = { concluido: '<span class="badge ok">concluído</span>', encerrado: '<span class="badge">encerrado</span>' };
  const objHTML = o => { const ms = vivas.filter(m => m.objetivo_id === o.id), nova = perm.includes(o.area_id) && (o.status || 'ativo') === 'ativo';
    return '<section class="mt-obj"><header><h3>' + esc(o.nome) + '</h3>' + (stObj[o.status] || '')
      + '<button class="iconbtn" data-act="mt-obj-edit" data-id="' + o.id + '" aria-label="Editar objetivo ' + esc(o.nome) + '">' + mtIco('pen') + '</button></header>'
      + (ms.map(mtCartao).join('') || '<p class="muted small">Nenhuma meta neste objetivo.</p>')
      + (nova ? '<button class="btn small ghost" data-act="meta-add" data-ano="' + ano + '" data-obj="' + o.id + '">' + mtIco('plus') + ' Meta neste objetivo</button>' : '') + '</section>'; };
  let html = mtCabecalho('ano', ano) + mtPasso('metas/ano/' + (ano - 1), ano, 'metas/ano/' + (ano + 1)) + mtFraseHTML(ano, 'frase')
    + '<div class="grid3 mt-kpi"><div class="kpi"><div class="l">metas do ano</div><div class="v">' + todas.length + '</div></div><div class="kpi"><div class="l">batidas</div><div class="v ok">' + batidas + '</div></div>'
    + '<div class="kpi"><div class="l">taxa</div><div class="v">' + (todas.length ? Math.round(batidas / todas.length * 100) : 0) + '%</div></div></div>';
  // as três áreas com meta sempre aparecem; as antigas, só quando têm objetivo
  const areas = ordenar(T('areas').filter(a => perm.includes(a.id) || objs.some(o => o.area_id === a.id)), a => (perm.includes(a.id) ? 0 : 1000) + (a.ordem || 0));
  for (const a of areas) {
    const os = objs.filter(o => o.area_id === a.id);
    html += '<h2 class="mt-h"><i class="grp-dot" style="background:' + esc(a.cor) + '"></i>' + esc(a.nome) + (perm.includes(a.id) ? '' : ' <span>área antiga</span>') + '</h2>' + os.map(objHTML).join('')
      + (perm.includes(a.id) ? '<button class="btn small" data-act="mt-obj-add" data-ano="' + ano + '" data-area="' + a.id + '">' + mtIco('plus') + ' Objetivo em ' + esc(a.nome) + '</button>' : '');
  }
  const semArea = objs.filter(o => !byId('areas', o.area_id)), soltas = vivas.filter(m => !byId('objetivos', m.objetivo_id));
  if (semArea.length) html += '<h2 class="mt-h">Sem área</h2>' + semArea.map(objHTML).join('');
  if (soltas.length) html += '<h2 class="mt-h">Sem objetivo <span>' + soltas.length + '</span></h2>' + soltas.map(mtCartao).join('');
  return html + mtGrupo(encerradas, 'box-archive', 'Encerradas')
    + '<button class="btn mt-retro" data-act="nav" data-r="retro/' + ano + '">' + ICO.retro + ' Ver retrospectiva de ' + ano + '</button>';
}
function mtFilaHTML() {
  const ms = ordenar(T('metas').filter(m => MetasCalc.statusDe(m) === 'fila'), m => (MetasCalc.anoDaMeta(m) || 9999) + norm(m.nome));
  return mtCabecalho('fila', anoDe(spHoje())) + '<p class="muted mt-ex">Ideias que esperam a vez. ' + mtSemVinculoTxt + '</p>'
    + (ms.map(mtCartao).join('') || vazioHTML('A fila está vazia.', 'Guarde aqui as metas que ainda não são para agora.'));
}

/* ---------- página da meta ---------- */
function mtItemHTML(t, x, titulo, sub, extra, solta) {
  return '<div class="mt-it"><div class="mt-itx"><b>' + titulo + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>' + (extra || '')
    + (solta ? '<button class="iconbtn" data-act="mt-soltar" data-t="' + t + '" data-id="' + x.id + '" aria-label="Desligar ' + esc(x.nome || x.titulo) + ' da meta">' + mtIco('link-slash') + '</button>' : '') + '</div>';
}
function mtVerHTML(id) {
  const m = byId('metas', id), voltar = '<button class="btn ghost mt-volta" data-act="nav" data-r="metas">' + mtIco('arrow-left') + ' Metas</button>';
  if (!m) return voltar + vazioHTML('Esta meta não existe mais.', 'Ela pode ter sido excluída neste ou em outro aparelho.');
  const st = MetasCalc.statusDe(m), p = metaProgresso(m), simNao = m.tipo === 'sim_nao', un = m.unidade ? ' ' + esc(m.unidade) : '', o = byId('objetivos', m.objetivo_id), tris = (m.trimestres_chave || []).map(Number).sort();
  const bt = (a, ic, l, x) => '<button class="btn" data-act="' + a + '" data-id="' + m.id + '"' + (x || '') + '>' + mtIco(ic) + ' ' + l + '</button>', temLig = fsTemLigacao(m);
  const dl = [['Objetivo', o ? esc(o.nome) : ''], ['Resultado', simNao ? 'sim ou não' : ''], ['Valor inicial', simNao ? '' : fmtNum(p.inicial, 2) + un], ['Atual', simNao ? '' : p.semDados ? metaSemDadosTxt(m, p) : fmtNum(p.atual, 2) + un],
    ['Alvo', simNao ? '' : fmtNum(p.alvo, 2) + un], ['Prazo', m.prazo ? fmtDataBR(m.prazo) : m.ano ? 'fim de ' + m.ano : 'sem prazo'], ['Ritmo', metaRitmoTxt(m, p)], ['Meta-chave', tris.length ? tris.map(n => n + 'º tri').join(', ') : ''], ['Mentor', esc(m.mentor || '')]]
    .filter(x => x[1]).map(([k, v]) => '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>').join('');
  const acoes = st === 'ativa' ? bt('mt-chave', 'star', tris.length ? 'Trimestres-chave' : 'Tornar meta-chave') + bt('mt-status', 'flag-checkered', 'Marcar como batida', ' data-st="batida"') + bt('mt-status', 'hourglass-start', 'Mandar para a fila', ' data-st="fila"') + bt('mt-status', 'box-archive', 'Encerrar', ' data-st="encerrada"')
    : st === 'fila' ? bt('mt-status', 'play', 'Ativar', ' data-st="ativa"') + bt('mt-status', 'flag-checkered', 'Marcar como batida', ' data-st="batida"') + bt('mt-status', 'box-archive', 'Encerrar', ' data-st="encerrada"')
    : bt('mt-reabrir', 'rotate-left', 'Reabrir');
  const aviso = st === 'ativa' && !temLig ? '<div class="banner warn">' + mtIco('link-slash') + '<span>Nada está ligado a esta meta. Crie ou ligue algo, ou mande para a fila.</span></div>'
    : st === 'fila' ? '<div class="banner acc">' + mtIco('hourglass-start') + '<span>' + (temLig ? 'Já há algo ligado: esta meta pode ser ativada.' : 'Na fila. ' + mtSemVinculoTxt) + '</span></div>'
    : simNao && st === 'ativa' ? '<p class="muted small">As tarefas mostram o caminho. Só você confirma quando ela foi batida.</p>' : '';
  // registros
  const regs = ordenar(T('meta_registros').filter(r => r.meta_id === m.id), r => r.data + (r.id || ''), true), vinc = VINCULOS_META.find(v => v[0] === m.vinculo_tipo);
  const hist = simNao && !regs.length ? '' : '<h2 class="mt-h">Histórico de avanços' + (regs.length ? ' <span>' + regs.length + '</span>' : '') + '</h2>'
    + (mtVinculoAuto(m) ? '<p class="muted small">Esta meta se atualiza sozinha: ' + (vinc ? vinc[1] : 'vínculo automático') + '.' + (regs.length ? ' Os registros abaixo não entram na conta.' : '') + '</p>' : '')
    + (regs.map(r => '<div class="mt-it"><div class="mt-itx"><b>' + (Number(r.valor) > 0 ? '+' : '') + fmtNum(r.valor, 2) + un + '</b><small>' + fmtDataBR(r.data) + (r.nota ? ' · ' + esc(r.nota) : '') + '</small></div>'
      + '<button class="iconbtn" data-act="mt-reg-edit" data-id="' + r.id + '" aria-label="Editar registro de ' + fmtDataBR(r.data) + '">' + mtIco('pen') + '</button><button class="iconbtn" data-act="mt-reg-del" data-id="' + r.id + '" aria-label="Excluir registro de ' + fmtDataBR(r.data) + '">' + mtIco('trash') + '</button></div>').join('')
      || (mtVinculoAuto(m) ? '' : '<p class="muted small">Nenhum avanço registrado.</p>'));
  // ligados
  const l = mtLigados(m.id), sem = inicioSemana(spHoje());
  const projs = l.projetos.map(x => { const ps = T('tarefas').filter(t => !t.abandonada && (t.projeto_id === x.id || (byId('projetos', t.projeto_id) || {}).pai_id === x.id)); // a frente conta os projetos de dentro
    return mtItemHTML('projetos', x, '<button type="button" class="mt-nm" data-act="nav" data-r="geral/' + (x.tipo === 'projeto' ? 'p:' : 'f:') + x.id + '">' + esc(x.nome) + '</button>',
      (x.tipo === 'projeto' ? 'projeto' : 'frente') + ' · ' + ps.filter(t => t.concluida).length + ' de ' + mtN(ps.length, 'tarefa feita', 'tarefas feitas') + (x.prazo ? ' · até ' + fmtDataBR(x.prazo) : ''),
      '<button class="btn small" data-act="mt-nova-tarefa" data-id="' + m.id + '" data-proj="' + x.id + '" aria-label="Criar tarefa em ' + esc(x.nome) + '">' + mtIco('plus') + ' Tarefa</button>', true); }).join('');
  const rots = l.rotinas.map(h => { const e = MetasCalc.esforco({ metaId: m.id, ini: sem, fim: addDias(sem, 6), habitos: [h], registros: T('habito_registros') });
    return mtItemHTML('habitos', h, '<button type="button" class="mt-nm" data-act="hab-edit" data-id="' + h.id + '">' + esc(h.nome) + '</button>', e.feitas + ' de ' + e.previstas + ' nesta semana' + (h.hora ? ' · ' + fmtHora(h.hora) : ''), '', true); }).join('');
  const linha = t => '<div class="mt-ta">' + linhaTarefa(t, { semMeta: true }) + (t.meta_id === m.id ? '<button class="iconbtn" data-act="mt-soltar" data-t="tarefas" data-id="' + t.id + '" aria-label="Desligar ' + esc(t.titulo) + ' da meta">' + mtIco('link-slash') + '</button>' : '') + '</div>';
  const ab = ordenar(l.tarefas.filter(aberta), ordLista), fe = ordenar(l.tarefas.filter(t => t.concluida), t => t.concluida_em || '', true);
  const bloco = (nome, n, corpo, vazio) => '<h2 class="mt-h">' + nome + (n ? ' <span>' + n + '</span>' : '') + '</h2>' + (corpo || '<p class="muted small">' + vazio + '</p>');
  return voltar + metaCardHTML(m, '<dl class="mt-dl">' + dl + '</dl>') + aviso + '<div class="mt-bts">' + acoes + bt('meta-excluir', 'trash', 'Excluir') + '</div>'
    + '<h2 class="mt-h">O que faz esta meta andar</h2><div class="mt-bts">' + mtBotoesCriar(m.id) + '</div>'
    + bloco('Projetos', l.projetos.length, projs, 'Nenhum projeto ligado.') + bloco('Rotinas', l.rotinas.length, rots, 'Nenhuma rotina ligada.')
    + bloco('Tarefas', ab.length, ab.map(linha).join(''), 'Nenhuma tarefa aberta.')
    + (fe.length ? '<details class="help"><summary>' + mtIco('circle-check') + ' Tarefas feitas (' + fe.length + ')</summary>' + fe.map(linha).join('') + '</details>' : '') + hist;
}

/* ---------- organizar o que já existe ---------- */
const mtSel = new Set(); // tarefas marcadas; sobrevive ao redesenho
let mtSelMeta = '';
function mtLigarHTML() {
  const ts = mtTarefasSemMeta(), ids = new Set(ts.map(t => t.id)), man = T('tarefas').filter(t => aberta(t) && (t.etiquetas || []).includes(ETQ_MANUTENCAO));
  for (const id of [...mtSel]) if (!ids.has(id)) mtSel.delete(id);
  const grupos = new Map();
  for (const t of ordenar(ts, ordLista)) { const f = frenteDe(t), k = f ? f.id : ''; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(t); }
  const sub = t => [(projetoFimDe(t) || {}).nome, t.projeto_id ? '' : areaNome(t.area_id), t.vencimento ? relData(t.vencimento) : ''].filter(Boolean).map(esc).join(' · ');
  const linha = t => '<div class="mt-lt"><label class="mt-ck"><input type="checkbox" data-chg="mt-sel" data-id="' + t.id + '"' + (mtSel.has(t.id) ? ' checked' : '') + '><span><b>' + esc(t.titulo) + '</b><small>' + sub(t) + '</small></span></label>'
    + '<button class="btn small ghost" data-act="mt-manut" data-id="' + t.id + '" aria-label="É manutenção: ' + esc(t.titulo) + '">' + mtIco('wrench') + ' É manutenção</button></div>';
  const corpo = ordenar([...grupos.keys()], k => k ? norm(byId('projetos', k).nome) : '~').map(k => { const f = byId('projetos', k), l = grupos.get(k), todas = l.every(t => mtSel.has(t.id));
    return '<section class="mt-fr"><header><h2>' + esc(f ? f.nome : 'Sem frente') + ' <span>' + l.length + '</span></h2><button class="btn small" data-act="mt-sel-grupo" data-f="' + k + '">' + (todas ? 'Desmarcar' : 'Marcar todas') + '</button>'
      + (f ? '<button class="btn small" data-act="mt-ligar-frente" data-id="' + k + '">' + mtIco('link') + ' Ligar frente inteira</button>' : '') + '</header>' + l.map(linha).join('') + '</section>'; }).join('');
  const ops = mtOpcoes(null, 'Escolha a meta'); if (!ops.some(o => o.v === mtSelMeta)) mtSelMeta = '';
  return '<button class="btn ghost mt-volta" data-act="nav" data-r="metas">' + mtIco('arrow-left') + ' Metas</button><header class="pg-h"><div class="pg-t"><h1>Organizar tarefas</h1><span class="pg-s">' + mtN(ts.length, 'tarefa aberta sem meta', 'tarefas abertas sem meta') + '</span></div></header>'
    + '<p class="muted mt-ex">Marque as que ajudam uma meta e ligue todas de uma vez. O que só mantém a vida funcionando é manutenção, e está tudo bem.</p>'
    + (corpo || vazioHTML('Tudo organizado.', 'Nenhuma tarefa aberta está sem meta.'))
    + (man.length ? '<details class="help"><summary>' + mtIco('wrench') + ' Manutenção (' + man.length + ')</summary>' + man.map(t => '<div class="mt-it"><div class="mt-itx"><b>' + esc(t.titulo) + '</b><small>' + sub(t) + '</small></div><button class="btn small ghost" data-act="mt-manut-volta" data-id="' + t.id + '">Voltar</button></div>').join('') + '</details>' : '')
    + (ts.length ? '<div class="mt-barra"' + (mtSel.size ? '' : ' hidden') + '><select class="select" data-chg="mt-sel-meta" aria-label="Meta que recebe as tarefas marcadas">' + mtOptHTML(ops, mtSelMeta) + '</select>'
      + '<div><button class="btn" data-act="mt-manut">' + mtIco('wrench') + ' Manutenção</button><button class="btn primary" data-act="mt-ligar-sel">' + mtIco('link') + ' Ligar <span id="mt-n">' + mtSel.size + '</span></button></div></div>' : '');
}
act('mt-sel', el => { if (el.checked) mtSel.add(el.dataset.id); else mtSel.delete(el.dataset.id); // sem redesenhar: o foco e a rolagem ficam
  const b = $('.mt-barra'); if (b) { b.hidden = !mtSel.size; $('#mt-n').textContent = mtSel.size; } });
act('mt-sel-meta', el => { mtSelMeta = el.value; });
act('mt-sel-grupo', el => {
  const l = mtTarefasSemMeta().filter(t => ((frenteDe(t) || {}).id || '') === el.dataset.f), todas = l.every(t => mtSel.has(t.id));
  l.forEach(t => todas ? mtSel.delete(t.id) : mtSel.add(t.id)); mtRedesenhar();
});
act('mt-ligar-sel', () => { const m = byId('metas', mtSelMeta); if (!m) { mtAviso('Escolha a meta que recebe as tarefas.'); return; } const ids = [...mtSel]; mtSel.clear(); mtLigar(ids.map(id => ['tarefas', id]), m); });
act('mt-manut', el => { // com data-id, só aquela; sem, todas as marcadas
  const ids = el.dataset.id ? [el.dataset.id] : [...mtSel]; ids.forEach(id => mtSel.delete(id));
  mtAplicar(ids.map(id => ({ t: 'tarefas', id, patch: { etiquetas: [...(byId('tarefas', id).etiquetas || []), ETQ_MANUTENCAO] } })), mtN(ids.length, 'tarefa marcada', 'tarefas marcadas') + ' como manutenção.');
});
act('mt-manut-volta', el => mtAplicar([{ t: 'tarefas', id: el.dataset.id, patch: { etiquetas: (byId('tarefas', el.dataset.id).etiquetas || []).filter(e => e !== ETQ_MANUTENCAO) } }], 'Voltou para a lista.'));
act('mt-ligar-frente', el => {
  const f = byId('projetos', el.dataset.id); if (!f) return;
  const herdaria = T('tarefas').filter(t => aberta(t) && !metaDe(t) && (frenteDe(t) || {}).id === f.id), man = herdaria.filter(t => (t.etiquetas || []).includes(ETQ_MANUTENCAO)).length;
  modal('<div class="bx-h"><div class="h2">Ligar ' + esc(f.nome) + ' inteira</div><button class="iconbtn" data-act="m-close" aria-label="Fechar">' + mtIco('xmark') + '</button></div>'
    + '<p class="muted"><b>' + mtN(herdaria.length, 'tarefa aberta passa', 'tarefas abertas passam') + '</b> a contar para a meta, e as próximas que você criar nesta frente também.'
    + (man ? ' Isso inclui ' + mtN(man, 'marcada', 'marcadas') + ' como manutenção.' : '') + ' Projeto ou tarefa com meta própria não muda.</p>'
    + '<div class="field"><label for="mt-fr-meta">Meta</label><select class="select" id="mt-fr-meta">' + mtOptHTML(mtOpcoes(null, 'Escolha a meta')) + '</select></div>'
    + '<div class="bx-foot"><button class="btn ghost" data-act="m-close">Cancelar</button><button class="btn primary" id="mt-fr-ok">Ligar frente</button></div>',
    { onMount: ov => { ov.querySelector('#mt-fr-ok').onclick = () => { const m = byId('metas', ov.querySelector('#mt-fr-meta').value); if (!m) { mtAviso('Escolha a meta.'); return; }
      closeModal(); mtAplicar([{ t: 'projetos', id: f.id, patch: { meta_id: m.id } }], esc(f.nome) + ' ligada a ' + esc(m.nome) + ': ' + mtN(herdaria.length, 'tarefa', 'tarefas') + '.'); }; } });
});

addCSS('.mt-nm{border:none;background:none;color:var(--txt);font-family:inherit;padding:0;text-align:left;cursor:pointer;min-width:0;overflow-wrap:anywhere}.card-h .mt-nm{font-size:15px;font-weight:600}.mt-nm:hover{color:var(--acc-txt)}'
  + '.cm-meta{max-width:100%}.cm-meta span{max-width:150px}.mt-her{font-size:12px;color:var(--txt2);align-self:center}.g-min{margin:8px 0 0;font-size:13px;color:var(--txt2)}'
  + '.mt-pg{max-width:860px}.mt-ac{flex-wrap:wrap}.mt-abas{display:flex;margin:8px 0 12px}.mt-abas button{flex:1}'
  + '.mt-passo{display:flex;align-items:center;gap:8px;margin-bottom:8px}.mt-passo>div{flex:1;text-align:center;font-size:15px}.mt-passo small{display:block;color:var(--txt2);font-size:12px}'
  + '.mt-frase{display:flex;align-items:center;gap:12px;width:100%;min-height:44px;padding:12px 14px;margin-bottom:14px;border:none;border-left:3px solid var(--acc);background:var(--raised);color:var(--txt);font-family:var(--serif);font-size:17px;line-height:1.4;text-align:left;cursor:pointer}'
  + '.mt-frase>span:first-child{flex:1;min-width:0;overflow-wrap:anywhere}.mt-frase>i{color:var(--txt3);font-size:13px}'
  + '.mt-h{display:flex;align-items:center;gap:8px;font-size:15px;font-weight:600;margin:24px 0 10px}.mt-h>span{font-size:12.5px;font-weight:400;color:var(--txt2)}.mt-h>.grp-dot{flex:none}'
  + '.mt-ex{margin:0 0 14px;max-width:65ch}.mt-esf{margin:10px 0 0;font-size:13px;color:var(--txt2)}.mt-vaga,.mt-retro{width:100%}.mt-retro{margin-top:20px}.mt-kpi{margin-bottom:4px}'
  + '@media(max-width:520px){.mt-kpi{grid-template-columns:repeat(3,minmax(0,1fr))}.mt-ac{width:100%}.mt-ac .btn{flex:1 1 auto}}'
  + '.mt-obj{margin-bottom:14px}.mt-obj>header{display:flex;align-items:center;gap:8px;min-height:44px}.mt-obj h3{flex:1;min-width:0;margin:0;font-size:14px;font-weight:500;color:var(--txt2);overflow-wrap:anywhere}'
  + '.mt-volta{margin:6px 0 8px -12px}.mt-dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:12px 16px;margin:16px 0 0;padding-top:14px;border-top:1px solid var(--line)}.mt-dl dt{font-size:12px;color:var(--txt2)}.mt-dl dd{margin:2px 0 0;font-size:14px;overflow-wrap:anywhere}'
  + '.mt-bts,.mt-tris{display:flex;flex-wrap:wrap;gap:8px}.mt-tris .chip{flex:1;justify-content:center}.mt-esc{display:flex;flex-direction:column;gap:8px}.mt-esc .btn{white-space:normal;justify-content:flex-start;height:auto;min-height:44px;padding:8px 12px;text-align:left}.mt-esc .btn span{min-width:0;overflow-wrap:anywhere}'
  + '@media(max-width:520px){.mt-pg .mt-bts{display:grid;grid-template-columns:1fr 1fr}.mt-pg .mt-bts .btn{padding:0 8px;font-size:13px}}'
  + '.mt-it{display:flex;align-items:center;gap:8px;min-height:52px;padding:6px 0;border-bottom:1px solid var(--line)}.mt-itx{flex:1;min-width:0}.mt-itx b{display:block;font-size:14px;font-weight:500;overflow-wrap:anywhere}.mt-itx b .mt-nm{font-size:14px;font-weight:500}.mt-itx small{display:block;color:var(--txt2);font-size:12px;overflow-wrap:anywhere}'
  + '.mt-ta{display:flex;align-items:flex-start;border-bottom:1px solid var(--line)}.mt-ta>.tr{flex:1;min-width:0;border-bottom:none}'
  + '.mt-ck{display:flex;align-items:center;gap:12px;flex:1;min-width:0;min-height:48px;padding:6px 0;cursor:pointer}.mt-ck input{flex:none;width:22px;height:22px;accent-color:var(--acc)}.mt-ck span{min-width:0}.mt-ck b{display:block;font-size:14px;font-weight:450;overflow-wrap:anywhere}.mt-ck small{display:block;color:var(--txt2);font-size:12px}'
  + '.mt-lig{margin-top:10px;max-height:46dvh;overflow-y:auto}.mt-gh{font-size:13px;margin:14px 0 2px}.mt-gh span{color:var(--txt2);font-weight:400}'
  + '.mt-fr{margin-bottom:22px}.mt-fr>header{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding-bottom:6px;border-bottom:1px solid var(--line-strong)}.mt-fr h2{flex:1 1 100%;font-size:15px;font-weight:600;margin:0}.mt-fr h2 span{color:var(--txt2);font-weight:400;font-size:12.5px}'
  + '.mt-lt{display:flex;align-items:center;gap:8px;border-bottom:1px solid var(--line)}@media(max-width:520px){.mt-lt{flex-wrap:wrap;gap:0}.mt-lt .mt-ck{flex-basis:100%}.mt-lt .btn{margin-left:20px}}'
  + '.mt-barra{position:sticky;bottom:12px;z-index:20;display:flex;flex-wrap:wrap;gap:8px;padding:12px;background:var(--elev);border:1px solid var(--line-strong);border-radius:var(--r-md);box-shadow:var(--shadow-pop)}.mt-barra[hidden]{display:none}.mt-barra .select{flex:1 1 200px;min-width:0}.mt-barra>div{display:flex;gap:8px;flex:1 1 auto}.mt-barra .btn{flex:1}'
  + '@media(max-width:899px){.mt-barra{bottom:calc(var(--tabbar-h) + env(safe-area-inset-bottom) + 12px)}}'
  + '.ag-ro{border-style:solid;border-width:1px}.ag-ro.feita,.al-i.feita .al-c b{opacity:.6;text-decoration:line-through}');

reg('metas', {
  titulo: 'Metas',
  render: params => '<div class="pg mt-pg">' + (params[0] === 'ver' ? mtVerHTML(params[1]) : params[0] === 'ligar' ? mtLigarHTML() : params[0] === 'ano' ? mtAnoHTML(params) : params[0] === 'fila' ? mtFilaHTML() : mtTrimestreHTML(params)) + '</div>'
});
