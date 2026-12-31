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
  },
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
  },
  async function voltar() {
    const p = await abrir({ rota: 'hoje' }); await ir(p, 'geral'); await ir(p, 'agenda');
    const pausa = () => p.waitForTimeout(120), abre = (...n) => p.evaluate(n => n.forEach(x => modal('<p class="mx">' + x + '</p>')), n);
    const est = () => p.evaluate(() => [...document.querySelectorAll('#overlays .mx')].map(e => e.textContent).join() + '|' + location.hash);
    const volta = async () => { await p.evaluate(() => history.back()); await pausa(); };
    const casos = { 'juntos (fechar tudo)': () => p.evaluate(() => closeModal(true)), 'um depois do outro': () => p.evaluate(() => { closeModal(); closeModal(); }), 'em dois momentos': async () => { await p.evaluate(() => closeModal()); await p.evaluate(() => closeModal()); } };
    for (const [nome, fecha] of Object.entries(casos)) {
      await abre('A', 'B'); await pausa(); await fecha(); await pausa(); ok(await est() === '|#/agenda', 'M5 fechar dois modais ' + nome + ' não muda de tela');
      await abre('C'); await pausa(); await abre('D'); await pausa(); ok(await est() === 'C,D|#/agenda', 'M5 dois modais novos abertos');
      await volta(); ok(await est() === 'C|#/agenda', 'M5 Voltar fecha só o de cima (' + await est() + ')');
      await volta(); ok(await est() === '|#/agenda', 'M5 Voltar fecha o que sobrou, sem sair da tela (' + await est() + ')');
    }
    await abre('A', 'B'); await pausa(); await p.evaluate(() => { closeModal(true); modal('<p class="mx">C</p>'); }); await pausa(); ok(await est() === 'C|#/agenda', 'M5 fechar dois e abrir outro no mesmo toque');
    await volta(); ok(await est() === '|#/agenda', 'M5 e o Voltar fecha esse outro');
    await abre('A', 'B'); await pausa(); await p.evaluate(() => { closeModal(true); setTimeout(() => modal('<p class="mx">C</p>'), 0); }); await pausa(); ok(await est() === 'C|#/agenda', 'M5 abrir outro logo depois de fechar dois');
    await volta(); ok(await est() === '|#/agenda', 'M5 e o Voltar fecha esse outro também (' + await est() + ')');
    await volta(); ok(await est() === '|#/geral', 'M5 sem modal, o Voltar volta uma tela só (' + await est() + ')'); await p.context().close();
  },
  async function rotulos() {
    const p = await abrir({ rota: 'habitos' });
    const abrirForm = { rotina: () => Actions['hab-edit']({ dataset: { id: 'hQ' } }), projeto: () => projModal({ titulo: 'x', vals: {}, onSave() {} }), area: () => Actions['area-add'](), erro: () => Actions['feedback-open'](),
      todos: () => editModal({ titulo: 'x', onSave() {}, fields: ['text', 'num', 'money', 'date', 'time', 'ta', 'sel', 'chk', 'cor', 'stars', 'range', 'seg'].map(t => ({ k: t, t, l: 'Campo ' + t, dica: 'dica', opts: [{ v: 'a', t: 'A' }] })) }) };
    for (const [n, f] of Object.entries(abrirForm)) {
      await p.evaluate(() => closeModal(true)); await p.evaluate(`(${f})()`); await p.waitForTimeout(60);
      const r = await p.evaluate(() => { const b = document.querySelector('#overlays .overlay:last-child .box'), ids = [...document.querySelectorAll('[id]')].map(e => e.id);
        const campos = [...b.querySelectorAll('input,select,textarea')], grupos = [...b.querySelectorAll('[data-cor],[data-stars],[data-seg],#hab-dias')];
        return { n: campos.length, sem: campos.filter(c => !(c.labels && c.labels.length && c.labels[0].textContent.trim())).map(c => c.name || c.id), semG: grupos.filter(g => !(document.getElementById(g.getAttribute('aria-labelledby')) || {}).textContent).length,
          orfaos: [...b.querySelectorAll('label[for]')].filter(l => !document.getElementById(l.htmlFor)).length, dup: ids.filter((x, i) => ids.indexOf(x) !== i) }; });
      ok(r.n > 0 && !r.sem.length && !r.semG && !r.orfaos && !r.dup.length, 'M8 formulário ' + n + ': todo campo tem rótulo ligado a ele ' + JSON.stringify(r));
    }
    await p.evaluate(() => { closeModal(true); Actions['hab-edit']({ dataset: { id: 'hQ' } }); }); await p.waitForTimeout(100); await p.locator('#overlays label', { hasText: 'Unidade' }).tap();
    ok(await p.evaluate(() => document.activeElement.name) === 'unidade', 'M8 tocar no rótulo leva ao campo'); await p.context().close();
  },
  ...[360, 390, 430].map(w => async function flutuantes() {
    const p = await abrir({ w }), cobertos = [], largas = [];
    if (w === 390) { await (await p.context().newCDPSession(p)).send('Emulation.setSafeAreaInsetsOverride', { insets: { bottom: 34 } }); await p.waitForTimeout(60); ok(await p.$eval('#tabbar', e => e.offsetHeight) === 94, '390px com a barra de gestos do aparelho (34px)'); }
    const rotas = await p.evaluate(() => Object.keys(Views)); // todas as telas
    for (const r of rotas.concat(['hoje/semana', 'metas/ano', 'metas/fila', 'meta/m1'])) {
      await p.evaluate(x => { closeModal(true); nav(x); }, r); await p.waitForTimeout(60);
      const x = await p.evaluate(() => { const m = document.querySelector('#main'); m.scrollTop = m.scrollHeight;
        const fl = [...document.querySelectorAll('#feedback-fab,.fab-desktop,.fab')].filter(e => e.offsetWidth), baixo = document.querySelector('#tabbar').getBoundingClientRect().top;
        const bate = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom, R = fl.map(f => f.getBoundingClientRect());
        const alvos = [...m.querySelectorAll('button,a,input,select,textarea,summary,[data-act]')].filter(e => { const c = e.getBoundingClientRect(); return c.width && c.height; });
        return { n: fl.length, cob: alvos.filter(e => { const c = e.getBoundingClientRect(); return R.some(f => bate(c, f)) || (c.bottom > baixo && c.top < innerHeight); }).map(e => e.outerHTML.slice(0, 80)), barra: R.some(f => f.bottom > baixo), larg: document.documentElement.scrollWidth > innerWidth || m.scrollWidth > m.clientWidth }; });
      if (x.cob.length || x.barra || !x.n) cobertos.push(r + ': ' + (x.cob[0] || (x.n ? 'sobre a barra' : 'sem botão'))); if (x.larg) largas.push(r);
    }
    ok(!cobertos.length, 'M8 a ' + w + 'px nada fica coberto no fim das ' + rotas.length + ' telas ' + cobertos.join(' | ')); ok(!largas.length, w + 'px sem rolagem horizontal ' + largas.join()); await p.context().close();
  }),
  async function textos() {
    const p = await abrir(), rotas = await p.evaluate(() => Object.keys(Views)), achou = [];
    for (const r of rotas.concat(['hoje/semana', 'revisao/historico'])) { await ir(p, r); if (/h[áa]bito/i.test(await p.evaluate(() => document.body.innerText + [...document.querySelectorAll('[placeholder],[title],[aria-label]')].map(e => [e.placeholder, e.title, e.getAttribute('aria-label')].join()).join()))) achou.push(r); }
    ok(!achou.length, 'nenhuma tela diz "hábito" ' + achou.join());
    await ir(p, 'dashboard'); ok(/rotinas \(7d\)/i.test(await p.innerText('#main')) && /Constância das rotinas/i.test(await p.innerText('#main')), 'Dashboard fala em rotinas');
    await p.evaluate(() => marcarHabito(byId('habitos', 'hC'))); ok(/Esta rotina é automática — registre uma corrida e ela marca sozinha\./.test(await p.innerText('#toasts')), 'aviso da rotina automática com concordância');
    ok(await p.evaluate(() => MENU.find(m => m[0] === 'habitos')[2] === 'Rotinas' && Views.habitos.titulo === 'Rotinas'), 'menu e título da tela iguais');
    const man = JSON.parse(fs.readFileSync(path.join(__dirname, '../manifest.webmanifest'), 'utf8')); ok(!/h[áa]bitos?["\s,]/i.test(JSON.stringify(man).replace(/#\/habitos/g, '')) && man.shortcuts.some(s => s.name === 'Rotinas' && s.url === './#/habitos'), 'atalho do app instalado: Rotinas, mesma rota');
    await p.evaluate(() => Actions['mt-nova-tarefa']({ dataset: { id: 'm1' } })); const ph = await p.$eval('#overlays .qa-inp', e => e.placeholder);
    const x = await p.evaluate(t => parseNL(t), ph.replace('ex.: ', '')); ok(x.titulo === 'Marcar consulta' && x.hora === '09:00' && x.estimativa_min === 30 && x.missao && x.vencimento === D, 'o exemplo de "Criar tarefa" da meta funciona como está escrito (' + ph + ')');
    await p.context().close();
  }];
  const fila = blocos.filter(f => !process.env.SO || f.name === process.env.SO);
  await Promise.all([0, 1, 2].map(async () => { while (fila.length) { const f = fila.shift(); try { await f(); } catch (e) { ok(false, f.name + ' parou: ' + e.message.split('\n').slice(0, 3).join(' ')); } } }));
  ok(!erros.length, 'sem erros de JavaScript' + (erros.length ? ': ' + [...new Set(erros)].slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(falhas ? '\n' + falhas + ' falha(s)' : '\nTodos os testes passaram'); process.exit(falhas ? 1 : 0);
})();
