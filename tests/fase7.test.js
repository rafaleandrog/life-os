/* Fase 7 — Importar metas: funções puras, prévia, gravação, desfazer e sincronização.
   Uso: servidor estático em :8765 e NODE_PATH=$(npm root -g) node tests/fase7.test.js */
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const I = require('../assets/components/importar-metas.js');
const BASE = process.env.URL || 'http://localhost:8765/', FOTOS = process.env.FOTOS || '';
let falhas = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FALHA ') + m); if (!c) falhas++; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + (JSON.stringify(a) === JSON.stringify(b) ? '' : ' (veio ' + JSON.stringify(a) + ')'));
const HOJE = '2026-12-31', clone = x => JSON.parse(JSON.stringify(x));

const ARQ = () => ({
  ano: 2027, frase: 'Ano de construir', trimestres: ['Base', 'Ritmo', 'Escala', 'Colheita'], diagnostico: 'Muito trabalho, pouca saúde.', zoom: { qualquer: 1 },
  areas: [
    { nome: 'Saúde', objetivos: [{ objetivo: 'Ter mais energia', metas: [
      { meta: 'Correr 500 km', inicio: 0, atual: 40, alvo: 500, unidade: 'km', prazo: '2027-12-31', mentor: 'Kipchoge', chave: [1, 2],
        rotinas: [{ rotina: 'Correr na rua', dias: ['seg', 'qua', 'sex'], hora: '06:30', min: 40 }],
        projetos: [{ projeto: 'Primeira meia maratona', prazo: '2027-06-30', tarefas: [{ tarefa: 'Comprar tênis', prazo: '2027-01-10', min: 5 }, { tarefa: 'Montar a planilha de treinos', prazo: '2027-01-15' }] }] },
      { meta: 'Baixar o peso', inicio: 90, atual: 90, alvo: 80, unidade: 'kg', prazo: '30/06/2027' }] }] },
    { nome: 'Trabalho e negócios', objetivos: [{ objetivo: 'Crescer a Nobi', metas: [
      { meta: 'Fechar contrato grande', prazo: '2027-09-30', projetos: [{ projeto: 'Proposta comercial', prazo: '2027-03-31', tarefas: [{ tarefa: 'Escrever a proposta', prazo: '2027-02-10', min: 90 }] }] }] }] }],
  revisao_semanal: { dia: 'domingo', hora: '19h', min: 30 }
});
/* aplica o plano em dados simples, como o app faz */
let seq = 0;
const plano = (j, d, r) => I.planejar(I.ler(typeof j === 'string' ? j : JSON.stringify(j), HOJE), d, r || {}, { hoje: HOJE, novoId: () => 'n' + (++seq) });
function aplicar(d0, p) {
  const d = clone(d0);
  for (const o of p.ops) { if (o.op === 'config') { d.cfg[o.id] = o.valor; continue; } d[o.t] = d[o.t] || [];
    if (o.op === 'criar') d[o.t].push(clone(o.row)); else Object.assign(d[o.t].find(x => x.id === o.id), clone(o.patch)); }
  return d;
}
const VAZIO = () => ({ areas: [{ id: 'sau', nome: 'Saúde' }, { id: 'tra', nome: 'Trabalho' }, { id: 'men', nome: 'Mente' }], projetos: [{ id: 'f1', nome: 'Nobi', tipo: 'frente', area_id: 'tra', status: 'ativo' }, { id: 'f2', nome: 'Corpo', tipo: 'frente', area_id: 'sau', status: 'ativo' }],
  tarefas: [], habitos: [], objetivos: [], metas: [], meta_registros: [], revisoes: [], cfg: {} });
const conta = d => ['objetivos', 'metas', 'projetos', 'habitos', 'tarefas', 'meta_registros', 'revisoes'].map(t => (d[t] || []).length).join();
const total = (d, nome) => { const m = d.metas.find(x => x.nome === nome); return m.valor_inicial + d.meta_registros.filter(r => r.meta_id === m.id).reduce((s, r) => s + r.valor, 0); };
const recusado = j => { try { I.ler(typeof j === 'string' ? j : JSON.stringify(j), HOJE); return ''; } catch (e) { return e.recusa ? e.message : 'ERRO ' + e.message; } };

