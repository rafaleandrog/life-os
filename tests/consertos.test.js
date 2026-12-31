/* Consertos pontuais: ícone da rotina importada, leitura do texto da tarefa, Voltar do celular, rótulos,
   botões flutuantes e a palavra "rotina" nas telas.
   Uso: servidor estático em :8765 e  NODE_PATH=$(npm root -g) node tests/consertos.test.js   (SO=<bloco> roda só um) */
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const BASE = process.env.URL || 'http://localhost:8765/', MOCK = fs.readFileSync(path.join(__dirname, 'mock.js'), 'utf8');
let falhas = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FALHA ') + m); if (!c) falhas++; };
const D = '2026-12-15', erros = []; // terça-feira
const DADOS = `
  const hab = (id, nome, o) => ({ id, nome, tipo: 'diario', ativo: true, area_id: 'a-sau', dias_ativos: [0,1,2,3,4,5,6], criado_em: '2026-01-05T00:00:00Z', ...o });
  d.habitos = [hab('hS', 'Sem ícone'), hab('hU', 'Ícone escrito', { icone: 'undefined' }), hab('hN', 'Ícone nulo', { icone: null }), hab('hQ', 'Beber água', { tipo: 'quantidade', meta_quantidade: 2, unidade: 'copos' }), hab('hA', 'Rotina guardada', { ativo: false }), hab('hC', 'Correr', { fonte_auto: 'corrida' })];
  d.habito_registros = [0, 1, 2].map(i => ({ id: 'hr' + i, habito_id: 'hS', data: ['${D}', '2026-12-14', '2026-12-13'][i], valor: 1 }));
  d.etiquetas = [{ id: 'e1', nome: 'casa', cor: '#fff' }, { id: 'e2', nome: 'contas', cor: '#fff' }];
  d.metas = [{ id: 'm1', nome: 'Correr 100 km', valor_alvo: 100, valor_inicial: 0, tipo: 'numero', status: 'ativa', direcao: 'aumentar', ano: 2026, trimestres_chave: [4], concluida: false, area_id: 'a-sau', criado_em: '2026-01-05T00:00:00Z' }];`;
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
  const ir = async (p, r) => { await p.evaluate(x => { closeModal(true); nav(x); }, r); await p.waitForTimeout(150); };
  const blocos = [
  async function icone() {
    const p = await abrir(), RUIM = /undefined|\bnull\b/;
    for (const r of ['habitos', 'dashboard', 'hoje', 'agenda', 'revisao']) { await ir(p, r); ok(!RUIM.test(await p.innerText('#main')), 'I5 tela ' + r + ' sem "undefined" nem "null"'); }
    await ir(p, 'habitos');
    ok(await p.evaluate(() => ['hS', 'hU', 'hN'].every(id => document.querySelector('#main [data-act=hab-marcar][data-id=' + id + '] .fa-repeat'))), 'I5 rotina sem ícone mostra o ícone padrão');
    await p.evaluate(() => { marcarHabito(byId('habitos', 'hN')); marcarHabito(byId('habitos', 'hQ'), 2); });
    ok(!RUIM.test(await p.innerText('#toasts')), 'I5 aviso de meta do dia sem "undefined"');
    // importa de verdade, pela tela
    const arq = { ano: 2027, areas: [{ nome: 'Saúde', objetivos: [{ objetivo: 'Energia', metas: [{ meta: 'Correr 500 km', inicio: 0, atual: 0, alvo: 500, unidade: 'km', prazo: '2027-12-31', rotinas: [{ rotina: 'Correr na rua', dias: ['seg'], hora: '06:30', min: 40 }] }] }] }] };
    await ir(p, 'metas/ano/2027'); const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.evaluate(() => Actions['metas-importar']())]);
    await fc.setFiles({ name: 'm.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(arq)) });
    await p.waitForSelector('#imp [data-act=imp-gravar]'); await p.evaluate(() => Actions['imp-gravar'](document.querySelector('[data-act=imp-gravar]'))); await p.waitForTimeout(150);
    const nova = await p.evaluate(() => (T('habitos').find(h => h.nome === 'Correr na rua') || {}).icone);
    ok(/fa-repeat/.test(nova || ''), 'I5 a rotina importada é gravada com o ícone padrão (' + nova + ')');
    await ir(p, 'habitos'); const t = await p.innerText('#main'); ok(/Correr na rua/.test(t) && !RUIM.test(t), 'I5 "Correr na rua" sem "undefined"');
    await p.context().close();
  }];
  const fila = blocos.filter(f => !process.env.SO || f.name === process.env.SO);
  await Promise.all([0, 1, 2].map(async () => { while (fila.length) { const f = fila.shift(); try { await f(); } catch (e) { ok(false, f.name + ' parou: ' + e.message.split('\n').slice(0, 3).join(' ')); } } }));
  ok(!erros.length, 'sem erros de JavaScript' + (erros.length ? ': ' + [...new Set(erros)].slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(falhas ? '\n' + falhas + ' falha(s)' : '\nTodos os testes passaram'); process.exit(falhas ? 1 : 0);
})();
