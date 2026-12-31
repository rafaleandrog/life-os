/* Testes dos cálculos de metas (sem DOM). Uso: node tests/metas.test.js */
const M = require('../assets/services/metas.js');
let falhas = 0, n = 0;
// NaN e Infinity viram null no JSON; marcar para não passarem por null
const J = x => JSON.stringify(x, (k, v) => typeof v === 'number' && !Number.isFinite(v) ? 'NUMERO INVALIDO' : v);
const eq = (a, b, m) => { n++; const ok = J(a) === J(b); if (!ok) { falhas++; console.log('FALHA ' + m + '\n   obtido:   ' + J(a) + '\n   esperado: ' + J(b)); } else console.log('ok   ' + m); };
const campos = (o, ks) => ks.map(k => o[k]);

// status
eq(M.statusDe({}), 'ativa', 'status: linha antiga aberta');
eq(M.statusDe({ concluida: true }), 'batida', 'status: linha antiga concluída');
eq(M.statusDe({ concluida: true, status: 'ativa' }), 'batida', 'status: concluída gravada por versão antiga');
eq(M.statusDe({ concluida: true, status: 'encerrada' }), 'encerrada', 'status: encerrada manda');
eq(['fila', 'ativa', 'batida', 'encerrada'].map(s => M.metaAtiva({ status: s })), [false, true, false, false], 'metaAtiva só para ativa');
eq([M.anoDaMeta({ ano: 2027 }), M.anoDaMeta({ prazo: '2026-06-30' }), M.anoDaMeta({})], [2027, 2026, null], 'ano da meta');
eq([M.fimDaMeta({ prazo: '2026-06-30', ano: 2026 }), M.fimDaMeta({ ano: 2027 }), M.fimDaMeta({})], ['2026-06-30', '2027-12-31', null], 'fim da meta');

// trimestres
[['01-01', '03-31'], ['04-01', '06-30'], ['07-01', '09-30'], ['10-01', '12-31']].forEach(([a, b], i) => {
  const t = i + 1, ini = '2027-' + a, fim = '2027-' + b;
  eq([M.trimestreDe(ini), M.trimestreDe(fim)], [t, t], 'trimestre ' + t + ': primeiro e último dia');
  eq(M.limitesTrimestre(2027, t), { ini, fim }, 'trimestre ' + t + ': limites');
  const m = { id: 'm', ano: 2027, trimestres_chave: [t] };
  eq([ini, fim].map(h => M.metasChave([m], h).length), [1, 1], 'trimestre ' + t + ': meta-chave no primeiro e no último dia');
});
eq(['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-10', '2027-03-31'].map(M.semanaDoTrimestre), [1, 1, 2, 3, 14], 'semana do trimestre: 01/01/2027 é sexta, a 2ª começa no domingo');
eq(['2026-02-28', '2028-10-01', '2028-10-08'].map(M.semanaDoTrimestre), [9, 1, 2], 'semana do trimestre: outro ano e trimestre que começa no domingo');
eq(M.metasChave([
  { id: 'a', ano: 2027, trimestres_chave: [1, 2] }, { id: 'b', ano: 2027, trimestres_chave: null }, { id: 'c', ano: 2026, trimestres_chave: [1] },
  { id: 'd', ano: 2027, trimestres_chave: [1], status: 'fila' }, { id: 'e', prazo: '2027-05-01', trimestres_chave: [1] }, { id: 'f', ano: 2027, trimestres_chave: [2] }
], '2027-02-10').map(m => m.id), ['a', 'e'], 'metas-chave: ativas, do ano e do trimestre');

// herança da meta
const projs = { frente: { id: 'frente', tipo: 'frente', meta_id: 'mF' }, proj: { id: 'proj', tipo: 'projeto', pai_id: 'frente', meta_id: 'mP' },
  semMeta: { id: 'semMeta', tipo: 'projeto', pai_id: 'frente' }, orfao: { id: 'orfao', tipo: 'projeto', pai_id: 'sumiu' } };
