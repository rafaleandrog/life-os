/* Fase 3 — Metas, objetivos e vínculos. Uso: servidor estático em :8765 e
   NODE_PATH=$(npm root -g) node tests/fase3.test.js   (SHOTS=<pasta> grava capturas a 390px) */
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const BASE = process.env.URL || 'http://localhost:8765/', SHOTS = process.env.SHOTS;
let falhas = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FALHA ') + m); if (!c) falhas++; };
const erros = [];
const DADOS = `;{const d={...window.__MOCK};
  const m=(id,nome,o)=>({id,nome,area_id:'a-sau',tipo:'numero',valor_inicial:0,valor_alvo:10,valor_atual:0,direcao:'aumentar',ano:2026,prazo:'2026-12-31',status:'ativa',concluida:false,trimestres_chave:[],criado_em:'2026-10-01T12:00:00Z',...o});
  d.objetivos=[{id:'o-sau',area_id:'a-sau',nome:'Ter energia para o dia inteiro',ano:2026,status:'ativo',ordem:0},{id:'o-men',area_id:'a-men',nome:'Objetivo de área antiga',ano:2026,status:'ativo',ordem:1}];
  d.metas=[m('m1','Correr 300 km',{objetivo_id:'o-sau',valor_alvo:300,unidade:'km',vinculo_tipo:'corrida_km',trimestres_chave:[4]}),
    m('m2','Fechar o pitch do fundo',{area_id:'a-trab',tipo:'sim_nao',valor_alvo:1,trimestres_chave:[4]}),
    m('m3','Guardar reserva de emergência com seis meses de despesas da casa',{area_id:'a-fin',unidade:'R$',valor_alvo:30000,valor_inicial:5000,trimestres_chave:[4],mentor:'Ana'}),
    m('m4','Dormir oito horas',{objetivo_id:'o-sau',unidade:'noites',valor_alvo:200}),
    m('mf','Aprender a nadar',{status:'fila',ano:2027,prazo:'2027-06-30'}),
    m('mv','Ler 12 livros',{area_id:'a-men',vinculo_tipo:'livros',valor_alvo:12,unidade:'livros'}),
    m('mh','Meditar cem vezes',{objetivo_id:'o-sau',vinculo_tipo:'habito',vinculo_id:'h-pausado',valor_alvo:100}),
    m('mb','Meta batida antiga',{status:'batida',concluida:true}),m('me','Meta encerrada antiga',{status:'encerrada'})];
  d.meta_registros=[{id:'r1',meta_id:'m3',data:'2026-11-10',valor:1500,nota:'13º salário'},{id:'r2',meta_id:'m3',data:'2026-12-10',valor:500,nota:null}];
  const h=(id,nome,o)=>({id,nome,icone:'x',area_id:'a-sau',tipo:'diario',dias_ativos:[0,1,2,3,4,5,6],ativo:true,criado_em:'2026-10-01T12:00:00Z',...o});
  d.habitos=[h('h1','Dormir às 23h',{meta_id:'m4'}),h('h-hora','Alongar',{hora:'07:30:00',duracao_min:45,dias_ativos:[1,3,5]}),h('h-pausado','Meditar',{ativo:false})];d.habito_registros=[];
  const t=i=>d.tarefas.find(x=>x.titulo.startsWith(i));
  t('Montar slides').meta_id='m2';d.projetos.find(p=>p.id==='p-pitch').meta_id='m2';t('Montar slides').meta_id=null;
  if(!localStorage.getItem('lifeos.dados')){localStorage.setItem('lifeos.dados',JSON.stringify(d));localStorage.setItem('lifeos.flags',JSON.stringify({onboarded:true,seeded:true}));}}`;
