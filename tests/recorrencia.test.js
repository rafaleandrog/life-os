/* Testes do motor de recorrência (sem DOM). Uso: node tests/recorrencia.test.js */
const R = require('../assets/services/recorrencia.js');
let falhas = 0, n = 0;
const eq = (a, b, m) => { n++; const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) { falhas++; console.log('FALHA ' + m + '\n   obtido:   ' + JSON.stringify(a) + '\n   esperado: ' + JSON.stringify(b)); } else console.log('ok   ' + m); };
const prox = (rec, apos) => R.recProxima(rec, apos);

// diária, intervalo, dia sim/dia não, dias úteis
eq(prox({ tipo: 'diaria' }, '2026-12-31'), '2027-01-01', 'diária: virada de ano');
eq(prox({ tipo: 'intervalo', intervalo: 2 }, '2026-12-14'), '2026-12-16', 'dia sim, dia não');
eq(prox({ tipo: 'intervalo', intervalo: 10 }, '2026-02-25'), '2026-03-07', 'a cada 10 dias cruzando fevereiro');
eq(prox({ tipo: 'uteis' }, '2026-12-18'), '2026-12-21', 'dias úteis: sexta → segunda');
eq(prox({ tipo: 'uteis' }, '2026-12-14'), '2026-12-15', 'dias úteis: segunda → terça');
// semanal
eq(prox({ tipo: 'semanal', dias: [2] }, '2026-12-15'), '2026-12-22', 'toda terça: de terça para a terça seguinte');
eq(prox({ tipo: 'semanal', dias: [2] }, '2026-12-14'), '2026-12-15', 'toda terça: de segunda para terça');
eq(prox({ tipo: 'semanal', dias: [1, 3, 5] }, '2026-12-16'), '2026-12-18', 'seg/qua/sex: de quarta para sexta');
eq(prox({ tipo: 'semanal', dias: [1, 3, 5] }, '2026-12-18'), '2026-12-21', 'seg/qua/sex: de sexta para segunda');
eq(prox({ tipo: 'semanal', dias: [0, 6] }, '2026-12-19'), '2026-12-20', 'fim de semana: sábado → domingo');
eq(prox({ tipo: 'semanal', dias: [2], cada: 2 }, '2026-12-15'), '2026-12-29', 'a cada 2 semanas (terça)');
eq(prox({ tipo: 'semanal', dias: [1, 4], cada: 2 }, '2026-12-14'), '2026-12-17', 'a cada 2 semanas seg/qui: dentro da semana');
eq(prox({ tipo: 'semanal', dias: [1, 4], cada: 2 }, '2026-12-17'), '2026-12-28', 'a cada 2 semanas seg/qui: pula uma semana');
eq(prox({ tipo: 'semanal' }, '2026-12-17'), '2026-12-24', 'semanal sem dias usa o dia da data base');
// mensal
eq(prox({ tipo: 'mensal', dia: 5 }, '2026-12-05'), '2027-01-05', 'todo dia 5: virada de ano');
eq(prox({ tipo: 'mensal', dia: 5 }, '2026-12-01'), '2026-12-05', 'todo dia 5: ainda neste mês');
eq(prox({ tipo: 'mensal', dia: 31 }, '2026-01-31'), '2026-02-28', 'dia 31 em fevereiro cai no último dia');
eq(prox({ tipo: 'mensal', dia: 31 }, '2028-01-31'), '2028-02-29', 'dia 31 em fevereiro de ano bissexto');
eq(prox({ tipo: 'mensal', dia: 31 }, '2026-02-28'), '2026-03-31', 'dia 31 volta a 31 em março');
eq(prox({ tipo: 'mensal', dia: 'ultimo' }, '2026-01-31'), '2026-02-28', 'último dia do mês');
eq(prox({ tipo: 'mensal', dia: 'ultimo_util' }, '2026-12-14'), '2026-12-31', 'último dia útil: 31/12/2026 é quinta');
eq(prox({ tipo: 'mensal', dia: 'ultimo_util' }, '2026-12-31'), '2027-01-29', 'último dia útil: 31/01/2027 é domingo → sexta 29');
eq(prox({ tipo: 'mensal', dia: 'ultimo_util' }, '2026-05-15'), '2026-05-29', 'último dia útil: 31/05/2026 é domingo → sexta 29');
eq(prox({ tipo: 'mensal', semana: { n: 1, dow: 1 } }, '2026-12-14'), '2027-01-04', 'primeira segunda do mês');
eq(prox({ tipo: 'mensal', semana: { n: 1, dow: 1 } }, '2026-12-01'), '2026-12-07', 'primeira segunda: ainda neste mês');
eq(prox({ tipo: 'mensal', semana: { n: -1, dow: 5 } }, '2026-12-14'), '2026-12-25', 'última sexta do mês');
eq(prox({ tipo: 'mensal', semana: { n: 3, dow: 3 } }, '2026-12-14'), '2026-12-16', 'terceira quarta do mês');
eq(prox({ tipo: 'mensal', dia: 10, cada: 3 }, '2026-12-10'), '2027-03-10', 'a cada 3 meses');
eq(prox({ tipo: 'mensal', dia: 10, cada: 3 }, '2026-12-05'), '2026-12-10', 'a cada 3 meses: ainda neste mês');
// anual
eq(prox({ tipo: 'anual' }, '2026-12-14'), '2027-12-14', 'anual');
eq(prox({ tipo: 'anual' }, '2028-02-29'), '2029-02-28', 'anual: 29/02 → 28/02 em ano comum');
// fim da série
eq(prox({ tipo: 'semanal', dias: [2], ate: '2026-12-22' }, '2026-12-15'), '2026-12-22', 'data final: ainda vale no último dia');
eq(prox({ tipo: 'semanal', dias: [2], ate: '2026-12-22' }, '2026-12-22'), null, 'data final: depois dela a série acaba');
eq(prox(null, '2026-12-14'), null, 'sem recorrência');
eq(prox({ tipo: 'inexistente' }, '2026-12-14'), null, 'tipo desconhecido');
// base: concluir atrasada não cria ocorrência no passado; "após concluir" conta da conclusão
eq(R.recBase({ tipo: 'diaria' }, '2026-12-01', '2026-12-14'), '2026-12-14', 'base: tarefa atrasada conta de hoje');
eq(R.recBase({ tipo: 'diaria' }, '2026-12-20', '2026-12-14'), '2026-12-20', 'base: concluída antes do prazo conta do vencimento');
eq(R.recBase({ tipo: 'intervalo', intervalo: 3, apos_conclusao: true }, '2026-12-20', '2026-12-14'), '2026-12-14', 'base: após concluir conta da conclusão');
eq(prox({ tipo: 'semanal', dias: [2] }, R.recBase({ tipo: 'semanal', dias: [2] }, '2026-12-01', '2026-12-14')), '2026-12-15', 'terça atrasada concluída na segunda → próxima terça futura');
// primeira ocorrência
eq(R.recPrimeira({ tipo: 'semanal', dias: [1] }, '2026-12-14'), '2026-12-14', 'primeira ocorrência: hoje já bate');
eq(R.recPrimeira({ tipo: 'semanal', dias: [1, 3] }, '2026-12-15'), '2026-12-16', 'primeira ocorrência: seg/qua numa terça → quarta');
eq(R.recPrimeira({ tipo: 'mensal', dia: 5 }, '2026-12-14'), '2027-01-05', 'primeira ocorrência: dia 5 já passou');
// prévia
eq(R.recPrevia({ tipo: 'semanal', dias: [2] }, '2026-12-14', 3), ['2026-12-15', '2026-12-22', '2026-12-29'], 'prévia: próximas 3 terças');
eq(R.recPrevia({ tipo: 'semanal', dias: [2], ate: '2026-12-22' }, '2026-12-14', 3), ['2026-12-15', '2026-12-22'], 'prévia respeita a data final');
// rótulos
eq(R.recLabel({ tipo: 'semanal', dias: [2] }), 'toda terça', 'rótulo: toda terça');
eq(R.recLabel({ tipo: 'semanal', dias: [6] }), 'todo sábado', 'rótulo: todo sábado');
eq(R.recLabel({ tipo: 'semanal', dias: [1, 2, 3, 4, 5] }), 'dias úteis', 'rótulo: dias úteis');
eq(R.recLabel({ tipo: 'intervalo', intervalo: 2 }), 'dia sim, dia não', 'rótulo: dia sim, dia não');
eq(R.recLabel({ tipo: 'mensal', dia: 'ultimo_util' }), 'último dia útil do mês', 'rótulo: último dia útil');
eq(R.recLabel({ tipo: 'mensal', semana: { n: 1, dow: 1 } }), 'toda 1ª segunda do mês', 'rótulo: 1ª segunda');
eq(R.recLabel({ tipo: 'semanal', dias: [2], ate: '2026-12-22' }), 'toda terça · até 22/12', 'rótulo com data final');
// texto livre em português
const pt = (t, rec) => eq((R.recParseTexto(t) || {}).rec, rec, 'texto: "' + t + '"');
pt('Entregar relatório toda terça', { tipo: 'semanal', dias: [2] });
pt('Treino toda segunda e quarta', { tipo: 'semanal', dias: [1, 3] });
pt('Revisar às terças', undefined);
pt('Regar plantas dia sim dia não', { tipo: 'intervalo', intervalo: 2 });
pt('Pagar aluguel todo dia 5', { tipo: 'mensal', dia: 5 });
pt('Fechar caixa no último dia útil', { tipo: 'mensal', dia: 'ultimo_util' });
pt('Reunião primeira segunda do mês', { tipo: 'mensal', semana: { n: 1, dow: 1 } });
pt('Backup a cada 2 semanas', { tipo: 'semanal', cada: 2 });
pt('Revisão a cada 3 meses', { tipo: 'mensal', cada: 3 });
pt('Remédio todo dia', { tipo: 'diaria' });
pt('Ponto nos dias úteis', { tipo: 'uteis' });
pt('Aniversário todo ano', { tipo: 'anual' });
pt('Alongar a cada 3 dias após concluir', { tipo: 'intervalo', intervalo: 3, apos_conclusao: true });
pt('Comprar pão amanhã', undefined);
console.log(falhas ? '\n' + falhas + ' falha(s) de ' + n : '\nTodos os ' + n + ' testes passaram');
process.exit(falhas ? 1 : 0);
