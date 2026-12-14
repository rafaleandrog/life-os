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

  // sem emoji / glifo na tela
  const gl = await pg.evaluate(() => /[←-⇿⌀-⏿■-➿⬀-⯿\u{1F000}-\u{1FFFF}]/u.test(document.body.innerText));
  ok(!gl, 'sem emoji ou glifo Unicode na tela');
  ok(erros.length === 0, 'sem erros de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await b.close(); console.log(falhas ? '\n' + falhas + ' falha(s)' : '\nTodos os testes passaram'); process.exit(falhas ? 1 : 0);
})();
