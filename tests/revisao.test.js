/* Consertos da revisão independente. Uso: servidor estático em :8765 e  NODE_PATH=$(npm root -g) node tests/revisao.test.js
   FOTOS=<pasta> grava as telas a 390px. Cada bloco leva o número do item da revisão (I1 a I6, M1 a M8).
   A nuvem simulada junta colunas como o upsert do PostgREST: só mexe nas que vieram no envio. */
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const BASE = process.env.URL || 'http://localhost:8765/', MOCK = fs.readFileSync(path.join(__dirname, 'mock.js'), 'utf8');
let falhas = 0; const ok = (c, m, x) => { console.log((c ? 'ok   ' : 'FALHA ') + m + (c || x === undefined ? '' : ' — ' + JSON.stringify(x))); if (!c) falhas++; };
const erros = [];
const DADOS = `
  const base = { area_id: 'a-trab', projeto_id: null, meta_id: null, vencimento: null, hora: null, prioridade: 3, etiquetas: [], links: [], subtarefas: [], comentarios: [], concluida: false, abandonada: false, ordem: 0, criado_em: '2026-12-01T00:00:00Z' };
  const meta = (id, nome, o) => ({ id, nome, valor_alvo: 10, valor_inicial: 0, valor_atual: 0, tipo: 'numero', status: 'ativa', direcao: 'aumentar', ano: 2026, prazo: '2026-12-31', trimestres_chave: [4], concluida: false, area_id: 'a-trab', criado_em: '2026-01-05T00:00:00Z', ...o });
  const t = (id, o) => ({ ...base, id, titulo: 'Tarefa ' + id, ...o });
  d.metas = [meta('mA', 'Lançar o produto'), meta('mB', 'Correr 100 km'), meta('mC', 'Ler 12 livros'), meta('mX', 'Fora do trimestre', { trimestres_chave: [] }),
    meta('n1', 'Meia maratona', { ano: 2027, prazo: '2027-12-31', trimestres_chave: [] }), meta('n2', 'Reserva', { ano: 2027, prazo: '2027-12-31', trimestres_chave: [] }), meta('nf', 'Morar fora', { ano: 2027, prazo: '2027-12-31', trimestres_chave: [], status: 'fila' })];
  d.meta_registros = []; d.habito_registros = []; d.eventos = []; d.entrada = []; d.blocos = []; d.dias = []; d.revisoes = [];
  d.projetos = d.projetos.map(p => ({ ...p, meta_id: null }));
  d.habitos = [{ id: 'hR', nome: 'Correr', icone: null, tipo: 'diario', ativo: true, meta_id: 'mB', hora: '07:00:00', versao_minima: '10 minutos', criado_em: '2026-01-01T00:00:00Z' }];
  d.tarefas = [t('rec', { titulo: 'Fechar o mês', meta_id: 'mA', vencimento: '2026-12-20', recorrencia: { tipo: 'mensal', dia: 20 }, hora: '09:00:00', versao_minima: 'abrir a planilha' }),
    t('tA', { titulo: 'Escrever a página', meta_id: 'mA', vencimento: '2026-12-20', prioridade: 1, hora: '10:00:00', versao_minima: 'só o título' }),
    t('tB', { titulo: 'Gravar o vídeo', meta_id: 'mA', vencimento: '2026-12-28', hora: '11:00:00', versao_minima: 'um corte' }), t('tN', { titulo: 'Sem data', meta_id: 'mA', hora: '12:00:00', versao_minima: 'abrir' }), t('tF', { titulo: 'Ver vistos', meta_id: 'nf' })];
  d.configuracoes = [{ chave: 'nome', valor: 'Rafa' }];`;