const pp = id => projs[id];
eq(M.metaIdDe({ meta_id: 'mT', projeto_id: 'proj' }, pp), 'mT', 'herança: a da tarefa vem primeiro');
eq(M.metaIdDe({ projeto_id: 'proj' }, pp), 'mP', 'herança: depois a do projeto');
eq(M.metaIdDe({ projeto_id: 'semMeta' }, pp), 'mF', 'herança: depois a da frente do projeto');
eq(M.metaIdDe({ projeto_id: 'frente' }, pp), 'mF', 'herança: tarefa direto na frente');
eq([{ projeto_id: 'nada' }, { projeto_id: 'orfao' }, {}].map(t => M.metaIdDe(t, pp)), [null, null, null], 'herança: projeto ou pai inexistente');

// valor atual
const manual = { id: 'm', valor_inicial: '10' }, regs = [{ meta_id: 'm', valor: '2.5' }, { meta_id: 'm', valor: -1 }, { meta_id: 'x', valor: 99 }];
eq(M.atualManual(manual, regs), 11.5, 'manual: início + registros da própria meta');
eq(M.atualManual({ id: 'm' }, []), 0, 'manual: sem início nem registros');
eq(M.diferencaParaTotal(manual, regs, 12), 0.5, 'manual: "está em 12" grava a diferença');
eq(M.diferencaParaTotal(manual, regs, 9), -2.5, 'manual: total menor grava diferença negativa');
eq(M.atualManual({ id: 'm' }, Array(10).fill({ meta_id: 'm', valor: 0.1 })), 1, 'manual: dez vezes 0,1 dá 1');
const sn = { id: 'mP', tipo: 'sim_nao' };
const tsn = [{ projeto_id: 'proj', concluida: true }, { projeto_id: 'proj' }, { projeto_id: 'proj', abandonada: true }, { projeto_id: 'proj', abandonada: true }, { projeto_id: 'frente', concluida: true }];
eq(M.atualSimNao(sn, tsn, pp), { feitas: 1, total: 2, atual: 0.5 }, 'sim/não: abandonadas não contam');
eq(M.atualSimNao(sn, [], pp), { feitas: 0, total: 0, atual: 0 }, 'sim/não: sem tarefas é 0, não NaN');
eq(M.atingida(sn, 1), false, 'sim/não: 100% não bate sozinha');
eq(campos(M.progresso(sn, 1, '2027-01-10', {}), ['pct', 'status', 'ritmo', 'alvo']), [1, 'andamento', null, 1], 'sim/não: 100% espera a confirmação');
eq(M.batida({ ...sn, status: 'batida' }, 0), true, 'sim/não: confirmada');

// barra
eq(M.barra(0, 5, 10, 'aumentar'), 0.5, 'barra: subir');
eq(M.barra(20, 25, 30, 'aumentar'), 0.5, 'barra: subir com início diferente de zero');
eq([M.barra(10, 10, 5, 'reduzir'), M.barra(10, 7.5, 5, 'reduzir'), M.barra(10, 5, 5, 'reduzir')], [0, 0.5, 1], 'barra: reduzir de 10 para 5 começa em 0');
eq([M.barra(0, 15, 10, 'aumentar'), M.barra(10, 2, 5, 'reduzir')], [1, 1], 'barra: passou do alvo');
eq([M.barra(5, 2, 10, 'aumentar'), M.barra(10, 12, 5, 'reduzir')], [0, 0], 'barra: andou para trás');
eq([M.barra(0, 8, 5, 'reduzir'), M.barra(0, 5, 5, 'reduzir'), M.barra(0, 0, 5, 'reduzir')], [0, 1, 0], 'barra: reduzir sem ponto de partida');
eq([M.barra(5, 4, 5, 'aumentar'), M.barra(5, 5, 5, 'aumentar'), M.barra(0, 0, 0, 'reduzir')], [0, 1, 0], 'barra: alvo igual ao início, sem NaN');
eq([M.barra(0, null, 10), M.barra(0, NaN, 10), M.barra(null, 5, 10), M.barra(0, 5, undefined)], [0, 0, 0.5, 0], 'barra: valores ausentes');

