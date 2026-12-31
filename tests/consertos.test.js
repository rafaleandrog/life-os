/* Leitura do texto da tarefa (parseNL): "às" junto da hora lida, datas e horas impossíveis, texto comum que não é comando.
   Uso: servidor estático em :8765 e  NODE_PATH=$(npm root -g) node tests/consertos.test.js */
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const BASE = process.env.URL || 'http://localhost:8765/', MOCK = fs.readFileSync(path.join(__dirname, 'mock.js'), 'utf8');
let falhas = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FALHA ') + m); if (!c) falhas++; };
const D = '2026-12-15', erros = []; // terça-feira
const DADOS = `
  d.etiquetas = [{ id: 'e1', nome: 'casa', cor: '#fff' }, { id: 'e2', nome: 'contas', cor: '#fff' }];`;
(async () => {
  const b = await chromium.launch();
  async function abrir(o = {}) {
    const c = await b.newContext({ viewport: { width: o.w || 390, height: 844 }, hasTouch: true, isMobile: true, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR' });
    const p = await c.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', e => { if (!/Access is denied/.test(e.message)) erros.push(e.message); });
    await p.route(/^https?:\/\/(?!localhost)/, r => r.abort());
    await p.clock.install({ time: new Date(D + 'T09:20:00-03:00') });
    await p.addInitScript(`if (!localStorage.getItem('lifeos.dados')) { ${MOCK}; const d = { ...window.__MOCK }; ${DADOS} localStorage.setItem('lifeos.dados', JSON.stringify(d)); localStorage.setItem('lifeos.flags', JSON.stringify({ onboarded: true, seeded: true })); }`);
    await p.goto(BASE + '#/' + (o.rota || 'hoje')); await p.waitForFunction(() => window.Missao && document.querySelector('#main > div')); await p.waitForTimeout(150); return p;
  }
  const blocos = [
  async function parser() {
    const p = await abrir();
    const v = async (t, esp) => { const x = await p.evaluate(t => parseNL(t), t), dif = Object.keys(esp).filter(k => JSON.stringify(x[k]) !== JSON.stringify(esp[k])); ok(!dif.length, '"' + t + '" => ' + JSON.stringify(esp) + (dif.length ? ' (veio ' + JSON.stringify(Object.fromEntries(dif.map(k => [k, x[k]]))) + ')' : '')); };
    const nada = { vencimento: null, hora: null, etiquetas: [], projetoDesconhecido: null, projeto_id: null };
    // F1: "às" sai só com a hora lida
    await v('Reunião 9h às 11h', { titulo: 'Reunião às 11h', hora: '09:00' });
    await v('Reunião 9h às 11:30', { titulo: 'Reunião às 11:30', hora: '09:00' });
    await v('Reunião às 9h às 11h', { titulo: 'Reunião às 11h', hora: '09:00' });
    for (const [t, h] of [['x às 9h', '09:00'], ['x as 9h', '09:00'], ['x às 14', '14:00'], ['x às 14:30', '14:30'], ['x 9h30', '09:30'], ['x ÀS 7h', '07:00'], ['às 8h x', '08:00'], ['x 0h', '00:00']]) await v(t, { titulo: 'x', hora: h });
    ok((await p.evaluate(() => parseNL('Reunião 9h às 11h').tokens.map(t => t.raw))).join() === '9h', 'F1 tirar a hora da prévia tira só "9h"');
    // F2: data impossível fica no título
    for (const t of ['31/02 pagar', '15/13 x', '0/5 x', '10/0 x', '31/04/2027 x', '29/02/2027 x', 'x dia 45', 'x dia 0', 'x dia 31/02', '01/25/12 x', '1/2/3 x', '10/10/123 x', 'x 2026/12/20']) await v(t, { ...nada, titulo: t });
    for (const [t, d] of [['x 28/02', '2027-02-28'], ['x 29/02/2028', '2028-02-29'], ['x 25/12/26', '2026-12-25'], ['x 31/12', '2026-12-31'], ['x dia 31', '2026-12-31'], ['x dia 14', '2027-01-14'], ['31/02 x', null], ['x 31/02 amanhã', '2026-12-16'], ['x 31/02 20/12', '2026-12-20']]) await v(t, { vencimento: d });
    await v('x todo dia 10', { titulo: 'x', recorrencia: { tipo: 'mensal', dia: 10 } }); await v('Fazer todo dia 45 abdominais', { titulo: 'Fazer 45 abdominais', recorrencia: { tipo: 'diaria' } });
    // F3: texto comum continua texto
    for (const t of ['Levar as 3 caixas', 'Pegar as 10', 'joao@contas.com', 'Escrever para joao@contas.com', 'Item a#casa', 'Ligar 25:00', 'Ligar às 25:00', 'x às 14:99', 'x às 24', 'x 24h', 'x 9h75', 'x 10:30:45', 'Comprar 1/2 kg', 'Usar 3/4 de xícara', 'Beber 1/2 litro']) await v(t, { ...nada, titulo: t });
    await v('Ligar 25:00 às 14h', { titulo: 'Ligar 25:00', hora: '14:00' }); await v('Escrever para joao@contas.com @contas amanhã', { titulo: 'Escrever para joao@contas.com', etiquetas: ['contas'], vencimento: '2026-12-16' });
    await v('@casa @contas x #tipolis', { titulo: 'x', etiquetas: ['casa', 'contas'], projeto_id: 'f-tip' }); await v('Pagar 1/2', { titulo: 'Pagar', vencimento: '2027-02-01' }); await v('Reunião 1/2 hoje', { vencimento: '2026-12-15' }); await v('Correr 5/2 km', { vencimento: '2027-02-05' });
    // prévia: tirar um item não deixa sobra; e-mail não abre a lista de etiquetas
    await p.evaluate(() => Actions['qa-tarefa']()); const INP = '#overlays .qa-inp';
    await p.fill(INP, 'x @casa às 9h'); await p.locator('#overlays .tok.tag button').tap(); ok(await p.$eval(INP, e => e.value.trim()) === 'x às 9h', 'tirar a etiqueta da prévia mantém o resto');
    await p.fill(INP, 'joao@con'); ok(!(await p.$$('#overlays .qa-ac-item')).length, 'F3 e-mail não abre a lista de etiquetas');
    await p.fill(INP, 'x @con'); ok((await p.$$('#overlays .qa-ac-item')).length === 1, '@ depois de espaço abre a lista'); await p.press(INP, 'Enter'); ok(await p.$eval(INP, e => e.value) === 'x @contas ', '@ completa sem comer o espaço');
    await p.context().close();
  }];
  const fila = blocos.filter(f => !process.env.SO || f.name === process.env.SO);
  await Promise.all([0, 1, 2].map(async () => { while (fila.length) { const f = fila.shift(); try { await f(); } catch (e) { ok(false, f.name + ' parou: ' + e.message.split('\n').slice(0, 3).join(' ')); } } }));
  ok(!erros.length, 'sem erros de JavaScript' + (erros.length ? ': ' + [...new Set(erros)].slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(falhas ? '\n' + falhas + ' falha(s)' : '\nTodos os testes passaram'); process.exit(falhas ? 1 : 0);
})();
