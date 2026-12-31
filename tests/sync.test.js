/* Teste de integração da sincronização (exclusão remota, offline, quarentena, falha de rede, desfazer).
   Uso: servidor estático na porta 8765 e  NODE_PATH=$(npm root -g) node tests/sync.test.js */
const { chromium } = require('playwright');
const BASE = process.env.URL || 'http://localhost:8765/';
let falhas = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FALHA ') + m); if (!c) falhas++; };
const T = (id, extra) => Object.assign({ id, titulo: 'tarefa ' + id, prioridade: 4, concluida: false, abandonada: false, ordem: 0, criado_em: '2026-12-01T00:00:00Z' }, extra || {});

(async () => {
  const b = await chromium.launch();
  async function cenario(nome, setup, verificar) {
    const ctx = await b.newContext({ timezoneId: 'America/Sao_Paulo' });
    const pg = await ctx.newPage();
    const nuvem = { tarefas: [] }; const posts = [], dels = []; let derrubarRede = false;
    const ctl = { nuvem, posts, dels, rede: v => { derrubarRede = v; } };
    await pg.route(/^https?:\/\/(?!localhost)/, async r => {
      const u = new URL(r.request().url());
      if (!u.pathname.startsWith('/rest/v1/')) return r.abort();
      if (derrubarRede) return r.abort();
      const t = u.pathname.replace('/rest/v1/', ''), m = r.request().method();
      if (m === 'GET') { const body = JSON.stringify(ctl.pagina ? ctl.pagina(t, u, r.request().headers().range) : nuvem[t] || []); if (ctl.depoisDaFoto) await ctl.depoisDaFoto(t); // a foto já foi tirada: o que mudar agora não está nela
        return r.fulfill({ status: 200, contentType: 'application/json', body }); }
      if (m === 'PATCH') { if (ctl.antesDoPost && await ctl.antesDoPost(t, [JSON.parse(r.request().postData())]) === 'cair') return r.abort(); const k = u.search.slice(1).split('=')[0], id = decodeURIComponent(u.search.split('=eq.')[1].split('&')[0]), y = (nuvem[t] || []).find(z => String(z[k]) === id); if (!y) return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }); const x = JSON.parse(r.request().postData()); posts.push([t, [id]]); Object.assign(y, x); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ [k]: id }]) }); }
      if (m === 'POST') { const rows = JSON.parse(r.request().postData() || '[]'); if (ctl.antesDoPost && await ctl.antesDoPost(t, rows) === 'cair') return r.abort();
        posts.push([t, rows.map(x => x.id)]);
        for (const x of rows) { nuvem[t] = (nuvem[t] || []).filter(y => y.id !== x.id).concat([x]); } return r.fulfill({ status: 204, body: '' }); }
      if (m === 'DELETE') { if (ctl.antesDoDelete) await ctl.antesDoDelete(t);
        const [k, v] = u.search.slice(1).split('='), id = decodeURIComponent(v).replace(/^eq\./, ''); dels.push([t, id]);
        nuvem[t] = (nuvem[t] || []).filter(y => String(y[k]) !== id); if (ctl.perderResposta) { ctl.perderResposta = false; return r.abort(); } return r.fulfill({ status: 204, body: '' }); }
      r.fulfill({ status: 200, body: '[]' });
    });
    await pg.goto(BASE + '#/geral'); await pg.waitForFunction(() => typeof pullAll === 'function' && typeof S !== 'undefined');
    await pg.evaluate(() => { window.LifeOSAuth = window.LifeOSAuth || {}; LifeOSAuth.state = { user: { id: 'u1', email: 'a@b.c' }, session: { access_token: 'x' } }; CFG.url = 'https://x.supabase.co'; CFG.key = 'k'; S.syncPausado = false; });
    await setup(pg, ctl);
    await verificar(pg, ctl);
    await ctx.close();
  }
  const ids = pg => pg.evaluate(() => S.data.tarefas.map(t => t.id).sort());

  await cenario('A', async (pg, c) => {
    c.nuvem.tarefas = [T('t1'), T('t3')];
    await pg.evaluate(([a, bb, cc]) => { S.data.tarefas = [a, bb, cc]; S.vistos = { uid: 'u1', t: { tarefas: ['t1', 't2', 't3'] } };
      S.queue = [{ op: 'up', t: 'tarefas', rows: [bb] }]; }, [T('t1'), T('t2'), T('t3')]);
  }, async (pg, c) => {
    await pg.evaluate(() => pullAll(true));
    ok(JSON.stringify(await ids(pg)) === '["t1","t3"]', 'A: tarefa apagada na nuvem some do aparelho');
    ok(!c.posts.some(p => p[1].includes('t2')), 'A: edição pendente da tarefa apagada NÃO é reenviada (não recria no banco)');
    ok((await pg.evaluate(() => S.queue.length)) === 0, 'A: fila limpa');
  });

  await cenario('B', async (pg, c) => {
    c.nuvem.tarefas = [T('t1')];
    await pg.evaluate(([a, n]) => { S.data.tarefas = [a, n]; S.vistos = { uid: 'u1', t: { tarefas: ['t1'] } };
      S.queue = [{ op: 'up', t: 'tarefas', rows: [n] }]; }, [T('t1'), T('novo-offline')]);
  }, async (pg, c) => {
    await pg.evaluate(() => pullAll(true));
    ok(JSON.stringify(await ids(pg)) === '["novo-offline","t1"]', 'B: tarefa criada offline é preservada');
    ok(c.posts.some(p => p[1].includes('novo-offline')), 'B: tarefa criada offline é enviada à nuvem');
  });

  await cenario('C', async (pg, c) => {
    c.nuvem.tarefas = [T('t1')];
    const velho = new Date(Date.now() - 8 * 86400000).toISOString(), novo = new Date(Date.now() - 86400000).toISOString();
    await pg.evaluate(([a, v, n, tv, tn]) => { S.data.tarefas = [a]; S.vistos = { uid: 'u1', t: { tarefas: ['t1'] } };
      S.deadQueue = [{ op: 'up', t: 'tarefas', rows: [v], quando: tv, motivo: 'x' }, { op: 'up', t: 'tarefas', rows: [n], quando: tn, motivo: 'x' }]; },
      [T('t1'), T('dead-velha'), T('dead-recente'), velho, novo]);
  }, async (pg) => {
    await pg.evaluate(() => pullAll(true));
    const i = await ids(pg);
    ok(!i.includes('dead-velha'), 'C: item recusado há mais de 7 dias não aparece mais');
    ok(i.includes('dead-recente'), 'C: item recusado recente continua visível para resolver');
    ok((await pg.evaluate(() => S.deadQueue.length)) === 1, 'C: quarentena velha descartada');
  });

  await cenario('D', async (pg, c) => {
    c.nuvem.tarefas = [T('t1')];
    await pg.evaluate(([a, bb]) => { S.data.tarefas = [a, bb]; S.vistos = { uid: 'u1', t: { tarefas: ['t1', 't2'] } }; }, [T('t1'), T('t2')]);
    c.rede(true);
  }, async (pg, c) => {
    await pg.evaluate(() => pullAll(true));
    ok(JSON.stringify(await ids(pg)) === '["t1","t2"]', 'D: falha de rede não apaga nada do aparelho');
  });

  await cenario('E', async (pg, c) => {
    c.nuvem.tarefas = [T('t1')];
    await pg.evaluate(([a, bb]) => { S.data.tarefas = [a, bb]; S.vistos = { uid: 'outra-conta', t: { tarefas: ['t1', 't2'] } }; }, [T('t1'), T('t2')]);
  }, async (pg) => {
    await pg.evaluate(() => pullAll(true));
    const i = await ids(pg);
    ok(!i.includes('t2'), 'E: troca de conta não mantém dado local de outra conta (cache segue a nuvem)');
    ok((await pg.evaluate(() => S.vistos.uid)) === 'u1', 'E: ids vistos recomeçam para a conta nova');
  });

  await cenario('F', async (pg, c) => {
    for (const k of Object.keys(c.nuvem)) c.nuvem[k] = [];
    await pg.evaluate(([a, bb]) => { S.queue = []; S.deadQueue = []; S.data.tarefas = [a, bb]; S.vistos = { uid: 'u1', t: { tarefas: ['t1', 't2'] } }; }, [T('t1'), T('t2')]);
  }, async (pg) => {
    const r = await pg.evaluate(() => pullAll(true));
    ok(r === 'vazio' || (await ids(pg)).length === 2, 'F: resposta vazia da nuvem não é tratada como "apagou tudo"');
  });

  // G–I: excluir uma meta com histórico e desfazer (antes, durante e depois do envio)
  const META = { id: 'm1', nome: 'Correr 100 km', valor_alvo: 100, valor_atual: 0, criado_em: '2026-12-01T00:00:00Z' };
  const REGS = [{ id: 'r1', meta_id: 'm1', data: '2026-12-02', valor: 5, nota: 'a' }, { id: 'r2', meta_id: 'm1', data: '2026-12-03', valor: 7.5, nota: null }];
  const comMeta = async (pg, c) => {
    c.nuvem.tarefas = [T('t1')]; c.nuvem.metas = [{ ...META }, { ...META, id: 'm2' }]; c.nuvem.meta_registros = [...REGS.map(r => ({ ...r })), { ...REGS[0], id: 'r9', meta_id: 'm2' }];
    await pg.evaluate(() => { S.queue = []; S.deadQueue = []; }); await pg.evaluate(() => pullAll(true));
    await pg.evaluate(() => { const b = document.createElement('button'); b.dataset.id = 'm1'; Actions['meta-del'](b); });
  };
  const desfazer = pg => pg.evaluate(() => [...document.querySelectorAll('.toast button')].pop().click());
  const esperarFila = pg => pg.waitForFunction(() => !S.queue.length && !S.flushing, null, { timeout: 8000 });
  const resumo = c => JSON.stringify([c.nuvem.metas.some(m => m.id === 'm1'), c.nuvem.meta_registros.filter(r => r.meta_id === 'm1').map(r => [r.id, r.valor, r.data]).sort()]);
  const CHEIO = JSON.stringify([true, [['r1', 5, '2026-12-02'], ['r2', 7.5, '2026-12-03']]]);
  const local = pg => pg.evaluate(() => JSON.stringify([!!byId('metas', 'm1'), T('meta_registros').filter(r => r.meta_id === 'm1').map(r => [r.id, r.valor, r.data]).sort()]));

  await cenario('G', comMeta, async (pg, c) => {
    await desfazer(pg);
    ok(await local(pg) === CHEIO, 'G: desfazer a exclusão recria a meta e os registros no aparelho (mesmos ids e valores)');
    ok(await pg.evaluate(() => S.queue.every(q => q.op !== 'del')), 'G: desfazer antes do envio cancela as exclusões pendentes na fila');
    await pg.evaluate(() => flush(true)); await esperarFila(pg);
    ok(resumo(c) === CHEIO, 'G: a nuvem fica com a meta e os registros (nada é apagado no fim do envio)');
    await pg.evaluate(() => { dbDelete('metas', 'm2'); }); await pg.evaluate(() => flush(true)); await esperarFila(pg);
    ok(!c.nuvem.metas.some(m => m.id === 'm2'), 'G: exclusão sem desfazer continua chegando à nuvem');
  });

  await cenario('H', async (pg, c) => {
    c.antesDoDelete = async () => { c.antesDoDelete = null; await desfazer(pg); }; // desfaz com o 1º DELETE no ar
    await comMeta(pg, c);
  }, async (pg, c) => {
    await pg.evaluate(() => flush(true)); await esperarFila(pg);
    ok(c.dels.length === 1, 'H: desfazer durante o envio cancela as exclusões que ainda não saíram (' + c.dels.length + ' enviada)');
    ok(resumo(c) === CHEIO && await local(pg) === CHEIO, 'H: a exclusão que já tinha saído é refeita logo em seguida');
  });

  await cenario('I', comMeta, async (pg, c) => {
    await pg.evaluate(() => flush(true)); await esperarFila(pg);
    ok(!c.nuvem.metas.some(m => m.id === 'm1'), 'I: exclusão enviada');
    await desfazer(pg); await pg.evaluate(() => pullAll(true)); await esperarFila(pg);
    ok(resumo(c) === CHEIO && await local(pg) === CHEIO, 'I: desfazer depois do envio, com um pull no meio, mantém a meta e os registros');
  });

  await cenario('J', async (pg, c) => { c.nuvem.tarefas = [T('t1')]; await pg.evaluate(() => { S.queue = []; S.deadQueue = []; S.data.areas = [{ id: 'a1', nome: 'Trabalho' }]; }); }, async (pg, c) => {
    // edição feita com um envio no ar não pode se perder
    await pg.evaluate(() => { dbUpsert('projetos', { id: 'pj', nome: 'Projeto', tipo: 'projeto', area_id: 'a1', pai_id: null }); dbUpsert('projetos', { id: 'fr', nome: 'Frente', tipo: 'frente', area_id: 'a1' });
      dbPatch('projetos', 'pj', { pai_id: 'fr' }); const p = flush(true); dbPatch('projetos', 'pj', { nome: 'Projeto novo' }); return p; });
    await esperarFila(pg);
    const ordem = c.posts.filter(p => p[0] === 'projetos').map(p => p[1][0]);
    ok(ordem.indexOf('fr') >= 0 && ordem.indexOf('fr') < ordem.indexOf('pj'), 'J: a frente é enviada antes do projeto que está dentro dela (' + ordem.join(',') + ')');
    ok(c.nuvem.projetos.find(p => p.id === 'pj').nome === 'Projeto novo', 'J: edição feita durante o envio também chega à nuvem');
  });

  /* ---- foto da nuvem mais velha que um envio (K): não pode sobrescrever o aparelho ---- */
  const titulo = (pg, id) => pg.evaluate(i => (byId('tarefas', i) || {}).titulo, id);
  const tNuvem = (c, id) => (c.nuvem.tarefas.find(t => t.id === id) || {}).titulo;
  const base = async (pg, c) => { c.nuvem.tarefas = [T('t1'), T('t2')]; await pg.evaluate(() => { S.queue = []; S.deadQueue = []; }); await pg.evaluate(() => pullAll(true)); };
  const enviar = (pg, fn) => pg.evaluate('(async () => { (' + fn + ')(); await flush(true); })()');

  await cenario('Ka', base, async (pg, c) => {
    c.antesDoPost = async () => { c.antesDoPost = null; await pg.evaluate(() => { dbPatch('tarefas', 't2', { titulo: 'editada no envio' }); }); };
    await pg.evaluate(() => { dbUpsert('tarefas', { id: 'novo', titulo: 'criada offline' }); dbPatch('tarefas', 't1', { titulo: 'editada offline' }); });
    await pg.evaluate(() => pullAll(true));
    ok(await titulo(pg, 'novo') === 'criada offline', 'Ka: editar outra linha durante o envio não some com o item criado offline');
    ok(await titulo(pg, 't1') === 'editada offline' && await titulo(pg, 't2') === 'editada no envio', 'Ka: nenhuma edição volta atrás (' + await titulo(pg, 't1') + ', ' + await titulo(pg, 't2') + ')');
    await esperarFila(pg); await pg.evaluate(() => pullAll(true));
    ok(tNuvem(c, 'novo') === 'criada offline' && tNuvem(c, 't1') === 'editada offline' && tNuvem(c, 't2') === 'editada no envio', 'Ka: a nuvem termina com as três mudanças');
  });

  await cenario('Kb', base, async (pg, c) => {
    c.depoisDaFoto = async t => { if (t !== 'tarefas') return; c.depoisDaFoto = null;
      await enviar(pg, () => { dbPatch('tarefas', 't1', { titulo: 'editada no download' }); dbUpsert('tarefas', { id: 'novo', titulo: 'criada no download' }); dbDelete('tarefas', 't2'); }); };
    const r = await pg.evaluate(() => pullAll(true));
    ok(await titulo(pg, 't1') === 'editada no download', 'Kb: edição feita e enviada durante o download não volta atrás');
    ok(await titulo(pg, 'novo') === 'criada no download', 'Kb: item criado e enviado durante o download não some');
    ok(await titulo(pg, 't2') === undefined, 'Kb: item excluído durante o download não reaparece');
    ok(r !== false && await pg.evaluate(() => S.vistos.t.tarefas.slice().sort().join()) === 'novo,t1', 'Kb: a foto aplicada é a posterior ao envio (' + r + ')');
  });

  await cenario('Kc', base, async (pg, c) => {
    let fotos = 0;
    c.depoisDaFoto = async t => { if (t !== 'tarefas') return; fotos++; if (fotos > 20) return;
      await pg.evaluate(async n => { dbPatch('tarefas', 't1', { titulo: 'versão ' + n }); await flush(true); }, fotos); };
    const r = await pg.evaluate(() => pullAll(true));
    ok(r === false && fotos > 1 && fotos <= 5, 'Kc: se os envios não param, desiste depois de poucas tentativas (' + fotos + ' downloads, retorno ' + r + ')');
    ok(await titulo(pg, 't1') === 'versão ' + fotos && await titulo(pg, 't2') === 'tarefa t2', 'Kc: e sai sem mexer no aparelho');
    c.depoisDaFoto = null; ok(await pg.evaluate(() => pullAll(true)) !== false && await titulo(pg, 't1') === 'versão ' + fotos && tNuvem(c, 't1') === 'versão ' + fotos, 'Kc: o pull seguinte resolve');
  });

  await cenario('Kd', base, async (pg, c) => {
    let n = 0; c.antesDoPost = async () => ++n > 1 ? 'cair' : ''; // o 1º envio chega, o 2º cai
    await pg.evaluate(() => { dbUpsert('tarefas', { id: 'n1', titulo: 'n1' }); dbUpsert('tarefas', { id: 'n2', titulo: 'n2' }); dbPatch('tarefas', 't1', { titulo: 'editada' }); });
    await pg.evaluate(() => pullAll(true));
    ok(await titulo(pg, 'n1') === 'n1' && await titulo(pg, 'n2') === 'n2' && await titulo(pg, 't1') === 'editada', 'Kd: envio interrompido no meio pela rede não descarta nada do aparelho');
    c.antesDoPost = null; await pg.evaluate(() => flush(true)); await esperarFila(pg);
    ok(tNuvem(c, 'n1') === 'n1' && tNuvem(c, 'n2') === 'n2' && tNuvem(c, 't1') === 'editada', 'Kd: o que faltou chega depois');
  });

  await cenario('Ke', base, async (pg) => {
    await pg.evaluate(() => { const t = { ...byId('tarefas', 't1') }; dbDelete('tarefas', 't1'); S.queue = [];
      S.deadQueue = [{ op: 'del', t: 'tarefas', id: 't1', motivo: 'x', quando: nowISO() }, { op: 'del', t: 'tarefas', id: 't2', motivo: 'x', quando: nowISO() }, { op: 'del', t: 'metas', id: 't1', motivo: 'x', quando: nowISO() }]; saveDead();
      dbUpsert('tarefas', t); });
    const d = await pg.evaluate(() => [S.deadQueue, JSON.parse(localStorage.getItem(LSK.dead))].map(q => q.map(i => i.t + ':' + i.id).join()));
    ok(d[0] === 'tarefas:t2,metas:t1' && d[1] === d[0], 'Ke: recriar o item retira da quarentena só a exclusão dele (' + d[0] + ')');
  });

  /* ---- apagada em outro aparelho e editada aqui (L): o envio não pode recriar ---- */
  const apagar = (c, id) => { c.nuvem.tarefas = c.nuvem.tarefas.filter(t => t.id !== id); };
  const avisos = pg => pg.evaluate(() => [...document.querySelectorAll('.toast')].map(t => t.innerText).join(' | '));

  await cenario('La', base, async (pg, c) => { // o temporizador de envio vence com o download no ar
    apagar(c, 't2'); await pg.evaluate(() => { window.__env = 0; const f = sb; sb = async (m, cam, ...r) => { if (m !== 'GET' && window.__baixa) window.__env++; return f(m, cam, ...r); }; });
    c.depoisDaFoto = async t => { if (t !== 'tarefas') return; c.depoisDaFoto = null; await pg.evaluate(() => { window.__baixa = true; dbPatch('tarefas', 't2', { titulo: 'editada' }); dbUpsert('tarefas', { id: 'n1', titulo: 'n1' }); }); await new Promise(k => setTimeout(k, 1300)); await pg.evaluate(() => { window.__baixa = false; }); };
    await pg.evaluate(() => pullAll(true)); await esperarFila(pg);
    ok(await pg.evaluate(() => window.__env) === 0, 'La: o envio automático espera o download terminar');
    ok(!tNuvem(c, 't2') && await titulo(pg, 't2') === undefined && tNuvem(c, 'n1') === 'n1', 'La: a apagada não volta, e o item criado no meio do download chega à nuvem');
  });

  await cenario('Lb', base, async (pg, c) => { // sem pull no meio: a exclusão só é descoberta no envio
    apagar(c, 't2'); await pg.evaluate(async () => { dbPatch('tarefas', 't2', { titulo: 'minha edição' }); dbPatch('tarefas', 't1', { titulo: 'segue' }); await flush(true); }); await esperarFila(pg);
    ok(!tNuvem(c, 't2') && await titulo(pg, 't2') === undefined, 'Lb: apagada na nuvem e editada aqui não é recriada pelo envio');
    ok(tNuvem(c, 't1') === 'segue', 'Lb: o resto do envio segue normalmente');
    ok(/"minha edição" foi apagado em outro aparelho/.test(await avisos(pg)), 'Lb: a edição descartada não some calada');
    await desfazer(pg); await pg.evaluate(() => flush(true)); await esperarFila(pg);
    ok(tNuvem(c, 't2') === 'minha edição' && await titulo(pg, 't2') === 'minha edição', 'Lb: Desfazer recria o item com a edição');
    await pg.evaluate(() => dbPatch('tarefas', 't2', { titulo: 'de novo' })); await pg.evaluate(() => pullAll(true)); await esperarFila(pg); ok(tNuvem(c, 't2') === 'de novo', 'Lb: e volta a ser um item normal');
  });

  await cenario('Lc', base, async (pg, c) => { // sessão expirada: a RLS responde vazio para tudo e recusa a gravação
    const guardada = c.nuvem.tarefas; c.nuvem.tarefas = []; c.antesDoPost = async () => 'cair';
    await pg.evaluate(async () => { dbPatch('tarefas', 't1', { titulo: 'não perder' }); await flush(true); });
    ok(await titulo(pg, 't1') === 'não perder' && await pg.evaluate(() => S.queue.length) === 1, 'Lc: resposta vazia não é prova de exclusão; a edição fica na fila');
    c.nuvem.tarefas = guardada; c.antesDoPost = null; await pg.evaluate(() => flush(true)); await esperarFila(pg); ok(tNuvem(c, 't1') === 'não perder', 'Lc: e chega quando a sessão volta');
  });

  await cenario('Ld', base, async (pg, c) => { // criada aqui, enviada, apagada em outro lugar antes de qualquer pull
    await enviar(pg, () => { dbUpsert('tarefas', { id: 'n1', titulo: 'nova' }); }); ok(tNuvem(c, 'n1') === 'nova', 'Ld: item criado aqui é enviado');
    apagar(c, 'n1'); await enviar(pg, () => { dbPatch('tarefas', 'n1', { titulo: 'nova 2' }); }); await esperarFila(pg); ok(!tNuvem(c, 'n1'), 'Ld: depois de enviado, vale a mesma regra');
    c.rede(true); await enviar(pg, () => { dbPatch('tarefas', 't1', { titulo: 'sem rede' }); }); ok(await titulo(pg, 't1') === 'sem rede' && await pg.evaluate(() => S.queue.length) === 1, 'Ld: falha de rede não é exclusão'); c.rede(false);
    await pg.evaluate(async () => { S.syncPausado = false; await fullPush(); }); await esperarFila(pg); apagar(c, 't2'); await pg.evaluate(() => fullPush()); await esperarFila(pg); ok(tNuvem(c, 't2') === 'tarefa t2' && tNuvem(c, 't1') === 'sem rede', 'Ld: o envio completo (backup, nuvem vazia) continua recriando tudo');
  });

  await cenario('Le', base, async (pg, c) => { // o DELETE chegou, a resposta não
    for (const [t, id] of [['tarefas', 't2'], ['metas', 'mt']]) {
      if (t === 'metas') { c.nuvem.metas = [{ id: 'mt', nome: 'Meta', valor_alvo: 9 }, { id: 'mu', nome: 'Outra', valor_alvo: 1 }]; await pg.evaluate(() => { S.syncPausado = false; return pullAll(true); }); }
      c.perderResposta = true; await pg.evaluate(async ([t, id]) => { window.__r = { ...dbDelete(t, id) }; S.syncPausado = false; await flush(true); }, [t, id]);
      ok(!c.nuvem[t].some(x => x.id === id) && await pg.evaluate(() => S.queue.some(q => q.op === 'del')), 'Le: ' + t + ': apagada na nuvem, com a exclusão ainda na fila');
      await pg.evaluate(async t => { dbUpsert(t, window.__r); S.syncPausado = false; await flush(true); }, t); await esperarFila(pg);
      ok(c.nuvem[t].some(x => x.id === id) && await pg.evaluate(([t, id]) => !!byId(t, id), [t, id]) && !/apagado em outro aparelho/.test(await avisos(pg)), 'Le: ' + t + ': Desfazer recria, sem o aviso falso');
    }
  });

  await cenario('Lf', async (pg, c) => { // mais de uma página: sem order, o banco muda a ordem de uma página para outra
    c.nuvem.tarefas = Array.from({ length: 1500 }, (_, i) => T('p' + String(i).padStart(4, '0'), { criado_em: new Date(Date.UTC(2026, 0, 1) + (1500 - i) * 60000).toISOString() })); c.nuvem.areas = [{ id: 'z', nome: 'Primeira' }, { id: 'a', nome: 'Segunda' }];
    let vez = 0; c.ordens = {}; c.pagina = (t, u, faixa) => { const l = (c.nuvem[t] || []).slice(), o = u.searchParams.get('order'); (c.ordens[t] = c.ordens[t] || []).push(o); if (l.length < 1000) return l;
      if (o) l.sort((x, y) => x.id < y.id ? -1 : 1); else if (vez++ % 2) l.reverse(); const [de, ate] = (faixa || '0-999').split('-').map(Number); return l.slice(de, ate + 1); };
    await pg.evaluate(ls => { S.queue = []; S.deadQueue = []; S.data.tarefas = ls; S.vistos = { uid: 'u1', t: { tarefas: ls.map(t => t.id) } }; }, c.nuvem.tarefas);
  }, async (pg, c) => {
    await pg.evaluate(() => pullAll(true)); const r = await pg.evaluate(() => [S.data.tarefas.length, new Set(S.data.tarefas.map(t => t.id)).size, S.data.tarefas[0].id, S.data.areas.map(a => a.id).join()]);
    ok(r[0] === 1500 && r[1] === 1500, 'Lf: com 1500 linhas, nenhuma fica fora entre as páginas nem parece apagada (' + r[0] + ')');
    ok(r[2] === 'p1499' && r[3] === 'z,a' && c.ordens.areas.every(o => !o), 'Lf: a tabela grande vem por data de criação, e a pequena na ordem de sempre');
  });

  /* ---- metas, objetivos e missão do dia (M) ---- */
  const U = n => '00000000-0000-4000-8000-00000000000' + n;
  const M = { area: U(1), obj: U(2), meta: U(3), frente: U(4), proj: U(5), hab: U(6), tar: U(7) };
  // grava sem internet, confirma que nada chegou, volta a internet e espera a fila esvaziar
  async function gravarOffline(pg, c, linhas) {
    c.rede(true);
    await pg.evaluate(async ls => { S.queue = []; S.deadQueue = []; S.vistos = { uid: 'u1', t: {} }; for (const [t, r] of ls) dbUpsert(t, r); await flush(true); }, linhas);
    const antes = c.posts.length;
    c.rede(false);
    await pg.evaluate(() => { S.syncPausado = false; return pullAll(true); });
    await pg.waitForFunction(() => !S.queue.length && !S.flushing, null, { timeout: 8000 }).catch(() => {});
    return antes;
  }
  const quarentena = pg => pg.evaluate(() => S.deadQueue.map(i => i.t + ': ' + i.motivo));

  await cenario('Ma', async () => {}, async (pg, c) => {
    // criados na ordem inversa de propósito: quem ordena é a sincronização
    const antes = await gravarOffline(pg, c, [
      ['tarefas', T(M.tar, { projeto_id: M.proj, meta_id: M.meta })],
      ['projetos', { id: M.frente, area_id: M.area, nome: 'Frente', tipo: 'frente' }],
      ['projetos', { id: M.proj, area_id: M.area, nome: 'Projeto', tipo: 'projeto', pai_id: M.frente, meta_id: M.meta }],
      ['metas', { id: M.meta, nome: 'Meta', valor_alvo: 10, objetivo_id: M.obj }],
      ['objetivos', { id: M.obj, area_id: M.area, nome: 'Objetivo', ano: 2027 }],
      ['areas', { id: M.area, nome: 'Área M' }]]);
    ok(antes === 0, 'Ma: sem internet nada é enviado');
    const ordem = c.posts.map(p => p[0]).filter(t => ['objetivos', 'metas', 'projetos', 'tarefas'].includes(t)).filter((t, i, a) => t !== a[i - 1]);
    ok(ordem.join() === 'objetivos,metas,projetos,tarefas', 'Ma: chegam na ordem objetivo, meta, projeto, tarefa (' + ordem.join() + ')');
    ok(c.nuvem.metas[0].objetivo_id === M.obj && c.nuvem.projetos.find(p => p.id === M.proj).meta_id === M.meta && c.nuvem.tarefas.find(t => t.id === M.tar).meta_id === M.meta, 'Ma: os vínculos chegam preenchidos');
    ok((await quarentena(pg)).length === 0, 'Ma: nada vai para a quarentena');
  });

  await cenario('Mb', async () => {}, async (pg, c) => {
    await gravarOffline(pg, c, [
      ['metas', { id: 'antiga', nome: 'Livros', valor_alvo: 12, valor_atual: 0, direcao: 'aumentar', ano: 2026, concluida: false }],
      ['metas', { id: 'feita', nome: 'Km', valor_alvo: 300, concluida: true }]]);
    const m = c.nuvem.metas.find(x => x.id === 'antiga'), f = c.nuvem.metas.find(x => x.id === 'feita');
    ok(m && m.tipo === 'numero' && m.status === 'ativa' && m.valor_inicial === 0 && JSON.stringify(m.trimestres_chave) === '[]', 'Mb: meta sem os campos novos é enviada com os valores padrão');
    ok(f && f.status === 'batida' && f.concluida === true, 'Mb: meta concluída sem status é enviada como batida');
    ok((await quarentena(pg)).length === 0, 'Mb: nenhuma das duas vai para a quarentena');
  });

  await cenario('Mc', async () => {}, async (pg, c) => {
    const antes = await gravarOffline(pg, c, [['dias', { data: '2026-12-30', energia: 4, missao_tipo: 'tarefa', missao_id: M.tar, missao_resultado: 'nao_feita', missao_motivo: 'clareza' }]]);
    const d = (c.nuvem.dias || [])[0] || {};
    ok(antes === 0 && d.data === '2026-12-30' && d.missao_tipo === 'tarefa' && d.missao_id === M.tar && d.missao_resultado === 'nao_feita' && d.missao_motivo === 'clareza', 'Mc: missão fechada sem internet chega depois com os 4 campos');
    ok((await quarentena(pg)).length === 0, 'Mc: missão que aponta para item inexistente não vai para a quarentena');
  });

  await cenario('Md', async () => {}, async (pg, c) => {
    const linhas = [
      ['areas', { id: M.area, nome: 'Área M' }],
      ['objetivos', { id: M.obj, area_id: M.area, nome: 'Objetivo', ano: 2027, status: 'concluido', ordem: 3, criado_em: '2026-12-30T10:00:00Z' }],
      ['metas', { id: M.meta, nome: 'Peso', valor_alvo: 80, objetivo_id: M.obj, valor_inicial: 92.5, tipo: 'numero', status: 'fila', trimestres_chave: [1, 3], mentor: 'Fulano' }],
      ['projetos', { id: M.proj, area_id: M.area, nome: 'Projeto', tipo: 'projeto', meta_id: M.meta }],
      ['habitos', { id: M.hab, nome: 'Correr', meta_id: M.meta, hora: '07:30:00', duracao_min: 40, versao_minima: '10 minutos' }],
      ['tarefas', T(M.tar, { meta_id: M.meta, versao_minima: 'só abrir o arquivo' })],
      ['dias', { data: '2026-12-31', missao_tipo: 'rotina', missao_id: M.hab, missao_resultado: 'minima', missao_motivo: 'tempo' }]];
    await gravarOffline(pg, c, linhas);
    // como se fosse outro aparelho: começa vazio e baixa tudo
    const r = await pg.evaluate(async ls => { S.data = tabelasVazias(); S.vistos = { uid: 'u1', t: {} }; await pullAll(true);
      const dif = []; for (const [t, l] of ls) { const v = byId(t, l[TABLES[t]]) || {}; for (const k of Object.keys(l)) if (JSON.stringify(v[k]) !== JSON.stringify(l[k])) dif.push(t + '.' + k); } return dif; }, linhas);
    ok(r.length === 0, 'Md: todos os campos novos vão e voltam sem perda' + (r.length ? ' (' + r.join() + ')' : ''));
    ok((await quarentena(pg)).length === 0, 'Md: nada vai para a quarentena');
  });
  await b.close();
  console.log(falhas ? '\n' + falhas + ' falha(s)' : '\nTodos os testes passaram');
  process.exit(falhas ? 1 : 0);
})();
