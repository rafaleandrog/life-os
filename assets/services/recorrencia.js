'use strict';
/* ============ RECORRÊNCIA (estilo Todoist) ============
   Motor puro, sem DOM: datas "YYYY-MM-DD" calculadas em UTC (nada de fuso/horário de verão).
   Formato guardado em tarefas.recorrencia (jsonb):
     { tipo: 'diaria' | 'uteis' | 'intervalo' | 'semanal' | 'mensal' | 'anual',
       intervalo: N            (intervalo: a cada N dias; 2 = dia sim, dia não)
       dias: [0..6]            (semanal: 0 = domingo)
       cada: N                 (semanal: a cada N semanas · mensal: a cada N meses; padrão 1)
       dia: 1..31 | 'ultimo' | 'ultimo_util'   (mensal)
       semana: { n: 1..4 | -1, dow: 0..6 }     (mensal: "primeira segunda", "última sexta")
       ate: 'YYYY-MM-DD'       (última data permitida da série)
       apos_conclusao: true    (próxima a partir de quando concluiu, não da data programada)
       data_original: 'YYYY-MM-DD'  (esta ocorrência foi trazida para outro dia; a série continua contando desta data)
       proxima_id, proxima_data     (na concluída: a ocorrência que a conclusão criou) }
   Funciona no navegador (globais rec*) e no Node (module.exports) para os testes. */
