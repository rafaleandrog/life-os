/* Fechamento da semana e revisão do trimestre (Fase 5). Uso: servidor estático em :8765 e
   NODE_PATH=$(npm root -g) node tests/fase5.test.js   (FOTOS=pasta grava as telas a 390px) */
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const BASE = process.env.URL || 'http://localhost:8765/';
let falhas = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FALHA ') + m); if (!c) falhas++; };
const erros = [];
const MOCK = fs.readFileSync(path.join(__dirname, 'mock.js'), 'utf8');
/* 12/12/2026 é sábado; a semana revisada é 06 a 12/12 */
const DADOS = `;(()=>{ if(localStorage.getItem('lifeos.dados'))return;
  const meta=(id,o)=>({id,nome:'Meta '+id,area_id:'a-sau',tipo:'numero',valor_inicial:0,valor_alvo:100,valor_atual:0,direcao:'aumentar',ano:2026,prazo:null,status:'ativa',concluida:false,trimestres_chave:[4],criado_em:'2026-01-05T00:00:00Z',...o});
  const t=(id,o)=>({id,titulo:'Tarefa '+id,descricao:null,area_id:'a-trab',projeto_id:null,meta_id:null,vencimento:null,hora:null,prioridade:3,estimativa_min:null,etiquetas:[],links:[],subtarefas:[],comentarios:[],ordem:0,origem:'manual',concluida:false,abandonada:false,criado_em:'2026-12-01T10:00:00Z',urgencia:'nenhuma',...o});
  const d={areas:window.__MOCK.areas,projetos:[...window.__MOCK.projetos.filter(p=>p.id!=='p-pitch'),{id:'p-pitch',nome:'Pitch',tipo:'projeto',pai_id:'f-tip',area_id:'a-trab',status:'ativo',meta_id:'sn'}],
    configuracoes:[{chave:'nome',valor:'Rafa'}],eventos:[],entrada:[],
    metas:[meta('km',{nome:'Correr 100 km',unidade:'km'}),meta('liv',{nome:'Ler 12 livros',vinculo_tipo:'livros',valor_alvo:12,unidade:'livros'}),meta('sn',{nome:'Captar o fundo',tipo:'sim_nao',valor_alvo:null}),
      meta('fora',{nome:'Meta comum',trimestres_chave:[]}),meta('f27',{nome:'Morar fora',ano:2027,status:'fila',trimestres_chave:[]}),meta('a27',{nome:'Meia maratona',ano:2027,trimestres_chave:[]}),meta('b27',{nome:'Reserva',ano:2027,trimestres_chave:[]}),
      meta('c27',{nome:'Inglês',ano:2027,trimestres_chave:[]}),meta('v27',{nome:'Curso curto',ano:2027,prazo:'2026-12-20',trimestres_chave:[]})],
    meta_registros:[{id:'r0',meta_id:'km',data:'2026-11-02',valor:30.5}],
    habitos:[{id:'h1',nome:'Correr',icone:'',tipo:'binario',dias_ativos:[1,3,5],ativo:true,meta_id:'km',criado_em:'2026-01-01T00:00:00Z'}],
    habito_registros:[{id:'hr1',habito_id:'h1',data:'2026-12-07',valor:1},{id:'hr2',habito_id:'h1',data:'2026-12-09',valor:1}],
    tarefas:[t('atr1',{titulo:'Comprar tênis',meta_id:'km',projeto_id:'f-casa',vencimento:'2026-12-08'}),t('atr2',{titulo:'Montar slides',projeto_id:'p-pitch',vencimento:'2026-12-09',prioridade:1}),t('atr3',{titulo:'Ligar para o contador',vencimento:'2026-12-10'}),
      t('atr4',{titulo:'Revisar contrato',projeto_id:'f-tip',secao_id:null,vencimento:'2026-12-11'}),t('fut',{titulo:'Inscrever na prova',meta_id:'km',vencimento:'2026-12-20',prioridade:4}),
      t('ok1',{titulo:'Reunião do fundo',projeto_id:'p-pitch',vencimento:'2026-12-10',concluida:true,concluida_em:'2026-12-13T01:30:00Z',estimativa_min:60}),t('ok2',{titulo:'Limpar caixa de e-mail',concluida:true,concluida_em:'2026-12-09T15:00:00Z',estimativa_min:180}),t('ok3',{titulo:'Sem duração',concluida:true,concluida_em:'2026-12-09T15:00:00Z'})],
    dias:[{data:'2026-12-07',missao_tipo:'tarefa',missao_id:'ok1',missao_resultado:'completa'},{data:'2026-12-08',missao_tipo:'rotina',missao_id:'h1',missao_resultado:'minima'},{data:'2026-12-09',missao_tipo:'tarefa',missao_id:'atr2',missao_resultado:'nao_feita',missao_motivo:'Reuniões demais'},{data:'2026-12-10',missao_tipo:'tarefa',missao_id:'apagado',missao_resultado:null}],
    revisoes:[{id:'velha',tipo:'semanal',periodo_inicio:'2026-11-22',periodo_fim:'2026-11-28',metricas:{tarefas:7,habitos_pct:50,treinos:2,km:12.5,paginas:0,palavras:0,gasto_semana:0,gasto_mes:0,orcamento_mes:0,aportes_mes:0,energia_media:3.5,foco_min:0},respostas:{q1:'Dormi bem',q2:'Trânsito',q3:'Começar cedo',prioridades:['Fechar proposta']},criado_em:'2026-11-29T21:00:00Z'},
      {id:'ano',tipo:'anual',periodo_inicio:'2025-01-01',periodo_fim:'2025-12-31',metricas:null,respostas:{texto:'Foi um ano de base.\\nMudei de casa.',perguntas:[{pergunta:'O que aprendi?',resposta:'Dizer não.'}],listas:{altos:['Viagem','Livro'],nota:8,vazio:null}},criado_em:'2026-01-02T00:00:00Z'},
      {id:'ano2',tipo:'anual',periodo_inicio:'2024-01-01',periodo_fim:'2024-12-31',metricas:[],respostas:'Só um texto solto',criado_em:'2025-01-02T00:00:00Z'},{id:'ano3',tipo:'anual',periodo_inicio:'2023-01-01',periodo_fim:'2023-12-31',metricas:null,respostas:null},
      ...window.__MOCK.revisoes]};
  (window.__extra||(()=>{}))(d);
  localStorage.setItem('lifeos.dados',JSON.stringify(d));localStorage.setItem('lifeos.flags',JSON.stringify({onboarded:true,seeded:true})); })();`;
