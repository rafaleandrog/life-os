'use strict';
/* ============ FECHAMENTO DA SEMANA E REVISÃO DO TRIMESTRE (Fase 5) ============
   Rotas #/revisao/semanal[/sábado] e #/revisao/trimestre[/ano-tri]; quem chama é a tela-revisao.js.
   Tudo é gravado só no Concluir, menos o valor das metas e as decisões das atrasadas, que valem na hora
   e têm desfazer. O rascunho fica em FLAGS.rascunhos (neste aparelho) até concluir. */

const fsIco = n => '<i class="fa-solid fa-' + n + '" aria-hidden="true"></i>';
const fsRedesenha = () => render({ manterScroll: true, semFade: true });
const fsPct = x => x === null || x === undefined ? '—' : Math.round(x * 100) + '%';
const fsPlural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
const fsLista = x => Array.isArray(x) ? x : [];
const fsPeriodo = (ini, fim) => fmtDM(ini) + ' a ' + fmtDM(fim);
const fsNumero = v => fmtNum(v, 2);

/* ---- rascunho ---- */
const fsUid = () => (usuarioAtual() || {}).id || S.vistos.uid || null;
function fsRascunhoLer(chave, inicial) {
  const r = (FLAGS.rascunhos || {})[chave];
  const u = fsUid();
  return r && (!r.uid || !u || r.uid === u) ? r : { uid: u, passo: 1, ...inicial() }; // o de outra conta não aparece
}
function fsRascunhoGravar(chave, r) {
  const todos = { ...(FLAGS.rascunhos || {}), [chave]: { ...r, uid: r.uid || fsUid(), em: nowISO() } };
  // guarda só os mais recentes: semana atual e anterior, trimestre atual e anterior
  const velhas = ordenar(Object.keys(todos), k => todos[k].em || '', true).slice(4);
  for (const k of velhas) delete todos[k];
  FLAGS.rascunhos = todos; saveFlags();
}
function fsRascunhoApagar(chave) { if (FLAGS.rascunhos) { delete FLAGS.rascunhos[chave]; saveFlags(); } }

/* ============ SEMANA ============ */
const fsRevisoesDe = (tipo, fim) => ordenar(T('revisoes').filter(r => r.tipo === tipo && r.periodo_fim === fim), r => r.criado_em || '', true);
const fsRevisaoDe = (tipo, fim) => fsRevisoesDe(tipo, fim)[0] || null;
/* Quando o aviso da semana `fim` começa: o próprio sábado, ou o dia escolhido logo depois dele */
function fsSemanaVenceu(fim) {
  const c = fechamentoSemanaCfg(), dia = Math.min(6, Math.max(0, Math.round(Number(c.dia)) || 0));
  const abre = dia === 6 ? fim : addDias(fim, dia + 1), hora = hmParaMin(c.hora), h = spHoje();
  return h > abre || (h === abre && spAgoraMin() >= (Number.isFinite(hora) ? hora : 1080));
}
/* A semana da tela: a última que acabou ou, se pedida na rota, a anterior a ela */
function fsSemanaDaRota(param) {
  const s = MetasCalc.semanaRevisada(spHoje()), ant = addDias(s.fim, -7);
  return param === ant ? { ini: addDias(ant, -6), fim: ant } : s;
}
function fsAvisosHTML() {
  const { ini, fim } = MetasCalc.semanaRevisada(spHoje()), tri = fsTriDevido();
  const min = Number(fechamentoSemanaCfg().min);
  return (fsSemanaVenceu(fim) && !fsRevisaoDe('semanal', fim)
      ? avisoHTML('acc', 'data-act="nav" data-r="revisao/semanal"', 'compass', 'Fechar a semana de ' + fsPeriodo(ini, fim) + (min > 0 ? ' (cerca de ' + Math.round(min) + ' min)' : '')) : '')
    + (tri && !fsRevisaoDe('trimestral', tri.fim)
      ? avisoHTML('acc', 'data-act="nav" data-r="revisao/trimestre"', 'flag-checkered', 'Revisar o ' + fsTriNome(tri)) : '');
}
/* com a Principal aberta, o aviso entra sozinho quando chega a hora */
let _fsAviso = null;
setInterval(() => { try {
  const a = fsAvisosHTML(), mudou = _fsAviso !== null && a !== _fsAviso; _fsAviso = a;
  if (mudou && rotaAtual().nome === 'hoje' && !document.hidden && !_modals.length) fsRedesenha();
} catch (_) {} }, 30000);

const fsChaveSemana = fim => 'semana:' + fim;
function fsRascunhoSemana(fim) {
  return fsRascunhoLer(fsChaveSemana(fim), () => {
    const rev = fsRevisaoDe('semanal', fim), r = objOu(rev && rev.respostas), m = objOu(rev && rev.metricas);
    const dec = {}; // decisões de um fechamento anterior: valem para o esforço, sem botão de desfazer
    for (const p of fsLista(m.pendencias)) if (p && p.id) dec[p.id] = { ...p, antigo: true };
    return { q1: r.q1 || '', q2: r.q2 || '', q3: r.q3 || '', totais: {}, dec, focos: fsFocosAnteriores(rev) };
  });
}
function fsEditaSemana(fim, fn) { const r = fsRascunhoSemana(fim); fn(r); fsRascunhoGravar(fsChaveSemana(fim), r); return r; }
/* focos já gravados que ainda existem como tarefa; a revisão antiga só guardava o título */
function fsFocosAnteriores(rev) {
  const r = objOu(rev && rev.respostas);
  if (Array.isArray(r.focos)) return r.focos.filter(f => f && byId('tarefas', f.id));
  const usados = new Set();
  return fsLista(r.prioridades).map(titulo => {
    const t = ordenar(T('tarefas').filter(x => x.origem === 'revisao_semanal' && x.titulo === titulo && !x.abandonada && !usados.has(x.id)), x => x.criado_em || '', true)[0];
    if (t) usados.add(t.id);
    return t && { id: t.id, titulo, meta_id: t.meta_id || null, criada: true };
  }).filter(Boolean);
}
const fsFimNaTela = () => { const e = $('#main .fs[data-fim]'); return e ? e.dataset.fim : MetasCalc.semanaRevisada(spHoje()).fim; };