// atingida
const red = { direcao: 'reduzir', valor_inicial: 10, valor_alvo: 5 }, redSem = { direcao: 'reduzir', valor_inicial: 0, valor_alvo: 5 };
eq([6, 5, 0, null].map(a => M.atingida(red, a)), [false, true, true, false], 'atingida: reduzir com início');
eq([6, 5, 0, null].map(a => M.atingida(redSem, a)), [false, true, false, false], 'atingida: reduzir sem início exige valor acima de zero');
eq([9, 10, 11, null, NaN].map(a => M.atingida({ valor_alvo: 10 }, a)), [false, true, true, false, false], 'atingida: aumentar');
eq(M.atingida({ direcao: 'reduzir', valor_inicial: 10, valor_alvo: 0 }, 0.5), false, 'atingida: alvo zero é zero mesmo');
eq(M.atingida({ valor_alvo: 0 }, 0), false, 'atingida: subir de 0 para 0 não nasce batida');

// ritmo
eq(M.ritmo(4, 10, '2027-01-01', '2027-01-22'), { porSemana: 2, semanas: 3 }, 'ritmo: subir');
eq(M.ritmo(10, 4, '2027-01-01', '2027-01-16'), { porSemana: -2, semanas: 3 }, 'ritmo: reduzir é negativo e semana parcial conta');
eq(M.ritmo(4, 10, '2027-01-01', '2027-01-01'), { porSemana: 6, semanas: 1 }, 'ritmo: prazo hoje');
eq([M.ritmo(4, 10, '2027-01-02', '2027-01-01'), M.ritmo(4, 10, '2027-01-02', null), M.ritmo(null, 10, '2027-01-02', '2027-02-01')], [null, null, null], 'ritmo: prazo passado, sem prazo ou sem dado');

// progresso
const sobe = { ano: 2027, valor_inicial: 0, valor_alvo: 100 }, op = { ini: '2027-01-01' }, meio = '2027-07-02'; // metade do ano: risco abaixo de 35%
const st = (m, a, h, o) => M.progresso(m, a, h || meio, o || op).status;
eq(M.progresso({ prazo: '2027-01-15', valor_inicial: 10, valor_alvo: 20 }, 15, '2027-01-08', op),
  { atual: 15, inicial: 10, alvo: 20, pct: 0.5, atingida: false, ritmo: 5, semanasRestantes: 1, status: 'andamento', reduzir: false, semDados: false }, 'progresso: formato completo');
eq([st(sobe, 30), st(sobe, 40)], ['risco', 'andamento'], 'progresso: risco ao subir');
eq([st({ ...red, ano: 2027 }, 9), st({ ...red, ano: 2027 }, 8)], ['risco', 'andamento'], 'progresso: risco ao reduzir');
eq(st({ ...redSem, ano: 2027 }, 9), 'andamento', 'progresso: reduzir sem início não acusa risco');
eq(st(sobe, 0, meio, {}), 'andamento', 'progresso: sem início da janela não acusa risco');
eq(campos(M.progresso(sobe, 120, meio, op), ['pct', 'status', 'ritmo', 'semanasRestantes']), [1, 'batida', null, null], 'progresso: passou do alvo');
eq([st(sobe, 50, '2028-01-01'), st(sobe, 100, '2028-01-01'), st(sobe, null, '2028-01-01')], ['vencida', 'batida', 'vencida'], 'progresso: prazo passado');
eq(campos(M.progresso({ ...red, ano: 2027 }, null, meio, op), ['atual', 'pct', 'status', 'ritmo', 'atingida', 'semDados']), [10, 0, 'andamento', null, false, true], 'progresso: sem dados');
eq(['fila', 'encerrada', 'batida'].map(s => campos(M.progresso({ ...sobe, status: s }, 100, meio, op), ['status', 'ritmo'])), [['fila', null], ['encerrada', null], ['batida', null]], 'progresso: o status gravado manda');
eq(M.progresso({ ...sobe, status: 'fila' }, 10, meio, op).ritmo, null, 'progresso: fila não tem ritmo');
eq(campos(M.progresso({}, undefined, meio), ['atual', 'inicial', 'alvo', 'pct', 'status']), [0, 0, 1, 0, 'andamento'], 'progresso: meta vazia não gera NaN');
eq([M.batida(sobe, 100), M.batida(sobe, 99), M.batida({ ...sobe, status: 'fila' }, 100), M.batida({ ...sobe, concluida: true }, 0)], [true, false, false, true], 'batida: gravada ou ativa e atingida');

