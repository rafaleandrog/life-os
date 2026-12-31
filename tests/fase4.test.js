/* Missão do dia (Fase 4). Uso: servidor estático em :8765 e  NODE_PATH=$(npm root -g) node tests/fase4.test.js
   FOTOS=<pasta> grava as telas a 390px. */
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const BASE = process.env.URL || 'http://localhost:8765/', MOCK = fs.readFileSync(path.join(__dirname, 'mock.js'), 'utf8');
let falhas = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FALHA ') + m); if (!c) falhas++; };
const D = '2026-12-15', ONTEM = '2026-12-14', AMANHA = '2026-12-16', erros = [];
const GLIFO = '[\\u2190-\\u21ff\\u2300-\\u23ff\\u25a0-\\u27bf\\u2b00-\\u2bff\\u{1F000}-\\u{1FFFF}]';
/* metas-chave A (tarefas), B (rotinas) e C (nada ligado); X é meta fora do trimestre */
const DADOS = `
  const base = { area_id: 'a-trab', prioridade: 3, etiquetas: [], links: [], subtarefas: [], comentarios: [], concluida: false, abandonada: false, ordem: 0, criado_em: '2026-12-01T00:00:00Z' };
  const meta = (id, nome, o) => ({ id, nome, valor_alvo: 10, valor_inicial: 0, tipo: 'numero', status: 'ativa', direcao: 'aumentar', ano: 2026, trimestres_chave: [4], concluida: false, area_id: 'a-trab', criado_em: '2026-01-05T00:00:00Z', ...o });
  d.metas = [meta('mA', 'Lançar o produto novo'), meta('mB', 'Correr 100 km', { unidade: 'km' }), meta('mC', 'Ler 12 livros'), meta('mX', 'Fora do trimestre', { trimestres_chave: [1] })];
  d.meta_registros = [{ id: 'mr', meta_id: 'mA', data: '2026-06-01', valor: 4 }];
  d.habitos = [{ id: 'hR', nome: 'Correr', icone: '', tipo: 'diario', ativo: true, meta_id: 'mB', hora: '07:00:00', versao_minima: '10 minutos' }, { id: 'hQ', nome: 'Beber água', icone: '', tipo: 'quantidade', meta_quantidade: 8, ativo: true, meta_id: 'mB', hora: '08:00:00', versao_minima: '1 copo' }, { id: 'hT', nome: 'Treino', icone: '', tipo: 'diario', fonte_auto: 'treino', ativo: true, meta_id: 'mB', hora: '18:00', versao_minima: 'alongar' }];
  d.habito_registros = [];
  d.tarefas = [{ ...base, id: 'tA', titulo: 'Escrever a página de vendas', meta_id: 'mA', vencimento: '${D}', hora: '10:00:00', versao_minima: 'só o título' }, { ...base, id: 'tB', titulo: 'Gravar o vídeo', meta_id: 'mA' },
    { ...base, id: 'tR', titulo: 'Relatório diário', meta_id: 'mA', vencimento: '${D}', recorrencia: { tipo: 'diaria' }, hora: '09:00', versao_minima: 'uma linha' }, { ...base, id: 'tS', titulo: 'Sem meta', vencimento: '${D}' }, { ...base, id: 'tX', titulo: 'Da meta fora', meta_id: 'mX' }];
  d.configuracoes = d.configuracoes.concat([{ chave: 'temporadas', valor: { 2026: { 4: 'Terminar o que começou' } } }]);`;
