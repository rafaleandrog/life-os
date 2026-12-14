/* Testes de interface com dados simulados. Uso: servidor estático em :8765 e
   NODE_PATH=$(npm root -g) node tests/ui.test.js */
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const BASE = process.env.URL || 'http://localhost:8765/';
let falhas = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FALHA ') + m); if (!c) falhas++; };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR' });
  const pg = await ctx.newPage(); const erros = [];
  pg.on('pageerror', e => erros.push(e.message));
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

  // sem emoji / glifo na tela
  const gl = await pg.evaluate(() => /[←-⇿⌀-⏿■-➿⬀-⯿\u{1F000}-\u{1FFFF}]/u.test(document.body.innerText));
  ok(!gl, 'sem emoji ou glifo Unicode na tela');
  ok(erros.length === 0, 'sem erros de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await b.close(); console.log(falhas ? '\n' + falhas + ' falha(s)' : '\nTodos os testes passaram'); process.exit(falhas ? 1 : 0);
})();