// financeiras
const umc = M.ultimoMesCompleto;
eq(umc('2026-10-24', '2026-12-31'), '2026-09', 'mês completo: dados param no meio do mês');
eq(umc('2026-10-31', '2026-12-31'), '2026-10', 'mês completo: dados até o último dia');
eq(umc('2028-02-28', '2028-04-01'), '2028-01', 'mês completo: 28/02 em ano bissexto não fecha o mês');
eq([umc('2026-12-31', '2026-12-31'), umc('2027-03-31', '2026-12-31')], ['2026-11', '2026-11'], 'mês completo: nunca o corrente nem futuro');
eq([umc('2027-01-10', '2027-01-15'), umc(null, '2027-01-15')], ['2026-12', null], 'mês completo: virada de ano e sem dados');
const fin = x => M.atualFinanceiro({ porMes: { '2025-12': 999, '2026-08': 100.1, '2026-09': -30, '2026-10': 50.2 }, ini: '2026-01-01', fim: '2026-12-31', ultimaData: '2026-10-24', hoje: '2026-12-31', ...x });
eq(fin({ direcao: 'aumentar' }), 120.3, 'financeira: aumentar soma o período, com estorno negativo');
eq(fin({ direcao: 'reduzir' }), -30, 'financeira: reduzir usa o último mês completo, com sinal');
eq(fin({ direcao: 'reduzir', porMes: { '2026-10': 50 } }), 0, 'financeira: mês completo sem lançamento é zero');
eq(fin({ direcao: 'reduzir', ini: '2026-10-01' }), null, 'financeira: mês completo fora do período');
eq([fin({ direcao: 'aumentar', ultimaData: null }), fin({ direcao: 'reduzir', ultimaData: null })], [null, null], 'financeira: sem importação não é zero');

// semana revisada
eq(M.semanaRevisada('2026-12-26'), { ini: '2026-12-20', fim: '2026-12-26' }, 'semana revisada: sábado já vale a que termina hoje');
eq(M.semanaRevisada('2026-12-27'), { ini: '2026-12-20', fim: '2026-12-26' }, 'semana revisada: domingo');
eq(M.semanaRevisada('2026-12-28'), { ini: '2026-12-20', fim: '2026-12-26' }, 'semana revisada: segunda');
eq(M.semanaRevisada('2027-01-01'), { ini: '2026-12-20', fim: '2026-12-26' }, 'semana revisada: sexta 01/01 olha para o ano anterior');
eq(M.semanaRevisada('2027-01-02'), { ini: '2026-12-27', fim: '2027-01-02' }, 'semana revisada: semana que cruza o ano');