(async () => {
  const b = await chromium.launch();
  /* o: {hora, dados: código extra sobre d, nuvem: objeto para simular o Supabase} */
  async function abrir(o = {}) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR' });
    const p = await c.newPage(); p.on('pageerror', e => erros.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load|ERR_|sincroniza/.test(m.text())) erros.push(m.text()); });
    await p.route(/^https?:\/\/(?!localhost)/, r => r.abort());
    await p.clock.install({ time: new Date(D + 'T' + (o.hora || '09:20') + ':00-03:00') });
    await p.addInitScript(`if (!localStorage.getItem('lifeos.dados')) { ${MOCK}; const d = { ...window.__MOCK }; ${DADOS} ${o.dados || ''}; localStorage.setItem('lifeos.dados', JSON.stringify(d)); localStorage.setItem('lifeos.flags', JSON.stringify({ onboarded: true, seeded: true })); }`);
    await p.goto(BASE + '#/hoje'); await p.waitForFunction(() => window.Missao && document.querySelector('#main .pg')); await p.waitForTimeout(150); return p;
  }
  const dia = (p, x = D) => p.evaluate(x => { const l = byId('dias', x) || {}; return [l.missao_tipo, l.missao_id, l.missao_resultado, l.missao_motivo].map(v => v || '-').join(' '); }, x);
  const def = (p, tipo, id) => p.evaluate(([a, i]) => { Missao.definir(a, i, {}); render(); }, [tipo, id]);
  const desfaz = async p => { await p.evaluate(() => [...document.querySelectorAll('.toast button')].pop().click()); await p.waitForTimeout(60); };
  const toca = async (p, s) => { await p.locator(s).first().tap(); await p.waitForTimeout(60); };
  const texto = (p, s) => p.$eval(s, e => e.innerText);
  const tarefa = (p, id) => p.evaluate(id => ({ ...byId('tarefas', id) }), id);
  const foto = async (p, n) => { if (process.env.FOTOS) { await p.clock.runFor(400); await p.waitForTimeout(260); await p.screenshot({ path: path.join(process.env.FOTOS, n + '.png') }); } };
  async function confere(p, raiz, nome) {
    const ruins = [];
    for (const width of [360, 390, 430]) { await p.setViewportSize({ width, height: 844 }); await p.waitForTimeout(60);
      ruins.push(...await p.evaluate(([raiz, w, gl]) => { const out = [], R = document.querySelector(raiz); if (!R) return ['sem ' + raiz];
        if (document.documentElement.scrollWidth > w || R.scrollWidth > R.clientWidth + 1) out.push(w + ': rolagem horizontal');
        if (new RegExp(gl, 'u').test(R.innerText)) out.push(w + ': glifo');
        for (const e of R.querySelectorAll('button:not(.anel):not(.check),input')) { const r = e.getBoundingClientRect(); if (!r.width || e.closest('.tr')) continue;
          if (r.height < 43.5 || r.width < 43.5) out.push(w + ': alvo ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' ' + (e.dataset.act || e.id)); if (r.right > w + 1 || r.left < -1) out.push(w + ': fora da tela ' + (e.dataset.act || e.id));
          if (e.tagName === 'INPUT' && parseFloat(getComputedStyle(e).fontSize) < 16) out.push(w + ': fonte menor que 16px em ' + e.id); }
        return out; }, [raiz, width, GLIFO])); }
    await p.setViewportSize({ width: 390, height: 844 });
    ok(!ruins.length, 'layout ' + nome + ': 360/390/430 sem rolagem, sem glifo, alvos de 44px' + (ruins.length ? ' — ' + [...new Set(ruins)].slice(0, 4).join('; ') : ''));
  }
  const CAIXA = '#overlays .overlay:last-child .box';

  const blocos = [
  async function topo() {
    let p = await abrir({ dados: 'd.metas = [];' });
    ok(await p.$('.ms-convite') !== null && await p.$('.ms') === null && await p.$('.carga') !== null && await p.$('.ind') !== null && await p.$('.hj-un .tr') !== null && await p.$('[data-act=ritual-planejar]') !== null, 'sem metas-chave: só o convite, e o resto da Principal continua');
    await confere(p, '#main', 'Principal sem metas'); await foto(p, '01-sem-metas');
    await toca(p, '.ms-convite'); ok(await p.evaluate(() => location.hash) === '#/metas', 'o convite abre Metas');
    await p.context().close();
    p = await abrir();
    const t = await texto(p, '.ms');
    ok(/4º trimestre de 2026/.test(t) && /Semana 12 de 14/.test(t) && /Terminar o que começou/.test(t), 'topo mostra trimestre, semana e frase');
    ok(await p.$$eval('.ms-meta', e => e.length) === 3 && /4 de 10/.test(t) && /precisa de/.test(t) && !/Fora do trimestre/.test(t), 'três metas-chave com barra, valor e ritmo');
    ok(await p.evaluate(() => { const y = s => document.querySelector(s).getBoundingClientRect().top; return y('.hj-plan') < y('.ms') && y('.ms') < y('.carga'); }), 'ordem: Planejar o dia, missão, carga');
    await confere(p, '#main', 'Principal com metas'); await foto(p, '02-sem-missao');
    ok(await p.$$eval('.ms-px', e => e.map(x => x.dataset.id).join()) === 'mC', 'meta-chave sem nada ligado pede o próximo passo');
    await toca(p, '.ms-px'); await confere(p, CAIXA, 'próximo passo'); await toca(p, CAIXA + ' button[type=submit]');
    ok(await p.$eval('.ms-err', e => !e.hidden), 'próximo passo vazio avisa'); await p.fill('#ms-tit', 'Escolher o livro'); await toca(p, CAIXA + ' button[type=submit]');
    ok(await p.evaluate(() => { const x = T('tarefas').find(t => t.titulo === 'Escolher o livro'); return x && x.meta_id === 'mC' && x.area_id === 'a-trab'; }) && await p.$('.ms-px') === null, 'próximo passo vira tarefa ligada à meta');
    await desfaz(p); ok(await p.evaluate(() => !T('tarefas').some(t => t.titulo === 'Escolher o livro')), 'desfazer apaga o próximo passo');
    await toca(p, '.ms-meta'); ok(await p.evaluate(() => location.hash) === '#/metas/ver/mA', 'tocar na meta abre metas/ver/<id>');
    await p.context().close();
  },
  async function escolha() {
    const p = await abrir({ dados: "d.dias = [{ data: '" + D + "', energia: 4, nota: 'oi' }];" });
    await toca(p, '[data-act=ms-escolher]');
    ok(await p.$$eval('#ms-box [data-act=ms-pegar]', e => e.length) === 3, 'escolha mostra 3 candidatas'); await confere(p, CAIXA, 'escolha'); await foto(p, '03-escolha');
    await toca(p, '[data-act=ms-buscar]'); await p.fill('#ms-q', 'video'); await p.waitForTimeout(50);
    ok(await texto(p, '#ms-achados').then(x => /Gravar o vídeo/.test(x) && !/Sem meta/.test(x)), 'busca ignora acento e só traz itens das metas-chave');
    await p.fill('#ms-q', 'meta'); ok(/Nada encontrado/.test(await texto(p, '#ms-achados')), 'tarefa sem meta ou de meta fora do trimestre não aparece');
    await p.fill('#ms-q', ''); await confere(p, CAIXA, 'busca'); await foto(p, '04-busca');
    await toca(p, '#ms-achados [data-id=tB]'); await confere(p, CAIXA, 'hora e mínima'); await foto(p, '05-detalhe');
    await toca(p, CAIXA + ' [data-act=m-close]');
    ok(await dia(p) === '- - - -' && (await tarefa(p, 'tB')).vencimento == null, 'cancelar no meio não altera nada');
    await toca(p, '[data-act=ms-escolher]'); await toca(p, '[data-act=ms-buscar]'); await toca(p, '#ms-achados [data-id=tB]');
    await toca(p, CAIXA + ' button[type=submit]'); ok(await dia(p) === '- - - -' && await p.$eval('.ms-err', e => !e.hidden), 'sem versão mínima não grava e avisa');
    await p.fill('#ms-hora', '11:30'); await p.fill('#ms-min', 'gravar 1 minuto'); await toca(p, CAIXA + ' button[type=submit]');
    let t = await tarefa(p, 'tB');
    ok(await dia(p) === 'tarefa tB - -' && t.vencimento === D && t.hora === '11:30' && t.versao_minima === 'gravar 1 minuto' && t.prioridade === 3, 'grava a missão, vencimento, hora e mínima, sem mexer na prioridade');
    ok(await p.evaluate(() => { const d = byId('dias', spHoje()); return d.energia === 4 && d.nota === 'oi'; }), 'o resto da linha do dia é preservado');
    ok(await p.$$eval('.ms-mk', e => e.length === 1 && e[0].closest('.tr').dataset.id === 'tB' && /Missão do dia/.test(e[0].textContent)), 'a linha da missão tem marca com texto'); await confere(p, '#main', 'Principal com missão'); await foto(p, '06-missao');
    await desfaz(p); t = await tarefa(p, 'tB'); ok(await dia(p) === '- - - -' && t.vencimento === null && t.hora === null && t.versao_minima === null, 'desfazer volta tudo');
    // troca
    await def(p, 'tarefa', 'tB'); await toca(p, '[data-act=ms-escolher]'); ok(/Missão atual/.test(await texto(p, CAIXA)), 'a escolha mostra a missão atual'); await toca(p, '#ms-box [data-id=tA]');
    ok(await dia(p) === 'tarefa tB - -' && /sem data/.test(await texto(p, CAIXA)), 'trocar: pergunta antes o que fazer com a data da anterior'); await toca(p, CAIXA + ' [data-act=ms-devolver].primary');
    ok(await dia(p) === 'tarefa tA - -' && (await tarefa(p, 'tB')).vencimento === null, 'trocar: vale a última e a anterior volta para a data que tinha (nenhuma)');
    // API
    ok(await p.evaluate(() => Missao.definir('tarefa', 'tS', {}) === null && Missao.definir('tarefa', 'tX', {}) === null && Missao.definir('tarefa', 'nada') === null && Missao.hoje().id === 'tA'), 'definir recusa tarefa sem meta, fora do trimestre ou inexistente');
    ok(await p.evaluate(() => { const u = Missao.definir('rotina', 'hR', { hora: '06:15', versao_minima: '5 min' }), m = Missao.hoje(), h = byId('habitos', 'hR'); const a = m.tipo === 'rotina' && m.item === h && m.meta.id === 'mB' && m.resultado === null && h.hora === '06:15'; u(); return a && Missao.hoje().id === 'tA' && h.hora === '07:00:00'; }), 'API: definir grava a rotina e devolve o desfazer');
    ok(await p.evaluate(() => Missao.ehMissao(byId('tarefas', 'tA')) && !Missao.ehMissao(byId('tarefas', 'tB')) && Missao.ligadaAMetaChave(byId('tarefas', 'tB')) && !Missao.ligadaAMetaChave(byId('tarefas', 'tS')) && !Missao.ligadaAMetaChave(byId('tarefas', 'tX')) && Missao.daSemana('2026-12-13', '2026-12-19').map(d => d.data).join() === spHoje()), 'API: ehMissao, ligadaAMetaChave e daSemana');
    await p.evaluate(() => Missao.escolher('tB')); await p.waitForTimeout(60); ok(await p.$('#ms-hora') !== null && /Gravar o vídeo/.test(await texto(p, CAIXA)), 'escolher(id) abre direto no item'); await p.evaluate(() => closeModal());
    // tarefa apagada
    await p.evaluate(() => { dbDelete('tarefas', 'tA'); render(); }); await confere(p, '#main', 'missão apagada');
    ok(/não está mais na lista/.test(await texto(p, '.ms-c')) && await p.evaluate(() => Missao.hoje().item === null && Missao.hoje().meta === null), 'tarefa apagada: texto neutro, sem quebrar');
    await p.context().close();
  },
  async function planejar() {
    let p = await abrir({ dados: "d.tarefas.push({ ...base, id: 'tV', titulo: 'Atrasada', vencimento: '" + ONTEM + "' });" });
    await toca(p, '[data-act=ritual-planejar]'); ok(/1\/3 · Atrasadas/.test(await texto(p, CAIXA)), 'planejar 1/3: atrasadas'); await toca(p, '[data-act=plan-atr-ok]');
    ok(/2\/3 · Missão do dia/.test(await texto(p, CAIXA)), 'planejar 2/3: missão'); await confere(p, CAIXA, 'planejar: missão'); await foto(p, '07-planejar-missao');
    await toca(p, '[data-act=ms-buscar]'); await toca(p, '#ms-achados [data-id=tB]'); await p.fill('#ms-min', 'um minuto'); await toca(p, CAIXA + ' button[type=submit]');
    ok(/3\/3 · Planejar o dia/.test(await texto(p, CAIXA)) && /Missão: Gravar o vídeo/.test(await texto(p, '.ms-pl')), 'planejar 3/3: projetos, com a missão escolhida à vista'); await confere(p, CAIXA, 'planejar: projetos'); await foto(p, '08-planejar-projetos');
    await toca(p, CAIXA + ' .bx-foot [data-act=m-close]'); ok(await dia(p) === '- - - -' && (await tarefa(p, 'tB')).vencimento == null, 'cancelar no último passo não grava a missão');
    await toca(p, '[data-act=ritual-planejar]'); await toca(p, '[data-act=plan-atr-ok]'); await toca(p, '[data-act=ms-buscar]'); await toca(p, '#ms-achados [data-id=tB]'); await p.fill('#ms-min', 'um minuto'); await toca(p, CAIXA + ' button[type=submit]'); await toca(p, '[data-act=plan-concluir]');
    ok(await dia(p) === 'tarefa tB - -' && await p.evaluate(() => byId('dias', spHoje()).planejado === true && byId('tarefas', 'tB').vencimento === spHoje()), 'concluir o planejamento grava a missão');
    await p.context().close();
    p = await abrir(); await toca(p, '[data-act=ritual-planejar]'); await toca(p, '[data-act=ms-pular]'); await toca(p, '[data-act=plan-concluir]');
    ok(await dia(p) === '- - - -' && await p.evaluate(() => byId('dias', spHoje()).planejado === true), 'a etapa da missão pode ser pulada'); await p.context().close();
    p = await abrir({ dados: 'd.tarefas = [];' }); await toca(p, '[data-act=ritual-planejar]'); await toca(p, '#plan-box [data-id=hR]');
    ok(await dia(p) === 'rotina hR - -' && await p.evaluate(() => byId('dias', spHoje()).planejado === true) && await p.$('.overlay') === null, 'dia só com a rotina da missão também se planeja');
    await toca(p, '[data-act=ms-escolher]'); await toca(p, '[data-act=ms-novo]'); await p.fill('#ms-tit', 'Primeiro passo'); await toca(p, CAIXA + ' button[type=submit]');
    ok(await p.evaluate(() => !T('tarefas').length), 'passo escrito na escolha só é criado ao confirmar'); await p.fill('#ms-min', 'começar'); await toca(p, CAIXA + ' button[type=submit]');
    ok(await p.evaluate(() => { const m = Missao.hoje(); return m.item.titulo === 'Primeiro passo' && m.item.vencimento === spHoje(); }), 'o passo novo vira a missão');
    await desfaz(p); ok(await dia(p) === 'rotina hR - -' && await p.evaluate(() => !T('tarefas').length), 'desfazer remove o passo e devolve a missão anterior'); await p.context().close();
  },
  async function fechar() {
    const p = await abrir(); await def(p, 'tarefa', 'tA');
    await toca(p, '[data-act=ms-feita]'); ok(await dia(p) === 'tarefa tA completa -' && (await tarefa(p, 'tA')).concluida, 'Feita: conclui a tarefa e marca completa'); await confere(p, '#main', 'missão cumprida'); await foto(p, '09-cumprida');
    await desfaz(p); ok(await dia(p) === 'tarefa tA - -' && !(await tarefa(p, 'tA')).concluida, 'Feita: desfazer reabre e o resultado volta a vazio');
    await toca(p, '[data-act=ms-minima]'); let t = await tarefa(p, 'tA');
    ok(await dia(p) === 'tarefa tA minima -' && !t.concluida && t.vencimento === AMANHA && t.hora === '10:00:00', 'Fiz a mínima: registra mínima, tarefa aberta e para amanhã'); await foto(p, '10-minima');
    await p.evaluate(() => concluirTarefa('tA')); ok(await dia(p) === 'tarefa tA completa -', 'concluir depois da mínima vira completa');
    await desfaz(p); ok(await dia(p) === 'tarefa tA minima -', 'desfazer essa conclusão devolve a mínima, não apaga');
    await toca(p, '[data-act=ms-mudar]'); ok(await dia(p) === 'tarefa tA - -' && (await tarefa(p, 'tA')).vencimento === D, 'mudar resposta limpa o resultado e devolve o vencimento');
    await toca(p, '[data-act=ms-minima]'); await desfaz(p); ok(await dia(p) === 'tarefa tA - -' && (await tarefa(p, 'tA')).vencimento === D, 'desfazer a mínima volta ao estado de antes dela');
    await p.evaluate(() => { dbPatch('tarefas', 'tA', { vencimento: spHoje() }); render(); });
    // concluir em outras telas
    await toca(p, '.hj-un .anel[data-id=tA]'); await p.clock.runFor(300); ok(await dia(p) === 'tarefa tA completa -', 'concluir pela lista fecha a missão');
    await desfaz(p); ok(await dia(p) === 'tarefa tA - -', 'e desfazer reabre');
    await toca(p, '.hj-un .tr[data-id=tA] .tr-t'); await p.clock.runFor(100); await toca(p, '#gaveta .anel'); await p.clock.runFor(500); ok(await dia(p) === 'tarefa tA completa -', 'concluir pela gaveta fecha a missão');
    await toca(p, '.hj-un .anel[data-id=tA]'); await p.clock.runFor(300); ok(await dia(p) === 'tarefa tA - -', 'reabrir pela bolinha limpa o resultado');
    await p.evaluate(() => nav('geral/v/hoje')); await p.waitForTimeout(100); await toca(p, '#main [data-act=task-toggle][data-id=tA]'); await p.clock.runFor(400); ok(await dia(p) === 'tarefa tA completa -', 'concluir pelo Geral fecha a missão');
    await p.evaluate(() => { const e = document.createElement('i'); e.dataset.id = 'tA'; Actions['task-toggle'](e); }); ok(await dia(p) === 'tarefa tA - -', 'task-toggle reabre a missão');
    await p.evaluate(() => nav('agenda/dia/' + spHoje())); await p.waitForTimeout(100); await p.evaluate(() => document.querySelector('#main [data-act=tt-abrir][data-id=tA], #main [data-id=tA]').click()); await p.clock.runFor(100); await toca(p, '#gaveta .anel'); await p.clock.runFor(500); ok(await dia(p) === 'tarefa tA completa -', 'concluir pela Agenda fecha a missão');
    await p.evaluate(() => { dbDelete('tarefas', 'tA'); nav('hoje'); }); await p.waitForTimeout(100); ok(await dia(p) === 'tarefa tA completa -' && /Missão cumprida/.test(await texto(p, '.ms-c')), 'tarefa apagada: o resultado do dia continua');
    // recorrente
    await def(p, 'tarefa', 'tR'); await toca(p, '[data-act=ms-feita]');
    ok(await dia(p) === 'tarefa tR completa -' && await p.evaluate(() => T('tarefas').filter(t => t.titulo === 'Relatório diário' && !t.concluida && t.vencimento > spHoje()).length === 1), 'recorrente: gera a próxima e a missão continua sendo a de hoje');
    await p.context().close();
  },
  async function rotina() {
    const p = await abrir(); await def(p, 'rotina', 'hR'); const feito = (id = 'hR') => p.evaluate(id => diaFeito(byId('habitos', id), spHoje()), id);
    await foto(p, '11-rotina'); await toca(p, '[data-act=ms-feita]'); ok(await dia(p) === 'rotina hR completa -' && await feito(), 'rotina Feita: marca a rotina e completa');
    await desfaz(p); ok(await dia(p) === 'rotina hR - -' && !(await feito()), 'desfazer desmarca a rotina');
    await toca(p, '[data-act=ms-minima]'); ok(await dia(p) === 'rotina hR minima -' && await feito(), 'rotina mínima: conta como feita e fica registrada como mínima');
    await desfaz(p); ok(await dia(p) === 'rotina hR - -' && !(await feito()), 'desfazer a mínima da rotina');
    await p.evaluate(() => nav('habitos')); await p.waitForTimeout(100); await toca(p, '#main [data-act=hab-marcar][data-id=hR]'); ok(await dia(p) === 'rotina hR completa -', 'rotina marcada em Hábitos fecha a missão');
    await toca(p, '#main [data-act=hab-marcar][data-id=hR]'); ok(await dia(p) === 'rotina hR - -', 'rotina desmarcada em Hábitos reabre a missão');
    await p.evaluate(() => { Missao.definir('rotina', 'hQ', {}); marcarHabito(byId('habitos', 'hQ'), 3, spHoje()); nav('hoje'); }); await p.waitForTimeout(100); ok(await dia(p) === 'rotina hQ - -', 'rotina de quantidade pela metade não fecha a missão');
    await toca(p, '[data-act=ms-feita]'); ok(await dia(p) === 'rotina hQ completa -' && await feito('hQ'), 'rotina de quantidade: Feita completa a meta do dia');
    await toca(p, '[data-act=ms-mudar]'); ok(await dia(p) === 'rotina hQ - -' && await p.evaluate(() => regDoDia(byId('habitos', 'hQ'), spHoje()).valor === 3), 'mudar a resposta devolve a quantidade de antes');
    await def(p, 'rotina', 'hT'); await toca(p, '[data-act=ms-feita]'); ok(await dia(p) === 'rotina hT completa -' && !(await feito('hT')), 'rotina automática: registra o dia sem marcar o hábito à mão');
    await def(p, 'rotina', 'hR'); await toca(p, '[data-act=ms-feita]'); await p.evaluate(() => { const r = T('habito_registros').filter(x => x.habito_id === 'hR'); r.forEach(x => dbDelete('habito_registros', x.id)); dbDelete('habitos', 'hR'); render(); });
    ok(await dia(p) === 'rotina hR completa -' && /não está mais na lista/.test(await texto(p, '.ms-c')), 'rotina excluída com o histórico: o resultado do dia continua');
    await p.context().close();
  },
  async function minimaQuantidade() {
    const p = await abrir({ dados: "d.metas.push(meta('mAgua', 'Copos no ano', { vinculo_tipo: 'habito', vinculo_id: 'hQ', valor_alvo: 1000, trimestres_chave: [] }));" });
    const v = () => p.evaluate(() => { const r = regDoDia(byId('habitos', 'hQ'), spHoje()); return [r ? r.valor : null, metaProgresso(byId('metas', 'mAgua')).atual].join(); });
    const minima = async q => { await toca(p, '.ms-c [data-act=ms-minima]'); if (q) await p.fill('#ms-qtd', q); await toca(p, CAIXA + ' button[type=submit]'); };
    await def(p, 'rotina', 'hQ'); await toca(p, '.ms-c [data-act=ms-minima]'); ok(await dia(p) === 'rotina hQ - -' && await p.$('#ms-qtd') !== null, 'mínima de quantidade: pergunta quanto antes de gravar'); await confere(p, CAIXA, 'quantidade da mínima'); await foto(p, '19-quantidade');
    await toca(p, CAIXA + ' .bx-foot [data-act=m-close]'); ok(await dia(p) === 'rotina hQ - -' && await v() === ',0', 'mínima de quantidade: cancelar não grava');
    await minima('-1'); ok(await dia(p) === 'rotina hQ - -' && await p.$eval('.ms-err', e => !e.hidden), 'mínima de quantidade: número negativo avisa'); await p.evaluate(() => closeModal());
    await minima('1.5'); ok(await dia(p) === 'rotina hQ minima -' && await v() === '1.5,1.5', 'mínima de quantidade: grava só o real, e a meta vinculada soma só o real');
    await desfaz(p); ok(await dia(p) === 'rotina hQ - -' && await v() === ',0' && await p.evaluate(() => !T('habito_registros').length), 'mínima de quantidade: desfazer remove o registro criado');
    await minima(''); ok(await dia(p) === 'rotina hQ minima -' && await p.evaluate(() => !T('habito_registros').length) && await v() === ',0', 'mínima de quantidade em branco: cumprido, sem registro e sem somar na meta');
    await desfaz(p); await p.evaluate(() => marcarHabito(byId('habitos', 'hQ'), 3, spHoje()));
    await minima('2'); ok(await dia(p) === 'rotina hQ minima -' && await v() === '5,5', 'mínima de quantidade: soma ao que já havia no dia');
    await p.evaluate(() => marcarHabito(byId('habitos', 'hQ'), 1, spHoje())); await desfaz(p); ok(await dia(p) === 'rotina hQ - -' && await v() === '4,4', 'desfazer tira só o que o fechamento somou; o de antes e o de depois ficam');
    await minima(''); await toca(p, '[data-act=ms-mudar]'); ok(await dia(p) === 'rotina hQ - -' && await v() === '4,4', 'mudar resposta de mínima em branco não mexe na quantidade');
    await minima('4'); ok(await dia(p) === 'rotina hQ minima -' && await v() === '8,8', 'atingir a meta do dia pela mínima continua mínima');
    await toca(p, '[data-act=ms-mudar]'); ok(await dia(p) === 'rotina hQ - -' && await v() === '4,4', 'mudar resposta tira só o somado pela mínima');
    await p.context().close();
  },
  async function motivos() {
    let p = await abrir(); await def(p, 'tarefa', 'tA');
    await toca(p, '[data-act=ms-nao]'); ok(await p.$$eval('[data-act=ms-motivo]', e => e.length) === 4 && await dia(p) === 'tarefa tA - -', 'Não deu pede o motivo antes de gravar'); await confere(p, CAIXA, 'motivos'); await foto(p, '12-motivos');
    await toca(p, CAIXA + ' [data-act=m-close]'); ok(await dia(p) === 'tarefa tA - -', 'fechar sem motivo não grava');
    const nao = async k => { await toca(p, '[data-act=ms-nao]'); await toca(p, '[data-k=' + k + ']'); };
    await nao('tempo'); ok(await dia(p) === 'tarefa tA nao_feita tempo', 'motivo tempo gravado'); await confere(p, CAIXA, 'tempo'); await foto(p, '13-tempo');
    ok(await p.$eval('#ms-hora', e => e.value) === '07:00' && await p.$eval('#ms-min', e => e.value) === 'só o título', 'tempo propõe a primeira hora com a versão mínima');
    await toca(p, CAIXA + ' button[type=submit]'); let t = await tarefa(p, 'tA'); ok(t.vencimento === AMANHA && t.hora === '07:00' && await dia(p, AMANHA) === 'tarefa tA - -', 'tempo: fica para amanhã às 7h, como missão de amanhã'); await foto(p, '14-nao-deu');
    await desfaz(p); t = await tarefa(p, 'tA'); ok(t.vencimento === D && t.hora === '10:00:00' && await dia(p, AMANHA) === '- - - -', 'tempo: desfazer');
    await toca(p, '[data-act=ms-mudar]'); await nao('clareza'); await confere(p, CAIXA, 'clareza'); await p.fill('#ms-tit', 'Listar 3 benefícios'); await toca(p, CAIXA + ' button[type=submit]');
    ok(await dia(p) === 'tarefa tA nao_feita clareza' && await p.evaluate(() => { const x = T('tarefas').find(t => t.titulo === 'Listar 3 benefícios'); return x && x.meta_id === 'mA'; }), 'clareza: o próximo passo vira tarefa ligada à mesma meta');
    await desfaz(p); ok(await p.evaluate(() => !T('tarefas').some(t => t.titulo === 'Listar 3 benefícios')), 'clareza: desfazer');
    await toca(p, '[data-act=ms-mudar]'); await nao('energia'); await confere(p, CAIXA, 'energia'); await toca(p, CAIXA + ' button[type=submit]'); ok(await p.$eval('.ms-err', e => !e.hidden), 'energia sem horário avisa'); await p.fill('#ms-hora', '15:30'); await toca(p, CAIXA + ' button[type=submit]');
    t = await tarefa(p, 'tA'); ok(await dia(p) === 'tarefa tA nao_feita energia' && t.vencimento === AMANHA && t.hora === '15:30', 'energia: outro horário amanhã'); await desfaz(p); ok((await tarefa(p, 'tA')).hora === '10:00:00', 'energia: desfazer');
    await toca(p, '[data-act=ms-mudar]'); await nao('sentido'); await confere(p, CAIXA, 'sentido'); await foto(p, '15-sentido'); await toca(p, '[data-act=ms-abandonar]');
    ok(await dia(p) === 'tarefa tA nao_feita sentido' && (await tarefa(p, 'tA')).abandonada, 'sentido: abandonar a tarefa'); await desfaz(p); ok(!(await tarefa(p, 'tA')).abandonada, 'sentido: desfazer o abandono');
    await toca(p, '[data-act=ms-mudar]'); await nao('sentido'); await toca(p, '[data-act=ms-rever]'); const rev = () => p.evaluate(() => JSON.stringify(getCfg('metas_para_revisao', [])));
    ok(await rev() === '[{"meta_id":"mA","data":"' + D + '"}]', 'sentido: anota a meta em metas_para_revisao'); await desfaz(p); ok(await rev() === '[]', 'sentido: desfazer a anotação');
    await toca(p, '[data-act=ms-mudar]'); await nao('tempo'); await toca(p, CAIXA + ' .bx-foot [data-act=m-close]'); ok(await dia(p) === 'tarefa tA nao_feita tempo' && (await tarefa(p, 'tA')).vencimento === D, 'recusar a proposta mantém só o motivo');
    await desfaz(p); ok(await dia(p) === 'tarefa tA - -', 'e o registro também se desfaz');
    await p.evaluate(() => { byId('dias', spHoje()) && Missao.definir('rotina', 'hR', {}); render(); }); await nao('energia'); await p.fill('#ms-hora', '18:00'); await toca(p, CAIXA + ' button[type=submit]'); ok(await p.evaluate(() => byId('habitos', 'hR').hora) === '18:00' && await dia(p, AMANHA) === 'rotina hR - -', 'energia na rotina: muda a hora e reserva amanhã');
    await p.context().close();
  },
  async function faixa() {
    let p = await abrir({ hora: '19:30' }); await def(p, 'tarefa', 'tA'); ok(/missão sem resposta/.test(await texto(p, '.fc-faixa')) && await p.$('[data-act=fc-todas-amanha]') !== null, 'faixa das 19h inclui a missão'); await confere(p, '#main', 'faixa das 19h'); await foto(p, '16-faixa');
    await toca(p, '[data-act=fc-todas-amanha]'); ok(await dia(p) === 'tarefa tA - -' && (await tarefa(p, 'tA')).vencimento === AMANHA && await p.$('[data-act=ms-fechar]') !== null && await p.$('[data-act=fc-todas-amanha]') === null, '"Tudo para amanhã" não apaga a missão, e a faixa continua só com ela');
    await toca(p, '[data-act=ms-fechar]'); await confere(p, CAIXA, 'fechar a missão'); await foto(p, '17-fechar'); await toca(p, CAIXA + ' [data-act=ms-minima]'); ok(await dia(p) === 'tarefa tA minima -' && await p.$('.fc-faixa') === null, 'fechar pela faixa grava, e ela some'); await p.context().close();
  },
  async function ontem() {
    const m = (id, tipo = 'tarefa') => "d.dias = [{ data: '" + ONTEM + "', missao_tipo: '" + tipo + "', missao_id: '" + id + "' }];";
    let p = await abrir({ dados: m('tB') }); ok(/A missão de ontem/.test(await texto(p, CAIXA)), 'dia seguinte: pergunta pela missão de ontem'); await confere(p, CAIXA, 'missão de ontem'); await foto(p, '18-ontem');
    await toca(p, CAIXA + ' .bx-foot [data-act=m-close]'); await p.reload(); await p.waitForTimeout(500); ok(await p.$('.overlay') === null && await dia(p, ONTEM) === 'tarefa tB - -', 'pergunta uma vez só; sem resposta fica vazio'); await p.context().close();
    p = await abrir({ dados: m('tB') }); await toca(p, CAIXA + ' [data-act=ms-feita]'); ok(await dia(p, ONTEM) === 'tarefa tB completa -' && await p.evaluate(o => spPartes(byId('tarefas', 'tB').concluida_em).data === o, ONTEM), 'feita ontem conta em ontem'); await desfaz(p); ok(await dia(p, ONTEM) === 'tarefa tB - -', 'e se desfaz'); await p.context().close();
    p = await abrir({ dados: m('hR', 'rotina') }); await toca(p, CAIXA + ' [data-act=ms-minima]'); ok(await dia(p, ONTEM) === 'rotina hR minima -' && await p.evaluate(o => diaFeito(byId('habitos', 'hR'), o) && !diaFeito(byId('habitos', 'hR'), spHoje()), ONTEM), 'mínima de ontem marca a rotina em ontem'); await p.context().close();
    p = await abrir({ dados: m('sumiu') }); ok(await p.$('.overlay') === null, 'item apagado não gera pergunta'); await p.context().close();
    p = await abrir({ dados: m('tB').replace(ONTEM, '2026-12-13') }); ok(await p.$('.overlay') === null, 'dois dias depois não pergunta'); await p.context().close();
  },
  async function offline() {
    const p = await abrir(); const nuvem = {}; let rede = false;
    await p.route(/^https?:\/\/(?!localhost)/, r => { const u = new URL(r.request().url()), t = u.pathname.replace('/rest/v1/', ''), met = r.request().method(); if (!rede || !u.pathname.startsWith('/rest/v1/')) return r.abort();
      if (met === 'POST') { for (const x of JSON.parse(r.request().postData())) { const k = x.data && t === 'dias' ? 'data' : t === 'configuracoes' ? 'chave' : 'id'; nuvem[t] = (nuvem[t] || []).filter(y => y[k] !== x[k]).concat([x]); } return r.fulfill({ status: 204, body: '' }); }
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(nuvem[t] || []) }); });
    await p.evaluate(() => { LifeOSAuth.state = { ready: true, user: { id: 'u1' }, session: { access_token: 'x' } }; CFG.url = 'https://x.supabase.co'; CFG.key = 'k'; });
    await p.context().setOffline(true);
    await toca(p, '[data-act=ritual-planejar]'); await toca(p, '#plan-box [data-id=tA],#plan-box [data-id=tR]'); await toca(p, '[data-act=plan-concluir]'); const id = await p.evaluate(() => Missao.hoje().id); await toca(p, '[data-act=ms-minima]');
    ok(!nuvem.dias && await p.evaluate(() => S.queue.some(q => q.t === 'dias')), 'sem internet: planeja e fecha o dia, e tudo fica na fila');
    rede = true; await p.context().setOffline(false); await p.evaluate(async () => { S.syncPausado = false; S.retry = 0; while (S.flushing) await new Promise(k => setTimeout(k, 20)); await flush(true); });
    for (let i = 0; i < 20 && !(nuvem.dias || []).some(d => d.missao_resultado); i++) { await p.clock.runFor(500); await p.waitForTimeout(50); }
    const d = (nuvem.dias || [])[0] || {}; ok(d.data === D && d.planejado === true && d.missao_tipo === 'tarefa' && d.missao_id === id && d.missao_resultado === 'minima' && (nuvem.tarefas || []).some(t => t.id === id && t.vencimento === AMANHA), 'com a internet de volta, a missão fechada chega à nuvem');
    ok(await p.evaluate(() => S.queue.length === 0 && S.deadQueue.length === 0), 'fila vazia e nada em quarentena'); await p.context().close();
  }];
  // os blocos não dependem um do outro: três por vez
  const fila = blocos.filter(f => !process.env.SO || f.name === process.env.SO);
  await Promise.all([0, 1, 2].map(async () => { while (fila.length) { const f = fila.shift(); try { await f(); } catch (e) { ok(false, f.name + ' parou: ' + e.message.split('\n').slice(0, 3).join(' ')); } } }));
  ok(!erros.length, 'sem erros de JavaScript' + (erros.length ? ': ' + [...new Set(erros)].slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(falhas ? '\n' + falhas + ' falha(s)' : '\nTodos os testes passaram'); process.exit(falhas ? 1 : 0);
})();
