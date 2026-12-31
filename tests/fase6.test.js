/* Criar tarefa com >meta e !missao, botão de adicionar e meta na Triagem (Fase 6).
   Uso: servidor estático em :8765 e  NODE_PATH=$(npm root -g) node tests/fase6.test.js
   FOTOS=<pasta> grava as telas a 390px. SO=<bloco> roda só um bloco. */
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const BASE = process.env.URL || 'http://localhost:8765/', MOCK = fs.readFileSync(path.join(__dirname, 'mock.js'), 'utf8');
let falhas = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FALHA ') + m); if (!c) falhas++; };
const D = '2026-12-15', AMANHA = '2026-12-16', erros = []; // terça-feira
const GLIFO = '[\\u2190-\\u21ff\\u2300-\\u23ff\\u25a0-\\u27bf\\u2b00-\\u2bff\\u{1F000}-\\u{1FFFF}]';
/* metas-chave: mC, mV e mG (herdada pela frente Tipolis). mR não é chave; mF está na fila; mI1 e mI2 têm o mesmo nome. */
const DADOS = `
  const base = { area_id: 'a-trab', prioridade: 3, etiquetas: [], links: [], subtarefas: [], comentarios: [], concluida: false, abandonada: false, ordem: 0, criado_em: '2026-12-01T00:00:00Z' };
  const meta = (id, nome, o) => ({ id, nome, valor_alvo: 10, valor_inicial: 0, tipo: 'numero', status: 'ativa', direcao: 'aumentar', ano: 2026, trimestres_chave: [], concluida: false, area_id: 'a-trab', criado_em: '2026-01-05T00:00:00Z', ...o });
  d.metas = [meta('mC', 'Fechar 3 contratos', { trimestres_chave: [4] }), meta('mV', 'Vídeo novo por semana', { trimestres_chave: [4], tipo: 'sim_nao' }), meta('mG', 'Lançar a Tipolis', { trimestres_chave: [4] }),
    meta('mR', 'Correr 100 km', { unidade: 'km', area_id: 'a-sau' }), meta('mR2', 'Correr meia maratona até amanhã', { area_id: 'a-sau' }), meta('mF', 'Guardar dinheiro', { status: 'fila' }), meta('mA', 'Aportar todo mês', { vinculo_tipo: 'aportes' }),
    meta('mI1', 'Ler mais', { area_id: 'a-men' }), meta('mI2', 'Ler mais', { area_id: 'a-pes' })];
  d.meta_registros = [{ id: 'mr', meta_id: 'mC', data: '2026-06-01', valor: 1 }];
  d.etiquetas = [{ id: 'e1', nome: 'casa', cor: '#fff' }];
  d.projetos = d.projetos.map(p => p.id === 'f-tip' ? { ...p, meta_id: 'mG' } : p);
  d.tarefas = [{ ...base, id: 'tA', titulo: 'Missão antiga', meta_id: 'mC', vencimento: '${D}' }];
  d.entrada = d.entrada.map((n, i) => i === 0 ? { ...n, resultado: { ...n.resultado, meta_id: 'mC' } } : i === 2 ? { ...n, resultado: { ...n.resultado, meta_id: 'nao-existe' } } : n);`;
