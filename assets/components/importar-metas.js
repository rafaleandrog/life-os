'use strict';
/* ============ IMPORTAR METAS (Fase 7) ============
   Lê o metas.json da ferramenta de planejamento. Três passos:
   1) ler(texto): valida e padroniza o arquivo (nomes de campo, datas, horas, dias e números variados);
   2) planejar(arq, dados, respostas, opts): compara com o app e devolve o que criar, atualizar e perguntar;
   3) a tela mostra a prévia e só grava depois de confirmar.
   Os passos 1 e 2 são puros (sem DOM e sem estado), testáveis no Node. */
(function (raiz) {
  const Calc = typeof module !== 'undefined' && module.exports ? require('../services/metas.js') : raiz.MetasCalc;
  const NOTA = 'Importado do arquivo de metas';
  const MAX_CHAVE = 3, MIN_RAPIDA = 10, MIN_PADRAO = 30;
  const APELIDOS_AREA = { 'trabalho e negocios': 'trabalho' };

  /* ---------- leitura tolerante ---------- */
  const chaveNome = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
  const vazio = v => v === null || v === undefined || v === '' || (typeof v === 'string' && !v.trim());
  const ehObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const p2 = n => String(n).padStart(2, '0');
  const primeiroDe = (o, ks) => { for (const k of ks) if (!vazio(o[k])) return o[k]; return undefined; };
  function texto(v) {
    if (vazio(v) || typeof v === 'boolean') return '';
    if (Array.isArray(v)) return v.map(texto).filter(Boolean).join('\n');
    if (ehObj(v)) return texto(primeiroDe(v, ['texto', 'nome', 'frase', 'titulo', 'foco', 'descricao']));
    return String(v).trim();
  }
  /* lista, um item só, ou mapa {nome: item} */
  function itens(v) {
    if (Array.isArray(v)) return v.filter(x => !vazio(x));
    if (vazio(v) || typeof v === 'boolean') return [];
    if (!ehObj(v)) return [v];
    const ks = Object.keys(v);
    return ks.length && ks.every(k => ehObj(v[k])) ? ks.map(k => ({ nome: k, ...v[k] })) : [v];
  }
  const no = v => ehObj(v) ? v : { nome: texto(v) };

  /* "1.200,50", "R$ 10 mil", "300 km", "85%": devolve { n, un } ou null */
  function numero(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? { n: v, un: '' } : null;
    if (typeof v !== 'string') return null;
    const m = v.replace(/\u00a0/g, ' ').trim().match(/^(R\$)?\s*([-+]?)\s*(\d[\d.,]*)\s*(.*)$/i);
    if (!m) return null;
    let s = m[3].replace(/[.,]+$/, ''), resto = m[4].trim();
    if (s.includes(',') && s.includes('.')) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    else if (s.includes(',')) s = s.replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    let n = Number(s); if (!Number.isFinite(n)) return null;
    const mult = resto.match(/^(mil(?!h)|k|milh(?:ão|ao|ões|oes)|mi)(?=\s|$)\s*(?:de\s+)?/i);
    if (mult) { n *= /^(mil|k)$/i.test(mult[1]) ? 1000 : 1e6; resto = resto.slice(mult[0].length); }
    if (/^[\d/:.-]/.test(resto) || resto.length > 20) return null; // "12/03", "3 de cada 5 dias por semana": não é um número só
    return { n: m[2] === '-' ? -n : n, un: resto || (m[1] ? 'R$' : '') };
  }
  const minutos = v => { // 45, "45", "45 min", "1h30"
    if (typeof v === 'string') { const h = v.trim().match(/^(\d+)\s*h(?:oras?)?\s*(\d{1,2})?/i); if (h) return Number(h[1]) * 60 + Number(h[2] || 0) || null; }
    const x = numero(v); return x && x.n > 0 ? Math.max(1, Math.round(x.n)) : null;
  };

  const MESES_N = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const ultimoDia = (a, m) => new Date(Date.UTC(a, m, 0)).getUTCDate();
  function dia(a, m, d) {
    a = Number(a); m = Number(m); d = Number(d); if (a < 100) a += 2000;
    return a >= 1900 && a <= 2200 && m >= 1 && m <= 12 && d >= 1 && d <= ultimoDia(a, m) ? a + '-' + p2(m) + '-' + p2(d) : null;
  }
  const fimMes = (a, m) => m >= 1 && m <= 12 ? dia(a, m, ultimoDia(Number(a), Number(m))) : null;
  /* só mês, trimestre ou ano: vale o último dia do período; sem ano, o ano do arquivo */
  function data(v, ano) {
    if (vazio(v) || typeof v === 'boolean') return null;
    const s = chaveNome(v); let m;
    if ((m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:$|[t ])/))) return dia(m[1], m[2], m[3]);
    if ((m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})$/))) return dia(m[3], m[2], m[1]);
    if ((m = s.match(/^(\d{4})[-/](\d{1,2})$/))) return fimMes(m[1], m[2]);
    if ((m = s.match(/^(\d{1,2})[-/](\d{4})$/))) return fimMes(m[2], m[1]);
    if ((m = s.match(/^(20\d\d)$/))) return dia(m[1], 12, 31);
    if ((m = s.match(/^(\d{1,2})\/(\d{1,2})$/))) return dia(ano, m[2], m[1]);
    if ((m = s.match(/^(?:t|q|tri|trimestre )\s*([1-4])(?:[ /-]*(20\d\d))?$/) || s.match(/^([1-4])[ºoªa]?\s*(?:t|tri|trimestre)(?:(?: de |[ /-])*(20\d\d))?$/))) return fimMes(m[2] || ano, m[1] * 3);
    if ((m = s.match(/^(?:(\d{1,2})[ºo]?\s*(?:de\s+)?)?([a-z]{3})[a-z]*\.?(?:\s*(?:de\s+|\/|\s)\s*(\d{4}))?$/))) {
      const mes = MESES_N.indexOf(m[2]) + 1, a = m[3] || ano;
      return mes ? (m[1] ? dia(a, mes, m[1]) : fimMes(a, mes)) : null;
    }
    return null;
  }
  function hora(v) {
    if (vazio(v) || typeof v === 'boolean') return null;
    let h, m;
    if (typeof v === 'number') { h = Math.floor(v); m = Math.round((v - h) * 60); }
    else {
      const x = chaveNome(v).match(/^(?:as )?(\d{1,2})(?:\s*(?::|h|\.)\s*(\d{2}))?(?::\d{2}(?:\.\d+)?)?\s*(?:h|hs|horas?|min)?\s*(am|pm)?$/);
      if (!x) return null;
      h = Number(x[1]); m = Number(x[2] || 0);
      if (x[3] === 'pm' && h < 12) h += 12; if (x[3] === 'am' && h === 12) h = 0;
    }
    return h >= 0 && h < 24 && m >= 0 && m < 60 ? p2(h) + ':' + p2(m) : null;
  }
  const DIAS_N = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];
  function diaSemana(v) { // 0 = domingo; 7 também é domingo
    if (typeof v === 'number' || /^\s*\d\s*$/.test(String(v))) { const n = Number(v); return Number.isInteger(n) && n >= 0 && n <= 7 ? n % 7 : null; }
    const i = DIAS_N.indexOf(chaveNome(v).slice(0, 3)); return i < 0 ? null : i;
  }
  /* { dias, freq }: "seg a sex", ["seg","qua"], [1,3,5], {seg:true}, "todos os dias", "3x por semana" ou 3 (3 vezes, em qualquer dia) */
  function diasSemana(v) {
    const todos = [0, 1, 2, 3, 4, 5, 6], ok = ds => { const u = [...new Set(ds.filter(d => d !== null))].sort(); return u.length ? { dias: u, freq: u.length } : null; };
    const vezes = n => n >= 1 && n <= 7 ? { dias: todos, freq: n } : null;
    if (vazio(v)) return null;
    if (typeof v === 'number') return vezes(Math.round(v));
    if (Array.isArray(v)) return v.length === 7 && v.every(x => typeof x === 'boolean') ? ok(v.map((x, i) => x ? i : null)) : ok(v.flatMap(x => { if (typeof x === 'string') { const r = diasSemana(x); return /^\s*\d\s*$/.test(x) ? [diaSemana(x)] : r ? r.dias : []; } return [diaSemana(x)]; }));
    if (ehObj(v)) return ok(Object.keys(v).map(k => v[k] ? diaSemana(k) : null));
    const s = chaveNome(v); let m;
    if (/^(todos|todo dia|diari|cada dia)/.test(s)) return ok(todos);
    if (/uteis/.test(s)) return ok([1, 2, 3, 4, 5]);
    if (/(fim|fins) de semana/.test(s)) return ok([0, 6]);
    if ((m = s.match(/^(\d)\s*(?:x|vez)/))) return vezes(Number(m[1]));
    if (/^\d$/.test(s)) return vezes(Number(s));
    if ((m = s.match(/^(?:de )?([a-z]+)(?:-feira)?\s*(?:a|ate|-)\s*([a-z]+)(?:-feira)?$/)) && diaSemana(m[1]) !== null && diaSemana(m[2]) !== null && m[2] !== 'feira') {
      const out = [], b = diaSemana(m[2]); for (let d = diaSemana(m[1]); ; d = (d + 1) % 7) { out.push(d); if (d === b) break; } return ok(out);
    }
    return ok(s.split(/[\s,;/+]+|\be\b/).filter(Boolean).map(diaSemana));
  }
  const fimTri = iso => Math.ceil(Number(iso.slice(5, 7)) / 3);
  /* trimestres em que a meta é chave; undefined = o arquivo não diz. `true` vale do 1º trimestre até o do prazo */
  function trimestresChave(v, prazo, ano) {
    if (vazio(v)) return undefined;
    const ate = !prazo || prazo > ano + '-12-31' ? 4 : fimTri(prazo);
    if (v === true || (typeof v === 'string' && /^(sim|true|x)$/.test(chaveNome(v)))) return [1, 2, 3, 4].filter(t => t <= ate);
    if (v === false) return [];
    const ns = Array.isArray(v) ? v : typeof v === 'number' ? [v] : ehObj(v) ? Object.keys(v).filter(k => v[k]) : String(v).match(/\d+/g) || [];
    return [...new Set(ns.map(x => Number(String(x).replace(/\D/g, ''))).filter(n => n >= 1 && n <= 4))].sort();
  }
  const sim = v => v === true || v === 1 || (typeof v === 'string' && /^(true|sim|1)$/.test(chaveNome(v)));

  /* ---------- 1) arquivo para formato interno ---------- */
  const NOMES = {
    area: ['nome', 'area', 'titulo'], objetivo: ['objetivo', 'nome', 'titulo'], meta: ['meta', 'nome', 'titulo'],
    rotina: ['rotina', 'nome', 'habito', 'titulo', 'acao'], projeto: ['projeto', 'nome', 'titulo'], tarefa: ['tarefa', 'titulo', 'nome', 'acao']
  };
  function recusa(msg) { const e = new Error(msg); e.recusa = true; return e; }

  function ler(txt, hoje) {
    let j;
    try { j = JSON.parse(String(txt).replace(/^\uFEFF/, '')); }
    catch (_) { throw recusa('O arquivo não é um JSON válido. Gere o metas.json de novo e tente outra vez.'); }
    if (!ehObj(j)) throw recusa('Este arquivo não é um metas.json: esperava um conjunto com áreas, objetivos e metas.');
    if (ehObj(j.dados)) throw recusa('Este arquivo é o backup do Life OS, não um metas.json. Para restaurar um backup, use Configurações.');
    if (sim(j.simulacao)) throw recusa('Este arquivo é uma simulação e não pode ser importado. Gere a versão final do metas.json.');
    if (!['areas', 'objetivos', 'metas'].some(k => j[k] && typeof j[k] === 'object')) throw recusa('Este arquivo não é um metas.json: não encontrei áreas, objetivos nem metas.');
    const arq = interpretar(j, hoje);
    if (!arq.metas.length && !arq.objetivos.length && !arq.frase && !Object.keys(arq.trimestres).length && !arq.diagnostico)
      throw recusa('O arquivo não traz nenhuma meta para importar.');
    return arq;
  }

  function anoDoArquivo(j) {
    const m = String(j.ano ?? '').match(/20\d\d/); if (m) return Number(m[0]);
    const n = {}; // sem o campo ano: o ano que mais aparece nos prazos
    (function anda(x) { if (Array.isArray(x)) x.forEach(anda); else if (ehObj(x)) for (const k of Object.keys(x)) {
      if (k === 'prazo') { const a = String(x[k]).match(/20\d\d/); if (a) n[a[0]] = (n[a[0]] || 0) + 1; } else anda(x[k]); } })(j);
    const top = Object.keys(n).sort((a, b) => n[b] - n[a])[0];
    return top ? Number(top) : null;
  }

  function interpretar(j, hoje, anoEscolhido) {
    const doArquivo = anoDoArquivo(j);
    const ano = anoEscolhido || doArquivo || Number(hoje.slice(0, 4)) + (hoje.slice(5, 7) >= '11' ? 1 : 0);
    const a = { bruto: j, ano, semAno: !doArquivo, frase: texto(j.frase), trimestres: {}, diagnostico: null, fechamento: {}, areas: [], objetivos: [], metas: [], rotinas: [], projetos: [], tarefas: [], avisos: [] };
    const aviso = t => { if (!a.avisos.includes(t)) a.avisos.push(t); };
    const nomeDe = (o, tipo) => { const v = primeiroDe(o, NOMES[tipo]); return typeof v === 'object' ? '' : texto(v); };
    const lerData = (v, dono) => { const d = data(v, ano); if (!d && !vazio(v)) aviso('Data não reconhecida em "' + dono + '": ' + texto(v)); return d; };
    const lerHora = (v, dono) => { const h = hora(v); if (!h && !vazio(v)) aviso('Hora não reconhecida em "' + dono + '": ' + texto(v)); return h; };
    /* repetido no próprio arquivo: junta no primeiro, completando o que faltava */
    const por = (lst, pre, novo, igual) => {
      const ja = lst.find(igual);
      if (!ja) { novo.k = pre + lst.length; lst.push(novo); return novo; }
      for (const c of Object.keys(novo)) if (ja[c] === null || ja[c] === undefined || ja[c] === '') ja[c] = novo[c];
      return ja;
    };
    const mesmo = (x, y) => chaveNome(x) === chaveNome(y);
    const area = nome => { const c = chaveNome(nome); if (c && !a.areas.some(x => x.chave === c)) a.areas.push({ chave: c, nome }); return c; };
    const semNome = tipo => aviso('Um item sem nome foi ignorado (' + tipo + ').');

    function pObjetivo(x, cx) {
      const o = no(x), nome = nomeDe(o, 'objetivo'); if (!nome) { semNome('objetivo'); return filhos(o, cx); }
      const ar = cx.area || area(texto(o.area));
      const ob = por(a.objetivos, 'o', { nome, area: ar }, y => mesmo(y.nome, nome) && y.area === ar);
      filhos(o, { ...cx, area: ar, obj: ob.k });
    }
    function pMeta(x, cx) {
      const o = no(x), nome = nomeDe(o, 'meta'); if (!nome) return semNome('meta');
      const ar = cx.area || area(texto(o.area));
      let obj = cx.obj || null;
      const ref = !obj && texto(o.objetivo);
      if (ref) obj = (a.objetivos.find(y => mesmo(y.nome, ref) && (!ar || y.area === ar)) || por(a.objetivos, 'o', { nome: ref, area: ar }, () => false)).k;
      const prazo = lerData(o.prazo, nome), alvo = numero(o.alvo), ini = numero(o.inicio), at = numero(o.atual);
      const simNao = !alvo || /^sim/.test(chaveNome(o.tipo));
      if (!alvo && !vazio(o.alvo) && typeof o.alvo !== 'boolean' && !/^(sim|nao|sim ?[/_] ?nao)$/.test(chaveNome(o.alvo))) aviso('Alvo sem número em "' + nome + '": entrou como meta de sim ou não.');
      let inicio = simNao || !ini ? null : ini.n;
      // sem ponto de partida, mas já acima do alvo: é meta de reduzir, partindo do valor atual
      if (!simNao && inicio === null && at && at.n > alvo.n && at.n > 0) { inicio = at.n; aviso('"' + nome + '" não traz o valor de início: usei o valor atual como ponto de partida.'); }
      if (!simNao && (inicio || 0) === alvo.n) aviso('"' + nome + '" tem alvo igual ao início.');
      const m = por(a.metas, 'm', { nome, area: ar, obj, prazo, mentor: texto(o.mentor), simNao, alvo: simNao ? null : alvo.n, inicio,
        atual: simNao || !at ? null : at.n, unidade: simNao ? '' : texto(o.unidade) || alvo.un, chave: trimestresChave(o.chave, prazo, ano) },
      y => mesmo(y.nome, nome) && y.area === ar && y.obj === obj);
      filhos(o, { area: ar, obj, meta: m.k });
    }
    const metaRef = (o, cx) => {
      if (cx.meta) return cx.meta;
      const r = texto(o.meta), ms = a.metas.filter(y => r ? mesmo(y.nome, r) && (!cx.area || y.area === cx.area) : cx.obj && y.obj === cx.obj);
      if (r ? ms.length : ms.length === 1) return ms[0].k;
      return null;
    };
    const semMeta = (nome, mk) => { if (!mk) aviso('"' + nome + '" não está ligado a nenhuma meta do arquivo.'); };
    const depois = []; // rotinas e projetos soltos só procuram a meta quando todas já foram lidas
    function pRotina(x, cx) {
      const o = no(x), nome = nomeDe(o, 'rotina'); if (!nome) return semNome('rotina');
      const mk = metaRef(o, cx); semMeta(nome, mk);
      const ds = diasSemana(o.dias), vz = numero(primeiroDe(o, ['freq_semanal', 'vezes', 'frequencia']));
      if (!ds && !vazio(o.dias)) aviso('Dias não reconhecidos em "' + nome + '": ' + texto(o.dias));
      const freq = vz && vz.n >= 1 && vz.n <= 7 ? Math.round(vz.n) : ds ? ds.freq : null;
      por(a.rotinas, 'r', { nome, meta: mk, area: cx.area || area(texto(o.area)), dias: ds ? ds.dias : null, freq, hora: lerHora(o.hora, nome), min: minutos(primeiroDe(o, ['min', 'duracao_min', 'duracao', 'minutos'])),
        versao: texto(primeiroDe(o, ['versao_minima', 'minima'])) }, y => mesmo(y.nome, nome) && y.meta === mk);
    }
    function pProjeto(x, cx) {
      const o = no(x), nome = nomeDe(o, 'projeto'); if (!nome) return semNome('projeto');
      const mk = metaRef(o, cx); semMeta(nome, mk);
      const p = por(a.projetos, 'p', { nome, meta: mk, area: cx.area || area(texto(o.area)), prazo: lerData(o.prazo, nome), frente: texto(o.frente) }, y => mesmo(y.nome, nome) && y.meta === mk);
      itens(o.tarefas).forEach(t => pTarefa(t, { ...cx, proj: p.k }));
    }
    function pTarefa(x, cx) {
      const o = no(x), titulo = nomeDe(o, 'tarefa'); if (!titulo) return semNome('tarefa');
      const mk = cx.proj ? null : metaRef(o, cx); if (!cx.proj) semMeta(titulo, mk);
      const venc = lerData(primeiroDe(o, ['vencimento', 'prazo', 'data', 'quando']), titulo);
      por(a.tarefas, 't', { titulo, proj: cx.proj || null, meta: mk, area: cx.area || '', venc, min: minutos(primeiroDe(o, ['min', 'estimativa_min', 'duracao_min', 'duracao', 'minutos'])),
        versao: texto(primeiroDe(o, ['versao_minima', 'minima'])) }, y => mesmo(y.titulo, titulo) && y.proj === (cx.proj || null) && y.meta === mk && y.venc === venc);
    }
    function filhos(o, cx) {
      if (!cx.obj && !cx.meta) itens(o.objetivos).forEach(x => pObjetivo(x, cx));
      if (!cx.meta) itens(o.metas).forEach(x => pMeta(x, cx));
      const soltos = () => { itens(o.rotinas).forEach(x => pRotina(x, cx)); itens(o.projetos).forEach(x => pProjeto(x, cx)); itens(o.tarefas).forEach(x => pTarefa(x, cx)); };
      if (cx.meta) soltos(); else depois.push(soltos);
    }
    for (const x of itens(j.areas)) { const o = no(x), nome = nomeDe(o, 'area'); if (!nome) aviso('Uma área sem nome: as metas dela entram sem área.'); filhos(o, { area: area(nome) }); }
    filhos(j, { area: '' });
    depois.forEach(f => f());

    const tr = j.trimestres;
    if (Array.isArray(tr)) tr.forEach((x, i) => {
      const n = ehObj(x) ? numero(String(primeiroDe(x, ['trimestre', 'numero', 'n', 'id']) ?? '').replace(/\D/g, '')) : null, q = n && n.n >= 1 && n.n <= 4 ? n.n : i + 1;
      const t = texto(ehObj(x) ? primeiroDe(x, ['frase', 'tema', 'foco', 'titulo', 'nome', 'texto', 'descricao']) : x); if (t && q <= 4) a.trimestres[q] = t;
    });
    else if (ehObj(tr)) for (const k of Object.keys(tr)) { const q = Number(k.replace(/\D/g, '')), t = texto(tr[k]); if (t && q >= 1 && q <= 4) a.trimestres[q] = t; }

    const dg = j.diagnostico;
    if (ehObj(dg)) { if (Object.values(dg).some(v => !vazio(v))) a.diagnostico = dg; }
    else if (Array.isArray(dg) && dg.some(ehObj)) a.diagnostico = { diagnostico: dg };
    else if (texto(dg)) a.diagnostico = { diagnostico: texto(dg) };

    let rs = j.revisao_semanal;
    if (typeof rs === 'string') { const h = rs.match(/\d{1,2}\s*(?:h|:)\s*\d{0,2}/i); rs = { dia: rs, hora: h ? h[0] : null }; }
    if (ehObj(rs)) {
      const d = vazio(rs.dia) ? null : diaSemana(rs.dia), h = lerHora(rs.hora, 'revisão semanal'), m = minutos(primeiroDe(rs, ['min', 'duracao', 'minutos']));
      if (d !== null) a.fechamento.dia = d; else if (!vazio(rs.dia)) aviso('Dia não reconhecido na revisão semanal: ' + texto(rs.dia));
      if (h) a.fechamento.hora = h; if (m) a.fechamento.min = m;
    }
    return a;
  }

  /* ---------- 2) formato interno + dados do app para plano de gravação ---------- */
  const nn = v => v === undefined || v === '' ? null : v;
  const HORA = /^\d{2}:\d{2}(:\d{2})?/;
  function igual(x, y) {
    x = nn(x); y = nn(y); if (x === y) return true; if (x === null || y === null) return false;
    if (typeof x === 'object' || typeof y === 'object') return JSON.stringify(ordenado(x)) === JSON.stringify(ordenado(y)); // jsonb do banco volta com as chaves em outra ordem
    if (HORA.test(x) && HORA.test(y)) return String(x).slice(0, 5) === String(y).slice(0, 5);
    return typeof x === 'number' || typeof y === 'number' ? Number(x) === Number(y) : String(x) === String(y);
  }
  const ordenado = v => Array.isArray(v) ? v.map(ordenado) : ehObj(v) ? Object.fromEntries(Object.keys(v).sort().map(k => [k, ordenado(v[k])])) : v;
  /* cada item do arquivo fica com uma linha só do app; os testes vão do mais exato ao mais frouxo */
  function casar(lst, linhas, testes) {
    const usados = new Set(), mapa = new Map();
    for (const t of testes) for (const it of lst) if (!mapa.has(it.k)) { const l = linhas.find(x => !usados.has(x.id) && t(it, x)); if (l) { usados.add(l.id); mapa.set(it.k, l); } }
    return mapa;
  }
  const viva = m => ['ativa', 'fila'].includes(Calc.statusDe(m));
  const triDe = m => (Array.isArray(m.trimestres_chave) ? m.trimestres_chave : []).map(Number);

  /* dados: { areas, projetos, tarefas, habitos, objetivos, metas, meta_registros, revisoes, cfg:{temporadas, fechamento_semana, importar_metas} }
     respostas: { areas:{chave:id|'pular'}, frentes:{k:id|'nova:<area_id>'}, min:{k:n}, versao:{k:txt}, chave:{tri:{k:bool}}, encerrar:{id:bool} } */
  function planejar(arq, dados, respostas, opts) {
    const R = respostas || {}, novoId = opts.novoId, hoje = opts.hoje, ano = arq.ano, D = k => dados[k] || [], cfg = dados.cfg || {};
    const memo = cfg.importar_metas || {}, memoReg = { ...(memo.registros || {}) }, memoArea = { ...(memo.areas || {}) }, memoChave = { ...(memo.chaves || {}) };
    const ops = [], iguais = {}, pend = [], avisos = arq.avisos.slice();
    const perg = { areas: [], frentes: [], rotinas: [], tarefas: [], chave: [], encerrar: [] };
    const criar = (t, row, rotulo) => { const id = novoId(); ops.push({ op: 'criar', t, id, row: { id, ...row }, rotulo }); return { id, ...row }; };
    const atualizar = (t, ex, quer, rotulo) => {
      const patch = {}, mud = [];
      for (const c of Object.keys(quer)) if (quer[c] !== undefined && !igual(ex[c], quer[c])) { patch[c] = quer[c]; mud.push({ campo: c, de: nn(ex[c]), para: quer[c] }); }
      if (mud.length) ops.push({ op: 'atualizar', t, id: ex.id, patch, mudancas: mud, rotulo }); else iguais[t] = (iguais[t] || 0) + 1;
      return { ...ex, ...patch };
    };
    const seTem = v => vazio(v) ? undefined : v; // o que o arquivo não traz não mexe no que está no app

    // áreas
    const areaId = {}, pulada = new Set();
    for (const ar of arq.areas) {
      const c = APELIDOS_AREA[ar.chave] || ar.chave, achou = D('areas').find(x => chaveNome(x.nome) === ar.chave) || D('areas').find(x => chaveNome(x.nome) === c);
      if (achou) { areaId[ar.chave] = achou.id; continue; }
      const r = (R.areas || {})[ar.chave] ?? memoArea[ar.chave], vale = r === 'pular' || D('areas').some(x => x.id === r);
      perg.areas.push({ chave: ar.chave, nome: ar.nome, valor: vale ? r : '' });
      if (!vale) pend.push({ tipo: 'area', k: ar.chave, msg: 'Escolha a que área corresponde "' + ar.nome + '".' });
      else if (r === 'pular') pulada.add(ar.chave);
      else { areaId[ar.chave] = r; memoArea[ar.chave] = r; }
    }
    const dentro = x => !pulada.has(x.area), aid = x => areaId[x.area] || null;
    const objetivos = arq.objetivos.filter(dentro), metas = arq.metas.filter(dentro), rotinas = arq.rotinas.filter(dentro), projetos = arq.projetos.filter(dentro);
    const comProj = new Set(projetos.map(p => p.k)), tarefas = arq.tarefas.filter(t => dentro(t) && (!t.proj || comProj.has(t.proj)));

    // objetivos
    const exObj = casar(objetivos, D('objetivos').filter(o => Number(o.ano) === ano), [
      (i, l) => chaveNome(l.nome) === chaveNome(i.nome) && nn(l.area_id) === aid(i), (i, l) => chaveNome(l.nome) === chaveNome(i.nome)]);
    const obj = {};
    objetivos.forEach((o, i) => {
      const ex = exObj.get(o.k);
      obj[o.k] = (ex ? atualizar('objetivos', ex, { area_id: aid(o) || undefined }, o.nome) : criar('objetivos', { nome: o.nome, area_id: aid(o), ano, status: 'ativo', ordem: i }, o.nome)).id;
    });

    // metas já no app, e quem fica como meta-chave em cada trimestre
    const doAno = D('metas').filter(m => Calc.anoDaMeta(m) === ano);
    const exMeta = casar(metas, doAno, [
      (i, l) => chaveNome(l.nome) === chaveNome(i.nome) && nn(l.area_id) === aid(i) && nn(l.objetivo_id) === (obj[i.obj] || null),
      (i, l) => chaveNome(l.nome) === chaveNome(i.nome) && nn(l.area_id) === aid(i), (i, l) => chaveNome(l.nome) === chaveNome(i.nome)]);
    const noArquivo = new Set([...exMeta.values()].map(m => m.id)), chaveFinal = {}, tirarDe = {};
    for (const m of metas) chaveFinal[m.k] = m.chave !== undefined ? m.chave.slice() : undefined;
    for (const q of [1, 2, 3, 4]) {
      const noApp = m => { const ex = exMeta.get(m.k); return !!ex && triDe(ex).includes(q); };
      const doArq = metas.filter(m => (chaveFinal[m.k] || (exMeta.get(m.k) ? triDe(exMeta.get(m.k)) : [])).includes(q) && (!exMeta.get(m.k) || viva(exMeta.get(m.k))));
      const outras = doAno.filter(m => !noArquivo.has(m.id) && viva(m) && triDe(m).includes(q));
      if (doArq.length + outras.length <= MAX_CHAVE || !doArq.some(m => !noApp(m))) continue;
      const cand = [...outras.map(m => ({ k: 'id:' + m.id, nome: m.nome, id: m.id, noApp: true })), ...doArq.map(m => ({ k: m.k, nome: m.nome, noApp: noApp(m) }))];
      const assina = cand.map(c => chaveNome(c.nome)).sort().join('|'), kMemo = ano + '-' + q, resp = (R.chave || {})[q];
      let marca = {};
      if (resp) marca = resp; else for (const c of cand) if (c.noApp) marca[c.k] = true;
      const n = cand.filter(c => marca[c.k]).length;
      const jaDecidido = !resp && memoChave[kMemo] === assina && n <= MAX_CHAVE; // mesmas candidatas da outra vez: vale a escolha que está no app
      if (!jaDecidido) {
        perg.chave.push({ tri: q, itens: cand.map(c => ({ ...c, marcada: !!marca[c.k] })), marcadas: n });
        if (!resp || n > MAX_CHAVE) pend.push({ tipo: 'chave', k: String(q), msg: 'Escolha no máximo ' + MAX_CHAVE + ' metas-chave para o ' + q + 'º trimestre.' });
      }
      memoChave[kMemo] = assina;
      for (const c of cand) if (!marca[c.k]) { if (c.id) (tirarDe[c.id] = tirarDe[c.id] || []).push(q); else chaveFinal[c.k] = (chaveFinal[c.k] || triDe(exMeta.get(c.k) || {})).filter(t => t !== q); }
    }

    // metas
    const ligada = k => rotinas.some(r => r.meta === k) || projetos.some(p => p.meta === k) || tarefas.some(t => t.meta === k);
    const ligadaNoApp = id => D('habitos').some(h => h.meta_id === id) || D('projetos').some(p => p.meta_id === id) || D('tarefas').some(t => t.meta_id === id);
    const meta = {};
    for (const m of metas) {
      const ex = exMeta.get(m.k), numerica = !m.simNao, base = { area_id: aid(m) || undefined, objetivo_id: obj[m.obj] || undefined, prazo: seTem(m.prazo), mentor: seTem(m.mentor), trimestres_chave: chaveFinal[m.k] };
      const inicio = m.inicio ?? (ex ? Number(ex.valor_inicial) || 0 : 0);
      if (numerica) Object.assign(base, { tipo: 'numero', valor_inicial: inicio, valor_alvo: m.alvo, unidade: seTem(m.unidade), direcao: m.alvo < inicio ? 'reduzir' : 'aumentar' });
      let linha;
      if (ex) {
        const st = Calc.statusDe(ex);
        base.status = st === 'fila' && ligada(m.k) && !ligadaNoApp(ex.id) ? 'ativa' : st; // só sai da fila quando o arquivo traz a primeira coisa ligada
        base.concluida = base.status === 'batida';
        if (!('concluida' in ex) && !base.concluida) delete base.concluida;
        linha = atualizar('metas', ex, base, m.nome);
      } else linha = criar('metas', { nome: m.nome, ano, area_id: aid(m), objetivo_id: obj[m.obj] || null, prazo: m.prazo, mentor: m.mentor || null, valor_atual: 0,
        vinculo_tipo: null, vinculo_id: null, fator_conversao: 1, tipo: numerica ? 'numero' : 'sim_nao', valor_inicial: numerica ? inicio : 0, valor_alvo: numerica ? m.alvo : 1,
        unidade: m.unidade || null, direcao: numerica && m.alvo < inicio ? 'reduzir' : 'aumentar', trimestres_chave: chaveFinal[m.k] || [], status: ligada(m.k) ? 'ativa' : 'fila', concluida: false }, m.nome);
      meta[m.k] = linha;

      // valor atual do arquivo: um registro só, ajustado quando o arquivo muda
      if (!numerica || m.atual === null) continue;
      if (linha.vinculo_tipo) { avisos.push('"' + m.nome + '" é calculada pelo app: o valor atual do arquivo não foi usado.'); continue; }
      const mem = memoReg[linha.id], regs = D('meta_registros').filter(r => r.meta_id === linha.id);
      const reg = (mem && regs.find(r => r.id === mem.reg)) || regs.find(r => r.nota === NOTA) || null;
      const mudou = mem ? mem.atual !== m.atual || mem.inicio !== inicio : !reg || Number(reg.valor) + inicio !== m.atual;
      if (!mudou || (!reg && !mem && m.atual === inicio)) { if (reg) iguais.meta_registros = (iguais.meta_registros || 0) + 1; continue; }
      const valor = Calc.diferencaParaTotal(linha, regs.filter(r => r !== reg), m.atual);
      let rid = reg ? reg.id : null;
      if (reg) atualizar('meta_registros', reg, { valor }, m.nome);
      else if (valor) rid = criar('meta_registros', { meta_id: linha.id, data: hoje, valor, nota: NOTA }, m.nome).id;
      memoReg[linha.id] = { reg: rid, atual: m.atual, inicio };
    }
    for (const id of Object.keys(tirarDe)) { const ex = doAno.find(m => m.id === id); atualizar('metas', ex, { trimestres_chave: triDe(ex).filter(t => !tirarDe[id].includes(t)) }, ex.nome); }

    // projetos (dentro de uma frente; a área é a da frente)
    const metaId = k => k && meta[k] ? meta[k].id : null, anoDe = id => { const m = D('metas').find(x => x.id === id); return m ? Calc.anoDaMeta(m) : null; };
    const frentes = D('projetos').filter(p => p.tipo !== 'projeto'), novas = {};
    const exProj = casar(projetos, D('projetos').filter(p => p.tipo === 'projeto'), [
      (i, l) => chaveNome(l.nome) === chaveNome(i.nome) && !!l.meta_id && l.meta_id === metaId(i.meta),
      // sem meta ou de outra meta deste ano; o de outro ano é outro projeto
      (i, l) => chaveNome(l.nome) === chaveNome(i.nome) && (l.meta_id ? anoDe(l.meta_id) === ano : !l.prazo || Number(String(l.prazo).slice(0, 4)) === ano)]);
    const proj = {};
    for (const p of projetos) {
      const ex = exProj.get(p.k), area = aid(p), daArea = frentes.filter(f => f.area_id === area && f.status !== 'arquivado');
      let pai = ex && frentes.find(f => f.id === ex.pai_id) || null;
      const mantem = !!pai;
      if (!pai) {
        const pelaArq = p.frente && frentes.find(f => chaveNome(f.nome) === chaveNome(p.frente));
        const sug = pelaArq ? pelaArq.id : daArea.length === 1 ? daArea[0].id : !daArea.length && area ? 'nova:' + area : '';
        let v = (R.frentes || {})[p.k] ?? sug;
        const arNova = String(v).startsWith('nova:') && D('areas').find(x => x.id === v.slice(5));
        if (arNova) pai = novas[v] = novas[v] || criar('projetos', { nome: arNova.nome, tipo: 'frente', pai_id: null, area_id: arNova.id, status: 'ativo', prazo: null, meta_id: null }, arNova.nome);
        else pai = frentes.find(f => f.id === v) || null;
        if (!pai) { v = ''; pend.push({ tipo: 'frente', k: p.k, msg: 'Escolha a frente do projeto "' + p.nome + '".' }); }
        perg.frentes.push({ k: p.k, nome: p.nome, meta: p.meta && meta[p.meta] ? meta[p.meta].nome : '', area, valor: v });
      }
      const mk = metaId(p.meta);
      if (ex) proj[p.k] = atualizar('projetos', ex, { prazo: seTem(p.prazo), meta_id: mk || undefined, ...(mantem || !pai ? {} : { pai_id: pai.id, area_id: pai.area_id }) }, p.nome);
      else {
        const vs = tarefas.filter(t => t.proj === p.k && t.venc).map(t => t.venc).sort();
        const prazo = p.prazo || vs[vs.length - 1] || (p.meta && meta[p.meta] && meta[p.meta].prazo) || ano + '-12-31'; // projeto com fim sempre tem prazo no app
        if (!p.prazo) avisos.push('Projeto "' + p.nome + '" sem prazo no arquivo: usei ' + prazo.split('-').reverse().join('/') + '.');
        proj[p.k] = criar('projetos', { nome: p.nome, tipo: 'projeto', pai_id: pai ? pai.id : null, area_id: pai ? pai.area_id : area, status: 'ativo', prazo, meta_id: mk }, p.nome);
      }
    }

    // rotinas: o hábito é contínuo, então um de mesmo nome é reaproveitado com o histórico
    const versao = (k, doArq, ex) => { const r = (R.versao || {})[k]; return r !== undefined ? r.trim() || null : seTem(doArq) ?? (ex ? undefined : null); };
    const exRot = casar(rotinas, D('habitos'), [
      (i, l) => chaveNome(l.nome) === chaveNome(i.nome) && !!l.meta_id && l.meta_id === metaId(i.meta),
      (i, l) => chaveNome(l.nome) === chaveNome(i.nome) && l.ativo !== false]);
    for (const r of rotinas) {
      const ex = exRot.get(r.k), mk = metaId(r.meta), vm = versao(r.k, r.versao, ex);
      if (ex) atualizar('habitos', ex, { meta_id: mk || undefined, dias_ativos: r.dias || undefined, freq_semanal: r.freq || undefined, hora: seTem(r.hora), duracao_min: seTem(r.min), versao_minima: vm }, r.nome);
      else {
        if (!r.freq) avisos.push('Rotina "' + r.nome + '" sem dias no arquivo: entra todos os dias.');
        criar('habitos', { nome: r.nome, area_id: aid(r), tipo: 'semanal', meta_quantidade: null, unidade: null, freq_semanal: r.freq || 7, dias_ativos: r.dias || [0, 1, 2, 3, 4, 5, 6],
          tolerancia_streak: false, fonte_auto: null, ativo: true, meta_id: mk, hora: r.hora, duracao_min: r.min, versao_minima: vm ?? null }, r.nome);
      }
      perg.rotinas.push({ k: r.k, nome: r.nome, versao: vm === undefined ? (ex.versao_minima || '') : vm || '' });
    }

    // tarefas: a meta vem do projeto; só leva meta_id a que está direto na meta
    const pid = t => t.proj ? proj[t.proj].id : null, mesmoLugar = (t, l) => t.proj ? l.projeto_id === pid(t) : !l.projeto_id && !!l.meta_id && l.meta_id === metaId(t.meta);
    const nomeT = (t, l) => chaveNome(l.titulo) === chaveNome(t.titulo), porId = id => D('projetos').find(p => p.id === id);
    const destinos = new Set(Object.values(proj).map(p => p.id));
    const exTar = casar(tarefas, D('tarefas'), [
      (t, l) => nomeT(t, l) && mesmoLugar(t, l) && igual(l.vencimento, t.venc), (t, l) => nomeT(t, l) && mesmoLugar(t, l) && !l.concluida && !l.abandonada, (t, l) => nomeT(t, l) && mesmoLugar(t, l),
      // tirada do projeto à mão (ou o projeto foi apagado): é a mesma tarefa
      (t, l) => nomeT(t, l) && !destinos.has(l.projeto_id) && ((!l.projeto_id && !l.meta_id && !l.concluida && !l.abandonada) || (!!l.vencimento && igual(l.vencimento, t.venc)) || (!!t.proj && !!proj[t.proj].meta_id && Calc.metaIdDe(l, porId) === proj[t.proj].meta_id))]);
    tarefas.forEach((t, i) => {
      const ex = exTar.get(t.k), rMin = Number((R.min || {})[t.k]), fechada = !!ex && (ex.concluida || ex.abandonada);
      const min = rMin > 0 ? Math.round(rMin) : t.min || (ex && Number(ex.estimativa_min)) || null, vm = versao(t.k, t.versao, ex);
      const fmt = (min || MIN_PADRAO) < MIN_RAPIDA ? 'rapida' : 'bloco', destino = t.proj ? proj[t.proj] : null;
      if (fechada) { iguais.tarefas = (iguais.tarefas || 0) + 1; return; } // concluída ou abandonada fica como está
      perg.tarefas.push({ k: t.k, titulo: t.titulo, venc: t.venc, grupo: destino ? destino.nome : metaId(t.meta) ? meta[t.meta].nome : 'Sem projeto', min, falta: !min, pedir: !t.min, versao: vm === undefined ? (ex.versao_minima || '') : vm || '' });
      if (ex) {
        const est = min || undefined, mudouEst = est !== undefined && !igual(ex.estimativa_min, est);
        atualizar('tarefas', ex, { vencimento: seTem(t.venc), estimativa_min: est, formato: mudouEst || (!ex.formato && fmt === 'rapida') ? fmt : undefined, versao_minima: vm,
          ...(mesmoLugar(t, ex) ? {} : destino ? { projeto_id: destino.id, area_id: destino.area_id, secao_id: null } : { meta_id: metaId(t.meta) || undefined }) }, t.titulo);
      } else criar('tarefas', { titulo: t.titulo, descricao: null, area_id: destino ? destino.area_id : aid(t), projeto_id: destino ? destino.id : null, secao_id: null, vencimento: t.venc, hora: null, prioridade: 4,
        estimativa_min: min || MIN_PADRAO, formato: fmt, versao_minima: vm ?? null, recorrencia: null, subtarefas: [], etiquetas: [], comentarios: [], links: [], ordem: i, origem: null,
        abandonada: false, concluida: false, concluida_em: null, bloco_id: null, ...(destino ? {} : { meta_id: metaId(t.meta) }) }, t.titulo);
    });

    // diagnóstico: uma revisão anual por ano
    if (arq.diagnostico) {
      const ex = D('revisoes').find(r => r.tipo === 'anual' && String(r.periodo_inicio).slice(0, 4) === String(ano));
      if (ex) atualizar('revisoes', ex, { respostas: { ...(ehObj(ex.respostas) ? ex.respostas : {}), ...arq.diagnostico } }, 'Diagnóstico de ' + ano);
      else criar('revisoes', { tipo: 'anual', periodo_inicio: ano + '-01-01', periodo_fim: ano + '-12-31', metricas: {}, respostas: arq.diagnostico }, 'Diagnóstico de ' + ano);
    }

    // configurações
    const config = (chave, valor, rotulo) => { if (!igual(cfg[chave], valor)) ops.push({ op: 'config', t: 'configuracoes', id: chave, valor, rotulo }); };
    const tAno = { ...((cfg.temporadas || {})[ano] || {}) }, fr = { ...(arq.frase ? { frase: arq.frase } : {}), ...arq.trimestres };
    if (Object.keys(fr).some(k => !igual(tAno[k], fr[k]))) config('temporadas', { ...(cfg.temporadas || {}), [ano]: { frase: '', 1: '', 2: '', 3: '', 4: '', ...tAno, ...fr } }, 'Frases do ano e dos trimestres');
    if (Object.keys(arq.fechamento).length) config('fechamento_semana', { dia: 0, hora: '18:00', min: 20, ...(cfg.fechamento_semana || {}), ...arq.fechamento }, 'Dia e hora do fechamento da semana');
    // metas de anos anteriores que ainda estão ativas
    for (const m of D('metas')) if (Calc.statusDe(m) === 'ativa' && Calc.anoDaMeta(m) && Calc.anoDaMeta(m) < ano) {
      const sim2 = !!(R.encerrar || {})[m.id]; perg.encerrar.push({ id: m.id, nome: m.nome, ano: Calc.anoDaMeta(m), marcada: sim2 });
      if (sim2) atualizar('metas', m, { status: 'encerrada', concluida: false }, m.nome);
    }
    const visiveis = ops.length;
    // o que o próximo import precisa lembrar: valor atual já lançado, área escolhida e metas-chave decididas
    config('importar_metas', { ...memo, registros: memoReg, areas: memoArea, chaves: memoChave }, null);
    return { ano, ops, iguais, perguntas: perg, pendencias: pend, avisos, nada: !visiveis };
  }

  const api = { ler, interpretar, planejar, numero, data, hora, diasSemana, trimestresChave, chaveNome, NOTA, MIN_PADRAO, MAX_CHAVE };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  raiz.ImportarMetas = api;

  /* ---------- 3) tela: arquivo para prévia para gravação para desfazer ---------- */
  const TITULO = { objetivos: ['objetivo', 'objetivos'], metas: ['meta', 'metas'], projetos: ['projeto', 'projetos'], habitos: ['rotina', 'rotinas'], tarefas: ['tarefa', 'tarefas'],
    meta_registros: ['valor atual', 'valores atuais'], revisoes: ['diagnóstico', 'diagnósticos'], configuracoes: ['configuração', 'configurações'] };
  const ICONE = { objetivos: 'fa-compass', metas: 'fa-bullseye', projetos: 'fa-folder', habitos: 'fa-repeat', tarefas: 'fa-circle-check', meta_registros: 'fa-chart-line', revisoes: 'fa-stethoscope', configuracoes: 'fa-gear' };
  const CAMPO = { area_id: 'área', objetivo_id: 'objetivo', prazo: 'prazo', mentor: 'mentor', trimestres_chave: 'trimestres em que é chave', tipo: 'tipo', valor_inicial: 'início', valor_alvo: 'alvo', unidade: 'unidade', direcao: 'direção',
    status: 'situação', concluida: null, meta_id: 'meta ligada', pai_id: 'frente', dias_ativos: 'dias', freq_semanal: 'vezes por semana', hora: 'hora', duracao_min: 'duração', versao_minima: 'versão mínima', vencimento: 'data',
    estimativa_min: 'duração', formato: 'formato', projeto_id: 'projeto', secao_id: null, valor: 'valor lançado', respostas: 'texto' };
  const ic = n => '<i class="fa-solid ' + n + '" aria-hidden="true"></i>';
  const cont = (n, t) => n + ' ' + TITULO[t][n === 1 ? 0 : 1];
  let avisoAnterior = null; // o Desfazer de uma importação deixa de valer quando outra é gravada por cima
  let E = null; // { texto, nome, arq, resp, abertos }

  addCSS('.imp-box .bx-foot{position:sticky;bottom:calc(-20px);background:var(--card);margin:16px -20px -20px;padding:12px 20px;border-top:1px solid var(--border);z-index:2}'
    + '@media(max-width:899px){.imp-box .bx-foot{bottom:calc(-18px - env(safe-area-inset-bottom));margin:16px -16px calc(-18px - env(safe-area-inset-bottom));padding:12px 16px calc(12px + env(safe-area-inset-bottom))}.imp-box .bx-foot .btn{flex:1}}'
    + '.imp-box,.imp-box *{min-width:0}.imp-box{overflow-wrap:anywhere}.imp-box h3{font-size:14px;margin:20px 0 6px}.imp-box .btn{min-height:44px}.imp-box .iconbtn{min-width:44px;height:44px}'
    + '.imp-q{border:1px solid var(--border);border-radius:var(--r-md);padding:12px;margin-bottom:10px}.imp-q.falta{border-color:var(--warn)}.imp-q .field{margin:0}.imp-q .field>label{font-size:13.5px;color:var(--txt)}'
    + '.imp-c{display:flex;align-items:center;gap:10px;min-height:44px;cursor:pointer}.imp-c input{flex:none;width:22px;height:22px;accent-color:var(--acc)}'
    + '.imp-d{border-top:1px solid var(--border)}.imp-d summary{min-height:44px;display:flex;align-items:center;gap:8px;cursor:pointer;list-style:none}.imp-d summary::-webkit-details-marker{display:none}.imp-d summary>span{flex:1}'
    + '.imp-d summary::after{content:"\\f078";font:var(--fa-font-solid);font-size:12px;color:var(--txt3)}.imp-d[open] summary::after{transform:rotate(180deg)}'
    + '.imp-l{padding:8px 0;font-size:13.5px;border-top:1px solid var(--line)}.imp-l small{display:block;color:var(--txt2);font-size:12px}'
    + '.imp-t{padding:10px 0;border-top:1px solid var(--line);display:grid;grid-template-columns:minmax(0,1fr) 92px;gap:6px 10px;align-items:end}.imp-t>b{grid-column:1/-1;font-weight:500;font-size:14px}.imp-t.so{grid-template-columns:minmax(0,1fr)}'
    + '.imp-t label{font-size:12px;color:var(--txt2);display:flex;flex-direction:column;gap:4px}.imp-box .input,.imp-box .select{min-height:44px;font-size:16px}'
    + '.imp-n{display:flex;flex-wrap:wrap;gap:6px 14px;margin:0 0 6px;padding:0;list-style:none;font-size:13.5px}');

  raiz.importarMetasBotaoHTML = () => '<button type="button" class="btn" data-act="metas-importar">' + ic('fa-file-import') + ' Importar metas</button>';

  const dadosApp = () => ({ areas: T('areas'), projetos: T('projetos'), tarefas: T('tarefas'), habitos: T('habitos'), objetivos: T('objetivos'), metas: T('metas'), meta_registros: T('meta_registros'), revisoes: T('revisoes'),
    cfg: { temporadas: getCfg('temporadas', null), fechamento_semana: getCfg('fechamento_semana', null), importar_metas: getCfg('importar_metas', null) } });
  const planoAtual = () => planejar(E.arq, dadosApp(), E.resp, { hoje: spHoje(), novoId: uid });

  act('metas-importar', () => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = () => {
      const f = inp.files[0]; if (!f) return;
      const rd = new FileReader();
      rd.onload = () => abrir(rd.result, f.name);
      rd.onerror = () => recusar('Não consegui ler o arquivo. Tente escolher de novo.');
      rd.readAsText(f);
    };
    inp.click();
  });
  function recusar(msg) {
    closeModal(true);
    modal('<div class="imp-box"><div class="bx-h"><div class="h2">Arquivo não importado</div></div><p id="imp-erro">' + ic('fa-triangle-exclamation') + ' ' + esc(msg) + '</p><p class="muted small">Nada foi gravado.</p>'
      + '<div class="bx-foot"><button class="btn ghost" data-act="m-close">Fechar</button><button class="btn primary" data-act="imp-outro">' + ic('fa-file-import') + ' Escolher outro</button></div></div>');
  }
  act('imp-outro', () => { closeModal(true); Actions['metas-importar'](); });
  function abrir(txt, nome) {
    let arq, plano;
    // o mesmo arquivo aberto de novo volta com as respostas já dadas
    const antes = E && E.texto === txt ? E : null;
    try {
      arq = antes ? antes.arq : ler(txt, spHoje());
      E = antes || { texto: txt, nome, arq, resp: { areas: {}, frentes: {}, min: {}, versao: {}, chave: {}, encerrar: {} }, abertos: {} };
      plano = planoAtual();
    } catch (e) { if (!e.recusa) { console.error('[Life OS] importar metas', e); E = null; } return recusar(e.recusa ? e.message : 'Não consegui entender este arquivo. Confira se é o metas.json gerado pela ferramenta de metas.'); }
    closeModal(true);
    modal('<div class="imp-box" id="imp"></div>', { fixo: true });
    desenhar(plano);
  }
  raiz.ImportarMetas.abrir = abrir;

  const nomeDe = (t, id, p) => { const r = byId(t, id) || (p.ops.find(o => o.id === id) || {}).row; return r ? r.nome : '—'; };
  function valorTxt(c, v, p) {
    if (v === null || v === undefined || v === '') return 'vazio';
    if (c === 'area_id') return nomeDe('areas', v, p); if (c === 'objetivo_id') return nomeDe('objetivos', v, p); if (c === 'meta_id') return nomeDe('metas', v, p); if (c === 'pai_id' || c === 'projeto_id') return nomeDe('projetos', v, p);
    if (c === 'prazo' || c === 'vencimento') return String(v).slice(0, 10).split('-').reverse().join('/');
    if (c === 'dias_ativos') return v.map(d => DIAS_SEM[d]).join(', '); if (c === 'trimestres_chave') return v.length ? v.map(t => t + 'º').join(', ') : 'nenhum';
    if (c === 'hora') return String(v).slice(0, 5); if (c === 'estimativa_min' || c === 'duracao_min') return v + ' min';
    if (c === 'status') return { fila: 'na fila', ativa: 'ativa', batida: 'batida', encerrada: 'encerrada' }[v] || v;
    if (c === 'tipo') return v === 'sim_nao' ? 'sim ou não' : 'número'; if (c === 'formato') return v === 'rapida' ? 'rápida' : 'bloco';
    return typeof v === 'number' || c.startsWith('valor') ? fmtNum(v, 2) : String(v);
  }
  function detalheOp(o, p) {
    if (o.op === 'atualizar') return o.mudancas.filter(m => CAMPO[m.campo] !== null).map(m => m.campo === 'respostas' ? 'texto atualizado' : (CAMPO[m.campo] || m.campo) + ': ' + valorTxt(m.campo, m.de, p) + ' para ' + valorTxt(m.campo, m.para, p)).join('; ');
    const r = o.row; if (!r) return '';
    if (o.t === 'metas') return [r.tipo === 'sim_nao' ? 'sim ou não' : 'de ' + fmtNum(r.valor_inicial, 2) + ' a ' + fmtNum(r.valor_alvo, 2) + (r.unidade ? ' ' + r.unidade : ''), r.prazo && 'até ' + valorTxt('prazo', r.prazo, p),
      r.trimestres_chave.length && 'chave no ' + valorTxt('trimestres_chave', r.trimestres_chave, p) + ' trimestre', valorTxt('status', r.status, p)].filter(Boolean).join(', ');
    if (o.t === 'habitos') return [valorTxt('dias_ativos', r.dias_ativos, p), r.hora, r.duracao_min && r.duracao_min + ' min'].filter(Boolean).join(', ');
    if (o.t === 'projetos') return r.tipo === 'frente' ? 'frente nova' : [r.pai_id && 'em ' + nomeDe('projetos', r.pai_id, p), 'até ' + valorTxt('prazo', r.prazo, p)].filter(Boolean).join(', ');
    if (o.t === 'tarefas') return [r.vencimento && valorTxt('vencimento', r.vencimento, p), r.estimativa_min + ' min'].filter(Boolean).join(', ');
    if (o.t === 'meta_registros') return 'lança ' + fmtNum(r.valor, 2) + ' para chegar no valor atual do arquivo';
    return '';
  }
  const detalhes = (k, titulo, corpo, aberto) => '<details class="imp-d" data-k="' + k + '"' + ((E.abertos[k] ?? aberto) ? ' open' : '') + '><summary><span>' + titulo + '</span></summary>' + corpo + '</details>';

  function perguntasHTML(p) {
    const q = p.perguntas, falta = (t, k) => p.pendencias.some(x => x.tipo === t && x.k === String(k)) ? ' falta' : '';
    const opt = (v, t, s) => '<option value="' + esc(v) + '"' + (v === s ? ' selected' : '') + '>' + esc(t) + '</option>';
    let h = '';
    if (E.arq.semAno) h += '<div class="imp-q"><div class="field"><label for="imp-ano">O arquivo não diz o ano. As metas são de qual ano?</label><input class="input" type="number" inputmode="numeric" id="imp-ano" data-chg="imp-ano" value="' + p.ano + '"></div></div>';
    h += q.areas.map((a, i) => '<div class="imp-q' + falta('area', a.chave) + '" data-falta="area:' + esc(a.chave) + '"><div class="field"><label for="imp-a' + i + '">A área "' + esc(a.nome) + '" não existe no app. Qual área corresponde a ela?</label>'
      + '<select class="select" id="imp-a' + i + '" data-chg="imp-resp" data-g="areas" data-k="' + esc(a.chave) + '">' + opt('', 'Escolha a área', a.valor) + ordenar(T('areas'), x => x.ordem || 0).map(x => opt(x.id, x.nome, a.valor)).join('') + opt('pular', 'Não importar esta área', a.valor) + '</select></div></div>').join('');
    h += q.chave.map(c => '<div class="imp-q' + falta('chave', c.tri) + '" data-falta="chave:' + c.tri + '"><b>Metas-chave do ' + c.tri + 'º trimestre</b><div class="muted small">São ' + c.itens.length + ' e cabem ' + MAX_CHAVE + '. Marque quais ficam (' + c.marcadas + ' de ' + MAX_CHAVE + ').</div>'
      + c.itens.map(i => '<label class="imp-c"><input type="checkbox" data-chg="imp-chave" data-t="' + c.tri + '" data-k="' + esc(i.k) + '"' + (i.marcada ? ' checked' : '') + '><span>' + esc(i.nome) + (i.noApp ? ' <span class="muted small">(já é chave no app)</span>' : '') + '</span></label>').join('') + '</div>').join('');
    const fr = ordenar(T('projetos').filter(x => x.tipo !== 'projeto' && x.status !== 'arquivado'), x => norm(x.nome));
    h += q.frentes.map((f, i) => {
      const daqui = fr.filter(x => x.area_id === f.area), outras = fr.filter(x => x.area_id !== f.area), novas = T('areas').filter(a => (!f.area || a.id === f.area) && !fr.some(x => x.area_id === a.id && norm(x.nome) === norm(a.nome)));
      return '<div class="imp-q' + falta('frente', f.k) + '" data-falta="frente:' + f.k + '"><div class="field"><label for="imp-f' + i + '">Frente do projeto "' + esc(f.nome) + '"</label>' + (f.meta ? '<span class="muted small">Meta: ' + esc(f.meta) + '</span>' : '')
        + '<select class="select" id="imp-f' + i + '" data-chg="imp-resp" data-g="frentes" data-k="' + f.k + '">' + opt('', 'Escolha a frente', f.valor) + daqui.map(x => opt(x.id, x.nome, f.valor)).join('')
        + novas.map(a => opt('nova:' + a.id, 'Criar a frente ' + a.nome, f.valor)).join('') + outras.map(x => opt(x.id, x.nome + ((byId('areas', x.area_id) || {}).nome ? ' (' + byId('areas', x.area_id).nome + ')' : ''), f.valor)).join('') + '</select></div></div>';
    }).join('');
    return h ? '<h3>' + ic('fa-circle-question') + ' Preciso da sua resposta</h3>' + h : '';
  }
  function duracoesHTML(p) {
    const q = p.perguntas, ts = q.tarefas; if (!ts.length && !q.rotinas.length) return '';
    const vers = (k, v, nome) => '<label>Versão mínima (opcional)<input class="input" data-inp="imp-txt" data-g="versao" data-k="' + k + '" value="' + esc(v) + '" aria-label="Versão mínima de ' + esc(nome) + '"></label>';
    const grupos = [...new Set(ts.map(t => t.grupo))], nf = ts.filter(t => t.falta).length;
    return '<h3>' + ic('fa-hourglass-half') + ' Duração e versão mínima</h3><p class="muted small" style="margin:0 0 8px">A versão mínima é o menor passo que ainda conta em um dia difícil. ' + (nf ? cont(nf, 'tarefas') + ' sem duração no arquivo. Em branco, vale ' + MIN_PADRAO + ' min.' : 'As durações já estão preenchidas.') + '</p>'
      + (nf > 1 ? '<div class="row" style="margin-bottom:10px"><input class="input" type="number" inputmode="numeric" min="1" id="imp-todas" value="' + MIN_PADRAO + '" aria-label="Minutos" style="width:92px"><button class="btn" data-act="imp-todas" style="flex:1">Aplicar às que faltam</button></div>' : '')
      + grupos.map((g, i) => { const l = ts.filter(t => t.grupo === g), f = l.filter(t => t.falta).length;
        return detalhes('g:' + g, ic('fa-folder') + ' ' + esc(g) + ' <span class="muted small">' + cont(l.length, 'tarefas') + (f ? ', ' + f + ' sem duração' : '') + '</span>', l.map(t => '<div class="imp-t"><b>' + esc(t.titulo) + (t.venc ? ' <span class="muted small">' + valorTxt('prazo', t.venc) + '</span>' : '') + '</b>' + vers(t.k, t.versao, t.titulo)
          + '<label>Minutos<input class="input" type="number" inputmode="numeric" min="1" data-inp="imp-txt" data-g="min" data-k="' + t.k + '" value="' + (t.min || '') + '" placeholder="' + MIN_PADRAO + '" aria-label="Minutos de ' + esc(t.titulo) + '"></label></div>').join(''), i === 0 && f > 0); }).join('')
      + (q.rotinas.length ? detalhes('rotinas', ic('fa-repeat') + ' Rotinas <span class="muted small">' + q.rotinas.length + '</span>', q.rotinas.map(r => '<div class="imp-t so"><b>' + esc(r.nome) + '</b>' + vers(r.k, r.versao, r.nome) + '</div>').join('')) : '');
  }
  function gravacoesHTML(p) {
    const grupo = (tipo, titulo, icone) => {
      const os = p.ops.filter(o => o.rotulo !== null && (tipo === 'criar' ? o.op === 'criar' : o.op !== 'criar')); if (!os.length) return '';
      return '<h3>' + ic(icone) + ' ' + titulo + '</h3>' + Object.keys(TITULO).filter(t => os.some(o => o.t === t)).map(t => { const l = os.filter(o => o.t === t);
        return detalhes(tipo + ':' + t, ic(ICONE[t]) + ' ' + cont(l.length, t), l.map(o => { const d = detalheOp(o, p); return '<div class="imp-l">' + esc(o.rotulo) + (d ? '<small>' + esc(d) + '</small>' : '') + '</div>'; }).join('')); }).join('');
    };
    const ig = Object.keys(p.iguais).filter(t => p.iguais[t]).map(t => cont(p.iguais[t], t));
    return grupo('criar', 'Vai ser criado', 'fa-circle-plus') + grupo('atualizar', 'Vai ser atualizado', 'fa-pen') + (ig.length ? '<p class="muted small" id="imp-iguais">Sem mudança: ' + ig.join(', ') + '.</p>' : '');
  }
  function desenhar(p) {
    const box = $('#imp'); if (!box) return; const rol = box.parentElement, y = rol.scrollTop, foco = document.activeElement && document.activeElement.id;
    const n = op => p.ops.filter(o => o.rotulo !== null && (op === 'criar' ? o.op === 'criar' : o.op !== 'criar')).length, enc = p.perguntas.encerrar;
    box.innerHTML = '<div class="bx-h"><div class="h2">Importar metas de ' + p.ano + '</div><button class="iconbtn" data-act="m-close" aria-label="Fechar">' + ic('fa-xmark') + '</button></div>'
      + '<p class="muted small" style="margin:0 0 6px">' + esc(E.nome || 'metas.json') + '. Nada é gravado antes de você confirmar.</p>'
      + (p.nada ? '<p id="imp-nada">' + ic('fa-circle-check') + ' O app já está igual a este arquivo.</p>' : '<ul class="imp-n" id="imp-resumo"><li>' + ic('fa-circle-plus') + ' ' + n('criar') + ' para criar</li><li>' + ic('fa-pen') + ' ' + n('atualizar') + ' para atualizar</li></ul>')
      + (p.avisos.length ? detalhes('avisos', ic('fa-triangle-exclamation') + ' ' + p.avisos.length + (p.avisos.length === 1 ? ' aviso' : ' avisos') + ' sobre o arquivo', p.avisos.map(a => '<div class="imp-l">' + esc(a) + '</div>').join('')) : '')
      + perguntasHTML(p)
      + (enc.length ? '<h3>' + ic('fa-box-archive') + ' Encerrar metas de anos anteriores</h3><p class="muted small" style="margin:0">Ainda estão ativas. As marcadas ficam como encerradas; nada é apagado.</p>' + enc.map(m => '<label class="imp-c"><input type="checkbox" data-chg="imp-encerrar" data-k="' + m.id + '"' + (m.marcada ? ' checked' : '') + '><span>' + esc(m.nome) + ' <span class="muted small">' + m.ano + '</span></span></label>').join('') : '')
      + duracoesHTML(p) + gravacoesHTML(p)
      + '<div class="bx-foot"><button class="btn ghost" data-act="m-close">Cancelar</button><button class="btn primary" data-act="imp-gravar">' + ic('fa-check') + ' Importar</button></div>';
    box.querySelectorAll('details').forEach(d => d.addEventListener('toggle', () => { E.abertos[d.dataset.k] = d.open; }));
    rol.scrollTop = y; if (foco && $('#' + CSS.escape(foco))) $('#' + CSS.escape(foco)).focus({ preventScroll: true });
  }
  const refazer = () => desenhar(planoAtual());
  act('imp-resp', el => { E.resp[el.dataset.g][el.dataset.k] = el.value; refazer(); });
  act('imp-txt', el => { E.resp[el.dataset.g][el.dataset.k] = el.value; });
  act('imp-encerrar', el => { E.resp.encerrar[el.dataset.k] = el.checked; refazer(); });
  act('imp-chave', el => { const t = el.dataset.t, r = {}; $$('#imp [data-chg=imp-chave][data-t="' + t + '"]').forEach(c => { r[c.dataset.k] = c.checked; }); E.resp.chave[t] = r; refazer(); });
  act('imp-ano', el => { const a = Number(el.value); if (a >= 2000 && a <= 2100) E.arq = { ...interpretar(E.arq.bruto, spHoje(), a), semAno: true }; refazer(); });
  act('imp-todas', () => { const v = Number($('#imp-todas').value); if (!(v > 0)) return toast('Informe os minutos.'); planoAtual().perguntas.tarefas.filter(t => t.falta).forEach(t => { E.resp.min[t.k] = v; }); refazer(); });
  act('imp-gravar', () => {
    const p = planoAtual(); // os dados podem ter mudado (sincronização) enquanto a prévia estava aberta
    if (p.pendencias.length) {
      desenhar(p); const x = p.pendencias[0], alvo = $$('#imp [data-falta]').find(e => e.dataset.falta === x.tipo + ':' + x.k);
      toast(esc(x.msg), { icone: ic('fa-circle-question') }); if (alvo) alvo.scrollIntoView({ block: 'center' }); return;
    }
    if (p.nada) { gravar(p); E = null; closeModal(true); toast('Nada mudou: o app já está igual ao arquivo.'); return; }
    const desfazer = gravar(p), feitos = p.ops.filter(o => o.rotulo !== null).length; E = null;
    closeModal(true); render(); if (avisoAnterior) avisoAnterior.remove();
    toast('Metas de ' + p.ano + ' importadas (' + feitos + (feitos === 1 ? ' item).' : ' itens).'), { icone: ic('fa-circle-check'), ms: 30000, desfaz: 'Desfazer tira o que foi criado e devolve o que foi alterado.', undo: () => { desfazer(); render(); toast('Importação desfeita.'); } });
    avisoAnterior = $('#toasts').lastElementChild;
  });

  /* mesmos padrões dos formulários do app para o campo de ícone */
  const iconePadrao = { projetos: () => '<i class="fa-solid fa-folder" aria-hidden="true"></i>', habitos: () => HAB_ICONE };
  /* grava o plano e devolve a função que desfaz tudo */
  function gravar(p) {
    const volta = [];
    for (const o of p.ops) {
      if (o.op === 'criar') { dbUpsert(o.t, { ...(iconePadrao[o.t] ? { icone: iconePadrao[o.t]() } : {}), ...o.row }); volta.push({ t: o.t, id: o.id, nova: true }); }
      else if (o.op === 'config') { const ex = byId('configuracoes', o.id); volta.push(ex ? { t: o.t, id: o.id, antes: { valor: ex.valor } } : { t: o.t, id: o.id, nova: true }); setCfg(o.id, o.valor); }
      else { const ex = byId(o.t, o.id); if (!ex) continue; volta.push({ t: o.t, id: o.id, antes: Object.fromEntries(Object.keys(o.patch).map(c => [c, ex[c]])) }); dbPatch(o.t, o.id, o.patch); }
    }
    return () => desfazerImportacao(volta);
  }
  function desfazerImportacao(volta) {
    const novas = volta.filter(v => v.nova), ehNova = (t, id) => novas.some(v => v.t === t && v.id === id);
    // o que ainda não saiu da fila não precisa sair: enviado depois de apagado o pai, seria recusado
    const limparFila = fila => fila.map(it => it.op === 'up' && it.rows ? Object.assign(it, { rows: it.rows.filter(r => !ehNova(it.t, r[TABLES[it.t]])) }) : it).filter(it => it.op !== 'up' || !it.rows || it.rows.length);
    S.queue = limparFila(S.queue); saveQueue();
    const devolver = () => { for (const v of volta.slice().reverse()) {
      if (v.nova) { dbDelete(v.t, v.id); continue; }
      const r = byId(v.t, v.id); if (!r) continue;
      const some = Object.keys(v.antes).filter(c => v.antes[c] === undefined);
      some.forEach(c => { delete r[c]; }); // campo que a linha não tinha volta a não ter
      dbPatch(v.t, v.id, Object.fromEntries(Object.entries(v.antes).filter(([c]) => !some.includes(c))));
    } };
    mtDevolver(volta.filter(v => v.t === 'metas' && !v.nova).map(v => v.id), devolver); // no máximo 3 metas-chave também ao desfazer
    // desfeito com um envio no ar: a linha que sobrou desse envio pode ter ido para a lista de recusados
    if (S.flushing) esperarEnvio().then(() => { S.deadQueue = limparFila(S.deadQueue); saveDead(); atualizarSyncUI(); });
  }
  raiz.ImportarMetas.gravar = gravar;
})(typeof window !== 'undefined' ? window : globalThis);