function puros() {
  // formatos variados
  eq(['2027-03-05', '05/03/2027', '5/3/27', '5/3', '2027-03-05T10:00:00Z', '5 de março de 2027'].map(x => I.data(x, 2027)), Array(6).fill('2027-03-05'), 'datas em vários formatos');
  eq(['2027-02', 'fevereiro', 'fev/2027', 'T1', '2º trimestre', '2027', '31/02/2027', 'logo'].map(x => I.data(x, 2027)), ['2027-02-28', '2027-02-28', '2027-02-28', '2027-03-31', '2027-06-30', '2027-12-31', null, null], 'mês, trimestre e ano valem o último dia; data impossível vira vazio');
  eq(['07:00', '7h', '7h30', '07:00:00', 7, 7.5, '7 pm', '25h', 'cedo'].map(I.hora), ['07:00', '07:00', '07:30', '07:00', '07:00', '07:30', '19:00', null, null], 'horas em vários formatos');
  eq([[1, 3, 5], ['seg', 'Quarta-feira', 'SEX'], 'seg, qua e sex', { seg: true, qua: 1, sex: true, dom: false }].map(x => I.diasSemana(x).dias), Array(4).fill([1, 3, 5]), 'dias por número, nome, texto e mapa');
  eq([I.diasSemana('seg a sex').dias, I.diasSemana('todos os dias').freq, I.diasSemana('3x por semana').freq, I.diasSemana(3).freq, I.diasSemana([7]).dias, I.diasSemana('sábado').dias, I.diasSemana('segunda').dias, I.diasSemana('terça a quinta').dias], [[1, 2, 3, 4, 5], 7, 3, 3, [0], [6], [1], [2, 3, 4]], 'intervalo, todos, vezes por semana e 7 = domingo');
  eq(['1.200,50', 'R$ 10 mil', '300 km', '1.200', '1.5', '85%', 12, 'passar na prova', null].map(x => { const n = I.numero(x); return n && n.n; }), [1200.5, 10000, 300, 1200, 1.5, 85, 12, null, null], 'números com texto e formato brasileiro');
  eq([true, 2, '1,3', ['T1', 4], false, undefined, 9].map(v => I.trimestresChave(v, '2027-06-30', 2027) ?? null), [[1, 2], [2], [1, 3], [1, 4], [], null, []], 'chave: true vai do 1º trimestre ao do prazo; número e lista valem como estão');

  // primeira importação
  const d0 = VAZIO(), p1 = plano(ARQ(), d0), d1 = aplicar(d0, p1);
  eq(p1.pendencias, [], 'uma frente por área: já vem sugerida, sem pendência');
  const m = n => d1.metas.find(x => x.nome === n), corre = m('Correr 500 km'), peso = m('Baixar o peso'), contrato = m('Fechar contrato grande');
  ok(corre.area_id === 'sau' && corre.objetivo_id === d1.objetivos[0].id && corre.ano === 2027 && corre.mentor === 'Kipchoge' && corre.valor_alvo === 500 && corre.unidade === 'km', 'meta com área, objetivo, ano, mentor, alvo e unidade');
  ok(contrato.area_id === 'tra', '"Trabalho e negócios" vira a área Trabalho');
  ok(peso.direcao === 'reduzir' && corre.direcao === 'aumentar' && peso.prazo === '2027-06-30', 'alvo menor que o início: reduzir');
  ok(contrato.tipo === 'sim_nao' && contrato.valor_alvo === 1, 'meta sem número: sim ou não, alvo 1');
  ok(corre.status === 'ativa' && peso.status === 'fila' && d1.metas.every(x => x.concluida === false), 'com algo ligado fica ativa; sem nada, na fila');
  ok(d1.meta_registros.length === 1 && total(d1, 'Correr 500 km') === 40, 'atual diferente do início: um registro');
  const h = d1.habitos[0], pr = d1.projetos.find(x => x.nome === 'Primeira meia maratona'), t5 = d1.tarefas.find(x => x.titulo === 'Comprar tênis'), t0 = d1.tarefas.find(x => /planilha/.test(x.titulo)), t90 = d1.tarefas.find(x => /Escrever/.test(x.titulo));
  ok(h.tipo === 'semanal' && h.dias_ativos.join() === '1,3,5' && h.freq_semanal === 3 && h.hora === '06:30' && h.duracao_min === 40 && h.meta_id === corre.id, 'rotina semanal com dias, vezes, hora, duração e meta');
  ok(pr.tipo === 'projeto' && pr.pai_id === 'f2' && pr.area_id === 'sau' && pr.meta_id === corre.id && pr.prazo === '2027-06-30', 'projeto com frente, área da frente, prazo e meta');
  ok(t5.projeto_id === pr.id && !('meta_id' in t5) && t5.vencimento === '2027-01-10' && t5.formato === 'rapida' && t90.formato === 'bloco' && t0.estimativa_min === 30, 'tarefa herda a meta do projeto; menos de 10 min é rápida');
  eq(d1.cfg.fechamento_semana, { dia: 0, hora: '19:00', min: 30 }, 'revisão semanal vira configuração');
  ok(d1.cfg.temporadas[2027].frase === 'Ano de construir' && d1.cfg.temporadas[2027][3] === 'Escala', 'frase do ano e dos trimestres');
  ok(d1.revisoes[0].tipo === 'anual' && d1.revisoes[0].periodo_inicio === '2027-01-01' && /pouca saúde/.test(d1.revisoes[0].respostas.diagnostico), 'diagnóstico vira revisão anual');

  // de novo
  const p2 = plano(ARQ(), d1); eq(p2.ops, [], 'mesmo arquivo de novo: nada a gravar em nenhuma tabela');
  const caixa = JSON.parse(JSON.stringify(ARQ()), (k, v) => typeof v === 'string' && ['nome', 'objetivo', 'meta', 'rotina', 'projeto', 'tarefa'].includes(k) ? v.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') + ' ' : v);
  ok(conta(aplicar(d1, plano(caixa, d1))) === conta(d1), 'nomes em maiúsculas e sem acento não duplicam nada');

  // valor atual reimportado
  let d2 = clone(d1); d2.meta_registros.push({ id: 'mao', meta_id: corre.id, data: '2027-01-05', valor: 10 });
  eq(plano(ARQ(), d2).ops, [], 'mesmo atual com avanço à mão depois: nada muda (40 + 10)');
  let a2 = ARQ(); a2.areas[0].objetivos[0].metas[0].atual = 70; let d3 = aplicar(d2, plano(a2, d2));
  ok(d3.meta_registros.length === 2 && total(d3, 'Correr 500 km') === 70 && d3.meta_registros.find(r => r.id === 'mao').valor === 10, 'atual novo (70): ajusta o registro importado, soma 70 e mantém o avanço à mão');
  eq(plano(a2, d3).ops, [], 'atual novo reimportado não soma de novo');
  const dm = clone(d3); delete dm.cfg.importar_metas; dm.meta_registros = dm.meta_registros.filter(r => r.id !== 'mao'); a2.areas[0].objetivos[0].metas[0].atual = 80;
  ok(total(aplicar(dm, plano(a2, dm)), 'Correr 500 km') === 80 && plano(a2, dm).ops.every(o => o.t !== 'meta_registros' || o.op === 'atualizar'), 'sem a lembrança da importação, ainda acha o registro importado');
  const f0 = VAZIO(), aMao = aplicar(f0, plano(ARQ(), f0)); aMao.meta_registros[0].nota = 'editada'; ok(plano(ARQ(), aMao).ops.length === 0, 'nota do registro editada não duplica');

  // preserva o que a pessoa mudou
  const du = clone(d1); Object.assign(du.metas.find(x => x.id === peso.id), { status: 'batida', concluida: true }); Object.assign(du.metas.find(x => x.id === contrato.id), { status: 'encerrada' });
  Object.assign(du.tarefas.find(x => x.id === t5.id), { concluida: true, concluida_em: 'x', vencimento: '2027-01-02', versao_minima: 'olhar um site' }); du.projetos.push({ id: 'f9', nome: 'Outra', tipo: 'frente', area_id: 'men' }); Object.assign(du.projetos.find(x => x.id === pr.id), { pai_id: 'f9', area_id: 'men' }); du.habitos[0].versao_minima = '10 min'; du.habitos[0].ativo = false;
  eq(plano(ARQ(), du).ops, [], 'batida, encerrada, tarefa concluída, frente, versão mínima e rotina arquivada ficam como estão');
  const dx = clone(d1); dx.tarefas.find(x => x.id === t0.id).projeto_id = null; const px = aplicar(dx, plano(ARQ(), dx));
  ok(px.tarefas.length === d1.tarefas.length && px.tarefas.find(x => x.id === t0.id).projeto_id === pr.id, 'tarefa que saiu do projeto volta para ele, sem duplicar');
  const menor = ARQ(); menor.areas = [menor.areas[0]]; menor.areas[0].objetivos[0].metas = [{ meta: 'Correr 500 km' }]; delete menor.frase; delete menor.trimestres; delete menor.diagnostico; delete menor.revisao_semanal;
  eq(plano(menor, d1).ops, [], 'arquivo que não traz um campo não apaga o valor do app');
  const sf = ARQ(); sf.frase = ''; sf.trimestres = []; const pSf = plano(sf, d1); ok(!pSf.ops.some(o => o.id === 'temporadas'), 'frases vazias não apagam as existentes');
  const r26 = ARQ(); r26.ano = 2028; ok(aplicar(d1, plano(r26, d1)).metas.length === 6, 'mesmo nome em outro ano é outra meta');

  // área desconhecida, metas-chave
  const ad = ARQ(); ad.areas[0].nome = 'Espiritualidade'; let pa = plano(ad, VAZIO());
  ok(pa.pendencias.some(x => x.tipo === 'area') && pa.perguntas.areas[0].nome === 'Espiritualidade', 'área desconhecida vira pergunta');
  const dA = aplicar(VAZIO(), plano(ad, VAZIO(), { areas: { espiritualidade: 'men' }, frentes: { p0: 'f1' } })); ok(dA.metas[0].area_id === 'men', 'resposta da área é usada');
  eq(plano(ad, dA).ops, [], 'reimportar lembra a área escolhida'); ok(plano(ad, dA).perguntas.areas[0].valor === 'men', 'a pergunta volta já respondida');
  ok(aplicar(VAZIO(), plano(ad, VAZIO(), { areas: { espiritualidade: 'pular' } })).metas.length === 1, 'dá para não importar a área');
  const dc = VAZIO(); dc.metas = ['a', 'b', 'c'].map(x => ({ id: x, nome: 'Antiga ' + x, ano: 2027, status: 'ativa', trimestres_chave: [1] }));
  const pc = plano(ARQ(), dc); ok(pc.pendencias.length === 1 && pc.perguntas.chave.length === 1 && pc.perguntas.chave[0].itens.length === 4, 'três metas-chave no app mais uma do arquivo no 1º trimestre: pergunta');
  ok(plano(ARQ(), dc, { chave: { 1: { 'id:a': true, 'id:b': true, 'id:c': true, m0: true } } }).pendencias.length === 1, 'marcar quatro continua pendente');
  const pc2 = plano(ARQ(), dc, { chave: { 1: { 'id:a': true, 'id:b': true, m0: true } } }), dc2 = aplicar(dc, pc2);
  ok(pc2.pendencias.length === 0 && dc2.metas.find(x => x.id === 'c').trimestres_chave.length === 0 && dc2.metas.find(x => x.nome === 'Correr 500 km').trimestres_chave.join() === '1,2', 'a escolha é gravada nas metas do app e do arquivo');
  const dc3 = aplicar(dc, plano(ARQ(), dc, { chave: { 1: { 'id:a': true, 'id:b': true, 'id:c': true } } })); ok(dc3.metas.find(x => x.nome === 'Correr 500 km').trimestres_chave.join() === '2', 'a que ficou de fora perde só aquele trimestre');
  const pc4 = plano(ARQ(), dc3); ok(!pc4.pendencias.length && !pc4.ops.length, 'reimportar respeita a escolha, sem perguntar de novo');

  // frente
  const semF = VAZIO(); semF.projetos = []; const pf = plano(ARQ(), semF), df = aplicar(semF, pf);
  ok(!pf.pendencias.length && df.projetos.filter(x => x.tipo === 'frente').map(x => x.nome).join() === 'Saúde,Trabalho', 'área sem frente: cria uma com o nome da área'); eq(plano(ARQ(), df).ops, [], 'e não cria outra ao reimportar');
  const duas = VAZIO(); duas.projetos.push({ id: 'f3', nome: 'Tipolis', tipo: 'frente', area_id: 'tra' }); ok(plano(ARQ(), duas).pendencias[0].tipo === 'frente', 'mais de uma frente na área: pergunta');
  ok(plano(ARQ(), VAZIO()).ops.findIndex(o => o.t === 'objetivos') < plano(ARQ(), VAZIO()).ops.findIndex(o => o.t === 'metas'), 'objetivo gravado antes da meta');

  // metas antigas
  const dv = VAZIO(); dv.metas = [{ id: 'l', nome: '12 livros', ano: 2026, status: 'ativa', concluida: false }, { id: 'k', nome: '300 km', ano: 2026, status: 'ativa', concluida: false }];
  ok(plano(ARQ(), dv).perguntas.encerrar.length === 2 && !plano(ARQ(), dv).ops.some(o => ['l', 'k'].includes(o.id)), 'metas de 2026: oferecidas, nunca encerradas sozinhas');
  eq(plano(ARQ(), dv, { encerrar: { l: true } }).ops.filter(o => o.id === 'l').map(o => o.patch), [{ status: 'encerrada' }], 'a marcada vira encerrada');

  // recusas
  ok(/simulação/.test(recusado({ ...ARQ(), simulacao: true })), 'simulacao: true é recusado');
  ok(/JSON válido/.test(recusado('{ano: 2027')), 'JSON inválido é recusado'); ok(/backup/.test(recusado({ exportado_em: 'x', dados: { metas: [] } })), 'backup do app é recusado');
  ok(/não é um metas/.test(recusado({ name: 'x', version: 1 })) && /não é um metas/.test(recusado([1])) && /não é um metas/.test(recusado('null')) && /nenhuma meta/.test(recusado({ areas: [] })), 'outro tipo de arquivo e arquivo vazio são recusados');
  // tolerância: formato plano, tipos trocados, itens sem nome
  const plana = { metas: [{ nome: 'Ler', area: 'Mente', objetivo: 'Aprender', alvo: '12 livros', prazo: '31/12/2027', chave: true }, { alvo: 3 }, 'Aprender a nadar'], rotinas: [{ nome: 'Ler à noite', meta: 'ler', dias: '1,3', hora: 21 }], projetos: { nome: 'Lista de livros', meta: 'Ler', tarefas: ['Escolher títulos'] } };
  const pp = plano(plana, VAZIO(), { frentes: { p0: 'f1' } }), dp = aplicar(VAZIO(), pp);
  ok(pp.ano === 2027 && dp.metas.length === 2 && dp.metas[0].valor_alvo === 12 && dp.metas[0].unidade === 'livros' && dp.objetivos.length === 1 && dp.habitos[0].meta_id === dp.metas[0].id && dp.habitos[0].hora === '21:00' && dp.tarefas.length === 1, 'arquivo plano, sem ano e com tipos trocados é entendido');
  ok(pp.avisos.some(a => /sem nome/.test(a)), 'item sem nome gera aviso');
  const rep = ARQ(); rep.areas.push(clone(rep.areas[0])); ok(conta(aplicar(VAZIO(), plano(rep, VAZIO()))) === conta(d1), 'repetidos dentro do próprio arquivo entram uma vez');
  const reg2 = ARQ(); reg2.areas[0].objetivos[0].metas[0].projetos[0].tarefas = [{ tarefa: 'Exame', prazo: '2027-02-01' }, { tarefa: 'Exame', prazo: '2027-08-01' }]; const dr = aplicar(VAZIO(), plano(reg2, VAZIO()));
  ok(dr.tarefas.filter(t => t.titulo === 'Exame').length === 2 && !plano(reg2, dr).ops.length, 'mesma tarefa em duas datas são duas tarefas, estáveis ao reimportar');
}

/* arquivo grande: 10 metas e 30 tarefas */
function grande() {
  const j = { ano: 2027, frase: 'Ano de construir', trimestres: ['Base', 'Ritmo', 'Escala', 'Colheita'], diagnostico: 'Texto', areas: [] };
  ['Saúde', 'Trabalho e negócios', 'Finanças', 'Mente', 'Espiritualidade'].forEach((nome, a) => j.areas.push({ nome, objetivos: [{ objetivo: 'Objetivo de ' + nome, metas: [0, 1].map(i => ({
    meta: 'Meta ' + (i + 1) + ' de ' + nome + ' com um nome razoavelmente comprido', inicio: 0, atual: i * 5, alvo: 100, unidade: 'pontos', prazo: '2027-12-31', chave: i === 0 ? [1] : [],
    rotinas: [{ rotina: 'Rotina ' + (i + 1) + ' ' + nome, dias: [1, 3], hora: '07:00', min: 30 }],
    projetos: [{ projeto: 'Projeto ' + (i + 1) + ' de ' + nome, prazo: '2027-06-30', tarefas: [0, 1, 2].map(t => ({ tarefa: 'Tarefa ' + (t + 1) + ' do projeto ' + (i + 1) + ' de ' + nome, prazo: '2027-0' + (t + 1) + '-15', ...(t ? {} : { min: 5 }) })) }] })) }] }));
  return j;
}

(async () => {
  puros();
  const b = await chromium.launch();
  const erros = [], MOCK = fs.readFileSync(path.join(__dirname, 'mock.js'), 'utf8');
  async function tela(w, extra) {
    const ctx = await b.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR' });
    const pg = await ctx.newPage(); pg.on('pageerror', e => { if (!/Access is denied/.test(e.message)) erros.push(e.message); }); // iframe do Spotify bloqueado no teste
    await pg.route(/^https?:\/\/(?!localhost)/, r => r.abort());
    await pg.clock.install({ time: new Date('2026-12-31T10:00:00-03:00') });
    await pg.addInitScript(MOCK + `;const d={...window.__MOCK,metas:[{id:'m-liv',nome:'Ler 12 livros',valor_alvo:12,valor_atual:0,ano:2026,direcao:'aumentar',concluida:false,criado_em:'2026-01-01T00:00:00Z'},{id:'m-km',nome:'Correr 300 km',valor_alvo:300,valor_atual:0,ano:2026,direcao:'aumentar',concluida:false,criado_em:'2026-01-01T00:00:00Z'}],...${JSON.stringify(extra || {})}};localStorage.setItem('lifeos.dados',JSON.stringify(d));localStorage.setItem('lifeos.flags',JSON.stringify({onboarded:true,seeded:true}));`);
    await pg.goto(BASE + '#/metas'); await pg.waitForFunction(() => typeof importarMetasBotaoHTML === 'function' && !!document.querySelector('#main > *')); await pg.waitForTimeout(300);
    return pg;
  }
  /* pelo caminho real: botão, seletor de arquivo, prévia */
  async function escolher(pg, conteudo) {
    await pg.evaluate(() => { document.querySelector('#bt-teste')?.remove(); const d = document.createElement('div'); d.id = 'bt-teste'; d.innerHTML = importarMetasBotaoHTML(); document.querySelector('#main').prepend(d); });
    const [fc] = await Promise.all([pg.waitForEvent('filechooser'), pg.tap('#bt-teste [data-act=metas-importar]')]);
    await fc.setFiles({ name: 'metas.json', mimeType: 'application/json', buffer: Buffer.from(typeof conteudo === 'string' ? conteudo : JSON.stringify(conteudo)) });
    await pg.waitForSelector('.imp-box .bx-foot');
  }
  const foto = async (pg, n) => { if (FOTOS) await pg.waitForTimeout(400); if (FOTOS) await pg.screenshot({ path: path.join(FOTOS, n + '.png') }); };
  const qtd = pg => pg.evaluate(() => Object.fromEntries(['objetivos', 'metas', 'projetos', 'habitos', 'tarefas', 'meta_registros', 'revisoes', 'configuracoes'].map(t => [t, T(t).length])));
  const tudo = pg => pg.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(TABLES).map(t => [t, [...T(t)].sort((x, y) => String(x[TABLES[t]]) < String(y[TABLES[t]]) ? -1 : 1).map(r => Object.fromEntries(Object.keys(r).sort().map(k => [k, r[k]])))]))));
  const responder = async pg => {
    for (const s of await pg.$$eval('#imp [data-g=areas]', e => e.map(x => x.id))) await pg.selectOption('#' + s, 'a-pes');
    for (;;) { const v = await pg.$$eval('#imp [data-g=frentes]', e => e.filter(x => !x.value).map(x => x.id)); if (!v.length) break; await pg.selectOption('#' + v[0], { index: 1 }); }
  };

  const pg = await tela(390), antes = await qtd(pg), foto0 = await tudo(pg);
  // recusas na tela
  for (const [n, c, re] of [['simulação', { ...ARQ(), simulacao: true }, /simulação/], ['JSON inválido', '{x', /JSON válido/], ['backup', { app: 'x', exportado_em: '2026-12-31', dados: { metas: [] } }, /backup/]]) {
    await escolher(pg, c); ok(re.test(await pg.$eval('#imp-erro', e => e.textContent)) && await tudo(pg) === foto0, n + ': mensagem clara e nada gravado');
    if (n === 'backup') await foto(pg, 'recusa'); await pg.tap('[data-act=m-close]'); await pg.waitForTimeout(100);
  }

  await escolher(pg, grande()); await foto(pg, 'previa-1');
  ok(await tudo(pg) === foto0, 'abrir a prévia não grava nada');
  await pg.tap('[data-act=imp-gravar]'); await pg.waitForTimeout(100);
  ok(await tudo(pg) === foto0 && await pg.$('#imp .imp-q.falta') !== null, 'com pergunta em aberto não grava e aponta a que falta');
  await responder(pg);
  const chaveTxt = await pg.$eval('[data-falta="chave:1"]', e => e.textContent); ok(/São 5 e cabem 3/.test(chaveTxt), 'excesso de metas-chave aparece na prévia');
  await pg.$eval('[data-falta="chave:1"]', e => e.scrollIntoView()); for (const i of [0, 1, 2]) { await (await pg.$$('[data-falta="chave:1"] input'))[i].tap(); await pg.waitForTimeout(50); }
  await foto(pg, 'previa-2');
  await pg.$eval('#imp-todas', e => e.scrollIntoView({ block: 'center' })); await pg.fill('#imp-todas', '45');
  await pg.tap('[data-act=imp-todas]'); await foto(pg, 'previa-3');
  const vm = '#imp [data-g=versao]'; await pg.fill(vm, 'Só abrir o arquivo');
  await pg.tap('#imp [data-chg=imp-encerrar][data-k=m-liv]');
  ok(await pg.$eval(vm, e => e.value) === 'Só abrir o arquivo', 'marcar outra opção não perde o texto digitado');
  await pg.evaluate(() => { document.querySelectorAll('#imp details').forEach(d => { d.open = true; }); }); await pg.waitForTimeout(100);
  await pg.$eval('#imp [data-k="criar:metas"]', e => e.scrollIntoView()); await foto(pg, 'previa-4');
  // regras de celular, com tudo aberto
  for (const w of [360, 390, 430]) {
    await pg.setViewportSize({ width: w, height: 844 }); await pg.waitForTimeout(100);
    const r = await pg.evaluate(() => { const bx = document.querySelector('#imp').parentElement, W = innerWidth; return { doc: document.documentElement.scrollWidth <= W, bx: bx.scrollWidth <= bx.clientWidth,
      fora: [...bx.querySelectorAll('*')].filter(e => { const q = e.getBoundingClientRect(); return q.width && (q.right > W + 1 || q.left < -1); }).length,
      baixos: [...bx.querySelectorAll('button,input:not([type=checkbox]),select,summary,.imp-c')].filter(e => { const q = e.getBoundingClientRect(); return q.width && (q.height < 43.5 || q.width < 43.5); }).map(e => e.outerHTML.slice(0, 80)),
      fonte: [...bx.querySelectorAll('input:not([type=checkbox]),select')].every(e => parseFloat(getComputedStyle(e).fontSize) >= 16) }; });
    ok(r.doc && r.bx && !r.fora, 'sem rolagem horizontal em ' + w + 'px'); ok(!r.baixos.length && r.fonte, 'toque de 44px e campos de 16px em ' + w + 'px' + (r.baixos.length ? ': ' + r.baixos[0] : ''));
  }
  await pg.setViewportSize({ width: 390, height: 844 });
  const GLIFO = /[\u2190-\u21ff\u2300-\u23ff\u25a0-\u27bf\u2b00-\u2bff\u{1F000}-\u{1FFFF}]/u;
  ok(!GLIFO.test(await pg.$eval('#imp', e => e.innerText + [...e.querySelectorAll('option')].map(o => o.textContent).join(''))) && !GLIFO.test(fs.readFileSync(path.join(__dirname, '../assets/components/importar-metas.js'), 'utf8')), 'sem emoji nem glifo na prévia e no código');

  await pg.tap('[data-act=imp-gravar]'); await pg.waitForTimeout(300); await foto(pg, 'gravado');
  const um = await qtd(pg);
  eq([um.metas - antes.metas, um.objetivos, um.habitos || 0, um.tarefas - antes.tarefas, um.meta_registros], [10, 5, 10, 30, 5], '10 metas, 5 objetivos, 10 rotinas, 30 tarefas e 5 valores atuais gravados');
  ok(await pg.evaluate(() => MetasCalc.statusDe(byId('metas', 'm-liv')) === 'encerrada' && MetasCalc.statusDe(byId('metas', 'm-km')) === 'ativa'), 'só a meta antiga marcada foi encerrada');
  ok(await pg.evaluate(() => { const t = T('tarefas').filter(x => /^Tarefa/.test(x.titulo)); return t.filter(x => x.estimativa_min === 45).length === 20 && t.filter(x => x.formato === 'rapida').length === 10 && t.filter(x => x.versao_minima).length === 1 && t.every(x => !x.meta_id && x.projeto_id); }), 'duração aplicada, formato e versão mínima nas tarefas');
  ok(await pg.evaluate(() => MetasCalc.metasChave(T('metas'), '2027-02-01').length === 3), 'três metas-chave no 1º trimestre');

  // desfazer
  await pg.tap('.toast button'); await pg.waitForTimeout(200);
  eq(JSON.parse(await tudo(pg)), JSON.parse(foto0), 'desfazer volta tudo ao que era, campo por campo');

  // duas vezes, pela tela
  await escolher(pg, ARQ()); await responder(pg); await pg.tap('[data-act=imp-gravar]'); await pg.waitForTimeout(200); const q1 = await qtd(pg), dados1 = await tudo(pg);
  ok(await pg.evaluate(() => T('metas').length === 5), 'cinco metas depois da primeira importação (2 antigas e 3 novas)');
  await escolher(pg, ARQ()); ok(await pg.$('#imp-nada') !== null, 'segunda vez: a prévia diz que o app já está igual'); await foto(pg, 'reimportar');
  await pg.tap('[data-act=imp-gravar]'); await pg.waitForTimeout(200);
  eq(await qtd(pg), q1, 'importado duas vezes: mesmo número de linhas em todas as tabelas'); ok(await tudo(pg) === dados1, 'e nenhuma linha muda');
  ok(await pg.evaluate(() => { const m = T('metas').find(x => x.nome === 'Correr 500 km'); return metaProgresso(m).atual === 40; }), 'o app mostra o valor atual do arquivo (40)');
  // atualização e desfazer depois de atualizar
  const a2 = ARQ(); a2.areas[0].objetivos[0].metas[0].atual = 70; a2.areas[0].objetivos[0].metas[0].mentor = 'Outro'; a2.frase = 'Nova frase';
  await escolher(pg, a2); await pg.evaluate(() => document.querySelectorAll('#imp details').forEach(d => { d.open = true; })); await foto(pg, 'atualizar');
  await pg.tap('[data-act=imp-gravar]'); await pg.waitForTimeout(200);
  ok(await pg.evaluate(() => metaProgresso(T('metas').find(x => x.nome === 'Correr 500 km')).atual === 70 && temporada(2027).frase === 'Nova frase'), 'arquivo novo atualiza o valor atual e a frase');
  ok(await pg.$$eval('.toast button', e => e.length) === 1, 'só a última importação oferece Desfazer');
  await pg.evaluate(() => [...document.querySelectorAll('.toast button')].pop().click()); await pg.waitForTimeout(200);
  eq(JSON.parse(await tudo(pg)), JSON.parse(dados1), 'desfazer uma atualização volta os valores anteriores');
  // telas do app com o que foi importado
  for (const r of ['metas', 'metas/ano/2027', 'habitos', 'geral', 'revisao/historico', 'hoje']) { await pg.evaluate(x => nav(x), r); await pg.waitForTimeout(150); ok(!GLIFO.test(await pg.$eval('#main', e => e.innerText)), 'tela ' + r + ' abre com os dados importados, sem glifo'); }
  await pg.context().close();

  // formato no envio
  {
    const p = await tela(390);
    eq(await p.evaluate(() => [COLS.tarefas.includes('formato'), normalizar('tarefas', { id: 'x', formato: null }).formato, normalizar('tarefas', { id: 'x', formato: 'rapida' }).formato, 'formato' in normalizar('tarefas', { id: 'x' })]), [true, 'bloco', 'rapida', false], 'formato: vazio vira bloco, rápida fica, e linha antiga sem o campo não cobre o do banco');
    await p.context().close();
  }

  // sincronização: ordem de envio, segunda importação e desfazer
  {
    const p = await tela(390); const nuvem = {}, posts = []; let espera = null;
    await p.route(/^https:\/\/x\.supabase\.co/, async r => {
      const u = new URL(r.request().url()), t = u.pathname.replace('/rest/v1/', ''), mt = r.request().method();
      if (mt === 'POST') { for (const x of JSON.parse(r.request().postData())) { posts.push([t, x]); const k = x.id ? 'id' : t === 'configuracoes' ? 'chave' : 'data'; nuvem[t] = (nuvem[t] || []).filter(y => y[k] !== x[k]).concat([x]); } if (espera) { const f = espera; espera = null; await f(); } return r.fulfill({ status: 204, body: '' }); }
      if (mt === 'DELETE') { const [k, v] = u.search.slice(1).split('='); nuvem[t] = (nuvem[t] || []).filter(y => String(y[k]) !== decodeURIComponent(v).replace(/^eq\./, '')); return r.fulfill({ status: 204, body: '' }); }
      return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    });
    await p.evaluate(() => { window.LifeOSAuth = window.LifeOSAuth || {}; LifeOSAuth.state = { user: { id: 'u1', email: 'a@b.c' }, session: { access_token: 'x' } }; CFG.url = 'https://x.supabase.co'; CFG.key = 'k'; S.syncPausado = false; S.queue = []; S.deadQueue = []; });
    const enviar = async () => { for (let i = 0; i < 40; i++) { await p.evaluate(() => { S.syncPausado = false; return flush(true); }); if (await p.evaluate(() => !S.queue.length && !S.flushing)) break; await p.waitForTimeout(50); } };
    const importar = async j => { await escolher(p, j); await responder(p); await p.tap('[data-act=imp-gravar]'); };
    await importar(ARQ()); await enviar();
    const seqT = posts.map(x => x[0]), pos = (t, f) => posts.findIndex(x => x[0] === t && f(x[1])), ultimo = t => seqT.lastIndexOf(t), primeiro = t => seqT.indexOf(t);
    ok(ultimo('objetivos') < primeiro('metas') && ultimo('metas') < primeiro('projetos') && ultimo('metas') < primeiro('habitos') && ultimo('metas') < primeiro('meta_registros') && ultimo('projetos') < primeiro('tarefas'), 'envio na ordem: objetivos, metas, projetos e rotinas, registros, tarefas');
    ok(pos('projetos', x => x.tipo === 'frente') >= 0 && posts.filter(x => x[0] === 'projetos' && x[1].pai_id).every(x => { const i = pos('projetos', y => y.id === x[1].pai_id); return i < 0 || i < posts.indexOf(x); }), 'frente nova é enviada antes do projeto dentro dela');
    ok(await p.evaluate(() => S.deadQueue.length === 0) && nuvem.tarefas.every(t => ['bloco', 'rapida'].includes(t.formato)) && nuvem.metas.every(m => Array.isArray(m.trimestres_chave)), 'nada recusado; formato e trimestres sempre preenchidos');
    const linhas = () => JSON.stringify(Object.keys(nuvem).sort().map(t => [t, nuvem[t].length])), n1 = linhas(); posts.length = 0;
    await importar(ARQ()); await enviar(); ok(linhas() === n1 && posts.length === 0, 'segunda importação não envia nada');
    // desfazer antes do envio
    const limpa = () => p.evaluate(() => { document.querySelector('#toasts').innerHTML = ''; });
    await limpa(); const novo = ARQ(); novo.ano = 2028;
    await importar(novo); await p.evaluate(() => [...document.querySelectorAll('.toast button')].pop().click()); await enviar();
    ok(await p.evaluate(() => S.deadQueue.length === 0) && linhas() === n1, 'desfazer antes do envio: nada sobra na nuvem e nada vai para os recusados');
    // desfazer depois do envio
    await limpa(); await importar(novo); await enviar(); ok(linhas() !== n1, 'importação de 2028 enviada'); await p.evaluate(() => [...document.querySelectorAll('.toast button')].pop().click()); await enviar();
    ok(linhas() === n1 && await p.evaluate(() => S.deadQueue.length === 0), 'desfazer depois do envio apaga da nuvem só o que foi criado');
    // desfazer com o envio no ar
    await limpa(); await importar(novo); espera = () => p.evaluate(() => [...document.querySelectorAll('.toast button')].pop().click()); await enviar(); await p.clock.runFor(500); await enviar();
    ok(linhas() === n1 && await p.evaluate(() => S.deadQueue.length === 0), 'desfazer durante o envio também não deixa sobra');
    await p.context().close();
  }
  ok(erros.length === 0, 'sem erros de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await b.close(); console.log(falhas ? '\n' + falhas + ' falha(s)' : '\nTodos os testes passaram'); process.exit(falhas ? 1 : 0);
})();
