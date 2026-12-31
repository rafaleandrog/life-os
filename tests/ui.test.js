/* Testes de interface com dados simulados. Uso: servidor estático em :8765 e
   NODE_PATH=$(npm root -g) node tests/ui.test.js */
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const BASE = process.env.URL || 'http://localhost:8765/';
let falhas = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FALHA ') + m); if (!c) falhas++; };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR' });
  const pg = await ctx.newPage(); const erros = [];
  pg.on('pageerror', e => { if (!/Access is denied/.test(e.message)) erros.push(e.message); }); // iframe do Spotify bloqueado no teste
  await pg.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  await pg.addInitScript(fs.readFileSync(path.join(__dirname, 'mock.js'), 'utf8') + `;const d={};for(const k of Object.keys(window.__MOCK))d[k]=window.__MOCK[k];localStorage.setItem('lifeos.dados',JSON.stringify(d));localStorage.setItem('lifeos.flags',JSON.stringify({onboarded:true,seeded:true}));`);
  const ir = async r => { await pg.goto(BASE + '#/' + r); await pg.reload(); await pg.waitForTimeout(700); };

  // #53 semana começa no domingo
  await ir('hoje/semana');
  const sem = await pg.evaluate(() => [inicioSemana('2026-12-13'), inicioSemana('2026-12-14'), inicioSemana('2026-12-19'), fimSemana('2026-12-14')]);
  ok(JSON.stringify(sem) === '["2026-12-13","2026-12-13","2026-12-13","2026-12-19"]', '#53 inicioSemana: dom→dom, seg→dom, sáb→dom; fim = sábado');
  const dias = await pg.$$eval('.sm-dn span', e => e.map(x => x.textContent.trim().toLowerCase()));
  ok(dias[0] === 'dom' && dias[6] === 'sáb', '#53 Principal › Semana começa em DOM e termina em SÁB (' + dias.join(',') + ')');

  // #55 prioridade só na bolinha; chips; bolinha conclui
  await ir('hoje');
  ok((await pg.$$('.chip-p')).length === 0 && (await pg.$$('.urg')).length === 0, '#55 sem caixa P1–P4 nem ponto de urgência');
  ok(await pg.$$eval('.tr', e => e.every(r => !/\bP[1-4]\b/.test(r.textContent))), '#55 nenhum texto "P1..P4" na linha');
  ok((await pg.$$('.tr .cm')).length > 5, '#55 metadados aparecem como chips');
  const cores = await pg.$$eval('.tr .cm', e => new Set(e.map(x => x.getAttribute('style'))).size);
  ok(cores >= 4, '#55 chips com cores diferentes (' + cores + ')');
  ok(await pg.$$eval('.tr .anel', e => e.every(a => /prioridade/.test(a.getAttribute('aria-label') || ''))), '#55 bolinha tem aria-label com a prioridade');
  const aberta = await pg.evaluate(() => { const t = T('tarefas').find(x => aberta(x) && x.vencimento === spHoje()); return t && t.id; });
  await pg.click('.tr .anel[data-id="' + aberta + '"]'); await pg.waitForTimeout(600);
  ok(await pg.evaluate(id => byId('tarefas', id).concluida === true, aberta), '#55 clicar na bolinha conclui a tarefa');

  // #56 gaveta enxuta
  await ir('hoje'); await pg.click('.tr .tr-t'); await pg.waitForSelector('#gaveta.on');
  const g = await pg.$eval('#gaveta', e => e.textContent);
  ok(!/Propriedades|Estado|Frente|Origem|Ordem|Criada em|Urgência/.test(g), '#56 gaveta sem tabela de propriedades');
  ok(await pg.$('#gaveta .g-t') !== null && await pg.$('#gaveta .g-meta .cm') !== null, '#56 gaveta mostra título, prazo e tipo de ação');
  ok(await pg.$('#gaveta [data-act=tt-editar]') !== null, '#56 gaveta tem botão Editar');
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);

  // PR C — #58 Principal sem linha do tempo
  await ir('hoje');
  ok(await pg.$('.hj-r') === null && await pg.$('.lt') === null && await pg.$('.hj-un') !== null, '#58 Principal › Dia sem coluna/linha do tempo');
  ok(await pg.$('.fc-faixa') === null && await pg.$('.hj-s:not(.atras) .tr-rg') === null, '#59 antes das 19h não há faixa nem botão nas tarefas de hoje');
  const larg = await pg.$eval('.hj-un', e => e.getBoundingClientRect().width);
  ok(larg > 700, '#58 lista em largura única (' + Math.round(larg) + 'px)');

  // #57 Agenda por frente
  await ir('agenda/semana/2026-12-14');
  const leg = await pg.$$eval('.ag-lg', e => e.map(x => x.textContent.trim()));
  ok(['Tipolis', 'Urbitá', 'Nobi'].every(k => leg.includes(k)) && !leg.includes('Tarefas'), '#57 legenda = frentes, sem "Tarefas" (' + leg.join(',') + ')');
  const abas = await pg.$$eval('.seg button', e => e.map(x => x.textContent.trim()));
  ok(abas.filter(x => x === 'Agenda').length === 0, '#57 sem "Agenda" repetida dentro da Agenda (' + abas.join(',') + ')');
  const corFr = await pg.evaluate(() => { const t = T('tarefas').find(x => /weekly/.test(x.titulo)), e = T('eventos').find(x => x.projeto_id === t.projeto_id); return { ct: corTarefa(t), ce: e ? corEvento(e) : null }; });
  ok(corFr.ce === null || corFr.ct === corFr.ce, '#57 tarefa e evento da mesma frente têm a mesma cor (' + corFr.ct + ')');
  ok(await pg.$('.ag-pz') !== null, '#57 tarefa com hora e sem estimativa aparece como marcador de prazo');
  ok(await pg.$('.ag-ta') !== null && await pg.$eval('.ag-ta', e => getComputedStyle(e).borderTopStyle) === 'dashed', '#57 tarefa distinguida por forma (borda tracejada)');
  const nPz = await pg.$$eval('.ag-pz', e => e.length);
  await pg.click('.ag-lg[data-k="Tipolis"]'); await pg.waitForTimeout(300);
  ok((await pg.$$eval('.ag-pz', e => e.length)) < nPz, '#57 ocultar a frente esconde também suas tarefas');

  // #59 Fechamento do dia (22h30 em SP)
  const pg2 = await ctx.newPage(); const erros2 = [];
  pg2.on('pageerror', e => erros2.push(e.message));
  await pg2.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  await pg2.clock.install({ time: new Date('2026-12-14T22:30:00-03:00') });
  await pg2.addInitScript(fs.readFileSync(path.join(__dirname, 'mock.js'), 'utf8') + `;const d={};for(const k of Object.keys(window.__MOCK))d[k]=window.__MOCK[k];localStorage.setItem('lifeos.dados',JSON.stringify(d));localStorage.setItem('lifeos.flags',JSON.stringify({onboarded:true,seeded:true}));`);
  await pg2.goto(BASE + '#/hoje'); await pg2.waitForTimeout(900);
  ok(await pg2.$('.fc-faixa') !== null, '#59 às 22h30 a faixa "Fechar o dia" aparece');
  const nRg = await pg2.$$eval('.tr-rg', e => e.length);
  ok(nRg >= 2, '#59 botão Reagendar nas tarefas pendentes (' + nRg + ')');
  const idT = await pg2.$eval('.tr-rg', e => e.dataset.id);
  const antes = await pg2.evaluate(id => byId('tarefas', id).vencimento, idT);
  await pg2.click('.tr-rg[data-id="' + idT + '"]'); await pg2.waitForSelector('.fc-am');
  await pg2.click('.fc-am'); await pg2.waitForTimeout(400);
  const dep = await pg2.evaluate(id => ({ v: byId('tarefas', id).vencimento, a: addDias(spHoje(), 1) }), idT);
  ok(dep.v === dep.a, '#59 "Jogar para amanhã" move o vencimento para D+1 (' + antes + ' → ' + dep.v + ')');
  await pg2.click('.toast button'); await pg2.waitForTimeout(300);
  ok(await pg2.evaluate(([id, v]) => byId('tarefas', id).vencimento === v, [idT, antes]), '#59 Desfazer restaura a data');
  await pg2.click('.tr-rg[data-id="' + idT + '"]'); await pg2.waitForSelector('#fc-data');
  await pg2.fill('#fc-data', '2026-12-30'); await pg2.click('[data-act=fc-salvar]'); await pg2.waitForTimeout(300);
  ok(await pg2.evaluate(id => byId('tarefas', id).vencimento === '2026-12-30', idT), '#59 "Escolher data" move para a data escolhida');
  await pg2.click('[data-act=fc-todas-amanha]'); await pg2.waitForTimeout(400);
  ok(await pg2.evaluate(() => T('tarefas').filter(t => aberta(t) && t.vencimento && t.vencimento <= spHoje()).length === 0), '#59 "Tudo para amanhã" zera as pendências de hoje e atrasadas');
  ok(erros2.length === 0, 'sem erros de JavaScript no fechamento' + (erros2.length ? ': ' + erros2[0] : ''));

  // Metas: situação, edição sem perda e números vindos de Finanças
  {
    const ctxM = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR' });
    const pm = await ctxM.newPage(); const errosM = [];
    pm.on('pageerror', e => errosM.push(e.message));
    let modo = 'erro', nReq = 0;
    const L = (ano_mes, tipo, grupo_fluxo, categoria_app, total) => ({ ano_mes, tipo, grupo_fluxo, categoria_app, total });
    const CATS = [L('2026-08', 'despesa', 'operacional', 'Transporte', 700), L('2026-09', 'despesa', 'operacional', 'Transporte', 520), L('2026-09', 'despesa', 'operacional', 'Transporte', -20),
      L('2026-09', 'despesa', 'investimento', 'Transporte', 9999), L('2026-09', 'receita', 'operacional', 'Transporte', 8888), L('2026-10', 'despesa', 'operacional', 'Transporte', 90),
      L('2026-08', 'receita', 'operacional', 'Salário', 5000), L('2026-09', 'receita', 'operacional', 'Salário', 5000), L('2026-09', 'receita', 'investimento', 'Salário', 100), L('2025-12', 'receita', 'operacional', 'Salário', 7777),
      L('2026-08', 'despesa', 'operacional', 'Lazer', 300)];
    await pm.route(/^https?:\/\/(?!localhost)/, async r => {
      const u = new URL(r.request().url()), t = u.pathname.replace('/rest/v1/', '');
      const js = x => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(x) });
      if (!u.pathname.startsWith('/rest/v1/')) return r.abort();
      if (t === 'v_movimentacoes_categoria_mes') { nReq++; if (modo === 'erro') return r.abort(); if (modo === 'lento') await new Promise(k => setTimeout(k, 1200)); return js(modo === 'vazio' ? [] : CATS); }
      if (t === 'v_movimentacoes_mensal') return js([{ ano_mes: '2026-08', aportes_investimento: 1000 }, { ano_mes: '2026-09', aportes_investimento: 1500 }, { ano_mes: '2025-12', aportes_investimento: 4000 }]);
      if (t === 'movimentacoes') return js(modo === 'vazio' ? [] : [{ data: '2026-10-24' }]);
      return js([]);
    });
    await pm.clock.install({ time: new Date('2026-12-31T10:00:00-03:00') });
    await pm.addInitScript(fs.readFileSync(path.join(__dirname, 'mock.js'), 'utf8') + `;{const d={...window.__MOCK};
      const m=(id,o)=>({id,nome:'Meta '+id,valor_alvo:10,valor_atual:0,direcao:'aumentar',ano:2026,concluida:false,criado_em:'2026-01-05T00:00:00Z',...o});
      d.categorias_financeiras=[{id:'cf-t',nome:'Transporte',tipo:'saida'},{id:'cf-s',nome:'Salário',tipo:'entrada'}];
      d.metas=[m('livros',{vinculo_tipo:'livros',valor_alvo:12,unidade:'livros'}),
        m('gasto',{vinculo_tipo:'categoria_financeira',vinculo_id:'cf-t',direcao:'reduzir',valor_alvo:400,valor_inicial:800,unidade:'R$'}),
        m('salario',{vinculo_tipo:'categoria_financeira',vinculo_id:'cf-s',valor_alvo:20000,unidade:'R$'}),
        m('aportes',{vinculo_tipo:'aportes',valor_alvo:2000,unidade:'R$'}),
        m('manual',{objetivo_id:'o1',trimestres_chave:[1,4],valor_inicial:4,mentor:'Fulano',ano:2027,status:'ativa'}),
        m('fila',{status:'fila'}),m('encerrada',{status:'encerrada'}),m('antiga',{concluida:true})];
      d.objetivos=[{id:'o1',nome:'Objetivo',ano:2027,status:'ativo'}];d.meta_registros=[{id:'mr1',meta_id:'manual',data:'2026-12-30',valor:3}];
      localStorage.setItem('lifeos.dados',JSON.stringify(d));localStorage.setItem('lifeos.flags',JSON.stringify({onboarded:true,seeded:true}));}`);
    const logar = () => pm.evaluate(() => { LifeOSAuth.state.user = { id: 'u1', email: 'a@b.c' }; LifeOSAuth.state.session = { access_token: 'x' }; CFG.url = 'https://x.supabase.co'; CFG.key = 'k'; S.syncPausado = true; });
    const cartao = id => pm.evaluate(i => { const e = document.querySelector('#main [data-act=meta-edit][data-id="' + i + '"]'); return e ? e.closest('.card').textContent : ''; }, id);
    await pm.goto(BASE + '#/metas'); await pm.waitForTimeout(600);
    ok(/sem dados de Finanças/.test(await cartao('salario')) && nReq === 0, 'Metas: sem login não busca Finanças nem mostra zero');

    await logar(); await pm.evaluate(() => render()); await pm.waitForTimeout(500);
    ok(/não consegui carregar/.test(await cartao('gasto')) && !/batida/.test(await cartao('gasto')), 'Metas: falha de rede aparece no cartão, sem "batida"');
    for (let i = 0; i < 5; i++) await pm.evaluate(() => render());
    await pm.waitForTimeout(500);
    ok(nReq === 1, 'Metas: depois do erro não fica repetindo a consulta (' + nReq + ')');

    modo = 'lento'; await pm.click('[data-act=meta-fin-recarregar]'); await pm.waitForTimeout(200);
    ok(/carregando dados/.test(await cartao('gasto')) && nReq === 2, 'Metas: "Tentar de novo" busca de novo e mostra "carregando"');
    await pm.click('[data-act=meta-edit][data-id=manual]'); await pm.waitForSelector('#mt-nome'); await pm.fill('#mt-nome', 'Meta editada');
    await pm.clock.runFor(3000); await pm.waitForTimeout(1500);
    ok(await pm.$eval('#mt-nome', e => e.value) === 'Meta editada' && /carregando dados/.test(await cartao('gasto')), 'Metas: com um formulário aberto a tela não é redesenhada');
    await pm.click('[data-act=m-close]'); await pm.clock.runFor(2500); await pm.waitForTimeout(300);
    const g = await cartao('gasto'), sl = await cartao('salario'), ap = await cartao('aportes');
    ok(/500 \/ 400/.test(g) && /setembro 2026, último mês completo/.test(g), 'Metas: reduzir usa o último mês completo, com estorno e sem investimento');
    ok(/75%/.test(g) && /precisa reduzir 100 R\$ por mês/.test(g), 'Metas: a barra parte do valor inicial e o ritmo de reduzir é claro');
    ok(/10\.100 \/ 20\.000/.test(sl) && /dados até 24\/10\/2026/.test(sl), 'Metas: aumentar soma o ano e mostra até quando vão os dados');
    ok(/2\.500 \/ 2\.000/.test(ap) && /batida/.test(ap), 'Metas: vínculo com aportes soma os aportes do ano');
    ok(nReq === 2, 'Metas: consulta de Finanças feita uma vez só');
    ok(/acima do teto/.test(g) && !/no caminho/.test(g), 'Metas: gasto acima do alvo mostra "acima do teto", não "no caminho"');
    // cartões avulsos, sem entrar na lista da tela
    const avulsa = (meta, cat) => pm.evaluate(([m, k]) => { if (k) S.data.categorias_financeiras.push({ id: 'cf-av', tipo: 'saida', ...k });
      const d = document.createElement('div'); d.innerHTML = metaCardHTML({ id: 'av', nome: 'Avulsa', valor_alvo: 400, valor_inicial: 800, direcao: 'reduzir', ano: 2026, unidade: 'R$', vinculo_tipo: 'categoria_financeira', vinculo_id: 'cf-av', ...m });
      S.data.categorias_financeiras = S.data.categorias_financeiras.filter(c => c.id !== 'cf-av'); return d.textContent; }, [meta, cat]);
    const semUso = await avulsa({}, { nome: 'Categoria nova' }), semUso2 = await avulsa({ direcao: 'aumentar', valor_inicial: 0 }, { nome: 'Categoria nova' });
    ok([semUso, semUso2].every(x => /nenhuma movimentação com esta categoria/.test(x) && /—/.test(x) && !/batida|0%/.test(x)), 'Metas: categoria sem nenhuma movimentação não vira zero nem batida');
    ok(/500 \/ 400/.test(await avulsa({}, { nome: ' TRANSPORTE ' })), 'Metas: o nome da categoria casa sem diferenciar maiúsculas, acentos e espaços');
    const lazer = await avulsa({}, { nome: 'Lazer' });
    ok(/0 \/ 400/.test(lazer) && /batida/.test(lazer), 'Metas: categoria que existe e não teve gasto no mês vale zero');
    const semAporte = await pm.evaluate(() => { const a = MOV.metas.aportes; MOV.metas.aportes = {}; const d = document.createElement('div'); d.innerHTML = metaCardHTML(byId('metas', 'aportes')); MOV.metas.aportes = a; return d.textContent; });
    ok(/nenhum aporte encontrado/.test(semAporte) && /—/.test(semAporte), 'Metas: aportes sem nenhum mês não vira zero');
    const semIni = await avulsa({ vinculo_tipo: null, valor_inicial: 0, meta: 1, valor_alvo: 80 }), semIniFin = await avulsa({ valor_inicial: 0 }, { nome: 'Transporte' }), semIniBatida = await avulsa({ valor_inicial: 0, valor_alvo: 600 }, { nome: 'Transporte' });
    ok([semIni, semIniFin].every(x => /sem ponto de partida/.test(x) && /—/.test(x) && !/0%/.test(x)), 'Metas: reduzir sem valor inicial mostra "sem ponto de partida", não 0%');
    ok(/100%/.test(semIniBatida) && /batida/.test(semIniBatida) && !/sem ponto de partida/.test(semIniBatida), 'Metas: reduzir sem valor inicial, mas já no alvo, continua batida');
    const frentes = await pm.evaluate(() => { byId('projetos', 'f-tip').status = 'arquivado'; const x = document.createElement('i'); x.dataset.id = 'p-pitch'; Actions['proj-edit'](x);
      const e = document.querySelector('.box [name=pai_id]'), r = { v: e.value, t: e.selectedOptions[0].textContent }; closeModal();
      x.dataset.id = 'p-conv'; Actions['proj-edit'](x); r.outro = [...document.querySelectorAll('.box [name=pai_id] option')].some(o => o.value === 'f-tip'); closeModal(); byId('projetos', 'f-tip').status = 'ativo'; return r; });
    ok(frentes.v === 'f-tip' && frentes.t === 'Tipolis (arquivada)' && !frentes.outro, 'Projeto: editar mantém a frente atual mesmo arquivada, só nele (' + frentes.t + ')');
    await pm.waitForTimeout(200);

    const at = await pm.evaluate(() => ({ soltas: [...document.querySelectorAll('#main [data-act=meta-edit]')].filter(e => !e.closest('details')).map(e => e.dataset.id), grupos: [...document.querySelectorAll('#main details summary')].map(e => e.textContent.trim()) }));
    ok(at.soltas.join() === 'livros,gasto,salario,aportes,manual' && at.grupos.join() === 'Na fila (1),Concluídas (1),Encerradas (1)', 'Metas: fila e encerrada saem das ativas mas continuam na tela (' + at.grupos.join() + ')');

    await pm.click('[data-act=meta-edit][data-id=manual]'); await pm.waitForSelector('#mt-nome');
    ok(await pm.$$eval('#mt-vinc option', e => e.some(o => o.value === 'aportes') && e.every(o => !/[\u2190-\u2BFF\u{1F000}-\u{1FFFF}]/u.test(o.textContent))), 'Metas: opções de vínculo só com texto, incluindo aportes');
    await pm.fill('#mt-alvo', '4'); await pm.click('[data-act=meta-save]'); await pm.waitForTimeout(100);
    ok(await pm.$('#mt-nome') !== null && await pm.evaluate(() => byId('metas', 'manual').valor_alvo) === 10, 'Metas: alvo igual ao valor inicial é recusado');
    await pm.fill('#mt-alvo', '20'); await pm.click('[data-act=meta-save]'); await pm.waitForTimeout(200);
    const ed = await pm.evaluate(() => byId('metas', 'manual'));
    ok(ed.valor_alvo === 20 && ed.objetivo_id === 'o1' && ed.trimestres_chave.join() === '1,4' && ed.valor_inicial === 4 && ed.mentor === 'Fulano' && ed.criado_em === '2026-01-05T00:00:00Z' && ed.status === 'ativa', 'Metas: editar preserva objetivo, trimestres, valor inicial, mentor e criação');
    const marcar = async (id, v) => { await pm.evaluate(i => metaModal(byId('metas', i)), id); await pm.waitForSelector('#mt-conc'); await pm.setChecked('#mt-conc', v); await pm.click('[data-act=meta-save]'); await pm.waitForTimeout(150); return pm.evaluate(i => byId('metas', i).status + ' ' + byId('metas', i).concluida, id); };
    ok(await marcar('manual', true) === 'batida true' && await marcar('manual', false) === 'ativa false' && await marcar('fila', false) === 'fila false' && await marcar('encerrada', false) === 'encerrada false', 'Metas: marcar e desmarcar concluída muda o status; fila e encerrada são mantidas');

    await pm.evaluate(() => $$('#main details').forEach(d => d.open = true));
    for (const w of [360, 390, 430]) for (const rota of ['metas', 'metas/ano/2026']) {
      await pm.setViewportSize({ width: w, height: 844 }); await pm.evaluate(r => nav(r), rota); await pm.waitForTimeout(200);
      await pm.evaluate(() => $$('#main details').forEach(d => d.open = true));
      ok(await pm.evaluate(() => Math.max(document.documentElement.scrollWidth, document.querySelector('#main').scrollWidth) <= innerWidth), 'Metas: ' + rota + ' sem rolagem horizontal em ' + w + 'px');
    }
    ok(!(await pm.evaluate(() => /[\u2190-\u21FF\u2300-\u23FF\u25A0-\u27BF\u2B00-\u2BFF\u{1F000}-\u{1FFFF}]/u.test(document.querySelector('#main').innerText))), 'Metas: sem emoji nem glifo na tela');

    modo = 'vazio'; await pm.evaluate(() => { movInvalidarResumo('2026-12'); render(); }); await pm.waitForTimeout(500);
    ok(/sem dados de Finanças/.test(await cartao('gasto')) && !/batida/.test(await cartao('gasto')), 'Metas: Finanças vazia não vira zero nem batida; recarregar Finanças descarta o que estava guardado');
    for (const r of ['dashboard', 'revisao/semanal', 'retro', 'financas/investimentos']) { await pm.evaluate(x => nav(x), r); await pm.waitForTimeout(200); }
    ok(errosM.length === 0, 'Metas: sem erros de JavaScript' + (errosM.length ? ': ' + errosM[0] : ''));
    await ctxM.close();
  }

  // PR D — #60 Geral unificado + #61 Backlog
  await pg.goto(BASE + '#/tarefas/v/inbox'); await pg.reload(); await pg.waitForTimeout(700);
  ok(await pg.evaluate(() => location.hash) === '#/geral/v/inbox' && await pg.$('.tar-aside') !== null, '#60 #/tarefas/... redireciona para #/geral/... e mostra a vista antiga');
  const menu = await pg.$$eval('#sidebar .navit .nl', e => e.map(x => x.textContent.trim()));
  ok(!menu.includes('Editar tarefas') && menu.includes('Geral'), '#60 "Editar tarefas" saiu do menu (' + menu.slice(0, 5).join(',') + '…)');
  for (const v of ['v/hoje', 'v/semana', 'projeto/f-tip', 'etiqueta/triagem']) {
    await ir('geral/' + v);
    ok(await pg.$('#tar-conteudo') !== null && !(await pg.$eval('#tar-conteudo', e => e.textContent)).includes('undefined'), '#60 vista legada geral/' + v + ' abre');
  }
  await ir('geral/c');
  ok(await pg.$('select[data-k=periodo]') !== null && await pg.$('.cc-d .day-head') !== null, '#60 Concluídas com filtro de período, agrupadas por dia');
  const nTudo = await pg.$$eval('.cc-d .tr', e => e.length);
  await pg.selectOption('select[data-k=periodo]', 'hoje'); await pg.waitForTimeout(300);
  const nHoje = await pg.$$eval('.cc-d .tr', e => e.length);
  ok(nHoje >= 1 && nHoje <= nTudo, '#60 período "Hoje" filtra as concluídas (' + nHoje + ' de ' + nTudo + ')');
  await pg.selectOption('select[data-k=periodo]', 'custom'); await pg.waitForTimeout(200);
  await pg.fill('input[data-chg=g-de]', '2030-01-01'); await pg.dispatchEvent('input[data-chg=g-de]', 'change'); await pg.waitForTimeout(300);
  ok((await pg.$$eval('.cc-d .tr', e => e.length)) === 0, '#60 intervalo personalizado sem resultados esvazia a lista');

  await ir('geral/b');
  const nBk = await pg.evaluate(() => T('tarefas').filter(ehBacklog).length);
  ok(/Backlog\s*·\s*\d+/.test(await pg.$eval('.bk-t', e => e.textContent)) && +(await pg.$eval('.bk-n', e => e.textContent)) === nBk, '#61 título "Backlog · N" com o contador (' + nBk + ')');
  ok(await pg.$('.bk-av[role=status]') !== null, '#61 aviso de pendência');
  ok(await pg.$$eval('.bk-n', e => /\b(ok|acc|warn|err)\b/.test(e[0].className)), '#61 contador com cor por faixa');
  ok(await pg.$$eval('#g-corpo .grp-h', e => e.length) >= 1 && await pg.$('#g-corpo .tr .cm') !== null, '#61 agrupado por projeto e com chips');
  const semProj = await pg.evaluate(() => T('tarefas').filter(t => ehBacklog(t) && !t.projeto_id).length);
  if (semProj) {
    await pg.click('[data-act=bk-sem]'); await pg.waitForTimeout(300);
    ok(await pg.$$eval('#g-corpo .tr', e => e.length) === semProj, '#61 "Direcionar" filtra os sem projeto (' + semProj + ')');
    const idB = await pg.$eval('#g-corpo [data-act=bk-dir]', e => e.dataset.id);
    await pg.click('#g-corpo [data-act=bk-dir]'); await pg.waitForSelector('#bk-proj');
    await pg.selectOption('#bk-proj', 'f-tip'); await pg.click('[data-act=bk-salvar]'); await pg.waitForTimeout(400);
    ok(await pg.evaluate(id => byId('tarefas', id).projeto_id === 'f-tip', idB), '#61 direcionar grava o projeto');
  }
  if (await pg.$('[data-act=bk-sem][aria-pressed=true]')) { await pg.click('[data-act=bk-sem]'); await pg.waitForTimeout(200); }
  await pg.click('[data-act=bk-ideias]'); await pg.waitForTimeout(300);
  ok(await pg.$$eval('#g-corpo .tr', e => e.length) === await pg.evaluate(() => T('tarefas').filter(t => ehBacklog(t) && ehIdeia(t)).length), '#61 "Ideias" virou filtro');

  // PR E — #62 recorrência
  await ir('hoje');
  const nl = await pg.evaluate(() => { const r = parseNL('Entregar weekly report da Tipolis toda terça 10h #tipolis p2'); return { rec: r.recorrencia, hora: r.hora, venc: r.vencimento, tit: r.titulo, dow: pDate(r.vencimento).getDay() }; });
  ok(JSON.stringify(nl.rec) === '{"tipo":"semanal","dias":[2]}' && nl.hora === '10:00' && nl.dow === 2, '#62 quick-add entende "toda terça 10h" (' + nl.venc + ')');
  ok(!/toda|terça|10h/i.test(nl.tit), '#62 o texto da recorrência sai do título ("' + nl.tit + '")');
  const nl2 = await pg.evaluate(() => [parseNL('Regar plantas dia sim dia não').recorrencia, parseNL('Fechar caixa último dia útil').recorrencia, parseNL('Reunião primeira segunda do mês').recorrencia]);
  ok(JSON.stringify(nl2) === '[{"tipo":"intervalo","intervalo":2},{"tipo":"mensal","dia":"ultimo_util"},{"tipo":"mensal","semana":{"n":1,"dow":1}}]', '#62 quick-add: dia sim/dia não, último dia útil, 1ª segunda');
  const idR = await pg.evaluate(() => dbUpsert('tarefas', { titulo: 'Weekly de teste', projeto_id: 'f-tip', area_id: 'x', prioridade: 2, vencimento: addDias(spHoje(), 1), hora: '10:00:00', estimativa_min: null, recorrencia: { tipo: 'semanal', dias: [2] }, tipo_acao: 'enviar', etiquetas: ['teste'], subtarefas: [] }).id);
  await pg.evaluate(id => concluirTarefa(id), idR); await pg.waitForTimeout(300);
  const seg = await pg.evaluate(id => { const a = byId('tarefas', id); const b = T('tarefas').find(x => x.titulo === 'Weekly de teste' && !x.concluida); return { feita: a.concluida, venc: b && b.vencimento, hora: b && b.hora, proj: b && b.projeto_id, rec: b && b.recorrencia, tipo: b && b.tipo_acao, etq: b && b.etiquetas, base: addDias(spHoje(), 1) }; }, idR);
  ok(seg.feita && seg.venc === (await pg.evaluate(b => addDias(b, 7), seg.base)), '#62 concluir cria a próxima terça (+7 dias): ' + seg.venc);
  ok(seg.hora === '10:00:00' && seg.proj === 'f-tip' && seg.tipo === 'enviar' && JSON.stringify(seg.rec) === '{"tipo":"semanal","dias":[2]}' && seg.etq[0] === 'teste', '#62 a nova ocorrência herda hora limite, frente, ação, etiquetas e regra');
  const idN = await pg.evaluate(() => T('tarefas').find(x => x.titulo === 'Weekly de teste' && !x.concluida).id);
  await pg.evaluate(id => abrirTarefa(id), idN); await pg.waitForSelector('#td-rec');
  ok(/terça/.test(await pg.$eval('#td-rec-prev', e => e.textContent)), '#62 editor mostra a prévia das próximas datas');
  await pg.selectOption('#td-rec', 'mensal'); await pg.selectOption('#td-rec-modo', 'ultimo_util'); await pg.waitForTimeout(200);
  ok(/último dia útil/.test(await pg.$eval('#td-rec-prev', e => e.textContent)), '#62 editor: mensal › último dia útil atualiza a prévia');
  await pg.fill('#td-rec-ate', '2027-06-30'); await pg.dispatchEvent('#td-rec-ate', 'change'); await pg.waitForTimeout(150);
  await pg.click('[data-act=td-save]'); await pg.waitForTimeout(300);
  ok(await pg.evaluate(id => { const r = byId('tarefas', id).recorrencia; return r.tipo === 'mensal' && r.dia === 'ultimo_util' && r.ate === '2027-06-30'; }, idN), '#62 salvar grava tipo, dia e data final');
  await pg.evaluate(id => abrirTarefa(id), idN); await pg.waitForSelector('[data-act=td-rec-pular]');
  const antesP = await pg.evaluate(id => byId('tarefas', id).vencimento, idN);
  await pg.click('[data-act=td-rec-pular]'); await pg.waitForTimeout(300);
  ok(await pg.evaluate(([id, a]) => byId('tarefas', id).vencimento > a && !byId('tarefas', id).concluida, [idN, antesP]), '#62 "Pular esta" avança a data sem concluir');
  await pg.evaluate(id => abrirTarefa(id), idN); await pg.waitForSelector('[data-act=td-rec-parar]');
  await pg.click('[data-act=td-rec-parar]'); await pg.waitForTimeout(300);
  ok(await pg.evaluate(id => byId('tarefas', id).recorrencia === null, idN), '#62 "Parar de repetir" encerra a série');
  const fimSerie = await pg.evaluate(() => { const t = dbUpsert('tarefas', { titulo: 'Série curta', vencimento: spHoje(), recorrencia: { tipo: 'diaria', ate: spHoje() }, subtarefas: [], etiquetas: [] }); concluirTarefa(t.id); return T('tarefas').filter(x => x.titulo === 'Série curta').length; });
  ok(fimSerie === 1, '#62 série com data final não gera ocorrência depois dela');

  // PR F — #64 Foco: Pomodoro geral + Spotify
  await ir('geral');
  ok(await pg.$('.foco-card') !== null, '#64 card Foco no topo do Geral');
  const sp = await pg.$eval('.foco-card a.btn', e => e.getAttribute('href'));
  ok(sp === 'https://open.spotify.com/playlist/0vvXsWCC9xrXsKd4FyS8kM', '#64 "Abrir lo-fi" aponta para a playlist padrão');
  ok(await pg.$eval('.foco-sp', e => e.getAttribute('src') === 'https://open.spotify.com/embed/playlist/0vvXsWCC9xrXsKd4FyS8kM' && e.getAttribute('allow') === 'encrypted-media' && e.getAttribute('loading') === 'lazy'), '#64 player embutido com a playlist');
  ok(await pg.evaluate(() => Number(getCfg('pomo_foco', 15)) === 15 && Number(getCfg('pomo_pausa', 5)) === 5), '#64 padrão 15/5');
  await pg.evaluate(() => setCfg('foco_playlist_url', 'https://evil.example.com/x')); await ir('geral');
  ok((await pg.$eval('.foco-card a.btn', e => e.getAttribute('href'))).startsWith('https://open.spotify.com/'), '#64 URL fora do Spotify é ignorada');
  await pg.click('[data-act=foco-iniciar]'); await pg.waitForTimeout(300);
  ok(await pg.evaluate(() => TIMER && TIMER.modo === 'pomo' && !TIMER.tarefa_id && TIMER.alvoFoco === 15 && TIMER.alvoPausa === 5), '#64 iniciar foco liga o Pomodoro geral, sem tarefa');
  ok(await pg.$('#timerpill .pill') !== null, '#64 pílula do timer visível');
  const dois = await pg.evaluate(() => { const ts = T('tarefas').filter(t => aberta(t) && !t.recorrencia).slice(0, 2); ts.forEach(t => concluirTarefa(t.id)); return ts.length; });
  ok(dois === 2 && await pg.evaluate(() => pomoConcluidas().length) === 2, '#64 duas tarefas concluídas no mesmo ciclo são registradas');
  ok(/2 feitas/.test(await pg.$eval('#timerpill', e => e.textContent)), '#64 pílula mostra "2 feitas"');
  await pg.reload(); await pg.waitForTimeout(600);
  ok(await pg.$('#timerpill .pill') !== null && await pg.evaluate(() => pomoConcluidas().length) === 2, '#64 pílula e ciclo persistem ao recarregar');
  await pg.evaluate(() => { TIMER = null; timerSalvar(); renderTimerPill(); });

  // Fase 1 — planejar o dia, avisos, segunda-feira certa, desfazer meta e projeto com fim (celular)
  const MOCK = fs.readFileSync(path.join(__dirname, 'mock.js'), 'utf8') + `;const d={};for(const k of Object.keys(window.__MOCK))d[k]=window.__MOCK[k];if(!localStorage.getItem('lifeos.dados'))localStorage.setItem('lifeos.dados',JSON.stringify(d));localStorage.setItem('lifeos.flags',JSON.stringify({onboarded:true,seeded:true}));`;
  const GLIFO = '[\\u2190-\\u21ff\\u2300-\\u23ff\\u25a0-\\u27bf\\u2b00-\\u2bff\\u{1F000}-\\u{1FFFF}]';
  const errosM = [];
  async function celular(quando) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR' });
    const p = await c.newPage(); p.on('pageerror', e => { if (!/Access is denied/.test(e.message)) errosM.push(e.message); });
    await p.route(/^https?:\/\/(?!localhost)/, r => r.abort());
    if (quando) await p.clock.install({ time: new Date(quando) });
    await p.addInitScript(MOCK); await p.goto(BASE + '#/hoje'); await p.waitForTimeout(700); return p;
  }
  const foto = async (p, nome) => { if (process.env.FOTOS) await p.screenshot({ path: path.join(process.env.FOTOS, nome + '.png') }); };
  // em 360/390/430: sem rolagem horizontal, sem glifo e com alvos de 44px dentro de `raiz`
  async function confere(p, raiz, nome) {
    const ruins = [];
    for (const width of [360, 390, 430]) {
      await p.setViewportSize({ width, height: 844 }); await p.waitForTimeout(150);
      ruins.push(...await p.evaluate(([raiz, w, gl]) => {
        const out = [], R = document.querySelector(raiz); if (!R) return ['sem ' + raiz];
        if (document.documentElement.scrollWidth > w || R.scrollWidth > R.clientWidth + 1) out.push(w + ': rolagem horizontal');
        if (new RegExp(gl, 'u').test(R.innerText)) out.push(w + ': glifo');
        for (const e of R.querySelectorAll('button:not(.anel):not(.check),[data-act=plan-atr-tog],select,input,.banner')) { const r = e.getBoundingClientRect(); if (!r.width || e.closest('.tr')) continue;
          if (r.height < 43.5 || r.width < 43.5) out.push(w + ': alvo ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' ' + (e.dataset.act || e.name || e.className));
          if (r.right > w + 1 || r.left < -1) out.push(w + ': fora da tela ' + (e.dataset.act || e.name)); }
        return out; }, [raiz, width, GLIFO]));
    }
    await p.setViewportSize({ width: 390, height: 844 });
    ok(!ruins.length, 'F1 ' + nome + ': 360/390/430 sem rolagem, sem glifo, alvos de 44px' + (ruins.length ? ' — ' + [...new Set(ruins)].slice(0, 4).join('; ') : ''));
  }
  let m = await celular('2026-12-14T10:00:00-03:00'); // segunda-feira: o aviso do fechamento depende do dia e da hora
  ok(/Planejar o dia/.test(await m.$eval('[data-act=ritual-planejar]', e => e.textContent)) && await m.$('[data-act=ritual-encerrar]') === null, 'F1 Principal tem "Planejar o dia" e não tem "Encerrar o dia"');
  ok(await m.$eval('.banner[data-r="revisao/semanal"]', e => e.tagName === 'BUTTON'), 'F1 aviso da revisão semanal voltou, como botão');
  await m.evaluate(() => { HojeExtras.alertas.unshift(() => { throw new Error('x'); }); dbUpsert('lancamentos_financeiros', { tipo: 'saida', valor: 10, data: spHoje(), pago: false }); window._lim = finLimitesStatusMes; finLimitesStatusMes = () => ({ estourou: [1, 2], perto: [1] }); MOV.status[mesDe(hoje())] = 'ok';
    LifeOSAuth.state = { ready: true, user: null }; CFG.url = 'https://x.supabase.co'; CFG.key = 'k'; S.queue = []; render(); });
  const avs = await m.$$eval('.banner', e => e.map(x => x.textContent.trim()));
  ok(avs.length === 3 && avs.some(a => /2 categorias estouraram o limite · .*1 perto do limite/.test(a)) && avs.some(a => /entrar com o Google/.test(a)) && !avs.some(a => /vencendo/.test(a)), 'F1 avisos: limites, revisão e login aparecem; contas vencendo não; aviso com erro não derruba os outros (' + avs.length + ')');
  await confere(m, '#main', 'Principal'); await foto(m, 'principal');
  await m.click('.banner[data-r="revisao/semanal"]'); await m.waitForTimeout(300);
  ok(/Fechamento da semana/.test(await m.$eval('#main h1', e => e.textContent)), 'F1 o aviso abre o fechamento da semana, não a revisão das 22h');
  await m.evaluate(() => { HojeExtras.alertas.shift(); finLimitesStatusMes = window._lim; CFG.url = ''; CFG.key = ''; nav('hoje'); }); await m.waitForTimeout(300);
  await m.tap('[data-act=ritual-planejar]'); await m.waitForSelector('[data-act=plan-atr-tog]');
  await confere(m, '#overlays .box', 'planejar 1/2'); await foto(m, 'planejar-1');
  const idA = await m.$eval('[data-act=plan-atr-tog]', e => e.dataset.id);
  await m.tap('[data-act=plan-atr-tog]'); await m.tap('[data-act=plan-atr-ok]'); await m.waitForSelector('[data-act=plan-concluir]');
  ok(await m.$('#plan-box .banner .fa-alarm-clock') !== null && /entra no dia/.test(await m.$eval('#plan-box .banner', e => e.textContent)), 'F1 planejar 2/2 usa ícone Font Awesome no aviso das atrasadas');
  await confere(m, '#overlays .box', 'planejar 2/2'); await foto(m, 'planejar-2');
  await m.tap('[data-act=plan-concluir]'); await m.waitForTimeout(300);
  ok(await m.evaluate(id => byId('dias', spHoje()).planejado === true && byId('tarefas', id).vencimento === spHoje(), idA) && /Dia planejado/.test(await m.$eval('[data-act=ritual-planejar]', e => e.textContent)), 'F1 planejar grava o dia, traz a atrasada escolhida e o botão vira "Dia planejado"');

  // projeto com fim dentro da frente Nobi, pelo celular
  await m.tap('#tabbar [data-r=geral]'); await m.waitForSelector('.pg-h [data-act=proj-add]');
  await confere(m, '#main .pg-h', 'cabeçalho do Geral'); await foto(m, 'geral');
  await m.selectOption('[data-chg=g-sel-m]', 'f:f-nobi'); await m.waitForTimeout(300);
  await confere(m, '#main .g-main', 'pasta da frente');
  await m.tap('.pg-h [data-act=proj-add]'); await m.waitForSelector('[name=pai_id]');
  const visivel = k => m.$eval('[name=' + k + ']', e => e.getClientRects().length > 0);
  ok(await m.$eval('[name=tipo]', e => e.value) === 'projeto' && await m.$eval('[name=pai_id]', e => e.value) === 'f-nobi' && await visivel('pai_id') && !(await visivel('area_id')), 'F1 "Novo projeto" com a frente aberta já vem dentro dela e não pede área');
  await m.fill('[name=nome]', 'Site novo da Nobi'); await m.tap('.box button[type=submit]'); await m.waitForTimeout(200);
  ok(await m.$('[name=nome]') !== null && !(await m.evaluate(() => T('projetos').some(p => p.nome === 'Site novo da Nobi'))), 'F1 projeto com fim exige prazo');
  await m.selectOption('[name=pai_id]', ''); await m.fill('[name=prazo]', '2027-03-31'); await m.tap('.box button[type=submit]'); await m.waitForTimeout(200);
  ok(await m.$('[name=nome]') !== null && !(await m.evaluate(() => T('projetos').some(p => p.nome === 'Site novo da Nobi'))), 'F1 projeto com fim exige frente');
  await m.selectOption('[name=pai_id]', 'f-nobi'); await m.waitForTimeout(1000);
  await confere(m, '#overlays .box', 'formulário de projeto'); await foto(m, 'projeto-form');
  await m.tap('.box button[type=submit]'); await m.waitForTimeout(400);
  const np = await m.evaluate(() => { const p = T('projetos').find(p => p.nome === 'Site novo da Nobi'); return p && { id: p.id, tipo: p.tipo, pai: p.pai_id, area: p.area_id, prazo: p.prazo }; });
  ok(np && np.tipo === 'projeto' && np.pai === 'f-nobi' && np.area === 'a-trab' && np.prazo === '2027-03-31', 'F1 projeto criado dentro da Nobi pelo celular, com a área da frente e o prazo');
  ok(await m.evaluate(() => location.hash) === '#/geral/projeto/' + np.id && /Site novo da Nobi/.test(await m.$eval('#main .h1', e => e.textContent)) && await m.$('#main [data-act=proj-edit]') !== null, 'F1 depois de salvar abre a página do projeto, com o botão de editar');
  await m.goBack(); await m.waitForTimeout(300);
  ok(await m.evaluate(() => location.hash) === '#/geral', 'F1 Voltar do celular sai da página do projeto para o Geral');
  await m.goForward(); await m.waitForTimeout(300);
  await confere(m, '#main', 'página do projeto'); await foto(m, 'projeto-pagina');
  await m.evaluate(() => nav('geral')); await m.waitForTimeout(300);
  ok(await m.$('[data-chg=g-sel-m] option[value="p:' + np.id + '"]') !== null, 'F1 o projeto aparece no seletor de pastas dentro da frente');
  // editar
  const abreEdit = async id => { await m.evaluate(id => { const x = document.createElement('i'); x.dataset.id = id; Actions['proj-edit'](x); }, id); await m.waitForSelector('[name=tipo]'); };
  await m.evaluate(() => dbUpsert('projetos', { id: 'f-arq', nome: 'Arquivada', tipo: 'frente', area_id: 'a-trab', status: 'arquivado' }));
  await abreEdit('f-nobi');
  ok(!(await visivel('pai_id')) && await visivel('area_id'), 'F1 frente pede área e não mostra frente de origem');
  await m.selectOption('[name=tipo]', 'projeto');
  const ops = await m.$$eval('[name=pai_id] option', e => e.map(x => x.value));
  ok(ops.includes('f-tip') && !ops.includes('f-nobi') && !ops.includes('f-arq') && !ops.includes('p-pitch'), 'F1 origem só lista frentes não arquivadas e nunca o próprio projeto');
  await m.selectOption('[name=pai_id]', 'f-tip'); await m.fill('[name=prazo]', '2027-01-31'); await m.tap('.box button[type=submit]'); await m.waitForTimeout(200);
  ok(await m.evaluate(() => byId('projetos', 'f-nobi').tipo) === 'frente' && /tem 1 projeto dentro/.test(await m.$eval('#toasts', e => e.textContent)), 'F1 frente com projeto dentro não vira projeto com fim, e avisa');
  await m.selectOption('[name=tipo]', 'frente'); await m.selectOption('[name=area_id]', 'a-fin'); await m.tap('.box button[type=submit]'); await m.waitForTimeout(200);
  ok(await m.evaluate(id => byId('projetos', 'f-nobi').area_id === 'a-fin' && byId('projetos', 'f-nobi').pai_id === null && byId('projetos', id).area_id === 'a-fin', np.id), 'F1 mudar a área da frente leva os projetos de dentro');
  await abreEdit('f-nobi'); await m.evaluate(() => { gFiltro().sel = 'f:f-nobi'; }); await m.tap('[data-act=em-del]'); await m.tap('[data-act=m-yes]'); await m.waitForTimeout(400);
  ok(await m.evaluate(id => !byId('projetos', 'f-nobi') && byId('projetos', id).pai_id === null && byId('projetos', id).tipo === 'projeto', np.id) && await m.$('[data-chg=g-sel-m] option[value="f:' + np.id + '"]') !== null, 'F1 excluir a frente solta os projetos de dentro, que continuam visíveis no Geral');
  // a partir do campo de tarefa
  await m.evaluate(() => { nav('hoje'); Actions['qa-tarefa'](); }); await m.waitForSelector('.box .qa-inp');
  await m.fill('.box .qa-inp', 'Escolher fornecedor #reforma'); await m.tap('[data-act=qa-sub-modal]'); await m.tap('[data-act=qa-criaproj]'); await m.waitForSelector('[name=tipo]');
  await m.selectOption('[name=tipo]', 'projeto'); await m.selectOption('[name=pai_id]', 'f-casa'); await m.fill('[name=prazo]', '2027-02-10'); await m.tap('.box button[type=submit]'); await m.waitForTimeout(400);
  ok(await m.evaluate(() => { const p = T('projetos').find(x => x.nome === 'Reforma'), t = T('tarefas').find(x => /fornecedor/.test(x.titulo)); return p && p.pai_id === 'f-casa' && p.area_id === 'a-pes' && t && t.projeto_id === p.id; }), 'F1 criar projeto com fim a partir do campo de tarefa');

  // desfazer exclusão de meta
  await m.evaluate(() => { dbUpsert('metas', { id: 'mt', nome: 'Meta teste', valor_alvo: 10, valor_atual: 0, vinculo_tipo: 'manual', direcao: 'aumentar' }); dbUpsert('meta_registros', { id: 'mr1', meta_id: 'mt', data: spHoje(), valor: 3 }); dbUpsert('meta_registros', { id: 'mr2', meta_id: 'mt', data: spHoje(), valor: 4 });
    const x = document.createElement('i'); x.dataset.id = 'mt'; Actions['meta-del'](x); });
  ok(await m.evaluate(() => !byId('metas', 'mt') && !T('meta_registros').length), 'F1 excluir a meta apaga os registros');
  await m.evaluate(() => [...document.querySelectorAll('.toast button')].pop().click());
  ok(await m.evaluate(() => !!byId('metas', 'mt') && T('meta_registros').map(r => r.id + r.valor).sort().join() === 'mr13,mr24'), 'F1 desfazer recria a meta e os registros com os mesmos ids e valores');
  await m.context().close();

  // prioridades da semana: 12/12/2026 é sábado; segunda = 14/12
  for (const [q, esp, txt] of [['2026-12-12', '2026-12-14', 'segunda'], ['2026-12-13', '2026-12-14', 'segunda'], ['2026-12-14', '2026-12-14', 'segunda'], ['2026-12-16', '2026-12-16', 'hoje']]) {
    m = await celular(q + 'T10:00:00-03:00');
    await m.evaluate(() => nav('revisao/semanal')); await m.tap('.fs-ps [data-p="3"]'); await m.waitForSelector('#fs-novo');
    await m.fill('#fs-novo', 'Prioridade A'); await m.tap('[data-sub=fs-foco-novo] button'); await m.waitForSelector('[data-act=fs-foco-tirar]');
    const pass = await m.$eval('#main', e => e.textContent);
    await m.tap('[data-act=fs-concluir]'); await m.waitForTimeout(300);
    const { vencimento: v, prioridade: pr } = await m.evaluate(() => T('tarefas').find(t => t.titulo === 'Prioridade A')), tt = await m.$eval('#toasts', e => e.textContent);
    ok(v === esp && pr === 2 && tt.includes(txt) && pass.includes(txt), 'F1 fechamento em ' + q + ': foco P2 vence em ' + v + ' (' + txt + ')');
    await m.context().close();
  }
  ok(errosM.length === 0, 'F1 sem erros de JavaScript no celular' + (errosM.length ? ': ' + errosM[0] : ''));

  // sem emoji / glifo na tela
  const gl = await pg.evaluate(() => /[←-⇿⌀-⏿■-➿⬀-⯿\u{1F000}-\u{1FFFF}]/u.test(document.body.innerText));
  ok(!gl, 'sem emoji ou glifo Unicode na tela');
  ok(erros.length === 0, 'sem erros de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await b.close(); console.log(falhas ? '\n' + falhas + ' falha(s)' : '\nTodos os testes passaram'); process.exit(falhas ? 1 : 0);
})();