// esforço (semana 20 a 26/12/2026)
const sem = { ini: '2026-12-20', fim: '2026-12-26' };
const esf = x => M.esforco({ metaId: 'm', ...sem, tarefas: [], habitos: [], registros: [], projetoPorId: pp, ...x });
const T = x => ({ meta_id: 'm', ...x }), feita = (ts, x) => T({ concluida: true, concluida_em: ts, ...x });
eq(esf({}), { feitas: 0, previstas: 0, pct: null }, 'esforço: nada previsto é null');
eq(esf({ tarefas: [T({ vencimento: '2026-12-20' }), T({ vencimento: '2026-12-26', abandonada: true }), T({ vencimento: '2026-12-27' }), T({}),
  feita('2026-12-23T15:00:00Z'), feita('2026-12-18T15:00:00Z', { vencimento: '2026-12-22' }), { meta_id: 'x', vencimento: '2026-12-22' }] }),
{ feitas: 2, previstas: 3, pct: 2 / 3 }, 'esforço: tarefas previstas e feitas');
eq(esf({ tarefas: [feita('2026-12-27T02:30:00+00:00')] }).feitas, 1, 'esforço: concluída 23h30 de sábado em SP entra na semana');
eq(esf({ tarefas: [feita('2026-12-27T03:30:00+00:00')] }).previstas, 0, 'esforço: concluída 0h30 de domingo em SP não entra');
eq(esf({ tarefas: [feita('2026-12-20T02:59:00Z')] }).previstas, 0, 'esforço: 23h59 do sábado anterior não entra');
eq(esf({ tarefas: [feita('2026-12-28T15:00:00Z', { vencimento: '2026-12-25' })] }), { feitas: 0, previstas: 1, pct: 0 }, 'esforço: feita na semana seguinte não conta nesta');
const reg = (id, dias, valor) => dias.map(d => ({ habito_id: id, data: '2026-12-' + d, valor }));
eq(esf({ habitos: [{ id: 'h', meta_id: 'm', tipo: 'semanal', freq_semanal: 3 }], registros: reg('h', [19, 20, 21, 22, 23, 26], 1) }), { feitas: 3, previstas: 3, pct: 1 }, 'esforço: semanal limitado à frequência');
eq(esf({ habitos: [{ id: 'h', meta_id: 'm', tipo: 'diario', dias_ativos: [1, 3, 5] }], registros: reg('h', [21, 22], 1) }), { feitas: 1, previstas: 3, pct: 1 / 3 }, 'esforço: diário só nos dias ativos');
eq(esf({ habitos: [{ id: 'h', meta_id: 'm', tipo: 'quantidade', meta_quantidade: 8 }], registros: [...reg('h', [20], 8), ...reg('h', [21], 7)] }), { feitas: 1, previstas: 7, pct: 1 / 7 }, 'esforço: quantidade exige a meta do dia');
eq(esf({ habitos: [{ id: 'h', meta_id: 'm', tipo: 'diario', ativo: false }, { id: 'g', tipo: 'diario' }] }).previstas, 0, 'esforço: inativa ou de outra meta fica fora');

// alinhamento
const al = ts => M.alinhamento({ tarefas: ts, ...sem, idsChave: ['m', 'mF'], projetoPorId: pp, minutosDe: t => t.estimativa_min });
eq(al([feita('2026-12-22T12:00:00Z', { estimativa_min: 30 }), feita('2026-12-27T02:30:00Z', { meta_id: null, projeto_id: 'semMeta', estimativa_min: 30 }),
  feita('2026-12-22T12:00:00Z', { meta_id: null, estimativa_min: 60 }), feita('2026-12-10T12:00:00Z', { estimativa_min: 500 }), T({ estimativa_min: 500 })]),
{ min: 60, total: 120, pct: 0.5 }, 'alinhamento: minutos em metas-chave, com herança');
eq(al([]), { min: 0, total: 0, pct: null }, 'alinhamento: nada concluído é null');