/* ---- números da semana ---- */
/* As tarefas como estavam antes do fechamento: remarcar uma atrasada não pode apagar que ela estava prevista na semana */
function fsTarefasDaSemana(r, rev) {
  const de = {};
  for (const f of fsLista(objOu(rev && rev.respostas).focos)) if (f && f.antes) de[f.id] = f.antes.vencimento;
  for (const [id, d] of Object.entries(r.dec || {})) de[id] = d.de;
  return T('tarefas').map(t => t.id in de ? { ...t, vencimento: de[t.id], abandonada: t.abandonada && !(r.dec[t.id] && r.dec[t.id].acao === 'abandonar') } : t);
}
const fsMetaManual = m => m.tipo !== 'sim_nao' && !VINCULOS_META.some(v => v[0] && v[0] === m.vinculo_tipo);
function fsFotoMeta(m) {
  const p = metaProgresso(m);
  return { id: m.id, nome: m.nome, tipo: m.tipo || 'numero', unidade: m.unidade || null, atual: p.semDados ? null : p.atual, alvo: p.alvo,
    pct: p.semDados ? null : p.pct, feitas: p.passos ? p.passos.feitas : null, total: p.passos ? p.passos.total : null, status: p.status };
}
function fsMissoes(ini, fim) {
  const lista = ordenar(T('dias').filter(d => d.data >= ini && d.data <= fim && (d.missao_id || d.missao_tipo)), d => d.data).map(d => {
    const item = byId('tarefas', d.missao_id) || byId('habitos', d.missao_id);
    return { data: d.data, nome: item ? item.titulo || item.nome : null, resultado: d.missao_resultado || null, motivo: d.missao_motivo || null };
  });
  const n = k => lista.filter(x => x.resultado === k).length;
  return { completas: n('completa'), minimas: n('minima'), nao_feitas: n('nao_feita'), sem_resposta: n(null), lista };
}
function fsPlacar(ini, fim, r) {
  const rev = fsRevisaoDe('semanal', fim), tarefas = fsTarefasDaSemana(r, rev);
  const metas = MetasCalc.metasChave(T('metas'), fim);
  // refazendo: a meta que contou na semana continua no placar, mesmo batida ou encerrada depois
  for (const x of fsLista(objOu(rev && rev.metricas).metas)) { const m = x && byId('metas', x.id); if (m && !metas.includes(m)) metas.push(m); }
  const base = { ini, fim, tarefas, projetoPorId };
  const feitasNaSemana = tarefas.filter(t => t.concluida && t.concluida_em && fsDia(t.concluida_em) >= ini && fsDia(t.concluida_em) <= fim);
  return {
    metas, missoes: fsMissoes(ini, fim),
    esforco: Object.fromEntries(metas.map(m => [m.id, MetasCalc.esforco({ ...base, metaId: m.id, habitos: T('habitos'), registros: T('habito_registros') })])),
    alinhamento: { ...MetasCalc.alinhamento({ ...base, idsChave: metas.map(m => m.id), minutosDe: duracaoMin }), sem_duracao: feitasNaSemana.filter(t => !duracaoMin(t)).length }
  };
}
const fsDia = ts => String(ts).length === 10 ? ts : spPartes(ts).data;
const fsEsforcoTxt = e => e && e.previstas ? e.feitas + ' de ' + fsPlural(e.previstas, 'prevista', 'previstas') : 'nada previsto na semana';
const fsAlinhamentoTxt = a => a && a.total ? fmtHoras(a.min) + ' de ' + fmtHoras(a.total) + ' concluídas foram para as metas-chave' : 'nenhuma tarefa concluída com duração estimada';
function fsValorTxt(x) { // x = fsFotoMeta
  if (x.tipo === 'sim_nao') return x.total ? x.feitas + ' de ' + fsPlural(x.total, 'tarefa', 'tarefas') : 'nenhuma tarefa ligada';
  const un = x.unidade ? ' ' + x.unidade : '';
  return x.atual === null || x.atual === undefined ? 'sem dados, alvo ' + fsNumero(x.alvo) + un : fsNumero(x.atual) + ' de ' + fsNumero(x.alvo) + un;
}
const fsBarra = (pct, cls) => '<div class="bar" role="presentation"><i class="' + (cls || '') + '" style="width:' + Math.round((pct || 0) * 100) + '%"></i></div>';
const fsMissaoTxt = { completa: ['circle-check', 'completa'], minima: ['circle-half-stroke', 'versão mínima'], nao_feita: ['circle-xmark', 'não feita'] };
function fsMissoesHTML(ms) {
  const lista = fsLista(ms && ms.lista);
  if (!lista.length) return '<p class="fs-v">Nenhuma missão escolhida nesta semana.</p>';
  const partes = [[ms.completas, 'completa', 'completas'], [ms.minimas, 'na versão mínima', 'na versão mínima'], [ms.nao_feitas, 'não feita', 'não feitas'], [ms.sem_resposta, 'sem resposta', 'sem resposta']]
    .filter(p => p[0]).map(p => fsPlural(...p));
  return '<p class="fs-n">' + partes.join(', ') + '</p><ul class="fs-ul">' + lista.map(x => {
    const [ic, tx] = fsMissaoTxt[x.resultado] || ['circle-question', 'sem resposta'];
    return '<li><span class="fs-dt">' + DIAS_SEM[pDate(x.data).getDay()] + ' ' + fmtDM(x.data) + '</span><span class="fs-tx">' + (x.nome ? esc(x.nome) : 'Item que não existe mais')
      + '<small>' + fsIco(ic) + ' ' + tx + (x.motivo ? ': ' + esc(x.motivo) : '') + '</small></span></li>';
  }).join('') + '</ul>';
}
const fsSecao = (icone, titulo, corpo, cls) => '<section class="card fs-c' + (cls ? ' ' + cls : '') + '"><h2 class="h2">' + fsIco(icone) + ' ' + titulo + '</h2>' + corpo + '</section>';
const fsConvite = txt => '<p class="fs-v">' + txt + '</p><button type="button" class="btn" data-act="nav" data-r="metas">' + fsIco('bullseye') + ' Escolher metas-chave</button>';

/* ---- passo 1: placar ---- */
function fsMetaCard(m, e, r) {
  const x = fsFotoMeta(m), p = metaProgresso(m), manual = fsMetaManual(m) && metaAtiva(m);
  let h = '<div class="fs-mh"><h3>' + esc(m.nome) + '</h3>' + (p.atingida || p.status === 'batida' ? '<span class="badge ok">alvo alcançado</span>' : '') + '<b>' + fsPct(x.pct) + '</b></div>'
    + fsBarra(x.pct, p.atingida ? 'ok' : '')
    + '<p class="fs-n">' + esc(p.semDados && m.tipo !== 'sim_nao' ? metaSemDadosTxt(m, p) + ', alvo ' + fsNumero(p.alvo) + (m.unidade ? ' ' + m.unidade : '') : fsValorTxt(x)) + '</p>';
  if (manual) h += '<label class="fs-lb" for="fs-t-' + m.id + '">Total até agora' + (m.unidade ? ' (' + esc(m.unidade) + ')' : '') + '</label>'
    + '<div class="fs-row"><input class="input" type="number" step="any" id="fs-t-' + m.id + '" data-inp="fs-total" data-id="' + m.id + '" value="' + esc(r.totais[m.id] ?? x.atual) + '">'
    + '<button type="button" class="btn" data-act="fs-total-salvar" data-id="' + m.id + '">' + fsIco('check') + ' Atualizar</button></div>';
  if (m.tipo === 'sim_nao') {
    const ts = T('tarefas').filter(t => !t.abandonada && (metaDe(t) || {}).id === m.id), abertas = ordenar(ts.filter(aberta), t => (t.vencimento || '9999') + prioDe(t));
    h += abertas.slice(0, 5).map(t => linhaTarefa(t)).join('') + (abertas.length > 5 ? '<p class="fs-v">e mais ' + (abertas.length - 5) + ' em aberto.</p>' : '');
  }
  return '<section class="card fs-c">' + h + '<p class="fs-n fs-es">' + fsIco('dumbbell') + ' Esforço da semana: <b>' + fsEsforcoTxt(e) + '</b>' + (e && e.previstas ? ' (' + fsPct(e.pct) + ')' : '') + '</p></section>';
}
function fsPassoPlacar(ini, fim, r) {
  const pl = fsPlacar(ini, fim, r), a = pl.alinhamento;
  return (pl.metas.length ? pl.metas.map(m => fsMetaCard(m, pl.esforco[m.id], r)).join('')
      : fsSecao('bullseye', 'Metas-chave', fsConvite('Você ainda não escolheu as metas-chave deste trimestre. Dá para fechar a semana assim mesmo.')))
    + fsSecao('flag', 'Missões da semana', fsMissoesHTML(pl.missoes))
    + fsSecao('compass-drafting', 'Alinhamento', '<div class="fs-mh"><p class="fs-n">' + fsAlinhamentoTxt(a) + '</p><b>' + fsPct(a.pct) + '</b></div>' + fsBarra(a.pct)
      + (a.sem_duracao ? '<p class="fs-v">' + fsPlural(a.sem_duracao, 'tarefa concluída sem duração ficou fora da conta.', 'tarefas concluídas sem duração ficaram fora da conta.') + '</p>' : ''));
}
act('fs-total', el => fsEditaSemana(fsFimNaTela(), r => { r.totais[el.dataset.id] = el.value; }));
/* grava a diferença entre o total informado e o que já está registrado; devolve os registros criados */
function fsGravarTotais(fim, ids) {
  const r = fsRascunhoSemana(fim), feitos = [];
  for (const id of ids || Object.keys(r.totais)) {
    const m = byId('metas', id), v = r.totais[id];
    if (!m || v === undefined || String(v).trim() === '' || !Number.isFinite(Number(v))) continue;
    const dif = MetasCalc.diferencaParaTotal(m, T('meta_registros'), v);
    if (dif) feitos.push(dbUpsert('meta_registros', { meta_id: id, data: spHoje(), valor: dif, nota: 'Fechamento da semana' }).id);
  }
  fsEditaSemana(fim, x => { for (const id of ids || Object.keys(x.totais)) delete x.totais[id]; });
  if (feitos.length) toast(feitos.length === 1 ? 'Valor da meta atualizado.' : feitos.length + ' metas atualizadas.', { icone: fsIco('circle-check'), undo: () => { feitos.forEach(id => dbDelete('meta_registros', id)); fsRedesenha(); } });
  return feitos.length;
}
act('fs-total-salvar', el => {
  const id = el.dataset.id, campo = $('#fs-t-' + id), fim = fsFimNaTela();
  if (!campo || campo.value.trim() === '' || !Number.isFinite(Number(campo.value))) { toast('Informe o total em número.'); return; }
  fsEditaSemana(fim, r => { r.totais[id] = campo.value; });
  if (!fsGravarTotais(fim, [id])) toast('O total já era esse.');
  fsRedesenha();
});