const GLIFO = '[\\u2190-\\u21ff\\u2300-\\u23ff\\u25a0-\\u27bf\\u2b00-\\u2bff\\u{1F000}-\\u{1FFFF}]';
let b;
async function celular(quando, extra) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR' });
  const p = await c.newPage(); p.on('pageerror', e => { if (!/Access is denied/.test(e.message)) erros.push(e.message); });
  await p.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  await p.clock.install({ time: new Date(quando) });
  await p.addInitScript((extra ? 'window.__extra=' + extra + ';' : '') + MOCK + DADOS);
  await p.goto(BASE + '#/hoje'); await p.waitForTimeout(600); return p;
}
const ir = async (p, r) => { await p.evaluate(x => nav(x), r); await p.waitForTimeout(150); };
const txt = (p, s = '#main') => p.$eval(s, e => e.innerText);
const toque = async (p, s) => { await p.locator(s).first().tap(); await p.waitForTimeout(120); };
const passo = (p, n) => toque(p, '.fs-ps [data-p="' + n + '"]');
const aviso = (p, r) => p.$('.banner[data-r="' + r + '"]').then(x => !!x);
const desfazer = async p => { await p.evaluate(() => [...document.querySelectorAll('.toast button')].pop().click()); await p.waitForTimeout(80); };
const tarefa = (p, id) => p.evaluate(i => ({ ...byId('tarefas', i) }), id);
async function confere(p, nome, raiz = '#main') {
  const ruins = [];
  for (const width of [360, 390, 430]) {
    await p.setViewportSize({ width, height: 844 }); await p.waitForTimeout(100);
    ruins.push(...await p.evaluate(([raiz, w, gl]) => {
      const out = [], R = document.querySelector(raiz); if (!R) return ['sem ' + raiz];
      if (document.documentElement.scrollWidth > w || R.scrollWidth > R.clientWidth + 1) out.push(w + ': rolagem horizontal');
      if (new RegExp(gl, 'u').test(R.innerText)) out.push(w + ': glifo');
      if ([...R.querySelectorAll('.fa-circle')].length) out.push(w + ': ícone sem equivalente');
      for (const e of R.querySelectorAll('.rv-ab button,.fs button:not(.anel),.fs input,.fs select,.fs textarea,.fs summary')) { const r = e.getBoundingClientRect(); if (!r.width || e.closest('.tr') || (e.closest('.pg-h') && !e.closest('.rv-ab'))) continue;
        if (r.height < 43.5 || r.width < 43.5) out.push(w + ': alvo ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' ' + (e.dataset.act || e.id));
        if (/INPUT|SELECT|TEXTAREA/.test(e.tagName) && parseFloat(getComputedStyle(e).fontSize) < 16) out.push(w + ': campo menor que 16px ' + e.id);
        if (r.right > w + 1 || r.left < -1) out.push(w + ': fora da tela ' + (e.dataset.act || e.id)); }
      return out; }, [raiz, width, GLIFO]));
  }
  await p.setViewportSize({ width: 390, height: 844 });
  ok(!ruins.length, nome + ': 360/390/430 sem rolagem, sem glifo, alvos de 44px, campos de 16px' + (ruins.length ? ' — ' + [...new Set(ruins)].slice(0, 5).join('; ') : ''));
  if (process.env.FOTOS) { const h = await p.evaluate(() => Math.max(844, document.querySelector('#main').scrollHeight + 130)); await p.setViewportSize({ width: 390, height: h }); await p.waitForTimeout(250);
    await p.screenshot({ path: path.join(process.env.FOTOS, nome.replace(/\W+/g, '-') + '.png') }); await p.setViewportSize({ width: 390, height: 844 }); }
}

async function avisos() {
  const SEM = 'revisao/semanal';
  for (const [q, esp, nome] of [['2026-12-12T20:00', false, 'sábado à noite'], ['2026-12-13T17:59', false, 'domingo 17h59'], ['2026-12-13T18:00', true, 'domingo 18h'], ['2026-12-14T08:00', true, 'segunda'], ['2026-12-18T23:00', true, 'sexta'], ['2026-12-19T10:00', false, 'sábado seguinte']]) {
    const p = await celular(q + ':00-03:00');
    ok(await aviso(p, SEM) === esp, 'aviso da semana, ' + nome + ': ' + (esp ? 'aparece' : 'não aparece'));
    if (nome === 'domingo 17h59') { await p.clock.runFor(95000); ok(await aviso(p, SEM), 'com a Principal aberta, o aviso entra sozinho às 18h'); }
    if (nome === 'domingo 18h') ok(/06\/12 a 12\/12/.test(await txt(p, '.banner[data-r="' + SEM + '"]')) && /20 min/.test(await txt(p, '.banner[data-r="' + SEM + '"]')), 'aviso diz a semana e a duração');
    if (nome === 'segunda') {
      await p.evaluate(() => { dbUpsert('revisoes', { tipo: 'semanal', periodo_inicio: '2026-12-06', periodo_fim: '2026-12-12', metricas: {}, respostas: {} }); render(); });
      ok(!(await aviso(p, SEM)), 'aviso some com a semana fechada');
    }
    if (nome === 'sábado seguinte') { await ir(p, SEM); ok(await p.$eval('.fs', e => e.dataset.fim) === '2026-12-19', 'sábado: a semana da tela é a que termina nele');
      await toque(p, '[data-r="revisao/semanal/2026-12-12"]'); ok(await p.$eval('.fs', e => e.dataset.fim) === '2026-12-12', 'a semana anterior que ficou aberta ainda pode ser fechada'); }
    await p.context().close();
  }
  const cfg = v => `d=>d.configuracoes.push({chave:'fechamento_semana',valor:${v}})`;
  for (const [q, v, esp, nome] of [['2026-12-12T19:59', '{dia:6,hora:"20:00",min:30}', false, 'sábado às 20h, antes'], ['2026-12-12T20:00', '{dia:6,hora:"20:00",min:30}', true, 'sábado às 20h, na hora'], ['2026-12-13T07:00', '{dia:6,hora:"20:00",min:30}', true, 'sábado às 20h, domingo cedo'],
    ['2026-12-13T23:00', '{dia:1,hora:"08:00"}', false, 'segunda às 8h, domingo'], ['2026-12-14T08:00', '{dia:1,hora:"08:00"}', true, 'segunda às 8h, na hora']]) {
    const p = await celular(q + ':00-03:00', cfg(v)); ok(await aviso(p, SEM) === esp, 'configurado ' + nome + ': ' + (esp ? 'aparece' : 'não aparece')); await p.context().close();
  }
  const TRI = 'revisao/trimestre';
  for (const [q, esp] of [['2026-03-30', 0], ['2026-03-31', '1º trimestre de 2026'], ['2026-06-30', '2º trimestre de 2026'], ['2026-09-29', 0], ['2026-09-30', '3º trimestre de 2026'], ['2026-10-30', '3º trimestre de 2026'], ['2026-10-31', 0], ['2026-12-14', 0], ['2026-12-15', '4º trimestre de 2026'], ['2027-01-30', '4º trimestre de 2026'], ['2027-01-31', 0]]) {
    const p = await celular(q + 'T10:00:00-03:00'), a = await aviso(p, TRI);
    ok(esp ? a && (await txt(p, '.banner[data-r="' + TRI + '"]')).includes(esp) : !a, 'aviso do trimestre em ' + q + ': ' + (esp || 'nenhum')); await p.context().close();
  }
}

async function semana() {
  const p = await celular('2026-12-13T18:30:00-03:00');
  await toque(p, '.banner[data-r="revisao/semanal"]');
  let t = await txt(p);
  ok(/Fechamento da semana/.test(t) && /06\/12 a 12\/12/.test(t), 'o aviso abre o fechamento da semana certa');
  ok(/Correr 100 km/.test(t) && /30,5 de 100 km/.test(t) && !/Meta comum/.test(t), 'placar mostra só as metas-chave, com o valor');
  ok(await p.$('#fs-t-km') !== null && await p.$('#fs-t-liv') === null && await p.$('#fs-t-sn') === null, 'só a meta manual de número tem campo');
  ok(/1 de 2 tarefas/.test(t) && /Montar slides/.test(t), 'meta sim/não mostra as tarefas');
  ok(/Esforço da semana: 2 de 4 previstas/.test(t), 'esforço da meta: rotina 2 de 3 e tarefa 0 de 1');
  ok(/1 completa, 1 na versão mínima, 1 não feita, 1 sem resposta/.test(t) && /Reuniões demais/.test(t) && /não existe mais/.test(t), 'missões: resultados, motivo e item apagado');
  ok(/1h de 4h/.test(t) && /25%/.test(t) && /1 tarefa concluída sem duração/.test(t), 'alinhamento em horas, contando a feita às 22h30 de sábado');
  await confere(p, 'semana 1 placar');
  // total
  await p.fill('#fs-t-km', '42.5'); await toque(p, '[data-act=fs-total-salvar]');
  let regs = await p.evaluate(() => T('meta_registros').filter(r => r.meta_id === 'km').map(r => r.valor));
  ok(JSON.stringify(regs) === '[30.5,12]' && /42,5 de 100 km/.test(await txt(p)), 'informar o total grava só a diferença');
  await desfazer(p); ok(await p.evaluate(() => T('meta_registros').length) === 1 && /30,5 de 100 km/.test(await txt(p)), 'desfazer apaga o registro');
  await p.fill('#fs-t-km', '30.5'); await toque(p, '[data-act=fs-total-salvar]'); ok(await p.evaluate(() => T('meta_registros').length) === 1, 'total igual não grava nada');
  await p.fill('#fs-t-km', '28'); await p.evaluate(() => render()); ok(await p.inputValue('#fs-t-km') === '28', 'total digitado sobrevive ao redesenho');
  await toque(p, '.fs-rd .primary');
  ok(await p.evaluate(() => T('meta_registros').map(r => r.valor).join()) === '30.5,-2.5' && await p.evaluate(() => metaProgresso(byId('metas', 'km')).atual) === 28, 'Continuar grava o total digitado, inclusive para menos');

  // pendências
  ok(/Faltam decidir 4 tarefas atrasadas/.test(await txt(p)), 'pendências dizem quantas faltam');
  await confere(p, 'semana 2 pendências');
  const decidir = async (id, acao, data) => { await toque(p, '[data-act=fs-decidir][data-id=' + id + ']'); if (data) await p.fill('#rv-data', data); await p.locator('[data-rv=' + acao + ']').tap(); await p.waitForTimeout(150); };
  await toque(p, '[data-act=fs-decidir][data-id=atr1]'); ok(await p.$('[data-rv=inbox]') === null && await p.$('[data-rv=backlog]') !== null, 'no fechamento a opção é Backlog, não Caixa de entrada'); await confere(p, 'semana 2 decidir', '#overlays .box'); await toque(p, '#overlays [data-act=m-close]');
  const antes1 = await tarefa(p, 'atr1');
  await decidir('atr1', 'backlog'); const bk = await tarefa(p, 'atr1');
  ok(bk.vencimento === null && bk.projeto_id === 'f-casa' && bk.meta_id === 'km' && bk.prioridade === 4 && await p.evaluate(() => ehBacklog(byId('tarefas', 'atr1')) && frenteDe(byId('tarefas', 'atr1')).id === 'f-casa'), 'Backlog tira a data e passa a P4: entra na vista Backlog, com projeto, frente e meta');
  await desfazer(p); ok(JSON.stringify(await tarefa(p, 'atr1')) === JSON.stringify(antes1) && /Faltam decidir 4/.test(await txt(p)), 'desfazer o backlog devolve data e prioridade');
  await decidir('atr1', 'backlog');
  await toque(p, '[data-act=fs-decidir][data-id=atr2]'); await p.fill('#rv-data', '2026-12-10'); await p.locator('[data-rv=reagendar]').tap(); ok((await tarefa(p, 'atr2')).vencimento === '2026-12-09', 'remarcar para o passado é recusado'); await toque(p, '#overlays [data-act=m-close]');
  await decidir('atr2', 'reagendar', '2026-12-17'); ok((await tarefa(p, 'atr2')).vencimento === '2026-12-17' && (await tarefa(p, 'atr2')).projeto_id === 'p-pitch', 'remarcar muda a data');
  await desfazer(p); ok((await tarefa(p, 'atr2')).vencimento === '2026-12-09', 'desfazer o remarcar'); await decidir('atr2', 'reagendar', '2026-12-17');
  await decidir('atr3', 'abandonar'); ok((await tarefa(p, 'atr3')).abandonada === true && await p.$$eval('.toast', e => e.filter(x => /abandon/i.test(x.textContent)).length) === 1, 'abandonar, com um aviso só');
  await toque(p, '[data-act=fs-desfazer][data-id=atr3]'); ok((await tarefa(p, 'atr3')).abandonada === false && (await tarefa(p, 'atr3')).vencimento === '2026-12-10', 'desfazer também pela lista das decididas'); await decidir('atr3', 'abandonar');
  await decidir('atr4', 'hoje'); ok((await tarefa(p, 'atr4')).vencimento === '2026-12-13', 'fazer hoje');
  ok(/Nenhuma tarefa atrasada sem decisão/.test(await txt(p)), 'tudo decidido');
  await passo(p, 1); ok(/2 de 4 previstas/.test(await txt(p)), 'decidir as atrasadas não muda o esforço da semana'); await passo(p, 3);

  // próxima semana
  ok(/na segunda-feira, 14\/12/.test(await txt(p)), 'focos entram na segunda-feira');
  ok(await p.$('[data-act=fs-foco-por][data-id=fut]') !== null && await p.$('[data-act=fs-foco-por][data-id=atr4]') === null, 'focos: só tarefas ligadas às metas-chave');
  await toque(p, '[data-act=fs-foco-por][data-id=fut]');
  await p.fill('#fs-novo', 'Marcar avaliação física'); await p.selectOption('#fs-novo-meta', 'km'); await p.evaluate(() => render()); ok(await p.inputValue('#fs-novo') === 'Marcar avaliação física' && await p.inputValue('#fs-novo-meta') === 'km', 'foco sendo escrito sobrevive ao redesenho');
  await toque(p, '[data-sub=fs-foco-novo] button'); await p.fill('#fs-novo', 'Fechar lista de investidores'); await p.selectOption('#fs-novo-meta', 'sn');
  await confere(p, 'semana 3 próxima');
  await toque(p, '[data-sub=fs-foco-novo] button');
  ok(await p.$('#fs-novo') === null && await p.$('[data-act=fs-foco-por]') === null, 'no máximo 3 focos');
  await p.fill('#fs-q1', 'Correr cedo'); await p.fill('#fs-q3', 'Dormir <b>antes</b>');
  await ir(p, 'agenda'); await ir(p, 'revisao/semanal');
  ok(await p.$eval('.fs-ps .on', e => e.dataset.p) === '3' && await p.inputValue('#fs-q1') === 'Correr cedo', 'rascunho: respostas e passo voltam depois de sair da tela');
  await p.reload(); await p.waitForTimeout(600); ok(await p.inputValue('#fs-q1') === 'Correr cedo' && await p.$$eval('[data-act=fs-foco-tirar]', e => e.length) === 3, 'rascunho sobrevive a recarregar o app');
  ok(await p.evaluate(() => T('revisoes').filter(r => r.periodo_fim === '2026-12-12' && r.tipo === 'semanal').length) === 0, 'nada é gravado em revisões antes de concluir');
  await toque(p, '[data-act=fs-concluir]'); await p.waitForTimeout(250);
  ok(await p.evaluate(() => location.hash) === '#/hoje' && !(await aviso(p, 'revisao/semanal')), 'concluir volta para a Principal e o aviso some');
  const rev = await p.evaluate(() => T('revisoes').filter(r => r.periodo_fim === '2026-12-12' && r.tipo === 'semanal'));
  ok(rev.length === 1 && rev[0].periodo_inicio === '2026-12-06', 'uma revisão semanal gravada');
  const R = rev[0].respostas, M = rev[0].metricas;
  ok(R.q1 === 'Correr cedo' && R.q2 === '' && R.q3 === 'Dormir <b>antes</b>' && R.prioridades.length === 3 && M.tarefas === 3 && M.habitos_pct === 67 && 'energia_media' in M, 'chaves antigas mantidas (q1, q2, q3, prioridades, métricas)');
  ok(M.metas.length === 3 && M.metas.find(x => x.id === 'km').atual === 28 && M.metas.find(x => x.id === 'km').esforco.previstas === 4 && M.missoes.completas === 1 && M.alinhamento.pct === 0.25 && M.pendencias.length === 4 && M.pendencias_abertas === 0, 'métricas novas congeladas');
  const fc = await p.evaluate(ids => ids.map(i => byId('tarefas', i)), R.focos.map(f => f.id));
  ok(fc.every(x => x.vencimento === '2026-12-14' && x.prioridade === 2) && fc.map(x => x.meta_id).join() === 'km,km,sn', 'focos na segunda-feira, P2 e com a meta');
  ok(await p.evaluate(() => { const c = new Set(COLS.tarefas); return T('tarefas').filter(t => t.origem === 'revisao_semanal').every(t => Object.keys(t).every(k => c.has(k))); }), 'focos só usam colunas que existem');

  // refazer
  const nT = await p.evaluate(() => T('tarefas').length);
  await ir(p, 'revisao/semanal'); ok(/já foi fechada/.test(await txt(p)), 'refazer avisa que substitui');
  ok(/2 de 4 previstas/.test(await txt(p)), 'ao refazer, o esforço continua o da semana'); await passo(p, 3);
  ok(await p.inputValue('#fs-q1') === 'Correr cedo' && await p.$$eval('[data-act=fs-foco-tirar]', e => e.length) === 3, 'refazer traz respostas e focos');
  await toque(p, '[data-act=fs-concluir]'); await p.waitForTimeout(200);
  let d2 = await p.evaluate(() => ({ n: T('tarefas').length, r: T('revisoes').filter(r => r.periodo_fim === '2026-12-12' && r.tipo === 'semanal').map(r => r.id) }));
  ok(d2.n === nT && d2.r.length === 1 && d2.r[0] === rev[0].id, 'refazer sem mudar nada não duplica focos nem revisão');
  await ir(p, 'revisao/semanal'); await passo(p, 3);
  await toque(p, '[data-act=fs-foco-tirar][data-i="0"]'); await toque(p, '[data-act=fs-foco-tirar][data-i="0"]'); await toque(p, '[data-act=fs-concluir]'); await p.waitForTimeout(200);
  const x = await p.evaluate(() => ({ fut: byId('tarefas', 'fut'), av: T('tarefas').find(t => t.titulo === 'Marcar avaliação física'), n: T('tarefas').length }));
  ok(x.n === nT && x.fut.vencimento === '2026-12-20' && x.fut.prioridade === 4 && x.av.abandonada === true, 'foco retirado: o que já existia volta à data e prioridade de antes; o criado sai das listas');

  // histórico
  await ir(p, 'revisao/historico'); t = await txt(p);
  ok(/Semana de 06\/12 a 12\/12/.test(t) && /Semana de 22\/11 a 28\/11/.test(t) && /Ano de 2025/.test(t) && /Revisão das 22h/.test(t), 'histórico lista a nova, a antiga, a anual e a das 22h');
  await confere(p, 'histórico');
  await toque(p, '[data-r="revisao/ver/' + rev[0].id + '"]'); t = await txt(p);
  ok(/Correr 100 km/.test(t) && /28 de 100 km/.test(t) && /2 de 4 previstas/.test(t) && /Correr cedo/.test(t) && /Dormir <b>antes<\/b>/.test(t) && /Fechar lista de investidores/.test(t) && /no backlog/.test(t) && /Reuniões demais/.test(t), 'a revisão nova abre com metas, missões, respostas, focos e decisões');
  await confere(p, 'histórico semana nova');
  await ir(p, 'revisao/ver/velha'); t = await txt(p); ok(/Dormi bem/.test(t) && /Trânsito/.test(t) && /Fechar proposta/.test(t) && /12,5 km/.test(t) && !/undefined|null|NaN/.test(t), 'a revisão semanal antiga continua abrindo'); await confere(p, 'histórico semana antiga');
  await ir(p, 'revisao/ver/ano'); t = await txt(p); ok(/Foi um ano de base/.test(t) && /O que aprendi/.test(t) && /Dizer não/.test(t) && /Viagem/.test(t) && !/[{}]|null/.test(t), 'a revisão anual abre com o texto'); await confere(p, 'histórico anual');
  await ir(p, 'revisao/ver/ano2'); ok(/Só um texto solto/.test(await txt(p)), 'anual com texto solto abre'); await ir(p, 'revisao/ver/ano3'); ok(/não tem texto/.test(await txt(p)), 'anual vazia abre');
  await ir(p, 'revisao/ver/r1'); ok(/Diagnóstico/.test(await txt(p)), 'a revisão das 22h continua igual');
  await p.context().close();
}

async function outros() {
  // sem metas-chave
  let p = await celular('2026-12-16T10:00:00-03:00', 'd=>{d.metas=[];}');
  await ir(p, 'revisao/semanal'); ok(/não escolheu as metas-chave/.test(await txt(p)) && await p.$('.fs [data-r=metas]') !== null, 'sem metas-chave: convida a escolher'); await confere(p, 'semana sem metas');
  await passo(p, 3); ok(/hoje, 16\/12/.test(await txt(p)), 'fechando na quarta, os focos são de hoje'); await p.fill('#fs-novo', 'Foco solto'); await toque(p, '[data-sub=fs-foco-novo] button');
  ok(/Faltam decidir 4/.test(await txt(p)), 'com atrasadas sem decisão, avisa e deixa fechar'); await toque(p, '[data-act=fs-concluir]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => { const t = T('tarefas').find(t => t.titulo === 'Foco solto'), r = T('revisoes').find(r => r.periodo_fim === '2026-12-12' && r.tipo === 'semanal'); return t.vencimento === '2026-12-16' && t.prioridade === 2 && t.meta_id === null && r.metricas.pendencias_abertas === 4; }), 'sem metas-chave o fechamento funciona');
  await p.context().close();
  // segunda e sábado
  for (const [q, esp] of [['2026-12-12', '2026-12-14'], ['2026-12-14', '2026-12-14']]) {
    p = await celular(q + 'T21:00:00-03:00'); await ir(p, 'revisao/semanal'); await passo(p, 3); await toque(p, '[data-act=fs-foco-por][data-id=fut]'); await toque(p, '[data-act=fs-concluir]'); await p.waitForTimeout(200);
    ok((await tarefa(p, 'fut')).vencimento === esp && await p.evaluate(() => T('revisoes').some(r => r.periodo_fim === '2026-12-12')), 'fechando em ' + q + ': foco em ' + esp); await p.context().close();
  }
  // atrasada escolhida como foco ao refazer dias depois; rascunho de outra conta; revisão do formato antigo
  p = await celular('2026-12-13T19:00:00-03:00', "d=>{d.revisoes.push({id:'ant',tipo:'semanal',periodo_inicio:'2026-12-06',periodo_fim:'2026-12-12',metricas:{tarefas:1},respostas:{q1:'a',prioridades:['Tarefa antiga']},criado_em:'2026-12-13T12:00:00Z'});d.tarefas.push({...d.tarefas[0],id:'pa',titulo:'Tarefa antiga',origem:'revisao_semanal',vencimento:'2026-12-14',prioridade:1,meta_id:null,projeto_id:null});}");
  const n = await p.evaluate(() => T('tarefas').length); await ir(p, 'revisao/semanal'); await passo(p, 3); await toque(p, '[data-act=fs-concluir]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => T('tarefas').length) === n && await p.evaluate(() => T('revisoes').filter(r => r.periodo_fim === '2026-12-12' && r.tipo === 'semanal').length) === 1, 'refazer uma revisão feita na versão antiga não duplica as prioridades');
  await p.evaluate(() => { FLAGS.rascunhos = { 'semana:2026-12-12': { uid: 'outra', passo: 3, q1: 'segredo', q2: '', q3: '', totais: {}, dec: {}, focos: [] } }; S.vistos.uid = 'eu'; nav('revisao/semanal'); }); await p.waitForTimeout(150);
  await passo(p, 3); ok(await p.inputValue('#fs-q1') === 'a', 'rascunho de outra conta não aparece');
  // configuração
  await ir(p, 'config'); await p.selectOption('[name=fs_dia]', '6'); await p.fill('[name=fs_hora]', '20:30'); await p.fill('[name=fs_min]', '15'); await p.evaluate(() => Actions['cfg-prefs-save']());
  ok(await p.evaluate(() => JSON.stringify(fechamentoSemanaCfg())) === '{"dia":6,"hora":"20:30","min":15}', 'Config grava dia, hora e duração do fechamento');
  // o abrirRollover de sempre não mudou
  await p.evaluate(() => { closeModal(true); abrirRollover('atr4'); }); await p.locator('[data-rv=inbox]').tap(); ok((await tarefa(p, 'atr4')).projeto_id === null, 'fora do fechamento, Caixa de entrada segue como era');
  await p.context().close();
}

async function trimestre() {
  const extra = `d=>{d.configuracoes.push({chave:'metas_para_revisao',valor:[{meta_id:'fora',data:'2026-11-20'},{meta_id:'liv',data:'2026-12-01'},{meta_id:'sumiu',data:'2026-10-01'}]},{chave:'temporadas',valor:{2026:{frase:'Base',4:'Fechar bem'}}});d.meta_registros.push({id:'r1',meta_id:'km',data:'2026-12-01',valor:80});}`;
  const p = await celular('2026-12-16T10:00:00-03:00', extra);
  await toque(p, '.banner[data-r="revisao/trimestre"]'); let t = await txt(p);
  ok(/4º trimestre de 2026/.test(t) && (await p.$$('.fs textarea')).length === 6 && /Foi um trimestre alinhado com o que esperava\?/.test(t) && /Quais os ajustes para o próximo trimestre\?/.test(t), 'trimestre: seis perguntas');
  for (let i = 0; i < 6; i++) await p.fill('#fs-tq' + i, 'Resposta ' + (i + 1));
  await confere(p, 'trimestre 1 perguntas'); await ir(p, 'hoje'); await ir(p, 'revisao/trimestre'); ok(await p.inputValue('#fs-tq5') === 'Resposta 6', 'trimestre: rascunho volta');
  await passo(p, 2); t = await txt(p);
  ok(/Alvo alcançado: confirme/.test(t) && /Marcada para esta revisão em 20\/11/.test(t) && !/Meia maratona/.test(t), 'metas do ano, com a que alcançou o alvo e as marcadas para revisão');
  const dec = (id, v) => toque(p, '[data-act=fs-tri-decidir][data-id=' + id + '][data-v=' + v + ']');
  await dec('km', 'batida'); await dec('fora', 'encerrada'); await dec('sn', 'manter'); await confere(p, 'trimestre 2 metas');
  await passo(p, 3); t = await txt(p);
  ok(/Metas-chave do 1º trimestre de 2027/.test(t), 'do 4º trimestre vai para o 1º do ano seguinte');
  ok(await p.$('[data-act=fs-tri-escolher][data-id=liv]') === null && /é de 2026/.test(t) && await p.$('[data-act=fs-tri-escolher][data-id=v27]') === null && /o prazo é 20\/12\/2026/.test(t) && !/Correr 100 km/.test(t), 'meta de outro ano ou vencida só com ajuste; batida e encerrada não entram');
  await toque(p, '[data-act=fs-tri-ajustar][data-id=sn]'); await confere(p, 'trimestre 3 ajustar', '#overlays .box'); await toque(p, '#overlays .fs-row .btn');
  ok(await p.evaluate(() => byId('metas', 'sn').ano) === 2026, 'o ajuste só vale ao concluir');
  for (const id of ['sn', 'a27', 'f27']) await toque(p, '[data-act=fs-tri-escolher][data-id=' + id + ']');
  ok(/ainda não tem rotina, projeto nem tarefa/.test(await txt(p, '#overlays .box')) && /2 de 3/.test(await txt(p)), 'meta da fila sem nada ligado pede o próximo passo'); await confere(p, 'trimestre 3 próximo passo', '#overlays .box');
  await toque(p, '#overlays .fs-larga'); await toque(p, '#overlays [data-act=m-close]'); ok(/2 de 3 escolhidas/.test(await txt(p)), 'sem próximo passo ela não é escolhida');
  await toque(p, '[data-act=fs-tri-escolher][data-id=f27]'); await p.fill('#fs-passo-novo', 'Pesquisar vistos'); await toque(p, '#overlays .fs-larga');
  ok(/próximo passo: Pesquisar vistos/.test(await txt(p)) && await p.evaluate(() => !T('tarefas').some(t => t.titulo === 'Pesquisar vistos') && byId('metas', 'f27').status === 'fila'), 'o passo fica no rascunho até concluir');
  ok(await p.$eval('[data-act=fs-tri-escolher][data-id=b27]', e => e.disabled) && /3 de 3 escolhidas/.test(await txt(p)), 'no máximo 3 metas-chave');
  await p.fill('#fs-frase', 'Menos frentes, mais entrega'); await confere(p, 'trimestre 3 próximo');
  await toque(p, '[data-act=fs-tri-concluir]'); await p.waitForTimeout(250);
  const vale = () => p.evaluate(() => ({ st: ['km', 'fora', 'f27'].map(i => byId('metas', i).status).join(), k: MetasCalc.metasChave(T('metas'), '2027-01-10').length, ano: byId('metas', 'sn').ano }));
  ok(JSON.stringify(await vale()) === '{"st":"ativa,ativa,fila","k":0,"ano":2026}', 'em dezembro nada muda nas metas: fica agendado para 01/01/2027');
  await p.evaluate(() => { window.metasEm2027 = () => { const v = fsAgendas()[0], q = new Map(fsAgendaCalc(T('metas'), v).patches.map(x => [x.id, x.patch])); return T('metas').map(m => ({ ...m, ...q.get(m.id) })); }; }); // as metas como ficarão na virada (a virada de verdade está em revisao.test.js)
  const g = await p.evaluate(() => ({ m: Object.fromEntries(metasEm2027().map(m => [m.id, m])), r: T('revisoes').filter(r => r.tipo === 'trimestral'), l: getCfg('metas_para_revisao'), t: getCfg('temporadas'), k: MetasCalc.metasChave(metasEm2027(), '2027-01-10').map(m => m.id).sort().join(), k4: MetasCalc.metasChave(metasEm2027(), '2027-11-10').length }));
  ok(g.m.km.status === 'batida' && g.m.km.concluida === true && g.m.fora.status === 'encerrada' && g.m.fora.concluida === false && g.m.sn.status === 'ativa' && g.m.liv.status === 'ativa', 'decisões gravadas, com concluida igual a batida');
  ok(g.k === 'a27,f27,sn' && g.m.sn.ano === 2027 && g.m.sn.prazo === '2027-12-31' && g.m.f27.status === 'ativa' && g.k4 === 0, 'metas-chave do 1º trimestre de 2027, sem herdar as marcas do ano velho');
  const pv = await p.evaluate(() => T('tarefas').filter(t => t.titulo === 'Pesquisar vistos'));
  ok(pv.length === 1 && pv[0].meta_id === 'f27' && pv[0].area_id === 'a-sau' && await p.evaluate(id => ehBacklog(byId('tarefas', id)), pv[0].id), 'ao concluir, o próximo passo vira tarefa ligada à meta, visível no Backlog');
  ok(JSON.stringify(g.l) === '[{"meta_id":"liv","data":"2026-12-01"}]', 'as decididas saem da lista de revisão; a não decidida fica');
  ok(g.t['2027'][1] === 'Menos frentes, mais entrega' && g.t['2026'][4] === 'Fechar bem', 'frase gravada em 2027, sem mexer em 2026');
  ok(g.r.length === 1 && g.r[0].periodo_inicio === '2026-10-01' && g.r[0].periodo_fim === '2026-12-31' && g.r[0].respostas.q6 === 'Resposta 6' && g.r[0].metricas.metas.length === 3, 'uma revisão trimestral gravada');
  t = await txt(p); ok(/4º trimestre de 2026/.test(t) && /Resposta 4/.test(t) && /Menos frentes/.test(t) && /encerrada/.test(t), 'abre no histórico ao concluir'); await confere(p, 'histórico trimestre');
  // refazer
  await toque(p, '[data-r="revisao/trimestre/2026-4"]'); ok(/já foi revisado/.test(await txt(p)) && await p.inputValue('#fs-tq0') === 'Resposta 1', 'refazer traz as respostas'); await p.fill('#fs-tq0', 'Mudei de ideia');
  await passo(p, 2); ok(await p.$eval('[data-act=fs-tri-decidir][data-id=km][data-v=batida]', e => e.getAttribute('aria-pressed')) === 'true', 'refazer mostra as decisões'); await dec('fora', 'manter');
  await passo(p, 3); ok(/3 de 3 escolhidas/.test(await txt(p)), 'refazer traz as metas escolhidas'); await toque(p, '[data-act=fs-tri-escolher][data-id=f27]'); await toque(p, '[data-act=fs-tri-escolher][data-id=b27]'); await toque(p, '[data-act=fs-tri-concluir]'); await p.waitForTimeout(200);
  const g2 = await p.evaluate(() => ({ r: T('revisoes').filter(r => r.tipo === 'trimestral'), fora: metasEm2027().find(m => m.id === 'fora').status, f27: metasEm2027().find(m => m.id === 'f27'), k: MetasCalc.metasChave(metasEm2027(), '2027-01-10').map(m => m.id).sort().join() }));
  ok(g2.r.length === 1 && g2.r[0].id === g.r[0].id && g2.r[0].respostas.q1 === 'Mudei de ideia' && g2.fora === 'ativa' && g2.k === 'a27,b27,sn' && g2.f27.status === 'fila' && !g2.f27.trimestres_chave.length, 'refazer substitui, sem duplicar; a que veio da fila volta para ela');
  ok(await p.evaluate(() => T('tarefas').filter(t => t.titulo === 'Pesquisar vistos').length) === 1, 'refazer não duplica o próximo passo');
  await ir(p, 'revisao/trimestre'); await passo(p, 3); await toque(p, '[data-act=fs-tri-escolher][data-id=b27]'); await toque(p, '[data-act=fs-tri-escolher][data-id=f27]');
  ok(await p.$('#overlays .box') === null && /3 de 3 escolhidas/.test(await txt(p)), 'meta da fila que já tem tarefa é escolhida direto');
  await p.evaluate(() => { dbDelete('tarefas', T('tarefas').find(t => t.titulo === 'Pesquisar vistos').id); }); await toque(p, '[data-act=fs-tri-concluir]'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => byId('metas', 'f27').status) === 'fila' && /2 de 3 escolhidas/.test(await txt(p)) && /saiu da escolha/.test(await txt(p, '#toasts')), 'a gravação também recusa a meta da fila que ficou sem nada ligado');
  await ir(p, 'hoje'); ok(!(await aviso(p, 'revisao/trimestre')), 'aviso do trimestre some depois de feita');
  await p.context().close();
  const q = await celular('2026-07-02T10:00:00-03:00'); await ir(q, 'revisao/trimestre'); ok(/2º trimestre de 2026/.test(await txt(q)), 'em julho revisa o 2º trimestre'); await passo(q, 3);
  await toque(q, '[data-act=fs-tri-escolher][data-id=liv]'); await toque(q, '[data-act=fs-tri-concluir]'); await q.waitForTimeout(200);
  ok(await q.evaluate(() => JSON.stringify(byId('metas', 'liv').trimestres_chave) + byId('metas', 'liv').ano + JSON.stringify(byId('metas', 'km').trimestres_chave)) === '[3,4]2026[4]', 'no mesmo ano só acrescenta o trimestre'); await q.context().close();
}

(async () => {
  b = await chromium.launch();
  const partes = { avisos, semana, outros, trimestre };
  await Promise.all(Object.entries(partes).map(([n, f]) => f().catch(e => ok(false, n + ' parou: ' + e.message.split('\n').slice(0, 4).join(' ')))));
  ok(erros.length === 0, 'sem erros de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await b.close(); console.log(falhas ? '\n' + falhas + ' falha(s)' : '\nTodos os testes passaram'); process.exit(falhas ? 1 : 0);
})();