// candidatas a missão (quarta, 23/12/2026)
const cand = x => M.candidatasMissao({ metasChave: [{ id: 'a' }, { id: 'b' }, { id: 'c' }], tarefas: [], habitos: [], registros: [], hoje: '2026-12-23', projetoPorId: pp, esforcoDe: () => null, ...x }).map(c => c.tipo[0] + ':' + c.id + ':' + c.meta_id);
const ta = (id, meta_id, vencimento, prioridade, x) => ({ id, meta_id, vencimento, prioridade, ...x });
const ha = (id, meta_id, x) => ({ id, meta_id, tipo: 'diario', ...x });
eq(cand({ esforcoDe: id => ({ a: 0.8, b: null, c: 0.2 })[id], tarefas: ['a', 'b', 'c'].map(m => ta('t' + m, m)) }), ['t:tb:b', 't:tc:c', 't:ta:a'], 'candidatas: menor esforço primeiro, null conta como 0');
eq(cand({ esforcoDe: id => ({ feitas: 1, previstas: 2, pct: id === 'c' ? 0 : 1 }), tarefas: [ta('ta', 'a'), ta('tc', 'c')] }), ['t:tc:c', 't:ta:a'], 'candidatas: aceita o resultado de esforco()');
const umaMeta = [{ id: 'a' }];
eq(cand({ metasChave: umaMeta, habitos: [ha('h', 'a')], tarefas: [ta('prox', 'a', '2026-12-24'), ta('hoje', 'a', '2026-12-23')] }), ['r:h:a', 't:hoje:a', 't:prox:a'], 'candidatas: rotina, atrasada ou de hoje, próxima');
eq(cand({ metasChave: umaMeta, tarefas: [ta('semPrazo', 'a', null, 1), ta('p3', 'a', '2026-12-28', 3), ta('p1', 'a', '2026-12-28', 1), ta('antes', 'a', '2026-12-27', 4)] }), ['t:antes:a', 't:p1:a', 't:p3:a'], 'candidatas: prazo, prioridade, sem prazo por último');
eq(cand({ habitos: [ha('h', 'a')], tarefas: [ta('a1', 'a'), ta('a2', 'a'), ta('b1', 'b')] }), ['r:h:a', 't:b1:b', 't:a1:a'], 'candidatas: uma por meta e a vaga vai para a segunda opção');
eq(cand({ habitos: [ha('feita', 'a'), ha('off', 'a', { ativo: false }), ha('outroDia', 'a', { dias_ativos: [1] })], registros: reg('feita', [23], 1),
  tarefas: [ta('x', 'a', null, 1, { concluida: true }), ta('y', 'a', null, 1, { abandonada: true }), ta('z', null), ta('w', 'fora')] }), [], 'candidatas: só abertas, ativas e de metas-chave');
eq(cand({ habitos: [ha('cota', 'a', { tipo: 'semanal', freq_semanal: 2 }), ha('falta', 'b', { tipo: 'semanal', freq_semanal: 3 })], registros: [...reg('cota', [20, 21], 1), ...reg('falta', [20, 21], 1)] }), ['r:falta:b'], 'candidatas: semanal com a cota cumprida sai');
eq(cand({ metasChave: [{ id: 'mF' }], tarefas: [{ id: 't', projeto_id: 'semMeta' }] }), ['t:t:mF'], 'candidatas: meta herdada da frente');
eq(cand({ metasChave: [] }), [], 'candidatas: sem metas-chave');

// no navegador, um único global
const alvoWin = {};
new Function('window', 'module', require('fs').readFileSync(require.resolve('../assets/services/metas.js'), 'utf8'))(alvoWin, undefined);
eq([Object.keys(alvoWin), Object.keys(alvoWin.MetasCalc).length === Object.keys(M).length], [['MetasCalc'], true], 'navegador: só window.MetasCalc');

console.log(falhas ? '\n' + falhas + ' falha(s) de ' + n : '\nTodos os ' + n + ' testes passaram');
process.exit(falhas ? 1 : 0);
