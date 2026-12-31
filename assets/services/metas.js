'use strict';
/* ============ METAS (cálculos) ============
   Funções puras, sem DOM e sem estado: os dados e o "hoje" ('YYYY-MM-DD') chegam sempre por parâmetro.
   Contas de data em UTC (nada de fuso/horário de verão). A única conversão de fuso é a de concluida_em,
   que é um timestamp e precisa virar o dia em São Paulo.
   No navegador fica tudo em window.MetasCalc, para não colidir com os globais do app; no Node, module.exports. */
(function (raiz) {
  const DIA = 86400000;
  const P = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const F = d => d.toISOString().slice(0, 10);
  const soma = (s, n) => F(new Date(P(s).getTime() + n * DIA));
  const dow = s => P(s).getUTCDay();
  const diff = (a, b) => Math.round((P(b) - P(a)) / DIA);
  const clamp01 = x => Math.min(1, Math.max(0, x));
  const lista = x => Array.isArray(x) ? x : [];
  const dentro = (d, ini, fim) => !!d && d >= ini && d <= fim;
  /* número ou null: vazio e NaN nunca entram nas contas */
  const num = v => { if (v === null || v === undefined || v === '') return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
  /* tira o resíduo binário (0,1 somado 10 vezes dá 0,9999…), que impediria a meta de bater */
  const limpa = n => Math.round(n * 1e6) / 1e6;
  const mesAnterior = ym => { const [y, m] = ym.split('-').map(Number); return F(new Date(Date.UTC(y, m - 2, 1))).slice(0, 7); };

  const fmtSP = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' });
  /* dia em São Paulo de um timestamp: 23h30 de sábado já é domingo em UTC, mas conta no sábado */
  function diaSP(ts) {
    if (!ts) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(ts)) return ts; // já é um dia, sem hora para converter
    const d = new Date(ts); if (isNaN(d)) return null;
    const p = {}; for (const x of fmtSP.formatToParts(d)) p[x.type] = x.value;
    return p.year + '-' + p.month + '-' + p.day;
  }

  /* ---- situação e período da meta ---- */
  function statusDe(m) {
    const s = m.status || (m.concluida ? 'batida' : 'ativa');
    // versão antiga do app só grava `concluida`; o status fica no padrão 'ativa'
    return m.concluida === true && s === 'ativa' ? 'batida' : s;
  }
  const metaAtiva = m => statusDe(m) === 'ativa';
  const anoDaMeta = m => Number(m.ano) || (m.prazo ? Number(String(m.prazo).slice(0, 4)) : 0) || null;
  function fimDaMeta(m) { if (m.prazo) return m.prazo; const a = anoDaMeta(m); return a ? a + '-12-31' : null; }
  const trimestreDe = iso => Math.ceil(Number(String(iso).slice(5, 7)) / 3);
  const limitesTrimestre = (ano, tri) => ({ ini: F(new Date(Date.UTC(ano, (tri - 1) * 3, 1))), fim: F(new Date(Date.UTC(ano, tri * 3, 0))) });
  function semanaDoTrimestre(iso) { // a 1ª semana pode ser curta: é a que contém o primeiro dia
    const { ini } = limitesTrimestre(Number(String(iso).slice(0, 4)), trimestreDe(iso));
    return Math.floor(diff(soma(ini, -dow(ini)), iso) / 7) + 1;
  }
  function metasChave(metas, hoje) {
    const ano = Number(hoje.slice(0, 4)), tri = trimestreDe(hoje);
    return lista(metas).filter(m => metaAtiva(m) && anoDaMeta(m) === ano && lista(m.trimestres_chave).map(Number).includes(tri));
  }

  /* ---- meta de uma tarefa: tarefa, projeto, frente (nessa ordem) ---- */
  function metaIdDe(tarefa, projetoPorId) {
    if (tarefa.meta_id) return tarefa.meta_id;
    const busca = id => (id && projetoPorId && projetoPorId(id)) || null;
    const proj = busca(tarefa.projeto_id);
    if (!proj) return null;
    if (proj.meta_id) return proj.meta_id; // cobre também a tarefa que está direto na frente
    const frente = busca(proj.pai_id);
    return (frente && frente.meta_id) || null;
  }

  /* ---- valor atual ---- */
  function atualManual(m, registros) {
    return limpa(lista(registros).filter(r => r.meta_id === m.id).reduce((s, r) => s + (num(r.valor) || 0), num(m.valor_inicial) || 0));
  }
  const diferencaParaTotal = (m, registros, total) => limpa((num(total) || 0) - atualManual(m, registros));
  function atualSimNao(m, tarefas, projetoPorId) {
    const ts = lista(tarefas).filter(t => !t.abandonada && metaIdDe(t, projetoPorId) === m.id);
    const feitas = ts.filter(t => t.concluida).length;
    return { feitas, total: ts.length, atual: ts.length ? feitas / ts.length : 0 };
  }

  /* ---- barra, ritmo e status ---- */
  const inicialDe = m => m.tipo === 'sim_nao' ? 0 : num(m.valor_inicial) || 0;
  function alvoDe(m) {
    if (m.tipo === 'sim_nao') return 1;
    const a = num(m.valor_alvo);
    if (a === null) return 1;
    // zero é alvo legítimo para reduzir ou para sair do negativo; subindo de 0 para 0 a meta nasceria batida
    return a === 0 && m.direcao !== 'reduzir' && inicialDe(m) >= 0 ? 1 : a;
  }
  /* reduzir com início no alvo ou abaixo dele: o ponto de partida não foi informado (o padrão do banco é 0) */
  const semPartida = (inicial, alvo, direcao) => direcao === 'reduzir' && inicial <= alvo;

  function barra(inicial, atual, alvo, direcao) {
    const i = num(inicial) || 0, a = num(atual), v = num(alvo);
    if (a === null || v === null) return 0;
    if (semPartida(i, v, direcao)) return a > 0 && a <= v ? 1 : 0; // atual 0 aqui costuma ser falta de dado
    if (v === i) return a >= v ? 1 : 0;
    return clamp01((a - i) / (v - i)) || 0; // "|| 0" também desfaz o -0
  }
  function atingida(m, atual) {
    const a = num(atual);
    if (m.tipo === 'sim_nao' || a === null) return false; // sim/não: só o usuário confirma
    const alvo = alvoDe(m);
    if (m.direcao !== 'reduzir') return a >= alvo;
    return a <= alvo && (a > 0 || !semPartida(inicialDe(m), alvo, 'reduzir'));
  }
  function ritmo(atual, alvo, hoje, fim) {
    const a = num(atual), v = num(alvo);
    if (a === null || v === null || !fim || fim < hoje) return null;
    const semanas = Math.max(1, Math.ceil(diff(hoje, fim) / 7));
    return { porSemana: (v - a) / semanas, semanas };
  }
  /* opts.ini = início da janela da meta; sem ele não há como medir o tempo decorrido, então não há 'risco' */
  function progresso(m, atual, hoje, opts) {
    const ini = (opts || {}).ini, fim = fimDaMeta(m), st = statusDe(m);
    const inicial = inicialDe(m), alvo = alvoDe(m), reduzir = m.direcao === 'reduzir';
    const a = num(atual), semDados = a === null, bateu = atingida(m, a);
    const pct = bateu ? 1 : barra(inicial, a, alvo, m.direcao);
    const r = st === 'ativa' && !bateu && m.tipo !== 'sim_nao' ? ritmo(a, alvo, hoje, fim) : null;
    let status = 'andamento';
    if (st !== 'ativa') status = st;
    else if (bateu) status = 'batida';
    else if (fim && fim < hoje) status = 'vencida';
    else if (!semDados && fim && ini && !semPartida(inicial, alvo, m.direcao)) {
      const decorrido = clamp01(diff(ini, hoje) / Math.max(1, diff(ini, fim)));
      if (pct < 0.7 * decorrido) status = 'risco';
    }
    return { atual: semDados ? inicial : a, inicial, alvo, pct, atingida: bateu, ritmo: r ? r.porSemana : null,
      semanasRestantes: r ? r.semanas : null, status, reduzir, semDados };
  }
  const batida = (m, atual) => statusDe(m) === 'batida' || (metaAtiva(m) && atingida(m, atual));

  /* ---- metas financeiras ---- */
  function ultimoMesCompleto(ultimaData, hoje) {
    if (!ultimaData) return null;
    const u = String(ultimaData).slice(0, 10), mes = u.slice(0, 7);
    const coberto = soma(u, 1).slice(0, 7) !== mes ? mes : mesAnterior(mes); // amanhã muda de mês = último dia
    const teto = mesAnterior(hoje.slice(0, 7)); // o mês corrente nunca está completo, mesmo com lançamento futuro
    return coberto < teto ? coberto : teto;
  }
  function atualFinanceiro({ porMes, ini, fim, direcao, ultimaData, hoje }) {
    if (!ultimaData) return null; // sem importação não é "gastou zero", é falta de dado
    const de = ini.slice(0, 7), ate = fim.slice(0, 7), pm = porMes || {};
    if (direcao === 'reduzir') { // gasto mensal: mês pela metade pareceria economia
      const mes = ultimoMesCompleto(ultimaData, hoje);
      return dentro(mes, de, ate) ? num(pm[mes]) || 0 : null;
    }
    return limpa(Object.keys(pm).filter(k => dentro(k, de, ate)).reduce((s, k) => s + (num(pm[k]) || 0), 0));
  }

  /* ---- fechamento da semana ---- */
  /* mesma regra de semanaEmRevisao (app.js): a última semana dom–sáb cujo sábado já chegou */
  function semanaRevisada(hoje) {
    const d = dow(hoje), fim = d === 6 ? hoje : soma(hoje, -(d + 1));
    return { ini: soma(fim, -6), fim };
  }
  const diaAtivo = (h, data) => { const ds = lista(h.dias_ativos).map(Number); return !ds.length || ds.includes(dow(data)); };
  const diaFeito = (h, data, registros) => lista(registros).some(r => r.habito_id === h.id && r.data === data
    && (h.tipo === 'quantidade' ? Number(r.valor) >= Number(h.meta_quantidade || 1) : Number(r.valor) > 0));
  const vezesFeitas = (h, ini, fim, registros) => lista(registros).filter(r => r.habito_id === h.id && dentro(r.data, ini, fim) && Number(r.valor) > 0).length;

  function esforco({ metaId, ini, fim, tarefas, habitos, registros, projetoPorId }) {
    let feitas = 0, previstas = 0;
    for (const t of lista(tarefas)) {
      if (metaIdDe(t, projetoPorId) !== metaId) continue;
      const dia = t.concluida ? diaSP(t.concluida_em) : null;
      if (!dentro(dia, ini, fim) && (t.abandonada || !dentro(t.vencimento, ini, fim))) continue;
      previstas++;
      // concluída antes da semana vale; concluída depois é trabalho da semana seguinte
      if (t.concluida && (!dia || dia <= fim)) feitas++;
    }
    for (const h of lista(habitos)) {
      if (h.ativo === false || h.meta_id !== metaId) continue;
      if (h.tipo === 'semanal') {
        const freq = Number(h.freq_semanal) || 1;
        previstas += freq;
        feitas += Math.min(freq, vezesFeitas(h, ini, fim, registros)); // sobra de uma rotina não cobre outra
      } else for (let d = ini; d <= fim; d = soma(d, 1)) if (diaAtivo(h, d)) { previstas++; if (diaFeito(h, d, registros)) feitas++; }
    }
    return { feitas, previstas, pct: previstas ? feitas / previstas : null };
  }
  function alinhamento({ tarefas, ini, fim, idsChave, projetoPorId, minutosDe }) {
    const chave = new Set(idsChave || []);
    let min = 0, total = 0;
    for (const t of lista(tarefas)) {
      if (!t.concluida || !dentro(diaSP(t.concluida_em), ini, fim)) continue;
      const mm = num(minutosDe(t)) || 0;
      total += mm;
      if (chave.has(metaIdDe(t, projetoPorId))) min += mm;
    }
    return { min, total, pct: total ? min / total : null };
  }

  /* ---- candidatas a missão do dia ---- */
  const cmp = (a, b) => a < b ? -1 : a > b ? 1 : 0;
  const prio = t => Math.min(4, Math.max(1, Number(t.prioridade) || 4));
  const porPrazo = (a, b) => cmp(a.vencimento || '9999', b.vencimento || '9999') || prio(a) - prio(b) || cmp(a.hora || '99', b.hora || '99');
  /* esforcoDe(metaId) devolve o pct, null ou o próprio resultado de esforco() */
  function candidatasMissao({ metasChave: metas, tarefas, habitos, registros, hoje, projetoPorId, esforcoDe }) {
    const domingo = soma(hoje, -dow(hoje));
    const rotinaPendente = h => h.ativo !== false && diaAtivo(h, hoje) && !diaFeito(h, hoje, registros)
      // semanal com a cota da semana cumprida não é mais pendência
      && !(h.tipo === 'semanal' && vezesFeitas(h, domingo, hoje, registros) >= (Number(h.freq_semanal) || 1));
    const abertas = lista(tarefas).filter(t => !t.concluida && !t.abandonada);
    const peso = m => { const e = esforcoDe ? esforcoDe(m.id) : null; return num(e && typeof e === 'object' ? e.pct : e) || 0; };
    const filas = lista(metas).map(m => ({ m, e: peso(m) })).sort((a, b) => a.e - b.e).map(({ m }) => {
      const item = tipo => x => ({ tipo, id: x.id, meta_id: m.id });
      const minhas = abertas.filter(t => metaIdDe(t, projetoPorId) === m.id).sort(porPrazo);
      const urgente = t => !!t.vencimento && t.vencimento <= hoje;
      const grupos = [
        lista(habitos).filter(h => h.meta_id === m.id && rotinaPendente(h)).sort((a, b) => cmp(a.hora || '99', b.hora || '99')).map(item('rotina')),
        minhas.filter(urgente).map(item('tarefa')),
        minhas.filter(t => !urgente(t)).map(item('tarefa'))
      ];
      // primeiro uma de cada tipo, para a escolha ser variada; depois o que sobrou, na mesma ordem
      return [...grupos.flatMap(g => g.slice(0, 1)), ...grupos.flatMap(g => g.slice(1))];
    });
    const out = [];
    for (let i = 0; out.length < 3 && filas.some(f => f.length > i); i++)
      for (const f of filas) if (f[i] && out.length < 3) out.push(f[i]);
    return out;
  }

  const api = { statusDe, metaAtiva, anoDaMeta, fimDaMeta, trimestreDe, limitesTrimestre, semanaDoTrimestre, metasChave, metaIdDe,
    atualManual, diferencaParaTotal, atualSimNao, barra, atingida, ritmo, progresso, batida, ultimoMesCompleto, atualFinanceiro,
    semanaRevisada, esforco, alinhamento, candidatasMissao };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.MetasCalc = api;
})(typeof window !== 'undefined' ? window : globalThis);
