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

  // sem emoji / glifo na tela
  const gl = await pg.evaluate(() => /[←-⇿⌀-⏿■-➿⬀-⯿\u{1F000}-\u{1FFFF}]/u.test(document.body.innerText));
  ok(!gl, 'sem emoji ou glifo Unicode na tela');
  ok(erros.length === 0, 'sem erros de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
  await b.close(); console.log(falhas ? '\n' + falhas + ' falha(s)' : '\nTodos os testes passaram'); process.exit(falhas ? 1 : 0);
})();