/* ---- passo 2: pendências ---- */
const fsAcaoTxt = { hoje: 'para hoje', reagendar: 'remarcada', backlog: 'no backlog', abandonar: 'abandonada' };
const fsAcaoIco = { hoje: 'sun', reagendar: 'calendar', backlog: 'layer-group', abandonar: 'dove' };
function fsPendentes(r) {
  const h = spHoje(), focos = new Set(r.focos.map(f => f.id));
  return ordenar(T('tarefas').filter(t => aberta(t) && t.vencimento && t.vencimento < h && !focos.has(t.id)), t => t.vencimento + prioDe(t));
}
const fsFaltamTxt = n => n === 1 ? 'Falta decidir 1 tarefa atrasada' : 'Faltam decidir ' + n + ' tarefas atrasadas';
const fsDecisaoTxt = d => fsAcaoTxt[d.acao] + (d.acao === 'reagendar' && d.para ? ' para ' + fmtDM(d.para) : '');
function fsPassoPendencias(r) {
  const pend = fsPendentes(r), dec = Object.entries(r.dec).filter(([id, d]) => !d.antigo && byId('tarefas', id));
  return fsSecao('clock-rotate-left', 'Tarefas atrasadas', pend.length
      ? '<p class="fs-n" role="status">' + fsFaltamTxt(pend.length) + '. Dá para seguir e decidir depois.</p>' + pend.map(t => {
        const m = metaDe(t);
        return '<div class="fs-pd">' + linhaTarefa(t) + '<div class="fs-row">' + (m ? '<span class="fs-mt">' + fsIco('bullseye') + ' ' + esc(m.nome) + '</span>' : '<span class="fs-mt"></span>')
          + '<button type="button" class="btn" data-act="fs-decidir" data-id="' + t.id + '">Decidir</button></div></div>'; }).join('')
      : '<p class="fs-v">' + fsIco('circle-check') + ' Nenhuma tarefa atrasada sem decisão.</p>')
    + (dec.length ? fsSecao('list-check', 'Decididas neste fechamento', dec.map(([id, d]) => '<div class="fs-li"><span class="fs-tx">' + esc(byId('tarefas', id).titulo) + '<small>' + fsIco(fsAcaoIco[d.acao]) + ' ' + fsDecisaoTxt(d) + '</small></span>'
      + '<button type="button" class="btn ghost" data-act="fs-desfazer" data-id="' + id + '">Desfazer</button></div>').join('')) : '');
}
function fsDesfazerDecisao(fim, id) {
  const d = fsRascunhoSemana(fim).dec[id];
  if (d && d.antes && byId('tarefas', id)) dbPatch('tarefas', id, { ...d.antes });
  if (d) fsEditaSemana(fim, r => { if (d.anterior) r.dec[id] = d.anterior; else delete r.dec[id]; });
  fsRedesenha();
}
act('fs-desfazer', el => fsDesfazerDecisao(fsFimNaTela(), el.dataset.id));
act('fs-decidir', el => {
  const fim = fsFimNaTela(), id = el.dataset.id;
  abrirRollover(id, (acao, antes) => {
    const t = byId('tarefas', id);
    fsEditaSemana(fim, r => {
      const ant = r.dec[id] || null;
      r.dec[id] = { id, titulo: t.titulo, acao, de: ant ? ant.de : antes.vencimento, para: t.vencimento || null, antes, anterior: ant };
    });
    fsRedesenha();
    toast('Tarefa ' + fsDecisaoTxt(fsRascunhoSemana(fim).dec[id]) + '.', { icone: fsIco(fsAcaoIco[acao]), undo: () => fsDesfazerDecisao(fim, id) });
  }, { backlog: true });
});

/* ---- passo 3: próxima semana ---- */
function fsMetasDoFoco(dia) {
  const chave = MetasCalc.metasChave(T('metas'), dia);
  return { chave, opcoes: chave.length ? chave : T('metas').filter(metaAtiva) };
}
const fsDiaTxt = dia => (pDate(dia).getDay() === 1 ? 'na segunda-feira' : 'hoje') + ', ' + fmtDM(dia);
function fsPassoProxima(fim, r) {
  const dia = diaDasPrioridades(fim), { chave, opcoes } = fsMetasDoFoco(dia), cheio = r.focos.length >= 3, usados = new Set(r.focos.map(f => f.id));
  const nomeMeta = id => { const m = byId('metas', id); return m ? '<small>' + fsIco('bullseye') + ' ' + esc(m.nome) + '</small>' : ''; };
  const escolhidos = r.focos.map((f, i) => { const t = f.id && byId('tarefas', f.id);
    return '<div class="fs-li"><span class="fs-tx">' + esc(t ? t.titulo : f.titulo) + nomeMeta(t ? (metaDe(t) || {}).id : f.meta_id) + (t && t.concluida ? '<small>' + fsIco('circle-check') + ' já feita</small>' : '') + '</span>'
      + '<button type="button" class="iconbtn" data-act="fs-foco-tirar" data-i="' + i + '" aria-label="Tirar dos focos">' + fsIco('xmark') + '</button></div>'; }).join('');
  const candidatas = cheio ? '' : chave.map(m => {
    const ts = ordenar(T('tarefas').filter(t => aberta(t) && !usados.has(t.id) && (metaDe(t) || {}).id === m.id), t => (t.vencimento || '9999') + prioDe(t));
    if (!ts.length) return '';
    const linha = t => '<button type="button" class="fs-op" data-act="fs-foco-por" data-id="' + t.id + '">' + fsIco('plus') + '<span class="fs-tx">' + esc(t.titulo) + '<small>' + (t.vencimento ? 'vence ' + relData(t.vencimento) : 'sem data') + '</small></span></button>';
    return '<h3 class="fs-gp">' + esc(m.nome) + '</h3>' + ts.slice(0, 5).map(linha).join('')
      + (ts.length > 5 ? '<details class="fs-dt2"><summary>Ver mais ' + (ts.length - 5) + '</summary>' + ts.slice(5).map(linha).join('') + '</details>' : '');
  }).join('');
  const novo = r.novo || {}, pend = fsPendentes(r).length;
  const pergunta = (k, l) => '<label class="fs-lb" for="fs-' + k + '">' + l + '</label><textarea class="textarea" id="fs-' + k + '" rows="2" data-inp="fs-resp" data-k="' + k + '">' + esc(r[k] || '') + '</textarea>';
  return fsSecao('crosshairs', 'Focos da próxima semana', '<p class="fs-n">Até 3. Entram ' + fsDiaTxt(dia) + ', com prioridade P2.</p>'
      + (chave.length ? '' : fsConvite('Sem metas-chave no trimestre, escreva os focos ou escolha as metas antes.'))
      + escolhidos + candidatas
      + (cheio ? '<p class="fs-v">Os 3 focos estão escolhidos.</p>'
        : '<h3 class="fs-gp">Criar um foco novo</h3><form data-sub="fs-foco-novo"><label class="fs-lb" for="fs-novo">O que precisa ser feito</label><input class="input" id="fs-novo" data-inp="fs-novo" autocomplete="off" value="' + esc(novo.titulo || '') + '">'
          + '<label class="fs-lb" for="fs-novo-meta">Meta</label><select class="select" id="fs-novo-meta" data-chg="fs-novo">' + (chave.length ? '' : '<option value="">sem meta</option>')
          + opcoes.map(m => '<option value="' + m.id + '"' + (m.id === novo.meta_id ? ' selected' : '') + '>' + esc(m.nome) + '</option>').join('') + '</select>'
          + '<button type="submit" class="btn fs-larga">' + fsIco('plus') + ' Adicionar foco</button></form>'))
    + fsSecao('pen', 'Para lembrar', '<p class="fs-v">Respostas curtas e opcionais.</p>' + pergunta('q1', 'O que funcionou?') + pergunta('q2', 'O que travou?') + pergunta('q3', 'O que quero lembrar?'))
    + (pend ? '<p class="fs-n">' + fsIco('triangle-exclamation') + ' ' + fsFaltamTxt(pend) + '. Você pode fechar assim mesmo.</p>' : '');
}
act('fs-resp', el => fsEditaSemana(fsFimNaTela(), r => { r[el.dataset.k] = el.value; }));
act('fs-novo', () => fsEditaSemana(fsFimNaTela(), r => { r.novo = { titulo: $('#fs-novo').value, meta_id: $('#fs-novo-meta').value }; }));
act('fs-foco-por', el => {
  const t = byId('tarefas', el.dataset.id); if (!t) return;
  fsEditaSemana(fsFimNaTela(), r => {
    if (r.focos.length >= 3 || r.focos.some(f => f.id === t.id)) return;
    // refazendo: se já era foco, volta com a história dele (criada pelo fechamento, data de antes)
    const era = fsFocosAnteriores(fsRevisaoDe('semanal', fsFimNaTela())).find(f => f.id === t.id);
    r.focos.push(era || { id: t.id, titulo: t.titulo, meta_id: (metaDe(t) || {}).id || null });
  });
  fsRedesenha();
});
act('fs-foco-tirar', el => { fsEditaSemana(fsFimNaTela(), r => { r.focos.splice(Number(el.dataset.i), 1); }); fsRedesenha(); });
act('fs-foco-novo', () => {
  const titulo = $('#fs-novo').value.trim(), meta_id = $('#fs-novo-meta').value || null;
  if (!titulo) { toast('Escreva o foco.'); return; }
  fsEditaSemana(fsFimNaTela(), r => { if (r.focos.length < 3) r.focos.push({ titulo, meta_id }); r.novo = null; });
  fsRedesenha();
});

