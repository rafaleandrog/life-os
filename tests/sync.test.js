/* Teste de integração da sincronização (exclusão remota, offline, quarentena, falha de rede).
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
    const nuvem = { tarefas: [] }; const posts = []; let derrubarRede = false;
    await pg.route(/^https?:\/\/(?!localhost)/, async r => {
      const u = new URL(r.request().url());
      if (!u.pathname.startsWith('/rest/v1/')) return r.abort();
      if (derrubarRede) return r.abort();
      const t = u.pathname.replace('/rest/v1/', ''), m = r.request().method();
      if (m === 'GET') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(nuvem[t] || []) });
      if (m === 'POST') { const rows = JSON.parse(r.request().postData() || '[]'); posts.push([t, rows.map(x => x.id)]);
        for (const x of rows) { nuvem[t] = (nuvem[t] || []).filter(y => y.id !== x.id).concat([x]); } return r.fulfill({ status: 204, body: '' }); }
      if (m === 'DELETE') return r.fulfill({ status: 204, body: '' });
      r.fulfill({ status: 200, body: '[]' });
    });
    await pg.goto(BASE + '#/geral'); await pg.waitForFunction(() => typeof pullAll === 'function' && typeof S !== 'undefined');
    await pg.evaluate(() => { window.LifeOSAuth = window.LifeOSAuth || {}; LifeOSAuth.state = { user: { id: 'u1', email: 'a@b.c' }, session: { access_token: 'x' } }; CFG.url = 'https://x.supabase.co'; CFG.key = 'k'; S.syncPausado = false; });
    const ctl = { nuvem, posts, rede: v => { derrubarRede = v; } };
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
  await b.close();
  console.log(falhas ? '\n' + falhas + ' falha(s)' : '\nTodos os testes passaram');
  process.exit(falhas ? 1 : 0);
})();