(async () => {
  const b = await chromium.launch();
  /* o: { quando, dados: código sobre d, nuvem: objeto { tabela: [linhas] } que vários aparelhos dividem, semDados, rota } */
  async function abrir(o = {}) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, timezoneId: o.fuso || 'America/Sao_Paulo', locale: 'pt-BR' });
    const p = await c.newPage(); p.setDefaultTimeout(4000); p.setDefaultNavigationTimeout(30000); p.on('pageerror', e => { if (!/Access is denied/.test(e.message)) erros.push(e.message); }); p.posts = []; p.semRede = false;
    const PK = { dias: 'data', configuracoes: 'chave' };
    await p.route(/^https?:\/\/(?!localhost)/, async r => {
      const u = new URL(r.request().url()); if (!o.nuvem || p.semRede || !u.pathname.startsWith('/rest/v1/')) return r.abort();
      const t = u.pathname.replace('/rest/v1/', ''), m = r.request().method(), pk = PK[t] || 'id', N = o.nuvem; N[t] = N[t] || [];
      if (m === 'GET') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(N[t]) });
      if (m === 'PATCH') { const k = u.search.slice(1).split('=')[0], id = decodeURIComponent(u.search.split('=eq.')[1].split('&')[0]), y = (N[t] || []).find(z => String(z[k]) === id); if (!y) return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }); const x = JSON.parse(r.request().postData()); p.posts.push([t, x]); Object.assign(y, x); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ [k]: id }]) }); }
      if (m === 'POST') { for (const x of JSON.parse(r.request().postData())) { p.posts.push([t, x]); if (p.recusar && p.recusar(t, x)) return r.fulfill({ status: 400, contentType: 'application/json', body: '{"message":"recusado"}' });
        const i = N[t].findIndex(y => y[pk] === x[pk]); if (i < 0) N[t].push(x); else N[t][i] = { ...N[t][i], ...x }; } return r.fulfill({ status: 204, body: '' }); }
      if (m === 'DELETE') { const id = decodeURIComponent(u.search.split('=eq.')[1]); N[t] = N[t].filter(y => String(y[pk]) !== id); return r.fulfill({ status: 204, body: '' }); }
      return r.fulfill({ status: 200, body: '[]' });
    });
    await p.clock.install({ time: new Date((o.quando || '2026-12-15T09:20') + ':00-03:00') });
    await p.addInitScript(`if (!localStorage.getItem('lifeos.dados')) { ${MOCK}; const d = { ...window.__MOCK }; ${DADOS} ${o.dados || ''}; localStorage.setItem('lifeos.dados', JSON.stringify(d)); localStorage.setItem('lifeos.flags', JSON.stringify({ onboarded: true, seeded: true })); }`);
    await p.goto(BASE + '#/' + (o.rota || 'hoje')); await p.waitForFunction(() => window.Missao && document.querySelector('#main > *')); await p.waitForTimeout(150);
    if (o.nuvem) { // entra na conta; o primeiro aparelho enche a nuvem
      if (!(o.nuvem.tarefas || []).length) Object.assign(o.nuvem, await p.evaluate(() => JSON.parse(JSON.stringify(S.data))));
      await entrar(p);
    }
    return p;
  }
  const entrar = p => p.evaluate(async () => { LifeOSAuth.state = { ready: true, user: { id: 'u1', email: 'a@b.c' }, session: { access_token: 'x' } }; CFG.url = 'https://x.supabase.co'; CFG.key = 'k'; S.syncPausado = false; await pullAll(true); render(); });
  const enviar = p => p.evaluate(async () => { await flush(true); for (let i = 0; i < 40 && (S.queue.length || S.flushing); i++) { await new Promise(r => setTimeout(r, 50)); await flush(true); } });
  const puxar = p => p.evaluate(async () => { const r = await pullAll(true); render(); return r; });
  const linha = (p, t, id) => p.evaluate(([t, id]) => { const r = byId(t, id); return r ? { ...r } : null; }, [t, id]);
  const tar = (p, id) => linha(p, 'tarefas', id);
  const def = (p, tipo, id) => p.evaluate(([a, i]) => { Missao.definir(a, i, {}); render(); }, [tipo, id]);
  const toca = async (p, s) => { await p.locator(s).first().tap(); await p.waitForTimeout(80); };
  const age = (p, a, ds) => p.evaluate(([a, ds]) => { const e = document.createElement('button'); Object.assign(e.dataset, ds || {}); Actions[a](e); }, [a, ds]);
  const desfaz = async p => { await p.evaluate(() => [...document.querySelectorAll('.toast button')].pop().click()); await p.waitForTimeout(60); };
  const aviso = p => p.evaluate(() => [...document.querySelectorAll('.toast')].map(t => t.innerText).join(' | '));
  const txt = (p, s = '#main') => p.$eval(s, e => e.innerText);
  const ir = async (p, r) => { await p.evaluate(x => nav(x), r); await p.waitForTimeout(120); };
  const series = p => p.evaluate(() => T('tarefas').filter(t => t.titulo === 'Fechar o mês').map(t => t.vencimento + (t.concluida ? ' feita' : '')).sort().join(','));
  const chaves = (p, a, t) => p.evaluate(([a, t]) => MetasCalc.metasChave(T('metas'), MetasCalc.limitesTrimestre(a, t).ini).map(m => m.id).sort().join(','), [a, t]);
  const foto = async (p, n) => { if (process.env.FOTOS) { await p.waitForTimeout(400); await p.screenshot({ path: path.join(process.env.FOTOS, n + '.png') }); } };
  const TOPO = '#overlays .overlay:last-child .box';
  async function confere(p, raiz, nome) {
    const ruins = [];
    for (const width of [360, 390, 430]) { await p.setViewportSize({ width, height: 844 }); await p.waitForTimeout(80);
      ruins.push(...await p.evaluate(([raiz, w]) => { const out = [], R = document.querySelector(raiz); if (!R) return ['sem ' + raiz];
        if (document.documentElement.scrollWidth > w || R.scrollWidth > R.clientWidth + 1) out.push(w + ': rolagem horizontal');
        if (/[\u2190-\u21ff\u2300-\u23ff\u25a0-\u27bf\u2b00-\u2bff\u{1F000}-\u{1FFFF}]/u.test(R.innerText)) out.push(w + ': glifo');
        for (const e of R.querySelectorAll('button')) { const r = e.getBoundingClientRect(); if (r.width && !e.closest('.pg-h,.tr') && (r.height < 43.5 || r.width < 43.5 || r.right > w + 1)) out.push(w + ': alvo ' + (e.dataset.act || e.innerText) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); }
        return out; }, [raiz, width])); }
    await p.setViewportSize({ width: 390, height: 844 }); ok(!ruins.length, nome + ': 360/390/430 sem rolagem, sem glifo, alvos de 44px', [...new Set(ruins)].slice(0, 4));
  }

  const blocos = [
  async function I1a_data_original() {
    let p = await abrir(); await def(p, 'tarefa', 'rec');
    ok((await tar(p, 'rec')).vencimento === '2026-12-15', 'I1a: a recorrente do dia 20 vem para hoje como missão');
    await p.evaluate(() => concluirTarefa('rec')); await p.waitForTimeout(60);
    ok(await series(p) === '2026-12-15 feita,2027-01-20', 'I1a: feita em 15/12, a próxima é 20/01/2027', await series(p));
    const px = await p.evaluate(() => T('tarefas').find(t => t.titulo === 'Fechar o mês' && !t.concluida).recorrencia);
    ok(JSON.stringify(px) === '{"tipo":"mensal","dia":20}', 'I1a: a próxima recebe só a regra', px);
    await p.context().close();
    p = await abrir(); await def(p, 'tarefa', 'rec'); await p.evaluate(() => abrirTarefa('rec')); await p.fill('#td-titulo', 'Fechar o mês'); await p.evaluate(() => Actions['td-save']());
    await p.evaluate(() => concluirTarefa('rec')); ok(/2027-01-20/.test(await series(p)), 'I1a: editar o título não perde a data original', await series(p)); await p.context().close();
    p = await abrir(); await def(p, 'tarefa', 'rec'); await p.evaluate(() => abrirTarefa('rec')); await age(p, 'td-rec-pular');
    const pul = await tar(p, 'rec'); ok(pul.vencimento === '2027-01-20' && !pul.recorrencia.data_original, 'I1a: "Pular esta" também conta da data original', pul.vencimento); await p.context().close();
    p = await abrir({ dados: "d.tarefas.push(t('dia', { titulo: 'Diária', meta_id: 'mA', vencimento: '2026-12-15', recorrencia: { tipo: 'diaria' } }));" }); await p.evaluate(() => concluirTarefa('dia'));
    ok(await p.evaluate(() => T('tarefas').some(t => t.titulo === 'Diária' && t.vencimento === '2026-12-16')), 'I1a: a diária feita no dia continua indo para amanhã'); await p.context().close();
  },
  async function I1a_foco() {
    const p = await abrir({ quando: '2026-12-13T19:00', rota: 'revisao/semanal' }); await p.evaluate(() => fsEditaSemana(fsFimNaTela(), r => { r.focos = [{ id: 'rec' }]; })); await age(p, 'fs-concluir');
    ok((await tar(p, 'rec')).vencimento === '2026-12-14', 'I1a: foco vem para a segunda'); await p.evaluate(() => concluirTarefa('rec'));
    ok(/2027-01-20/.test(await series(p)) && !/2026-12-20/.test(await series(p)), 'I1a: foco recorrente concluído não renasce em 20/12', await series(p)); await p.context().close();
  },
  async function I1b_trocar() {
    const p = await abrir(); await def(p, 'tarefa', 'tA'); await toca(p, '[data-act=ms-escolher]'); await toca(p, TOPO + ' [data-act=ms-buscar]'); await toca(p, TOPO + ' [data-act=ms-pegar][data-id=tB]');
    ok(/volta para 20\/12\?/.test(await txt(p, TOPO)), 'I1b: ao trocar, pergunta se a anterior volta para 20/12', await txt(p, TOPO)); await confere(p, TOPO, 'I1b: pergunta da troca'); await foto(p, 'i1b-trocar');
    await toca(p, '[data-act=ms-devolver].primary');
    ok((await tar(p, 'tA')).vencimento === '2026-12-20' && (await tar(p, 'tB')).vencimento === '2026-12-15', 'I1b: o padrão devolve a anterior e traz a nova', [(await tar(p, 'tA')).vencimento]);
    await desfaz(p); const m = await p.evaluate(() => Missao.hoje().id); ok(m === 'tA' && (await tar(p, 'tA')).vencimento === '2026-12-15' && (await tar(p, 'tB')).vencimento === '2026-12-28', 'I1b: Desfazer devolve missão e datas', m);
    await toca(p, '[data-act=ms-escolher]'); await toca(p, TOPO + ' [data-act=ms-buscar]'); await toca(p, TOPO + ' [data-act=ms-pegar][data-id=tB]'); await toca(p, '[data-act=ms-devolver][data-v=fica]');
    ok((await tar(p, 'tA')).vencimento === '2026-12-15', 'I1b: dá para deixar a anterior para hoje');
    await def(p, 'tarefa', 'tN'); ok((await tar(p, 'tB')).vencimento === '2026-12-28', 'I1b: sem pergunta (outras telas), vale o padrão'); await def(p, 'rotina', 'hR'); ok((await tar(p, 'tN')).vencimento === null, 'I1b: a que não tinha data volta a ficar sem data'); await p.context().close();
  },
  async function I1b_comando() {
    const p = await abrir(); await def(p, 'tarefa', 'tA'); await p.evaluate(() => { const i = document.createElement('div'); i.id = 'x-qa'; i.innerHTML = quickAddHTML({ meta_id: 'mA' }); document.querySelector('#main').prepend(i); });
    await p.fill('#x-qa .qa-inp', 'Nova missão !missao'); await p.press('#x-qa .qa-inp', 'Enter'); await p.waitForTimeout(150);
    ok(/volta para 20\/12/.test(await txt(p, TOPO)), 'I1b: o !missao também diz que a anterior volta', await txt(p, TOPO)); await toca(p, '[data-qa=trocar]'); ok((await tar(p, 'tA')).vencimento === '2026-12-20', 'I1b: trocada pelo !missao, a anterior volta'); await p.context().close();
  },
  async function I1c_focos() {
    const p = await abrir({ quando: '2026-12-13T19:00', rota: 'revisao/semanal' }); await p.evaluate(() => fsEditaSemana(fsFimNaTela(), r => { r.passo = 3; r.q1 = 'Dormi bem'; r.focos = [{ id: 'tA' }, { id: 'tB' }]; }));
    await p.evaluate(() => fsRedesenha()); const t = await txt(p);
    ok(/prazo muda de 20\/12 para 14\/12/.test(t) && /prazo muda de 28\/12 para 14\/12; prioridade sobe de P3 para P2/.test(t), 'I1c: a tela mostra a mudança de prazo e de prioridade'); await confere(p, '#main', 'I1c: focos'); await foto(p, 'i1c-focos');
    await toca(p, '[data-act=fs-concluir]'); let a = await tar(p, 'tA'), c = await tar(p, 'tB');
    ok(a.prioridade === 1 && c.prioridade === 2 && a.vencimento === '2026-12-14', 'I1c: a P1 continua P1', [a.prioridade, c.prioridade]); ok(/Desfazer reabre a semana/.test(await aviso(p)), 'I1c e M4: o aviso diz o que o Desfazer faz', await aviso(p)); await foto(p, 'i1c-desfazer');
    await desfaz(p); a = await tar(p, 'tA'); c = await tar(p, 'tB');
    ok(a.vencimento === '2026-12-20' && c.vencimento === '2026-12-28' && c.prioridade === 3 && await p.evaluate(() => T('revisoes').length === 0 && fsRascunhoSemana(fsFimNaTela()).q1 === 'Dormi bem'), 'I1c: Desfazer devolve prazos, prioridade, revisão e rascunho', [a.vencimento, c.vencimento]); await p.context().close();
  },
  async function I2_reabrir() {
    let p = await abrir(); await def(p, 'tarefa', 'rec');
    for (let i = 0; i < 2; i++) { await toca(p, '[data-act=ms-feita]'); if (!i) await toca(p, '[data-act=ms-mudar]'); }
    ok(await series(p) === '2026-12-15 feita,2027-01-20', 'I2: Feita, Mudar resposta, Feita cria uma próxima só', await series(p));
    await age(p, 'tt-concluir', { id: 'rec' }); ok(await series(p) === '2026-12-15', 'I2: desmarcar pelo círculo tira a próxima intocada', await series(p)); await p.context().close();
    p = await abrir({ dados: "d.tarefas.push(t('c1', { titulo: 'Fechar o mês', vencimento: '2026-12-15', recorrencia: { tipo: 'mensal', dia: 15 } })); d.tarefas = d.tarefas.filter(x => x.id !== 'rec');" });
    await p.evaluate(() => concluirTarefa('c1')); await p.evaluate(() => { const n = T('tarefas').find(t => t.vencimento === '2027-01-15'); dbPatch('tarefas', n.id, { comentarios: [{ texto: 'levar recibo' }] }); }); await age(p, 'task-toggle', { id: 'c1' });
    ok(await series(p) === '2026-12-15,2027-01-15' && /já foi mexida e continua/.test(await aviso(p)), 'I2: a próxima mexida fica na lista, com aviso', [await series(p), await aviso(p)]);
    await p.evaluate(() => concluirTarefa('c1')); ok(await series(p) === '2026-12-15 feita,2027-01-15', 'I2: concluir de novo não duplica a que ficou', await series(p)); await p.context().close();
    const N = {}; p = await abrir({ nuvem: N }); await p.evaluate(() => concluirTarefa('rec')); await enviar(p);
    for (const x of N.tarefas) if (x.recorrencia) x.recorrencia = Object.fromEntries(Object.entries(x.recorrencia).reverse()); // o jsonb volta com as chaves em outra ordem
    await puxar(p); await p.evaluate(() => reabrirTarefa('rec')); await enviar(p); ok(N.tarefas.filter(t => t.titulo === 'Fechar o mês').length === 1, 'I2: depois de ir e voltar da nuvem, reabrir ainda reconhece a próxima', N.tarefas.filter(t => t.titulo === 'Fechar o mês').length); await p.context().close();
  },
  async function I3_limite() {
    let p = await abrir({ rota: 'metas', dados: "d.metas.push(meta('mD', 'Quarta meta', { trimestres_chave: [] }));" });
    await p.evaluate(() => { mtAplicar([{ t: 'metas', id: 'mA', patch: { status: 'encerrada', concluida: false } }], 'Meta encerrada.'); dbPatch('metas', 'mD', { trimestres_chave: [4] }); }); await desfaz(p);
    ok(await chaves(p, 2026, 4) === 'mB,mC,mD' && (await linha(p, 'metas', 'mA')).status === 'ativa', 'I3: Desfazer devolve a meta sem o trimestre lotado', await chaves(p, 2026, 4)); ok(/voltou sem o 4º trimestre/.test(await aviso(p)), 'I3: e avisa', await aviso(p));
    await p.evaluate(() => { dbPatch('metas', 'mB', { trimestres_chave: [3, 4] }); }); await age(p, 'meta-del', { id: 'mB' }); await p.evaluate(() => dbPatch('metas', 'mA', { trimestres_chave: [4] })); await desfaz(p);
    ok(await chaves(p, 2026, 4) === 'mA,mC,mD' && JSON.stringify((await linha(p, 'metas', 'mB')).trimestres_chave) === '[3]', 'I3: o Desfazer da exclusão também respeita, e guarda o 3º trimestre', await chaves(p, 2026, 4));
    await p.evaluate(() => { mtAplicar([{ t: 'metas', id: 'mC', patch: { nome: 'Ler 20 livros' } }], 'ok'); dbPatch('metas', 'mB', { trimestres_chave: [4] }); }); await desfaz(p); // já eram 4, e o Desfazer não mexeu nisso
    ok(await chaves(p, 2026, 4) === 'mA,mB,mC,mD', 'I3: Desfazer de outra coisa não tira meta-chave'); await ir(p, 'hoje'); await ir(p, 'metas');
    ok(/está com 4 metas-chave/.test(await txt(p)), 'I3: com 4, a tela Metas pede para escolher'); await confere(p, '#main', 'I3: aviso de 4 metas'); await p.evaluate(() => document.querySelectorAll('.toast').forEach(t => t.remove())); await foto(p, 'i3-quatro');
    await toca(p, '[data-act=mt-excesso]'); await foto(p, 'i3-escolher'); await toca(p, '[data-sai=mD]'); ok(await chaves(p, 2026, 4) === 'mA,mB,mC' && !/está com 4/.test(await txt(p)), 'I3: a escolhida sai e o aviso some'); await p.context().close();
  },
  async function I4_agenda() {
    const N = {}, p = await abrir({ nuvem: N, quando: '2026-12-16T10:00', rota: 'revisao/trimestre' });
    const montar = (p, e, aj, dec) => p.evaluate(([e, aj, dec]) => { fsEditaTri(fsTriNaTela(), r => { r.passo = 3; r.escolha = e; r.ajustes = aj; r.decisoes = dec; r.frase = 'Menos frentes'; }); fsRedesenha(); }, [e, aj, dec]);
    await montar(p, ['mA', 'n1', 'nf'], { mA: '2027-06-30' }, { mB: 'batida', mC: 'encerrada' }); ok(/entram em vigor em 01\/01\/2027/.test(await txt(p)), 'I4: a tela diz que nada muda agora'); await confere(p, '#main', 'I4: passo 3'); await toca(p, '[data-act=fs-tri-concluir]');
    ok(await chaves(p, 2026, 4) === 'mA,mB,mC' && await chaves(p, 2027, 1) === '' && (await linha(p, 'metas', 'nf')).status === 'fila' && (await linha(p, 'metas', 'mA')).ano === 2026, 'I4: em dezembro as metas de 2026 continuam valendo', await chaves(p, 2026, 4));
    ok(/Agendado para 01\/01\/2027/.test(await txt(p)), 'I4: a revisão guardada mostra o agendamento'); await ir(p, 'metas'); let t = await txt(p); ok(/Agendado para 01\/01\/2027/.test(t) && /passa para 2027, novo prazo 30\/06\/2027/.test(t) && /marcada como batida/.test(t) && /encerrada/.test(t), 'I4: a tela Metas mostra o que está agendado', t.slice(0, 700)); await confere(p, '#main', 'I4: Metas com agendamento'); await foto(p, 'i4-agendado');
    // refazer antes da virada substitui
    await ir(p, 'revisao/trimestre/2026-4'); ok(await p.evaluate(() => { const r = fsRascunhoTri('2026-4'); return r.escolha.join() + '|' + r.decisoes.mB + '|' + r.ajustes.mA; }) === 'mA,n1,nf|batida|2027-06-30', 'I4: refazer traz as escolhas agendadas');
    await montar(p, ['mA', 'n2'], { mA: '2027-06-30' }, { mB: 'batida' }); await age(p, 'fs-tri-concluir'); await enviar(p);
    ok(N.configuracoes.filter(c => c.chave.startsWith('trimestre_agendado')).length === 1 && N.revisoes.length === 1, 'I4: refazer substitui, sem duplicar');
    // três aparelhos na virada: o 1º e o 2º com rede, o 3º parado em dezembro e sem rede
    const p3 = await abrir({ nuvem: N, quando: '2026-12-30T10:00' }); p3.semRede = true;
    await p.context().close();
    const q = await abrir({ nuvem: N, quando: '2026-12-31T23:58', rota: 'metas' }); ok(await chaves(q, 2026, 4) === 'mA,mB,mC', 'I4: em 31/12 às 23h58 ainda vale 2026');
    await q.clock.fastForward('03:00'); await q.waitForFunction(() => !fsAgendas().length).catch(() => {}); await enviar(q); const novas = await chaves(q, 2027, 1);
    ok(novas === 'mA,n2' && (await linha(q, 'metas', 'mB')).status === 'batida' && (await linha(q, 'metas', 'mC')).status === 'ativa' && (await linha(q, 'metas', 'mA')).prazo === '2027-06-30' && (await linha(q, 'metas', 'mA')).ano === 2027, 'I4: na virada, com a tela aberta, as escolhas entram sozinhas', novas);
    ok(!!N.configuracoes.find(c => c.chave === 'trimestre_agendado:2027-1').valor.aplicado && N.metas.find(m => m.id === 'n2').trimestres_chave.join() === '1', 'I4: a nuvem recebe as metas e a marca de aplicado');
    await q.evaluate(() => dbPatch('metas', 'n2', { trimestres_chave: [] })); await enviar(q); // mudou de ideia em janeiro
    await p3.clock.setSystemTime(new Date('2027-01-02T10:00:00-03:00')); await p3.evaluate(() => fsAgendaConferir()); await p3.waitForTimeout(200);
    ok(await chaves(p3, 2027, 1) === 'mA,n2' && await p3.evaluate(() => S.queue.length) === 0, 'I4: sem rede, o aparelho mostra o trimestre novo e não põe nada na fila', [await chaves(p3, 2027, 1), await p3.evaluate(() => S.queue.length)]);
    p3.semRede = false; p3.posts.length = 0; await puxar(p3); await enviar(p3);
    ok(await chaves(p3, 2027, 1) === 'mA' && !p3.posts.some(x => x[0] === 'metas'), 'I4: de volta à rede, não aplica de novo nem desfaz o que foi mudado', await chaves(p3, 2027, 1)); await q.context().close(); await p3.context().close();
  },
  async function I4_bordas() {
    const AG = (metas, x) => `d.configuracoes.push({ chave: 'trimestre_agendado:2027-1', valor: { ano: 2027, tri: 1, ini: '2027-01-01', em: 'x', aplicado: null, metas: ${JSON.stringify(metas)} } }); ${x || ''}`;
    const k = (id, de, para, chave = true) => ({ id, nome: id, chave, de: { status: 'ativa', ano: 2027, prazo: '2027-12-31', ...de }, para: para || {} });
    const antigo = (id, para) => k(id, { ano: 2026, prazo: '2026-12-31' }, para);
    let p = await abrir({ quando: '2027-01-01T00:30', dados: AG([k('n1'), k('sumiu'), antigo('mB', { ano: 2027, prazo: '2027-12-31' }), k('nf', { status: 'fila' }, { status: 'ativa' })], "d.metas.find(m => m.id === 'mB').status = 'batida'; d.metas.find(m => m.id === 'mB').concluida = true; d.tarefas = d.tarefas.filter(t => t.id !== 'tF');") }); await p.waitForTimeout(500);
    const mB = await linha(p, 'metas', 'mB'); ok(await chaves(p, 2027, 1) === 'n1' && await linha(p, 'metas', 'sumiu') === null && mB.status === 'batida' && mB.ano === 2026, 'I4: meta apagada ou batida no meio-tempo não quebra nem volta', await chaves(p, 2027, 1));
    ok((await linha(p, 'metas', 'nf')).status === 'fila' && /Morar fora \(está sem rotina, projeto ou tarefa\)/.test(await aviso(p)), 'I4: a da fila que ficou sem nada ligado não é ativada, e a tela diz', await aviso(p)); await foto(p, 'i4-entrou');
    await p.evaluate(() => dbPatch('metas', 'n1', { trimestres_chave: [] })); await p.waitForTimeout(700); await p.reload(); await p.waitForTimeout(500); ok(await chaves(p, 2027, 1) === '', 'I4: reabrir o app não aplica de novo'); await p.context().close();
    // edição sem rede depois da aplicação local
    const N = {}; p = await abrir({ nuvem: N, quando: '2026-12-30T10:00', dados: AG([k('n1'), k('n2')]) }); p.semRede = true; await p.clock.setSystemTime(new Date('2027-01-02T10:00:00-03:00')); await p.evaluate(() => fsAgendaConferir()); ok(await chaves(p, 2027, 1) === 'n1,n2', 'I4: aplicação local'); await p.evaluate(() => dbPatch('metas', 'n1', { trimestres_chave: [] }));
    p.semRede = false; await puxar(p); await enviar(p); await puxar(p); ok(await chaves(p, 2027, 1) === 'n2' && N.metas.find(m => m.id === 'n2').trimestres_chave.join() === '1' && !N.metas.find(m => m.id === 'n1').trimestres_chave.length, 'I4: o que a pessoa mudou sem rede vale; o resto é aplicado na nuvem', await chaves(p, 2027, 1)); await p.context().close();
    // marcadas à mão entre a revisão e a virada: nunca passa de 3
    p = await abrir({ quando: '2027-01-01T08:00', dados: AG([k('n1'), k('n2')], "for (const i of ['z1', 'z2']) d.metas.push(meta(i, i, { ano: 2027, prazo: '2027-12-31', trimestres_chave: [1] }));") }); await p.waitForTimeout(500); ok(await chaves(p, 2027, 1) === 'n1,z1,z2' && /já havia 3 metas-chave/.test(await aviso(p)), 'I4: com metas marcadas à mão no meio-tempo, para em 3 e avisa', await chaves(p, 2027, 1)); await p.context().close();
    // 23h30 de 31/12 em São Paulo já é dia 1º em UTC
    p = await abrir({ quando: '2026-12-31T23:30', fuso: 'UTC', dados: AG([k('n1')]) }); await p.waitForTimeout(400); ok(await chaves(p, 2027, 1) === '', 'I4: a virada é a de São Paulo, não a do aparelho'); await p.context().close();
    // revisão feita já em janeiro: na hora. E em outro trimestre do mesmo ano, agendada
    p = await abrir({ quando: '2027-01-05T10:00', rota: 'revisao/trimestre' }); await p.evaluate(() => fsEditaTri(fsTriNaTela(), r => { r.escolha = ['n1']; r.decisoes = { mB: 'batida' }; })); await age(p, 'fs-tri-concluir'); ok(await chaves(p, 2027, 1) === 'n1' && (await linha(p, 'metas', 'mB')).status === 'batida' && await p.evaluate(() => fsAgendas().length) === 0, 'I4: feita já no trimestre novo, vale na hora'); await p.context().close();
    p = await abrir({ quando: '2026-09-30T10:00', rota: 'revisao/trimestre', dados: "for (const m of d.metas) if (m.trimestres_chave.length) m.trimestres_chave = [3];" }); await p.evaluate(() => fsEditaTri(fsTriNaTela(), r => { r.escolha = ['mA', 'mX']; r.decisoes = { mB: 'encerrada' }; })); await age(p, 'fs-tri-concluir');
    ok(await chaves(p, 2026, 3) === 'mA,mB,mC' && (await linha(p, 'metas', 'mB')).status === 'ativa', 'I4: do 3º para o 4º, o 3º vale até 30/09'); await p.clock.setSystemTime(new Date('2026-10-01T08:00:00-03:00')); await p.evaluate(() => fsAgendaConferir()); ok(await chaves(p, 2026, 4) === 'mA,mX' && JSON.stringify((await linha(p, 'metas', 'mA')).trimestres_chave) === '[3,4]', 'I4: em 01/10 entram as do 4º, sem apagar o 3º', await chaves(p, 2026, 4)); await p.context().close();
  },
  async function I5_icone() {
    const p = await abrir({ rota: 'habitos', dados: "d.habitos.push({ ...d.habitos[0], id: 'hQ', nome: 'Beber água', icone: undefined, tipo: 'quantidade', meta_quantidade: 8 });" });
    ok(!/undefined|null/.test(await txt(p)) && await p.$$eval('#main .fa-repeat', e => e.length) >= 2, 'I5: rotina sem ícone aparece com o padrão', (await txt(p)).slice(0, 200)); await foto(p, 'i5-rotinas');
    const ic = await p.evaluate(() => { const ops = [{ op: 'criar', t: 'habitos', id: 'novo', rotulo: 'x', row: { id: 'novo', nome: 'Importada', tipo: 'diario', ativo: true } }]; ImportarMetas.gravar({ ops }); return byId('habitos', 'novo').icone; });
    ok(/^<i class="fa-solid fa-repeat"/.test(ic || ''), 'I5: a rotina importada recebe o ícone do Font Awesome', ic); await age(p, 'hab-marcar', { id: 'hQ' }); ok(!/undefined|null/.test(await txt(p, TOPO)), 'I5: o modal de quantidade também'); await p.context().close();
  },
  async function I6_nao_deu() {
    const naoDeu = async (p, k) => { await toca(p, '[data-act=ms-nao]'); await toca(p, TOPO + ' [data-act=ms-motivo][data-k=' + k + ']'); };
    let p = await abrir({ quando: '2026-12-31T20:00' }); await def(p, 'tarefa', 'tA'); await naoDeu(p, 'tempo'); ok(/não é meta-chave nesse dia/.test(await txt(p, TOPO)), 'I6: o modal explica que não vira missão', await txt(p, TOPO)); await foto(p, 'i6-nao-vira');
    await p.fill('#ms-hora', '08:00'); await toca(p, TOPO + ' button[type=submit]'); ok((await tar(p, 'tA')).vencimento === '2027-01-01' && !((await linha(p, 'dias', '2027-01-01')) || {}).missao_id, 'I6: 31/12 para 01/01 só remarca'); ok(/Não vira a missão de amanhã/.test(await aviso(p)), 'I6: e avisa', await aviso(p)); await p.context().close();
    p = await abrir(); await def(p, 'tarefa', 'tA'); await p.evaluate(() => { dbPatch('tarefas', 'tA', { meta_id: null }); render(); }); await naoDeu(p, 'energia'); await p.fill('#ms-hora', '08:00'); await toca(p, TOPO + ' button[type=submit]'); ok(!((await linha(p, 'dias', '2026-12-16')) || {}).missao_id && /não está ligada a uma meta/.test(await aviso(p)), 'I6: item sem meta só é remarcado', await aviso(p)); await p.context().close();
    p = await abrir(); await def(p, 'tarefa', 'tA'); await naoDeu(p, 'energia'); await p.fill('#ms-hora', '08:00'); await toca(p, TOPO + ' button[type=submit]'); ok((await linha(p, 'dias', '2026-12-16')).missao_id === 'tA', 'I6: com meta-chave no dia, continua virando missão');
    await toca(p, '[data-act=ms-mudar]'); ok((await tar(p, 'tA')).vencimento === '2026-12-15' && !(await linha(p, 'dias', '2026-12-16')).missao_id, 'M2: mudar o "não deu" devolve a data e tira a missão de amanhã'); await p.context().close();
    p = await abrir({ quando: '2026-12-31T20:00', dados: "d.configuracoes.push({ chave: 'trimestre_agendado:2027-1', valor: { ano: 2027, tri: 1, ini: '2027-01-01', em: 'x', aplicado: null, metas: [{ id: 'mA', nome: 'x', chave: true, de: { status: 'ativa', ano: 2026, prazo: '2026-12-31' }, para: { ano: 2027, prazo: '2027-12-31' } }] } });" });
    await def(p, 'tarefa', 'tA'); await naoDeu(p, 'energia'); await p.fill('#ms-hora', '08:00'); await toca(p, TOPO + ' button[type=submit]'); ok(((await linha(p, 'dias', '2027-01-01')) || {}).missao_id === 'tA', 'I6: conta com a meta-chave já agendada para o trimestre novo'); await p.context().close();
  },
  async function M1_toast() {
    const p = await abrir(); await def(p, 'tarefa', 'tA');
    await p.evaluate(() => { toast('Um aviso comprido o bastante para ocupar duas linhas na tela de 390px.', { undo: () => {}, ms: 60000 }); document.querySelector('[data-act=ms-nao]').click(); }); await p.waitForTimeout(350); await foto(p, 'm1-toast');
    const livre = await p.evaluate(() => [...document.querySelectorAll('#overlays .box button')].every(x => { const r = x.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); const t = document.querySelector('.toast').getBoundingClientRect(); return (x === e || x.contains(e)) && (t.bottom <= r.top || t.top >= r.bottom || t.right <= r.left || t.left >= r.right); }));
    ok(livre && await p.$$eval('#overlays .box button', e => e.length) > 3, 'M1: o aviso não cobre os botões do modal'); ok(await p.$eval('.toast button', x => { const r = x.getBoundingClientRect(); return x === document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) && r.right <= x.closest('.toast').getBoundingClientRect().right && r.width >= 44 && r.height >= 44; }), 'M1: Desfazer com 44px e sem nada por cima, dentro do aviso'); await p.context().close();
  },
  async function M2_M3_mudar() {
    let p = await abrir(); await def(p, 'tarefa', 'rec'); await toca(p, '[data-act=ms-minima]'); ok((await tar(p, 'rec')).vencimento === '2026-12-16', 'M2: a mínima passa a tarefa para amanhã'); await toca(p, '[data-act=ms-mudar]');
    ok((await tar(p, 'rec')).vencimento === '2026-12-15', 'M2: mudar a resposta devolve o vencimento', (await tar(p, 'rec')).vencimento); await toca(p, '[data-act=ms-feita]'); ok(/2027-01-20/.test(await series(p)), 'M2: e a série continua contando de 20/12', await series(p)); await p.context().close();
    p = await abrir(); await def(p, 'tarefa', 'tA'); await toca(p, '[data-act=ms-nao]'); await toca(p, TOPO + ' [data-k=sentido]'); await toca(p, '[data-act=ms-abandonar]'); ok((await tar(p, 'tA')).abandonada === true, 'M3: abandonada'); ok(/traz a tarefa de volta/.test(await aviso(p)), 'M4: o aviso diz o que o Desfazer devolve', await aviso(p));
    await toca(p, '[data-act=ms-mudar]'); await toca(p, '[data-act=ms-feita]'); const t = await tar(p, 'tA'); ok(t.concluida && !t.abandonada, 'M3: Feita depois de abandonar não fica nas duas situações', [t.concluida, t.abandonada]); await p.context().close();
  },
  async function M5_voltar() {
    const p = await abrir({ rota: 'metas' }); await ir(p, 'geral'); await ir(p, 'metas');
    const n = () => p.evaluate(() => document.querySelectorAll('#overlays .overlay').length), hash = () => p.evaluate(() => location.hash);
    await p.evaluate(() => modal('<p>um</p>')); await p.waitForTimeout(60); await p.evaluate(() => new Promise(r => { closeModal(); Promise.resolve().then(() => Promise.resolve()).then(() => { modal('<p>dois</p>'); r(); }); })); await p.waitForTimeout(300); // aberto com o history.go do fechamento ainda no ar
    await p.goBack().catch(() => {}); await p.waitForTimeout(200); ok(await n() === 0 && await hash() === '#/metas', 'M5: Voltar fecha o modal aberto logo depois de outro fechar, sem sair da tela', [await n(), await hash()]);
    await p.evaluate(() => { modal('<p>a</p>'); modal('<p>b</p>'); modal('<p>c</p>'); }); await p.waitForTimeout(100); await p.evaluate(() => { closeModal(); closeModal(); }); await p.waitForTimeout(200); await p.evaluate(() => modal('<p>d</p>')); await p.waitForTimeout(100);
    await p.goBack().catch(() => {}); await p.waitForTimeout(150); ok(await txt(p, '#overlays') === 'a' && await hash() === '#/metas', 'M5: fecha só o de cima'); await p.goBack().catch(() => {}); await p.waitForTimeout(150); ok(await n() === 0 && await hash() === '#/metas', 'M5: depois o de baixo'); await p.goBack().catch(() => {}); await p.waitForTimeout(150); ok(await hash() === '#/geral', 'M5: sem modal, volta de tela', await hash()); await p.context().close();
  },
  async function M6_dias() {
    const N = {}, a = await abrir({ nuvem: N, dados: "d.dias = [{ data: '2026-12-15', energia: null, humor: null, nota: null, planejado: false, encerrado: false }];" }), c = await abrir({ nuvem: N });
    const dia = () => N.dias.find(d => d.data === '2026-12-15');
    await a.evaluate(() => dbUpsert('dias', { ...byId('dias', '2026-12-15'), energia: 4, humor: 5, nota: 'bom dia' })); await enviar(a); await c.evaluate(() => { S.syncPausado = false; Missao.definir('tarefa', 'tA', {}); }); await enviar(c);
    ok(dia().energia === 4 && dia().nota === 'bom dia' && dia().missao_id === 'tA', 'M6: aparelho desatualizado não apaga energia, humor e nota', dia());
    await c.evaluate(() => dbPatch('dias', '2026-12-15', { humor: 1 })); await puxar(c); const l = await linha(c, 'dias', '2026-12-15'); ok(l.energia === 4 && l.humor === 1, 'M6: na leitura, junta o da nuvem com o que está na fila', l);
    // fila: união; e null explícito apaga
    c.semRede = true; const fila = await c.evaluate(() => { S.queue = []; S.syncPausado = true; dbPatch('dias', '2026-12-15', { energia: 2 }); dbPatch('dias', '2026-12-15', { nota: null }); return S.queue.flatMap(q => q.rows); });
    ok(JSON.stringify(fila) === '[{"data":"2026-12-15","energia":2,"nota":null}]', 'M6: itens da fila se juntam pela união das colunas', fila); c.semRede = false; await enviar(c); ok(dia().energia === 2 && dia().nota === null && dia().humor === 1, 'M6: apagar a nota de propósito chega à nuvem', dia());
    // criação nos dois aparelhos
    await a.evaluate(() => dbUpsert('dias', { data: '2026-12-16', energia: 3 })); await c.evaluate(() => dbUpsert('dias', { data: '2026-12-16', planejado: true })); await enviar(a); await enviar(c); const n = N.dias.find(d => d.data === '2026-12-16'); ok(n.energia === 3 && n.planejado === true, 'M6: o mesmo dia criado nos dois junta as colunas', n);
    // quarentena: fica visível, sem cobrir o que veio depois, e volta só com as colunas dela
    c.recusar = (t, x) => t === 'dias' && x.humor === 3; await c.evaluate(() => dbPatch('dias', '2026-12-15', { humor: 3 })); await enviar(c); await a.evaluate(() => dbPatch('dias', '2026-12-15', { energia: 5 })); await enviar(a); await puxar(c); let q = await linha(c, 'dias', '2026-12-15'); ok(q.humor === 3 && q.energia === 5, 'M6: recusado continua visível sem esconder o resto', q);
    c.recusar = null; await c.evaluate(() => { const [d] = S.deadQueue.splice(0, 1); reenfileirarMorto(d); }); await enviar(c); ok(dia().humor === 3 && dia().energia === 5, 'M6: reenviar o recusado não apaga o que veio depois', dia());
    // a missão é um conjunto: a resposta não cai em outra missão
    await a.evaluate(() => { byId('dias', '2026-12-15').missao_id = 'tB'; dbPatch('dias', '2026-12-15', { missao_resultado: 'completa' }); }); await enviar(a); ok(dia().missao_id === 'tB' && dia().missao_resultado === 'completa', 'M6: as colunas da missão vão juntas', dia()); await a.context().close(); await c.context().close();
  },
  async function N1_proxima() {
    let p = await abrir({ dados: "d.revisoes = [];" }); const prox = () => p.evaluate(() => (T('tarefas').find(t => t.titulo === 'Fechar o mês' && !t.concluida && t.id !== 'rec') || {}).id);
    const casos = { ordem: { ordem: 7 }, urgencia: { urgencia: 'alta' }, tipo_acao: { tipo_acao: 'ligar' }, responder_a: { responder_a: 'Ana' }, formato: { formato: 'rapida' } }, ruins = [];
    for (const [k, v] of Object.entries(casos)) { await p.evaluate(() => concluirTarefa('rec')); const id = await prox(); await p.evaluate(([id, v]) => { dbPatch('tarefas', id, v); reabrirTarefa('rec', true); }, [id, v]); if (await prox() !== id) ruins.push(k); await p.evaluate(id => { dbDelete('tarefas', id); dbPatch('tarefas', 'rec', { recorrencia: { tipo: 'mensal', dia: 20 } }); }, id); }
    ok(!ruins.length, 'N1: próxima com ordem, urgência, tipo, resposta ou formato mudados fica', ruins);
    for (const [nome, f] of [['no plano do dia', id => setCfg('plano_dia', { data: spHoje(), projetos: [], ordem: [id] })], ['foco da revisão', id => dbUpsert('revisoes', { tipo: 'semanal', respostas: { focos: [{ id }] } })], ['foco no rascunho', id => { FLAGS.rascunhos = { x: { focos: [{ id }] } }; }]]) {
      await p.evaluate(() => concluirTarefa('rec')); const id = await prox(); await p.evaluate("(" + f + ")('" + id + "'); reabrirTarefa('rec', true)");
      ok(await prox() === id, 'N1: próxima posta ' + nome + ' fica'); await p.evaluate(id => { S.data.revisoes = []; FLAGS.rascunhos = {}; setCfg('plano_dia', null); dbDelete('tarefas', id); dbPatch('tarefas', 'rec', { concluida: false, recorrencia: { tipo: 'mensal', dia: 20 } }); }, id); }
    await p.evaluate(() => { concluirTarefa('rec'); reabrirTarefa('rec', true); }); ok(!await prox(), 'N1: intocada sai'); await desfaz(p); ok(!!await prox() && (await tar(p, 'rec')).concluida, 'N1: o Desfazer do aviso conclui de novo e devolve a próxima'); await p.context().close();
    // dois aparelhos
    const N = {}, a = await abrir({ nuvem: N }); await a.evaluate(() => concluirTarefa('rec')); await enviar(a); const px = N.tarefas.find(t => t.titulo === 'Fechar o mês' && t.id !== 'rec');
    px.comentarios = [{ texto: 'nota do outro aparelho' }]; a.semRede = true; await a.evaluate(() => reabrirTarefa('rec', true)); await enviar(a); ok(!!N.tarefas.find(t => t.id === px.id), 'N1: sem rede, nada é apagado na nuvem');
    a.semRede = false; await a.evaluate(() => { S.syncPausado = false; S.retry = 0; }); await enviar(a); const la = await a.evaluate(i => byId('tarefas', i), px.id);
    ok(!!N.tarefas.find(t => t.id === px.id) && la && la.comentarios.length === 1 && (await tar(a, 'rec')).recorrencia.proxima_id === px.id, 'N1: anotada em outro aparelho, a próxima não é apagada e volta para a lista'); ok(/mexida em outro aparelho/.test(await aviso(a)), 'N1: e o aviso diz');
    px.comentarios = []; N.configuracoes = (N.configuracoes || []).filter(c => c.chave !== 'plano_dia').concat({ chave: 'plano_dia', valor: { ordem: [px.id] } }); await a.evaluate(i => { byId('tarefas', i).comentarios = []; dbPatch('tarefas', 'rec', { concluida: true }); reabrirTarefa('rec'); }, px.id); await enviar(a); ok(!!N.tarefas.find(t => t.id === px.id), 'N1: posta no plano do outro aparelho, também fica');
    N.configuracoes = N.configuracoes.filter(c => c.chave !== 'plano_dia'); await a.evaluate(() => { dbPatch('tarefas', 'rec', { concluida: true }); reabrirTarefa('rec'); }); await enviar(a); ok(!N.tarefas.find(t => t.id === px.id), 'N1: igual nos dois, é apagada'); await a.context().close();
  },
  async function N2_metas() {
    const N = {}, AG = "d.configuracoes.push({ chave: 'trimestre_agendado:2027-1', valor: { ano: 2027, tri: 1, ini: '2027-01-01', em: 'x', aplicado: null, metas: [{ id: 'mA', nome: 'x', chave: true, de: { status: 'ativa', ano: 2026, prazo: '2026-12-31' }, para: { ano: 2027, prazo: '2027-06-30' } }] } });";
    const a = await abrir({ nuvem: N, quando: '2026-12-31T20:00', dados: AG }), c = await abrir({ nuvem: N, quando: '2026-12-31T20:00' });
    a.semRede = true; await a.evaluate(() => dbPatch('metas', 'mA', { nome: 'Lançar o produto novo' })); await c.clock.setSystemTime(new Date('2027-01-01T08:00:00-03:00')); await c.evaluate(() => fsAgendaConferir()); await enviar(c); ok(N.metas.find(m => m.id === 'mA').ano === 2027, 'N2: a virada foi aplicada por um aparelho');
    await a.clock.setSystemTime(new Date('2027-01-01T09:00:00-03:00')); a.semRede = false; await a.evaluate(() => { S.syncPausado = false; S.retry = 0; }); await enviar(a); const m = () => N.metas.find(m => m.id === 'mA');
    ok(m().nome === 'Lançar o produto novo' && m().ano === 2027 && m().prazo === '2027-06-30' && m().trimestres_chave.join() === '1', 'N2: a edição feita sem rede em 31/12 não devolve a meta para 2026', m()); await puxar(a); ok((await linha(a, 'metas', 'mA')).ano === 2027 && (await linha(a, 'metas', 'mA')).nome === 'Lançar o produto novo', 'N2: e o aparelho fica com as duas mudanças');
    a.posts.length = 0; await a.evaluate(() => dbPatch('metas', 'mB', { status: 'batida', concluida: true })); await a.evaluate(() => dbPatch('metas', 'mC', { status: 'encerrada' })); await enviar(a); const env = a.posts.filter(x => x[0] === 'metas').map(x => Object.keys(x[1]).filter(k => k !== 'user_id').sort().join()); ok(env.length === 2 && env.every(k => k === 'concluida,id,status'), 'N2: status e concluida vão juntas, e só elas', env);
    a.posts.length = 0; await a.evaluate(() => { dbUpsert('metas', { id: 'nova', nome: 'Nova', valor_alvo: 5 }); dbPatch('metas', 'nova', { unidade: 'km' }); }); await enviar(a); const n = N.metas.find(x => x.id === 'nova'); ok(n && n.valor_alvo === 5 && n.unidade === 'km' && n.status === 'ativa' && a.posts.find(x => x[1].id === 'nova')[1].nome === 'Nova', 'N2: na criação vai a linha completa', n);
    await a.evaluate(() => dbDelete('metas', 'nova')); await enviar(a); await a.evaluate(() => dbUpsert('metas', { id: 'nova', nome: 'Nova', valor_alvo: 5 })); await enviar(a); ok((N.metas.find(x => x.id === 'nova') || {}).valor_alvo === 5, 'N2: recriada depois de excluída, também completa');
    N.metas = N.metas.filter(x => x.id !== 'nova'); await a.evaluate(() => dbPatch('metas', 'nova', { unidade: 'm' })); await enviar(a); ok(!N.metas.some(x => x.id === 'nova') && /apagado em outro aparelho/.test(await aviso(a)), 'N2: apagada em outro lugar e editada aqui não volta');
    await desfaz(a); await enviar(a); const v = N.metas.find(x => x.id === 'nova'); ok(v && v.nome === 'Nova' && v.valor_alvo === 5 && v.unidade === 'm', 'N2: o Desfazer recria completa, com a edição', v); await a.context().close(); await c.context().close();
  },
  async function N3_recarregar() {
    const p = await abrir({ rota: 'geral' }); await ir(p, 'metas'); await p.evaluate(() => { modal('<p>um</p>'); modal('<p>dois</p>'); }); await p.waitForTimeout(150); await p.reload(); await p.waitForFunction(() => window.Missao && document.querySelector('#main > *')); await p.waitForTimeout(400);
    ok(await p.evaluate(() => location.hash === '#/metas' && !(history.state || {}).lifeosModal), 'N3: recarregar com modal aberto mantém a rota e limpa o histórico'); await p.evaluate(() => modal('<p>três</p>')); await p.waitForTimeout(100); await p.goBack().catch(() => {}); await p.waitForTimeout(200);
    ok(await p.evaluate(() => !document.querySelector('.overlay') && location.hash === '#/metas'), 'N3: Voltar fecha o modal aberto depois'); await p.goBack().catch(() => {}); await p.waitForTimeout(200); ok(await p.evaluate(() => location.hash) === '#/geral', 'N3: e o Voltar seguinte já muda de tela'); await p.context().close();
  },
  async function N4_N5_fila() {
    const N = {}, dias = "d.dias = [{ data: '2026-12-15', energia: 4, humor: 5, nota: 'boa', planejado: false, encerrado: false }];", p = await abrir({ nuvem: N, dados: dias }), dia = () => N.dias.find(d => d.data === '2026-12-15');
    p.recusar = (t, x) => t === 'dias' && x.humor === 3; await p.evaluate(() => dbPatch('dias', '2026-12-15', { humor: 3, energia: 2 })); await enviar(p); p.recusar = null; await p.evaluate(() => dbPatch('dias', '2026-12-15', { humor: 1 })); await enviar(p);
    ok(await p.evaluate(() => JSON.stringify(S.deadQueue.map(d => d.rows))) === '[[{"data":"2026-12-15","energia":2}]]', 'N4: a coluna gravada depois sai do item recusado', await p.evaluate(() => S.deadQueue.map(d => d.rows))); await p.evaluate(() => dbPatch('dias', '2026-12-15', { energia: 5 })); await enviar(p); ok(await p.evaluate(() => S.deadQueue.length) === 0 && dia().energia === 5 && dia().humor === 1, 'N4: sem nada sobrando, o item recusado sai da lista'); await p.context().close();
    const N2 = JSON.parse(JSON.stringify(N)); N2.metas.find(m => m.id === 'mA').mentor = 'Fulana'; N2.dias[0].nota = 'do outro';
    const q = await abrir({ dados: dias }); await q.evaluate(() => { const f = JSON.parse(localStorage.getItem(LSK.flags)); delete f.filaPorColuna; localStorage.setItem(LSK.flags, JSON.stringify(f));
      localStorage.setItem(LSK.queue, JSON.stringify([{ op: 'up', t: 'dias', rows: [{ data: '2026-12-15', energia: null, humor: null, nota: null, planejado: true }] }, { op: 'up', t: 'metas', rows: [{ ...byId('metas', 'mA'), nome: 'Antiga na fila', mentor: null }] }, { op: 'up', t: 'tarefas', rows: [{ ...byId('tarefas', 'tA'), hora: null }] }])); });
    await q.reload(); await q.waitForFunction(() => window.Missao); const fila = await q.evaluate(() => S.queue.map(i => i.rows[0])); ok(JSON.stringify(fila[0]) === '{"data":"2026-12-15","planejado":true}' && !('mentor' in fila[1]) && fila[1].nome === 'Antiga na fila' && fila[2].hora === null, 'N5: fila da versão anterior perde os vazios de dias e metas, e só deles', fila);
    await q.evaluate(() => { CFG.url = 'https://x.supabase.co'; CFG.key = 'k'; dbPatch('dias', '2026-12-15', { nota: null }); }); await q.reload(); await q.waitForFunction(() => window.Missao); ok(await q.evaluate(() => S.queue.some(i => i.t === 'dias' && i.rows.some(r => r.nota === null))), 'N5: uma vez só; apagar de propósito depois continua valendo'); await q.context().close();
  },
  async function M7_ano() {
    const p = await abrir({ rota: 'metas' }); await age(p, 'meta-edit', { id: 'mA' }); await p.fill('#mt-ano', '2027'); await p.press('#mt-ano', 'Tab'); await p.waitForFunction(() => /mudou de/.test(document.querySelector('#mt-tris-av').textContent)).catch(() => {});
    ok(await p.$$eval('#mt-tris .sel', e => e.length) === 0 && /mudou de 2026 para 2027/.test(await txt(p, '#mt-tris-av')), 'M7: mudar o ano limpa os trimestres e avisa no formulário'); await p.locator('#mt-tris').scrollIntoViewIfNeeded(); await foto(p, 'm7-ano'); await toca(p, '[data-act=meta-save]');
    const m = await linha(p, 'metas', 'mA'); ok(m.ano === 2027 && !m.trimestres_chave.length && /não valem para 2027/.test(await aviso(p)), 'M7: salva sem as marcas velhas e avisa', [m.ano, m.trimestres_chave, await aviso(p)]); await desfaz(p); ok((await linha(p, 'metas', 'mA')).trimestres_chave.join() === '4', 'M7: Desfazer devolve');
    await age(p, 'meta-edit', { id: 'mA' }); await p.fill('#mt-prazo', '2027-05-01'); await p.press('#mt-prazo', 'Tab'); await toca(p, '#mt-tris [data-n="2"]'); await toca(p, '[data-act=meta-save]'); ok((await linha(p, 'metas', 'mA')).trimestres_chave.join() === '2', 'M7: os trimestres marcados para o ano novo valem'); await p.context().close();
  },
  async function M8_rotulos() {
    const p = await abrir({ rota: 'habitos' }); await age(p, 'hab-edit', { id: 'hR' });
    const soltos = await p.evaluate(s => [...document.querySelectorAll(s + ' .field')].filter(f => { const c = f.querySelector('input,select,textarea'); return c && !(c.labels && c.labels.length); }).map(f => f.innerText.slice(0, 30)), TOPO); ok(!soltos.length, 'M8: todo campo do editModal tem rótulo associado', soltos);
    ok(await p.evaluate(() => { const i = [...document.querySelectorAll('[id]')].map(e => e.id); return new Set(i).size === i.length; }), 'M8: sem id repetido'); await p.evaluate(() => closeModal(true));
    const cobre = await p.evaluate(async () => { const m = document.querySelector('#main'), f = document.querySelector('#feedback-fab'), r = f.getBoundingClientRect(); m.innerHTML = '<div style="height:' + (r.top - m.getBoundingClientRect().top) + 'px"></div><button class="btn" id="x-b" style="width:100%;height:44px">Salvar</button><div style="height:900px"></div>';
      const topo = () => { const e = document.elementFromPoint(r.left + 20, r.top + 20); return e && e.id; }; await new Promise(r => setTimeout(r, 250)); const antes = topo(); m.scrollTop = 200; await new Promise(r => setTimeout(r, 300)); return [antes, !!f.classList.contains('sobre')]; });
    ok(cobre[0] === 'x-b' && !cobre[1], 'M8: o botão de relatar erro dá lugar ao botão que está embaixo dele, e volta ao rolar', cobre); await p.context().close();
  },
  async function textos() {
    const p = await abrir({ rota: 'habitos' }), achou = []; for (const r of ['hoje', 'habitos', 'dashboard', 'conquistas', 'revisao', 'revisao/semanal', 'metas', 'config', 'saude']) { await ir(p, r); if (/hábito/i.test(await txt(p))) achou.push(r); }
    await age(p, 'ritual-encerrar'); if (/hábito/i.test(await txt(p, TOPO))) achou.push('encerrar'); ok(!achou.length, 'textos: nenhuma tela fala em hábito', achou); await p.evaluate(() => closeModal(true));
    await age(p, 'mt-nova-tarefa', { id: 'mA' }); ok(/!missao/.test(await p.getAttribute(TOPO + ' .qa-inp', 'placeholder')) && />nome da meta/.test(await txt(p, TOPO)), 'textos: Criar tarefa mostra os comandos novos'); await confere(p, TOPO, 'textos: Criar tarefa'); await foto(p, 'criar-tarefa'); await p.context().close();
  }];
  const so = process.env.SO;
  await Promise.all([0, 1, 2, 3].map(async n => { for (let i = n; i < blocos.length; i += 4) { const f = blocos[i]; if (so && !f.name.includes(so)) continue; try { await f(); } catch (e) { ok(false, f.name + ': parou em ' + String(e.stack).split('\n').filter((l, i) => !i || /waiting for|revisao.test/.test(l)).slice(0, 4).join(' ; ')); } } }));
  ok(!erros.length, 'sem erro de JavaScript', [...new Set(erros)].slice(0, 3));
  await b.close(); console.log(falhas ? '\n' + falhas + ' FALHA(S)' : '\nTudo ok'); process.exit(falhas ? 1 : 0);
})();