/* ---- concluir ---- */
/* aplica os focos nas tarefas e devolve o que vai para a revisão */
function fsAplicarFocos(fim, focos, rev) {
  const dia = diaDasPrioridades(fim), hoje0 = spHoje(), antigos = fsFocosAnteriores(rev), ficou = new Set(focos.map(f => f.id).filter(Boolean));
  for (const f of antigos) { // saiu da lista ao refazer
    const t = byId('tarefas', f.id); if (ficou.has(f.id) || !aberta(t)) continue;
    if (f.criada) dbPatch('tarefas', t.id, { abandonada: true }); // criada pelo fechamento: sai das listas, fica no histórico
    else if (f.antes && t.vencimento === f.dia) dbPatch('tarefas', t.id, { ...f.antes }); // mexida depois disso, fica como está
  }
  return focos.map((f, i) => {
    let t = f.id && byId('tarefas', f.id);
    if (f.id && !t) return null; // excluída enquanto o rascunho estava aberto
    if (!t) {
      t = dbUpsert('tarefas', { titulo: f.titulo, prioridade: 2, vencimento: dia, meta_id: f.meta_id || null, area_id: (byId('metas', f.meta_id) || {}).area_id || null, projeto_id: null,
        origem: 'revisao_semanal', ordem: i, urgencia: 'nenhuma', subtarefas: [], etiquetas: [], comentarios: [], links: [], abandonada: false, concluida: false });
      return { id: t.id, titulo: t.titulo, meta_id: t.meta_id, criada: true, dia };
    }
    const base = { ...f, titulo: t.titulo, meta_id: (metaDe(t) || {}).id || null };
    if (!aberta(t)) return { ...base, dia: f.dia || dia };
    // o que já era foco e está em dia não muda: pode ter sido remarcado de propósito
    if (antigos.some(a => a.id === t.id) && t.vencimento && t.vencimento >= hoje0) return { ...base, dia: f.dia || t.vencimento };
    const antes = f.criada ? undefined : f.antes || { vencimento: t.vencimento || null, prioridade: t.prioridade || 4 };
    dbPatch('tarefas', t.id, { vencimento: dia, prioridade: 2 });
    return { ...base, ...(antes ? { antes } : {}), dia };
  }).filter(Boolean);
}
/* grava uma revisão no lugar da que já existir para o período */
function fsGravarRevisao(tipo, ini, fim, metricas, respostas) {
  const [rev, ...repetidas] = fsRevisoesDe(tipo, fim);
  for (const x of repetidas) dbDelete('revisoes', x.id);
  return dbUpsert('revisoes', { ...(rev || {}), tipo, periodo_inicio: ini, periodo_fim: fim, metricas: { ...metricas, fechada_em: nowISO() }, respostas });
}
act('fs-concluir', () => {
  const fim = fsFimNaTela(), ini = addDias(fim, -6);
  fsGravarTotais(fim);
  const r = fsRascunhoSemana(fim), rev = fsRevisaoDe('semanal', fim), pl = fsPlacar(ini, fim, r); // antes dos focos, que mudam datas
  const metricas = { ...metricasSemana(ini, fim),
    metas: pl.metas.map(m => ({ ...fsFotoMeta(m), esforco: pl.esforco[m.id] })), missoes: pl.missoes, alinhamento: pl.alinhamento,
    pendencias: Object.entries(r.dec).map(([id, d]) => ({ id, titulo: d.titulo, acao: d.acao, de: d.de || null, para: d.para || null })), pendencias_abertas: fsPendentes(r).length };
  const focos = fsAplicarFocos(fim, r.focos, rev);
  fsGravarRevisao('semanal', ini, fim, metricas, { q1: r.q1.trim(), q2: r.q2.trim(), q3: r.q3.trim(), prioridades: focos.map(f => f.titulo), focos });
  fsRascunhoApagar(fsChaveSemana(fim));
  nav('hoje');
  toast('Semana fechada.' + (focos.length ? ' ' + fsPlural(focos.length, 'foco', 'focos') + ' ' + fsDiaTxt(diaDasPrioridades(fim)) + '.' : ''), { icone: fsIco('circle-check'), ms: 5500 });
  if (window.checkConquistas) checkConquistas('revisao');
});