(async () => {
  const b = await chromium.launch(), mock = fs.readFileSync(path.join(__dirname, 'mock.js'), 'utf8');
  async function abrir(w) { // quarta, 16/12/2026, 10h em São Paulo
    const ctx = await b.newContext({ viewport: { width: w || 390, height: 844 }, hasTouch: true, isMobile: true, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR' });
    const p = await ctx.newPage(); p.setDefaultTimeout(8000);
    p.on('pageerror', e => { if (!/Access is denied/.test(e.message)) erros.push(e.message); });
    await p.route(/^https?:\/\/(?!localhost)/, r => r.abort());
    await p.clock.install({ time: new Date('2026-12-16T10:00:00-03:00') });
    await p.addInitScript(mock + DADOS); await p.goto(BASE + '#/metas'); await p.waitForSelector('.mt-abas');
    p.ir = async r => { await p.evaluate(x => { closeModal(true); $$('#toasts .toast').forEach(t => t.remove()); }, 0); await p.waitForTimeout(60); await p.evaluate(x => nav(x), r); await p.waitForTimeout(120); };
    p.act = (a, d) => p.evaluate(([a, d]) => { const e = document.createElement('i'); Object.assign(e.dataset, d); Actions[a](e); }, [a, d || {}]);
    p.desfazer = async () => { await p.evaluate(() => $$('.toast button').pop().click()); await p.waitForTimeout(60); };
    p.txt = s => p.$eval(s, e => e.innerText); p.toast = () => p.$$eval('.toast', e => e.map(x => x.innerText).join(' | '));
    return p;
  }
  const SEL = (p, s) => p.tap(s);

  async function criterio() {
    const p = await abrir();
    await p.ir('metas/ver/m4');
    await SEL(p, '[data-act=mt-novo-proj]'); await p.waitForSelector('[name=tipo]');
    ok(await p.$eval('[name=meta_id]', e => e.value) === 'm4', 'Critério: projeto criado da meta abre com a meta preenchida');
    await p.fill('[name=nome]', 'Rotina de sono'); await p.selectOption('[name=tipo]', 'projeto'); await p.selectOption('[name=pai_id]', 'f-casa'); await p.fill('[name=prazo]', '2026-12-30');
    await p.tap('.box button[type=submit]'); await p.waitForTimeout(150);
    ok(/Rotina de sono/.test(await p.txt('#main')) && /metas\/ver\/m4/.test(p.url()), 'Critério: o projeto aparece na página da meta');
    await p.tap('[data-act=mt-nova-tarefa][data-proj]'); await p.waitForSelector('.box .qa-inp');
    await p.fill('.box .qa-inp', 'Comprar cortina escura hoje'); await p.press('.box .qa-inp', 'Enter'); await p.waitForTimeout(80);
    ok(await p.$eval('.box .qa-inp', e => e.value) === '', 'Critério: Enter cria e limpa o campo (não duplica)');
    await p.fill('.box .qa-inp', 'Trocar o colchão hoje'); await p.tap('[data-act=qa-sub-modal]'); await p.waitForTimeout(150);
    const ts = await p.evaluate(() => T('tarefas').filter(t => /cortina|colchão/.test(t.titulo)).map(t => ({ id: t.id, meta_id: t.meta_id, m: metaDe(t).id, p: byId('projetos', t.projeto_id).nome })));
    ok(ts.length === 2 && ts.every(t => t.m === 'm4' && !t.meta_id && t.p === 'Rotina de sono'), 'Critério: duas tarefas no projeto, com a meta lida do projeto e não copiada');
    for (const rota of ['hoje', 'geral']) { await p.ir(rota);
      ok(await p.evaluate(ids => ids.every(id => { const c = document.querySelector('.tr[data-id="' + id + '"] .cm-meta'); return c && /Dormir oito horas/.test(c.textContent); }), ts.map(t => t.id)), 'Critério: a meta aparece nas duas tarefas em ' + rota); }
    // filtro por meta no Geral
    await p.selectOption('select[data-k=meta]', 'm4'); await p.waitForTimeout(80);
    const nF = await p.$$eval('#g-corpo .tr', e => e.length); await p.ir('metas'); await p.ir('geral');
    ok(nF === 2 && await p.$eval('select[data-k=meta]', e => e.value) === 'm4' && await p.$$eval('#g-corpo .tr', e => e.length) === 2, 'Geral: filtro por meta mostra só as tarefas dela e persiste');
    await p.selectOption('select[data-k=meta]', '0'); await p.waitForTimeout(80);
    ok(await p.$$eval('#g-corpo .tr', e => e.length > 0 && e.every(x => !x.querySelector('.cm-meta'))), 'Geral: filtro "Sem meta"');
    // gaveta e formulário
    await p.evaluate(id => abrirGaveta(id), ts[0].id); await p.waitForSelector('#gaveta.on');
    ok(/Dormir oito horas/.test(await p.txt('#gaveta')) && /herdada de Rotina de sono/.test(await p.txt('#gaveta')), 'Gaveta: chip da meta e "herdada de"');
    if (SHOTS) { await p.waitForTimeout(300); await p.screenshot({ path: SHOTS + '/gaveta.png' }); }
    await p.evaluate(() => fechaGaveta()); await p.waitForTimeout(250);
    await p.evaluate(id => { dbPatch('tarefas', id, { etiquetas: ['triagem', 'manutencao'] }); abrirTarefa(id); }, ts[0].id); await p.waitForSelector('#td-meta');
    ok(/herdada de Rotina de sono/.test(await p.txt('#td-meta-her')) && await p.$eval('#td-meta', e => e.value) === '', 'Tarefa: mostra "herdada de <projeto>"');
    ok(!/manutencao/.test(await p.txt('.box')), 'Tarefa: a etiqueta manutencao não aparece como chip');
    await p.selectOption('#td-meta', 'm4'); await p.fill('#td-min', 'Só medir a janela'); await p.tap('[data-act=td-save]'); await p.waitForTimeout(100);
    ok(await p.evaluate(id => { const t = byId('tarefas', id); return t.meta_id === null && t.versao_minima === 'Só medir a janela' && t.etiquetas.join() === 'triagem,manutencao'; }, ts[0].id), 'Tarefa: escolher a meta herdada não copia; versão mínima e etiquetas ocultas são guardadas');
    await p.evaluate(id => abrirTarefa(id), ts[0].id); await p.selectOption('#td-proj', 'p-pitch');
    ok(/Fechar o pitch do fundo, herdada de Pitch do fundo/.test(await p.txt('#td-meta-her')), 'Tarefa: trocar o projeto atualiza a meta herdada');
    await p.selectOption('#td-meta', 'm3'); await p.tap('[data-act=td-save]'); await p.waitForTimeout(80);
    ok(await p.evaluate(id => metaDe(byId('tarefas', id)).id, ts[0].id) === 'm3', 'Tarefa: a meta própria vence a do projeto');
    // herança a partir da frente
    ok(await p.evaluate(() => { dbPatch('projetos', 'f-urb', { meta_id: 'm3' }); const h = mtHeranca('p-conv'); dbPatch('projetos', 'f-urb', { meta_id: null }); return h.de.nome + '/' + h.meta.id; }) === 'Urbitá/m3', 'Herança: projeto sem meta usa a da frente');
    await p.context().close();
  }

  async function chaves() {
    const p = await abrir();
    ok(/3 de 3/.test(await p.txt('#main')) && await p.$('[data-act=mt-chave-escolher]') === null, 'Trimestre: três metas-chave, sem vaga');
    await p.ir('metas/ver/m4'); await p.tap('[data-act=mt-chave]'); await p.tap('#mt-ch [data-n="4"]'); await p.tap('[data-act=mt-chave-ok]'); await p.waitForSelector('[data-sai]');
    const sai = await p.$$eval('[data-sai]', e => e.map(x => x.dataset.sai));
    ok(sai.join() === 'm1,m2,m3' && await p.evaluate(() => !byId('metas', 'm4').trimestres_chave.length), 'Meta-chave: a quarta pergunta qual das três sai e nada muda antes da resposta');
    if (SHOTS) await p.waitForTimeout(350), await p.screenshot({ path: SHOTS + '/quarta-chave.png' });
    await p.tap('[data-sai=m1]'); await p.waitForTimeout(100);
    const quais = () => p.evaluate(() => metasChaveAgora().map(m => m.id).join());
    ok(await quais() === 'm2,m3,m4' && await p.evaluate(() => byId('metas', 'm1').status) === 'ativa', 'Meta-chave: sai a escolhida (continua ativa) e entra a nova');
    await p.desfazer(); ok(await quais() === 'm1,m2,m3', 'Meta-chave: desfazer devolve as três');
    // pelo formulário, cancelando a pergunta
    await p.act('meta-edit', { id: 'm4' }); await p.waitForSelector('#mt-nome'); await p.tap('#mt-tris [data-n="4"]'); await p.tap('[data-act=meta-save]'); await p.waitForSelector('[data-sai]');
    await p.evaluate(() => closeModal()); await p.waitForTimeout(80);
    ok(await quais() === 'm1,m2,m3' && await p.$('#mt-nome') !== null, 'Meta-chave: cancelar a pergunta volta ao formulário sem gravar');
    // frase
    await p.ir('metas'); await p.tap('[data-act=mt-frase]'); await p.fill('[name=texto]', 'Construir a base'); await p.tap('.box button[type=submit]'); await p.waitForTimeout(80);
    ok(/Construir a base/.test(await p.txt('.mt-frase')) && await p.evaluate(() => temporada(2026)[4]) === 'Construir a base', 'Trimestre: frase editável e guardada');
    // situação
    await p.ir('metas/fila'); await p.tap('[data-act=mt-status][data-st=ativa]'); await p.waitForSelector('.box');
    ok(/Falta ligar algo/.test(await p.txt('.box')) && await p.$$eval('.box .mt-esc .btn', e => e.length) === 4 && await p.evaluate(() => byId('metas', 'mf').status) === 'fila', 'Fila: ativar sem nada ligado explica e oferece criar ou ligar');
    await p.tap('.box [data-act=mt-nova-rotina]'); await p.waitForSelector('[name=versao_minima]');
    ok(await p.$eval('[name=meta_id]', e => e.value) === 'mf', 'Rotina criada da meta abre com a meta preenchida');
    await p.fill('[name=nome]', 'Nadar no clube'); await p.fill('[name=hora]', '06:30'); await p.fill('[name=duracao_min]', '40'); await p.fill('[name=versao_minima]', 'Dez minutos'); await p.tap('#hab-dias [data-d="0"]');
    await p.tap('.box button[type=submit]'); await p.waitForTimeout(100);
    ok(await p.evaluate(() => { const h = T('habitos').find(x => x.nome === 'Nadar no clube'); return h.meta_id === 'mf' && h.hora === '06:30' && h.duracao_min === 40 && h.versao_minima === 'Dez minutos' && h.dias_ativos.join() === '1,2,3,4,5,6'; }), 'Rotina: guarda meta, hora, duração, versão mínima e os dias escolhidos');
    await p.tap('[data-act=mt-status][data-st=ativa]'); await p.waitForTimeout(80);
    ok(await p.evaluate(() => byId('metas', 'mf').status) === 'ativa', 'Fila: com a rotina ligada, ativar funciona');
    const st = async (id, s) => { await p.act('mt-status', { id, st: s }); return p.evaluate(i => { const m = byId('metas', i); return m.status + ' ' + m.concluida; }, id); };
    ok(await st('m2', 'batida') === 'batida true' && await st('m2', 'encerrada') === 'encerrada false' && await st('m2', 'fila') === 'fila false', 'Situação: concluida acompanha o status');
    ok(await p.evaluate(() => { T('tarefas').filter(t => metaDe(t) && metaDe(t).id === 'm2').forEach(t => { t.concluida = true; }); const m = byId('metas', 'm2'); m.status = 'ativa'; return !metaBatida(m); }), 'Sim ou não: tarefas todas feitas não batem a meta sozinhas');
    await p.act('mt-reabrir', { id: 'me' }); ok(await p.evaluate(() => byId('metas', 'me').status) === 'fila', 'Reabrir sem nada ligado volta para a fila');
    await p.ir('metas/ver/nao-existe'); ok(/não existe mais/.test(await p.txt('#main')), 'Página da meta: id inexistente não quebra');
    await p.context().close();
  }

  async function ligar() {
    const p = await abrir();
    await p.ir('metas/ligar');
    const lista = await p.$$eval('[data-chg=mt-sel]', e => e.map(x => x.dataset.id));
    ok(lista.length > 5 && await p.evaluate(ids => ids.every(id => !metaDe(byId('tarefas', id))), lista), 'Ligar: lista só tarefas abertas sem meta (' + lista.length + ')');
    const tres = lista.slice(0, 3); for (const id of tres) await p.tap('.mt-ck:has([data-id="' + id + '"])');
    await p.selectOption('[data-chg=mt-sel-meta]', 'm3'); if (SHOTS) await p.screenshot({ path: SHOTS + '/ligar.png' });
    await p.tap('[data-act=mt-ligar-sel]'); await p.waitForTimeout(100);
    ok(await p.evaluate(ids => ids.every(id => byId('tarefas', id).meta_id === 'm3'), tres) && await p.$$eval('[data-chg=mt-sel]', e => e.length) === lista.length - 3, 'Ligar: três tarefas ligadas de uma vez e fora da lista');
    await p.desfazer(); ok(await p.evaluate(ids => ids.every(id => !byId('tarefas', id).meta_id), tres) && await p.$$eval('[data-chg=mt-sel]', e => e.length) === lista.length, 'Ligar: desfazer solta as três');
    await p.act('mt-manut', { id: tres[0] });
    ok(await p.evaluate(id => byId('tarefas', id).etiquetas.includes('manutencao') && !etiquetasVisiveis(byId('tarefas', id)).includes('manutencao'), tres[0]) && await p.$('[data-chg=mt-sel][data-id="' + tres[0] + '"]') === null, 'Manutenção: grava a etiqueta, tira da lista e não vira chip');
    await p.desfazer(); ok(await p.evaluate(id => !byId('tarefas', id).etiquetas.includes('manutencao'), tres[0]), 'Manutenção: desfazer');
    const nT = await p.evaluate(() => T('tarefas').filter(t => aberta(t) && !metaDe(t) && frenteDe(t) && frenteDe(t).id === 'f-urb').length);
    await p.tap('[data-act=mt-ligar-frente][data-id=f-urb]'); await p.waitForSelector('#mt-fr-meta');
    ok(new RegExp('^' + nT + ' tarefas abertas', 'm').test(await p.txt('.box')), 'Frente inteira: avisa quantas tarefas são afetadas (' + nT + ')');
    if (SHOTS) await p.screenshot({ path: SHOTS + '/frente.png' });
    await p.selectOption('#mt-fr-meta', 'm4'); await p.tap('#mt-fr-ok'); await p.waitForTimeout(100);
    ok(await p.evaluate(() => byId('projetos', 'f-urb').meta_id === 'm4' && T('tarefas').filter(t => (frenteDe(t) || {}).id === 'f-urb').every(t => metaDe(t).id === 'm4' && !t.meta_id)), 'Frente inteira: grava só na frente; as tarefas herdam');
    await p.desfazer(); ok(await p.evaluate(() => !byId('projetos', 'f-urb').meta_id), 'Frente inteira: desfazer');
    // ligar existente
    await p.ir('metas/ver/m4'); await p.tap('[data-act=mt-ligar-existente]'); await p.fill('#mt-lig-q', 'urbita'); await p.waitForTimeout(50);
    if (SHOTS) await p.screenshot({ path: SHOTS + '/ligar-existente.png' });
    await p.tap('.mt-ck:has([value="projetos:f-urb"])'); await p.fill('#mt-lig-q', 'convenio'); await p.tap('.mt-ck:has([value^="tarefas:"])'); await p.tap('#mt-lig-ok'); await p.waitForTimeout(100);
    ok(await p.evaluate(() => byId('projetos', 'f-urb').meta_id === 'm4' && T('tarefas').filter(t => t.projeto_id === 'p-conv').every(t => !t.meta_id && metaDe(t).id === 'm4')), 'Ligar existente: busca, marca projeto e tarefa, e não copia a meta para quem já herda');
    await p.desfazer(); ok(await p.evaluate(() => !byId('projetos', 'f-urb').meta_id), 'Ligar existente: desfazer');
    await p.act('mt-soltar', { t: 'habitos', id: 'h1' }); ok(await p.evaluate(() => byId('habitos', 'h1').meta_id === null), 'Desligar da meta'); await p.desfazer();
    // excluir
    await p.evaluate(ids => { ids.forEach(id => dbPatch('tarefas', id, { meta_id: 'm3' })); dbPatch('projetos', 'f-casa', { meta_id: 'm3' }); dbPatch('habitos', 'h-hora', { meta_id: 'm3' }); }, tres);
    const conta = () => p.evaluate(() => [T('tarefas').length, T('projetos').length, T('habitos').length].join()), antes = await conta();
    await p.ir('metas/ver/m3'); await p.tap('[data-act=meta-excluir]'); await p.waitForSelector('[data-act=meta-del]'); const av = await p.txt('.box');
    ok(/1 projeto, 1 rotina, 3 tarefas/.test(av) && /Prefira encerrar/.test(av) && await p.$('[data-act=mt-encerrar]') !== null, 'Excluir: avisa o que está ligado e sugere encerrar');
    if (SHOTS) await p.waitForTimeout(350), await p.screenshot({ path: SHOTS + '/excluir.png' });
    await p.tap('[data-act=meta-del]'); await p.waitForTimeout(150);
    ok(await conta() === antes && await p.evaluate(() => !byId('metas', 'm3') && !T('meta_registros').length && ![...T('tarefas'), ...T('projetos'), ...T('habitos')].some(x => x.meta_id === 'm3')) && !/ver/.test(p.url()), 'Excluir: solta os vínculos sem apagar tarefas, projetos nem rotinas');
    await p.desfazer();
    ok(await p.evaluate(ids => !!byId('metas', 'm3') && T('meta_registros').map(r => r.id).sort().join() === 'r1,r2' && ids.every(id => byId('tarefas', id).meta_id === 'm3') && byId('projetos', 'f-casa').meta_id === 'm3' && byId('habitos', 'h-hora').meta_id === 'm3', tres), 'Excluir: desfazer recupera meta, registros e vínculos');
    // na fila de sincronização: o desfazer não deixa exclusão pendente e a meta sobe antes de quem aponta para ela
    const fila = await p.evaluate(() => { CFG.url = 'https://x.supabase.co'; CFG.key = 'k'; S.queue = []; const e = document.createElement('i'); e.dataset.id = 'm3'; Actions['meta-del'](e); const d1 = S.queue.filter(i => i.op === 'del').length;
      $$('.toast button').pop().click(); return { d1, d2: S.queue.filter(i => i.op === 'del').length, up: S.queue.some(i => i.op === 'up' && i.t === 'metas') }; });
    ok(fila.d1 === 3 && fila.d2 === 0 && fila.up, 'Excluir: desfazer tira as exclusões da fila de sincronização');
    await p.context().close();
  }

  async function formulario() {
    const p = await abrir();
    const salvar = async () => { await p.evaluate(() => $$('#toasts .toast').forEach(t => t.remove())); await p.tap('[data-act=meta-save]'); await p.waitForTimeout(60); return p.toast(); };
    await p.ir('metas/ano'); await p.tap('.pg-h [data-act=meta-add]'); await p.waitForSelector('#mt-nome');
    ok((await p.$$eval('#mt-area option', e => e.map(o => o.textContent).join())) === '— escolha a área —,Trabalho,Saúde,Finanças', 'Formulário: só oferece Saúde, Finanças e Trabalho');
    await p.fill('#mt-nome', 'Baixar o peso'); await p.fill('#mt-ini', '80'); await p.fill('#mt-alvo', '80');
    ok(/Escolha a área/.test(await salvar()), 'Formulário: área obrigatória');
    await p.selectOption('#mt-obj', 'o-sau'); ok(await p.$eval('#mt-area', e => e.value === 'a-sau' && e.disabled), 'Formulário: a área vem do objetivo');
    ok(/diferente do valor inicial/.test(await salvar()), 'Formulário: recusa alvo igual ao inicial');
    await p.selectOption('#mt-dir', 'reduzir'); await p.fill('#mt-alvo', '90'); ok(/inicial precisa ser maior/.test(await salvar()), 'Formulário: reduzir pede inicial maior que o alvo');
    await p.fill('#mt-alvo', '0'); await p.fill('#mt-prazo', ''); ok(/prazo/.test(await salvar()), 'Formulário: prazo obrigatório'); await p.fill('#mt-prazo', '2026-12-30');
    const msg = await salvar(); await p.waitForTimeout(100);
    ok(/na fila/i.test(msg) && await p.evaluate(() => { const m = T('metas').find(x => x.nome === 'Baixar o peso'); return m.status === 'fila' && m.valor_alvo === 0 && m.valor_inicial === 80 && m.concluida === false && location.hash.includes(m.id); }), 'Formulário: alvo zero vale para reduzir; sem nada ligado, vai para a fila e diz por quê');
    // sim/não e vínculo automático
    await p.act('meta-add', { ano: 2026 }); await p.fill('#mt-nome', 'Tirar a certidão'); await p.selectOption('#mt-area', 'a-trab'); await p.selectOption('#mt-tipo', 'sim_nao'); await salvar();
    ok(await p.evaluate(() => { const m = T('metas').find(x => x.nome === 'Tirar a certidão'); return m.tipo === 'sim_nao' && m.valor_alvo === 1 && m.valor_inicial === 0; }), 'Formulário: sim ou não tem alvo 1');
    await p.waitForTimeout(80); await p.act('meta-add', { ano: 2026 }); await p.fill('#mt-nome', 'Correr mais'); await p.selectOption('#mt-area', 'a-sau'); await p.selectOption('#mt-vinc', 'corrida_km'); await p.fill('#mt-alvo', '50'); await salvar();
    ok(await p.evaluate(() => T('metas').find(x => x.nome === 'Correr mais').status) === 'ativa', 'Formulário: vínculo automático conta como algo ligado');
    await p.waitForTimeout(80);
    // editar preserva o hábito pausado e a área antiga
    await p.act('meta-edit', { id: 'mh' }); ok(/pausada/.test(await p.$eval('#mt-vinc-id', e => e.selectedOptions[0].textContent)), 'Formulário: a rotina pausada continua escolhida'); await salvar();
    ok(await p.evaluate(() => byId('metas', 'mh').vinculo_id) === 'h-pausado', 'Formulário: salvar não troca o vínculo pausado');
    await p.act('meta-edit', { id: 'mv' }); ok(/Mente/.test(await p.$eval('#mt-area', e => e.textContent)), 'Formulário: a área antiga aparece só na meta que a usa'); await salvar();
    ok(await p.evaluate(() => { const m = byId('metas', 'mv'); return m.area_id === 'a-men' && m.status === 'ativa' && m.vinculo_tipo === 'livros' && m.criado_em === '2026-10-01T12:00:00Z'; }), 'Formulário: meta de área antiga é editável e nada se perde');
    // registros
    await p.ir('metas/ver/m3'); const total = () => p.evaluate(() => metaProgresso(byId('metas', 'm3')).atual);
    ok(await total() === 7000 && /Ana/.test(await p.txt('.mt-dl')) && /5\.000 R\$/.test(await p.txt('.mt-dl')), 'Página: inicial, atual, alvo, prazo, ritmo e mentor');
    await p.tap('[data-act=meta-reg]'); await p.fill('#mr-val', '1000'); await p.tap('[data-act=meta-reg-save]'); await p.waitForTimeout(80); ok(await total() === 8000, 'Avanço: somar um valor');
    await p.tap('[data-act=meta-reg]'); await p.selectOption('#mr-modo', 'total'); await p.fill('#mr-val', '7500'); await p.tap('[data-act=meta-reg-save]'); await p.waitForTimeout(80); ok(await total() === 7500, 'Avanço: informar o total');
    await p.tap('[data-act=mt-reg-edit][data-id=r1]'); await p.fill('#mr-val', '2500'); await p.tap('[data-act=meta-reg-save]'); await p.waitForTimeout(80); ok(await total() === 8500, 'Avanço: editar registro'); await p.desfazer(); ok(await total() === 7500, 'Avanço: desfazer a edição');
    await p.tap('[data-act=mt-reg-del][data-id=r1]'); await p.waitForTimeout(60); ok(await total() === 6000, 'Avanço: excluir registro'); await p.desfazer(); ok(await total() === 7500, 'Avanço: desfazer a exclusão');
    // ano e objetivos
    await p.ir('metas/ano/2026'); const ano = await p.txt('#main');
    ok(/Ter energia/.test(ano) && /área antiga/.test(ano) && /Objetivo de área antiga/.test(ano) && /Sem objetivo/.test(ano) && /Meta batida antiga/.test(ano) && /Encerradas \(1\)/.test(ano), 'Ano: objetivos por área, sem objetivo, áreas antigas, batidas e encerradas');
    await p.tap('[data-act=mt-obj-add][data-area=a-fin]'); await p.fill('[name=nome]', 'Dormir tranquilo'); await p.tap('.box button[type=submit]'); await p.waitForTimeout(80); ok(/Dormir tranquilo/.test(await p.txt('#main')), 'Objetivo: criar');
    await p.act('mt-obj-edit', { id: 'o-sau' }); await p.tap('[data-act=em-del]'); await p.tap('[data-act=m-yes]'); await p.waitForTimeout(80);
    ok(await p.evaluate(() => !byId('objetivos', 'o-sau') && byId('metas', 'm1').objetivo_id === null && byId('metas', 'm4').objetivo_id === null), 'Objetivo: excluir solta as metas'); await p.desfazer();
    ok(await p.evaluate(() => !!byId('objetivos', 'o-sau') && byId('metas', 'm1').objetivo_id === 'o-sau' && byId('metas', 'm4').objetivo_id === 'o-sau'), 'Objetivo: desfazer religa');
    await p.tap('[aria-label="Próximo"]'); await p.waitForTimeout(80); ok(/ano\/2027/.test(p.url()) && /Aprender a nadar/.test(await p.txt('#main')), 'Ano: navegação'); await p.ir('metas/ano/2026');
    await p.tap('.mt-retro'); await p.waitForTimeout(80); ok(/retro\/2026/.test(p.url()), 'Ano: caminho para a retrospectiva');
    // agenda e carga
    const ag = await p.evaluate(() => { const r = d => blocosAgendaDia(d).filter(b => b.tipo === 'ro'), c = d => cargaDia(d).total; const o = { qua: r('2026-12-16').length, qui: r('2026-12-17').length, a: c('2026-12-16'), rot: cargaDia('2026-12-16').rotMin };
      marcarHabito(byId('habitos', 'h-hora'), undefined, '2026-12-16'); o.d = c('2026-12-16'); o.feita = r('2026-12-16')[0].feita; return o; });
    ok(ag.qua === 1 && ag.qui === 0, 'Agenda: rotina com hora só nos dias ativos');
    ok(ag.rot === 45 && ag.a - ag.d === 45 && ag.feita, 'Carga do dia: conta a rotina pendente e deixa de contar quando feita');
    for (const v of ['agenda/dia/2026-12-16', 'agenda/agenda/2026-12-16']) { await p.ir(v); ok(/Alongar/.test(await p.txt('.ag-pg')), 'Agenda: a rotina aparece em ' + v.split('/')[1]); }
    await p.tap('[data-act=ag-rotina]'); await p.tap('[data-act=ag-rotina-marcar]'); await p.waitForTimeout(60); ok(await p.evaluate(() => !diaFeito(byId('habitos', 'h-hora'), '2026-12-16')), 'Agenda: desmarcar a rotina pelo toque');
    await p.act('hab-edit', { id: 'h-hora' }); await p.tap('.box button[type=submit]'); await p.waitForTimeout(60); ok(await p.evaluate(() => byId('habitos', 'h-hora').dias_ativos.join()) === '1,3,5', 'Rotina: editar mantém os dias ativos');
    await p.ir('habitos'); ok(/Rotinas/.test(await p.txt('#main')) && !/ábito/.test(await p.txt('#main')), 'Hábitos se chamam Rotinas na tela');
    await p.context().close();
  }

  /* cada tela e modal novo: sem rolagem lateral, sem glifo, toque >= 44px e campos com 16px */
  async function larguras(w) {
    const p = await abrir(w);
    const ruins = [];
    const ver = async nome => {
      await p.waitForTimeout(40);
      const r = await p.evaluate(() => {
        $$('#main details').forEach(d => { d.open = true; });
        const cx = $('.overlay:last-child .box'), raiz = cx || $('#main'), o = [];
        if (Math.max(document.documentElement.scrollWidth, $('#main').scrollWidth, cx ? cx.scrollWidth - cx.clientWidth + innerWidth : 0) > innerWidth) o.push('rolagem lateral');
        if (/[\u2190-\u21FF\u2300-\u23FF\u25A0-\u27BF\u2B00-\u2BFF\u{1F000}-\u{1FFFF}]/u.test(raiz.innerText)) o.push('glifo');
        for (const e of raiz.querySelectorAll('button,select,summary,.mt-ck,input:not([type=checkbox])')) { const b = e.getBoundingClientRect(); if (!b.width || e.matches('.anel,.mt-nm,.check')) continue;
          if (b.height < 43.5) o.push('toque ' + Math.round(b.height) + ': ' + (e.id || e.dataset.act || e.innerText)); if (e.matches('.btn') && e.scrollWidth > e.clientWidth + 1) o.push('texto não cabe: ' + e.innerText); if (b.right > innerWidth + 1 && !e.closest('.seg,.filtros')) o.push('cortado: ' + (e.id || e.dataset.act));
          if (/INPUT|SELECT/.test(e.tagName) && parseFloat(getComputedStyle(e).fontSize) < 16) o.push('fonte: ' + e.id); }
        for (const e of raiz.querySelectorAll('.mt-nm')) if (e.getBoundingClientRect().height < 43.5) { o.push('nome ' + Math.round(e.getBoundingClientRect().height)); break; }
        return o;
      });
      if (r.length) ruins.push(nome + ' → ' + [...new Set(r)].slice(0, 4).join('; '));
      if (SHOTS && w === 390) await p.waitForTimeout(350), await p.screenshot({ path: SHOTS + '/' + nome.replace(/\W+/g, '-') + '.png', fullPage: false });
    };
    for (const r of ['metas', 'metas/trimestre/2027/1', 'metas/ano/2026', 'metas/ano/2027', 'metas/fila', 'metas/ver/m3', 'metas/ver/m2', 'metas/ver/m4', 'metas/ver/x', 'metas/ligar', 'habitos', 'agenda/agenda/2026-12-16']) { await p.ir(r); await ver(r); }
    await p.ir('metas/ver/m4');
    for (const [n, a, d] of [['meta-nova', 'meta-add', {}], ['meta-editar', 'meta-edit', { id: 'mh' }], ['registro', 'meta-reg', { id: 'm3' }], ['excluir-meta', 'meta-excluir', { id: 'm4' }], ['chave', 'mt-chave', { id: 'm4' }], ['escolher-chave', 'mt-chave-escolher', { ano: 2026, tri: 1 }], ['sem-ligacao', 'mt-status', { id: 'mf', st: 'ativa' }],
      ['novo-projeto', 'mt-novo-proj', { id: 'm4' }], ['nova-rotina', 'mt-nova-rotina', { id: 'm4' }], ['nova-tarefa', 'mt-nova-tarefa', { id: 'm4' }], ['ligar-item', 'mt-ligar-existente', { id: 'm4' }], ['objetivo', 'mt-obj-edit', { id: 'o-sau' }], ['frase', 'mt-frase', { ano: 2026, k: '4' }], ['frente-inteira', 'mt-ligar-frente', { id: 'f-urb' }], ['rotina-agenda', 'ag-rotina', { id: 'h-hora', d: '2026-12-16' }]]) {
      await p.act(a, d); await ver('modal ' + n); await p.evaluate(() => closeModal(true)); await p.waitForTimeout(40);
    }
    await p.evaluate(() => mtDefinirChave('m4', [4])); await ver('modal quarta chave'); await p.evaluate(() => closeModal(true));
    await p.evaluate(() => abrirTarefa(T('tarefas').find(t => t.projeto_id === 'p-pitch').id)); await p.waitForTimeout(40);
    ok(await p.evaluate(() => { const b = $('.box'); return b.scrollWidth <= b.clientWidth; }), 'Tarefa: formulário sem rolagem lateral em ' + w + 'px');
    ok(!ruins.length, 'Telas e modais sem rolagem lateral, glifo ou alvo pequeno em ' + w + 'px' + (ruins.length ? ':\n      ' + ruins.join('\n      ') : ''));
    await p.context().close();
  }
  /* pontos de contato com as Fases 4 (missão), 5 (fechamento) e 7 (importar) */
  async function entreFases() {
    const p = await abrir(), hash = () => p.evaluate(() => location.hash);
    ok(await p.$$eval('.pg-h [data-act=metas-importar]', e => e.length) === 1, 'Fase 7: o botão Importar metas aparece uma vez na tela Metas');
    const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.tap('.pg-h [data-act=metas-importar]')]); ok(!!fc, 'Fase 7: o botão abre a escolha de arquivo');
    await p.ir('hoje'); await p.tap('.ms-meta >> nth=0'); await p.waitForSelector('.mt-volta');
    ok(/^#\/metas\/ver\/m[123]$/.test(await hash()), 'Fase 4: a meta no topo da Principal abre a página dela');
    // meta da fila ligada, ativada e marcada como chave vira candidata a missão
    await p.evaluate(() => { dbPatch('metas', 'mf', { ano: 2026, prazo: '2026-12-31' }); dbPatch('metas', 'm3', { trimestres_chave: [] }); });
    const cand = async () => { await p.ir('hoje'); await p.act('ms-escolher'); await p.waitForSelector('#ms-box'); const r = /Comprar óculos de natação/.test(await p.txt('#ms-box')); await p.evaluate(() => closeModal(true)); return r; };
    await p.evaluate(() => dbUpsert('tarefas', { titulo: 'Comprar óculos de natação', status: 'aberta', prioridade: 2, meta_id: 'mf', vencimento: '2026-12-16' }));
    ok(!await cand(), 'Fase 4: tarefa de meta na fila não é candidata a missão');
    await p.act('mt-status', { id: 'mf', st: 'ativa' }); await p.evaluate(() => mtDefinirChave('mf', [4])); await p.waitForTimeout(60);
    ok(await p.evaluate(() => byId('metas', 'mf').status) === 'ativa' && await cand(), 'Fase 4: meta ativada e chave do trimestre oferece a tarefa como missão');
    // convites, sem nenhuma meta-chave
    await p.evaluate(() => T('metas').slice().forEach(m => dbPatch('metas', m.id, { trimestres_chave: [] })));
    for (const [rota, s, n] of [['hoje', '.ms-convite', '4'], ['revisao/semanal', '.fs [data-r=metas]', '5']]) {
      await p.ir(rota); await p.tap(s); await p.waitForSelector('.mt-abas'); ok(await hash() === '#/metas', 'Fase ' + n + ': o convite em ' + rota + ' abre Metas');
    }
    await p.context().close();
  }
  const corre = async (n, f) => { try { await f(); } catch (e) { ok(false, n + ' parou: ' + String(e.message).split('\n').slice(0, 3).join(' ')); } };
  await Promise.all([corre('critério', criterio), corre('chaves', chaves), corre('ligar', ligar), corre('formulário', formulario), corre('entre fases', entreFases)]);
  await Promise.all([360, 390, 430].map(w => corre('larguras ' + w, () => larguras(w))));
  ok(!erros.length, 'sem erros de JavaScript' + (erros.length ? ': ' + [...new Set(erros)].slice(0, 3).join(' | ') : ''));
  await b.close(); console.log(falhas ? '\n' + falhas + ' falha(s)' : '\nTodos os testes passaram'); process.exit(falhas ? 1 : 0);
})();
