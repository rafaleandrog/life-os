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
      if (m === 'GET') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(nuvem[t] || []) });
      if (m === 'POST') { const rows = JSON.parse(r.request().postData() || '[]'); posts.push([t, rows.map(x => x.id)]);
        for (const x of rows) { nuvem[t] = (nuvem[t] || []).filter(y => y.id !== x.id).concat([x]); } return r.fulfill({ status: 204, body: '' }); }
      if (m === 'DELETE') { if (ctl.antesDoDelete) await ctl.antesDoDelete(t);
        const [k, v] = u.search.slice(1).split('='), id = decodeURIComponent(v).replace(/^eq\./, ''); dels.push([t, id]);
        nuvem[t] = (nuvem[t] || []).filter(y => String(y[k]) !== id); return r.fulfill({ status: 204, body: '' }); }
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
  await b.close();
  console.log(falhas ? '\n' + falhas + ' falha(s)' : '\nTodos os testes passaram');
  process.exit(falhas ? 1 : 0);
})();