/* ---- moldura das duas telas ---- */
function fsPassosHTML(nomes, passo) {
  return '<div class="seg fs-ps" role="tablist" aria-label="Passos">' + nomes.map((n, i) => '<button type="button" role="tab" aria-selected="' + (passo === i + 1) + '" class="' + (passo === i + 1 ? 'on' : '') + '" data-act="fs-passo" data-p="' + (i + 1) + '">' + (i + 1) + '. ' + n + '</button>').join('') + '</div>';
}
function fsRodape(passo, total, concluir, txt) {
  return '<div class="fs-rd">' + (passo > 1 ? '<button type="button" class="btn" data-act="fs-passo" data-p="' + (passo - 1) + '">' + fsIco('arrow-left') + ' Voltar</button>' : '')
    + (passo < total ? '<button type="button" class="btn primary" data-act="fs-passo" data-p="' + (passo + 1) + '">Continuar</button>'
      : '<button type="button" class="btn primary" data-act="' + concluir + '">' + fsIco('check') + ' ' + txt + '</button>') + '</div>';
}
act('fs-passo', el => {
  const p = Number(el.dataset.p), tri = $('#main .fs[data-tri]');
  if (tri) fsEditaTri(tri.dataset.tri, r => { r.passo = p; });
  else { const fim = fsFimNaTela(); if (fsRascunhoSemana(fim).passo === 1) fsGravarTotais(fim); fsEditaSemana(fim, r => { r.passo = p; }); } // total digitado e não salvo vai junto
  render({ semFade: true });
});
function fechamentoSemanaHTML(param) {
  garantirCarga();
  const { ini, fim } = fsSemanaDaRota(param), r = fsRascunhoSemana(fim), rev = fsRevisaoDe('semanal', fim), passo = Math.min(3, Math.max(1, r.passo || 1));
  const ult = MetasCalc.semanaRevisada(spHoje()).fim, ant = addDias(ult, -7);
  return '<div class="pg fs" data-fim="' + fim + '">' + cabecalhoTela('Fechamento da semana', fsPeriodo(ini, fim), abasRev('semanal'))
    + (rev ? '<p class="fs-n">' + fsIco('circle-check') + ' Esta semana já foi fechada. Concluir de novo substitui o registro.</p>' : '')
    + (fim !== ult ? '<button type="button" class="btn ghost" data-act="nav" data-r="revisao/semanal">Ir para a semana mais recente</button>'
      : !fsRevisaoDe('semanal', ant) && T('revisoes').some(x => x.tipo === 'semanal' && x.periodo_fim < ant)
        ? '<button type="button" class="btn ghost" data-act="nav" data-r="revisao/semanal/' + ant + '">' + fsIco('clock-rotate-left') + ' A semana de ' + fsPeriodo(addDias(ant, -6), ant) + ' ficou aberta</button>' : '')
    + fsPassosHTML(['Placar', 'Pendências', 'Próxima'], passo)
    + (passo === 1 ? fsPassoPlacar(ini, fim, r) : passo === 2 ? fsPassoPendencias(r) : fsPassoProxima(fim, r))
    + fsRodape(passo, 3, 'fs-concluir', 'Fechar a semana') + '</div>';
}

/* ============ TRIMESTRE ============ */
const FS_PERGUNTAS_TRI = ['Foi um trimestre alinhado com o que esperava?', 'Qual meta andou mais?', 'Qual meta andou menos?', 'O que está indo bem e preciso manter?', 'O que está mal e preciso melhorar?', 'Quais os ajustes para o próximo trimestre?'];
const fsTri = (ano, tri) => ({ ano, tri, chave: ano + '-' + tri, ...MetasCalc.limitesTrimestre(ano, tri) });
const fsTriNome = q => q.tri + 'º trimestre de ' + q.ano;
const fsTriAnterior = q => q.tri === 1 ? fsTri(q.ano - 1, 4) : fsTri(q.ano, q.tri - 1);
const fsTriProximo = q => q.tri === 4 ? fsTri(q.ano + 1, 1) : fsTri(q.ano, q.tri + 1);
const fsTriAtual = () => fsTri(anoDe(spHoje()), MetasCalc.trimestreDe(spHoje()));
/* avisa a partir do último dia do trimestre (no 4º, de 15/12) até 30 dias depois do fim dele */
function fsTriDevido() {
  const h = spHoje(), q = fsTriAtual(), ant = fsTriAnterior(q);
  if (h >= (q.tri === 4 ? q.ano + '-12-15' : q.fim)) return q;
  return h <= addDias(ant.fim, 30) ? ant : null;
}
function fsTriDaRota(param) {
  const q = fsTriAtual(), ant = fsTriAnterior(q);
  return [q, ant].find(x => x.chave === param) || fsTriDevido() || ant;
}
const fsParaRevisao = () => fsLista(getCfg('metas_para_revisao', [])).filter(x => x && x.meta_id);
const fsChaveTri = k => 'tri:' + k;
function fsRascunhoTri(k) {
  return fsRascunhoLer(fsChaveTri(k), () => {
    const [a, t] = k.split('-').map(Number), q = fsTri(a, t), px = fsTriProximo(q);
    const rev = fsRevisaoDe('trimestral', q.fim), r = objOu(rev && rev.respostas), decisoes = {};
    for (const d of fsLista(r.decisoes)) { const m = d && byId('metas', d.id); if (m) decisoes[m.id] = MetasCalc.metaAtiva(m) ? 'manter' : MetasCalc.statusDe(m); } // vale a situação de hoje
    return { r: FS_PERGUNTAS_TRI.map((_, i) => r['q' + (i + 1)] || ''), decisoes, ajustes: {}, escolha: null, frase: temporada(px.ano)[px.tri] || '' };
  });
}
function fsEditaTri(k, fn) { const r = fsRascunhoTri(k); fn(r); fsRascunhoGravar(fsChaveTri(k), r); return r; }
const fsTriNaTela = () => $('#main .fs[data-tri]').dataset.tri;
/* metas-chave do trimestre, inclusive as já batidas ou encerradas; refazendo, também as da revisão anterior */
function fsMetasDoTri(q) {
  const ids = new Set(fsLista(objOu((fsRevisaoDe('trimestral', q.fim) || {}).metricas).metas).map(x => x && x.id));
  return T('metas').filter(m => ids.has(m.id) || (MetasCalc.anoDaMeta(m) === q.ano && MetasCalc.statusDe(m) !== 'fila' && fsLista(m.trimestres_chave).map(Number).includes(q.tri)));
}
function fsMetasParaDecidir(q) {
  const marcadas = new Set(fsParaRevisao().map(x => x.meta_id)), chave = new Set(fsMetasDoTri(q).map(m => m.id));
  const antes = new Set(fsLista(objOu((fsRevisaoDe('trimestral', q.fim) || {}).respostas).decisoes).map(d => d && d.id));
  const ms = T('metas').filter(m => antes.has(m.id) || (MetasCalc.statusDe(m) !== 'batida' && marcadas.has(m.id)) || (metaAtiva(m) && (MetasCalc.anoDaMeta(m) || q.ano) <= q.ano));
  return ordenar(ms, m => (marcadas.has(m.id) ? '0' : chave.has(m.id) ? '1' : '2') + norm(m.nome));
}
/* a meta como ficará depois das decisões e ajustes do rascunho */
function fsMetaDepois(m, r, q) {
  const d = r.decisoes[m.id], aj = r.ajustes[m.id], px = fsTriProximo(q);
  const status = d === 'batida' || d === 'encerrada' ? d : d === 'manter' && MetasCalc.statusDe(m) !== 'fila' ? 'ativa' : MetasCalc.statusDe(m);
  const v = { ...m, status, concluida: status === 'batida' };
  if (aj) {
    // trimestres_chave é do ano da meta: mudando o ano, as marcas antigas valeriam no ano novo
    if (MetasCalc.anoDaMeta(m) !== px.ano) { v.ano = px.ano; v.trimestres_chave = []; }
    v.prazo = aj;
  }
  return v;
}
function fsImpedimento(v, px) { // por que a meta não pode ser escolhida para o trimestre px
  const ano = MetasCalc.anoDaMeta(v), fim = MetasCalc.fimDaMeta(v), limite = px.ini > spHoje() ? px.ini : spHoje();
  if (!ano) return 'não tem ano nem prazo';
  if (ano !== px.ano) return 'é de ' + ano;
  return fim < limite ? 'o prazo é ' + fmtDataBR(fim) : null;
}
/* meta da fila só vira ativa com algo que a faça andar: rotina, projeto, tarefa ou vínculo automático */
const fsTemLigacao = m => (m.tipo !== 'sim_nao' && !fsMetaManual(m)) || T('habitos').some(h => h.meta_id === m.id && h.ativo !== false)
  || T('projetos').some(p => p.meta_id === m.id && p.status !== 'arquivado') || T('tarefas').some(t => !t.abandonada && (metaDe(t) || {}).id === m.id);