(async () => {
  const b = await chromium.launch();
  async function abrir(o = {}) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, timezoneId: o.fuso || 'America/Sao_Paulo', locale: 'pt-BR' });
    const p = await c.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', e => { if (!/Access is denied/.test(e.message)) erros.push(e.message); }); p.on('console', m => { if (m.type() === 'error' && !/Failed to load|ERR_|sincroniza/.test(m.text())) erros.push(m.text()); });
    await p.route(/^https?:\/\/(?!localhost)/, r => r.abort());
    await p.clock.install({ time: new Date(D + 'T' + (o.hora || '09:20') + ':00-03:00') });
    await p.addInitScript(`if (!localStorage.getItem('lifeos.dados')) { ${MOCK}; const d = { ...window.__MOCK }; ${DADOS} ${o.dados || ''}; localStorage.setItem('lifeos.dados', JSON.stringify(d)); localStorage.setItem('lifeos.flags', JSON.stringify({ onboarded: true, seeded: true })); }`);
    await p.goto(BASE + '#/' + (o.rota || 'hoje')); await p.waitForFunction(() => window.Missao && document.querySelector('#main > div')); await p.waitForTimeout(150); return p;
  }
  const CAIXA = '#overlays .overlay:last-child .box', INP = '#overlays .qa-inp';
  const espera = p => p.waitForTimeout(70);
  const toca = async (p, s) => { await p.locator(s).last().tap(); await espera(p); };
  const nova = async (p, txt) => { await p.evaluate(() => { closeModal(true); Actions['qa-tarefa'](); }); await p.waitForSelector(INP); if (txt !== undefined) { await p.fill(INP, txt); await espera(p); } };
  const criar = async (p, txt) => { await p.evaluate(() => { document.querySelectorAll('.toast').forEach(t => t.remove()); }); await nova(p, txt); await toca(p, '[data-act=qa-sub-modal]'); };
  const acha = (p, tit) => p.evaluate(tit => { const x = T('tarefas').filter(t => t.titulo === tit); return x.length === 1 ? { ...x[0], chave: (metaDe(x[0]) || {}).id || null } : { qtd: x.length }; }, tit);
  const missao = p => p.evaluate(() => { const m = Missao.hoje(); return m ? m.item ? (m.item.titulo || m.item.nome) : '?' : null; });
  const aviso = p => p.evaluate(() => [...document.querySelectorAll('.toast')].map(t => t.innerText).join(' | '));
  const desfaz = async p => { await p.evaluate(() => [...document.querySelectorAll('.toast button')].pop().click()); await espera(p); };
  const texto = (p, s) => p.locator(s).last().innerText();
  const modais = p => p.$$eval('#overlays .overlay', e => e.length);
  const nl = (p, t) => p.evaluate(t => parseNL(t), t);
  const sug = p => p.$$eval('#overlays .qa-ac:not([hidden]) .qa-ac-item', e => e.map(x => x.innerText.trim()));
  const foto = async (p, n) => { if (process.env.FOTOS) { await p.clock.runFor(400); await p.waitForTimeout(260); await p.screenshot({ path: path.join(process.env.FOTOS, n + '.png') }); } };
  async function confere(p, raiz, nome) {
    const ruins = [];
    for (const width of [360, 390, 430]) { await p.setViewportSize({ width, height: 844 }); await espera(p);
      ruins.push(...await p.evaluate(([raiz, w, gl]) => { const out = [], R = [...document.querySelectorAll(raiz)].pop(); if (!R) return ['sem ' + raiz];
        if (document.documentElement.scrollWidth > w || R.scrollWidth > R.clientWidth + 1) out.push(w + ': rolagem horizontal');
        if (new RegExp(gl, 'u').test(R.innerText)) out.push(w + ': glifo');
        for (const e of R.querySelectorAll('button:not(.anel):not(.check),input,select,.qa-ac-item')) { const r = e.getBoundingClientRect(); if (!r.width || e.closest('.tr')) continue;
          if (r.height < 43.5 || r.width < 43.5) out.push(w + ': alvo ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' ' + (e.dataset.act || e.id)); if (r.right > w + 1 || r.left < -1) out.push(w + ': fora da tela ' + (e.dataset.act || e.id));
          if (/INPUT|SELECT/.test(e.tagName) && parseFloat(getComputedStyle(e).fontSize) < 16) out.push(w + ': fonte menor que 16px em ' + (e.id || e.className)); }
        return out; }, [raiz, width, GLIFO])); }
    await p.setViewportSize({ width: 390, height: 844 });
    ok(!ruins.length, 'layout ' + nome + ': 360/390/430' + (ruins.length ? ' — ' + [...new Set(ruins)].slice(0, 4).join('; ') : ''));
  }

  const blocos = [
  async function pronta() {
    const p = await abrir();
    await nova(p); await p.locator(INP).pressSequentially('Enviar proposta amanhã 9h d30 >contratos !missao', { delay: 5 }); await espera(p);
    const toks = await p.$$eval('#overlays .tok', e => e.map(x => x.innerText.trim()));
    ok(['Fechar 3 contratos', 'Missão: vale só para hoje', 'amanhã', '09:00', '30min'].every(x => toks.includes(x)), 'prévia: meta, missão, data, hora e duração (' + toks.join(', ') + ')');
    ok(await p.$$eval('#overlays .tok > i:first-child', e => e.length) === toks.length, 'cada item da prévia tem ícone do Font Awesome');
    await confere(p, CAIXA, 'nova tarefa com prévia'); await foto(p, '01-previa');
    await p.press(INP, 'Enter'); await espera(p);
    const t = await acha(p, 'Enviar proposta');
    ok(t.vencimento === AMANHA && t.hora === '09:00' && t.estimativa_min === 30 && t.meta_id === 'mC' && t.area_id === 'a-trab', 'PRONTA QUANDO: título, amanhã, 09:00, 30 min e meta certos');
    ok(await missao(p) === null && /missão vale só para hoje/i.test(await aviso(p)) && /amanhã/.test(await aviso(p)), 'PRONTA QUANDO: avisa que a missão vale só para hoje e não define missão');
    ok(await p.$eval(INP, e => e.value) === '', 'Enter no modal cria e limpa o campo'); await foto(p, '02-aviso');
    await desfaz(p); ok((await acha(p, 'Enviar proposta')).qtd === 0, 'desfazer apaga a tarefa'); await p.context().close();
  },
  async function parser() {
    const p = await abrir(); let r;
    const v = async (t, f, m) => { const x = await nl(p, t); ok(f(x), m || t + (f(x) ? '' : ' => ' + JSON.stringify(x))); };
    await v('Pagar luz #tipolis @casa @nova p2 d45 sexta 14:30', x => x.titulo === 'Pagar luz' && x.projeto_id === 'f-tip' && x.etiquetas.join() === 'casa,nova' && x.etiquetasNovas.join() === 'nova' && x.prioridade === 2 && x.estimativa_min === 45 && x.vencimento === '2026-12-18' && x.hora === '14:30' && !x.meta_id && !x.missao);
    for (const [t, d] of [['x hoje', D], ['x amanhã', AMANHA], ['x amanha', AMANHA], ['x depois de amanhã', '2026-12-17'], ['x em 5 dias', '2026-12-20'], ['x 25/12', '2026-12-25'], ['x 10/01', '2027-01-10'], ['x dia 20', '2026-12-20'], ['x dia 3', '2027-01-03'], ['x sábado', '2026-12-19']]) await v(t, x => x.titulo === 'x' && x.vencimento === d, 'data: ' + t);
    await v('Estudar o amanhãzinho', x => x.titulo === 'Estudar o amanhãzinho' && !x.vencimento, '"amanhã" dentro de outra palavra não é data');
    ok((await p.evaluate(() => parseNL('x às 9h').tokens[0].raw)) === 'às 9h', 'tirar a hora da prévia leva o "às" junto'); await v('x às 9h', x => x.titulo === 'x' && x.hora === '09:00'); await v('x às 14', x => x.titulo === 'x' && x.hora === '14:00');
    await v('Regar plantas toda terça 7h', x => x.recorrencia.tipo === 'semanal' && x.vencimento === D && x.titulo === 'Regar plantas');
    await v('Ler #inexistente', x => x.projetoDesconhecido === 'inexistente'); await v('Ver https://a.com/x#y@z>w hoje', x => x.titulo === 'Ver' && x.links[0].url === 'https://a.com/x#y@z>w');
    await v('Que legal! Parabéns !', x => x.titulo === 'Que legal! Parabéns !' && !x.missao, '"!" comum continua no título'); await v('x !missaozinha', x => !x.missao && x.titulo === 'x !missaozinha');
    for (const t of ['x !missao', 'x !missão', '!Missão x', 'x !MISSAO']) await v(t, x => x.missao && x.titulo === 'x', 'missão: ' + t);
    await v('x !missao p1', x => x.missao && x.prioridade === 1 && x.titulo === 'x', '!missao não atrapalha a prioridade');
    for (const t of ['a > b', 'a -> b', 'ir ->contratos', '5>3', 'a>contratos', 'x => y', 'TV >50 polegadas', 'comparar a >b', '> citação', 'fim >', 'a >> b', 'a >>contratos']) await v(t, x => x.titulo === t && !x.meta_id && !x.metasPossiveis && !x.metaDesconhecida, 'texto comum: ' + t);
    for (const [t, id] of [['x >contratos', 'mC'], ['x >CONTRATO', 'mC'], ['x >video', 'mV'], ['>vídeo x', 'mV'], ['x >lançar-tipolis', 'mG'], ['x >Correr 100 km', 'mR'], ['x >correr meia maratona até amanhã', 'mR2'], ['x >contratos, >', 'mC']]) await v(t, x => x.meta_id === id && /^x/.test(x.titulo), 'meta: ' + t);
    await v('x >correr meia maratona até amanhã', x => !x.vencimento && x.titulo === 'x', 'palavra de data dentro do nome da meta não vira data');
    await v('x >correr hoje', x => x.metasPossiveis.ids.join() === 'mR,mR2' && !x.meta_id && x.titulo === 'x' && x.vencimento === D, 'nome ambíguo não é adivinhado');
    await v('x >dinheiro hoje', x => x.metaDesconhecida === 'dinheiro' && x.titulo === 'x >dinheiro' && x.vencimento === D, 'meta fora das ativas: não encontrada, texto mantido');
    await v('x >hoje', x => x.vencimento === D && !x.metaDesconhecida); await v('Falar >nada sobre >contratos', x => x.meta_id === 'mC' && x.titulo === 'Falar >nada sobre');
    await p.context().close();
    const q = await abrir({ fuso: 'Asia/Tokyo', hora: '20:00' }); r = await nl(q, 'x hoje !missao'); ok(r.vencimento === D, 'aparelho em outro fuso: "hoje" é o dia de São Paulo'); await q.context().close();
  },
  async function sugestoes() {
    const p = await abrir(); await nova(p);
    const digita = async t => { await p.fill(INP, ''); await p.locator(INP).pressSequentially(t, { delay: 3 }); await espera(p); };
    await digita('Gravar >VIDEO'); ok((await sug(p)).length === 1 && /Vídeo novo/.test((await sug(p))[0]), 'sugestão ignora acento e maiúscula');
    await p.press(INP, 'Enter'); await espera(p);
    ok(await p.$eval(INP, e => e.value) === 'Gravar >Vídeo novo por semana ' && await modais(p) === 1 && (await acha(p, 'Gravar')).qtd === 0 && !(await sug(p)).length, 'Enter com a lista aberta completa o nome inteiro e não cria');
    await p.press(INP, 'Enter'); await espera(p); ok((await acha(p, 'Gravar')).meta_id === 'mV', 'o Enter seguinte cria com a meta de várias palavras');
    await digita('x >correr'); ok((await sug(p)).length === 2, 'duas sugestões'); await confere(p, CAIXA, 'sugestões'); await foto(p, '03-sugestoes');
    await p.press(INP, 'ArrowDown'); await p.press(INP, 'Tab'); await espera(p); ok(/>Correr meia maratona até amanhã $/.test(await p.$eval(INP, e => e.value)), 'seta e Tab escolhem');
    await digita('x >correr m'); ok((await sug(p)).length === 1, 'a busca continua depois do espaço'); await p.press(INP, 'Escape'); ok(!(await sug(p)).length && await modais(p) === 1, 'Esc fecha só a lista');
    await digita('x >'); ok((await sug(p)).length === 6 && !(await sug(p)).some(x => /Guardar/.test(x)), '">" abre as metas ativas, sem a da fila'); await confere(p, CAIXA, 'lista cheia'); ok(await p.evaluate(() => { const r = [...document.querySelectorAll('#overlays .qa-ac-item')].pop().getBoundingClientRect(); return r.bottom <= innerHeight; }), 'as 6 sugestões cabem na tela, sem corte'); await foto(p, '11-lista-cheia');
    for (const t of ['a > b', 'x ->con', '5>3', 'x >contratos !missao']) { await digita(t); ok(!(await sug(p)).length, 'sem lista em: ' + t); }
    await digita('Livro >ler'); ok(/Mente/.test((await sug(p))[0]) && /Pessoal/.test((await sug(p))[1]), 'metas de mesmo nome mostram a área');
    await p.locator('#overlays .qa-ac-item').nth(1).tap(); await espera(p); await p.press(INP, 'Enter'); await espera(p); ok((await acha(p, 'Livro')).meta_id === 'mI2', 'a sugestão tocada decide entre metas de mesmo nome');
    await digita('x #tip'); ok((await sug(p)).length === 1); await p.press(INP, 'Enter'); ok(/#Tipolis $/.test(await p.$eval(INP, e => e.value)), '# continua completando');
    await digita('x @ca'); await p.press(INP, 'Tab'); ok(/@casa $/.test(await p.$eval(INP, e => e.value)), '@ continua completando');
    await digita('x >contratos hoje'); await toca(p, '#overlays .tok.meta button'); ok(await p.$eval(INP, e => e.value) === 'x hoje', 'o botão da prévia tira a meta'); await p.context().close();
  },
  async function metas() {
    const p = await abrir();
    await criar(p, 'Treinar >correr hoje'); ok(/Qual meta\?/.test(await texto(p, CAIXA)) && await p.$$eval(CAIXA + ' .qa-metas button', e => e.length) === 2 && (await acha(p, 'Treinar')).qtd === 0, 'nome ambíguo pergunta antes de criar'); await confere(p, CAIXA, 'escolher meta'); await foto(p, '04-ambiguo');
    await toca(p, CAIXA + ' [data-qa=""]'); ok(await p.$eval(INP, e => e.value) === 'Treinar >correr hoje' && (await acha(p, 'Treinar')).qtd === 0, 'Voltar mantém o texto e não cria');
    await toca(p, '[data-act=qa-sub-modal]'); await toca(p, CAIXA + ' [data-qa=mR]'); let t = await acha(p, 'Treinar'); ok(t.meta_id === 'mR' && t.area_id === 'a-sau' && t.vencimento === D && await modais(p) === 0, 'a meta escolhida é gravada, com a área dela');
    await criar(p, 'Alongar >correr'); await toca(p, CAIXA + ' [data-qa=sem]'); ok((await acha(p, 'Alongar')).meta_id === null, 'dá para criar sem meta');
    await criar(p, 'Falar com Ana >xpto p1'); t = await acha(p, 'Falar com Ana >xpto'); ok(t.meta_id === null && t.prioridade === 1 && /Nenhuma meta ativa com “xpto”/.test(await aviso(p)), 'não achou: avisa e cria sem perder texto');
    await criar(p, 'Slide #tipolis >lançar'); t = await acha(p, 'Slide'); ok(t.meta_id === null && t.chave === 'mG' && t.projeto_id === 'f-tip', '> igual à herdada não copia a meta');
    await criar(p, 'Planilha #tipolis >contratos'); t = await acha(p, 'Planilha'); ok(t.meta_id === 'mC' && t.projeto_id === 'f-tip', '> diferente da herdada grava meta_id');
    await criar(p, 'Novo #obra >contratos !missao'); await toca(p, '[data-act=qa-semproj]'); t = await acha(p, 'Novo'); ok(t.meta_id === 'mC' && await missao(p) === 'Novo', 'projeto que não existe pergunta primeiro e a missão segue');
    await criar(p, '>contratos'); ok(/Escreva o título/.test(await aviso(p)) && await modais(p) === 1, 'só com a meta, pede o título'); await p.context().close();
  },
  async function missaoHoje() {
    const p = await abrir({ dados: "d.dias = [{ data: '" + D + "', energia: 4 }];" });
    await criar(p, 'Ligar cliente >contratos !missão'); let t = await acha(p, 'Ligar cliente');
    ok(await missao(p) === 'Ligar cliente' && t.vencimento === D && /missão de hoje/.test(await aviso(p)), 'sem data: vale hoje e vira a missão'); ok(await p.evaluate(() => /Ligar cliente/.test(document.querySelector('.ms-c').innerText)), 'a Principal já mostra a missão');
    await desfaz(p); ok((await acha(p, 'Ligar cliente')).qtd === 0 && await missao(p) === null && await p.evaluate(d => byId('dias', d).energia === 4, D), 'desfazer tira a tarefa e a missão, e mantém o resto do dia');
    await p.evaluate(() => { Missao.definir('tarefa', 'tA', {}); render(); });
    await criar(p, 'Outra >contratos !missao'); ok(/Trocar a missão de hoje/.test(await texto(p, CAIXA)) && /Missão antiga/.test(await texto(p, CAIXA)) && (await acha(p, 'Outra')).qtd === 0, 'já há missão: pergunta antes'); await confere(p, CAIXA, 'trocar missão'); await foto(p, '05-trocar');
    await toca(p, CAIXA + ' [data-qa=""]'); ok(await missao(p) === 'Missão antiga' && (await acha(p, 'Outra')).meta_id === 'mC' && await modais(p) === 0, 'recusar mantém a anterior e cria a tarefa');
    await criar(p, 'Pelo Esc >contratos !missao'); await p.keyboard.press('Escape'); await espera(p); ok(await missao(p) === 'Missão antiga' && !!(await acha(p, 'Pelo Esc')).id, 'fechar a pergunta com Esc vale como recusar');
    await criar(p, 'Pelo Voltar >contratos !missao'); await p.goBack(); await p.waitForTimeout(150); ok(await missao(p) === 'Missão antiga' && !!(await acha(p, 'Pelo Voltar')).id && await p.evaluate(() => location.hash) === '#/hoje', 'o botão Voltar também, sem sair da tela');
    await criar(p, 'Nova >contratos !missao'); await toca(p, CAIXA + ' [data-qa=trocar]'); ok(await missao(p) === 'Nova', 'aceitar troca a missão');
    await desfaz(p); ok(await missao(p) === 'Missão antiga' && (await acha(p, 'Nova')).qtd === 0, 'desfazer devolve a missão anterior');
    await p.evaluate(() => { concluirTarefa('tA'); }); await criar(p, 'Com resposta >contratos !missao'); ok(/já tem resposta/.test(await texto(p, CAIXA)), 'missão já respondida: avisa que o registro some'); await toca(p, CAIXA + ' [data-qa=""]');
    await p.evaluate(() => { dbPatch('tarefas', 'tA', { concluida: false, concluida_em: null }); dbPatch('dias', spHoje(), { missao_tipo: null, missao_id: null, missao_resultado: null }); });
    await criar(p, 'Sem meta !missao'); ok(/Qual meta-chave/.test(await texto(p, CAIXA)) && await p.$$eval(CAIXA + ' .qa-metas button', e => e.length) === 3, 'sem meta-chave ligada: pede entre as 3 metas-chave'); await confere(p, CAIXA, 'pedir meta-chave'); await foto(p, '06-pedir-meta');
    await toca(p, CAIXA + ' [data-qa=mV]'); t = await acha(p, 'Sem meta'); ok(t.meta_id === 'mV' && await missao(p) === 'Sem meta', 'escolher liga a meta e define a missão'); await desfaz(p); ok(await missao(p) === null, 'desfazer limpa a missão');
    await criar(p, 'Cancelada !missao'); await toca(p, CAIXA + ' [data-qa=""]'); t = await acha(p, 'Cancelada'); ok(t.id && !t.meta_id && await missao(p) === null && /não virou missão/.test(await aviso(p)), 'cancelar cria a tarefa sem missão');
    await criar(p, 'Trote >correr 100 km !missao'); ok(/não é meta-chave/.test(await texto(p, CAIXA)), 'meta que não é chave: explica'); await toca(p, CAIXA + ' [data-qa=""]'); ok((await acha(p, 'Trote')).meta_id === 'mR', 'e mantém a meta pedida se cancelar');
    await criar(p, 'Herdada #tipolis !missao'); t = await acha(p, 'Herdada'); ok(await missao(p) === 'Herdada' && t.meta_id === null, 'missão usa a meta herdada da frente sem gravar meta_id');
    await p.evaluate(() => { Missao.definir('tarefa', 'tA', {}); }); await desfaz(p); ok(await missao(p) === 'Missão antiga', 'desfazer tarde não mexe em missão escolhida depois');
    await criar(p, 'Sábado >contratos sábado !missao'); ok((await acha(p, 'Sábado >contratos')).qtd === 0 && await missao(p) === 'Missão antiga' && await modais(p) === 0, 'outra data nem pergunta sobre a missão atual'); await p.context().close();
  },
  async function outrosLugares() {
    let p = await abrir(); // campo solto na página, sem modal (as telas antigas que o usam assim saíram do menu)
    const solto = async t => { await p.evaluate(() => document.querySelector('#main').insertAdjacentHTML('afterbegin', quickAddHTML({}))); await p.fill('#main .qa-inp', t); await p.press('#main .qa-inp', 'Enter'); await espera(p); };
    ok(await p.evaluate(() => /&gt;meta !missao/.test(quickAddHTML({}))), 'texto de exemplo cita >meta e !missao');
    await solto('Da tela >contratos !missao'); ok((await acha(p, 'Da tela')).meta_id === 'mC' && await missao(p) === 'Da tela', 'campo fora do modal aceita > e !missao');
    await solto('Da tela 2 >contratos !missao'); await toca(p, CAIXA + ' [data-qa=trocar]'); ok(await missao(p) === 'Da tela 2' && await modais(p) === 0, 'e pergunta antes de trocar');
    await p.evaluate(() => nav('metas/ver/mV')); await p.waitForTimeout(100); await p.evaluate(() => { dbPatch('dias', spHoje(), { missao_tipo: null, missao_id: null }); const e = document.createElement('i'); e.dataset.id = 'mV'; Actions['mt-nova-tarefa'](e); });
    await p.fill(INP, 'Roteiro !missao'); await p.press(INP, 'Enter'); await espera(p); ok((await acha(p, 'Roteiro')).meta_id === 'mV' && await missao(p) === 'Roteiro', 'na página da meta, !missao usa a meta da página');
    await p.context().close();
    p = await abrir({ dados: 'd.metas = [];' }); await criar(p, 'Sozinha !missao'); ok(/Sem meta-chave/.test(await texto(p, CAIXA)), 'sem nenhuma meta-chave: explica'); await confere(p, CAIXA, 'sem meta-chave');
    await toca(p, CAIXA + ' [data-qa=metas]'); await p.waitForTimeout(150); ok(!!(await acha(p, 'Sozinha')).id && await p.evaluate(() => location.hash) === '#/metas' && await modais(p) === 0, 'cria e leva para Metas'); await p.context().close();
  },
  async function adicionar() {
    let p = await abrir(); const menu = () => p.evaluate(() => { closeModal(true); Actions.fab(); });
    await menu(); ok(/Avanço de meta/.test(await texto(p, CAIXA)) && /Missão de hoje/.test(await texto(p, CAIXA)), 'menu tem os dois itens novos'); await confere(p, CAIXA, 'menu Adicionar'); await foto(p, '07-menu');
    await p.setViewportSize({ width: 360, height: 640 }); await espera(p); ok(await p.evaluate(() => { const b = document.querySelector('.box'); return b.scrollHeight <= b.clientHeight + 1 && b.getBoundingClientRect().top >= 0; }), 'menu cabe em 360x640 sem rolar'); await p.setViewportSize({ width: 390, height: 844 });
    await toca(p, '[data-act=qa-avanco]'); const l = await p.$$eval('.qa-metas button', e => e.map(x => x.dataset.id)); ok(l[0] === 'mC' && l.includes('mR') && !l.some(x => ['mV', 'mF', 'mA'].includes(x)), 'lista só metas ativas de número e não automáticas, a chave primeiro (' + l.join() + ')'); await confere(p, CAIXA, 'escolher meta do avanço'); await foto(p, '08-avanco');
    const total = () => p.evaluate(() => MetasCalc.atualManual(byId('metas', 'mC'), T('meta_registros')));
    await toca(p, '[data-act=qa-avanco-meta][data-id=mC]'); await p.fill('#mr-val', '2'); await confere(p, CAIXA, 'registro de avanço'); await toca(p, '[data-act=meta-reg-save]'); ok(await total() === 3 && await modais(p) === 0, 'somar 2 leva de 1 para 3');
    await menu(); await toca(p, '[data-act=qa-avanco]'); await toca(p, '[data-act=qa-avanco-meta][data-id=mC]'); await p.selectOption('#mr-modo', 'total'); await p.fill('#mr-val', '7'); await toca(p, '[data-act=meta-reg-save]'); ok(await total() === 7, 'informar o total 7 fica em 7'); await desfaz(p); ok(await total() === 3, 'desfazer volta para 3');
    await menu(); await toca(p, '[data-act=qa-missao]'); ok(await p.$('#ms-box [data-act=ms-pegar]') !== null && await modais(p) === 1, 'Missão de hoje abre a escolha'); await p.context().close();
    p = await abrir({ dados: 'd.metas = [];' }); await p.evaluate(() => Actions.fab()); await toca(p, '[data-act=qa-avanco]'); ok(/Ainda não há meta ativa/.test(await texto(p, CAIXA)), 'sem metas: estado vazio'); await confere(p, CAIXA, 'avanço sem metas'); await foto(p, '09-vazio');
    await toca(p, '[data-act=qa-avanco-criar]'); ok(await p.$('#mt-nome') !== null && await modais(p) === 1, 'o vazio leva a criar a meta');
    await p.evaluate(() => { closeModal(true); Actions.fab(); }); await toca(p, '[data-act=qa-missao]'); ok(await p.$(CAIXA + ' [data-r=metas]') !== null, 'missão sem meta-chave leva a Metas'); await p.context().close();
    p = await abrir({ dados: "d.metas = d.metas.filter(m => m.id === 'mV' || m.id === 'mA');" }); await p.evaluate(() => Actions.fab()); await toca(p, '[data-act=qa-avanco]'); ok(/se atualizam sozinhas/.test(await texto(p, CAIXA)), 'só metas automáticas ou de sim ou não: explica'); await p.context().close();
    p = await abrir({ dados: "d.metas = d.metas.filter(m => m.id === 'mC');" }); await p.evaluate(() => Actions.fab()); await toca(p, '[data-act=qa-avanco]'); ok(await p.$('#mr-val') !== null && await modais(p) === 1, 'com uma só meta possível, vai direto ao registro'); await p.context().close();
  },
  async function triagem() {
    const p = await abrir({ rota: 'triagem' }), c = await p.$$eval('.tg-c', e => e.map(x => x.innerText));
    ok(/Meta\s+Fechar 3 contratos/i.test(c[0]), 'triagem mostra a meta proposta'); ok(c.slice(1).every(x => !/\bMeta\b/i.test(x)) && c.length === 3, 'meta que não existe ou não veio: nada aparece');
    await confere(p, '#main', 'Triagem'); await foto(p, '10-triagem'); await p.context().close();
  }];
  // os blocos não dependem um do outro: quatro por vez
  const fila = blocos.filter(f => !process.env.SO || f.name === process.env.SO);
  await Promise.all([0, 1, 2, 3].map(async () => { while (fila.length) { const f = fila.shift(); try { await f(); } catch (e) { ok(false, f.name + ' parou: ' + e.message.split('\n').slice(0, 3).join(' ')); } } }));
  ok(!erros.length, 'sem erros de JavaScript' + (erros.length ? ': ' + [...new Set(erros)].slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(falhas ? '\n' + falhas + ' falha(s)' : '\nTodos os testes passaram'); process.exit(falhas ? 1 : 0);
})();