(function (raiz) {
  const P = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const F = d => d.toISOString().slice(0, 10);
  const soma = (s, n) => { const d = P(s); d.setUTCDate(d.getUTCDate() + n); return F(d); };
  const dow = s => P(s).getUTCDay();
  const diasMes = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const ISO = /^\d{4}-\d{2}-\d{2}$/;
  const DIAS_C = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const DIAS_F = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const DIAS_FEM = [0, 1, 1, 1, 1, 1, 0]; // 1 = "toda" (segunda-feira…), 0 = "todo" (domingo, sábado)
  const ORD = { 1: '1ª', 2: '2ª', 3: '3ª', 4: '4ª', '-1': 'última' };
  const sem = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  /* candidato do mês (y, m 0-based) para regras mensais; null se a regra não se aplica */
  function candidatoMes(rec, y, m) {
    const ult = diasMes(y, m);
    if (rec.semana && rec.semana.dow !== undefined) {
      const n = Number(rec.semana.n), alvo = Number(rec.semana.dow);
      if (n === -1) { let d = ult; while (dow(F(new Date(Date.UTC(y, m, d)))) !== alvo) d--; return F(new Date(Date.UTC(y, m, d))); }
      const primeiro = (alvo - new Date(Date.UTC(y, m, 1)).getUTCDay() + 7) % 7 + 1;
      const d = primeiro + (n - 1) * 7;
      return d <= ult ? F(new Date(Date.UTC(y, m, d))) : null;
    }
    if (rec.dia === 'ultimo') return F(new Date(Date.UTC(y, m, ult)));
    if (rec.dia === 'ultimo_util') { let d = ult; while ([0, 6].includes(new Date(Date.UTC(y, m, d)).getUTCDay())) d--; return F(new Date(Date.UTC(y, m, d))); }
    return F(new Date(Date.UTC(y, m, Math.min(Math.max(1, Number(rec.dia) || 1), ult))));
  }

  /* próxima data ESTRITAMENTE depois de `apos` (ou null se a série acabou / regra inválida) */
  function recProxima(rec, apos) {
    if (!rec || !ISO.test(apos || '')) return null;
    let r = null;
    const cada = Math.max(1, Math.floor(Number(rec.cada)) || 1);
    if (rec.tipo === 'diaria') r = soma(apos, 1);
    else if (rec.tipo === 'intervalo') r = soma(apos, Math.max(1, Math.floor(Number(rec.intervalo)) || 1));
    else if (rec.tipo === 'uteis') { r = soma(apos, 1); while ([0, 6].includes(dow(r))) r = soma(r, 1); }
    else if (rec.tipo === 'semanal') {
      const dias = (Array.isArray(rec.dias) && rec.dias.length ? [...new Set(rec.dias.map(Number))] : [dow(apos)]).sort((a, b) => a - b);
      const hoje = dow(apos), depois = dias.find(d => d > hoje);
      r = depois !== undefined ? soma(apos, depois - hoje) : soma(apos, -hoje + 7 * cada + dias[0]); // semana começa no domingo
    } else if (rec.tipo === 'mensal') {
      const b = P(apos); let y = b.getUTCFullYear(), m = b.getUTCMonth();
      for (let i = 0; i < 24 && !r; i++) {
        const c = candidatoMes(rec, y, m);
        if (c && c > apos) r = c; else { m += cada; while (m > 11) { m -= 12; y++; } }
      }
    } else if (rec.tipo === 'anual') {
      const b = P(apos), y = b.getUTCFullYear() + 1, m = b.getUTCMonth();
      r = F(new Date(Date.UTC(y, m, Math.min(b.getUTCDate(), diasMes(y, m)))));
    }
    if (!r) return null;
    if (rec.ate && ISO.test(rec.ate) && r > rec.ate) return null;
    return r;
  }
  /* de onde contar a próxima: da conclusão (apos_conclusao) ou da data programada, nunca do passado */
  function recBase(rec, vencimento, hoje) {
    if (rec && rec.apos_conclusao) return hoje;
    return [vencimento, rec && rec.data_original].reduce((a, d) => d && d > a ? d : a, hoje);
  }
  /* só a regra, sem o que é desta ocorrência: é o que a próxima recebe */
  function recRegra(rec) { if (!rec) return rec || null; const { data_original, proxima_id, proxima_data, ...r } = rec; return r; }
  /* campos para pôr a tarefa em outro dia sem perder a data da ocorrência (missão, foco, mínima, planejar o dia) */
  function recMover(t, data) {
    if (!t.recorrencia) return { vencimento: data };
    const { data_original, ...r } = t.recorrencia, orig = data_original || t.vencimento;
    return { vencimento: data, recorrencia: orig && orig !== data ? { ...r, data_original: orig } : r };
  }
  /* primeira ocorrência de uma série nova: hoje, se hoje já bate com a regra */
  const recPrimeira = (rec, hoje) => recProxima(rec, soma(hoje, -1));
  function recPrevia(rec, apos, n) {
    const out = []; let d = apos;
    for (let i = 0; i < (n || 3); i++) { d = recProxima(rec, d); if (!d) break; out.push(d); }
    return out;
  }
  function recLabel(rec) {
    if (!rec) return '';
    const cada = Math.max(1, Math.floor(Number(rec.cada)) || 1);
    let t = '';
    if (rec.tipo === 'diaria') t = 'todo dia';
    else if (rec.tipo === 'uteis') t = 'dias úteis';
    else if (rec.tipo === 'intervalo') { const n = Math.max(1, Number(rec.intervalo) || 1); t = n === 1 ? 'todo dia' : n === 2 ? 'dia sim, dia não' : 'a cada ' + n + ' dias'; }
    else if (rec.tipo === 'semanal') {
      const dias = [...new Set((rec.dias || []).map(Number))].sort((a, b) => a - b);
      const util = dias.join() === '1,2,3,4,5';
      const nomes = dias.length === 1 ? (DIAS_FEM[dias[0]] ? 'toda ' : 'todo ') + DIAS_F[dias[0]] : dias.map(d => DIAS_C[d]).join(', ');
      t = cada > 1 ? 'a cada ' + cada + ' semanas' + (dias.length ? ' (' + dias.map(d => DIAS_C[d]).join(', ') + ')' : '') : util ? 'dias úteis' : dias.length ? nomes : 'toda semana';
    } else if (rec.tipo === 'mensal') {
      const mes = cada > 1 ? 'a cada ' + cada + ' meses' : 'todo mês';
      if (rec.semana && rec.semana.dow !== undefined) t = (cada > 1 ? mes + ': ' : 'toda ') + ORD[String(rec.semana.n)] + ' ' + DIAS_F[rec.semana.dow] + (cada > 1 ? '' : ' do mês');
      else if (rec.dia === 'ultimo') t = cada > 1 ? mes + ', último dia' : 'último dia do mês';
      else if (rec.dia === 'ultimo_util') t = cada > 1 ? mes + ', último dia útil' : 'último dia útil do mês';
      else t = cada > 1 ? mes + ', dia ' + (rec.dia || 1) : 'todo dia ' + (rec.dia || 1);
    } else if (rec.tipo === 'anual') t = 'todo ano';
    else return '';
    if (rec.apos_conclusao) t += ' · após concluir';
    if (rec.ate && ISO.test(rec.ate)) t += ' · até ' + rec.ate.slice(8) + '/' + rec.ate.slice(5, 7);
    return t;
  }
  /* "Toda terça", "dia sim dia não", "último dia útil"… → { rec, raw } ou null. Não mexe em hora/data. */
  function recParseTexto(txt) {
    const s = String(txt || ''), n = sem(s);
    const acha = re => { const m = n.match(re); return m ? { m, raw: s.substr(m.index, m[0].length) } : null; };
    const dowRe = '(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?:-feira)?s?';
    const dowN = nome => ({ domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 })[nome];
    const fim = (rec, a) => {
      const conc = acha(/\b(?:apos|depois de) (?:concluir|completar|fazer)\b|\ba partir da conclusao\b/);
      if (conc) rec.apos_conclusao = true;
      return { rec, raw: a.raw + (conc ? ' ' + conc.raw : '') };
    };
    let a;
    if ((a = acha(/\bdia sim,? (?:e )?dia nao\b/))) return fim({ tipo: 'intervalo', intervalo: 2 }, a);
    if ((a = acha(/\bultimo dia util(?: do mes)?\b/))) return fim({ tipo: 'mensal', dia: 'ultimo_util' }, a);
    if ((a = acha(/\bultimo dia do mes\b/))) return fim({ tipo: 'mensal', dia: 'ultimo' }, a);
    if ((a = acha(new RegExp('\\b(?:toda |todo |todas as |todos os )?(primeira|segunda|terceira|quarta|quinta|ultima|ultimo) ' + dowRe + ' do mes\\b')))) {
      const ord = { primeira: 1, segunda: 2, terceira: 3, quarta: 4, quinta: 4, ultima: -1, ultimo: -1 }[a.m[1]];
      return fim({ tipo: 'mensal', semana: { n: ord, dow: dowN(a.m[2]) } }, a);
    }
    if ((a = acha(/\b(?:todos os dias uteis|todo dia util|dias uteis|de segunda a sexta)\b/))) return fim({ tipo: 'uteis' }, a);
    if ((a = acha(/\ba cada (\d{1,3}) (dias?|semanas?|meses|mes)\b/))) {
      const k = Number(a.m[1]), u = a.m[2][0];
      if (u === 'd') return fim({ tipo: 'intervalo', intervalo: k }, a);
      if (u === 's') return fim({ tipo: 'semanal', cada: k }, a);
      return fim({ tipo: 'mensal', cada: k }, a);
    }
    if ((a = acha(/\btodo dia (\d{1,2})\b/))) return fim({ tipo: 'mensal', dia: Number(a.m[1]) }, a);
    if ((a = acha(/\b(?:todo dia|todos os dias|diariamente)\b/))) return fim({ tipo: 'diaria' }, a);
    if ((a = acha(new RegExp('\\btod[ao]s?\\s+(?:as\\s+|os\\s+)?((?:' + dowRe + '(?:\\s*(?:,|e)\\s*)?)+)')))) {
      const dias = [...a.m[1].matchAll(/(domingo|segunda|terca|quarta|quinta|sexta|sabado)/g)].map(x => dowN(x[1]));
      if (dias.length) return fim({ tipo: 'semanal', dias: [...new Set(dias)].sort((x, y) => x - y) }, a);
    }
    if ((a = acha(/\b(?:todo mes|mensalmente)\b/))) return fim({ tipo: 'mensal' }, a);
    if ((a = acha(/\b(?:toda semana|semanalmente)\b/))) return fim({ tipo: 'semanal' }, a);
    if ((a = acha(/\b(?:todo ano|anualmente)\b/))) return fim({ tipo: 'anual' }, a);
    return null;
  }
  const api = { recProxima, recBase, recRegra, recMover, recPrimeira, recPrevia, recLabel, recParseTexto };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else Object.assign(raiz, api);
})(typeof window !== 'undefined' ? window : globalThis);