const fsPassoDe = (r, id) => String((r.passos || {})[id] || '').trim();
const fsFaltaPasso = (v, r) => v.status === 'fila' && !fsTemLigacao(v) && !fsPassoDe(r, v.id);
function fsEscolhaTri(q, r) { // candidatas, as que pedem ajuste e as escolhidas
  const px = fsTriProximo(q), vs = ordenar(T('metas').map(m => fsMetaDepois(m, r, q)).filter(v => ['ativa', 'fila'].includes(v.status)), v => (v.status === 'fila' ? '1' : '0') + norm(v.nome));
  const podem = vs.filter(v => !fsImpedimento(v, px)), ids = new Set(podem.map(v => v.id));
  const marcadas = r.escolha || podem.filter(v => v.status === 'ativa' && fsLista(v.trimestres_chave).map(Number).includes(px.tri)).map(v => v.id);
  return { px, podem, ajustar: vs.filter(v => fsImpedimento(v, px)), escolhidas: marcadas.filter(id => ids.has(id) && !fsFaltaPasso(podem.find(v => v.id === id), r)) };
}
function fsTriPerguntas(q, r) {
  const ms = fsMetasDoTri(q);
  return fsSecao('bullseye', 'Metas-chave do trimestre', ms.length ? ms.map(m => { const x = fsFotoMeta(m);
      return '<div class="fs-mr"><div class="fs-mh"><h3>' + esc(m.nome) + '</h3><b>' + fsPct(x.pct) + '</b></div>' + fsBarra(x.pct, x.status === 'batida' ? 'ok' : '') + '<p class="fs-n">' + esc(fsValorTxt(x)) + '</p></div>'; }).join('')
      : '<p class="fs-v">Nenhuma meta-chave foi marcada neste trimestre.</p>')
    + fsSecao('pen', 'Seis perguntas', FS_PERGUNTAS_TRI.map((p, i) => '<label class="fs-lb" for="fs-tq' + i + '">' + (i + 1) + '. ' + p + '</label><textarea class="textarea" id="fs-tq' + i + '" rows="2" data-inp="fs-tri-resp" data-i="' + i + '">' + esc(r.r[i] || '') + '</textarea>').join(''));
}
function fsTriMetas(q, r) {
  const ms = fsMetasParaDecidir(q), marcada = Object.fromEntries(fsParaRevisao().map(x => [x.meta_id, x.data]));
  if (!ms.length) return fsSecao('bullseye', 'Metas', fsConvite('Nenhuma meta ativa para revisar.').replace('Escolher metas-chave', 'Ver metas'));
  return '<p class="fs-n">Confirme as que foram batidas e encerre as que não fazem mais sentido. Sem escolha, a meta continua como está.</p>' + ms.map(m => {
    const x = fsFotoMeta(m), p = metaProgresso(m), d = r.decisoes[m.id];
    const op = (v, ic, l) => '<button type="button" class="btn' + (d === v ? ' on' : '') + '" aria-pressed="' + (d === v) + '" data-act="fs-tri-decidir" data-id="' + m.id + '" data-v="' + v + '">' + fsIco(ic) + ' ' + l + '</button>';
    return '<section class="card fs-c"><div class="fs-mh"><h3>' + esc(m.nome) + '</h3><b>' + fsPct(x.pct) + '</b></div>' + fsBarra(x.pct, p.atingida ? 'ok' : '') + '<p class="fs-n">' + esc(fsValorTxt(x)) + '</p>'
      + (p.atingida ? '<p class="fs-n fs-ok">' + fsIco('flag-checkered') + ' Alvo alcançado: confirme se foi batida.</p>' : '')
      + (m.id in marcada ? '<p class="fs-n">' + fsIco('thumbtack') + ' Marcada para esta revisão' + (marcada[m.id] ? ' em ' + fmtDM(String(marcada[m.id]).slice(0, 10)) : '') + '.</p>' : '')
      + '<div class="fs-3">' + op('batida', 'flag-checkered', 'Batida') + op('manter', 'arrows-rotate', 'Manter') + op('encerrada', 'box-archive', 'Encerrar') + '</div></section>';
  }).join('');
}
function fsTriProximoHTML(q, r) {
  const { px, podem, ajustar, escolhidas } = fsEscolhaTri(q, r), cheio = escolhidas.length >= 3;
  return fsSecao('star', 'Metas-chave do ' + fsTriNome(px), '<p class="fs-n" role="status">' + escolhidas.length + ' de 3 escolhidas</p>'
      + (podem.length ? podem.map(v => { const on = escolhidas.includes(v.id);
        return '<button type="button" class="fs-op' + (on ? ' on' : '') + '" aria-pressed="' + on + '"' + (cheio && !on ? ' disabled' : '') + ' data-act="fs-tri-escolher" data-id="' + v.id + '">' + fsIco(on ? 'square-check' : 'square')
          + '<span class="fs-tx">' + esc(v.nome) + '<small>' + (v.status === 'fila' ? (fsPassoDe(r, v.id) ? 'próximo passo: ' + esc(fsPassoDe(r, v.id)) : fsFaltaPasso(v, r) ? 'na fila; precisa de um próximo passo' : 'na fila; escolher ativa a meta') : 'até ' + fmtDataBR(MetasCalc.fimDaMeta(v))) + (r.ajustes[v.id] ? ', ajustada' : '') + '</small></span></button>'; }).join('')
        : '<p class="fs-v">Nenhuma meta vale para ' + px.ano + ' ainda.</p>')
      + (ajustar.length ? '<h3 class="fs-gp">Precisam de ajuste antes</h3>' + ajustar.map(v => '<div class="fs-li"><span class="fs-tx">' + esc(v.nome) + '<small>' + esc(fsImpedimento(v, px)) + '</small></span><button type="button" class="btn" data-act="fs-tri-ajustar" data-id="' + v.id + '">Ajustar</button></div>').join('') : '')
      + podem.filter(v => r.ajustes[v.id]).map(v => '<div class="fs-li"><span class="fs-tx">' + esc(v.nome) + '<small>ajustada ao concluir</small></span><button type="button" class="btn ghost" data-act="fs-tri-desajustar" data-id="' + v.id + '">Desfazer ajuste</button></div>').join('')
      + '<button type="button" class="btn ghost fs-larga" data-act="nav" data-r="metas">' + fsIco('bullseye') + ' Abrir metas</button>')
    + fsSecao('quote-left', 'Frase do trimestre', '<label class="fs-lb" for="fs-frase">Em uma frase, o que o ' + fsTriNome(px) + ' precisa ser</label><textarea class="textarea" id="fs-frase" rows="2" data-inp="fs-tri-frase">' + esc(r.frase || '') + '</textarea>');
}
act('fs-tri-resp', el => fsEditaTri(fsTriNaTela(), r => { r.r[Number(el.dataset.i)] = el.value; }));
act('fs-tri-frase', el => fsEditaTri(fsTriNaTela(), r => { r.frase = el.value; }));
act('fs-tri-decidir', el => { fsEditaTri(fsTriNaTela(), r => { if (r.decisoes[el.dataset.id] === el.dataset.v) delete r.decisoes[el.dataset.id]; else r.decisoes[el.dataset.id] = el.dataset.v; }); fsRedesenha(); });
act('fs-tri-escolher', el => {
  const k = fsTriNaTela(), id = el.dataset.id, [a, t] = k.split('-').map(Number);
  const q = fsTri(a, t), r0 = fsRascunhoTri(k), m = byId('metas', id); if (!m) return;
  const alternar = passo => { fsEditaTri(k, r => {
    if (passo) r.passos = { ...(r.passos || {}), [id]: passo };
    const e = fsEscolhaTri(q, r).escolhidas, sai = e.includes(id);
    r.escolha = sai ? e.filter(x => x !== id) : e.length < 3 ? [...e, id] : e;
    if (sai && r.passos) delete r.passos[id];
  }); fsRedesenha(); };
  if (!fsFaltaPasso(fsMetaDepois(m, r0, q), r0)) { alternar(); return; }
  modal('<div class="bx-h"><div class="h2">Qual é o próximo passo?</div><button class="iconbtn" data-act="m-close" aria-label="Fechar">' + fsIco('xmark') + '</button></div>'
    + '<p class="fc-ti">' + esc(m.nome) + '</p><div class="fs"><p class="fs-n">Esta meta está na fila e ainda não tem rotina, projeto nem tarefa. Para virar meta-chave ela precisa de um primeiro passo, que vira tarefa ligada à meta quando você concluir a revisão.</p>'
    + '<label class="fs-lb" for="fs-passo-novo">Próximo passo</label><input class="input" id="fs-passo-novo" autocomplete="off" autofocus><button type="button" class="btn primary fs-larga">' + fsIco('check') + ' Escolher esta meta</button></div>',
    { onMount: ov => { ov.querySelector('.fs-larga').onclick = () => {
      const v = ov.querySelector('#fs-passo-novo').value.trim();
      if (!v) { toast('Escreva o próximo passo para escolher esta meta.'); return; }
      closeModal(); alternar(v);
    }; } });
});
act('fs-tri-ajustar', el => {
  const k = fsTriNaTela(), id = el.dataset.id, m = byId('metas', id), [a, t] = k.split('-').map(Number), px = fsTriProximo(fsTri(a, t)); if (!m) return;
  const min = px.ini > spHoje() ? px.ini : spHoje(), ano = MetasCalc.anoDaMeta(m), muda = ano && ano !== px.ano;
  modal('<div class="bx-h"><div class="h2">Ajustar para ' + px.ano + '</div><button class="iconbtn" data-act="m-close" aria-label="Fechar">' + fsIco('xmark') + '</button></div>'
    + '<p class="fc-ti">' + esc(m.nome) + '</p><div class="fs">'
    + (muda ? '<p class="fs-n">A meta passa de ' + ano + ' para ' + px.ano + ' e deixa de contar como meta de ' + ano + '.' + (m.vinculo_tipo && !fsMetaManual(m) ? ' O valor automático recomeça no ano novo.' : '') + ' Para guardar a de ' + ano + ', encerre esta e crie outra.</p>' : '')
    + '<label class="fs-lb" for="fs-aj">Novo prazo</label><div class="fs-row"><input type="date" class="input" id="fs-aj" min="' + min + '" value="' + px.ano + '-12-31"><button type="button" class="btn primary">Ajustar</button></div></div>',
    { onMount: ov => { ov.querySelector('.fs-row .btn').onclick = () => {
      const v = ov.querySelector('#fs-aj').value;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || v < min) { toast('Escolha uma data a partir de ' + fmtDataBR(min) + '.'); return; }
      closeModal(); fsEditaTri(k, r => { r.ajustes[id] = v; }); fsRedesenha();
    }; } });
});
act('fs-tri-desajustar', el => { fsEditaTri(fsTriNaTela(), r => { delete r.ajustes[el.dataset.id]; }); fsRedesenha(); });
act('fs-tri-concluir', () => {
  const k = fsTriNaTela(), [a, t] = k.split('-').map(Number), q = fsTri(a, t), r = fsRascunhoTri(k), { px, podem, escolhidas } = fsEscolhaTri(q, r);
  // a ligação pode ter sumido com o rascunho aberto: não ativa a meta calada
  const semPasso = podem.filter(v => fsLista(r.escolha).includes(v.id) && fsFaltaPasso(v, r));
  if (semPasso.length) {
    fsEditaTri(k, x => { x.escolha = escolhidas; x.passo = 3; }); fsRedesenha();
    toast('"' + esc(semPasso[0].nome) + '" ficou sem rotina, projeto ou tarefa e saiu da escolha. Escreva o próximo passo para escolher de novo.', { ms: 6000 }); return;
  }
  if (escolhidas.length > 3) { toast('Escolha no máximo 3 metas-chave.'); return; }
  const rev = fsRevisaoDe('trimestral', q.fim), ativadasAntes = fsLista(objOu(rev && rev.respostas).ativadas), ativadas = [];
  const missoes = fsMissoes(q.ini, q.fim), decidir = fsMetasParaDecidir(q);
  const metricas = { ano: q.ano, trimestre: q.tri, metas: fsMetasDoTri(q).map(fsFotoMeta), semanas_fechadas: new Set(T('revisoes').filter(x => x.tipo === 'semanal' && x.periodo_fim >= q.ini && x.periodo_fim <= q.fim).map(x => x.periodo_fim)).size,
    missoes: { ...missoes, lista: undefined } };
  for (const m of [...T('metas')]) {
    const v = fsMetaDepois(m, r, q), on = escolhidas.includes(m.id);
    // sem data e P4: aparece na vista Backlog e entre os focos do fechamento da semana
    if (on && fsPassoDe(r, m.id)) dbUpsert('tarefas', { titulo: fsPassoDe(r, m.id), prioridade: 4, vencimento: null, meta_id: m.id, area_id: m.area_id || null, projeto_id: null,
      origem: 'revisao_trimestral', ordem: 0, urgencia: 'nenhuma', subtarefas: [], etiquetas: [], comentarios: [], links: [], abandonada: false, concluida: false });
    if (on && v.status === 'fila') { v.status = 'ativa'; ativadas.push(m.id); }
    else if (on && ativadasAntes.includes(m.id)) ativadas.push(m.id);
    else if (!on && ativadasAntes.includes(m.id) && v.status === 'ativa') v.status = 'fila'; // só estava ativa por causa da escolha desfeita
    if (['ativa', 'fila'].includes(v.status) && MetasCalc.anoDaMeta(v) === px.ano) {
      const tem = fsLista(v.trimestres_chave).map(Number);
      if (tem.includes(px.tri) !== on) v.trimestres_chave = on ? [...tem, px.tri].sort() : tem.filter(x => x !== px.tri);
    }
    const patch = {};
    if (v.status !== MetasCalc.statusDe(m)) { patch.status = v.status; patch.concluida = v.status === 'batida'; }
    for (const c of ['ano', 'prazo', 'trimestres_chave']) if (v[c] !== m[c]) patch[c] = v[c];
    if (Object.keys(patch).length) dbPatch('metas', m.id, patch);
  }
  const lista = getCfg('metas_para_revisao', null);
  if (Array.isArray(lista)) {
    const resta = lista.filter(x => { const m = x && byId('metas', x.meta_id); return m && !r.decisoes[m.id] && !['batida', 'encerrada'].includes(MetasCalc.statusDe(m)); });
    if (resta.length !== lista.length) setCfg('metas_para_revisao', resta);
  }
  const frase = (r.frase || '').trim();
  if (frase !== (temporada(px.ano)[px.tri] || '')) salvarTemporada(px.ano, { [px.tri]: frase });
  const g = fsGravarRevisao('trimestral', q.ini, q.fim, metricas, { ...Object.fromEntries(FS_PERGUNTAS_TRI.map((_, i) => ['q' + (i + 1), (r.r[i] || '').trim()])),
    decisoes: decidir.filter(m => r.decisoes[m.id]).map(m => ({ id: m.id, nome: m.nome, acao: r.decisoes[m.id] })),
    metas_chave: escolhidas.map(id => ({ id, nome: byId('metas', id).nome })), proximo: { ano: px.ano, trimestre: px.tri }, frase, ativadas });
  fsRascunhoApagar(fsChaveTri(k));
  nav('revisao/ver/' + g.id);
  toast('Trimestre revisado.', { icone: fsIco('circle-check'), ms: 5500 });
});
function revisaoTrimestreHTML(param) {
  garantirCarga();
  const q = fsTriDaRota(param), atual = fsTriAtual(), r = fsRascunhoTri(q.chave), passo = Math.min(3, Math.max(1, r.passo || 1));
  return '<div class="pg fs" data-tri="' + q.chave + '">' + cabecalhoTela('Revisão do trimestre', fsTriNome(q), abasRev('trimestre'))
    + (fsRevisaoDe('trimestral', q.fim) ? '<p class="fs-n">' + fsIco('circle-check') + ' Este trimestre já foi revisado. Concluir de novo substitui o registro.</p>' : '')
    + (q.chave !== atual.chave ? '<button type="button" class="btn ghost" data-act="nav" data-r="revisao/trimestre/' + atual.chave + '">Revisar o trimestre atual</button>' : '')
    + fsPassosHTML(['Perguntas', 'Metas', 'Próximo'], passo)
    + (passo === 1 ? fsTriPerguntas(q, r) : passo === 2 ? fsTriMetas(q, r) : fsTriProximoHTML(q, r))
    + fsRodape(passo, 3, 'fs-tri-concluir', 'Concluir a revisão') + '</div>';
}

/* ============ NO HISTÓRICO ============ */
const fsBloco = (titulo, corpo) => corpo ? '<section class="rv-s"><h2>' + titulo + '</h2>' + corpo + '</section>' : '';
const fsTexto = v => v ? '<p class="rv-tx">' + linkify(texto2(v)) + '</p>' : '';
const fsItens = xs => xs.length ? '<ul class="fs-ul">' + xs.map(x => '<li><span class="fs-tx">' + x + '</span></li>').join('') + '</ul>' : '';
function fsMetasGravadas(metas) {
  return fsLista(metas).filter(x => x && x.nome).map(x => '<div class="fs-mr"><div class="fs-mh"><h3>' + esc(x.nome) + '</h3><b>' + fsPct(x.pct) + '</b></div>' + fsBarra(x.pct) + '<p class="fs-n">' + esc(fsValorTxt(x))
    + (x.esforco ? '. Esforço: ' + fsEsforcoTxt(x.esforco) : '') + '</p></div>').join('');
}
function fsSemanaGravadaHTML(rev) {
  const m = objOu(rev.metricas), r = objOu(rev.respostas), focos = fsLista(r.focos).filter(Boolean), antiga = !Array.isArray(m.metas);
  const n = (l, v) => '<div><dt>' + l + '</dt><dd>' + v + '</dd></div>', ms = objOu(m.missoes), al = objOu(m.alinhamento);
  const extras = [['treinos', m.treinos], ['km de corrida', m.km], ['páginas', m.paginas], ['palavras', m.palavras], ['min de foco', m.foco_min]].filter(x => Number(x[1]) > 0).map(x => fmtNum(x[1], 1) + ' ' + x[0]);
  return '<div class="fs"><div class="rv-m">' + n('Tarefas feitas', m.tarefas ?? '—') + n('Hábitos', m.habitos_pct != null ? m.habitos_pct + '%' : '—')
    + (antiga ? '' : n('Alinhamento', fsPct(al.pct))) + (m.energia_media != null ? n('Energia média', fmtNum(m.energia_media, 1) + '/5') : '') + '</div>'
    + (extras.length ? '<p class="fs-n">Também: ' + extras.join(', ') + '.</p>' : '')
    + (antiga ? '' : fsBloco('Metas-chave', fsMetasGravadas(m.metas) || '<p class="fs-v">Sem metas-chave na semana.</p>')
      + fsBloco('Alinhamento', '<p class="fs-n">' + fsAlinhamentoTxt(al) + '</p>') + fsBloco('Missões', fsMissoesHTML(ms)))
    + fsBloco('O que funcionou', fsTexto(r.q1)) + fsBloco('O que travou', fsTexto(r.q2)) + fsBloco('O que lembrar', fsTexto(r.q3))
    + fsBloco('Focos da semana seguinte', fsItens(focos.length ? focos.map(f => { const t = byId('tarefas', f.id), mt = byId('metas', f.meta_id);
        return esc(f.titulo) + '<small>' + (t ? (t.concluida ? fsIco('circle-check') + ' feita' : t.abandonada ? 'abandonada' : 'em aberto') : 'não existe mais') + (mt ? ', ' + esc(mt.nome) : '') + '</small>'; })
      : fsLista(r.prioridades).map(p => esc(texto2(p)))))
    + fsBloco('Atrasadas decididas', fsItens(fsLista(m.pendencias).filter(p => p && fsAcaoTxt[p.acao]).map(p => esc(p.titulo) + '<small>' + fsIco(fsAcaoIco[p.acao]) + ' ' + fsDecisaoTxt(p) + '</small>'))
      + (m.pendencias_abertas ? '<p class="fs-v">' + fsPlural(m.pendencias_abertas, 'atrasada ficou sem decisão.', 'atrasadas ficaram sem decisão.') + '</p>' : ''))
    + (rev.periodo_fim >= addDias(MetasCalc.semanaRevisada(spHoje()).fim, -7) ? '<button type="button" class="btn" data-act="nav" data-r="revisao/semanal/' + rev.periodo_fim + '">' + fsIco('rotate-left') + ' Refazer</button>' : '') + '</div>';
}
function fsTriGravadoHTML(rev) {
  const m = objOu(rev.metricas), r = objOu(rev.respostas), px = objOu(r.proximo), conhecidas = new Set(['decisoes', 'metas_chave', 'proximo', 'frase', 'ativadas', 'q1', 'q2', 'q3', 'q4', 'q5', 'q6']);
  const acao = { batida: ['flag-checkered', 'batida'], encerrada: ['box-archive', 'encerrada'], manter: ['arrows-rotate', 'mantida'] };
  const prox = px.ano && px.trimestre ? ' do ' + fsTriNome({ ano: px.ano, tri: px.trimestre }) : ' do próximo trimestre';
  return '<div class="fs">' + fsBloco('Metas-chave do trimestre', fsMetasGravadas(m.metas))
    + (m.semanas_fechadas != null ? '<p class="fs-n">' + fsPlural(m.semanas_fechadas, 'semana fechada', 'semanas fechadas') + ' no trimestre.</p>' : '')
    + FS_PERGUNTAS_TRI.map((p, i) => fsBloco(p, fsTexto(r['q' + (i + 1)]))).join('')
    + fsBloco('Decisões', fsItens(fsLista(r.decisoes).filter(d => d && acao[d.acao]).map(d => esc(d.nome) + '<small>' + fsIco(acao[d.acao][0]) + ' ' + acao[d.acao][1] + '</small>')))
    + fsBloco('Metas-chave' + prox, fsItens(fsLista(r.metas_chave).filter(Boolean).map(x => esc(x.nome))))
    + fsBloco('Frase' + prox, fsTexto(r.frase))
    + fsLivreHTML(Object.fromEntries(Object.entries(r).filter(([k]) => !conhecidas.has(k))))
    + ([fsTriAtual(), fsTriAnterior(fsTriAtual())].some(q => q.fim === rev.periodo_fim) ? '<button type="button" class="btn" data-act="nav" data-r="revisao/trimestre/' + anoDe(rev.periodo_fim) + '-' + MetasCalc.trimestreDe(rev.periodo_fim) + '">' + fsIco('rotate-left') + ' Refazer</button>' : '') + '</div>';
}
/* qualquer formato (revisão anual importada): texto, lista ou objeto, sem mostrar JSON cru */
function fsLivreHTML(v, nivel) {
  const n = nivel || 0;
  if (v === null || v === undefined || v === '') return '';
  if (typeof v !== 'object') return '<p class="rv-tx">' + linkify(String(v)) + '</p>';
  if (n > 5) return '<p class="rv-tx">' + esc(texto2(v)) + '</p>';
  if (Array.isArray(v)) return v.every(x => x === null || typeof x !== 'object') ? fsItens(v.filter(x => x !== null && x !== '').map(x => linkify(String(x)))) : v.map(x => fsLivreHTML(x, n + 1)).join('');
  if (typeof v.pergunta === 'string') return fsBloco(esc(v.pergunta), Object.entries(v).filter(([k]) => k !== 'pergunta').map(([, x]) => fsLivreHTML(x, n + 1)).join(''));
  return Object.entries(v).map(([k, x]) => fsBloco(esc(ucfirst(k.replace(/_/g, ' '))), fsLivreHTML(x, n + 1))).join('');
}
function fsRevisaoGravadaHTML(rev) {
  if (rev.tipo === 'semanal') return fsSemanaGravadaHTML(rev);
  if (rev.tipo === 'trimestral') return fsTriGravadoHTML(rev);
  return '<div class="fs">' + (fsLivreHTML(rev.respostas) + fsLivreHTML(rev.metricas) || '<p class="fs-v">Esta revisão não tem texto.</p>') + '</div>';
}
