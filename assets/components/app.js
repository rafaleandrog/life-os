'use strict';
/* ============ BOOTSTRAP DA APLICAÇÃO ============ */
const BootHooks = [];

/* ---- SQL idempotente (seção 5 do spec — botão "copiar SQL") ---- */
const SQL_SETUP = `-- LIFE OS v4.1 — script de criação (idempotente; pode rodar mais de uma vez)
-- ===== NÚCLEO =====
create table if not exists areas (
  id uuid primary key default gen_random_uuid(),
  nome text not null, cor text not null default '#7C5CFC',
  icone text default '📌', ordem int default 0,
  criado_em timestamptz default now());

create table if not exists projetos (
  id uuid primary key default gen_random_uuid(),
  area_id uuid references areas(id) on delete cascade,
  nome text not null, status text default 'ativo',
  icone text default '📁',
  prazo date, criado_em timestamptz default now());

create table if not exists secoes (
  id uuid primary key default gen_random_uuid(),
  projeto_id uuid references projetos(id) on delete cascade,
  nome text not null, ordem int default 0);

create table if not exists etiquetas (
  id uuid primary key default gen_random_uuid(),
  nome text unique not null, cor text default '#9AA0B0');

create table if not exists tarefas (
  id uuid primary key default gen_random_uuid(),
  titulo text not null, descricao text,
  area_id uuid references areas(id) on delete set null,
  projeto_id uuid references projetos(id) on delete set null,
  secao_id uuid references secoes(id) on delete set null,
  vencimento date,
  hora time,
  prioridade int default 4,
  estimativa_min int,
  recorrencia jsonb,
  subtarefas jsonb default '[]',
  etiquetas text[] default '{}',
  comentarios jsonb default '[]',
  links jsonb default '[]',
  ordem int default 0,
  origem text,
  abandonada boolean default false,
  concluida boolean default false, concluida_em timestamptz,
  criado_em timestamptz default now());

create table if not exists filtros (
  id uuid primary key default gen_random_uuid(),
  nome text not null, criterios jsonb not null, ordem int default 0);

create table if not exists habitos (
  id uuid primary key default gen_random_uuid(),
  nome text not null, icone text default '✅',
  area_id uuid references areas(id) on delete set null,
  tipo text not null,
  meta_quantidade numeric, unidade text, freq_semanal int,
  dias_ativos int[] default '{0,1,2,3,4,5,6}',
  tolerancia_streak boolean default false,
  fonte_auto text,
  ativo boolean default true, criado_em timestamptz default now());

create table if not exists habito_registros (
  id uuid primary key default gen_random_uuid(),
  habito_id uuid references habitos(id) on delete cascade,
  data date not null, valor numeric default 1,
  unique (habito_id, data));

create table if not exists blocos (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  area_id uuid references areas(id) on delete set null,
  projeto_id uuid references projetos(id) on delete set null,
  tarefa_id uuid references tarefas(id) on delete set null,
  inicio timestamptz not null, fim timestamptz not null,
  tempo_real_min int, foco boolean default false, template text);

create table if not exists rotina_modelos (
  id uuid primary key default gen_random_uuid(),
  nome text not null, guiada boolean default false,
  blocos jsonb not null);

-- ===== RITUAL DIÁRIO =====
create table if not exists dias (
  data date primary key,
  energia int, humor int, nota text,
  planejado boolean default false,
  encerrado boolean default false);

-- ===== METAS =====
create table if not exists objetivos (
  id uuid primary key default gen_random_uuid(),
  area_id uuid references areas(id) on delete set null,
  nome text not null, ano int not null,
  status text not null default 'ativo' check (status in ('ativo','concluido','encerrado')),
  ordem int default 0, criado_em timestamptz default now());

create table if not exists metas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  area_id uuid references areas(id) on delete set null,
  valor_alvo numeric not null, valor_atual numeric default 0,
  unidade text, direcao text default 'aumentar', prazo date, ano int,
  vinculo_tipo text,
  vinculo_id uuid, fator_conversao numeric default 1,
  concluida boolean default false, criado_em timestamptz default now());

create table if not exists meta_registros (
  id uuid primary key default gen_random_uuid(),
  meta_id uuid references metas(id) on delete cascade,
  data date default current_date, valor numeric not null, nota text);

-- ===== FINANÇAS · FLUXO =====
create table if not exists categorias_financeiras (
  id uuid primary key default gen_random_uuid(),
  nome text not null, tipo text not null,
  cor text default '#5CC8FC', orcamento_mensal numeric);

create table if not exists contas_financeiras (
  id uuid primary key default gen_random_uuid(),
  nome text not null, tipo text default 'conta');

create table if not exists lancamentos_financeiros (
  id uuid primary key default gen_random_uuid(),
  tipo text not null, valor numeric not null, data date not null,
  categoria_id uuid references categorias_financeiras(id) on delete set null,
  conta_id uuid references contas_financeiras(id) on delete set null,
  descricao text, pago boolean default true, recorrencia jsonb,
  criado_em timestamptz default now());

-- ===== FINANÇAS · INVESTIMENTOS =====
create table if not exists investimentos_ativos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  classe text default 'outros',
  instituicao text, ativo boolean default true,
  criado_em timestamptz default now());

create table if not exists investimentos_movimentos (
  id uuid primary key default gen_random_uuid(),
  ativo_id uuid references investimentos_ativos(id) on delete cascade,
  tipo text not null,
  valor numeric not null, data date not null default current_date,
  nota text, criado_em timestamptz default now());

create table if not exists investimentos_saldos (
  id uuid primary key default gen_random_uuid(),
  ativo_id uuid references investimentos_ativos(id) on delete cascade,
  data date not null default current_date,
  saldo numeric not null,
  unique (ativo_id, data));

-- ===== MUSCULAÇÃO =====
create table if not exists treino_planilhas (
  id uuid primary key default gen_random_uuid(),
  nome text not null, ordem int default 0, ativo boolean default true,
  criado_em timestamptz default now());

create table if not exists treino_exercicios (
  id uuid primary key default gen_random_uuid(),
  planilha_id uuid references treino_planilhas(id) on delete cascade,
  nome text not null, grupo_muscular text,
  series_alvo int default 3, observacao text, ordem int default 0);

create table if not exists treino_sessoes (
  id uuid primary key default gen_random_uuid(),
  planilha_id uuid references treino_planilhas(id) on delete set null,
  data date not null default current_date,
  nota text, criado_em timestamptz default now());

create table if not exists treino_registros (
  id uuid primary key default gen_random_uuid(),
  sessao_id uuid references treino_sessoes(id) on delete cascade,
  exercicio_id uuid references treino_exercicios(id) on delete set null,
  exercicio_nome text not null,
  carga_max numeric, series_feitas int, observacao text);

-- ===== CORRIDA E CORPO =====
create table if not exists corridas (
  id uuid primary key default gen_random_uuid(),
  data date not null default current_date,
  distancia_km numeric not null, tempo_seg int not null,
  percepcao int, tipo text, nota text,
  criado_em timestamptz default now());

create table if not exists corpo_registros (
  id uuid primary key default gen_random_uuid(),
  data date not null default current_date,
  peso_kg numeric, medidas jsonb);

-- ===== LEITURA =====
create table if not exists livros (
  id uuid primary key default gen_random_uuid(),
  titulo text not null, autor text,
  status text default 'quero_ler',
  paginas_total int, pagina_atual int default 0,
  inicio date, fim date, avaliacao int, resenha text,
  area_id uuid references areas(id) on delete set null,
  criado_em timestamptz default now());

create table if not exists artigos (
  id uuid primary key default gen_random_uuid(),
  titulo text not null, url text, fonte text,
  status text default 'para_ler', conteudo_cache text,
  criado_em timestamptz default now());

create table if not exists leitura_notas (
  id uuid primary key default gen_random_uuid(),
  livro_id uuid references livros(id) on delete cascade,
  artigo_id uuid references artigos(id) on delete cascade,
  tipo text not null,
  conteudo text not null, pagina int, tags text[] default '{}',
  proxima_revisao date default current_date,
  intervalo_dias int default 1, arquivada boolean default false,
  criado_em timestamptz default now());

create table if not exists leitura_registros (
  id uuid primary key default gen_random_uuid(),
  livro_id uuid references livros(id) on delete cascade,
  data date not null default current_date, paginas int not null);

-- ===== ESCRITA =====
create table if not exists textos (
  id uuid primary key default gen_random_uuid(),
  titulo text not null default 'Sem título',
  conteudo text default '', status text default 'rascunho',
  tags text[] default '{}',
  area_id uuid references areas(id) on delete set null,
  palavras int default 0,
  criado_em timestamptz default now(),
  atualizado_em timestamptz default now());

-- ===== REVISÕES E CONQUISTAS =====
create table if not exists revisoes (
  id uuid primary key default gen_random_uuid(),
  tipo text default 'semanal',
  periodo_inicio date not null, periodo_fim date not null,
  metricas jsonb, respostas jsonb,
  criado_em timestamptz default now());

create table if not exists conquistas (
  codigo text primary key,
  desbloqueada_em timestamptz default now());

-- ===== CONFIGURAÇÕES =====
create table if not exists configuracoes (chave text primary key, valor jsonb);

-- ===== BUGS E SUGESTÕES =====
create table if not exists feedback (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  problema text, solucao text,
  status text default 'aberto',
  criado_em timestamptz default now());

-- ===== ALIMENTAÇÃO (MVP) =====
create table if not exists nutricao_perfil (
  id uuid primary key default gen_random_uuid(),
  meta_cal numeric, meta_prot numeric, meta_carb numeric, meta_gord numeric,
  sexo text, idade numeric, altura numeric, peso numeric,
  objetivo text, meta_peso_semana numeric, nivel_atividade text);

create table if not exists alimentos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  base text not null default '100g',
  cal numeric, prot numeric, carb numeric, gord numeric,
  gramas_unidade numeric,
  favorito boolean default false,
  categoria text default 'geral',
  criado_em timestamptz default now());

create table if not exists nutricao_registros (
  id uuid primary key default gen_random_uuid(),
  data date not null default current_date,
  alimento_id uuid, nome text,
  qtd numeric, unidade text,
  cal numeric, prot numeric, carb numeric, gord numeric,
  criado_em timestamptz default now());

create table if not exists nutricao_dia (
  data date primary key,
  chk_prot boolean default false, chk_agua boolean default false,
  chk_treino boolean default false, chk_cal boolean default false);

create table if not exists nutricao_refeicoes (
  id uuid primary key default gen_random_uuid(),
  nome text not null, tipo text default 'outro', horario text,
  favorito boolean default false,
  itens jsonb default '[]',
  criado_em timestamptz default now());`;

/* ---- Cliente REST do Supabase (erros amigáveis em pt-BR) ---- */
async function sb(metodo, caminho, corpo, headersExtra) {
  const url = String(CFG.url || '').replace(/\/+$/, '') + '/rest/v1/' + caminho;
  let bearer = window.LifeOSAuth && window.LifeOSAuth.state && window.LifeOSAuth.state.session
    ? window.LifeOSAuth.state.session.access_token
    : null;
  if (!bearer && window.supabaseClient && window.supabaseClient.auth) {
    try {
      const { data } = await window.supabaseClient.auth.getSession();
      bearer = data && data.session ? data.session.access_token : null;
    } catch (_) {}
  }
  const headers = { apikey: CFG.key, Authorization: 'Bearer ' + (bearer || CFG.key), ...(headersExtra || {}) };
  if (corpo != null) headers['Content-Type'] = 'application/json';
  let res;
  try {
    res = await fetch(url, { method: metodo, headers, body: corpo != null ? JSON.stringify(corpo) : undefined });
  } catch (e) {
    throw { tipo:'rede', msg: navigator.onLine
      ? 'Não consegui falar com o Supabase. O projeto pode estar pausado por inatividade — abra a Saúde do Sistema.'
      : 'Você está offline. Os registros ficam na fila e sincronizam quando a internet voltar.' };
  }
  if (!res.ok) {
    let det = ''; try { const j = await res.json(); det = j.message || j.hint || j.error || ''; } catch(_) {}
    if (res.status === 401 || res.status === 403) throw { tipo:'auth', status:res.status, msg:'Sessão Google ausente, expirada ou sem permissão para acessar o Supabase.' };
    if (res.status === 404 || /does not exist|42P01/i.test(det)) throw { tipo:'tabela', status:res.status, msg:'Falta tabela no banco. Abra a Saúde do Sistema e use o botão "copiar SQL".', det };
    if (res.status >= 500) throw { tipo:'servidor', status:res.status, msg:'O Supabase respondeu com erro ('+res.status+'). Se persistir, o projeto pode estar pausado — veja a Saúde do Sistema.' };
    throw { tipo:'outro', status:res.status, msg:'Erro do banco ('+res.status+'). '+det };
  }
  if (res.status === 204) return null;
  const txt = await res.text();
  return txt ? JSON.parse(txt) : null;
}

/* ---- Fila offline (zero perda de registros) ---- */
function enqueue(op, t, payload, se) {
  if (!CFG.url || !CFG.key) return; // sem Supabase configurado: nada a sincronizar
  if (op === 'up') {
    const pk = TABLES[t];
    const last = S.queue[S.queue.length - 1];
    // com um envio em andamento não se junta a um item que pode já estar saindo: a mudança se perderia
    if (!S.flushing && last && last.op === 'up' && last.t === t) {
      for (const r of payload) {
        const i = last.rows.findIndex(x => x[pk] === r[pk]);
        if (i < 0) last.rows.push({...r}); else last.rows[i] = POR_COLUNA.has(t) ? {...last.rows[i], ...r} : {...r}; // por coluna: vale a união
      }
    } else S.queue.push({ op:'up', t, rows: payload.map(r => ({...r})) });
    // "Desfazer" antes do envio: o flush manda os 'del' por último e apagaria na nuvem o que acabou de voltar
    const desfeito = it => it.op === 'del' && it.t === t && payload.some(r => r[pk] === it.id);
    // o DELETE pode ter chegado sem a resposta voltar: não conta mais como vista, para ir por upsert e ser recriada
    if (S.vistos.t[t] && [...S.queue, ...S.deadQueue].some(desfeito)) { S.vistos.t[t] = S.vistos.t[t].filter(id => ![...S.queue, ...S.deadQueue].some(it => desfeito(it) && it.id === id)); saveVistos(); }
    S.queue = S.queue.filter(it => !desfeito(it));
    if (S.deadQueue.some(desfeito)) { S.deadQueue = S.deadQueue.filter(it => !desfeito(it)); saveDead(); } // "reenviar" apagaria o item recriado
  } else {
    S.queue.push({ op:'del', t, id: payload, ...(se ? { se } : {}) });
  }
  saveQueue();
  // Uma ação nova do usuário merece tentativa limpa: sai da pausa e zera o backoff.
  S.syncPausado = false; S.retry = 0;
  scheduleFlush();
  atualizarSyncUI();
}
const scheduleFlush = debounce(() => flush(), 900);

/* Rótulos amigáveis das tabelas (mensagens de erro em pt-BR) */
const TABELA_ROTULO = { areas:'área', projetos:'projeto', secoes:'seção', tarefas:'tarefa',
  objetivos:'objetivo', habitos:'rotina', habito_registros:'registro de rotina', metas:'meta', meta_registros:'registro de meta',
  lancamentos_financeiros:'lançamento', investimentos_ativos:'ativo', investimentos_movimentos:'movimento',
  investimentos_saldos:'saldo', treino_planilhas:'planilha de treino', treino_sessoes:'sessão de treino',
  treino_registros:'registro de treino', corridas:'corrida', corpo_registros:'medida corporal',
  livros:'livro', artigos:'artigo', leitura_notas:'nota de leitura', textos:'texto', blocos:'bloco' };
const rotuloTabela = t => TABELA_ROTULO[t] || t;

/* Backoff anti-piscar: 2s, 5s, 15s; depois pausa e espera ação do usuário. */
const RETRY_BACKOFF = [2000, 5000, 15000];
function agendarRetry() {
  if (S.retryTimer) return;
  if (S.retry >= RETRY_BACKOFF.length) { S.syncPausado = true; S.retry = 0; atualizarSyncUI(); return; }
  const ms = RETRY_BACKOFF[S.retry];
  S.retryTimer = setTimeout(() => { S.retryTimer = null; S.retry++; flush(true); }, ms);
}

/* Saneia FKs: vínculo opcional órfão → null; vínculo obrigatório órfão → descarta a linha.
   Como o flush envia PAIS antes de FILHOS, um pai existente localmente já estará no banco. */
function sanearLinha(t, row) {
  const refs = FK_REFS[t];
  if (!refs) return { row };
  let saida = row;
  for (const [campo, paiTab, obrig] of refs) {
    const pid = row[campo];
    if (pid == null || pid === '') continue;
    if (byId(paiTab, pid)) continue;            // pai existe localmente → enviado antes → ok
    if (obrig) return { descartar: true, motivo: campo + ' aponta para ' + rotuloTabela(paiTab) + ' inexistente' };
    if (saida === row) saida = { ...row };
    saida[campo] = null;                          // vínculo opcional órfão → nulo
  }
  return { row: saida };
}
/* Mapeia o objeto local para o formato EXATO da tabela: só as colunas existentes,
   sempre o mesmo conjunto (ausentes → null), sem campos extras. Acrescenta user_id.
   Resolve o 400 "All object keys must match" e o 400 "column does not exist". */
function normalizar(t, row, userId, parcial) { // parcial: só as colunas presentes, sem completar
  const cols = COLS[t];
  const out = {};
  if (!cols) { Object.assign(out, row); }
  else for (const c of cols) { const v = row[c]; if (v === undefined && (parcial || t === 'dias')) continue; out[c] = (v === undefined ? null : v); }
  if (t === 'projetos' && !out.tipo) out.tipo = 'frente'; // coluna NOT NULL no banco
  if (t === 'metas' && !parcial) { // idem: linha criada antes da migração não tem esses campos
    if (!out.tipo) out.tipo = 'numero';
    if (!out.status) out.status = out.concluida ? 'batida' : 'ativa';
    if (out.valor_inicial == null) out.valor_inicial = 0;
    if (!Array.isArray(out.trimestres_chave)) out.trimestres_chave = [];
  }
  if (t === 'objetivos' && !out.status) out.status = 'ativo';
  if (t === 'tarefas' && !out.formato) {
    // linha guardada antes de a coluna existir: não vai no envio, senão 'bloco' cobriria um 'rapida' que já está no banco (na criação, o padrão do banco é 'bloco')
    if (row.formato === undefined) delete out.formato; else out.formato = 'bloco';
  }
  if (userId != null) out.user_id = userId;
  return out;
}
function logFalha(t, op, payload, e) {
  try { console.error('[Life OS] Falha de sincronização', { tabela: t, operacao: op, status: e && e.status, motivo: e && e.msg, payload }); } catch (_) {}
}
function removerDaFila(it) { const j = S.queue.indexOf(it); if (j >= 0) S.queue.splice(j, 1); saveQueue(); }
function paraQuarentena(it, motivo, payload) {
  S.deadQueue.push({ op: it.op, t: it.t, rows: it.rows, id: it.id, ...(it.se ? { se: it.se } : {}), motivo, payload: payload || null, quando: nowISO() });
  if (S.deadQueue.length > 200) S.deadQueue = S.deadQueue.slice(-200);
  saveDead();
}
function notificarFalhaSync(e, it) {
  const agora = Date.now();
  if (flush._ultimoToast && agora - flush._ultimoToast < 8000) return;
  flush._ultimoToast = agora;
  let msg, dica = '';
  if (it) { msg = '1 registro de "' + rotuloTabela(it.t) + '" foi recusado pelo banco: ' + (e.msg || ('erro ' + (e.status || ''))); dica = ' Abra a Saúde do Sistema para descartar ou reenviar.'; }
  else if (e.tipo === 'auth') { msg = 'Sincronização pausada: ' + e.msg; dica = ' Entre de novo com o Google em Config.'; }
  else if (e.tipo === 'tabela') { msg = 'Sincronização pausada: ' + e.msg; dica = ' Rode o SQL na Saúde do Sistema.'; }
  else { msg = 'Sem conexão com o Supabase agora.'; dica = ' Vou tentar de novo automaticamente.'; }
  toast(msg + dica, { icone:'<i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>', ms:7000 });
}

/* Envio de uma linha. A que já existiu na nuvem vai por PATCH: o upsert criaria de novo o que foi apagado em outro
   aparelho. PATCH sem nenhuma linha atingida só é exclusão se a tabela ainda responde com outras linhas; resposta vazia
   pode ser sessão expirada (RLS), e aí vale o upsert, que o banco recusa sem perda. Tabelas de chave natural (dias,
   configuracoes…) seguem no upsert: ali a linha é o dia ou o ajuste, não um item. Devolve false se foi apagada lá. */
const jaVista = (t, id, uid) => S.vistos.uid === uid && (S.vistos.t[t] || []).includes(id);
const metaParcial = (t, r) => t === 'metas' && COLS.metas.some(c => !(c in r)); // só as colunas mudadas; completa, recebe os valores padrão
async function enviarLinha(t, id, payload, uid) {
  const pk = TABLES[t], oc = ON_CONFLICT[t] || pk, soMudou = metaParcial(t, payload);
  // meta com parte das colunas vai por PATCH mesmo sem ter sido vista: se ela existir lá, o resto não pode ser coberto
  if (oc === pk && (soMudou || jaVista(t, id, uid))) {
    const r = await sb('PATCH', t + '?' + pk + '=eq.' + encodeURIComponent(id) + '&select=' + pk, payload, { Prefer: 'return=representation' });
    if (r && r.length) return true;
    const outras = jaVista(t, id, uid) && await sb('GET', t + '?select=' + pk + '&limit=1');
    if (jaVista(t, id, uid) && outras && outras.length) return false; // deixou de ser vista: excluída e refeita aqui nesse instante
    if (soMudou) payload = normalizar(t, sanearLinha(t, { ...byId(t, id), ...payload }).row, uid); // vai criar: linha completa
  }
  await sb('POST', t + '?on_conflict=' + oc, [payload], { Prefer: 'resolution=merge-duplicates,return=minimal' });
  if (S.vistos.uid === uid && !jaVista(t, id, uid)) { (S.vistos.t[t] = S.vistos.t[t] || []).push(id); saveVistos(); }
  return true;
}
/* coluna que acabou de ser gravada sai do que estava recusado: o valor velho não pode voltar a aparecer nem ser reenviado */
function limparRecusadas(t, id, colunas) {
  const pk = TABLES[t], tira = o => Object.fromEntries(Object.entries(o).filter(([c]) => c === pk || c === 'user_id' || !colunas.includes(c)));
  let mexeu = false;
  for (const it of S.deadQueue) if (it.op === 'up' && it.t === t && it.rows && it.rows.some(r => r[pk] === id)) { mexeu = true;
    it.rows = it.rows.map(r => r[pk] === id ? tira(r) : r).filter(r => Object.keys(r).length > 1); if (it.payload) it.payload = tira(it.payload); }
  if (mexeu) { S.deadQueue = S.deadQueue.filter(it => it.op !== 'up' || !it.rows || it.rows.length); saveDead(); }
}
/* Exclusão com condição (a próxima ocorrência, ao reabrir): só vale se a nuvem ainda tiver a linha como estava aqui e ninguém
   a tiver posto no plano, na missão ou num bloco. Mexida em outro aparelho, ela volta para a lista. Sem rede não se
   confere, e o pedido espera na fila sem apagar nada. Devolve true se pode apagar. */
async function podeApagar(it) {
  const q = encodeURIComponent(it.id), la = ((await sb('GET', it.t + '?id=eq.' + q)) || []).find(r => r.id === it.id);
  if (!la) return true; // já não existe lá
  const usa = async (cam, f) => ((await sb('GET', cam)) || []).some(f);
  const mexida = !mesmaTarefa(la, it.se.linha)
    || await usa('configuracoes?chave=eq.plano_dia', r => r.chave === 'plano_dia' && JSON.stringify(r.valor || '').includes(it.id))
    || await usa('dias?missao_id=eq.' + q, r => r.missao_id === it.id) || await usa('blocos?tarefa_id=eq.' + q, r => r.tarefa_id === it.id);
  if (!mexida) return true;
  if (S.queue.indexOf(it) < 0) return false; // desfeito enquanto conferia
  removerDaFila(it); _enviados++;
  if (!byId(it.t, it.id)) T(it.t).push(la);
  const de = byId('tarefas', it.se.de); // religa: concluir de novo não cria outra
  if (de && de.recorrencia && !de.recorrencia.proxima_id) dbPatch('tarefas', de.id, { recorrencia: { ...de.recorrencia, proxima_id: it.id, proxima_data: it.se.data } });
  saveLocal();
  toast('A próxima "' + esc(la.titulo) + '" foi mexida em outro aparelho e continua na lista.', { icone:'<i class="fa-solid fa-rotate-left" aria-hidden="true"></i>', ms: 8000 });
  return false;
}
let _baixando = 0; // o envio automático espera o download: o próprio pullAll envia a fila depois de limpar as exclusões
let _enviados = 0; // linhas que a nuvem já confirmou (gravadas ou apagadas): diz ao pullAll se a foto baixada envelheceu
async function flush(forcar) {
  if (S.flushing || (_baixando && !forcar)) return;
  if (S.syncPausado && !forcar) { atualizarSyncUI(); return; }   // não retenta em loop: espera o usuário
  if (!CFG.url || !CFG.key || !usuarioAutenticado() || !S.queue.length) { atualizarSyncUI(); return; }
  if (S.retryTimer) { clearTimeout(S.retryTimer); S.retryTimer = null; }
  S.flushing = true; atualizarSyncUI();
  const me = usuarioAtual();
  let transitorio = false, sumiu = false;
  if (me && me.id) {
    // Ordem: todos os UPSERTS primeiro (pai→filho), depois os DELETES (filho→pai).
    // Assim a repontagem de filhos é gravada antes de apagar pais duplicados (sem FK/cascade indevido).
    const ordenada = S.queue.map((it, i) => ({ it, i }))
      .sort((a, b) => {
        const da = a.it.op === 'del' ? 1 : 0, db = b.it.op === 'del' ? 1 : 0;
        if (da !== db) return da - db;
        const rk = da ? (tableRank(b.it.t) - tableRank(a.it.t)) : (tableRank(a.it.t) - tableRank(b.it.t));
        return rk || (a.i - b.i);
      })
      .map(x => x.it);
    laco:
    for (const it of ordenada) {
      if (S.queue.indexOf(it) < 0) continue;
      if (it.op === 'del') {
        try { if (it.se && !(await podeApagar(it))) { sumiu = true; continue; }
          if (S.queue.indexOf(it) < 0) continue; // desfeito enquanto conferia
          await sb('DELETE', it.t + '?' + TABLES[it.t] + '=eq.' + encodeURIComponent(it.id)); _enviados++; removerDaFila(it);
          // apagado por nós: se voltar por "Desfazer", o próximo pull não pode tomá-lo por exclusão remota
          if (S.vistos.t[it.t]) { S.vistos.t[it.t] = S.vistos.t[it.t].filter(id => id !== it.id); saveVistos(); } }
        catch (e) {
          if (S.queue.indexOf(it) < 0) continue;   // desfeito durante o envio: não há mais o que apagar
          S.syncErr = e.msg || String(e);
          if (e.tipo === 'rede' || e.tipo === 'servidor') { transitorio = true; notificarFalhaSync(e); break laco; }
          if (e.tipo === 'auth' || e.tipo === 'tabela') { S.syncPausado = true; notificarFalhaSync(e); break laco; }
          logFalha(it.t, 'del', { id: it.id }, e);
          paraQuarentena({ op:'del', t:it.t, id:it.id, se:it.se }, e.msg || ('erro ' + (e.status || '')), { id: it.id });
          removerDaFila(it); notificarFalhaSync(e, it);
        }
        continue;
      }
      // 'up' — UM registro por requisição, normalizado (à prova de "All object keys must match")
      const restantes = it.rows.slice();
      if (it.t === 'projetos') restantes.sort((a, b) => (a.pai_id ? 1 : 0) - (b.pai_id ? 1 : 0)); // frente antes do projeto dentro dela
      while (restantes.length) {
        const r = restantes[0];
        const s = sanearLinha(it.t, r);
        if (s.descartar) { paraQuarentena({ op:'up', t:it.t, rows:[r] }, s.motivo, normalizar(it.t, r, me.id)); restantes.shift(); continue; }
        const payload = normalizar(it.t, s.row, me.id, metaParcial(it.t, s.row));   // cada linha pertence à conta logada (RLS)
        try {
          const id = r[TABLES[it.t]], existe = await enviarLinha(it.t, id, payload, me.id);
          _enviados++; restantes.shift();
          if (existe && POR_COLUNA.has(it.t)) limparRecusadas(it.t, id, Object.keys(r));
          if (!existe) { S.vistos.t[it.t] = (S.vistos.t[it.t] || []).filter(x => x !== id); saveVistos(); aplicarExclusoesRemotas({ [it.t]: new Set([id]) }); sumiu = true; }
        } catch (e) {
          S.syncErr = e.msg || String(e);
          if (e.tipo === 'rede' || e.tipo === 'servidor') { transitorio = true; it.rows = restantes; saveQueue(); notificarFalhaSync(e); break laco; }
          if (e.tipo === 'auth' || e.tipo === 'tabela') { S.syncPausado = true; it.rows = restantes; saveQueue(); notificarFalhaSync(e); break laco; }
          // erro de dados desta linha (400/409/422…): isola SÓ ela na quarentena e segue
          logFalha(it.t, 'up', payload, e);
          paraQuarentena({ op:'up', t:it.t, rows:[r] }, e.msg || ('erro ' + (e.status || '')), payload);
          notificarFalhaSync(e, it); restantes.shift();
        }
      }
      if (S.queue.indexOf(it) >= 0) { if (restantes.length) { it.rows = restantes; saveQueue(); } else removerDaFila(it); }
    }
  }
  S.flushing = false;
  if (!transitorio && !S.syncPausado && !S.queue.length) {
    if (!S.deadQueue.length) { S.syncErr = null; FLAGS.lastSync = nowISO(); saveFlags(); }
    S.retry = 0;
    // confirmado: limpa os indicadores "salvando" sem piscar nem mexer no scroll
    if (typeof document !== 'undefined' && document.querySelector && document.querySelector('.task .saving')) render({ manterScroll:true, semFade:true });
  } else if (transitorio && !S.syncPausado) {
    agendarRetry();
  } else if (!S.syncPausado && S.queue.length && me && me.id) {
    scheduleFlush();   // mudanças feitas durante o envio
  }
  const digitando = document.activeElement && document.activeElement.matches('#main input,#main textarea,#main [contenteditable]');
  if (sumiu && !_modals.length && !digitando) render({ manterScroll:true, semFade:true });
  atualizarSyncUI();
}
/* Sem ordem, o banco pode repetir uma linha e pular outra entre duas páginas, e a pulada pareceria apagada. Quem cabe em uma
   página vem como sempre (há listas que mostram nessa ordem); se a primeira encher, recomeça pela chave. */
async function pullTable(t) {
  let out = [], from = 0, ordem = ''; const page = 1000;
  for (;;) {
    const r = await sb('GET', t + '?select=*' + ordem, null, { Range: from + '-' + (from + page - 1) });
    if (!ordem && r && r.length >= page) { ordem = '&order=' + TABLES[t] + '.asc'; continue; }
    out = out.concat(r || []);
    if (!r || r.length < page) break;
    from += page;
  }
  return ordem && COLS[t].includes('criado_em') ? ordenar(out, r => r.criado_em || '') : out;
}
/* Conjunto de ids com escrita PENDENTE (na fila ou em quarentena) por tabela.
   Usado para (a) não deixar o servidor remover otimistas da UI e (b) marcar "salvando". */
function idsPendentes(t) {
  const pk = TABLES[t], set = new Set();
  for (const it of S.queue) if (it.op === 'up' && it.t === t && it.rows) for (const r of it.rows) set.add(r[pk]);
  for (const it of S.deadQueue) if (it.op === 'up' && it.t === t && it.rows) for (const r of it.rows) set.add(r[pk]);
  return set;
}
const estaPendente = (t, id) => {
  for (const it of S.queue) if (it.op === 'up' && it.t === t && it.rows && it.rows.some(r => r[TABLES[t]] === id)) return true;
  return false;
};
/* Mescla as operações ainda pendentes (fila) e os recusados (quarentena) POR CIMA do
   snapshot do servidor — assim um item otimista criado antes/durante o pull nunca some. */
function mesclarPendentes(novo) {
  const sobre = (t, rows) => {
    const pk = TABLES[t]; const arr = novo[t] || (novo[t] = []);
    for (const r of rows) { const i = arr.findIndex(x => x[pk] === r[pk]); if (i < 0) arr.push(POR_COLUNA.has(t) ? {...(t === 'metas' ? byId(t, r[pk]) : null), ...r} : r); else arr[i] = POR_COLUNA.has(t) ? {...arr[i], ...r} : r; } // por coluna: o resto continua como está na nuvem
  };
  const recusados = porColuna => { for (const it of S.deadQueue) if (it.op === 'up' && it.rows && !quarentenaVelha(it) && POR_COLUNA.has(it.t) === porColuna) sobre(it.t, it.rows); };
  recusados(true); // antes da fila: o que ficou para trás não cobre a mesma coluna lançada depois
  for (const it of S.queue) {
    if (it.op === 'up' && it.rows) sobre(it.t, it.rows);
    else if (it.op === 'del' && novo[it.t]) novo[it.t] = novo[it.t].filter(x => x[TABLES[it.t]] !== it.id);
  }
  // recusados (não salvos) continuam visíveis localmente para o usuário resolver
  recusados(false);
}
/* ---- Exclusão remota: a nuvem manda nos dados já sincronizados ----
   Guardamos os ids vistos na nuvem no último pull. Se um id some do próximo snapshot, foi
   apagado fora do app: sai do cache local e qualquer envio pendente dele é descartado
   (senão o flush recriaria a linha no banco). Linhas nunca vistas na nuvem (criadas offline,
   ainda não enviadas) são preservadas. */
const QUARENTENA_DIAS = 7;
function quarentenaVelha(it) { return !!it.quando && (Date.now() - new Date(it.quando).getTime()) > QUARENTENA_DIAS * 86400000; }
async function baixarTudo() {
  const novo = {};
  for (const t of Object.keys(TABLES)) {
    try { novo[t] = await pullTable(t); }
    catch (e) { if (e && e.tipo === 'tabela') novo[t] = (S.data[t] || []).slice(); else throw e; } // tabela ainda não criada: preserva local
  }
  for (const t of Object.keys(TABLES)) { // dedup defensivo por id
    const pk = TABLES[t], m = new Map();
    for (const r of novo[t]) if (r[pk] != null) m.set(r[pk], r);
    if (m.size !== novo[t].length) novo[t] = Array.from(m.values());
  }
  return novo;
}
function detectarExcluidosNaNuvem(novo) {
  const uid = (usuarioAtual() || {}).id || null;
  if (S.vistos.uid !== uid) { S.vistos = { uid, t: {} }; return {}; }      // outra conta: recomeça sem apagar nada
  const out = {};
  for (const t of Object.keys(TABLES)) {
    const antes = S.vistos.t[t]; if (!antes || !antes.length) continue;
    const pk = TABLES[t], agora = new Set(novo[t].map(r => r[pk]));
    if (!agora.size) continue;                                              // tabela vazia na resposta: não é prova de exclusão
    const sumiu = antes.filter(id => !agora.has(id));
    if (sumiu.length) out[t] = new Set(sumiu);
  }
  return out;
}
/* a exclusão feita em outro aparelho vale, mas a edição daqui não some calada: dá para recriar o item com ela */
function avisarApagadas(linhas) {
  const n = linhas.length, r = linhas[0][1], nome = r.titulo || r.nome;
  toast((n > 1 ? n + ' itens editados aqui foram apagados em outro aparelho.' : (nome ? '"' + esc(nome) + '"' : 'Um registro de ' + rotuloTabela(linhas[0][0])) + ' foi apagado em outro aparelho.') + ' A edição daqui não foi enviada.',
    { icone:'<i class="fa-solid fa-trash" aria-hidden="true"></i>', ms: 15000, desfaz: 'Desfazer recria ' + (n > 1 ? 'os itens' : 'o item') + ' com a sua edição.',
      undo: () => { for (const [t, l] of ordenar(linhas, x => tableRank(x[0]))) if (!byId(t, l[TABLES[t]])) dbUpsert(t, l); render({ manterScroll:true, semFade:true }); } });
}
function aplicarExclusoesRemotas(excl) {
  let n = 0; const perdidas = []; // edições daqui que não chegaram a sair
  for (const t of Object.keys(excl)) {
    const pk = TABLES[t], ids = excl[t], editadas = new Set([...S.queue, ...S.deadQueue].filter(it => it.op === 'up' && it.t === t && it.rows).flatMap(it => it.rows.map(r => r[pk])));
    for (const r of S.data[t] || []) if (ids.has(r[pk]) && editadas.has(r[pk])) perdidas.push([t, r]);
    const antes = (S.data[t] || []).length;
    S.data[t] = (S.data[t] || []).filter(r => !ids.has(r[pk]));
    n += antes - S.data[t].length;
    for (const it of S.queue.slice()) {
      if (it.t !== t) continue;
      if (it.op === 'up' && it.rows) { it.rows = it.rows.filter(r => !ids.has(r[pk])); if (!it.rows.length) removerDaFila(it); }
      else if (it.op === 'del' && ids.has(it.id)) removerDaFila(it);
    }
    S.deadQueue = S.deadQueue.filter(it => !(it.t === t && it.op === 'up' && it.rows && it.rows.every(r => ids.has(r[pk]))));
  }
  saveQueue(); saveDead();
  if (perdidas.length) avisarApagadas(perdidas);
  if (n) { FLAGS.removidosNuvem = { quando: nowISO(), n: (FLAGS.removidosNuvem && FLAGS.removidosNuvem.n || 0) + n }; saveFlags(); }
  return n;
}
function memorizarVistos(novo) {
  const uid = (usuarioAtual() || {}).id || null;
  S.vistos = { uid, t: Object.fromEntries(Object.keys(TABLES).map(t => [t, novo[t].map(r => r[TABLES[t]])])) };
  saveVistos();
}
/* A foto da nuvem só vale se nenhum envio terminou nem estava no ar enquanto ela era baixada: uma foto
   anterior ao envio não tem o que acabou de sair da fila, e aplicá-la desfaria a mudança no aparelho. */
const PULL_TENTATIVAS = 4;
async function esperarEnvio() { for (let i = 0; S.flushing && i < 100; i++) await new Promise(ok => setTimeout(ok, 100)); } // no máximo 10 s
async function pullAll(silencioso) {
  if (!CFG.url || !CFG.key || !usuarioAutenticado()) return false;
  if (!navigator.onLine) return false; // offline: não lê; pendências ficam na fila
  let novo, valida = false, jaEnviou = false;
  try {
    for (let i = 0; i < PULL_TENTATIVAS && !valida; i++) {
      await esperarEnvio();
      const antes = _enviados, envelheceu = () => S.flushing || _enviados !== antes;
      _baixando++; try { novo = await baixarTudo(); } finally { _baixando--; if (S.queue.length && !S.syncPausado) scheduleFlush(); }
      if (envelheceu()) continue;
      // 1) exclusões feitas fora do app: limpa cache e fila ANTES de enviar qualquer coisa
      const excl = detectarExcluidosNaNuvem(novo);
      if (Object.keys(excl).length) aplicarExclusoesRemotas(excl);
      // 2) quarentena velha deixa de existir (nunca é reenviada sozinha)
      const vivos = S.deadQueue.filter(it => !quarentenaVelha(it));
      if (vivos.length !== S.deadQueue.length) { S.deadQueue = vivos; saveDead(); }
      // 3) envia o que sobrou (uma vez) e, se enviou algo, baixa de novo para a foto incluir o enviado;
      //    o que entrar na fila depois disso é misturado por cima da foto, em mesclarPendentes
      if (S.queue.length && !jaEnviou) { jaEnviou = true; await flush(); if (envelheceu()) continue; }
      valida = true;
    }
  } catch (e) { S.syncErr = e.msg || String(e); atualizarSyncUI(); return false; } // blip de rede: não sobrescreve
  if (!valida) { S.syncErr = 'Há mudanças sendo enviadas agora. Tente atualizar de novo em instantes.'; atualizarSyncUI(); return false; } // o próximo pull resolve
  const totalNuvem = Object.values(novo).reduce((a, arr) => a + arr.length, 0);
  const totalLocal = Object.values(S.data).reduce((a, arr) => a + arr.length, 0);
  if (!totalNuvem && totalLocal) return 'vazio'; // resposta vazia nunca apaga o aparelho (RLS/sessão expirada devolve []); o chamador reenvia o local
  memorizarVistos(novo);                // ids confirmados na nuvem (antes de misturar pendências locais)
  // RECONCILIAÇÃO: nunca remover da UI um item ainda pendente/otimista (criado antes ou DURANTE o pull)
  mesclarPendentes(novo);
  S.lastPull = nowISO(); S.syncErr = null;
  const mudou = JSON.stringify(novo) !== JSON.stringify(S.data);
  if (mudou) { S.data = novo; saveLocal(); }
  // os dados acabaram de chegar: hora de aplicar o que estava agendado para o trimestre novo (fechamento-semana.js)
  const agiu = window.aoBaixarDados ? aoBaixarDados() : false;
  if (!mudou && !agiu) { atualizarSyncUI(); return 'igual'; } // nuvem == local → não re-renderiza (sem piscar)
  if (!silencioso) toast('Sincronizado', { icone:'<i class="fa-solid fa-rotate" aria-hidden="true"></i>' });
  atualizarSyncUI();
  return true;
}
async function fullPush() { // conectar depois: envia tudo que existe localmente
  S.vistos.t = {}; saveVistos(); // recriar é a intenção (nuvem vazia ou backup): não conferir se cada linha ainda existe
  for (const t of Object.keys(TABLES)) {
    if (SOMENTE_LEITURA.has(t)) continue;
    // frente antes do projeto que aponta para ela (pai_id é chave para a própria tabela)
    const rows = t === 'projetos' ? ordenar(T(t), p => p.pai_id ? 1 : 0) : T(t);
    for (let i = 0; i < rows.length; i += 200) enqueue('up', t, rows.slice(i, i + 200));
  }
  await flush();
}

/* Consolida duplicatas de PAIS por chave de negócio (nome), repontando os filhos
   para o registro canônico (o mais antigo) e apagando os excedentes no banco.
   Corrige bancos que já acumularam áreas/categorias/etc. repetidas. Retorna nº removido. */
const DEDUP_PLANOS = [
  { t:'areas', chave:r=>r.nome, filhos:[['projetos','area_id'],['tarefas','area_id'],['habitos','area_id'],['objetivos','area_id'],['metas','area_id'],['livros','area_id'],['textos','area_id'],['blocos','area_id']] },
  { t:'categorias_financeiras', chave:r=>r.nome, filhos:[['lancamentos_financeiros','categoria_id']] },
  { t:'contas_financeiras', chave:r=>r.nome, filhos:[['lancamentos_financeiros','conta_id']] },
  { t:'etiquetas', chave:r=>r.nome, filhos:[] }, // referenciadas por nome (text[]), sem repontar
  { t:'projetos', chave:r=>(r.area_id||'')+'|'+(r.tipo||'frente')+'|'+(r.pai_id||'')+'|'+r.nome, filhos:[['projetos','pai_id'],['secoes','projeto_id'],['tarefas','projeto_id'],['blocos','projeto_id']] },
  { t:'secoes', chave:r=>(r.projeto_id||'')+'|'+r.nome, filhos:[['tarefas','secao_id']] },
  { t:'treino_planilhas', chave:r=>r.nome, filhos:[['treino_exercicios','planilha_id'],['treino_sessoes','planilha_id']] },
  { t:'investimentos_ativos', chave:r=>r.nome, filhos:[['investimentos_movimentos','ativo_id'],['investimentos_saldos','ativo_id']] }
];
function dedupRemoto() {
  let removidos = 0;
  for (const p of DEDUP_PLANOS) {
    const arr = T(p.t); if (arr.length < 2) continue;
    const pk = TABLES[p.t];
    const ordenado = [...arr].sort((a,b) => String(a.criado_em||'').localeCompare(String(b.criado_em||'')));
    const canon = new Map();      // chave → id canônico (1º/mais antigo)
    const remap = {};             // idDuplicado → idCanônico
    for (const r of ordenado) {
      const k = p.chave(r), id = r[pk];
      if (!canon.has(k)) canon.set(k, id);
      else if (canon.get(k) !== id) remap[id] = canon.get(k);
    }
    const dups = Object.keys(remap);
    if (!dups.length) continue;
    // 1) reponta filhos para o id canônico (enfileira update)
    for (const [ct, campo] of p.filhos) {
      for (const c of T(ct)) if (remap[c[campo]] !== undefined) { c[campo] = remap[c[campo]]; enqueue('up', ct, [POR_COLUNA.has(ct) ? { [TABLES[ct]]: c[TABLES[ct]], [campo]: c[campo] } : c]); }
    }
    // 2) remove duplicatas do cache local
    S.data[p.t] = arr.filter(r => remap[r[pk]] === undefined);
    // 3) apaga as duplicatas no banco (flush envia DELETES depois dos UPDATES)
    for (const id of dups) { enqueue('del', p.t, id); removidos++; }
  }
  if (removidos) saveLocal();
  return removidos;
}

/* Reset seguro: descarta TODO o estado local (fila + cache + erros), relê o banco
   limpo e reconstrói o cache a partir dele. Para quando o estado local corromper. */
async function reconstruirDoBanco() {
  if (!CFG.url || !CFG.key || !usuarioAutenticado()) { toast('Entre com o Google primeiro.', {icone:'<i class="fa-solid fa-lock" aria-hidden="true"></i>'}); return; }
  S.queue = []; S.deadQueue = []; saveQueue(); saveDead();
  S.syncErr = null; S.syncPausado = false; S.retry = 0;
  if (S.retryTimer) { clearTimeout(S.retryTimer); S.retryTimer = null; }
  S.data = tabelasVazias(); saveLocal();
  FLAGS.seeded = true; saveFlags();            // já há conta na nuvem: nunca re-semear por cima
  const novo = {};
  for (const t of Object.keys(TABLES)) {
    const pk = TABLES[t], m = new Map();
    for (const r of await pullTable(t)) if (r[pk] != null) m.set(r[pk], r); // dedup por id
    novo[t] = Array.from(m.values());
  }
  S.data = novo; S.lastPull = nowISO(); saveLocal();
  const limpos = dedupRemoto();                // consolida pais repetidos por nome e reponta filhos
  if (limpos) await flush();                    // grava repontagem + apaga duplicatas no banco
  render();
  return limpos;
}
function syncStatus() {
  if (!CFG.url || !CFG.key) return 'off';
  if (window.LifeOSAuth && window.LifeOSAuth.state && window.LifeOSAuth.state.ready && !window.LifeOSAuth.state.user) return 'auth';
  if (S.syncPausado) return 'pausado';            // backoff esgotado: espera ação do usuário
  if (S.deadQueue.length) return 'err';           // itens recusados aguardando descarte/reenvio
  if (S.flushing || S.queue.length) return 'pend';
  return 'ok';
}
function atualizarSyncUI() {
  const st = syncStatus();
  const tip = S.deadQueue.length ? (S.deadQueue.length + ' item(ns) recusado(s). Último: ' + (S.syncErr || '—'))
    : (S.syncErr ? 'Sinc.: ' + S.syncErr : 'estado da sincronização');
  $$('.sync-dot').forEach(d => { d.className = 'sync-dot ' + st; d.title = tip; });
  const l = $('#synclabel'); if (l) l.textContent = syncLabel();
}
function usuarioAutenticado() {
  return !!(window.LifeOSAuth && window.LifeOSAuth.state && window.LifeOSAuth.state.user);
}
/* usuário logado normalizado {id, email, nome, avatar} (a partir da sessão do Supabase Auth) */
function usuarioAtual() {
  const u = window.LifeOSAuth && window.LifeOSAuth.state && window.LifeOSAuth.state.user;
  if (!u) return null;
  const md = u.user_metadata || (u.identities && u.identities[0] && u.identities[0].identity_data) || {};
  return { id: u.id, email: u.email || md.email || '', nome: md.full_name || md.name || '', avatar: md.avatar_url || md.picture || '' };
}
function logout() { if (window.LifeOSAuth && window.LifeOSAuth.logout) window.LifeOSAuth.logout(); }
act('auth-login', () => { if (window.LifeOSAuth && window.LifeOSAuth.loginGoogle) window.LifeOSAuth.loginGoogle(); });
/* mostra quanto falta para o login vencer — a regra dos N dias é nossa, não do
   Supabase, então precisa estar à vista para não parecer defeito */
function validadeLoginHTML() {
  const A = window.LifeOSAuth;
  if (!A || !A.diasRestantesLogin) return '';
  const dias = A.diasRestantesLogin();
  if (dias === null) return '';
  const txt = dias >= 1 ? Math.floor(dias) + ' dia' + (Math.floor(dias) === 1 ? '' : 's')
            : dias > 0 ? 'menos de 1 dia' : 'agora';
  return '<p class="tiny muted" style="margin:6px 0 0"><i class="fa-solid fa-lock" aria-hidden="true"></i> Por segurança, o login vale '
    + A.DIAS_ATE_REAUTENTICAR + ' dias. Próxima autenticação em <b>' + txt + '</b>.</p>';
}
act('auth-logout', () => confirmBox('Sair da conta Google? Os dados locais continuam neste dispositivo; a sincronização pausa até entrar de novo.', () => logout()));
act('auth-copy-url', () => { const u = new URL('.', location.href); u.hash=''; u.search=''; copiarTexto(u.href, 'URL do app copiada — cole em Site URL no Supabase.'); });
async function sincronizarNuvemInicial(silencioso) {
  if (!CFG.url || !CFG.key) { atualizarSyncUI(); return false; }
  if (!usuarioAutenticado()) {
    S.syncErr = null;
    atualizarSyncUI();
    return false;
  }
  if (S.sincronizando) return false;   // MUTEX: nunca rodar dois ciclos ao mesmo tempo
  S.sincronizando = true;              // (era a causa do seed triplicado no 1º login)
  try {
    // banco ainda sem proteção por usuário? guia a migração e não tenta sincronizar
    const chk = await verificarTabelas().catch(() => null);
    if (chk && (chk.faltando.length || chk.precisaMigrar)) { atualizarSyncUI(); modalMigracao(chk); render(); return false; }
    const ok = await pullAll(true);   // pullAll envia a fila DEPOIS de detectar exclusões remotas
    let precisaRender = (ok === true); // só re-renderiza quando os dados realmente mudaram (anti-piscar)
    if (ok === 'vazio') { // nuvem vazia para esta conta e há dados locais → envia tudo (idempotente)
      await fullPush();
      if (!S.queue.length && !silencioso) toast('Seus dados deste dispositivo foram enviados para a sua conta', { icone:'<i class="fa-solid fa-cloud" aria-hidden="true"></i>', ms:5500 });
    } else if ((ok === true || ok === 'igual') && !FLAGS.seeded && !T('areas').length) {
      seedData(); // só semeia se a nuvem estiver realmente vazia e nunca semeado antes
      await flush();
      precisaRender = true;
    }
    if (!silencioso && ok === true) toast('Sincronizado', { icone:'<i class="fa-solid fa-rotate" aria-hidden="true"></i>' });
    // re-render de background: preserva o scroll e não "pisca" (sem fade)
    if (precisaRender) render({ manterScroll: true, semFade: true }); else atualizarSyncUI();
    return ok;
  } finally {
    S.sincronizando = false;
  }
}
window.LifeOSAfterAuthChange = state => {
  if (state && state.user) sincronizarNuvemInicial(true).catch(e => { S.syncErr = e.msg || String(e); atualizarSyncUI(); })
    .then(() => { if (ROTAS_COM_METAS.has(rotaAtual().nome)) metasGarantirFinancas(); }); // a 1ª tela sai antes do login
};
window.addEventListener('online', () => {
  toast('Internet de volta — sincronizando…', {icone:'<i class="fa-solid fa-globe" aria-hidden="true"></i>'});
  sincronizarNuvemInicial(true).catch(() => {});
});

/* ---- Helpers de formulário genérico (usados por todos os módulos) ---- */
let _fldN = 0; // o mesmo campo pode estar em dois formulários abertos: o id não pode repetir
function fldHTML(f, v) {
  const val = v === undefined || v === null ? (f.def !== undefined ? f.def : '') : v;
  const req = f.req ? ' data-req="1"' : '';
  const id = 'fld' + (++_fldN) + '-' + f.k, ida = ' id="'+id+'"'+(f.dica && f.t !== 'chk' ? ' aria-describedby="'+id+'-d"' : '');
  let inp = '';
  switch (f.t || 'text') {
    case 'text': inp = '<input class="input"'+ida+' name="'+f.k+'" value="'+esc(val)+'" placeholder="'+esc(f.ph||'')+'"'+req+(f.foco?' autofocus':'')+'>'; break;
    case 'num': inp = '<input class="input"'+ida+' name="'+f.k+'" type="number" inputmode="decimal" step="'+(f.step||'any')+'" value="'+esc(val)+'" placeholder="'+esc(f.ph||'')+'"'+req+'>'; break;
    case 'money': inp = '<input class="input"'+ida+' name="'+f.k+'" inputmode="decimal" value="'+(val!==''?String(val).replace('.',','):'')+'" placeholder="'+esc(f.ph||'0,00')+'"'+req+'>'; break;
    case 'date': inp = '<input class="input"'+ida+' name="'+f.k+'" type="date" value="'+esc(val)+'"'+req+'>'; break;
    case 'time': inp = '<input class="input"'+ida+' name="'+f.k+'" type="time" value="'+esc(fmtHora(val))+'">'; break;
    case 'ta': inp = '<textarea class="textarea"'+ida+' name="'+f.k+'" rows="'+(f.rows||3)+'" placeholder="'+esc(f.ph||'')+'">'+esc(val)+'</textarea>'; break;
    case 'sel': inp = '<select class="select"'+ida+' name="'+f.k+'">'+(f.opts||[]).map(o => {
        const ov = o.v !== undefined ? o.v : o, ot = o.t !== undefined ? o.t : o;
        return '<option value="'+esc(ov)+'"'+(String(ov)===String(val)?' selected':'')+'>'+esc(ot)+'</option>';
      }).join('')+'</select>'; break;
    case 'chk': return '<label class="checkline"><input type="checkbox" name="'+f.k+'"'+(val?' checked':'')+'> '+esc(f.l)+(f.dica?' <span class="muted small">— '+esc(f.dica)+'</span>':'')+'</label>';
    case 'cor': return '<div class="field"><span class="lb" id="'+id+'-l">'+esc(f.l)+'</span><div role="group" aria-labelledby="'+id+'-l" class="row wrap" data-cor="'+f.k+'" data-val="'+esc(val||PALETA[0])+'">'
      + PALETA.map(c => '<span class="dot" data-act="fld-cor" data-c="'+c+'" style="width:26px;height:26px;cursor:pointer;background:'+c+';outline:'+(c===(val||PALETA[0])?'2px solid #fff':'none')+';outline-offset:2px"></span>').join('')+'</div></div>';
    case 'stars': return '<div class="field"><span class="lb" id="'+id+'-l">'+esc(f.l)+'</span><div role="group" aria-labelledby="'+id+'-l" class="stars" data-stars="'+f.k+'" data-val="'+(val||0)+'">'
      + [1,2,3,4,5].map(n => '<span data-act="fld-star" data-v="'+n+'" class="'+(n<=(val||0)?'on':'')+'"><i class="fa-solid fa-star" aria-hidden="true"></i></span>').join('')+'</div></div>';
    case 'range': inp = '<div class="row"><input type="range"'+ida+' name="'+f.k+'" min="'+(f.min||1)+'" max="'+(f.max||5)+'" value="'+(val||f.min||1)+'" style="flex:1;accent-color:var(--acc)" data-inp="fld-range"><b data-rangeval>'+(val||f.min||1)+'</b></div>'; break;
    case 'seg': { const def0 = f.opts && f.opts[0] && (f.opts[0].v !== undefined ? f.opts[0].v : f.opts[0]); const cur = val !== '' ? val : def0;
      return '<div class="field'+(f.meia?' meia':'')+'"><span class="lb" id="'+id+'-l">'+esc(f.l)+(f.req?' *':'')+'</span><div role="group" aria-labelledby="'+id+'-l" class="seg" data-seg="'+f.k+'" data-val="'+esc(cur)+'">'
        + (f.opts||[]).map(o => { const ov = o.v !== undefined ? o.v : o, ot = o.t !== undefined ? o.t : o;
            return '<button type="button" class="seg-b'+(String(ov)===String(cur)?' on':'')+'" data-act="fld-seg" data-v="'+esc(ov)+'">'+esc(ot)+'</button>'; }).join('')
        + '</div></div>'; }
  }
  return '<div class="field'+(f.meia?' meia':'')+'"><label for="'+id+'">'+esc(f.l)+(f.req?' *':'')+'</label>'+inp+(f.dica?'<span class="tiny muted" id="'+id+'-d">'+esc(f.dica)+'</span>':'')+'</div>';
}
// menu lateral recolhível (desktop) — estado persistido por dispositivo
function aplicarSidebar() { document.body.classList.toggle('sb-collapsed', !!FLAGS.sidebarColapsada); }
act('sb-toggle', () => { FLAGS.sidebarColapsada = !FLAGS.sidebarColapsada; saveFlags(); aplicarSidebar(); });
BootHooks.push(aplicarSidebar);

// ---- Instalação PWA (Android) — banner discreto via beforeinstallprompt ----
let _pwaPrompt = null;
const pwaInstalado = () => matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
const pwaPodeInstalar = () => !pwaInstalado() && matchMedia('(max-width:899px)').matches; // só mobile; desktop não
function mostrarBotaoInstalar(v) { const b = document.getElementById('install-pwa'); if (b) b.hidden = !v; }
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); _pwaPrompt = e; if (pwaPodeInstalar()) mostrarBotaoInstalar(true); });
window.addEventListener('appinstalled', () => { _pwaPrompt = null; mostrarBotaoInstalar(false); if (window.toast) toast('App instalado', {icone:'<i class="fa-solid fa-mobile-screen" aria-hidden="true"></i>'}); });
act('pwa-instalar', async () => {
  if (!_pwaPrompt) { mostrarBotaoInstalar(false); return; }
  _pwaPrompt.prompt();
  try { await _pwaPrompt.userChoice; } catch (_) {}
  _pwaPrompt = null; mostrarBotaoInstalar(false);
});
BootHooks.push(() => { if (pwaInstalado()) mostrarBotaoInstalar(false); });
/* Armazenamento persistente: sem isso o Android pode descartar o localStorage do
   app sob pressão de espaço, levando junto a sessão do Google e a fila offline —
   o que reapareceria como "está me pedindo login de novo". Em PWA instalado o
   Chrome costuma conceder sozinho, sem perguntar nada. */
BootHooks.push(() => {
  const s = navigator.storage;
  if (!s || !s.persist || !s.persisted) return;
  s.persisted().then(ja => (ja ? null : s.persist())).catch(() => {});
});
// data+hora no fuso de Brasília, formato BR (ex.: 14/06/2026 23:57)
function fmtDataHoraBR(iso) {
  if (!iso) return '—';
  try { return new Date(iso).toLocaleString('pt-BR', { timeZone:'America/Sao_Paulo', day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit' }).replace(',', ''); }
  catch (_) { return String(iso).slice(0,16).replace('T',' '); }
}
act('fld-cor', el => { const box = el.closest('[data-cor]'); box.dataset.val = el.dataset.c;
  box.querySelectorAll('.dot').forEach(d => d.style.outline = d.dataset.c === el.dataset.c ? '2px solid #fff' : 'none'); });
act('fld-star', el => { const box = el.closest('[data-stars]'); const v = Number(el.dataset.v);
  box.dataset.val = v; box.querySelectorAll('span').forEach((s,i) => s.classList.toggle('on', i < v)); });
act('fld-range', el => { el.parentElement.querySelector('[data-rangeval]').textContent = el.value; });
act('fld-seg', el => { const box = el.closest('[data-seg]'); box.dataset.val = el.dataset.v;
  box.querySelectorAll('.seg-b').forEach(b => b.classList.toggle('on', b.dataset.v === el.dataset.v)); });
function formHTML(fields, vals) {
  vals = vals || {};
  let out = '', meia = [];
  const flushMeia = () => { if (meia.length) { out += '<div class="frow">'+meia.join('')+'</div>'; meia = []; } };
  for (const f of fields) {
    const h = fldHTML(f, vals[f.k]);
    if (f.meia) { meia.push(h); if (meia.length === 2) flushMeia(); } else { flushMeia(); out += h; }
  }
  flushMeia();
  return out;
}
function lerForm(box, fields) {
  const o = {};
  let ok = true;
  for (const f of fields) {
    if (f.t === 'cor') { o[f.k] = box.querySelector('[data-cor="'+f.k+'"]').dataset.val; continue; }
    if (f.t === 'stars') { o[f.k] = Number(box.querySelector('[data-stars="'+f.k+'"]').dataset.val) || null; continue; }
    if (f.t === 'seg') { const sb = box.querySelector('[data-seg="'+f.k+'"]'); o[f.k] = sb ? sb.dataset.val : null; continue; }
    const el = box.querySelector('[name="'+f.k+'"]'); if (!el) continue;
    let v;
    if (f.t === 'chk') v = el.checked;
    else if (f.t === 'num' || f.t === 'range') v = el.value === '' ? null : Number(el.value);
    else if (f.t === 'money') v = el.value === '' ? null : parseValor(el.value);
    else v = el.value.trim ? el.value.trim() : el.value;
    if (f.req && (v === '' || v === null || v === undefined)) { el.classList.add('shake'); el.style.borderColor = 'var(--err)'; setTimeout(()=>{el.classList.remove('shake');el.style.borderColor='';}, 900); ok = false; }
    if (v === '') v = null;
    o[f.k] = v;
  }
  return ok ? o : null;
}
function editModal(o) { // {titulo, fields, vals, onSave, onDelete, extra, salvar, validar(vals) → mensagem de erro}
  modal('<div class="bx-h"><div class="h2">'+esc(o.titulo)+'</div><button class="iconbtn" data-act="m-close" aria-label="Fechar"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
    + '<form data-sub="em-save">'+formHTML(o.fields, o.vals)+(o.extra||'')
    + '<div class="bx-foot">'
    + (o.onDelete ? '<button type="button" class="btn danger" data-act="em-del">Excluir</button><span class="sp"></span>' : '')
    + '<button type="button" class="btn ghost" data-act="m-close">Cancelar</button>'
    + '<button type="submit" class="btn primary">'+esc(o.salvar||'Salvar')+'</button></div></form>',
    { onMount: ov => {
        ov._fields = o.fields;
        Actions['em-save'] = form => { const vals = lerForm(form, o.fields); if (!vals) return;
          const erro = o.validar && o.validar(vals); if (erro) { toast(erro, {icone:'<i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>', ms:6000}); return; }
          closeModal(); o.onSave(vals); };
        if (o.onDelete) Actions['em-del'] = () => confirmBox('Excluir mesmo? Você poderá desfazer logo em seguida.', () => { closeModal(); o.onDelete(); }, {perigo:1, sim:'Excluir'});
        if (o.onMount) o.onMount(ov);
      } });
}

/* ---- helpers de área/projeto ---- */
const areaDe = id => byId('areas', id);
const corArea = id => (areaDe(id) || {}).cor || '#9AA0B0';
function areaChipHTML(id) {
  const a = areaDe(id); if (!a) return '';
  return '<span class="areachip" style="background:'+a.cor+'22;color:'+a.cor+'">'+a.icone+' '+esc(a.nome)+'</span>';
}
const optsAreas = (semVazio) => (semVazio ? [] : [{v:'',t:'— sem área —'}]).concat(ordenar(T('areas'), a => a.ordem||0).map(a => ({v:a.id, t:a.icone+' '+a.nome})));
const optsProjetos = () => [{v:'',t:'— caixa de entrada —'}].concat(ordenar(T('projetos').filter(p=>p.status!=='arquivado'), p => p.nome).map(p => ({v:p.id, t:(p.icone||'📁')+' '+p.nome})));
// emoji do projeto na COR da área a que ele pertence (vínculo visual claro)
function projIconeHTML(p) { return p ? '<span style="color:'+corArea(p.area_id)+'">'+(p.icone||'<i class="fa-solid fa-folder" aria-hidden="true"></i>')+'</span>' : ''; }
function projLabelHTML(p) { return p ? projIconeHTML(p)+' '+esc(p.nome) : ''; }

async function copiarTexto(t, msg) {
  try { await navigator.clipboard.writeText(t); }
  catch (_) { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try{document.execCommand('copy');}catch(__){} ta.remove(); }
  toast(msg || 'Copiado para a área de transferência', { icone:'<i class="fa-solid fa-clipboard-list" aria-hidden="true"></i>' });
}
act('copiar-sql', () => copiarTexto(sqlSetup(), 'SQL copiado! Cole no SQL Editor do Supabase e clique em Run.'));

/* ---- Dados de exemplo (primeiro acesso) ---- */
/* UUID determinístico a partir de uma string — ids estáveis para os DADOS DE EXEMPLO,
   garantindo que o seed seja idempotente por id (reenvios = atualização, nunca duplicata). */
function detUUID(seed) {
  const s = 'lifeos:' + seed; let x = 0x811c9dc5 >>> 0;
  for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 0x01000193) >>> 0; }
  let hex = '';
  while (hex.length < 32) { x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d) >>> 0; x = Math.imul(x ^ (x >>> 13), 0x297a2d39) >>> 0; x ^= x >>> 16; hex += ('00000000' + (x >>> 0).toString(16)).slice(-8); }
  hex = hex.slice(0, 32);
  return hex.slice(0,8)+'-'+hex.slice(8,12)+'-4'+hex.slice(13,16)+'-8'+hex.slice(17,20)+'-'+hex.slice(20,32);
}
function seedData() {
  if (FLAGS.seeded || T('areas').length) return;   // semeia UMA única vez por dispositivo
  FLAGS.seeded = true; saveFlags();
  const aP = dbUpsert('areas', {id:detUUID('area:pessoal'),  nome:'Pessoal',  cor:'#7C5CFC', icone:'<i class="fa-solid fa-house" aria-hidden="true"></i>', ordem:0});
  const aT = dbUpsert('areas', {id:detUUID('area:trabalho'), nome:'Trabalho', cor:'#5CC8FC', icone:'<i class="fa-solid fa-briefcase" aria-hidden="true"></i>', ordem:1});
  const aS = dbUpsert('areas', {id:detUUID('area:saude'),    nome:'Saúde',    cor:'#3DDC97', icone:'<i class="fa-solid fa-person-running" aria-hidden="true"></i>', ordem:2});
  const aM = dbUpsert('areas', {id:detUUID('area:mente'),    nome:'Mente',    cor:'#FFB454', icone:'<i class="fa-solid fa-book" aria-hidden="true"></i>', ordem:3});
  const aF = dbUpsert('areas', {id:detUUID('area:financas'), nome:'Finanças', cor:'#F472B6', icone:'<i class="fa-solid fa-sack-dollar" aria-hidden="true"></i>', ordem:4});
  dbUpsert('etiquetas', {id:detUUID('etq:urgente'), nome:'urgente', cor:'#FF5C7A'});
  dbUpsert('etiquetas', {id:detUUID('etq:casa'), nome:'casa', cor:'#3DDC97'});
  dbUpsert('etiquetas', {id:detUUID('etq:rapido'), nome:'rápido', cor:'#5CC8FC'});
  dbUpsert('categorias_financeiras', {id:detUUID('cat:salario'), nome:'Salário', tipo:'entrada', cor:'#3DDC97'});
  dbUpsert('categorias_financeiras', {id:detUUID('cat:alimentacao'), nome:'Alimentação', tipo:'saida', cor:'#FFB454', orcamento_mensal:800});
  dbUpsert('categorias_financeiras', {id:detUUID('cat:moradia'), nome:'Moradia', tipo:'saida', cor:'#5CC8FC', orcamento_mensal:1500});
  dbUpsert('categorias_financeiras', {id:detUUID('cat:transporte'), nome:'Transporte', tipo:'saida', cor:'#C084FC', orcamento_mensal:300});
  dbUpsert('categorias_financeiras', {id:detUUID('cat:lazer'), nome:'Lazer', tipo:'saida', cor:'#F472B6', orcamento_mensal:250});
  dbUpsert('categorias_financeiras', {id:detUUID('cat:assinaturas'), nome:'Assinaturas', tipo:'saida', cor:'#FF5C7A', orcamento_mensal:120});
  dbUpsert('contas_financeiras', {id:detUUID('conta:principal'), nome:'Conta principal', tipo:'conta'});
  dbUpsert('contas_financeiras', {id:detUUID('conta:carteira'), nome:'Carteira', tipo:'dinheiro'});
  const proj = dbUpsert('projetos', {id:detUUID('proj:comecar'), area_id:aP.id, nome:'Começar no Life OS', status:'ativo'});
  // sem seção criada à mão: a seção vem da data de vencimento (#24)
  dbUpsert('tarefas', {titulo:'Explorar a tela Hoje', projeto_id:proj.id, area_id:aP.id, vencimento:hoje(), prioridade:2, estimativa_min:10, ordem:0});
  dbUpsert('tarefas', {titulo:'Criar meu primeiro hábito', projeto_id:proj.id, area_id:aP.id, vencimento:hoje(), prioridade:3, estimativa_min:5, ordem:1});
  dbUpsert('tarefas', {titulo:'Fazer um backup (Config → Exportar)', projeto_id:proj.id, area_id:aP.id, vencimento:addDias(hoje(), 7), prioridade:4, estimativa_min:5, ordem:2});
  dbUpsert('habitos', {nome:'Beber água', icone:'<i class="fa-solid fa-droplet" aria-hidden="true"></i>', area_id:aS.id, tipo:'quantidade', meta_quantidade:8, unidade:'copos'});
  dbUpsert('habitos', {nome:'Meditar', icone:'<i class="fa-solid fa-spa" aria-hidden="true"></i>', area_id:aM.id, tipo:'diario'});
  dbUpsert('habitos', {nome:'Treinar', icone:'<i class="fa-solid fa-dumbbell" aria-hidden="true"></i>', area_id:aS.id, tipo:'semanal', freq_semanal:3, fonte_auto:'treino'});
  dbUpsert('habitos', {nome:'Correr', icone:'<i class="fa-solid fa-person-running" aria-hidden="true"></i>', area_id:aS.id, tipo:'semanal', freq_semanal:2, fonte_auto:'corrida'});
  dbUpsert('habitos', {nome:'Ler', icone:'<i class="fa-solid fa-book-open" aria-hidden="true"></i>', area_id:aM.id, tipo:'quantidade', meta_quantidade:10, unidade:'páginas', fonte_auto:'leitura'});
  const plA = dbUpsert('treino_planilhas', {nome:'Treino A — Peito/Tríceps', ordem:0});
  [['Supino reto','Peito',4],['Supino inclinado c/ halteres','Peito',3],['Crucifixo','Peito',3],['Tríceps testa','Tríceps',3],['Tríceps corda','Tríceps',3]]
    .forEach(([n,g,s],i) => dbUpsert('treino_exercicios', {planilha_id:plA.id, nome:n, grupo_muscular:g, series_alvo:s, ordem:i}));
  const plB = dbUpsert('treino_planilhas', {nome:'Treino B — Costas/Bíceps', ordem:1});
  [['Barra fixa','Costas',4],['Remada curvada','Costas',4],['Puxada alta','Costas',3],['Rosca direta','Bíceps',3],['Rosca martelo','Bíceps',3]]
    .forEach(([n,g,s],i) => dbUpsert('treino_exercicios', {planilha_id:plB.id, nome:n, grupo_muscular:g, series_alvo:s, ordem:i}));
  const ano = new Date().getFullYear();
  dbUpsert('metas', {nome:'Ler 12 livros em '+ano, area_id:aM.id, valor_alvo:12, unidade:'livros', vinculo_tipo:'livros', ano});
  dbUpsert('metas', {nome:'Correr 300 km em '+ano, area_id:aS.id, valor_alvo:300, unidade:'km', vinculo_tipo:'corrida_km', ano});
}

/* ---- Onboarding (configuração única — seção 2.2) ---- */
function instrucoesSupabaseHTML() {
  return '<details class="help"><summary>Supabase já está pronto</summary>'
    + '<p class="small muted">A configuração do projeto fica embutida no app. Para sincronizar, basta entrar com Google; não é necessário colar URL, chave pública ou qualquer código.</p>'
    + '<button class="btn small" data-act="copiar-sql"><i class="fa-solid fa-clipboard-list" aria-hidden="true"></i> Copiar SQL de criação</button></details>';
}
function showOnboarding() {
  const pg = document.createElement('div');
  pg.className = 'fullpage'; pg.id = 'onboard';
  document.body.appendChild(pg);
  let passo = 0;
  const setPasso = p => { passo = p; draw(); };
  function draw() {
    const dots = '<div class="steps-dots">'+[0,1].map(i => '<i class="'+(i===passo?'on':'')+'"></i>').join('')+'</div>';
    if (passo === 0) {
      pg.innerHTML = '<div class="inner center">'
        + '<div style="font-size:54px"><i class="fa-solid fa-bolt" aria-hidden="true"></i></div><div class="h1" style="font-size:28px">Life OS</div>'
        + '<p class="muted">Tarefas, rotinas, tempo, metas, treino, corrida, leitura, escrita e finanças — tudo em um lugar, com Supabase já configurado.</p>'
        + '<div class="col" style="margin-top:22px">'
        + '<button class="btn primary big" data-ob="start">Começar agora</button>'
        + '<span class="tiny muted">Entre com Google quando quiser sincronizar seus dados entre dispositivos.</span></div>'+dots+'</div>';
    } else {
      pg.innerHTML = '<div class="inner center">'
        + '<div style="font-size:48px"><i class="fa-solid fa-lock" aria-hidden="true"></i></div><div class="h1">PIN local (opcional)</div>'
        + '<p class="muted small">Um PIN simples pedido ao abrir o app neste dispositivo. Você pode pular.</p>'
        + '<div class="row" style="justify-content:center"><input class="input" id="ob-pin" inputmode="numeric" maxlength="6" placeholder="4–6 dígitos" style="width:170px;text-align:center;font-size:20px;letter-spacing:6px"></div>'
        + '<div class="row" style="margin-top:18px;justify-content:center"><button class="btn ghost" data-ob="pular">Pular</button>'
        + '<button class="btn primary" data-ob="pin">Definir PIN e começar</button></div>'+dots+'</div>';
    }
  }
  pg.addEventListener('click', async e => {
    const b = e.target.closest('[data-ob]'); if (!b) return;
    const acao = b.dataset.ob;
    if (acao === 'start') setPasso(1);
    if (acao === 'pular') finalizar();
    if (acao === 'pin') {
      const p = pg.querySelector('#ob-pin').value.trim();
      if (!/^\d{4,6}$/.test(p)) { toast('PIN deve ter de 4 a 6 dígitos.', {icone:'<i class="fa-solid fa-lock" aria-hidden="true"></i>'}); return; }
      FLAGS.pinHash = await hashPin(p); FLAGS.pinLen = p.length; saveFlags();
      finalizar();
    }
  });
  function finalizar() {
    FLAGS.onboarded = true; saveFlags();
    pg.remove();
    render();
    toast('Bem-vindo ao Life OS! Entre com Google para sincronizar.', {ms:5200});
  }
  draw();
}
async function hashPin(p) {
  try {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('lifeos:'+p));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2,'0')).join('');
  } catch (_) { return 'plain:'+p; }
}
async function verificarTabelas() {
  const nomes = Object.keys(TABLES);
  const faltando = [];
  let okCount = 0;
  try { await sb('GET', 'areas?select=id&limit=1'); }
  catch (e) { if (e.tipo !== 'tabela') return { erro: e.msg || String(e), faltando: [], ok: 0 }; }
  const checks = await Promise.all(nomes.map(async t => {
    try { await sb('GET', t + '?select=' + TABLES[t] + '&limit=1'); return { t, ok: true }; }
    catch (e) { return { t, ok: false, tipo: e.tipo }; }
  }));
  for (const c of checks) { if (c.ok) okCount++; else faltando.push(c.t); }
  // banco já tem proteção por usuário (coluna user_id)? se não, precisa rodar o SQL de atualização
  let precisaMigrar = false;
  if (!faltando.includes('areas')) {
    try { await sb('GET', 'areas?select=user_id&limit=1'); }
    catch (e) { if (/user_id|42703|column/i.test(e.det || e.msg || '')) precisaMigrar = true; }
  }
  return { faltando, ok: okCount, precisaMigrar };
}
/* SQL completo: criação + login Google (coluna user_id, adoção dos dados e RLS por usuário).
   Gerado na hora para incluir o id da conta logada — assim os dados antigos viram seus. */
function sqlSetup() {
  const me = usuarioAtual();
  const uid = me && me.id, email = me && me.email;
  let s = SQL_SETUP + '\n\n';
  s += '-- ===== LOGIN GOOGLE: dados por usuário (user_id + Row-Level Security) =====\n';
  s += uid
    ? '-- Dados já existentes serão adotados pela conta ' + (email || uid) + '.\n'
    : '-- ATENÇÃO: gere este script com o login Google já feito no app, para os dados existentes serem adotados pela sua conta.\n';
  for (const t of Object.keys(TABLES)) {
    if (SOMENTE_LEITURA.has(t)) continue;
    s += '\nalter table ' + t + ' add column if not exists user_id uuid default auth.uid();';
    if (uid) s += "\nupdate " + t + " set user_id = '" + uid + "' where user_id is null;";
    s += '\ncreate index if not exists ' + t + '_user_idx on ' + t + '(user_id);'
      + '\nalter table ' + t + ' enable row level security;'
      + '\ndrop policy if exists ' + t + '_own on ' + t + ';'
      + '\ncreate policy ' + t + '_own on ' + t + ' for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());\n';
  }
  s += `
-- colunas novas em tabelas já existentes (idempotente)
alter table projetos add column if not exists icone text default '📁';
alter table alimentos add column if not exists categoria text default 'geral';
alter table nutricao_perfil add column if not exists sexo text;
alter table nutricao_perfil add column if not exists idade numeric;
alter table nutricao_perfil add column if not exists altura numeric;
alter table nutricao_perfil add column if not exists peso numeric;
alter table nutricao_perfil add column if not exists objetivo text;
alter table nutricao_perfil add column if not exists meta_peso_semana numeric;
alter table nutricao_perfil add column if not exists nivel_atividade text;

-- metas e missão do dia (mesmo conteúdo de supabase/migrations/20261231_metas_missao.sql)
grant select, insert, update, delete on objetivos to authenticated;
alter table metas add column if not exists objetivo_id uuid references objetivos(id) on delete set null;
alter table metas add column if not exists valor_inicial numeric not null default 0;
alter table metas add column if not exists tipo text not null default 'numero' check (tipo in ('numero','sim_nao'));
alter table metas add column if not exists status text not null default 'ativa' check (status in ('fila','ativa','batida','encerrada'));
alter table metas add column if not exists trimestres_chave int[] not null default '{}' check (trimestres_chave <@ array[1,2,3,4]);
alter table metas add column if not exists mentor text;
alter table projetos add column if not exists meta_id uuid references metas(id) on delete set null;
alter table habitos add column if not exists meta_id uuid references metas(id) on delete set null;
alter table habitos add column if not exists hora time;
alter table habitos add column if not exists duracao_min int check (duracao_min > 0);
alter table habitos add column if not exists versao_minima text;
alter table tarefas add column if not exists meta_id uuid references metas(id) on delete set null;
alter table tarefas add column if not exists versao_minima text;
alter table dias add column if not exists missao_tipo text check (missao_tipo in ('tarefa','rotina'));
alter table dias add column if not exists missao_id uuid;
alter table dias add column if not exists missao_resultado text check (missao_resultado in ('completa','minima','nao_feita'));
alter table dias add column if not exists missao_motivo text check (missao_motivo in ('tempo','clareza','energia','sentido'));
update metas set status = 'batida' where concluida and status = 'ativa';

-- chaves únicas passam a valer por usuário
alter table etiquetas drop constraint if exists etiquetas_nome_key;
create unique index if not exists etiquetas_user_nome on etiquetas(user_id, nome);
alter table dias drop constraint if exists dias_pkey;
create unique index if not exists dias_user_data on dias(user_id, data);
alter table configuracoes drop constraint if exists configuracoes_pkey;
create unique index if not exists configuracoes_user_chave on configuracoes(user_id, chave);
alter table conquistas drop constraint if exists conquistas_pkey;
create unique index if not exists conquistas_user_codigo on conquistas(user_id, codigo);
alter table nutricao_dia drop constraint if exists nutricao_dia_pkey;
create unique index if not exists nutricao_dia_user_data on nutricao_dia(user_id, data);
-- pronto! Volte ao app e toque em "Já rodei — verificar".`;
  return s;
}
function modalMigracao(chk) {
  const u = usuarioAtual();
  const ref = String(CFG.url || '').replace(/^https:\/\//, '').split('.')[0];
  modal('<div class="bx-h"><div class="h2"><i class="fa-solid fa-repeat" aria-hidden="true"></i> Atualize o banco (1 minuto, uma única vez)</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
    + '<p class="small muted" style="margin-top:0">Para o login Google funcionar com seus dados protegidos por conta, o banco precisa de um script de atualização. Ele é <b>seguro</b>: não apaga nada e pode rodar mais de uma vez.</p>'
    + (chk.faltando && chk.faltando.length ? '<div class="banner warn tiny">Faltam tabelas: <b>' + esc(chk.faltando.slice(0, 5).join(', ')) + (chk.faltando.length > 5 ? '…' : '') + '</b></div>' : '')
    + (chk.precisaMigrar ? '<div class="banner acc tiny">As tabelas existem, mas ainda não têm a proteção por usuário (coluna user_id + RLS).</div>' : '')
    + (u ? '<p class="small" style="margin:8px 0">O script já <b>adota os seus dados atuais</b> para a conta <b>' + esc(u.email || '') + '</b>.</p>'
         : '<div class="banner warn tiny">Entre com o Google antes de copiar o script, para ele adotar seus dados para a sua conta.</div>')
    + '<ol class="small muted" style="padding-left:18px;line-height:1.8"><li>Toque em <b>Copiar SQL</b> abaixo.</li>'
    + '<li>Abra o <b>SQL Editor</b> do seu projeto Supabase e cole (Ctrl/Cmd+V).</li>'
    + '<li>Clique em <b>Run</b> e volte aqui.</li></ol>'
    + '<div class="bx-foot"><button class="btn" data-act="copiar-sql"><i class="fa-solid fa-clipboard-list" aria-hidden="true"></i> Copiar SQL</button>'
    + (ref ? '<a class="btn" target="_blank" rel="noopener" href="https://supabase.com/dashboard/project/' + esc(ref) + '/sql/new">Abrir SQL Editor <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i></a>' : '')
    + '<span class="sp"></span><button class="btn primary" data-act="auth-verificar">Já rodei — verificar</button></div>');
}
act('auth-verificar', async () => {
  closeModal();
  toast('Verificando o banco…', { icone:'<i class="fa-solid fa-stethoscope" aria-hidden="true"></i>' });
  await sincronizarNuvemInicial(false).catch(() => {});
  const chk = await verificarTabelas().catch(() => null);
  if (chk && !chk.faltando.length && !chk.precisaMigrar) toast('Banco atualizado e sincronização ativa', { icone:'<i class="fa-solid fa-circle-check" aria-hidden="true"></i>', ms:5000 });
});

/* ---- Tela de bloqueio (PIN) ---- */
function showLock() {
  if (!FLAGS.pinHash) return;
  let dig = '';
  const pg = document.createElement('div');
  pg.className = 'fullpage'; pg.style.zIndex = 95;
  const draw = () => {
    pg.innerHTML = '<div class="inner center"><div style="font-size:44px"><i class="fa-solid fa-bolt" aria-hidden="true"></i></div><div class="h2" style="margin-top:8px">Digite seu PIN</div>'
      + '<div class="pindots">'+Array.from({length: FLAGS.pinLen||4}, (_,i) => '<i class="'+(i<dig.length?'on':'')+'"></i>').join('')+'</div>'
      + '<div class="pinpad">'+[1,2,3,4,5,6,7,8,9,'',0,'DEL'].map(n => n===''?'<span></span>':'<button data-pin="'+(n==='DEL'?'DEL':n)+'" aria-label="'+(n==='DEL'?'Apagar':n)+'">'+(n==='DEL'?'<i class="fa-solid fa-delete-left" aria-hidden="true"></i>':n)+'</button>').join('')+'</div></div>';
  };
  pg.addEventListener('click', async e => {
    const b = e.target.closest('[data-pin]'); if (!b) return;
    const v = b.dataset.pin;
    if (v === 'DEL') dig = dig.slice(0, -1);
    else if (dig.length < (FLAGS.pinLen||6)) dig += v;
    draw();
    if (dig.length === (FLAGS.pinLen||4)) {
      if (await hashPin(dig) === FLAGS.pinHash) pg.remove();
      else { dig = ''; draw(); pg.querySelector('.pindots').classList.add('shake'); }
    }
  });
  draw();
  document.body.appendChild(pg);
}

/* ---- SAÚDE DO SISTEMA (seção 2.1 — obrigatória) ---- */
reg('saude', {
  titulo: 'Saúde do Sistema',
  render: () => '<div class="h1"><i class="fa-solid fa-stethoscope" aria-hidden="true"></i> Saúde do Sistema</div>'
    + '<p class="muted small">Verifica conexão, tabelas e fila offline. Se algo faltar, a instrução aparece aqui — em português, com 1 clique.</p>'
    + '<div id="saude-out"><div class="card"><div class="empty"><span class="em"><i class="fa-solid fa-hourglass-half" aria-hidden="true"></i></span>Verificando…</div></div></div>'
    + '<div class="row wrap"><button class="btn primary" data-act="saude-run"><i class="fa-solid fa-rotate" aria-hidden="true"></i> Verificar agora</button>'
    + '<button class="btn" data-act="copiar-sql"><i class="fa-solid fa-clipboard-list" aria-hidden="true"></i> Copiar SQL de criação</button>'
    + '<button class="btn" data-act="nav" data-r="config"><i class="fa-solid fa-gear" aria-hidden="true"></i> Config</button></div>',
  mount: () => rodarSaude()
});
act('saude-run', () => rodarSaude());
async function rodarSaude() {
  const out = $('#saude-out'); if (!out) return;
  const linha = (ok, titulo, det, extra) => '<div class="item" style="cursor:default"><span style="font-size:17px">'+(ok==='ok'?'<i class="fa-solid fa-circle-check" aria-hidden="true"></i>':ok==='warn'?'<i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>':'<i class="fa-solid fa-xmark" aria-hidden="true"></i>')+'</span>'
    + '<div class="grow"><div class="ttl">'+titulo+'</div><div class="sub">'+det+'</div>'+(extra||'')+'</div></div>';
  let html = '';
  if (!CFG.url || !CFG.key) {
    html += linha('err', 'Supabase não inicializado', 'A configuração embutida do app não foi carregada. Recarregue a página limpando o cache do navegador.');
    html += linha('ok', 'Dados locais', T('tarefas').length + ' tarefas, ' + T('habito_registros').length + ' registros de rotina salvos neste dispositivo.');
    out.innerHTML = '<div class="card pad0"><div class="list">'+html+'</div></div>';
    return;
  }
  if (window.LifeOSAuth && window.LifeOSAuth.state.ready && !usuarioAutenticado()) {
    html += linha('warn', 'Login Google pendente', 'Entre com Google para liberar sincronização e restaurar sua sessão Supabase.');
  }
  html += linha(navigator.onLine ? 'ok' : 'warn', 'Internet', navigator.onLine ? 'Conectado.' : 'Offline — registros ficam na fila e sincronizam quando voltar.');
  out.innerHTML = '<div class="card pad0"><div class="list">'+html+linha('warn','Conexão com o Supabase','Verificando…')+'</div></div>';
  let conexaoOk = false;
  try {
    await sb('GET', 'areas?select=id&limit=1');
    conexaoOk = true;
    html += linha('ok', 'Conexão com o Supabase', 'Projeto respondendo normalmente. URL: ' + esc(CFG.url.replace(/^https:\/\//,'').slice(0, 30)) + '…');
  } catch (e) {
    if (e.tipo === 'tabela') { conexaoOk = true; html += linha('ok', 'Conexão com o Supabase', 'Projeto responde, mas faltam tabelas (veja abaixo).'); }
    else if (e.tipo === 'auth') html += linha('warn', 'Login Google necessário', esc(e.msg), '<div class="row" style="margin-top:8px"><button class="btn small primary" id="saude-login-google" data-act="login-google">Entrar com Google</button></div>');
    else html += linha('err', 'Projeto não responde — possivelmente PAUSADO por inatividade',
      'O plano gratuito pausa após 7 dias sem uso. <b>Seus dados estão preservados.</b> Restaurar leva 1 clique:',
      '<ol class="small muted" style="padding-left:18px;margin:6px 0"><li>Abra <a href="https://supabase.com/dashboard" target="_blank" rel="noopener">supabase.com/dashboard</a></li><li>Entre no seu projeto</li><li>Clique em <b>Restore project</b> e aguarde ~2 min</li></ol>'
      + '<button class="btn small primary" data-act="saude-run">Verificar de novo</button>');
  }
  if (conexaoOk) {
    const r = await verificarTabelas();
    if (r.faltando.length) {
      html += linha('err', 'Faltam ' + r.faltando.length + ' tabelas no banco', '<b>' + r.faltando.join(', ') + '</b>',
        '<div class="small muted" style="margin:6px 0">Abra o <b>SQL Editor</b> no painel do Supabase, cole o script (botão abaixo) e clique em <b>Run</b>. O script é seguro: não apaga nada e pode rodar várias vezes.</div>'
        + '<div class="row"><button class="btn small" data-act="copiar-sql"><i class="fa-solid fa-clipboard-list" aria-hidden="true"></i> Copiar SQL</button><button class="btn small primary" data-act="saude-run">Verificar de novo</button></div>');
    } else {
      html += linha('ok', 'Tabelas', 'Todas as ' + r.ok + ' tabelas do modelo de dados existem.');
    }
    if (r.precisaMigrar) {
      html += linha('err', 'Banco precisa do script de atualização (login Google)', 'As tabelas ainda não têm a proteção por usuário (user_id + RLS). Rode o SQL uma vez — ele adota seus dados atuais para a sua conta.',
        '<div class="row" style="margin-top:8px"><button class="btn small" data-act="copiar-sql"><i class="fa-solid fa-clipboard-list" aria-hidden="true"></i> Copiar SQL</button><button class="btn small primary" data-act="saude-run">Verificar de novo</button></div>');
    } else if (!r.faltando.length && usuarioAtual()) {
      html += linha('ok', 'Proteção por usuário (RLS)', 'Cada registro é gravado e lido apenas pela sua conta (' + esc(usuarioAtual().email||'') + ').');
    }
  }
  if (S.syncPausado) {
    html += linha('err', 'Sincronização pausada', 'Tentei algumas vezes sem sucesso e parei para não ficar reenviando em loop. ' + (S.syncErr ? 'Motivo: ' + esc(S.syncErr) : '') ,
      '<div class="row" style="margin-top:8px"><button class="btn small primary" data-act="sync-tentar">Tentar de novo agora</button></div>');
  }
  const fila = S.queue.length;
  html += linha(fila ? 'warn' : 'ok', 'Fila offline', fila
    ? fila + ' alterações aguardando envio.' + (S.syncErr && !S.syncPausado ? ' Último erro: ' + esc(S.syncErr) : '')
    : 'Nada pendente. Última sincronização: ' + fmtDataHoraBR(FLAGS.lastSync),
    fila && !S.syncPausado ? '<div class="row" style="margin-top:8px"><button class="btn small primary" data-act="sync-agora">Enviar agora</button></div>' : '');
  if (FLAGS.removidosNuvem && FLAGS.removidosNuvem.n) html += linha('ok', FLAGS.removidosNuvem.n + ' registro(s) removido(s) porque foram apagados na nuvem', 'Última vez: ' + fmtDataHoraBR(FLAGS.removidosNuvem.quando) + '. O aparelho segue a nuvem para o que já tinha sido sincronizado.');
  if (S.deadQueue.length) {
    const itens = S.deadQueue.map((d, i) => {
      const qtd = d.op === 'up' ? (d.rows ? d.rows.length : 1) + ' registro(s)' : 'exclusão';
      let pl = ''; try { pl = d.payload ? JSON.stringify(d.payload) : ''; } catch (_) {}
      const tip = (d.op + ' em ' + d.t + (pl ? ' — payload: ' + pl : '')).slice(0, 600);
      return '<div class="row wrap" style="gap:6px;padding:6px 0;border-top:1px solid var(--bd2)" title="' + esc(tip) + '">'
        + '<div class="grow"><b>' + esc(rotuloTabela(d.t)) + '</b> — ' + esc(qtd) + '<div class="small muted">' + esc(d.motivo || 'recusado pelo banco') + '</div></div>'
        + '<button class="btn small" data-act="dead-requeue" data-i="' + i + '">Reenviar</button>'
        + '<button class="btn small" data-act="dead-descartar" data-i="' + i + '">Descartar</button></div>';
    }).join('');
    html += linha('err', S.deadQueue.length + ' registro(s) não salvos na nuvem',
      'O banco recusou estes itens (ex.: vínculo inválido). Eles seguem guardados localmente. Reenvie depois de corrigir, ou descarte:',
      itens + '<div class="row" style="margin-top:8px"><button class="btn small" data-act="dead-requeue-todos">Reenviar todos</button><button class="btn small" data-act="dead-descartar-todos">Descartar todos</button></div>');
  }
  const ue = FLAGS.ultimoExport;
  const dias = ue ? diffDias(ue.slice(0,10), hoje()) : null;
  html += linha(!ue || dias > 30 ? 'warn' : 'ok', 'Backup', ue ? 'Último export: ' + fmtData(ue.slice(0,10)) + (dias > 30 ? ' — recomendado exportar 1×/mês.' : '.') : 'Nenhum backup ainda — exporte 1×/mês em Config → Dados.');
  out.innerHTML = '<div class="card pad0"><div class="list">'+html+'</div></div>';
}
act('login-google', () => { if (window.LifeOSAuth) window.LifeOSAuth.loginGoogle(); });
act('sync-agora', async () => {
  await sincronizarNuvemInicial(false);
  if (!usuarioAutenticado()) toast('Entre com Google para sincronizar.', {icone:'<i class="fa-solid fa-lock" aria-hidden="true"></i>'});
  else if (!S.queue.length) toast('Tudo sincronizado', {icone:'<i class="fa-solid fa-circle-check" aria-hidden="true"></i>'});
  else toast(S.syncErr || 'Ainda há pendências.', {icone:'<i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>'});
  rodarSaude();
});
act('sync-tentar', async () => {       // retomar após pausa do backoff
  S.syncPausado = false; S.retry = 0; S.syncErr = null;
  await sincronizarNuvemInicial(false);
  if (S.syncPausado) toast(S.syncErr || 'Ainda não consegui sincronizar.', {icone:'<i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>'});
  else if (!S.queue.length && !S.deadQueue.length) toast('Tudo sincronizado', {icone:'<i class="fa-solid fa-circle-check" aria-hidden="true"></i>'});
  rodarSaude();
});
function reenfileirarMorto(d) {        // devolve um item da quarentena para a fila
  if (d.op === 'up' && d.rows) enqueue('up', d.t, d.rows);
  else if (d.op === 'del') enqueue('del', d.t, d.id, d.se);
}
act('dead-descartar', el => { const i = +el.dataset.i; S.deadQueue.splice(i, 1); saveDead(); atualizarSyncUI(); rodarSaude(); toast('Item descartado.', {icone:'<i class="fa-solid fa-trash" aria-hidden="true"></i>'}); });
act('dead-descartar-todos', () => confirmBox('Descartar todos os ' + S.deadQueue.length + ' registros recusados? Eles serão removidos da fila e não voltarão.', () => {
  S.deadQueue = []; saveDead(); atualizarSyncUI(); rodarSaude(); toast('Fila de erros limpa.', {icone:'<i class="fa-solid fa-trash" aria-hidden="true"></i>'}); }, {perigo:1, sim:'Descartar'}));
act('dead-requeue', async el => { const i = +el.dataset.i; const [d] = S.deadQueue.splice(i, 1); saveDead(); if (d) reenfileirarMorto(d); await flush(true); rodarSaude(); });
act('dead-requeue-todos', async () => { const itens = S.deadQueue.slice(); S.deadQueue = []; saveDead(); itens.forEach(reenfileirarMorto); await flush(true); rodarSaude();
  toast(S.deadQueue.length ? 'Alguns ainda foram recusados — veja os detalhes.' : 'Reenviados', {icone: S.deadQueue.length ? '<i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>' : '<i class="fa-solid fa-circle-check" aria-hidden="true"></i>'}); });

/* ---- CONFIG ---- */
reg('config', {
  titulo: 'Config',
  render: () => {
    const st = syncStatus();
    const stTxt = {ok:'<span class="ok"><i class="fa-solid fa-circle" aria-hidden="true"></i> Sincronizado</span>', pend:'<span class="warn"><i class="fa-solid fa-circle" aria-hidden="true"></i> Sincronizando ('+S.queue.length+' pendentes)</span>', err:'<span class="err"><i class="fa-solid fa-circle" aria-hidden="true"></i> '+S.deadQueue.length+' item(ns) recusado(s) — ver Saúde</span>', pausado:'<span class="err"><i class="fa-solid fa-circle" aria-hidden="true"></i> Sincronização pausada — ver Saúde</span>', auth:'<span class="warn"><i class="fa-solid fa-circle" aria-hidden="true"></i> Aguardando login Google</span>', off:'<span class="muted"><i class="fa-solid fa-circle" aria-hidden="true"></i> Supabase indisponível</span>'}[st];
    const u = usuarioAtual();
    const appUrl = (() => { const x = new URL('.', location.href); x.hash=''; x.search=''; return x.href; })();
    const contaCard = '<div class="card"><div class="card-h"><div class="h2"><i class="fa-solid fa-user" aria-hidden="true"></i> Conta (login Google)</div></div>'
      + (u
        ? '<div class="row" style="margin-bottom:10px">'
          + (u.avatar ? '<img class="avatar" src="'+esc(u.avatar)+'" alt="" referrerpolicy="no-referrer">' : '<span class="avatar" style="display:inline-flex;align-items:center;justify-content:center"><i class="fa-solid fa-user" aria-hidden="true"></i></span>')
          + '<div class="grow"><div style="font-weight:700">'+esc(u.nome || 'Conectado')+'</div><div class="small muted">'+esc(u.email||'')+'</div></div>'
          + '<button class="btn small" data-act="auth-logout">Sair</button></div>'
          + '<p class="tiny muted" style="margin:0">Seus dados são gravados na sua conta e protegidos por usuário (RLS). Cada alteração é salva no banco automaticamente.</p>'
          + validadeLoginHTML()
        : '<p class="small muted" style="margin:0 0 10px">Entre com o Google para sincronizar com a nuvem. Sem login, o app continua funcionando neste dispositivo e guarda tudo numa fila.</p>'
          + '<div class="row"><button class="gbtn" data-act="auth-login">'+G_ICON+' Entrar com Google</button></div>')
      + '<details class="help" style="margin-top:10px"><summary>Login não funciona? Confira as URLs no Supabase</summary>'
        + '<p class="small muted">No painel do Supabase, em <b>Authentication <i class="fa-solid fa-arrow-right" aria-hidden="true"></i> URL Configuration</b>:</p>'
        + '<ul class="small muted" style="padding-left:18px;line-height:1.8">'
        + '<li><b>Site URL</b>: <code>'+esc(appUrl)+'</code> <button class="btn small ghost" data-act="auth-copy-url">copiar</button></li>'
        + '<li><b>Redirect URLs</b>: adicione <code>'+esc(appUrl)+'</code> (e <code>'+esc(appUrl)+'*</code>)</li></ul>'
        + '<p class="small muted">E em <b>Authentication <i class="fa-solid fa-arrow-right" aria-hidden="true"></i> Providers <i class="fa-solid fa-arrow-right" aria-hidden="true"></i> Google</b>, o provedor precisa estar ativado.</p></details>'
      + '</div>';
    return '<div class="h1"><i class="fa-solid fa-gear" aria-hidden="true"></i> Config</div>'
    + contaCard
    + '<div class="card"><div class="card-h"><div class="h2"><i class="fa-solid fa-cloud" aria-hidden="true"></i> Supabase (sincronização)</div></div>'
      + '<p class="small" style="margin:0 0 10px">'+stTxt+(FLAGS.lastSync?' <span class="muted">· última sinc.: '+esc(fmtDataHoraBR(FLAGS.lastSync))+'</span>':'')+'</p>'
      + '<p class="small muted" style="margin:0 0 10px">Projeto Supabase já configurado: <b>'+esc((CFG.url||'').replace(/^https:\/\//,'').split('.')[0]||'Life OS')+'</b>. Não é necessário colar URL nem chave pública.</p>'
      + '<div class="row wrap">'
      + '<button class="btn primary" data-act="nav" data-r="saude"><i class="fa-solid fa-stethoscope" aria-hidden="true"></i> Saúde do Sistema</button>'
      + (CFG.url ? '<button class="btn" data-act="cfg-reset-local"><i class="fa-solid fa-broom" aria-hidden="true"></i> Descartar pendências locais e recarregar</button><button class="btn" data-act="cfg-pull"><i class="fa-solid fa-download" aria-hidden="true"></i> Recarregar da nuvem</button><button class="btn" data-act="sync-agora"><i class="fa-solid fa-upload" aria-hidden="true"></i> Sincronizar agora</button><button class="btn" data-act="cfg-rebuild"><i class="fa-solid fa-screwdriver-wrench" aria-hidden="true"></i> Reconstruir do banco</button>' : '')
      + '<button class="btn ghost" data-act="copiar-sql"><i class="fa-solid fa-clipboard-list" aria-hidden="true"></i> Copiar SQL</button></div></div>'
    + '<div class="card"><div class="card-h"><div class="h2"><i class="fa-solid fa-sliders" aria-hidden="true"></i> Preferências</div></div><div id="cfg-prefs">'
      + formHTML(prefsFields(), prefsVals()) + '</div>'
      + '<button class="btn primary" data-act="cfg-prefs-save">Salvar preferências</button></div>'
    + '<div class="card"><div class="card-h"><div class="h2"><i class="fa-solid fa-folder-open" aria-hidden="true"></i> Áreas da vida</div><button class="btn small" data-act="area-add"><i class="fa-solid fa-plus" aria-hidden="true"></i> Área</button></div>'
      + '<div class="row wrap">' + ordenar(T('areas'), a => a.ordem||0).map(a =>
        '<span class="chip" data-act="area-edit" data-id="'+a.id+'" style="border-color:'+a.cor+'55"><span class="dot" style="background:'+a.cor+'"></span>'+a.icone+' '+esc(a.nome)+'</span>').join('')
      + (T('areas').length ? '' : '<span class="muted small">Nenhuma área ainda.</span>') + '</div></div>'
    + '<div class="card"><div class="card-h"><div class="h2"><i class="fa-solid fa-tag" aria-hidden="true"></i> Etiquetas</div><button class="btn small" data-act="etq-add"><i class="fa-solid fa-plus" aria-hidden="true"></i> Etiqueta</button></div>'
      + '<div class="row wrap">' + ordenar(T('etiquetas'), e2 => e2.nome).map(e2 =>
        '<span class="chip" data-act="etq-edit" data-id="'+e2.id+'" style="border-color:'+(e2.cor||'#9AA0B0')+'66;color:'+(e2.cor||'var(--txt)')+'">@'+esc(e2.nome)+'</span>').join('')
      + (T('etiquetas').length ? '' : '<span class="muted small">Nenhuma etiqueta.</span>') + '</div></div>'
    + '<div class="card"><div class="card-h"><div class="h2"><i class="fa-solid fa-lock" aria-hidden="true"></i> Segurança</div></div>'
      + '<p class="small muted" style="margin:0 0 10px">'+(FLAGS.pinHash ? 'PIN ativo neste dispositivo.' : 'Sem PIN. O PIN vale só neste dispositivo.')+'</p>'
      + '<div class="row wrap"><button class="btn" data-act="pin-set">'+(FLAGS.pinHash?'Trocar PIN':'Definir PIN')+'</button>'
      + (FLAGS.pinHash ? '<button class="btn danger" data-act="pin-rm">Remover PIN</button>' : '') + '</div></div>'
    + '<div class="card"><div class="card-h"><div class="h2"><i class="fa-solid fa-floppy-disk" aria-hidden="true"></i> Dados e backup</div></div>'
      + '<p class="small muted" style="margin:0 0 10px">Backup recomendado: 1×/mês. Último: <b>'+(FLAGS.ultimoExport ? fmtData(FLAGS.ultimoExport.slice(0,10)) : 'nunca')+'</b></p>'
      + '<div class="row wrap"><button class="btn primary" data-act="exportar"><i class="fa-solid fa-download" aria-hidden="true"></i> Exportar JSON</button>'
      + '<button class="btn" data-act="importar"><i class="fa-solid fa-upload" aria-hidden="true"></i> Importar JSON</button>'
      + '<button class="btn danger" data-act="apagar-local"><i class="fa-solid fa-trash" aria-hidden="true"></i> Apagar dados locais</button></div></div>'
    + feedbackCardHTML()
    + '<div class="card"><div class="h3">Sobre</div><p class="small muted" style="margin:0">Life OS Pessoal v4.2 (login Google + dados por usuário) · estrutura modular · custo R$ 0,00 · seus dados, suas regras.</p></div>';
  }
});
function prefsFields() {
  return [
    {k:'nome', l:'Seu nome (para a saudação)', ph:'ex.: Rafael'},
    {k:'janela_util', t:'num', l:'Janela útil do dia (horas) — barra de capacidade', meia:1, def:8},
    {k:'fechamento_hora', t:'num', l:'Fechamento do dia: a partir de que hora (0–23)', def:19},
    {k:'fs_dia', t:'sel', l:'Fechamento da semana: dia', meia:1, def:0, opts:DIAS_SEM_FULL.map((t, v) => ({v, t})), dica:'fecha sempre a última semana de domingo a sábado'},
    {k:'fs_hora', t:'time', l:'Fechamento da semana: a partir das', meia:1},
    {k:'fs_min', t:'num', l:'Fechamento da semana: duração (min)', def:20},
    {k:'reps_padrao', t:'num', l:'Repetições por série (estimar 1RM)', meia:1, def:10},
    {k:'pomo_foco', t:'num', l:'Pomodoro: foco (min)', meia:1, def:15},
    {k:'pomo_pausa', t:'num', l:'Pomodoro: pausa (min)', meia:1, def:5},
    {k:'foco_playlist_url', l:'Playlist do Spotify para foco (link)', ph:'https://open.spotify.com/playlist/…'},
    {k:'editor_serif', t:'chk', l:'Editor com fonte serifada', def:false}
  ];
}
function prefsVals() {
  const fs = fechamentoSemanaCfg();
  return { fs_dia:fs.dia, fs_hora:fs.hora, fs_min:fs.min, fechamento_hora:getCfg('fechamento_hora',19), nome:getCfg('nome',''), janela_util:getCfg('janela_util',8), reps_padrao:getCfg('reps_padrao',10),
    pomo_foco:getCfg('pomo_foco',15), pomo_pausa:getCfg('pomo_pausa',5), foco_playlist_url:getCfg('foco_playlist_url',''), editor_serif:getCfg('editor_serif',false) };
}
act('cfg-prefs-save', () => {
  const v = lerForm($('#cfg-prefs'), prefsFields()); if (!v) return;
  setCfg('fechamento_hora', Math.min(23, Math.max(0, Math.round(Number(v.fechamento_hora)) || 19))); setCfg('nome', v.nome||''); setCfg('janela_util', v.janela_util||8); setCfg('reps_padrao', v.reps_padrao||10);
  setCfg('fechamento_semana', { ...fechamentoSemanaCfg(), dia: Number(v.fs_dia) || 0, hora: v.fs_hora || '18:00', min: Math.max(1, Math.round(Number(v.fs_min)) || 20) });
  setCfg('pomo_foco', v.pomo_foco||15); setCfg('pomo_pausa', v.pomo_pausa||5); setCfg('foco_playlist_url', (v.foco_playlist_url||'').trim()); setCfg('editor_serif', !!v.editor_serif);
  toast('Preferências salvas', {icone:'<i class="fa-solid fa-circle-check" aria-hidden="true"></i>'});
});
act('cfg-conectar', () => {
  closeModal();
  modal('<div class="bx-h"><div class="h2"><i class="fa-solid fa-cloud" aria-hidden="true"></i> Supabase já configurado</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
    + '<div class="banner ok">As credenciais públicas do projeto já estão embutidas no app. Você não precisa informar nenhum código.</div>'
    + '<p class="small muted">Para acessar seus dados, use o botão <b>Entrar com Google</b>. A sincronização começa automaticamente após a sessão ser restaurada.</p>'
    + '<div class="bx-foot"><button class="btn primary" data-act="m-close">Entendi</button></div>');
});
act('cfg-reset-local', () => confirmBox('Descartar TUDO que este aparelho guarda (cache, fila de envio e itens recusados) e baixar de novo da nuvem? Alterações que ainda não foram enviadas serão perdidas.', async () => {
  if (!usuarioAutenticado()) { toast('Entre com Google para recarregar da nuvem.', {icone:'<i class="fa-solid fa-lock" aria-hidden="true"></i>'}); return; }
  const bk = { data: S.data, queue: S.queue, dead: S.deadQueue, vistos: S.vistos };
  S.data = tabelasVazias(); S.queue = []; S.deadQueue = []; S.vistos = { uid: null, t: {} };
  saveQueue(); saveDead(); saveVistos(); saveLocal();
  const ok = await pullAll(true);
  if (ok === false) { S.data = bk.data; S.queue = bk.queue; S.deadQueue = bk.dead; S.vistos = bk.vistos; saveQueue(); saveDead(); saveVistos(); saveLocal(); toast('Não consegui baixar da nuvem agora; nada foi descartado.', {icone:'<i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>'}); return; }
  render(); toast('Aparelho alinhado com a nuvem.', {icone:'<i class="fa-solid fa-circle-check" aria-hidden="true"></i>'});
}));
act('cfg-pull', () => confirmBox('Recarregar tudo da nuvem? Alterações locais já sincronizadas são mantidas; pendências na fila são preservadas.', async () => {
  if (!usuarioAutenticado()) { toast('Entre com Google para recarregar da nuvem.', {icone:'<i class="fa-solid fa-lock" aria-hidden="true"></i>'}); return; }
  try { const ok = await pullAll(); if (ok) render(); else toast('Há pendências na fila — envie antes (Saúde do Sistema).', {icone:'<i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>'}); }
  catch (e) { toast(e.msg || String(e), {icone:'<i class="fa-solid fa-xmark" aria-hidden="true"></i>'}); }
}));
act('cfg-rebuild', () => confirmBox('Reconstruir do banco? Isto APAGA o estado local deste dispositivo (fila + cache) e relê tudo da sua conta no Supabase, consolidando duplicatas. Use quando algo ficar inconsistente. Seus dados na nuvem são preservados.', async () => {
  try {
    const limpos = await reconstruirDoBanco();
    toast(limpos ? ('Reconstruído ' + limpos + ' duplicata(s) consolidada(s).') : 'Reconstruído do banco', {icone:'<i class="fa-solid fa-screwdriver-wrench" aria-hidden="true"></i>', ms:5000});
  } catch (e) { toast('Falha ao reconstruir: ' + (e.msg || String(e)), {icone:'<i class="fa-solid fa-xmark" aria-hidden="true"></i>'}); }
}, {sim:'Reconstruir'}));

/* ============ BUGS E SUGESTÕES (coleta + export CSV) ============ */
const FEEDBACK_STATUS = {
  aberto:       { l:'aberto',       c:'var(--warn)' },
  em_progresso: { l:'em progresso', c:'var(--p3)' },
  implementado: { l:'implementado', c:'var(--ok)' },
  descartado:   { l:'descartado',   c:'var(--txt2)' }
};
const FEEDBACK_STATUS_ORD = ['aberto','em_progresso','implementado','descartado'];
const statusFeedback = v => FEEDBACK_STATUS[v] ? v : 'aberto';
function setStatusFeedback(id, novo) { dbPatch('feedback', id, { status: novo, implementado_em: novo === 'implementado' ? nowISO() : null }); }
const FEEDBACK_TIPOS = [{v:'bug', t:'🐞 Bug'}, {v:'sugestao', t:'💡 Sugestão'}];
// telas para o assunto: "Geral" + as telas do menu (mesma fonte da navegação)
const telasFeedback = () => [{v:'geral', t:'🧭 Geral'}].concat((typeof MENU !== 'undefined' ? MENU : []).map(([r, em, l]) => ({ v:r, t:l })));
const tipoLabel = v => (FEEDBACK_TIPOS.find(o => o.v === v) || {}).t || '🐞 Bug';
const telaLabel = v => (telasFeedback().find(o => o.v === v) || {}).t || (v || '🧭 Geral');
function baixarArquivo(nome, conteudo, mime) {
  const blob = new Blob([conteudo], { type: mime });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
act('feedback-open', () => editModal({
  titulo:'Registrar bug ou sugestão',
  salvar:'Registrar',
  fields:[
    {k:'titulo', l:'Título', req:1, foco:1, ph:'Resumo curto'},
    {k:'tipo', t:'seg', l:'Tipo', def:'bug', opts: FEEDBACK_TIPOS},
    {k:'assunto', t:'sel', l:'Tela / assunto', def:'geral', opts: telasFeedback()},
    {k:'problema', t:'ta', l:'(i) Qual é o problema?', rows:3, ph:'O que está errado, confuso ou faltando'},
    {k:'solucao', t:'ta', l:'(ii) Qual solução você sugere?', rows:3, ph:'Como deveria funcionar'}
  ],
  onSave: v => { dbUpsert('feedback', { titulo:v.titulo, tipo:v.tipo||'bug', assunto:v.assunto||'geral', problema:v.problema||'', solucao:v.solucao||'', status:'aberto' });
    toast('Registrado Obrigado!', {icone:'<i class="fa-solid fa-bug" aria-hidden="true"></i>'}); render(); }
}));
function feedbackCardHTML() {
  const todos = ordenar(T('feedback'), f => Number(f.numero) || 0, true); // maior número (mais recente) primeiro
  const filtro = window._fbFiltro || 'pendentes';
  const pend = f => f.status === 'aberto' || f.status === 'em_progresso';
  const mostra = filtro === 'pendentes' ? todos.filter(pend) : filtro === 'todos' ? todos : todos.filter(f => statusFeedback(f.status) === filtro);
  const resolvidos = todos.filter(f => !pend(f));
  const corTipo = f => f.tipo === 'sugestao' ? 'var(--p3)' : 'var(--err)';
  const linha = f => {
    const st = FEEDBACK_STATUS[statusFeedback(f.status)];
    return '<div class="item" style="align-items:flex-start">'
      + '<div class="grow"><div class="ttl"><span class="muted">#'+(f.numero != null ? f.numero : '?')+'</span> '+esc(f.titulo)+'</div>'
      + '<div class="row wrap" style="gap:5px;margin:3px 0 2px">'
      + '<span class="tag" style="background:'+corTipo(f)+'22;color:'+corTipo(f)+'">'+esc(tipoLabel(f.tipo))+'</span>'
      + '<span class="tag" style="background:var(--elev);color:var(--txt2)">'+esc(telaLabel(f.assunto))+'</span>'
      + '<span class="tag" style="background:'+st.c+'22;color:'+st.c+'">'+st.l+'</span>'
      + (f.implementado_em ? '<span class="tag" style="background:var(--ok-soft);color:var(--ok)"><i class="fa-solid fa-check" aria-hidden="true"></i> '+esc(fmtDataHoraBR(f.implementado_em))+'</span>' : '')
      + '</div>'
      + (f.problema ? '<div class="sub"><b>Problema:</b> '+esc(f.problema)+'</div>' : '')
      + (f.solucao ? '<div class="sub"><b>Sugestão:</b> '+esc(f.solucao)+'</div>' : '')
      + '<div class="row wrap" style="margin-top:6px;gap:4px;align-items:center">'
      + FEEDBACK_STATUS_ORD.map(s => '<span class="chip mini'+(statusFeedback(f.status)===s?' sel':'')+'" data-act="feedback-status" data-id="'+f.id+'" data-s="'+s+'">'+FEEDBACK_STATUS[s].l+'</span>').join('')
      + '<span class="sp"></span><button class="btn small danger" data-act="feedback-del" data-id="'+f.id+'"><i class="fa-solid fa-trash" aria-hidden="true"></i></button>'
      + '</div></div></div>';
  };
  const filtroOpts = [['pendentes','Pendentes'],['todos','Todos'],['aberto','Aberto'],['em_progresso','Em progresso'],['implementado','Implementado'],['descartado','Descartado']];
  return '<div class="card"><div class="card-h"><div class="h2"><i class="fa-solid fa-bug" aria-hidden="true"></i> Bugs e sugestões</div>'
    + '<select class="select" data-chg="feedback-filtro" style="max-width:170px">'+filtroOpts.map(([v,l]) => '<option value="'+v+'"'+(v===filtro?' selected':'')+'>'+l+'</option>').join('')+'</select></div>'
    + '<div class="row wrap" style="gap:6px;margin-bottom:8px"><input class="input" id="fb-lote" placeholder="nº já resolvidos (ex.: 1, 3, 5)" style="flex:1;min-width:150px"><button class="btn small primary" data-act="feedback-lote"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> Marcar como implementados</button></div>'
    + '<div class="row wrap" style="gap:6px;margin-bottom:10px"><span class="tiny muted" style="align-self:center">Exportar:</span>'
    + '<button class="btn small" data-act="feedback-export" data-fmt="csv" data-escopo="pend">CSV pendentes</button>'
    + '<button class="btn small" data-act="feedback-export" data-fmt="csv" data-escopo="all">CSV tudo</button>'
    + '<button class="btn small" data-act="feedback-export" data-fmt="json" data-escopo="pend">JSON pendentes</button>'
    + '<button class="btn small" data-act="feedback-export" data-fmt="json" data-escopo="all">JSON tudo</button></div>'
    + (mostra.length ? '<div class="list">'+mostra.map(linha).join('')+'</div>' : '<div class="empty"><span class="em"><i class="fa-solid fa-bug" aria-hidden="true"></i></span>Nada neste filtro.</div>')
    + (filtro === 'pendentes' && resolvidos.length ? '<details class="help" style="margin-top:8px"><summary>Implementados / descartados ('+resolvidos.length+')</summary><div class="list">'+resolvidos.map(linha).join('')+'</div></details>' : '')
    + '</div>';
}
act('feedback-filtro', el => { window._fbFiltro = el.value; render(); });
act('feedback-status', el => { setStatusFeedback(el.dataset.id, el.dataset.s); render(); });
act('feedback-del', el => confirmBox('Excluir este registro de bug/sugestão?', () => { dbDelete('feedback', el.dataset.id); render(); toast('Removido.', {icone:'<i class="fa-solid fa-trash" aria-hidden="true"></i>'}); }, {perigo:1, sim:'Excluir'}));
act('feedback-lote', () => {
  const inp = $('#fb-lote'); const nums = ((inp && inp.value) || '').match(/\d+/g) || [];
  if (!nums.length) { toast('Cole os números (ex.: 1, 3, 5).', {icone:'<i class="fa-solid fa-pen-nib" aria-hidden="true"></i>'}); return; }
  const alvo = new Set(nums.map(Number)); let n = 0;
  for (const f of T('feedback')) if (alvo.has(Number(f.numero)) && f.status !== 'implementado') { setStatusFeedback(f.id, 'implementado'); n++; }
  render();
  toast(n ? (n + ' item(ns) marcados como implementados') : 'Nenhum nº correspondente (já sincronizou para ter número?).', {icone: n ? '<i class="fa-solid fa-circle-check" aria-hidden="true"></i>' : '<i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>', ms:5000});
});
act('feedback-export', el => {
  const fmt = el.dataset.fmt, escopo = el.dataset.escopo;
  let itens = ordenar(T('feedback'), f => Number(f.numero) || 0, false); // por número crescente
  if (escopo === 'pend') itens = itens.filter(f => f.status === 'aberto' || f.status === 'em_progresso');
  if (!itens.length) { toast('Nada para exportar neste escopo.', {icone:'<i class="fa-solid fa-inbox" aria-hidden="true"></i>'}); return; }
  const nome = 'lifeos-feedback-' + (escopo === 'pend' ? 'pendentes-' : '') + hoje();
  if (fmt === 'json') {
    const dados = itens.map(f => ({ numero:f.numero, titulo:f.titulo, tipo:f.tipo, assunto:f.assunto, problema:f.problema, solucao:f.solucao, status:f.status, criado_em:f.criado_em, implementado_em:f.implementado_em || null }));
    baixarArquivo(nome + '.json', JSON.stringify(dados, null, 2), 'application/json');
  } else {
    const cel = s => '"' + String(s == null ? '' : s).replace(/"/g, '""') + '"';
    const cols = [['numero','#'],['titulo','Título'],['tipo','Tipo'],['assunto','Tela/Assunto'],['problema','Problema'],['solucao','Sugestão'],['status','Status'],['criado_em','Criado em'],['implementado_em','Implementado em']];
    const val = (f, k) => (k === 'criado_em' || k === 'implementado_em') ? (f[k] ? fmtDataHoraBR(f[k]) : '')
      : k === 'tipo' ? tipoLabel(f.tipo) : k === 'assunto' ? telaLabel(f.assunto) : f[k];
    const csv = '﻿' + cols.map(c => cel(c[1])).join(';') + '\r\n' + itens.map(f => cols.map(c => cel(val(f, c[0]))).join(';')).join('\r\n');
    baixarArquivo(nome + '.csv', csv, 'text/csv;charset=utf-8');
  }
  toast('Exportado (' + itens.length + ' item(ns))', {icone:'<i class="fa-solid fa-file-lines" aria-hidden="true"></i>'});
});
act('pin-set', () => {
  modal('<div class="bx-h"><div class="h2">Definir PIN</div></div>'
    + '<div class="field"><label>PIN (4–6 dígitos)</label><input class="input" id="pin-novo" inputmode="numeric" maxlength="6" autofocus style="text-align:center;font-size:20px;letter-spacing:6px"></div>'
    + '<div class="bx-foot"><button class="btn ghost" data-act="m-close">Cancelar</button><button class="btn primary" data-act="pin-save">Salvar</button></div>');
});
act('pin-save', async () => {
  const p = $('#pin-novo').value.trim();
  if (!/^\d{4,6}$/.test(p)) { toast('PIN deve ter de 4 a 6 dígitos.', {icone:'<i class="fa-solid fa-lock" aria-hidden="true"></i>'}); return; }
  FLAGS.pinHash = await hashPin(p); FLAGS.pinLen = p.length; saveFlags();
  closeModal(); render(); toast('PIN definido', {icone:'<i class="fa-solid fa-lock" aria-hidden="true"></i>'});
});
act('pin-rm', () => confirmBox('Remover o PIN deste dispositivo?', () => { delete FLAGS.pinHash; delete FLAGS.pinLen; saveFlags(); render(); toast('PIN removido.', {icone:'<i class="fa-solid fa-lock-open" aria-hidden="true"></i>'}); }));

/* áreas / etiquetas CRUD */
const areaFields = [
  {k:'nome', l:'Nome', req:1, foco:1},
  {k:'icone', l:'Ícone (emoji)', meia:1, def:'📌'},
  {k:'ordem', t:'num', l:'Ordem', meia:1, def:0},
  {k:'cor', t:'cor', l:'Cor'}
];
act('area-add', () => editModal({ titulo:'Nova área', fields:areaFields, onSave: v => { dbUpsert('areas', v); render(); } }));
act('area-edit', el => {
  const a = byId('areas', el.dataset.id);
  editModal({ titulo:'Editar área', fields:areaFields, vals:a,
    onSave: v => { dbPatch('areas', a.id, v); render(); },
    onDelete: () => { const bkp = {...a}; dbDelete('areas', a.id); render();
      toast('Área excluída.', { undo: () => { dbUpsert('areas', bkp); render(); } }); } });
});
const etqFields = [ {k:'nome', l:'Nome (sem espaços)', req:1, foco:1}, {k:'cor', t:'cor', l:'Cor'} ];
function criarOuAtualizarEtiqueta(nomeRaw, cor) {
  const nome = String(nomeRaw || '').replace(/\s+/g, '-').toLowerCase();
  if (!nome) { toast('Dê um nome à etiqueta.', { icone:'<i class="fa-solid fa-pen-nib" aria-hidden="true"></i>' }); return null; }
  const existente = T('etiquetas').find(e => norm(e.nome) === norm(nome));
  if (existente) { if (cor && cor !== existente.cor) dbPatch('etiquetas', existente.id, { cor }); return existente; }
  return dbUpsert('etiquetas', { nome, cor: cor || '#9AA0B0' });
}
act('etq-add', () => editModal({ titulo:'Nova etiqueta', fields:etqFields, onSave: v => { if (criarOuAtualizarEtiqueta(v.nome, v.cor)) { toast('Etiqueta salva', {icone:'<i class="fa-solid fa-tag" aria-hidden="true"></i>'}); render(); } } }));
act('etq-edit', el => {
  const t = byId('etiquetas', el.dataset.id);
  editModal({ titulo:'Editar etiqueta', fields:etqFields, vals:t,
    onSave: v => { v.nome = v.nome.replace(/\s+/g,'-').toLowerCase(); dbPatch('etiquetas', t.id, v); render(); },
    onDelete: () => { const bkp = {...t}; dbDelete('etiquetas', t.id); render();
      toast('Etiqueta excluída.', { undo: () => { dbUpsert('etiquetas', bkp); render(); } }); } });
});

/* export / import / apagar */
act('exportar', () => {
  const blob = new Blob([JSON.stringify({ app:'lifeos', versao:'4.1', exportado_em: nowISO(), dados: S.data }, null, 1)], { type:'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'lifeos-backup-' + hoje() + '.json';
  a.click(); URL.revokeObjectURL(a.href);
  FLAGS.ultimoExport = nowISO(); saveFlags();
  toast('Backup exportado', {icone:'<i class="fa-solid fa-floppy-disk" aria-hidden="true"></i>'});
});
act('importar', () => {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = () => {
    const f = inp.files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const j = JSON.parse(rd.result);
        if (!j || !j.dados) throw new Error('formato');
        confirmBox('Importar backup de <b>'+esc((j.exportado_em||'').slice(0,10))+'</b>? Os dados atuais deste dispositivo serão <b>substituídos</b>'+(CFG.url?' e enviados ao Supabase':'')+'.',
          async () => {
            for (const t of Object.keys(TABLES)) S.data[t] = Array.isArray(j.dados[t]) ? j.dados[t] : [];
            saveLocal();
            if (CFG.url) { await fullPush(); }
            render(); toast('Backup importado', {icone:'<i class="fa-solid fa-circle-check" aria-hidden="true"></i>'});
          }, {perigo:1, sim:'Importar'});
      } catch (_) { toast('Arquivo inválido — esperado um backup do Life OS.', {icone:'<i class="fa-solid fa-xmark" aria-hidden="true"></i>'}); }
    };
    rd.readAsText(f);
  };
  inp.click();
});
act('apagar-local', () => confirmBox('Apagar TODOS os dados locais deste dispositivo? '+(CFG.url?'Os dados na nuvem (Supabase) permanecem — você pode recarregá-los depois.':'<b>Sem Supabase conectado, isso apaga tudo de verdade.</b>'),
  () => { localStorage.removeItem(LSK.data); localStorage.removeItem(LSK.queue); localStorage.removeItem(LSK.flags); location.reload(); }, {perigo:1, sim:'Apagar tudo'}));

/* ---- boot da etapa 2 ---- */
loadLocal();
BootHooks.push(() => {
  showLock();
  if (!FLAGS.onboarded) {
    FLAGS.onboarded = true;
    saveFlags();
  }
  sincronizarNuvemInicial(true).catch(e => { S.syncErr = e.msg || String(e); atualizarSyncUI(); });
  const sincSePrecisar = (minSeg) => { if (!document.hidden && (!S.lastPull || Date.now() - new Date(S.lastPull).getTime() > minSeg * 1000)) sincronizarNuvemInicial(true).catch(() => {}); };
  setInterval(() => sincSePrecisar(25), 30000);                                  // aberto e visível: a cada 30 s
  ['visibilitychange', 'focus', 'pageshow'].forEach(ev => (ev === 'focus' || ev === 'pageshow' ? window : document).addEventListener(ev, () => sincSePrecisar(15)));
});
/* ════════════════ ETAPA 3 — TAREFAS (Todoist completo) ════════════════ */
function addCSS(css) { const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }
/* minmax(0,…) nas colunas: sem isso a trilha do grid não encolhe abaixo da largura
   intrínseca do conteúdo (a régua de chips), e a tela inteira de Tarefas ficava
   ~200px mais larga que o celular. */
addCSS('.tar-grid{display:grid;grid-template-columns:235px minmax(0,1fr);gap:18px;align-items:start}'
 + '.tar-grid>*{min-width:0}'
 + '@media(max-width:899px){.tar-grid{grid-template-columns:minmax(0,1fr)}.tar-aside{display:none}}'
 + '.tar-aside .navit{padding:7px 10px;font-size:13.5px}'
 + '.tar-vistas{display:none}@media(max-width:899px){.tar-vistas{display:flex;gap:7px;overflow-x:auto;padding:2px 0 10px;-webkit-overflow-scrolling:touch}}'
 + '.sec-head{display:flex;align-items:center;gap:8px;padding:10px 4px 4px;font-weight:700;font-size:13px;color:var(--txt2)}'
 + '.day-head{font-weight:700;font-size:13px;color:var(--txt2);padding:12px 4px 2px;text-transform:capitalize}');

/* ---- Parser de linguagem natural pt-BR (regra 19) ---- */
const DOW_NOMES = { domingo:0, segunda:1, terca:2, 'terça':2, quarta:3, quinta:4, sexta:5, sabado:6, 'sábado':6 };
function proxDow(dow, aPartir) { // inclui o próprio dia
  let d = aPartir || hoje();
  for (let i = 0; i < 8; i++) { if (pDate(d).getDay() === dow) return d; d = addDias(d, 1); }
  return d;
}
/* ---- >meta ----
   É comando só quando o ">" abre uma palavra (começo do texto ou depois de espaço) e vem colado a ela:
   "a > b", "->" e "5>3" continuam sendo texto. Vale o nome inteiro (é o que a sugestão escreve) ou um pedaço
   sem espaço; pedaço de uma letra ou que começa com número ("TV >50") não é adivinhado. */
const nlChave = t => norm(t).replace(/\s+/g, ' ').trim();
const nlPalavras = t => norm(t).split(/[^\p{L}\d]+/u).filter(Boolean);
function nlAcharMeta(s, escolhas) { // {ini, fim, raw, frag, metas}: 1 meta = achou, várias = ambíguo, nenhuma = não achou
  const ms = T('metas').filter(metaAtiva); let ambiguo = null, nada = null;
  for (const m of s.matchAll(/(^|\s)>(?=\S)/g)) {
    const ini = m.index + m[1].length, resto = s.slice(ini + 1);
    let r = null;
    for (const f of [...resto.matchAll(/\S(?=\s|$)/g)].map(x => x.index + 1).slice(0, 40).reverse()) { // nome inteiro, do maior para o menor
      const txt = resto.slice(0, f), chaves = [nlChave(txt), nlChave(txt.replace(/[.,;:!?]+$/, ''))];
      const metas = ms.filter(x => chaves.includes(nlChave(x.nome)));
      if (metas.length) { r = { fim: ini + 1 + f, frag: txt, metas }; break; }
    }
    if (!r) {
      const w = resto.match(/^\p{L}[\p{L}\p{M}\d_-]+/u); if (!w) continue;
      const ps = nlPalavras(w[0]);
      r = { fim: ini + 1 + w[0].length, frag: w[0], metas: ms.filter(x => { const ns = nlPalavras(x.nome); return ps.every(a => ns.some(b => b.startsWith(a))); }) };
    }
    if (r.metas.length > 1 && escolhas) { const e = r.metas.find(x => x.id === escolhas[nlChave(x.nome)] && nlChave(x.nome) === nlChave(r.frag)); if (e) r.metas = [e]; }
    r.ini = ini; r.raw = s.slice(ini, r.fim);
    if (r.metas.length === 1) return r;
    if (r.metas.length) ambiguo = ambiguo || r; else nada = nada || r;
  }
  return ambiguo || nada;
}
const dataExiste = iso => { const [a, m, d] = iso.split('-').map(Number); return m >= 1 && m <= 12 && d >= 1 && d <= new Date(a, m, 0).getDate(); };
/* fração antes de medida ("1/2 kg", "3/4 de xícara") não é data */
const NL_MEDIDA = /^\s+(?:de\s+)?(?:kg|quilos?|mg|g|gramas?|ml|l|litros?|cm|km|metros?|x[íi]caras?|colher(?:es)?|copos?|d[úu]zias?|horas?)(?![\p{L}\d])/iu;
/* escolhas: { nome da meta: id } já escolhidos na lista de sugestões (duas metas podem ter o mesmo nome) */
function parseNL(txt, escolhas) {
  let s = ' ' + String(txt || '') + ' ';
  const toks = [];
  // fn devolve false quando o trecho não vale (hora 25:00, dia 31/02): ele fica no título e a busca segue
  const eat = (re, fn) => {
    for (const m of s.matchAll(new RegExp(re.source, re.flags + 'g'))) if (fn(m) !== false) { s = s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length); return true; }
    return false;
  };
  const out = { titulo:'', vencimento:null, hora:null, recorrencia:null, prioridade:4, projeto_id:null, projetoDesconhecido:null, estimativa_min:null, etiquetas:[], etiquetasNovas:[], links:[], tokens:toks,
    meta_id:null, metasPossiveis:null, metaDesconhecida:null, missao:false };
  const h0 = spHoje();
  // URL → vai para o campo de link da tarefa e some do título (antes de #/@ p/ não comer partes da url)
  eat(/\bhttps?:\/\/[^\s]+/i, m => { const u = m[0]; out.links.push({ titulo: u, url: u }); toks.push({tipo:'link', label:'link', raw:u}); });
  // >meta antes do resto: o nome da meta pode ter "amanhã", "p1" ou "#" dentro
  const mt = nlAcharMeta(s, escolhas);
  if (mt && mt.metas.length) {
    s = s.slice(0, mt.ini) + ' ' + s.slice(mt.fim);
    if (mt.metas.length === 1) { out.meta_id = mt.metas[0].id; toks.push({tipo:'meta', label:mt.metas[0].nome, raw:mt.raw}); }
    else { out.metasPossiveis = { frag: mt.frag, ids: mt.metas.map(x => x.id) }; toks.push({tipo:'meta', label:mt.frag+': qual das '+mt.metas.length+' metas?', raw:mt.raw}); }
  }
  // !missao — a tarefa vira a missão de hoje
  eat(/\s!miss(?:ã|a\u0303?)o(?![\p{L}\d_])/iu, m => { out.missao = true; toks.push({tipo:'missao', label:'Missão de hoje', raw:m[0].trim()}); });
  // #projeto — só VINCULA a projeto existente (criar projeto é só pelo formulário, com área obrigatória)
  // # e @ só no início ou depois de espaço: "joao@contas.com" é texto
  eat(/\s#([\p{L}\d_-]+)/u, m => {
    const nome = m[1];
    const p = T('projetos').find(x => norm(x.nome).startsWith(norm(nome)));
    if (p) { out.projeto_id = p.id; toks.push({tipo:'proj', label:p.nome, raw:m[0].trim()}); }
    else { out.projetoDesconhecido = nome; toks.push({tipo:'proj', label:nome+': projeto novo, criar?', raw:m[0].trim()}); }
  });
  // @etiquetas (várias)
  for (let g = 0; g < 5; g++) {
    if (!eat(/\s@([\p{L}\d_-]+)/u, m => {
      const nome = m[1].toLowerCase();
      const e = T('etiquetas').find(x => norm(x.nome) === norm(nome));
      if (e) { out.etiquetas.push(e.nome); toks.push({tipo:'tag', label:'@ '+e.nome, raw:m[0].trim()}); }
      else { out.etiquetasNovas.push(nome); out.etiquetas.push(nome); toks.push({tipo:'tag', label:'@ '+nome+' (nova)', raw:m[0].trim()}); }
    })) break;
  }
  // prioridade
  eat(/\bp([1-4])\b/i, m => { out.prioridade = Number(m[1]); toks.push({tipo:'pri', label:'P'+m[1], raw:m[0]}); });
  // duração estimada (QUANTO TEMPO leva): d5, d15, d30, d60, d90… (minutos) — distinto de 9h/14h (QUANDO ocorre)
  eat(/\bd(\d{1,3})\b/i, m => { out.estimativa_min = Number(m[1]); toks.push({tipo:'dur', label:fmtMin(Number(m[1])), raw:m[0]}); });
  // recorrências (antes das datas)
  const dowAlt = '(?:segunda|ter[cç]a|quarta|quinta|sexta|s[áa]bado|domingo)(?:-feira)?';
  { const r = recParseTexto(s); if (r && !(r.rec.dia < 1 || r.rec.dia > 31)) { // "toda terça", "dia sim dia não", "último dia útil", "a cada 2 semanas"…
      const i = s.indexOf(r.raw); if (i >= 0) s = s.slice(0, i) + ' ' + s.slice(i + r.raw.length);
      out.recorrencia = r.rec; toks.push({tipo:'rec', label:'Repete: ' + recLabel(r.rec), raw:r.raw}); } }
  eat(/\btodo dia (\d{1,2})\b/i, m => { if (m[1] < 1 || m[1] > 31) return false; out.recorrencia = {tipo:'mensal', dia:Number(m[1])}; toks.push({tipo:'rec', label:'todo dia '+m[1], raw:m[0]}); });
  if (!out.recorrencia) eat(/\ba cada (\d{1,3}) dias?\b/i, m => { out.recorrencia = {tipo:'intervalo', intervalo:Number(m[1])}; toks.push({tipo:'rec', label:'a cada '+m[1]+' dias', raw:m[0]}); });
  if (!out.recorrencia) eat(/\b(todo dia|todos os dias|diariamente)\b/i, () => { out.recorrencia = {tipo:'diaria'}; toks.push({tipo:'rec', label:'todo dia', raw:''}); });
  if (!out.recorrencia) eat(new RegExp('\\btodas?\\s+(?:as\\s+)?((?:'+dowAlt+'(?:\\s*(?:,|e)\\s*)?)+)','iu'), m => recSemanal(m));
  if (!out.recorrencia) eat(new RegExp('\\btodos?\\s+(?:os\\s+)?((?:'+dowAlt+'(?:\\s*(?:,|e)\\s*)?)+)','iu'), m => recSemanal(m));
  function recSemanal(m) {
    const dias = [...m[1].matchAll(new RegExp(dowAlt,'giu'))].map(x => DOW_NOMES[norm(x[0]).replace('-feira','')]).filter(d => d !== undefined);
    if (dias.length) { out.recorrencia = {tipo:'semanal', dias:[...new Set(dias)].sort()}; toks.push({tipo:'rec', label:dias.map(d => DIAS_SEM[d]).join(', '), raw:m[0]}); }
  }
  if (!out.recorrencia) eat(/\b(todo m[eê]s|mensalmente)\b/i, () => { out.recorrencia = {tipo:'mensal'}; toks.push({tipo:'rec', label:'todo mês', raw:''}); });
  if (!out.recorrencia) eat(/\b(toda semana|semanalmente)\b/i, () => { out.recorrencia = {tipo:'semanal'}; toks.push({tipo:'rec', label:'toda semana', raw:''}); });
  // datas
  const setData = (iso, label, raw) => { out.vencimento = iso; toks.push({tipo:'data', label, raw}); };
  // (?![\p{L}\d]) e não \b: para o JS o "ã" não é letra, e "amanhã" com til nunca era reconhecido
  eat(/\bdepois de amanh[ãa](?![\p{L}\d])/iu, m => setData(addDias(h0,2), 'depois de amanhã', m[0])) ||
  eat(/\bamanh[ãa](?![\p{L}\d])/iu, m => setData(addDias(h0,1), 'amanhã', m[0])) ||
  eat(/\bhoje\b/i, m => setData(h0, 'hoje', m[0])) ||
  eat(/\bpr[óo]xima semana\b/i, m => setData(addDias(inicioSemana(h0),8), 'próx. semana', m[0])) ||
  eat(/\bem (\d{1,3}) dias?\b/i, m => setData(addDias(h0, Number(m[1])), 'em '+m[1]+' dias', m[0])) ||
  eat(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\b(?!\/\d)/, m => {
    if (s[m.index - 1] === '/') return false; // pedaço de algo maior, como 2026/12/10
    if (!m[3] && /^[123]\/[234]$/.test(m[0]) && Number(m[1]) < Number(m[2]) && NL_MEDIDA.test(s.slice(m.index + m[0].length))) return false; // "1/2 kg"
    let y = m[3] ? (m[3].length === 2 ? 2000+Number(m[3]) : Number(m[3])) : anoDe(h0);
    const iso = a => a + '-' + pad2(m[2]) + '-' + pad2(m[1]);
    if (!m[3] && iso(y) < h0) y++;
    if (!dataExiste(iso(y))) return false;
    setData(iso(y), fmtDataCurta(iso(y)) + (m[3]?'/'+y:''), m[0]);
  }) ||
  eat(/\bdia (\d{1,2})\b(?![\/:]\d)/i, m => {
    const dia = Number(m[1]), d = pDate(h0); if (dia < 1 || dia > 31) return false;
    let iso, i = 0; // o próximo mês que tem esse dia: "dia 31" em fevereiro é 31 de março
    do { const p = new Date(d.getFullYear(), d.getMonth() + i++, 1); iso = p.getFullYear()+'-'+pad2(p.getMonth()+1)+'-'+pad2(dia); } while (iso < h0 || !dataExiste(iso));
    setData(iso, 'dia '+dia, m[0]);
  }) ||
  eat(new RegExp('\\b(?:pr[óo]xima\\s+)?('+dowAlt+')\\b','iu'), m => {
    const dow = DOW_NOMES[norm(m[1]).replace('-feira','')];
    if (dow !== undefined) setData(proxDow(dow), DIAS_SEM_FULL[dow], m[0]);
  });
  // hora
  const setHora = m => { const h = Number(m[2]), mi = Number(m[3] || m[4] || 0); if (h > 23 || mi > 59 || s[m.index - 1] === ':') return false;
    const inteiro = m[0].trim(), raw = String(txt).includes(inteiro) ? inteiro : inteiro.replace(/^[àa]s\s+/i, '');
    out.hora = pad2(h)+':'+pad2(mi); toks.push({tipo:'hora', label:out.hora, raw}); };
  // o "às" sai só quando é o da hora lida; sem "h" nem ":", a hora só vale com "às" acentuado ("Levar as 3 caixas" é texto)
  eat(/(\s[àa]s\s+|\b)(\d{1,2})(?::(\d{2})|h(\d{2})?)\b(?!:\d)/i, setHora) ||
  eat(/(\sàs\s+)(\d{1,2})\b(?![:\/.,]\d)/i, setHora);
  // completa recorrência sem data explícita: primeira ocorrência = hoje, se hoje já bate com a regra
  if (out.recorrencia) {
    const r = out.recorrencia;
    if (r.tipo === 'semanal' && !(r.dias && r.dias.length)) r.dias = [pDate(out.vencimento || h0).getDay()];
    if (r.tipo === 'mensal' && !r.dia && !r.semana) r.dia = pDate(out.vencimento || h0).getDate();
    if (!out.vencimento) out.vencimento = recPrimeira(r, h0);
  }
  if (out.missao && out.vencimento && out.vencimento !== h0) toks.find(t => t.tipo === 'missao').label = 'Missão: vale só para hoje';
  // meta não encontrada: o texto fica no título (se outra regra não o leu, como em ">hoje")
  if (mt && !mt.metas.length && s.includes(mt.raw)) { out.metaDesconhecida = mt.frag; toks.push({tipo:'meta', label:mt.frag+': meta não encontrada', raw:mt.raw}); }
  out.titulo = s.replace(/\s+/g,' ').trim();
  return out;
}
/* Regras de recorrência: assets/services/recorrencia.js (motor puro, com testes em tests/recorrencia.test.js) */
const proximaData = (rec, apos) => recProxima(rec, apos || hoje());

/* ---- Quick add (registro ≤ 5s) ----
   Cada quick-add é uma INSTÂNCIA isolada (.qa-box) com o contexto embutido.
   Antes os ids eram fixos (#qa-inp/#qa-ac/#qa-toks) e o FAB abre um modal por
   cima de telas que já têm um quick-add: com dois elementos de mesmo id,
   $('#qa-inp') devolvia o PRIMEIRO do documento — o da tela de trás, vazio —
   e a criação era recusada pedindo o título. Nada aqui usa id global. */
function quickAddHTML(ctx) {
  const c = ctx || {};
  return '<div class="qa-box" data-ctx="'+esc(JSON.stringify(c))+'"><form data-sub="qa-sub"><div class="qa-inwrap">'
    + '<input class="input qa-inp" data-inp="qa-parse" autocomplete="off" placeholder="'+esc(c.ph || '+ ex.: Pagar internet hoje 9h d30 #casa @contas >meta !missao')+'">'
    + '<div class="qa-ac" hidden></div></div>'
    + '</form><div class="qa-tokens"></div></div>';
}
const qaBox = el => (el && el.closest) ? el.closest('.qa-box') : null;
const qaInp = box => box && box.querySelector('.qa-inp');
const qaCtx = box => { try { return JSON.parse((box && box.dataset.ctx) || '{}'); } catch (_) { return {}; } };
/* a caixa em uso é a do modal mais recente; sem modal, a da própria tela */
function qaAtiva() { const m = $$('#overlays .qa-box'); return m.length ? m[m.length-1] : $('.qa-box'); }
act('qa-parse', el => {
  const box = qaBox(el); if (!box) return;
  const p = parseNL(el.value, box._metasEsc);
  const cls = {data:'dt', hora:'hr', dur:'dur', rec:'rec', proj:'proj', tag:'tag', pri:'pri', link:'tag', meta:'meta', missao:'meta'};
  const ico = {data:'calendar', hora:'clock', dur:'hourglass-half', rec:'repeat', proj:'folder', tag:'tag', pri:'flag', link:'link', meta:'bullseye', missao:'crosshairs'};
  box.querySelector('.qa-tokens').innerHTML = p.tokens.map(t =>
    '<span class="tok '+(cls[t.tipo]||'')+'"><i class="fa-solid fa-'+(ico[t.tipo]||'circle')+'" aria-hidden="true"></i> <span>'+esc(t.label)+'</span>'+(t.raw?'<button type="button" data-act="qa-tok-rm" data-raw="'+esc(t.raw)+'" aria-label="Remover '+esc(t.label)+'"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>':'')+'</span>').join('');
  acAtualizar(el);
});
act('qa-tok-rm', el => { const inp = qaInp(qaBox(el)); if (!inp) return;
  inp.value = inp.value.replace(el.dataset.raw, ' ').replace(/\s+/g,' '); Actions['qa-parse'](inp); inp.focus(); });
act('qa-sub', el => {
  const box = qaBox(el) || qaAtiva(); const inp = qaInp(box);
  if (!inp) return;
  qaEnviar(box, inp, () => { window._qaRefoco = true; render();
    if (inp.isConnected && inp.closest('#overlays')) { inp.value = ''; Actions['qa-parse'](inp); inp.focus(); } }); // no modal o texto ficava, e um segundo Enter duplicava
});

/* Do texto à tarefa: resolve o que falta (projeto novo, meta ambígua, missão), cria e chama `depois`.
   Só desistir da meta ambígua ou do projeto novo volta ao campo; as perguntas da missão nunca impedem a criação. */
function qaEnviar(box, inp, depois) {
  const p = parseNL(inp.value, box._metasEsc), ctx = qaCtx(box);
  if (!p.titulo) { toast('Escreva o título da tarefa.', {icone:'<i class="fa-solid fa-pen-nib" aria-hidden="true"></i>'}); return; }
  acFechar();
  const criar = () => { criarTarefaParseada(p, ctx); depois(); if (p.irParaMetas) { closeModal(true); nav('metas'); } };
  const missao = () => qaResolverMissao(p, ctx, criar);
  const projeto = () => { if (p.projetoDesconhecido) ofereceCriarProjeto(p, missao); else missao(); };
  if (p.projetoDesconhecido || p.metasPossiveis || p.missao) inp.blur(); // um segundo Enter com a pergunta aberta enviaria de novo
  if (!p.metasPossiveis) { projeto(); return; }
  qaPergunta('Qual meta?', '<p class="muted">“' + esc(p.metasPossiveis.frag) + '” serve para mais de uma meta ativa.</p>' + qaMetasHTML(p.metasPossiveis.ids.map(id => byId('metas', id))),
    [['', 'Voltar'], ['sem', 'Criar sem meta']], v => {
      if (!v) { if (inp.isConnected) inp.focus(); return; }
      if (v !== 'sem') p.meta_id = v;
      projeto();
    });
}
/* modal com botões [valor, texto]; responde uma vez só, e fechar de qualquer jeito vale '' */
function qaPergunta(titulo, corpo, botoes, responder) {
  let feito = false; const fim = v => { if (!feito) { feito = true; responder(v); } };
  modal('<div class="bx-h"><div class="h2">' + titulo + '</div></div><div class="qa-perg">' + corpo + '</div><div class="bx-foot qa-perg-pe">'
    + botoes.map(([v, l], i) => '<button type="button" class="btn' + (i ? (i === botoes.length - 1 && v !== 'sem' ? ' primary' : '') : ' ghost') + '" data-qa="' + v + '">' + l + '</button>').join('') + '</div>',
    { onClose: () => fim(''), onMount: ov => ov.addEventListener('click', e => { const b = e.target.closest('[data-qa]'); if (!b || feito) return;
      feito = true; closeModal(); responder(b.dataset.qa); }) });
}
/* a área e o ano separam metas de mesmo nome */
const metaDetalhe = m => [(areaDe(m.area_id) || {}).nome, MetasCalc.anoDaMeta(m)].filter(Boolean).join(' · ');
const qaMetasHTML = ms => '<div class="qa-metas">' + ms.map(m => '<button type="button" class="btn" data-qa="' + esc(m.id) + '"><i class="fa-solid fa-bullseye" aria-hidden="true"></i><span>' + esc(m.nome) + '<small>' + esc(metaDetalhe(m)) + '</small></span></button>').join('') + '</div>';
const qaMetaDe = (p, ctx) => byId('metas', MetasCalc.metaIdDe({ meta_id: p.meta_id || ctx.meta_id || null, projeto_id: p.projeto_id || ctx.projeto_id || null }, projetoPorId)) || null;
/* !missao: confere data, meta-chave e missão que já existe. Fecha com p.missao = true só se puder virar missão. */
function qaResolverMissao(p, ctx, criar) {
  if (!p.missao) { criar(); return; }
  const h = spHoje(), chave = metasChaveAgora(), sem = aviso => { p.missao = false; p.avisoMissao = aviso; criar(); };
  if (!p.vencimento) p.vencimento = ctx.def_venc || h; // missão sem data é para hoje
  if (p.vencimento !== h) { sem('A missão vale só para hoje: esta tarefa é para ' + relData(p.vencimento) + ' e não virou missão.'); return; }
  if (!chave.length) {
    qaPergunta('Sem meta-chave', '<p class="muted">A missão vem de uma meta-chave, e este trimestre ainda não tem nenhuma. A tarefa será criada sem virar missão.</p>',
      [['', 'Criar e ficar aqui'], ['metas', 'Criar e ir para Metas']], v => { p.irParaMetas = v === 'metas'; sem('Sem meta-chave no trimestre, ela não virou missão.'); });
    return;
  }
  const meta = () => {
    const m = qaMetaDe(p, ctx); if (m && chave.some(x => x.id === m.id)) { criar(); return; }
    qaPergunta('Qual meta-chave?', '<p class="muted">A missão precisa de uma meta-chave. ' + (m ? 'Esta tarefa está na meta <b>' + esc(m.nome) + '</b>, que não é meta-chave; escolher outra troca a meta da tarefa.' : 'Escolha a desta tarefa.') + '</p>' + qaMetasHTML(chave),
      [['', 'Criar sem missão']], v => { if (v) { p.meta_id = v; criar(); } else sem('Ela não virou missão.'); });
  };
  const at = Missao.hoje();
  if (!at || (!at.item && !at.resultado)) { meta(); return; }
  const nome = at.item ? (at.tipo === 'tarefa' ? at.item.titulo : at.item.nome) : 'um item que não está mais na lista';
  qaPergunta('Trocar a missão de hoje?', '<p class="muted">A missão de hoje já é <b>' + esc(nome) + '</b>. A nova seria <b>' + esc(p.titulo) + '</b>.' + (at.resultado ? ' A atual já tem resposta, e trocar apaga esse registro.' : '') + (Missao.voltaAoTrocar() ? ' Trocando, a atual ' + Missao.voltaAoTrocar() + ', como era antes de virar missão.' : '') + '</p>',
    [['', 'Manter a atual'], ...(Missao.voltaAoTrocar() ? [['fica', 'Trocar e deixar as duas para hoje']] : []), ['trocar', 'Trocar a missão']], v => { p.missaoFica = v === 'fica'; if (v) meta(); else sem('A missão de hoje continua a mesma.'); });
}

/* ---- Autocomplete de # (projetos), @ (etiquetas) e > (metas ativas) — Tab/Enter completa, ↑/↓ navega ---- */
function acAtualizar(inp) {
  const box = qaBox(inp); const ac = box && box.querySelector('.qa-ac'); if (!ac) return;
  const pos = inp.selectionStart != null ? inp.selectionStart : inp.value.length;
  const antes = inp.value.slice(0, pos), t = antes.match(/(?:^|\s)([#@][\p{L}\d_-]*)$/u), m = t ? [t[1], t[1][0], t[1].slice(1)] : acFragMeta(antes);
  if (!m) { acFechar(); return; }
  const tipo = m[1], frag = m[2];
  let itens;
  if (tipo === '>') itens = m.itens; else
  if (tipo === '#') itens = ordenar(T('projetos').filter(p => p.status !== 'arquivado' && norm(p.nome).includes(norm(frag))), p => p.nome)
    .slice(0, 6).map(p => ({ valor: p.nome, html: projIconeHTML(p) + ' ' + esc(p.nome) + ' <span class="muted tiny">' + esc((areaDe(p.area_id) || {}).nome || '') + '</span>' }));
  else itens = ordenar(T('etiquetas').filter(e => norm(e.nome).includes(norm(frag))), e => e.nome)
    .slice(0, 6).map(e => ({ valor: e.nome, html: '<span class="dot" style="background:' + (e.cor || '#9AA0B0') + '"></span> @' + esc(e.nome) }));
  if (!itens.length) { acFechar(); return; }
  window._ac = { aberto: true, box, tipo, start: pos - m[0].length, len: m[0].length, itens, idx: 0 };
  acRender();
}
/* ">" e o que veio depois até o cursor. Aceita espaço enquanto o texto ainda couber no nome de alguma meta. */
function acFragMeta(antes) {
  const m = antes.match(/(?:^|\s)(>(?!\s)([^>]*))$/); if (!m) return null;
  const f = norm(m[2]).replace(/\s+/g, ' '), num = /^\d/.test(f);
  const ms = T('metas').filter(metaAtiva);
  if (/\s$/.test(f) && ms.some(x => nlChave(x.nome) === f.trim())) return null; // nome já completo
  const itens = ordenar(ms.filter(x => { const n = nlChave(x.nome); return num ? n.startsWith(f) : n.includes(f); }), x => nlChave(x.nome))
    .slice(0, 6).map(x => ({ valor: x.nome.replace(/\s+/g, ' ').trim(), id: x.id, html: '<i class="fa-solid fa-bullseye" aria-hidden="true"></i> <span class="qa-ac-n">' + esc(x.nome) + '</span> <span class="muted tiny">' + esc(metaDetalhe(x)) + '</span>' }));
  return Object.assign([m[1], '>', m[2]], { itens });
}
function acRender() {
  const st = window._ac; if (!st || !st.aberto) return;
  const ac = st.box && st.box.querySelector('.qa-ac'); if (!ac) return;
  ac.innerHTML = st.itens.map((it, i) => '<div class="qa-ac-item' + (i === st.idx ? ' on' : '') + '" data-act="qa-ac-pick" data-i="' + i + '">' + it.html + '</div>').join('');
  ac.hidden = false;
}
function acFechar() {
  const st = window._ac;
  const ac = st && st.box ? st.box.querySelector('.qa-ac') : null;
  if (ac) { ac.hidden = true; ac.innerHTML = ''; }
  else $$('.qa-ac').forEach(a => { a.hidden = true; a.innerHTML = ''; });
  if (st) st.aberto = false;
}
function acCompletar(inp, i) {
  const st = window._ac; if (!st || !st.aberto) return false;
  const it = st.itens[i == null ? st.idx : i]; if (!it) return false;
  if (it.id) st.box._metasEsc = { ...st.box._metasEsc, [nlChave(it.valor)]: it.id };
  const v = inp.value;
  inp.value = v.slice(0, st.start) + st.tipo + it.valor + ' ' + v.slice(st.start + st.len);
  const caret = st.start + st.tipo.length + it.valor.length + 1;
  acFechar();
  try { inp.setSelectionRange(caret, caret); } catch (_) {}
  Actions['qa-parse'](inp); inp.focus();
  return true;
}
act('qa-ac-pick', el => acCompletar(qaInp(qaBox(el)), Number(el.dataset.i)));
const ehQaInp = t => !!(t && t.classList && t.classList.contains('qa-inp'));
document.addEventListener('keydown', e => {
  if (!ehQaInp(e.target)) return;
  const st = window._ac; if (!st || !st.aberto) return;
  if (e.key === 'ArrowDown') { e.preventDefault(); st.idx = (st.idx + 1) % st.itens.length; acRender(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); st.idx = (st.idx - 1 + st.itens.length) % st.itens.length; acRender(); }
  else if (e.key === 'Tab' || e.key === 'Enter') { if (acCompletar(e.target)) { e.preventDefault(); e.stopPropagation(); } }
  else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); acFechar(); }
}, true);
document.addEventListener('click', e => { if (window._ac && window._ac.aberto && !e.target.closest('.qa-ac') && !ehQaInp(e.target)) acFechar(); });
function ofereceCriarProjeto(p, depois) {
  const nome = p.projetoDesconhecido;
  modal('<div class="bx-h"><div class="h2">Projeto não existe</div></div>'
    + '<p class="muted">O projeto <b>' + esc(nome) + '</b> não existe. O que deseja fazer?</p>'
    + '<div class="bx-foot" style="flex-wrap:wrap;gap:8px">'
    + '<button class="btn ghost" data-act="m-close">Cancelar</button>'
    + '<button class="btn" data-act="qa-semproj">Criar sem projeto</button>'
    + '<button class="btn primary" data-act="qa-criaproj">Criar projeto</button></div>');
  Actions['qa-semproj'] = () => { closeModal(); p.projeto_id = null; p.projetoDesconhecido = null; depois(); };
  Actions['qa-criaproj'] = () => { closeModal();
    projModal({ titulo:'Novo projeto', vals:{ nome: ucfirst(nome), icone:'<i class="fa-solid fa-folder" aria-hidden="true"></i>', status:'ativo' },
      onSave: v => { const np = dbUpsert('projetos', v); p.projeto_id = np.id; p.projetoDesconhecido = null; depois(); } });
  };
}
function criarTarefaParseada(p, ctx) {
  for (const en of p.etiquetasNovas) criarOuAtualizarEtiqueta(en, '#9AA0B0');
  const projeto_id = p.projeto_id || ctx.projeto_id || null;
  const proj = byId('projetos', projeto_id);
  // Etapa E: com o dia já planejado, a tarefa entra no bloco ATIVO agora (que inclua o projeto),
  // senão no PRÓXIMO bloco a começar. ctx.bloco_id força (ex.: criada dentro de um bloco).
  const bloco_id = ctx.bloco_id !== undefined ? ctx.bloco_id : blocoParaTarefaNova({ projeto_id });
  const meta_id = p.meta_id || ctx.meta_id || null, metaEsc = byId('metas', p.meta_id);
  const t = dbUpsert('tarefas', {
    titulo: p.titulo, descricao: null,
    area_id: proj ? proj.area_id : (ctx.area_id || (metaEsc && metaEsc.area_id) || null), // do projeto escolhido; sem ele, da tela ou da meta
    projeto_id, secao_id: p.projeto_id ? null : (ctx.secao_id || null),
    vencimento: p.vencimento || ctx.def_venc || null,
    hora: p.hora, prioridade: p.prioridade,
    estimativa_min: (p.estimativa_min != null ? p.estimativa_min : 5), // toda tarefa tem duração; padrão 5min
    recorrencia: p.recorrencia, subtarefas: [], etiquetas: p.etiquetas,
    comentarios: [], links: p.links || [], ordem: Date.now() % 100000, origem: ctx.origem || null,
    abandonada: false, concluida: false, concluida_em: null, bloco_id: bloco_id || null,
    // só grava a meta quando ela não vem do projeto: a do projeto é lida, nunca copiada
    meta_id: meta_id && MetasCalc.metaIdDe({ projeto_id }, projetoPorId) !== meta_id ? meta_id : null
  });
  const volta = p.missao ? Missao.definir('tarefa', t.id, {fica: p.missaoFica}) : null; // null: a meta deixou de ser meta-chave no meio do caminho
  const avisos = [p.metaDesconhecida ? 'Nenhuma meta ativa com “' + esc(p.metaDesconhecida) + '”: ficou sem essa ligação, e o texto continua no título.' : '',
    p.missao && !volta ? 'Ela não virou missão: a meta não é meta-chave deste trimestre.' : p.avisoMissao || ''].filter(Boolean);
  toast((volta ? 'Tarefa criada como missão de hoje' : 'Tarefa criada') + (avisos.length ? '. ' + avisos.join(' ') : ''), {
    icone: '<i class="fa-solid fa-' + (volta ? 'crosshairs' : 'circle-check') + '" aria-hidden="true"></i>', ms: avisos.length ? 8000 : undefined,
    undo: () => { if (volta && Missao.ehMissao(t)) volta(); dbDelete('tarefas', t.id); render(); }});
  return t;
}

/* ---- item de tarefa ---- */
const ETQ_PALETA = ['#3DDC97', '#5CC8FC', '#FB923C', '#A3E635', '#F472B6', '#A78BFA', '#FACC15', '#2DD4BF'];
const etiquetaCor = nome => {
  const n = String(nome || '').toLowerCase();
  const e = T('etiquetas').find(x => String(x.nome).toLowerCase() === n);
  if (e && e.cor) return e.cor;
  let h = 0; for (const c of n) h = (h * 31 + c.charCodeAt(0)) >>> 0;   // sem cadastro: cor estável pelo nome
  return ETQ_PALETA[h % ETQ_PALETA.length];
};
function vencHTML(t) {
  if (!t.vencimento) return '';
  const atras = !t.concluida && t.vencimento < hoje();
  return '<span class="'+(atras?'err':t.vencimento===hoje()?'ok':'')+'"><i class="fa-solid fa-calendar" aria-hidden="true"></i> '+fmtData(t.vencimento)+(t.hora?' <i class="fa-solid fa-alarm-clock" aria-hidden="true"></i>'+fmtHora(t.hora):'')+'</span>';
}
function taskItemHTML(t, o={}) {
  const proj = byId('projetos', t.projeto_id);
  const sub = [
    vencHTML(t),
    t.recorrencia ? '<span class="acc"><i class="fa-solid fa-repeat" aria-hidden="true"></i> '+esc(recLabel(t.recorrencia))+'</span>' : '',
    (!o.semProjeto && proj) ? '<span>'+projLabelHTML(proj)+'</span>' : '',
    (t.etiquetas||[]).filter(e => e !== ETQ_MANUTENCAO).map(e => '<span class="tag" style="background:'+etiquetaCor(e)+'22;color:'+etiquetaCor(e)+'">@'+esc(e)+'</span>').join(''),
    (t.subtarefas||[]).length ? '<span><i class="fa-solid fa-square-check" aria-hidden="true"></i> '+(t.subtarefas.filter(s=>s.feito).length)+'/'+t.subtarefas.length+'</span>' : '',
    (t.comentarios||[]).length ? '<span><i class="fa-solid fa-comment" aria-hidden="true"></i> '+t.comentarios.length+'</span>' : '',
    (t.links||[]).length ? '<span><i class="fa-solid fa-link" aria-hidden="true"></i> '+t.links.length+'</span>' : '',
    '<span><i class="fa-solid fa-hourglass-half" aria-hidden="true"></i> '+fmtMin(estMin(t))+'</span>'
  ].filter(Boolean).join(' ');
  const salvando = estaPendente('tarefas', t.id) ? '<span class="saving" title="salvando…">⟳</span>' : '';
  return '<div class="item task'+(t.concluida?' done':'')+'" data-tid="'+t.id+'" '+(o.drag?'draggable="true"':'')+'>'
    + '<button class="check p'+(t.prioridade||4)+(t.concluida?' ck':'')+'" data-act="task-toggle" data-id="'+t.id+'" aria-label="Concluir tarefa"></button>'
    + '<div class="grow" data-act="task-open" data-id="'+t.id+'"><div class="ttl">'+esc(t.titulo)+salvando+'</div>'
    + (sub ? '<div class="sub">'+sub+'</div>' : '') + '</div>'
    + (o.rollover ? '<button class="btn small danger" data-act="rollover-menu" data-id="'+t.id+'">decidir</button>' : '')
    + (o.planAdd ? '<button class="btn small primary" data-act="plan-add" data-id="'+t.id+'" title="enviar ao plano do dia"><i class="fa-solid fa-plus" aria-hidden="true"></i> plano</button>' : '')
    + (o.planRemove ? '<button class="iconbtn" data-act="plan-remove" data-id="'+t.id+'" title="tirar do plano do dia"><i class="fa-solid fa-minus" aria-hidden="true"></i></button>' : '')
    + (o.blocoMenu ? '<button class="btn small" data-act="task-bloco-menu" data-id="'+t.id+'" title="mover/tirar do dia">⋯</button>' : '')
    + '</div>';
}
const tarefasPendentes = () => T('tarefas').filter(t => !t.concluida && !t.abandonada);

/* ---- concluir / recorrência (regra 1) ---- */
act('task-toggle', el => {
  const t = byId('tarefas', el.dataset.id); if (!t) return;
  if (!t.concluida) {
    el.classList.add('ck','pop');
    setTimeout(() => concluirTarefa(t.id), 200);
  } else {
    reabrirTarefa(t.id, true);
    render();
  }
});
/* A concluída guarda em recorrencia.proxima_id a ocorrência que ela criou: reabrir sabe o que tirar da lista,
   e concluir de novo não cria uma segunda. */
function concluirTarefa(id) {
  const t = byId('tarefas', id); if (!t || t.concluida) return;
  const abandonada = !!t.abandonada, recAntes = t.recorrencia || null;
  let prox = t.recorrencia && byId('tarefas', t.recorrencia.proxima_id) || null; // ficou na lista ao reabrir: é ela
  const venc = t.recorrencia && !prox ? proximaData(t.recorrencia, recBase(t.recorrencia, t.vencimento, hoje())) : null, idProx = venc ? uid() : null;
  dbPatch('tarefas', id, {concluida:true, concluida_em: nowISO(), abandonada:false,
    ...(venc ? {recorrencia: {...t.recorrencia, proxima_id: idProx, proxima_data: venc}} : {})});
  if (venc) prox = dbUpsert('tarefas', {...t, id: idProx, criado_em: undefined, recorrencia: recRegra(recAntes),
    concluida:false, concluida_em:null, vencimento: venc,
    subtarefas: (t.subtarefas||[]).map(s => ({...s, feito:false}))});
  if (window.aoConcluirTarefa) aoConcluirTarefa(t);
  pomoRegistrarConclusao(t);
  toast(prox ? 'Feita! Próxima: '+fmtData(prox.vencimento)+'' : (t.recorrencia ? 'Feita! Fim da série.' : 'Tarefa concluída'), {
    icone:'<i class="fa-solid fa-champagne-glasses" aria-hidden="true"></i>',
    desfaz: venc ? 'Desfazer reabre a tarefa e tira a próxima da lista.' : '',
    undo: () => { reabrirTarefa(id); if (abandonada) dbPatch('tarefas', id, {abandonada:true}); render(); }
  });
  if (window.checkConquistas) checkConquistas('tarefa');
  render();
}
/* A próxima ocorrência ainda é a cópia que a conclusão criou? Nada editado, comentado, planejado nem escolhido como missão. */
/* As duas linhas dizem o mesmo? Compara todas as colunas, menos as que não dizem se alguém mexeu. */
function mesmaTarefa(a, b, menos = []) {
  const chato = v => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length) ? null
    : Array.isArray(v) ? v.map(chato) : typeof v === 'object' ? Object.keys(v).sort().map(k => [k, chato(v[k])]) : v; // o jsonb volta do banco com as chaves em outra ordem
  const val = (r, c) => c === 'hora' ? fmtHora(r[c]) || null : c === 'formato' ? r[c] || 'bloco' : c === 'concluida' || c === 'abandonada' ? !!r[c] : c === 'concluida_em' ? !!r[c] : chato(r[c]);
  return COLS.tarefas.every(c => c === 'criado_em' || menos.includes(c) || JSON.stringify(val(a, c)) === JSON.stringify(val(b, c)));
}
/* A próxima ainda é a que a conclusão gerou? Na dúvida, não: ela fica. */
function proximaIntocada(t, prox) {
  return mesmaTarefa({ ...t, vencimento: t.recorrencia.proxima_data, recorrencia: recRegra(t.recorrencia), concluida: false, abandonada: false, concluida_em: null,
      subtarefas: (t.subtarefas||[]).map(s => ({...s, feito:false})) }, prox, ['id'])
    // plano do dia, focos (revisões e rascunhos), missão, blocos: qualquer lugar que cite a próxima
    && !Object.keys(TABLES).some(tb => T(tb).some(r => r !== t && r !== prox && JSON.stringify(r).includes(prox.id))) && !JSON.stringify(FLAGS.rascunhos || {}).includes(prox.id);
}
function reabrirTarefa(id, avisar) {
  const t = byId('tarefas', id); if (!t || !t.concluida) return;
  const r = t.recorrencia, prox = r && r.proxima_id ? byId('tarefas', r.proxima_id) : null, sai = !!prox && proximaIntocada(t, prox);
  const { proxima_id, proxima_data, ...regra } = r || {}, volta = { concluida: t.concluida, concluida_em: t.concluida_em, recorrencia: r || null }, copia = prox && { ...prox };
  dbPatch('tarefas', id, {concluida:false, concluida_em:null, ...(proxima_id && (sai || !prox) ? {recorrencia: regra} : {})});
  if (sai) dbDelete('tarefas', prox.id, { linha: copia, de: id, data: proxima_data });
  if (prox && (avisar || !sai)) toast(sai ? 'Tarefa reaberta. A próxima, de '+fmtData(proxima_data)+', saiu da lista.'
    : 'Tarefa reaberta. A próxima'+(prox.vencimento ? ', de '+fmtData(prox.vencimento)+',' : '')+' já foi mexida e continua na lista.', {icone:'<i class="fa-solid fa-rotate-left" aria-hidden="true"></i>', ms:8000,
    desfaz: sai ? 'Desfazer conclui a tarefa de novo e devolve a próxima.' : 'Desfazer conclui a tarefa de novo.',
    undo: () => { if (byId('tarefas', id)) dbPatch('tarefas', id, volta); if (sai && !byId('tarefas', copia.id)) dbUpsert('tarefas', copia); render(); } });
}

/* ---- rollover consciente (regras 13 / 3.2) ---- */
act('rollover-menu', el => abrirRollover(el.dataset.id));
/* aoDecidir(acao, antes); o.backlog (fechamento da semana): no lugar da caixa de entrada, que apaga o projeto,
   tira a data e passa a P4 (é o que a vista Backlog mostra), e quem chamou mostra o desfazer */
function abrirRollover(id, aoDecidir, o={}) {
  const t = byId('tarefas', id); if (!t) return;
  modal('<div class="bx-h"><div class="h2">Tarefa vencida</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
    + '<p style="margin:0 0 4px;font-weight:700">'+esc(t.titulo)+'</p>'
    + '<p class="muted small" style="margin:0 0 14px">venceu '+fmtData(t.vencimento)+'. O que fazer com ela? (decidir é o que importa — abandonar também vale)</p>'
    + '<div class="col">'
    + '<button class="btn big" data-rv="hoje"><i class="fa-solid fa-sun" aria-hidden="true"></i> Fazer hoje</button>'
    + '<div class="row"><input type="date" class="input" id="rv-data" value="'+addDias(hoje(),1)+'" style="flex:1"><button class="btn" data-rv="reagendar"><i class="fa-solid fa-calendar" aria-hidden="true"></i> Reagendar</button></div>'
    + (o.backlog ? '<button class="btn big" data-rv="backlog"><i class="fa-solid fa-layer-group" aria-hidden="true"></i> Backlog (sem data, prioridade P4)</button>'
      : '<button class="btn big" data-rv="inbox"><i class="fa-solid fa-inbox" aria-hidden="true"></i> Caixa de entrada (sem data)</button>')
    + '<button class="btn big" data-rv="abandonar"><i class="fa-solid fa-dove" aria-hidden="true"></i> Abandonar (sai da lista, fica no histórico)</button>'
    + (o.backlog && t.recorrencia ? '<p class="muted small" style="margin:0">Esta tarefa se repete: abandonar encerra a série.</p>' : '')
    + '</div>',
    { onMount: ov => ov.addEventListener('click', e => {
        const b = e.target.closest('[data-rv]'); if (!b) return;
        const acao = b.dataset.rv, antes = {vencimento: t.vencimento || null, abandonada: !!t.abandonada, ...(acao === 'backlog' ? {prioridade: t.prioridade || 4} : {})};
        if (o.backlog && acao === 'reagendar' && (ov.querySelector('#rv-data').value || spHoje()) < spHoje()) { toast('Escolha hoje ou uma data depois de hoje.'); return; }
        if (acao === 'backlog') dbPatch('tarefas', id, {vencimento: null, prioridade: 4});
        if (acao === 'hoje') dbPatch('tarefas', id, {vencimento: spHoje()});
        if (acao === 'reagendar') dbPatch('tarefas', id, {vencimento: ov.querySelector('#rv-data').value || addDias(hoje(),1)});
        if (acao === 'inbox') dbPatch('tarefas', id, {vencimento:null, projeto_id:null, secao_id:null});
        if (acao === 'abandonar') { dbPatch('tarefas', id, {abandonada:true});
          if (!o.backlog) toast('Abandonar também é decidir.', {undo: () => { dbPatch('tarefas', id, {abandonada:false}); render(); }}); }
        closeModal();
        if (aoDecidir) aoDecidir(acao, antes); else render();
      }) });
}

/* ---- detalhe da tarefa ---- */
act('task-open', el => abrirTarefa(el.dataset.id));
function abrirTarefa(id) {
  const t = byId('tarefas', id); if (!t) return;
  const recT = (t.recorrencia||{}).tipo || '';
  const html = '<div class="bx-h"><span class="check p'+(t.prioridade||4)+(t.concluida?' ck':'')+'" data-act="task-toggle" data-id="'+t.id+'" aria-label="Concluir tarefa"></span>'
    + '<div class="h2" style="flex:1">Tarefa</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
    + '<div class="field"><input class="input" id="td-titulo" value="'+esc(t.titulo)+'" style="font-weight:700;font-size:16px"></div>'
    + '<div class="field"><textarea class="textarea" id="td-desc" rows="2" placeholder="Descrição…">'+esc(t.descricao||'')+'</textarea></div>'
    + '<div class="frow"><div class="field"><label>Projeto</label><select class="select" id="td-proj" data-chg="td-proj-chg">'
    + optsProjetos().map(o => '<option value="'+o.v+'"'+(o.v===(t.projeto_id||'')?' selected':'')+'>'+esc(o.t)+'</option>').join('') + '</select></div>'
    + '<div class="field"><label>Seção (pela data)</label><div class="input" id="td-sec" style="display:flex;align-items:center">'+secaoAtualHTML(t)+'</div></div></div>'
    + '<div class="frow"><div class="field"><label>Área</label><select class="select" id="td-area">'
    + optsAreas().map(o => '<option value="'+o.v+'"'+(o.v===(t.area_id||'')?' selected':'')+'>'+esc(o.t)+'</option>').join('') + '</select></div>'
    + '<div class="field"><label>Prioridade</label><select class="select" id="td-pri">'
    + [1,2,3,4].map(p => '<option value="'+p+'"'+(p===(t.prioridade||4)?' selected':'')+'>P'+p+(p===1?' — máxima':p===4?' — normal':'')+'</option>').join('') + '</select></div></div>'
    + '<div class="frow"><div class="field"><label>Vencimento</label><input type="date" class="input" id="td-venc" data-chg="td-venc-chg" value="'+(t.vencimento||'')+'"></div>'
    + '<div class="field"><label>Hora (entra na agenda)</label><input type="time" class="input" id="td-hora" value="'+(fmtHora(t.hora)||'')+'"></div></div>'
    + '<div class="frow"><div class="field"><label>Estimativa (min)</label><input type="number" class="input" id="td-est" value="'+(t.estimativa_min||'')+'"></div>'
    + '<div class="field"><label>Repetir</label><select class="select" id="td-rec">'
    + REC_TIPOS.map(([v,l]) => '<option value="'+v+'"'+(v===recT?' selected':'')+'>'+l+'</option>').join('') + '</select></div></div>'
    + '<div id="td-rec-extra">'+recExtraHTML(t.recorrencia)+'</div><div class="tiny muted" id="td-rec-prev" role="status" style="margin:-6px 0 12px">'+recPreviaTxt(t.recorrencia, t.vencimento)+'</div>'
    + mtCampoTarefaHTML(t)
    + '<div class="field"><label>Etiquetas</label><div class="row wrap" id="td-tags">'
    + T('etiquetas').filter(e => e.nome !== ETQ_MANUTENCAO).map(e => '<span class="chip mini'+((t.etiquetas||[]).includes(e.nome)?' sel':'')+'" data-act="td-tag" data-n="'+esc(e.nome)+'" style="color:'+(e.cor||'inherit')+'">@'+esc(e.nome)+'</span>').join('')
    + '<span class="chip mini" data-act="etq-add">+ nova</span></div></div>'
    + '<div class="field"><label>Subtarefas</label><div id="td-subs">'+subtarefasHTML(t)+'</div>'
    + '<form data-sub="td-sub-add" class="row"><input class="input" id="td-sub-inp" placeholder="+ subtarefa"><button class="btn small" type="submit">Add</button></form></div>'
    + '<div class="field"><label>Links / anexos</label><div id="td-links">'+linksHTML(t)+'</div>'
    + '<form data-sub="td-link-add" class="frow"><input class="input" id="td-link-t" placeholder="título"><input class="input" id="td-link-u" placeholder="https://…"><button class="btn small" type="submit">Add</button></form></div>'
    + '<div class="field"><label>Comentários</label><div id="td-coms">'+comentariosHTML(t)+'</div>'
    + '<form data-sub="td-com-add" class="row"><input class="input" id="td-com-inp" placeholder="+ comentário"><button class="btn small" type="submit">Add</button></form></div>'
    + '<div class="bx-foot"><button class="btn danger" data-act="td-del">Excluir</button>'
    + (!t.concluida && !t.abandonada ? '<button class="btn ghost" data-act="td-abandonar"><i class="fa-solid fa-dove" aria-hidden="true"></i> Abandonar</button>' : '')
    + (t.abandonada ? '<button class="btn ghost" data-act="td-retomar">Retomar</button>' : '')
    + (t.recorrencia && !t.concluida ? '<button class="btn ghost" data-act="td-rec-pular"><i class="fa-solid fa-forward" aria-hidden="true"></i> Pular esta</button><button class="btn ghost" data-act="td-rec-parar"><i class="fa-solid fa-ban" aria-hidden="true"></i> Parar de repetir</button>' : '')
    + '<span class="sp"></span><button class="btn primary" data-act="td-save">Salvar</button></div>';
  modal(html, { wide:true });
  window._tdId = id;
}
/* A seção não se escolhe: ela é lida da data de vencimento (#24). Aqui é só espelho. */
function secaoAtualHTML(t) {
  const g = secaoPadraoDe(t);
  return '<span class="'+g.cls+'">'+g.icone+' '+g.nome+'</span>'
    + '<span class="tiny muted" style="margin-left:8px">'+g.regra+'</span>';
}
const REC_TIPOS = [['','Não repete'],['diaria','Todo dia'],['uteis','Dias úteis (seg–sex)'],['intervalo','A cada N dias (dia sim, dia não…)'],['semanal','Toda semana / a cada N semanas'],['mensal','Todo mês…'],['anual','Todo ano']];
const REC_ORD = [[1,'1ª'],[2,'2ª'],[3,'3ª'],[4,'4ª'],[-1,'última']];
function recModo(rec) { return rec.semana ? 'nth' : rec.dia === 'ultimo' ? 'ultimo' : rec.dia === 'ultimo_util' ? 'ultimo_util' : 'dia'; }
function recPadrao(tipo, venc) {
  const d = pDate(venc || hoje());
  if (!tipo) return null;
  if (tipo === 'semanal') return {tipo, dias:[d.getDay()]};
  if (tipo === 'intervalo') return {tipo, intervalo:2};
  if (tipo === 'mensal') return {tipo, dia:d.getDate()};
  return {tipo};
}
function recExtraHTML(rec) {
  if (!rec) return '';
  const num = (id, rot, v, min, max) => '<div class="field"><label>'+rot+'</label><input type="number" class="input" id="'+id+'" min="'+min+'" '+(max?'max="'+max+'" ':'')+'value="'+v+'" inputmode="numeric"></div>';
  let h = '';
  if (rec.tipo === 'semanal') h += '<div class="row wrap" style="margin:-4px 0 10px">'
    + DIAS_SEM.map((d,i) => '<span class="chip mini'+((rec.dias||[]).includes(i)?' sel':'')+'" data-act="td-rec-dia" data-d="'+i+'">'+d+'</span>').join('') + '</div>'
    + num('td-rec-cada', 'A cada quantas semanas', rec.cada||1, 1, 52);
  if (rec.tipo === 'intervalo') h += num('td-rec-int', 'A cada quantos dias (2 = dia sim, dia não)', rec.intervalo||2, 1, 365);
  if (rec.tipo === 'mensal') {
    const modo = recModo(rec), sm = rec.semana || {n:1, dow:1};
    h += '<div class="field"><label>Em que dia do mês</label><select class="select" id="td-rec-modo">'
      + [['dia','Um dia fixo (ex.: dia 5)'],['ultimo','Último dia do mês'],['ultimo_util','Último dia útil do mês'],['nth','Uma semana específica (ex.: 1ª segunda)']]
        .map(([v,l]) => '<option value="'+v+'"'+(v===modo?' selected':'')+'>'+l+'</option>').join('') + '</select></div>';
    if (modo === 'dia') h += num('td-rec-dia-mes', 'Dia do mês', rec.dia||1, 1, 31);
    if (modo === 'nth') h += '<div class="frow"><div class="field"><label>Qual</label><select class="select" id="td-rec-nth-n">'
      + REC_ORD.map(([v,l]) => '<option value="'+v+'"'+(Number(sm.n)===v?' selected':'')+'>'+l+'</option>').join('') + '</select></div>'
      + '<div class="field"><label>Dia da semana</label><select class="select" id="td-rec-nth-dow">'
      + DIAS_SEM_FULL.map((d,i) => '<option value="'+i+'"'+(Number(sm.dow)===i?' selected':'')+'>'+d+'</option>').join('') + '</select></div></div>';
    h += num('td-rec-cada', 'A cada quantos meses', rec.cada||1, 1, 24);
  }
  h += '<div class="frow"><div class="field"><label>Repetir até (opcional)</label><input type="date" class="input" id="td-rec-ate" value="'+esc(rec.ate||'')+'"></div>'
    + '<label class="field" style="display:flex;align-items:center;gap:8px;align-self:end;min-height:44px"><input type="checkbox" id="td-rec-conc"'+(rec.apos_conclusao?' checked':'')+'> Contar a partir da conclusão</label></div>';
  return h;
}
/* lê o editor de recorrência do modal → objeto guardado em tarefas.recorrencia (ou null) */
function recLerEditor() {
  const sel = $('#td-rec'); const tipo = sel ? sel.value : ''; if (!tipo) return null;
  const rec = {tipo};
  const num = (id, d, max) => Math.min(max || 9999, Math.max(1, Math.floor(Number(($(id)||{}).value)) || d));
  if (tipo === 'intervalo') rec.intervalo = num('#td-rec-int', 2, 365);
  if (tipo === 'semanal') {
    rec.dias = $$('#td-rec-extra .chip.sel').map(c => Number(c.dataset.d));
    if (!rec.dias.length) rec.dias = [pDate(($('#td-venc')||{}).value || hoje()).getDay()];
    const c = num('#td-rec-cada', 1, 52); if (c > 1) rec.cada = c;
  }
  if (tipo === 'mensal') {
    const modo = ($('#td-rec-modo')||{}).value || 'dia';
    if (modo === 'ultimo' || modo === 'ultimo_util') rec.dia = modo;
    else if (modo === 'nth') rec.semana = {n:Number(($('#td-rec-nth-n')||{}).value)||1, dow:Number(($('#td-rec-nth-dow')||{}).value)||1};
    else rec.dia = num('#td-rec-dia-mes', pDate(($('#td-venc')||{}).value || hoje()).getDate(), 31);
    const c = num('#td-rec-cada', 1, 24); if (c > 1) rec.cada = c;
  }
  const ate = ($('#td-rec-ate')||{}).value; if (ate) rec.ate = ate;
  if (($('#td-rec-conc')||{}).checked) rec.apos_conclusao = true;
  // editar a tarefa não apaga a data da ocorrência nem a ligação com a próxima; adiar para depois da data original vale como a data nova
  const t = tdT(), r0 = (t && t.recorrencia) || {}, v = ($('#td-venc')||{}).value || '';
  if (r0.data_original && r0.tipo === tipo && v < r0.data_original) rec.data_original = r0.data_original;
  for (const k of ['proxima_id', 'proxima_data']) if (r0[k]) rec[k] = r0[k];
  return rec;
}
function recPreviaTxt(rec, venc) {
  if (!rec) return '';
  const ds = recPrevia(rec, recBase(rec, venc || null, hoje()), 3);
  if (!ds.length) return 'Sem próximas datas (a série já terminou).';
  return '<i class="fa-solid fa-repeat" aria-hidden="true"></i> '+esc(recLabel(rec))+' — próximas: '+ds.map(d => DIAS_SEM[pDate(d).getDay()]+' '+fmtDataCurta(d)).join(' · ');
}
const recAtualizaPrevia = () => { const c = $('#td-rec-prev'); if (c) c.innerHTML = recPreviaTxt(recLerEditor(), ($('#td-venc')||{}).value); };
/* a seção acompanha a data, não o projeto — o espelho é atualizado ao mexer no vencimento */
act('td-venc-chg', () => { const c = $('#td-sec'); if (c) c.innerHTML = secaoAtualHTML({ vencimento: $('#td-venc').value || null }); recAtualizaPrevia(); });
act('td-proj-chg', () => mtAtualizarHeranca());
act('td-rec', () => {});
document.addEventListener('change', e => {
  const id = e.target.id || '';
  if (id === 'td-rec') { $('#td-rec-extra').innerHTML = recExtraHTML(recPadrao(e.target.value, ($('#td-venc')||{}).value)); recAtualizaPrevia(); }
  else if (id === 'td-rec-modo') { $('#td-rec-extra').innerHTML = recExtraHTML(recLerEditor()); recAtualizaPrevia(); }
  else if (id.startsWith('td-rec-')) recAtualizaPrevia();
});
document.addEventListener('input', e => { if ((e.target.id || '').startsWith('td-rec-')) recAtualizaPrevia(); });
act('td-rec-pular', () => {
  const t = tdT(); if (!t || !t.recorrencia) return;
  const prox = proximaData(t.recorrencia, recBase(t.recorrencia, t.vencimento, hoje()));
  if (!prox) { toast('Esta era a última ocorrência da série.'); return; }
  const ant = {vencimento: t.vencimento, recorrencia: t.recorrencia};
  dbPatch('tarefas', t.id, {vencimento: prox, recorrencia: recRegra(t.recorrencia)}); closeModal(); render();
  toast('Ocorrência pulada. Próxima: '+fmtData(prox), {undo: () => { dbPatch('tarefas', t.id, ant); render(); }});
});
act('td-rec-parar', () => {
  const t = tdT(); if (!t || !t.recorrencia) return;
  const ant = t.recorrencia; dbPatch('tarefas', t.id, {recorrencia: null}); closeModal(); render();
  toast('A tarefa não vai mais se repetir.', {undo: () => { dbPatch('tarefas', t.id, {recorrencia: ant}); render(); }});
});
act('td-rec-dia', el => { el.classList.toggle('sel'); recAtualizaPrevia(); });
act('td-tag', el => el.classList.toggle('sel'));
function subtarefasHTML(t) {
  return (t.subtarefas||[]).map((s,i) => '<div class="subtask-line"><button class="check p4'+(s.feito?' ck':'')+'" data-act="td-sub-tg" data-i="'+i+'" aria-label="Marcar passo" style="width:17px;height:17px"></button>'
    + '<span style="flex:1;'+(s.feito?'text-decoration:line-through;color:var(--txt2)':'')+'">'+esc(s.texto)+'</span>'
    + '<button class="iconbtn" data-act="td-sub-rm" data-i="'+i+'"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>').join('') || '<span class="muted tiny">nenhuma</span>';
}
function linksHTML(t) {
  return (t.links||[]).map((l,i) => '<div class="subtask-line"><i class="fa-solid fa-link" aria-hidden="true"></i> <a href="'+esc(l.url)+'" target="_blank" rel="noopener" style="flex:1">'+esc(l.titulo||l.url)+'</a>'
    + '<button class="iconbtn" data-act="td-link-rm" data-i="'+i+'"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>').join('') || '<span class="muted tiny">nenhum</span>';
}
function comentariosHTML(t) {
  return (t.comentarios||[]).map((c,i) => '<div class="subtask-line" style="align-items:flex-start"><div style="flex:1"><div class="tiny muted">'+fmtData((c.criado_em||'').slice(0,10))+' '+(c.criado_em||'').slice(11,16)+'</div>'+esc(c.texto)+'</div>'
    + '<button class="iconbtn" data-act="td-com-rm" data-i="'+i+'"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>').join('') || '<span class="muted tiny">nenhum</span>';
}
const tdT = () => byId('tarefas', window._tdId);
act('td-sub-add', () => { const t = tdT(); const v = $('#td-sub-inp').value.trim(); if (!v) return;
  dbPatch('tarefas', t.id, {subtarefas:[...(t.subtarefas||[]), {texto:v, feito:false}]}); $('#td-subs').innerHTML = subtarefasHTML(tdT()); $('#td-sub-inp').value=''; });
act('td-sub-tg', el => { const t = tdT(); const subs = [...t.subtarefas]; subs[el.dataset.i].feito = !subs[el.dataset.i].feito;
  dbPatch('tarefas', t.id, {subtarefas:subs}); $('#td-subs').innerHTML = subtarefasHTML(tdT()); });
act('td-sub-rm', el => { const t = tdT(); const subs = [...t.subtarefas]; subs.splice(el.dataset.i,1);
  dbPatch('tarefas', t.id, {subtarefas:subs}); $('#td-subs').innerHTML = subtarefasHTML(tdT()); });
act('td-link-add', () => { const t = tdT(); const u = $('#td-link-u').value.trim(); if (!u) return;
  dbPatch('tarefas', t.id, {links:[...(t.links||[]), {titulo: $('#td-link-t').value.trim()||u, url:u}]});
  $('#td-links').innerHTML = linksHTML(tdT()); $('#td-link-t').value=''; $('#td-link-u').value=''; });
act('td-link-rm', el => { const t = tdT(); const ls = [...t.links]; ls.splice(el.dataset.i,1); dbPatch('tarefas', t.id, {links:ls}); $('#td-links').innerHTML = linksHTML(tdT()); });
act('td-com-add', () => { const t = tdT(); const v = $('#td-com-inp').value.trim(); if (!v) return;
  dbPatch('tarefas', t.id, {comentarios:[...(t.comentarios||[]), {texto:v, criado_em: nowISO()}]});
  $('#td-coms').innerHTML = comentariosHTML(tdT()); $('#td-com-inp').value=''; });
act('td-com-rm', el => { const t = tdT(); const cs = [...t.comentarios]; cs.splice(el.dataset.i,1); dbPatch('tarefas', t.id, {comentarios:cs}); $('#td-coms').innerHTML = comentariosHTML(tdT()); });
act('td-abandonar', () => { const t = tdT(); dbPatch('tarefas', t.id, {abandonada:true}); closeModal(); render();
  toast('Abandonar também é decidir.', {undo: () => { dbPatch('tarefas', t.id, {abandonada:false}); render(); }}); });
act('td-retomar', () => { const t = tdT(); dbPatch('tarefas', t.id, {abandonada:false}); closeModal(); render(); });
act('td-del', () => { const t = {...tdT()};
  confirmBox('Excluir a tarefa "'+esc(t.titulo)+'"?', () => { dbDelete('tarefas', t.id); closeModal(); render();
    toast('Tarefa excluída.', {undo: () => { dbUpsert('tarefas', t); render(); }}); }, {perigo:1, sim:'Excluir'}); });
act('td-save', () => {
  const t = tdT(); if (!t) return;
  const rec = recLerEditor();
  dbPatch('tarefas', t.id, {
    titulo: $('#td-titulo').value.trim() || t.titulo,
    descricao: $('#td-desc').value.trim() || null,
    projeto_id: $('#td-proj').value || null,
    area_id: $('#td-area').value || null,
    prioridade: Number($('#td-pri').value) || 4,
    vencimento: $('#td-venc').value || null,
    hora: $('#td-hora').value || null,
    estimativa_min: Number($('#td-est').value) || 5, // toda tarefa tem duração; padrão 5min
    recorrencia: rec,
    ...mtLerCampoTarefa(t),
    // etiqueta que não aparece como opção (triagem, manutencao, reavaliar:…) não pode sumir ao salvar
    etiquetas: (() => { const ops = $$('#td-tags [data-n]').map(c => c.dataset.n);
      return $$('#td-tags .chip.sel').map(c => c.dataset.n).concat((t.etiquetas||[]).filter(e => !ops.includes(e))); })()
  });
  closeModal(); render(); toast('Salvo');
});

/* ---- página TAREFAS ---- */
function tarefasLegadoRender(params) {
  const vista = params[0] ? params.join('/') : 'v/inbox';
  return '<div class="tar-grid"><aside class="tar-aside card" style="position:sticky;top:14px">'+tarAsideHTML(vista)+'</aside>'
    + '<div>'+tarVistasMobileHTML(vista)+'<div id="tar-conteudo">'+tarConteudoHTML(vista)+'</div></div></div>';
}
function tarefasLegadoMount() {
  if (window._qaRefoco) { window._qaRefoco = false; const i = qaInp(qaAtiva()); if (i) i.focus(); }
  bindTaskDnD();
}
/* Links antigos #/tarefas/... continuam funcionando: vão para #/geral/... */
reg('tarefas', { titulo: 'Geral', render: (params) => { setTimeout(() => nav(['geral'].concat(params).join('/')), 0); return ''; } });
/* Emoji do filtro (#31): guardado dentro de `criterios` (jsonb) para não exigir
   migração de schema — `avaliarFiltro` só lê as chaves de critério que conhece. */
const iconeFiltro = f => (f && f.criterios && f.criterios.icone) || '🔍';
const EMOJIS_FILTRO = ['🔍','🔥','⚡','⭐','🎯','🚩','💼','🏠','📞','💡','🧠','🧹','💸','❤️','🌱','⏰'];

/* Contagem de cada item da lateral de Tarefas (#25) — sempre o mesmo número que
   a visão correspondente mostra ao ser aberta. */
function contagensTarefas() {
  const pend = tarefasPendentes();
  const limiteSemana = addDias(hoje(), 6);
  return {
    pend,
    inbox:  pend.filter(t => !t.projeto_id).length,
    hoje:   pend.filter(t => t.vencimento && t.vencimento <= hoje()).length,
    semana: pend.filter(t => t.vencimento && t.vencimento <= limiteSemana).length,
    feitas: T('tarefas').filter(t => t.concluida).length,
    projeto: pid => pend.filter(t => t.projeto_id === pid).length,
    etiqueta: nome => pend.filter(t => (t.etiquetas||[]).includes(nome)).length,
    filtro: f => T('tarefas').filter(t => avaliarFiltro(f.criterios, t)).length
  };
}
function tarAsideHTML(vista) {
  const c = contagensTarefas();
  const li = (rota, em, nome, n) => '<button class="navit'+(vista===rota?' on':'')+'" data-act="nav" data-r="geral/'+rota+'"><span class="em">'+em+'</span><span style="flex:1">'+nome+'</span>'+(n?'<span class="badge">'+n+'</span>':'')+'</button>';
  let html = li('', '<i class="fa-solid fa-folder-tree" aria-hidden="true"></i>', 'Pastas', 0) + li('b', '<i class="fa-solid fa-inbox" aria-hidden="true"></i>', 'Backlog', T('tarefas').filter(ehBacklog).length) + li('c', '<i class="fa-solid fa-circle-check" aria-hidden="true"></i>', 'Concluídas', c.feitas)
    + li('v/inbox','<i class="fa-solid fa-arrow-right-to-bracket" aria-hidden="true"></i>','Sem projeto',c.inbox) + li('v/hoje','<i class="fa-solid fa-sun" aria-hidden="true"></i>','Hoje',c.hoje)
    + li('v/semana','<i class="fa-solid fa-calendar-week" aria-hidden="true"></i>','Próximos 7 dias',c.semana);
  const filtros = ordenar(T('filtros'), f => f.ordem||0);
  html += '<div class="sec-head">Filtros <span class="sp"></span><button class="iconbtn" data-act="filtro-add" title="novo filtro">＋</button></div>';
  html += filtros.map(f => li('filtro/'+f.id, iconeFiltro(f), esc(f.nome), c.filtro(f))).join('') || '<span class="tiny muted" style="padding:0 12px">crie filtros salvos</span>';
  html += '<div class="sec-head">Projetos <span class="sp"></span><button class="iconbtn" data-act="proj-add" title="novo projeto">＋</button></div>';
  const areasOrd = ordenar(T('areas'), a => a.ordem||0);
  for (const a of [...areasOrd, null]) {
    const projs = T('projetos').filter(p => (a ? p.area_id === a.id : !p.area_id) && p.status !== 'arquivado');
    if (!projs.length) continue;
    if (a) html += '<div class="tiny" style="padding:6px 12px 0;color:'+a.cor+';font-weight:700">'+a.icone+' '+esc(a.nome).toUpperCase()+'</div>';
    html += projs.map(p => li('projeto/'+p.id, projIconeHTML(p), esc(p.nome), c.projeto(p.id))).join('');
  }
  const tagsUsadas = ordenar(T('etiquetas'), e => e.nome);
  if (tagsUsadas.length) {
    html += '<div class="sec-head">Etiquetas</div>' + tagsUsadas.map(e => li('etiqueta/'+encodeURIComponent(e.nome),'<i class="fa-solid fa-tag" style="color:'+(e.cor||'var(--txt3)')+'" aria-hidden="true"></i>','@'+esc(e.nome), c.etiqueta(e.nome))).join('');
  }
  return html;
}
const cntHTML = n => n ? ' <span class="badge">'+n+'</span>' : '';
function tarVistasMobileHTML(vista) {
  const c = contagensTarefas();
  const chip = (rota, l, n) => '<span class="chip'+(vista===rota?' sel':'')+'" data-act="nav" data-r="geral/'+rota+'">'+l+cntHTML(n)+'</span>';
  return '<div class="tar-vistas">'+chip('', '<i class="fa-solid fa-folder-tree" aria-hidden="true"></i> Pastas', 0)+chip('b', '<i class="fa-solid fa-box-archive" aria-hidden="true"></i> Backlog', 0)+chip('c', '<i class="fa-solid fa-circle-check" aria-hidden="true"></i> Concluídas', c.feitas)+chip('v/inbox','<i class="fa-solid fa-inbox" aria-hidden="true"></i> Inbox',c.inbox)+chip('v/hoje','<i class="fa-solid fa-sun" aria-hidden="true"></i> Hoje',c.hoje)+chip('v/semana','<i class="fa-solid fa-calendar-days" aria-hidden="true"></i> 7 dias',c.semana)
    + '<span class="chip" data-act="tar-projetos-sheet"><i class="fa-solid fa-folder" aria-hidden="true"></i> Projetos</span><span class="chip" data-act="tar-mais-sheet">⋯</span>'+'</div>';
}
act('tar-projetos-sheet', () => {
  const c = contagensTarefas();
  modal('<div class="bx-h"><div class="h2">Projetos</div><button class="btn small" data-act="proj-add"><i class="fa-solid fa-plus" aria-hidden="true"></i> Novo</button></div><div class="list">'
    + T('projetos').filter(p => p.status !== 'arquivado').map(p => '<div class="item" data-act="nav-close" data-r="geral/projeto/'+p.id+'"><span>'+projIconeHTML(p)+'</span><div class="grow"><div class="ttl">'+esc(p.nome)+'</div><div class="sub">'+(areaDe(p.area_id)?areaChipHTML(p.area_id):'')+'</div></div><span class="badge">'+c.projeto(p.id)+'</span></div>').join('')
    + '</div>');
});
act('tar-mais-sheet', () => {
  const c = contagensTarefas();
  modal('<div class="bx-h"><div class="h2">Etiquetas e filtros</div><button class="btn small" data-act="filtro-add"><i class="fa-solid fa-plus" aria-hidden="true"></i> Filtro</button></div>'
    + '<div class="h3">Filtros</div><div class="row wrap">'+ (ordenar(T('filtros'), f => f.ordem||0).map(f => '<span class="chip" data-act="nav-close" data-r="geral/filtro/'+f.id+'">'+iconeFiltro(f)+' '+esc(f.nome)+cntHTML(c.filtro(f))+'</span>').join('') || '<span class="muted small">nenhum</span>') +'</div><hr class="sep">'
    + '<div class="h3">Etiquetas</div><div class="row wrap">'+ (T('etiquetas').map(e => '<span class="chip" data-act="nav-close" data-r="geral/etiqueta/'+encodeURIComponent(e.nome)+'">@'+esc(e.nome)+cntHTML(c.etiqueta(e.nome))+'</span>').join('') || '<span class="muted small">nenhuma</span>') +'</div>');
});
function tarConteudoHTML(vista) {
  const [tipo, arg] = vista.split('/');
  if (tipo === 'v' && arg === 'hoje') return vistaHojeHTML();
  if (tipo === 'v' && arg === 'semana') return vistaSemanaHTML();
  if (tipo === 'v' && arg === 'inbox') return vistaInboxHTML();
  if (tipo === 'v' && arg === 'feitas') return vistaFeitasHTML();
  if (tipo === 'projeto') return vistaProjetoHTML(arg);
  if (tipo === 'etiqueta') return vistaEtiquetaHTML(decodeURIComponent(arg));
  if (tipo === 'filtro') return vistaFiltroHTML(arg);
  return vistaHojeHTML();
}
const ordTarefa = t => (t.hora ? '1'+t.hora : '2') + (t.prioridade||4) + (t.vencimento||'9999');
function vistaHojeHTML() {
  const pend = tarefasPendentes();
  const gAtr = secaoPadrao('atrasadas'), gHoje = secaoPadrao('hoje'), gBack = secaoPadrao('backlog');
  const atrasadas = ordenar(pend.filter(gAtr.teste), t => t.vencimento);
  const deHoje = ordenar(pend.filter(gHoje.teste), ordTarefa);
  const backlog = ordenar(pend.filter(gBack.teste), t => t.ordem||0);
  const feitasHoje = T('tarefas').filter(t => t.concluida && (t.concluida_em||'').slice(0,10) === hoje());
  let html = '<div class="h1"><i class="fa-solid fa-sun" aria-hidden="true"></i> Hoje <span class="muted" style="font-weight:400;font-size:14px">'+fmtData(hoje(),{semHoje:1})+'</span></div>';
  html += '<div class="card">'+quickAddHTML({def_venc: hoje()})+'</div>';
  if (atrasadas.length) html += '<div class="card pad0"><div class="sec-head" style="padding:12px 14px 4px"><span class="'+gAtr.cls+'">'+gAtr.icone+' '+gAtr.nome+' ('+atrasadas.length+')</span></div><div class="list" style="padding:0 10px 8px">'
    + atrasadas.map(t => taskItemHTML(t, {rollover:true})).join('') + '</div></div>';
  html += '<div class="card pad0"><div class="sec-head" style="padding:12px 14px 4px"><span class="'+gHoje.cls+'">'+gHoje.icone+' '+gHoje.nome+' ('+deHoje.length+')</span></div><div class="list" style="padding:0 10px 8px">'
    + (deHoje.map(t => taskItemHTML(t)).join('') || '<div class="empty"><span class="em"><i class="fa-solid fa-cloud-sun" aria-hidden="true"></i></span>Nada para hoje. Adicione acima ou puxe do Backlog.</div>') + '</div></div>';
  // Backlog visível aqui também: dar data é o que tira a tarefa de lá (#26)
  if (backlog.length) html += '<details class="help"><summary>'+gBack.icone+' '+gBack.nome+' ('+backlog.length+') <span class="tiny muted">— '+gBack.regra+'</span></summary>'
    + '<div class="list">'+backlog.slice(0, 30).map(t => taskItemHTML(t)).join('')+'</div></details>';
  if (feitasHoje.length) html += '<details class="help"><summary><i class="fa-solid fa-check" aria-hidden="true"></i> Concluídas hoje ('+feitasHoje.length+')</summary><div class="list">'+feitasHoje.map(t => taskItemHTML(t)).join('')+'</div></details>';
  return html;
}
function vistaSemanaHTML() {
  let html = '<div class="h1"><i class="fa-solid fa-calendar-days" aria-hidden="true"></i> Próximos 7 dias</div><div class="card">'+quickAddHTML({})+'</div><div class="card pad0" style="padding:4px 12px 10px">';
  const pend = tarefasPendentes();
  const atrasadas = pend.filter(t => t.vencimento && t.vencimento < hoje());
  if (atrasadas.length) html += '<div class="day-head err"><i class="fa-solid fa-alarm-clock" aria-hidden="true"></i> atrasadas</div><div class="list">'+ordenar(atrasadas, t=>t.vencimento).map(t => taskItemHTML(t, {rollover:true})).join('')+'</div>';
  for (let i = 0; i < 7; i++) {
    const d = addDias(hoje(), i);
    const ts = ordenar(pend.filter(t => t.vencimento === d), ordTarefa);
    html += '<div class="day-head">'+fmtData(d)+'</div>';
    html += ts.length ? '<div class="list">'+ts.map(t => taskItemHTML(t)).join('')+'</div>' : '<div class="tiny muted" style="padding:2px 6px 6px">—</div>';
  }
  return html + '</div>';
}
function vistaInboxHTML() {
  const ts = ordenar(tarefasPendentes().filter(t => !t.projeto_id), t => -(new Date(t.criado_em||0)).getTime());
  return '<div class="h1"><i class="fa-solid fa-inbox" aria-hidden="true"></i> Caixa de entrada</div><div class="card">'+quickAddHTML({})+'</div>'
    + '<div class="card pad0"><div class="list" style="padding:4px 10px">'
    + (ts.map(t => taskItemHTML(t)).join('') || '<div class="empty"><span class="em"><i class="fa-solid fa-inbox" aria-hidden="true"></i></span>Inbox zerada. Que paz.</div>') + '</div></div>';
}
function vistaFeitasHTML() {
  const feitas = ordenar(T('tarefas').filter(t => t.concluida), t => t.concluida_em||'', true).slice(0, 120);
  const aband = T('tarefas').filter(t => t.abandonada && !t.concluida);
  let html = '<div class="h1"><i class="fa-solid fa-check" aria-hidden="true"></i> Concluídas</div><div class="card pad0" style="padding:4px 12px 10px">';
  let dia = null;
  for (const t of feitas) {
    const d = (t.concluida_em||'').slice(0,10);
    if (d !== dia) { dia = d; html += '<div class="day-head">'+fmtData(d)+'</div>'; }
    html += taskItemHTML(t);
  }
  if (!feitas.length) html += '<div class="empty"><span class="em"><i class="fa-solid fa-flag-checkered" aria-hidden="true"></i></span>Nenhuma concluída ainda.</div>';
  html += '</div>';
  if (aband.length) html += '<details class="help"><summary><i class="fa-solid fa-dove" aria-hidden="true"></i> Abandonadas ('+aband.length+') — decisões legítimas, não falhas</summary><div class="list">'+aband.map(t => taskItemHTML(t)).join('')+'</div></details>';
  return html;
}
/* ---- seções padrão do projeto (#24 + #26) ----
   A seção deixa de ser um rótulo criado à mão e passa a ser DERIVADA da data de
   vencimento da tarefa: a classificação é sempre a mesma em todo projeto e não
   depende de o usuário lembrar de arrastar nada. A data é a única porta de
   entrada — sem data a tarefa cai no Backlog; com data, a seção é escolhida
   pela comparação com hoje. Arrastar para outra seção reprograma a data (é o
   que a seção significa agora).
   `destino` = nova data ao soltar a tarefa ali; null = seção não recebe solturas. */
const SECOES_PADRAO = [
  { id:'atrasadas', icone:'<i class="fa-solid fa-alarm-clock" aria-hidden="true"></i>', nome:'Atrasadas', cls:'err', regra:'venceram antes de hoje',
    teste: t => !!t.vencimento && t.vencimento < hoje(), destino: null },
  { id:'hoje', icone:'<i class="fa-solid fa-sun" aria-hidden="true"></i>', nome:'Hoje', cls:'ok', regra:'vencem hoje',
    teste: t => t.vencimento === hoje(), destino: () => hoje() },
  { id:'proximos', icone:'<i class="fa-solid fa-calendar-days" aria-hidden="true"></i>', nome:'Próximos dias', cls:'', regra:'vencem depois de hoje',
    teste: t => !!t.vencimento && t.vencimento > hoje(), destino: t => (t.vencimento && t.vencimento > hoje()) ? t.vencimento : addDias(hoje(), 1) },
  { id:'backlog', icone:'<i class="fa-solid fa-inbox" aria-hidden="true"></i>', nome:'Backlog', cls:'muted', regra:'sem data — entram aqui sozinhas',
    teste: t => !t.vencimento, destino: () => null }
];
/* Texto único das regras, usado no projeto e onde mais precisar explicar a divisão. */
function regrasSecoesHTML() {
  return '<details class="help"><summary>Como as seções funcionam</summary>'
    + '<p class="small muted" style="margin:8px 0">A seção não se escolhe à mão: ela é a <b>data de vencimento</b> da tarefa. '
    + 'Mudou a data, a tarefa troca de seção sozinha — e arrastar entre seções é justamente uma forma de reprogramar.</p>'
    + '<div class="list">' + SECOES_PADRAO.map(s => '<div class="item" style="cursor:default">'
      + '<span>'+s.icone+'</span><div class="grow"><div class="ttl '+s.cls+'">'+s.nome+'</div>'
      + '<div class="sub">'+s.regra+'</div></div></div>').join('') + '</div>'
    + '<p class="tiny muted" style="margin:8px 0 2px">Toda tarefa nova sem data começa no <b><i class="fa-solid fa-inbox" aria-hidden="true"></i> Backlog</b>. '
    + 'Dar uma data é o que a tira de lá.</p></details>';
}
const secaoPadrao = id => SECOES_PADRAO.find(s => s.id === id);
const secaoPadraoDe = t => (SECOES_PADRAO.find(s => s.teste(t)) || SECOES_PADRAO[3]);
function vistaProjetoHTML(pid) {
  const p = byId('projetos', pid);
  if (!p) return '<div class="empty">Projeto não encontrado.</div>';
  const todas = T('tarefas').filter(t => t.projeto_id === pid && !t.abandonada);
  const feitas = todas.filter(t => t.concluida).length;
  const pct = todas.length ? Math.round(feitas/todas.length*100) : 0;
  const pai = p.tipo === 'projeto' && byId('projetos', p.pai_id);
  let html = '<div class="row" style="margin-bottom:6px"><div class="h1" style="flex:1;min-width:0;overflow-wrap:anywhere">'+projLabelHTML(p)+'</div>'
    + '<button class="btn small" data-act="proj-edit" data-id="'+pid+'" aria-label="Editar projeto"><i class="fa-solid fa-pen" aria-hidden="true"></i></button></div>'
    + (p.tipo !== 'projeto' && p.status !== 'arquivado' ? '<div class="row" style="margin-bottom:10px"><button class="btn" data-act="proj-add" data-pai="'+pid+'"><i class="fa-solid fa-folder-plus" aria-hidden="true"></i> Novo projeto nesta frente</button></div>' : '')
    + '<div class="row wrap" style="margin-bottom:10px">'+areaChipHTML(p.area_id)
    + (pai ? '<span class="badge">'+esc(pai.nome)+'</span>' : '')
    + '<span class="badge'+(p.status==='ativo'?' ok':'')+'">'+esc(p.status||'ativo')+'</span>'
    + (p.prazo?'<span class="badge">até '+fmtData(p.prazo)+'</span>':'')
    + '<div class="bar" style="flex:1;max-width:200px"><i style="width:'+pct+'%"></i></div><span class="tiny muted">'+pct+'%</span></div>'
    + '<div class="card">'+quickAddHTML({projeto_id:pid, area_id:p.area_id, ph:'+ tarefa neste projeto…'})+'</div>'
    + regrasSecoesHTML();
  const pendentes = todas.filter(t => !t.concluida);
  for (const g of SECOES_PADRAO) {
    const ts = ordenar(pendentes.filter(g.teste), t => t.ordem||0);
    html += '<div class="sec-head collap" data-act="sec-collap"><span class="arr"><i class="fa-solid fa-caret-down" aria-hidden="true"></i></span> '
      + '<span class="'+g.cls+'">'+g.icone+' '+g.nome+'</span> <span class="badge">'+ts.length+'</span>'
      + '<span class="sp"></span><span class="tiny muted">'+g.regra+'</span></div>'
      + '<div class="card pad0 sec-body" data-secp="'+g.id+'" data-proj="'+pid+'"><div class="list" style="padding:2px 10px;min-height:14px">'
      + (ts.map(t => taskItemHTML(t, {semProjeto:true, drag:true})).join('')
         || '<div class="tiny muted" style="padding:9px 6px">nenhuma tarefa aqui</div>') + '</div></div>';
  }
  const conc = todas.filter(t => t.concluida);
  if (conc.length) html += '<details class="help"><summary><i class="fa-solid fa-check" aria-hidden="true"></i> Concluídas ('+conc.length+')</summary><div class="list">'+conc.slice(0,40).map(t => taskItemHTML(t,{semProjeto:true})).join('')+'</div></details>';
  return html;
}
act('sec-collap', el => { el.classList.toggle('closed'); const body = el.nextElementSibling; if (body) body.style.display = el.classList.contains('closed') ? 'none' : ''; });
function vistaEtiquetaHTML(nome) {
  const ts = ordenar(tarefasPendentes().filter(t => (t.etiquetas||[]).includes(nome)), ordTarefa);
  return '<div class="h1"><i class="fa-solid fa-tag" aria-hidden="true"></i> @'+esc(nome)+'</div><div class="card pad0"><div class="list" style="padding:4px 10px">'
    + (ts.map(t => taskItemHTML(t)).join('') || '<div class="empty"><span class="em"><i class="fa-solid fa-tag" aria-hidden="true"></i></span>Nenhuma tarefa com esta etiqueta.</div>') + '</div></div>';
}
/* ---- filtros salvos ---- */
function avaliarFiltro(c, t) {
  if (!c) return false;
  if (!c.incluir_concluidas && (t.concluida || t.abandonada)) return false;
  if (c.prioridades && c.prioridades.length && !c.prioridades.includes(t.prioridade||4)) return false;
  if (c.areas && c.areas.length && !c.areas.includes(t.area_id)) return false;
  if (c.projetos && c.projetos.length && !c.projetos.includes(t.projeto_id)) return false;
  if (c.etiquetas && c.etiquetas.length && !c.etiquetas.some(e => (t.etiquetas||[]).includes(e))) return false;
  if (c.venc === 'hoje' && t.vencimento !== hoje()) return false;
  if (c.venc === 'semana' && !(t.vencimento && t.vencimento <= fimSemana(hoje()))) return false;
  if (c.venc === 'atrasadas' && !(t.vencimento && t.vencimento < hoje() && !t.concluida)) return false;
  if (c.venc === 'sem_data' && t.vencimento) return false;
  return true;
}
function vistaFiltroHTML(fid) {
  const f = byId('filtros', fid);
  if (!f) return '<div class="empty">Filtro não encontrado.</div>';
  const ts = ordenar(T('tarefas').filter(t => avaliarFiltro(f.criterios, t)), ordTarefa);
  return '<div class="row" style="margin-bottom:8px"><div class="h1" style="flex:1">'+iconeFiltro(f)+' '+esc(f.nome)
    + ' <span class="badge">'+ts.length+'</span></div>'
    + '<button class="btn small" data-act="filtro-edit" data-id="'+fid+'"><i class="fa-solid fa-pen" aria-hidden="true"></i> Editar</button></div>'
    + '<div class="card pad0"><div class="list" style="padding:4px 10px">'
    + (ts.map(t => taskItemHTML(t)).join('') || '<div class="empty"><span class="em"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i></span>Nada bate com este filtro.</div>') + '</div></div>';
}
function filtroModal(f) {
  const c = (f && f.criterios) || {};
  const chips = (lista, sels, attr) => lista.map(([v,l]) => '<span class="chip mini'+((sels||[]).includes(v)?' sel':'')+'" data-fl="'+attr+'" data-v="'+esc(v)+'">'+l+'</span>').join('');
  const ic = iconeFiltro(f);
  modal('<div class="bx-h"><div class="h2">'+(f?'Editar':'Novo')+' filtro</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
    + '<div class="frow"><div class="field" style="flex:0 0 92px"><label>Emoji</label>'
    + '<input class="input center" id="fl-icone" value="'+esc(ic)+'" maxlength="4" style="font-size:20px"></div>'
    + '<div class="field" style="flex:1"><label>Nome *</label><input class="input" id="fl-nome" value="'+esc(f?f.nome:'')+'" placeholder="ex.: Urgente do trabalho esta semana" autofocus></div></div>'
    + '<div class="row wrap" style="gap:5px;margin:-4px 0 12px">'
    + EMOJIS_FILTRO.map(e => '<span class="chip mini" data-act="fl-emoji" data-e="'+e+'" style="font-size:15px;padding:3px 7px">'+e+'</span>').join('')+'</div>'
    + '<div class="field"><label>Prioridades</label><div class="row wrap">'+chips([[1,'P1'],[2,'P2'],[3,'P3'],[4,'P4']], c.prioridades, 'pri')+'</div></div>'
    + '<div class="field"><label>Áreas</label><div class="row wrap">'+chips(T('areas').map(a=>[a.id, a.icone+' '+esc(a.nome)]), c.areas, 'area')+'</div></div>'
    + '<div class="field"><label>Projetos</label><div class="row wrap">'+chips(T('projetos').filter(p=>p.status!=='arquivado').map(p=>[p.id, esc(p.nome)]), c.projetos, 'proj')+'</div></div>'
    + '<div class="field"><label>Etiquetas</label><div class="row wrap">'+chips(T('etiquetas').map(e=>[e.nome, '@'+esc(e.nome)]), c.etiquetas, 'tag')+'</div></div>'
    + '<div class="field"><label>Vencimento</label><select class="select" id="fl-venc">'
    + [['','qualquer'],['hoje','hoje'],['semana','até o fim da semana'],['atrasadas','atrasadas'],['sem_data','sem data']]
      .map(([v,l]) => '<option value="'+v+'"'+(v===(c.venc||'')?' selected':'')+'>'+l+'</option>').join('')+'</select></div>'
    + '<label class="checkline"><input type="checkbox" id="fl-conc"'+(c.incluir_concluidas?' checked':'')+'> incluir concluídas</label>'
    + '<div class="bx-foot">'+(f?'<button class="btn danger" data-act="filtro-del" data-id="'+f.id+'">Excluir</button><span class="sp"></span>':'')
    + '<button class="btn ghost" data-act="m-close">Cancelar</button><button class="btn primary" data-act="filtro-save" data-id="'+(f?f.id:'')+'">Salvar</button></div>',
    { onMount: ov => ov.addEventListener('click', e => { const ch = e.target.closest('[data-fl]'); if (ch) ch.classList.toggle('sel'); }) });
}
act('filtro-add', () => filtroModal(null));
act('filtro-edit', el => filtroModal(byId('filtros', el.dataset.id)));
act('fl-emoji', el => { $('#fl-icone').value = el.dataset.e; });
act('filtro-save', el => {
  const nome = $('#fl-nome').value.trim(); if (!nome) { toast('Dê um nome ao filtro.'); return; }
  const pega = attr => $$('.chip.sel[data-fl="'+attr+'"]').map(c => attr==='pri' ? Number(c.dataset.v) : c.dataset.v);
  const criterios = { prioridades: pega('pri'), areas: pega('area'), projetos: pega('proj'), etiquetas: pega('tag'),
    venc: $('#fl-venc').value || null, incluir_concluidas: $('#fl-conc').checked,
    icone: ($('#fl-icone').value || '').trim() || '🔍' };
  const anterior = el.dataset.id ? byId('filtros', el.dataset.id) : null;
  const f = dbUpsert('filtros', { id: el.dataset.id || undefined, nome, criterios,
    ordem: anterior ? (anterior.ordem || 0) : T('filtros').length });
  closeModal(); nav('geral/filtro/'+f.id);
});
act('filtro-del', el => { const f = {...byId('filtros', el.dataset.id)}; dbDelete('filtros', el.dataset.id); closeModal(); nav('geral');
  toast('Filtro excluído.', {undo: () => { dbUpsert('filtros', f); render(); }}); });

/* ---- projetos / seções CRUD ---- */
const projFields = [
  {k:'nome', l:'Nome', req:1, foco:1},
  {k:'tipo', t:'sel', l:'Tipo', def:'frente', opts:[{v:'frente',t:'Frente (assunto contínuo)'},{v:'projeto',t:'Projeto com fim (dentro de uma frente)'}]},
  {k:'pai_id', t:'sel', l:'Frente de origem', dica:'a área do projeto é a da frente', opts: () => optsFrentes()},
  {k:'icone', l:'Emoji do projeto', meia:1, def:'📁'},
  {k:'area_id', t:'sel', l:'Área da vida (obrigatória)', meia:1, req:1, opts: () => optsAreas(true)},
  {k:'status', t:'sel', l:'Status', meia:1, opts:[['ativo','ativo'],['pausado','pausado'],['concluido','concluído'],['arquivado','arquivado']].map(([v,t])=>({v,t}))},
  {k:'prazo', t:'date', l:'Prazo', meia:1},
  {k:'meta_id', t:'sel', l:'Meta', dica:'vale para as tarefas daqui que não têm meta própria', opts: () => mtOpcoes()}
];
const resolveOpts = fields => fields.map(f => ({...f, opts: typeof f.opts === 'function' ? f.opts() : f.opts}));
const optsFrentes = atual => [{v:'',t:'— escolha a frente —'}].concat(ordenar(T('projetos').filter(p => p.id === atual || (p.tipo !== 'projeto' && p.status !== 'arquivado')), p => norm(p.nome))
  .map(p => ({v:p.id, t:p.nome + (p.status === 'arquivado' ? ' (arquivada)' : '')})));
const projetosDaFrente = id => T('projetos').filter(p => p.pai_id === id);
/* Formulário único de projeto (novo, editar e a partir do campo de tarefa).
   Frente: área obrigatória, sem origem. Projeto com fim: frente e prazo obrigatórios; a área vem da frente. */
function projModal(o) { // {titulo, vals, id, onSave, onDelete}
  const fields = resolveOpts(projFields), campo = k => fields.find(f => f.k === k);
  campo('pai_id').opts = optsFrentes(o.vals.pai_id).filter(x => x.v !== o.id);   // nunca dentro de si mesmo
  campo('meta_id').opts = mtOpcoes(o.vals.meta_id);
  editModal({ titulo: o.titulo, fields, vals: o.vals, onDelete: o.onDelete,
    onMount: ov => {
      const el = k => ov.querySelector('[name="'+k+'"]');
      const ajustar = () => {
        const comFim = el('tipo').value === 'projeto';
        campo('pai_id').req = campo('prazo').req = comFim ? 1 : 0; campo('area_id').req = comFim ? 0 : 1;
        el('pai_id').closest('.field').style.display = comFim ? '' : 'none';
        el('area_id').closest('.field').style.display = comFim ? 'none' : '';
        for (const k of ['pai_id', 'prazo']) el(k).closest('.field').querySelector('label').textContent = campo(k).l + (comFim ? ' *' : '');
      };
      el('tipo').addEventListener('change', ajustar); ajustar();
    },
    validar: v => {
      const n = o.id ? projetosDaFrente(o.id).length : 0;
      if (v.tipo === 'projeto' && n) return 'Esta frente tem '+n+' projeto'+(n===1?'':'s')+' dentro. Mova '+(n===1?'esse projeto':'esses projetos')+' para outra frente antes de mudar o tipo.';
      if (v.tipo === 'projeto' && !byId('projetos', v.pai_id)) return 'Escolha a frente de origem.';
      return '';
    },
    onSave: v => {
      if (v.tipo === 'projeto') v.area_id = byId('projetos', v.pai_id).area_id; else v.pai_id = null;
      o.onSave(v);
    } });
}
/* data-pai: abre já como projeto com fim dentro dessa frente */
act('proj-add', el => { const pai = (el && el.dataset.pai) || ''; closeModal();
  projModal({ titulo:'Novo projeto', vals:{ tipo: optsFrentes().length > 1 ? 'projeto' : 'frente', pai_id: pai },
    onSave: v => { const p = dbUpsert('projetos', v); nav('geral/projeto/'+p.id); } }); });
act('proj-edit', el => {
  const p = byId('projetos', el.dataset.id); if (!p) return;
  projModal({ titulo:'Editar projeto', id: p.id, vals: p,
    onSave: v => {
      dbPatch('projetos', p.id, v);
      projetosDaFrente(p.id).filter(f => f.area_id !== p.area_id).forEach(f => dbPatch('projetos', f.id, { area_id: p.area_id }));
      render();
    },
    onDelete: () => {
      const secs = T('secoes').filter(s => s.projeto_id === p.id), filhos = projetosDaFrente(p.id);
      T('tarefas').filter(t => t.projeto_id === p.id).forEach(t => dbPatch('tarefas', t.id, {projeto_id:null, secao_id:null}));
      filhos.forEach(f => dbPatch('projetos', f.id, { pai_id: null }));
      secs.forEach(s => dbDelete('secoes', s.id));
      dbDelete('projetos', p.id);
      if (FILTROS.geral && /^[fp]:/.test(FILTROS.geral.sel || '') && FILTROS.geral.sel.slice(2) === p.id) FILTROS.geral.sel = '';
      nav('geral');
      toast('Projeto excluído. As tarefas foram para a caixa de entrada.' + (filhos.length ? ' Os projetos que estavam dentro continuam, sem frente.' : ''));
    } });
});
/* Seções criadas à mão saíram de cena com o padrão automático (#24). A tabela
   `secoes` e o campo `tarefas.secao_id` continuam existindo e não são apagados —
   nenhum dado se perde e a mudança é reversível. */

/* ---- drag & drop (desktop) ---- */
let _dragTaskId = null;
function bindTaskDnD() {
  $$('.task[draggable]').forEach(el => {
    el.addEventListener('dragstart', () => { _dragTaskId = el.dataset.tid; el.classList.add('dragging'); });
    el.addEventListener('dragend', () => { el.classList.remove('dragging'); $$('.drag-over').forEach(x => x.classList.remove('drag-over')); });
    el.addEventListener('dragover', e => { e.preventDefault(); el.classList.add('drag-over'); });
    el.addEventListener('dragleave', () => el.classList.remove('drag-over'));
    el.addEventListener('drop', e => { e.preventDefault(); soltarTarefa(el.dataset.tid, el.closest('.sec-body')); });
  });
  $$('.sec-body').forEach(sec => {
    const g = secaoPadrao(sec.dataset.secp);
    if (g && !g.destino) return;   // "Atrasadas" não recebe solturas: não dá para agendar para o passado
    sec.addEventListener('dragover', e => { e.preventDefault(); sec.classList.add('drag-over'); });
    sec.addEventListener('dragleave', () => sec.classList.remove('drag-over'));
    sec.addEventListener('drop', e => { e.preventDefault(); if (e.target.closest('.task')) return; soltarTarefa(null, sec); });
  });
}
/* Como a seção agora é derivada da data, mover a tarefa de seção = reprogramá-la. */
function soltarTarefa(antesDeId, secBody) {
  if (!_dragTaskId || !secBody) return;
  const secId = secBody.dataset.secp || '';
  const g = secaoPadrao(secId);
  const arrastada = byId('tarefas', _dragTaskId);
  if (!arrastada || (g && !g.destino)) { _dragTaskId = null; render(); return; }
  const projId = secBody.dataset.proj;
  const ids = $$('.sec-body[data-secp="'+secId+'"] .task').map(el => el.dataset.tid).filter(i => i !== _dragTaskId);
  const pos = antesDeId ? ids.indexOf(antesDeId) : ids.length;
  ids.splice(pos < 0 ? ids.length : pos, 0, _dragTaskId);
  const novaData = g ? g.destino(arrastada) : arrastada.vencimento;
  const mudouData = g && novaData !== arrastada.vencimento;
  ids.forEach((tid, i) => { const t = byId('tarefas', tid); if (!t) return;
    const patch = {ordem: i*10};
    if (tid === _dragTaskId) { patch.projeto_id = projId; if (g) patch.vencimento = novaData; }
    dbPatch('tarefas', tid, patch);
  });
  _dragTaskId = null;
  if (mudouData) toast('“'+esc(arrastada.titulo)+'” '+g.icone+' '+g.nome+(novaData?' ('+fmtData(novaData)+')':''), {icone:'<i class="fa-solid fa-calendar" aria-hidden="true"></i>'});
  render();
}

/* ---- FAB: nova tarefa ---- */
act('qa-tarefa', () => {
  closeModal();
  modal('<div class="bx-h"><div class="h2"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> Nova tarefa</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
    + quickAddHTML({ph:'ex.: Enviar proposta hoje 9h >meta !missao'})
    + '<p class="tiny muted" style="margin:10px 2px 0">Entendo: <kbd>amanhã</kbd> <kbd>sexta 14:30</kbd> <kbd>d30</kbd> (duração) <kbd>a cada 3 dias</kbd> <kbd>dia 15</kbd> <kbd>#projeto</kbd> <kbd>@etiqueta</kbd> <kbd>&gt;meta</kbd> <kbd>!missao</kbd> (missão de hoje) <kbd>p1</kbd>–<kbd>p4</kbd></p>'
    + '<div class="bx-foot"><button class="btn primary" data-act="qa-sub-modal">Criar tarefa</button></div>',
    { onMount: ov => setTimeout(() => { const i = ov.querySelector('.qa-inp'); if (i) i.focus(); }, 80) });
});
act('qa-sub-modal', el => {
  // a caixa é a DESTE modal — nunca a da tela que ficou atrás
  const box = (el.closest('.box') && el.closest('.box').querySelector('.qa-box')) || qaAtiva();
  const inp = qaInp(box); if (!inp) return;
  qaEnviar(box, inp, () => { closeModal(); render(); });
});
/* ════════════════ ETAPA 4 — HÁBITOS (3 tipos, streaks, heatmap, fonte_auto) ════════════════ */
const regDoDia = (h, data) => T('habito_registros').find(r => r.habito_id === h.id && r.data === (data || hoje()));
const diaAtivo = (h, data) => (h.dias_ativos && h.dias_ativos.length ? h.dias_ativos : [0,1,2,3,4,5,6]).includes(pDate(data).getDay());
function diaFeito(h, data) {
  const r = regDoDia(h, data); if (!r) return false;
  if (h.tipo === 'quantidade') return Number(r.valor) >= Number(h.meta_quantidade || 1);
  return Number(r.valor) > 0;
}
const habitosAtivos = () => T('habitos').filter(h => h.ativo !== false);

/* streaks (regra 2): diário quebra em dia ativo sem registro (tolerância perdoa 1 a cada 7 dias ativos);
   semanal conta semanas cumpridas; recorde preservado sempre */
function streakDiario(h) {
  const regs = T('habito_registros').filter(r => r.habito_id === h.id);
  if (!regs.length) return { atual: 0, recorde: 0 };
  const primeiro = regs.reduce((a, r) => r.data < a ? r.data : a, hoje());
  // dias ativos do primeiro registro até hoje
  const dias = [];
  for (let d = primeiro; d <= hoje(); d = addDias(d, 1)) if (diaAtivo(h, d)) dias.push(d);
  let recorde = 0, run = 0, desdePerdao = 99;
  for (const d of dias) {
    desdePerdao++;
    if (diaFeito(h, d)) { run++; }
    else if (d === hoje()) { /* hoje ainda não conta como quebra */ }
    else if (h.tolerancia_streak && run > 0 && desdePerdao >= 7) { desdePerdao = 0; }
    else { run = 0; }
    if (run > recorde) recorde = run;
  }
  return { atual: run, recorde };
}
function streakSemanal(h) {
  const regs = T('habito_registros').filter(r => r.habito_id === h.id && Number(r.valor) > 0);
  if (!regs.length) return { atual: 0, recorde: 0, estaSemana: 0 };
  const porSemana = {};
  for (const r of regs) porSemana[inicioSemana(r.data)] = (porSemana[inicioSemana(r.data)] || 0) + 1;
  const alvo = h.freq_semanal || 1;
  const semanaAtual = inicioSemana(hoje());
  const primeiro = regs.reduce((a, r) => r.data < a ? r.data : a, hoje());
  let recorde = 0, run = 0;
  for (let s = inicioSemana(primeiro); s <= semanaAtual; s = addDias(s, 7)) {
    const ok = (porSemana[s] || 0) >= alvo;
    if (ok) run++;
    else if (s !== semanaAtual) run = 0; // semana corrente em andamento não quebra
    if (run > recorde) recorde = run;
  }
  return { atual: run, recorde, estaSemana: porSemana[semanaAtual] || 0 };
}
function habitoStreak(h) { return h.tipo === 'semanal' ? streakSemanal(h) : streakDiario(h); }

/* marcar / desmarcar (manual) — regra 3: fonte_auto nunca manual */
/* rotina criada fora do formulário pode vir sem ícone: nunca imprimir "null" nem "undefined" */
const HAB_ICONE = '<i class="fa-solid fa-repeat" aria-hidden="true"></i>', habIcone = h => (h && h.icone) || HAB_ICONE;
function marcarHabito(h, delta, data) {
  data = data || hoje();
  if (h.fonte_auto) { toast('Esta rotina é automática: registre '+({treino:'um treino',corrida:'uma corrida',leitura:'páginas lidas'}[h.fonte_auto]||'no módulo')+' e ela se marca sozinha.', {icone:'<i class="fa-solid fa-link" aria-hidden="true"></i>'}); return false; }
  const reg = regDoDia(h, data);
  if (h.tipo === 'quantidade') {
    const novo = Math.max(0, (reg ? Number(reg.valor) : 0) + (delta === undefined ? 1 : delta));
    if (reg) dbPatch('habito_registros', reg.id, { valor: novo });
    else dbUpsert('habito_registros', { habito_id: h.id, data, valor: novo });
    if (novo >= Number(h.meta_quantidade || 1)) toast(habIcone(h) + ' ' + esc(h.nome) + ': meta do dia batida!', {icone:'<i class="fa-solid fa-bullseye" aria-hidden="true"></i>'});
  } else {
    if (reg) dbDelete('habito_registros', reg.id);
    else { dbUpsert('habito_registros', { habito_id: h.id, data, valor: 1 });
      const s = habitoStreak(h); if (s.atual >= 2) toast(' ' + s.atual + (h.tipo==='semanal'?' semanas':' dias') + ' seguidos de ' + esc(h.nome) + '!'); }
  }
  if (window.checkConquistas) checkConquistas('habito');
  return true;
}
/* integração automática (treino / corrida / leitura) — seção 4 */
function autoHabito(fonte, valor) {
  habitosAtivos().filter(h => h.fonte_auto === fonte).forEach(h => {
    const reg = regDoDia(h);
    if (h.tipo === 'quantidade') {
      const novo = (reg ? Number(reg.valor) : 0) + (valor || 1);
      if (reg) dbPatch('habito_registros', reg.id, { valor: novo });
      else dbUpsert('habito_registros', { habito_id: h.id, data: hoje(), valor: novo });
    } else if (!reg) {
      dbUpsert('habito_registros', { habito_id: h.id, data: hoje(), valor: valor || 1 });
    }
  });
}

/* chips de hábitos (Hoje + página) — 1 toque */
function habitoChipsHTML() {
  const hs = habitosAtivos().filter(h => h.tipo === 'semanal' || diaAtivo(h, hoje()));
  if (!hs.length) return '';
  return '<div class="row wrap">' + hs.map(h => {
    const feito = h.tipo === 'semanal' ? !!regDoDia(h) : diaFeito(h, hoje());
    const reg = regDoDia(h);
    let extra = '';
    if (h.tipo === 'quantidade') extra = ' ' + fmtNum(reg ? reg.valor : 0) + '/' + fmtNum(h.meta_quantidade||1);
    if (h.tipo === 'semanal') { const s = streakSemanal(h); extra = ' ' + s.estaSemana + '/' + (h.freq_semanal||1) + ' sem.'; }
    return '<span class="chip'+(feito?' done':'')+'" data-act="hab-marcar" data-id="'+h.id+'">'+habIcone(h)+' '+esc(h.nome)+extra+(h.fonte_auto?' <i class="fa-solid fa-link" aria-hidden="true"></i>':'')+'</span>';
  }).join('') + '</div>';
}
act('hab-marcar', el => {
  const h = byId('habitos', el.dataset.id); if (!h) return;
  if (h.tipo === 'quantidade' && Number(h.meta_quantidade) > 1 && !h.fonte_auto) {
    const reg = regDoDia(h);
    modal('<div class="bx-h"><div class="h2">'+habIcone(h)+' '+esc(h.nome)+'</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
      + '<p class="muted small" style="margin-top:0">Hoje: <b>'+fmtNum(reg?reg.valor:0)+'</b> / '+fmtNum(h.meta_quantidade)+' '+esc(h.unidade||'')+'</p>'
      + '<div class="row"><button class="btn big" data-act="hab-qtd" data-id="'+h.id+'" data-d="1">+1</button>'
      + '<button class="btn big" data-act="hab-qtd" data-id="'+h.id+'" data-d="-1">−1</button></div>'
      + '<form class="row" style="margin-top:10px" data-sub="hab-qtd-livre" data-id="'+h.id+'">'
      + '<input class="input" type="number" step="any" id="hab-qtd-inp" placeholder="quantidade…" style="flex:1"><button class="btn primary" type="submit">Somar</button></form>');
  } else {
    const antes = regDoDia(h) ? {...regDoDia(h)} : null;
    if (marcarHabito(h)) render();
  }
});
act('hab-qtd', el => { const h = byId('habitos', el.dataset.id); marcarHabito(h, Number(el.dataset.d)); closeModal(); render(); });
act('hab-qtd-livre', form => { const h = byId('habitos', form.dataset.id); const v = Number($('#hab-qtd-inp').value);
  if (v) { marcarHabito(h, v); } closeModal(); render(); });

/* heatmap de um hábito */
function heatmapHabito(h, nDias) {
  const porDia = {};
  T('habito_registros').filter(r => r.habito_id === h.id).forEach(r => porDia[r.data] = Number(r.valor) || 0);
  const meta = h.tipo === 'quantidade' ? Number(h.meta_quantidade || 1) : 1;
  return heatmapHTML(porDia, nDias || 91, v => v >= meta ? 4 : v >= meta*0.66 ? 3 : v >= meta*0.33 ? 2 : v > 0 ? 1 : 0);
}

/* página HÁBITOS */
reg('habitos', {
  titulo: 'Rotinas',
  render: () => {
    const hs = habitosAtivos();
    const arquivados = T('habitos').filter(h => h.ativo === false);
    let html = '<div class="row" style="margin-bottom:10px"><div class="h1" style="flex:1"><i class="fa-solid fa-repeat" aria-hidden="true"></i> Rotinas</div><button class="btn primary small" data-act="hab-add"><i class="fa-solid fa-plus" aria-hidden="true"></i> Rotina</button></div>';
    html += '<div class="card"><div class="h3">Hoje</div>' + (habitoChipsHTML() || '<span class="muted small">Nenhuma rotina para hoje.</span>') + '</div>';
    html += hs.map(h => {
      const s = habitoStreak(h);
      const tipoLabel = h.tipo === 'diario' ? 'diário' : h.tipo === 'semanal' ? (h.freq_semanal||1)+'×/semana' : fmtNum(h.meta_quantidade||1)+' '+esc(h.unidade||'')+'/dia';
      const recomeço = s.atual === 0 && s.recorde > 0;
      return '<div class="card"><div class="card-h"><span style="font-size:22px">'+habIcone(h)+'</span>'
        + '<div style="flex:1"><div class="h2" style="margin:0">'+esc(h.nome)+(h.fonte_auto?' <span class="badge acc">auto <i class="fa-solid fa-link" aria-hidden="true"></i></span>':'')+'</div>'
        + '<div class="tiny muted">'+tipoLabel+' · '+(areaDe(h.area_id)?esc(areaDe(h.area_id).nome):'sem área')+(h.hora?' · '+fmtHora(h.hora):'')+(byId('metas', h.meta_id)?' · <i class="fa-solid fa-bullseye" aria-hidden="true"></i> '+esc(byId('metas', h.meta_id).nome):'')+(h.tolerancia_streak?' · tolerância <i class="fa-solid fa-check" aria-hidden="true"></i>':'')+'</div></div>'
        + '<div class="center"><div style="font-size:17px;font-weight:800">'+(s.atual>0?'<span class="fire"><i class="fa-solid fa-fire" aria-hidden="true"></i></span> '+s.atual:'—')+'</div><div class="tiny muted">recorde '+s.recorde+'</div></div>'
        + '<button class="iconbtn" data-act="hab-edit" data-id="'+h.id+'"><i class="fa-solid fa-pen" aria-hidden="true"></i></button></div>'
        + (recomeço ? '<div class="banner acc" style="margin:4px 0 10px"><i class="fa-solid fa-seedling" aria-hidden="true"></i> Recomeço faz parte. Seu recorde de <b>'+s.recorde+(h.tipo==='semanal'?' semanas':' dias')+'</b> continua seu.</div>' : '')
        + heatmapHabito(h) + '</div>';
    }).join('') || '<div class="card"><div class="empty"><span class="em"><i class="fa-solid fa-repeat" aria-hidden="true"></i></span>Crie sua primeira rotina — pequena e fácil de manter.</div></div>';
    if (arquivados.length) html += '<details class="help"><summary><i class="fa-solid fa-box" aria-hidden="true"></i> Arquivados ('+arquivados.length+')</summary><div class="row wrap" style="margin-top:8px">'
      + arquivados.map(h => '<span class="chip" data-act="hab-edit" data-id="'+h.id+'">'+habIcone(h)+' '+esc(h.nome)+'</span>').join('') + '</div></details>';
    return html;
  }
});
const habFields = metaAtual => [
  {k:'nome', l:'Nome', req:1, foco:1, ph:'ex.: Meditar'},
  {k:'icone', l:'Ícone (opcional)', meia:1},
  {k:'area_id', t:'sel', l:'Área', meia:1, opts: optsAreas()},
  {k:'meta_id', t:'sel', l:'Meta', opts: mtOpcoes(metaAtual)},
  {k:'hora', t:'time', l:'Hora (entra na agenda)', meia:1},
  {k:'duracao_min', t:'num', l:'Duração (min)', meia:1, step:'1', ph:'ex.: 30'},
  {k:'versao_minima', l:'Versão mínima', ph:'ex.: 5 minutos', dica:'o menor jeito de cumprir em um dia difícil'},
  {k:'tipo', t:'sel', l:'Tipo', opts:[{v:'diario',t:'Diário (marcar o dia)'},{v:'semanal',t:'Semanal (X vezes por semana)'},{v:'quantidade',t:'Quantidade por dia (ex.: 8 copos)'}]},
  {k:'meta_quantidade', t:'num', l:'Meta por dia (se quantidade)', meia:1},
  {k:'unidade', l:'Unidade', meia:1, ph:'copos, páginas…'},
  {k:'freq_semanal', t:'num', l:'Vezes por semana (se semanal)', meia:1},
  {k:'fonte_auto', t:'sel', l:'Marcação automática', meia:1, opts:[{v:'',t:'manual'},{v:'treino',t:'ao registrar treino'},{v:'corrida',t:'ao registrar corrida'},{v:'leitura',t:'ao registrar leitura'}], dica:'rotina automática nunca é marcada à mão'},
  {k:'tolerancia_streak', t:'chk', l:'Tolerância no streak', dica:'perdoa 1 falha a cada 7 dias ativos'}
];
function diasAtivosChips(sel) {
  return '<div class="field"><label>Dias ativos</label><div class="row wrap" id="hab-dias">'
    + DIAS_SEM.map((d,i) => '<span class="chip mini'+((sel||[0,1,2,3,4,5,6]).includes(i)?' sel':'')+'" data-act="td-rec-dia" data-d="'+i+'">'+d+'</span>').join('') + '</div></div>';
}
/* os chips de dias somem com o modal: precisam ser lidos na validação, antes de ele fechar */
function validarRotina(v) {
  if (v.duracao_min != null) { v.duracao_min = Math.round(v.duracao_min); if (v.duracao_min < 1) return 'A duração precisa ser de pelo menos 1 minuto.'; }
  v.dias_ativos = $$('#hab-dias .chip.sel').map(c => Number(c.dataset.d)); if (!v.dias_ativos.length) v.dias_ativos = [0,1,2,3,4,5,6];
  v.fonte_auto = v.fonte_auto || null; v.icone = v.icone || HAB_ICONE;
  return '';
}
function novaRotina(vals) { // vals: o que já vem preenchido (meta e área, quando nasce de uma meta)
  editModal({ titulo:'Nova rotina', fields: habFields(vals && vals.meta_id), vals, extra: diasAtivosChips(null), validar: validarRotina,
    onSave: v => { v.ativo = true; dbUpsert('habitos', v); render(); } });
}
act('hab-add', () => novaRotina(null));
act('hab-edit', el => {
  const h = byId('habitos', el.dataset.id);
  editModal({ titulo:'Editar rotina', fields: habFields(h.meta_id), vals: h, validar: validarRotina, extra: diasAtivosChips(h.dias_ativos)
      + '<button type="button" class="btn small'+(h.ativo===false?' ok':'')+'" data-act="hab-arq" data-id="'+h.id+'" style="margin-bottom:10px">'+(h.ativo===false?'<i class="fa-solid fa-play" aria-hidden="true"></i> Reativar rotina':'<i class="fa-solid fa-box" aria-hidden="true"></i> Arquivar rotina (pausa sem perder histórico)')+'</button>',
    onSave: v => { dbPatch('habitos', h.id, v); render(); },
    onDelete: () => {
      const regs = T('habito_registros').filter(r => r.habito_id === h.id);
      const bkpH = {...h}, bkpR = regs.map(r => ({...r}));
      regs.forEach(r => dbDelete('habito_registros', r.id));
      dbDelete('habitos', h.id); render();
      toast('Rotina e histórico excluídos.', {undo: () => { dbUpsert('habitos', bkpH); bkpR.forEach(r => dbUpsert('habito_registros', r)); render(); }});
    } });
});
act('hab-arq', el => { const h = byId('habitos', el.dataset.id); dbPatch('habitos', h.id, {ativo: h.ativo === false}); closeModal(); render(); });

/* FAB: hábito */
act('qa-habito', () => {
  closeModal();
  modal('<div class="bx-h"><div class="h2"><i class="fa-solid fa-repeat" aria-hidden="true"></i> Marcar rotina</div><button class="btn small" data-act="hab-add-close"><i class="fa-solid fa-plus" aria-hidden="true"></i> Nova</button></div>'
    + (habitoChipsHTML() || '<div class="empty"><span class="em"><i class="fa-solid fa-repeat" aria-hidden="true"></i></span>Nenhuma rotina ainda.</div>'));
});
act('hab-add-close', () => { closeModal(); Actions['hab-add'](); });
/* ════════════════ ETAPA 5 — TELA HOJE v1 (tarefas + hábitos + agenda + timer + capacidade) ════════════════ */
const HojeExtras = { alertas: [], cartoes: [] }; // módulos posteriores se penduram aqui

/* ---- blocos: helpers ---- */
const blocoMin = b => Math.max(0, (new Date(b.fim) - new Date(b.inicio)) / 60000);
const blocosDoDia = data => T('blocos').filter(b => dISO(new Date(b.inicio)) === data);
function isoLocal(data, hora) { const d = pDate(data); const [h, m] = String(hora||'00:00').split(':').map(Number); d.setHours(h, m||0, 0, 0); return d.toISOString(); }
const horaDe = iso => { const d = new Date(iso); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); };

/* ---- capacidade do dia (regra 14 — nunca bloqueia) ---- */
function capacidadeDia(data) {
  data = data || hoje();
  const janela = Math.max(1, Number(getCfg('janela_util', 8))) * 60;
  // se HÁ plano do dia, capacidade = soma das durações das tarefas NO plano (o que foi alocado);
  // sem plano, cai para todas as tarefas com vencimento no dia. Nunca bloqueia — só avisa.
  const plano = data === hoje() ? planoDia() : null;
  const base = plano ? planoTarefas() : T('tarefas').filter(t => !t.abandonada && t.vencimento === data);
  const min = sum(base.map(estMin));
  return { min, janela, pct: min / janela };
}
function capacidadeHTML(data) {
  const c = capacidadeDia(data);
  const cls = c.pct > 1 ? 'err' : c.pct > 0.8 ? 'warn' : 'ok';
  return '<div class="card" style="padding:12px 16px"><div class="row" style="margin-bottom:6px">'
    + '<span class="small bold">Capacidade do dia</span><span class="sp"></span>'
    + '<span class="small '+cls+'">'+fmtMin(c.min)+' de '+fmtMin(c.janela)+(c.pct>1?' — acima do realista <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>':'')+'</span></div>'
    + '<div class="bar thick"><i class="'+cls+'" style="width:'+clamp(c.pct*100,2,100)+'%"></i></div>'
    + (c.pct > 1 ? '<div class="tiny warn" style="margin-top:6px">Planejar demais é o caminho do abandono — considere reagendar algo.</div>' : '')
    + '</div>';
}

/* ════════ BLOCOS DE PLANEJAMENTO (modelo novo: janela + projetos + várias tarefas) ════════ */
const ehBlocoPlano = b => Array.isArray(b.projetos_incluidos) && b.projetos_incluidos.length > 0;
const ehBlocoAgenda = b => !b.tarefa_id && !b.tempo_real_min;
const blocosPlano = data => blocosDoDia(data || hoje()).filter(ehBlocoAgenda)
  .sort((a, b) => (a.ordem||0) - (b.ordem||0) || String(a.inicio).localeCompare(String(b.inicio)));
const tarefasDoBloco = b => ordenar(T('tarefas').filter(t => t.bloco_id === b.id && !t.abandonada), ordTarefa);
const estMin = t => Number(t.estimativa_min) || 0;            // sem estimativa soma 0min
const blocoPrevistoMin = b => Math.max(0, (new Date(b.fim) - new Date(b.inicio)) / 60000);
const blocoSomaMin = b => sum(tarefasDoBloco(b).map(estMin));  // tempo real = soma das durações das tarefas
const blocoEsticou = b => blocoSomaMin(b) > blocoPrevistoMin(b) + 0.5;
const blocoRealMin = b => Math.max(blocoPrevistoMin(b), blocoSomaMin(b));
/* tarefas elegíveis para um bloco: pendentes/atrasadas dos projetos escolhidos,
   ainda sem bloco (ou já neste), por prioridade e depois menor duração */
function tarefasElegiveis(areaId, blocoAtual) {
  return T('tarefas').filter(t => !t.concluida && !t.abandonada && (areaId ? t.area_id === areaId : !t.area_id) && (!t.bloco_id || t.bloco_id === blocoAtual))
    .sort((a, b) => (a.prioridade||4) - (b.prioridade||4) || estMin(a) - estMin(b) || String(a.vencimento||'9999').localeCompare(String(b.vencimento||'9999')));
}
function selecionarAteCaber(elegiveis, capMin) { // enche até caber; garante ao menos a 1ª (estouro permitido)
  const sel = []; let soma = 0;
  for (const t of elegiveis) { const d = estMin(t); if (!sel.length || soma + d <= capMin) { sel.push(t); soma += d; } }
  return sel;
}
/* início/fim EFETIVOS com esticamento (estouro) e empurrão dos blocos seguintes */
function blocosPlanoEsticados(data) {
  const bs = blocosPlano(data); let prevFim = 0; const out = [];
  for (const b of bs) {
    let ini = new Date(b.inicio).getTime();
    if (prevFim && ini < prevFim) ini = prevFim;          // empurra para depois do bloco anterior
    const fim = ini + blocoRealMin(b) * 60000;
    out.push({ b, iniMs: ini, fimMs: fim, esticou: blocoEsticou(b) });
    prevFim = fim;
  }
  return out;
}
function apagarBloco(id) { // remove o bloco e solta as tarefas (bloco_id = null) — sem erro
  for (const t of T('tarefas').filter(t => t.bloco_id === id)) dbPatch('tarefas', t.id, { bloco_id: null });
  dbDelete('blocos', id);
}
/* virada do dia: tarefas de blocos de dias anteriores soltam o bloco_id (viram atrasadas soltas).
   Os blocos em si ficam como histórico. */
function limparBlocosVencidos() {
  const blocoData = {}; for (const b of T('blocos')) blocoData[b.id] = dISO(new Date(b.inicio));
  for (const t of T('tarefas')) if (t.bloco_id && blocoData[t.bloco_id] && blocoData[t.bloco_id] < hoje()) dbPatch('tarefas', t.id, { bloco_id: null });
}
/* bloco do dia adequado para uma tarefa nova: o ATIVO agora (que inclua o projeto), senão o PRÓXIMO a começar */
function blocoParaTarefaNova(t) {
  const cands = blocosPlano(hoje()).filter(b => (b.area_id || null) === (t.area_id || null));
  if (!cands.length) return null;
  const agora = Date.now();
  const ativo = cands.find(b => new Date(b.inicio).getTime() <= agora && agora < blocoRealMin(b)*60000 + new Date(b.inicio).getTime());
  if (ativo) return ativo.id;
  const futuros = cands.filter(b => new Date(b.inicio).getTime() > agora).sort((a,b)=>new Date(a.inicio)-new Date(b.inicio));
  return (futuros[0] || cands[0]).id;
}
BootHooks.push(() => { if (FLAGS.onboarded) { try { limparBlocosVencidos(); } catch(_){} } });

const hhmm = ms => { const d = new Date(ms); return pad2(d.getHours())+':'+pad2(d.getMinutes()); };
function corDoBloco(b) { return b.area_id ? corArea(b.area_id) : 'var(--acc)'; }

/* ════════ TELA HOJE — 4 seções ════════
   1) Plano do dia (na ordem montada, dentro do limite de 8h)
   2) Hoje, fora do plano (venc. hoje, não entrou: projeto não escolhido ou passou de 8h)
   3) Atrasadas (venc. < hoje) — decidir destino ou puxar ao plano
   4) Restante da semana (amanhã até domingo) — puxar ao plano
   De qualquer seção 2/3/4 dá para "➕ plano" (enviar ao plano do dia, mesmo estourando 8h → só avisa). */
/* ordenação do dia: prioridade da tarefa (P1→P4) → menor duração → projeto (agrupa/desempata) → título */
const projNomeDe = t => { const p = t.projeto_id && byId('projetos', t.projeto_id); return p ? norm(p.nome) : '￿'; };
const ordDia = (a, b) => (a.prioridade||4) - (b.prioridade||4) || estMin(a) - estMin(b)
  || projNomeDe(a).localeCompare(projNomeDe(b)) || String(a.titulo||'').localeCompare(String(b.titulo||''));
/* tarefas do plano do dia, na ordem salva (só as existentes / não abandonadas) */
function planoTarefas() { const p = planoDia(); return p ? p.ordem.map(id => byId('tarefas', id)).filter(t => t && !t.abandonada) : []; }
const idsNoPlano = () => new Set((planoDia() || {}).ordem || []);

/* Seção 1 — Plano do dia. Cada item pode ser tirado do plano (➖). */
function hojePlanoHTML() {
  const janela = Math.max(1, Number(getCfg('janela_util', 8))) * 60;
  const p = planoDia();
  if (!p) return '<div class="card pad0"><div class="sec-head" style="padding:10px 14px 2px"><i class="fa-solid fa-calendar-days" aria-hidden="true"></i> Plano do dia</div>'
    + '<div class="empty" style="padding:18px"><span class="em"><i class="fa-solid fa-cloud-sun" aria-hidden="true"></i></span>Dia ainda não planejado. Toque em <b>Planejar o dia</b> para montar a lista por prioridade dentro do limite de '+fmtMin(janela)+'.</div></div>';
  const ts = planoTarefas();
  const pend = ts.filter(t => !t.concluida), feitas = ts.filter(t => t.concluida);
  const totMin = sum(pend.map(estMin)), over = totMin > janela;
  return '<div class="card pad0"><div class="sec-head row" style="padding:10px 14px 2px"><i class="fa-solid fa-calendar-days" aria-hidden="true"></i> Plano do dia <span class="badge acc">'+pend.length+'</span>'
    + '<span class="sp"></span><span class="tiny '+(over?'err':'muted')+'" style="padding-right:12px"><i class="fa-solid fa-hourglass-half" aria-hidden="true"></i> '+fmtMin(totMin)+' / '+fmtMin(janela)+(over?' <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>':'')+'</span></div>'
    + '<div class="list" style="padding:0 10px 8px">'
    + (pend.map(t => taskItemHTML(t, {planRemove:true})).join('')
       || (ts.length ? '<div class="empty" style="padding:14px"><span class="em"><i class="fa-solid fa-champagne-glasses" aria-hidden="true"></i></span>Tudo do plano concluído!</div>'
                     : '<div class="empty" style="padding:14px"><span class="em"><i class="fa-solid fa-cloud-sun" aria-hidden="true"></i></span>Plano vazio. Envie tarefas das seções ao lado com <i class="fa-solid fa-plus" aria-hidden="true"></i> plano, ou refaça o Planejar o dia.</div>'))
    + '</div>'
    + (feitas.length ? '<details class="help"><summary><i class="fa-solid fa-check" aria-hidden="true"></i> Concluídas ('+feitas.length+')</summary><div class="list">'+feitas.map(t => taskItemHTML(t, {planRemove:true})).join('')+'</div></details>' : '')
    + '</div>';
}
/* Seção 2 — Hoje, fora do plano. */
function hojeForaPlanoHTML() {
  const noPlano = idsNoPlano();
  const fora = tarefasPendentes().filter(t => t.vencimento === hoje() && !noPlano.has(t.id)).sort(ordDia);
  if (!fora.length) return '';
  return '<div class="card pad0"><div class="sec-head" style="padding:10px 14px 2px"><i class="fa-solid fa-clipboard-list" aria-hidden="true"></i> Hoje, fora do plano <span class="muted tiny">'+fora.length+'</span></div>'
    + '<div class="list" style="padding:0 10px 8px">'+fora.map(t => taskItemHTML(t, {planAdd:true})).join('')+'</div></div>';
}
/* Seção 3 — Atrasadas (venc. < hoje). Mesmo rótulo/cor da seção padrão do projeto. */
function hojeAtrasadasHTML() {
  const g = secaoPadrao('atrasadas');
  const atr = ordenar(tarefasPendentes().filter(g.teste), t => t.vencimento);
  if (!atr.length) return '';
  return '<div class="card pad0"><div class="sec-head" style="padding:10px 14px 2px"><span class="'+g.cls+'">'+g.icone+' '+g.nome+'</span> <span class="muted tiny">'+atr.length+'</span></div>'
    + '<div class="list" style="padding:0 10px 8px">'+atr.slice(0, 12).map(t => taskItemHTML(t, {planAdd:true, rollover:true})).join('')
    + (atr.length > 12 ? '<div class="tiny muted center" style="padding:6px">+'+(atr.length-12)+' na visão Tarefas</div>' : '')+'</div></div>';
}
/* Seção 4 — Próximos dias, recortado no fim da semana. */
function hojeSemanaHTML() {
  const g = secaoPadrao('proximos'), fim = fimSemana(hoje());
  const sem = ordenar(tarefasPendentes().filter(t => g.teste(t) && t.vencimento <= fim), t => t.vencimento).slice(0, 20);
  if (!sem.length) return '';
  return '<div class="card pad0"><div class="sec-head" style="padding:10px 14px 2px">'+g.icone+' '+g.nome+' <span class="muted tiny">até '+fmtDataCurta(fim)+'</span></div>'
    + '<div class="list" style="padding:0 10px 8px">'+sem.map(t => taskItemHTML(t, {planAdd:true})).join('')+'</div></div>';
}
/* Seção 5 — Backlog (#26): tarefas sem data nunca apareciam na tela Hoje e ficavam
   esquecidas. Aparecem aqui, recolhidas, prontas para serem puxadas ao dia. */
function hojeBacklogHTML() {
  const g = secaoPadrao('backlog');
  const bl = ordenar(tarefasPendentes().filter(g.teste), t => t.ordem||0);
  if (!bl.length) return '';
  return '<details class="help"><summary>'+g.icone+' '+g.nome+' ('+bl.length+') <span class="tiny muted">— '+g.regra+'</span></summary>'
    + '<div class="list">'+bl.slice(0, 20).map(t => taskItemHTML(t, {planAdd:true})).join('')
    + (bl.length > 20 ? '<div class="tiny muted center" style="padding:6px">+'+(bl.length-20)+' na visão Tarefas</div>' : '')+'</div></details>';
}
/* ---- KPI velocímetro por bloco (Etapa D) ---- */
function gaugeHTML(pct, label, sub, cor) {
  pct = clamp(pct, 0, 1); const c = Math.PI * 26, off = c * (1 - pct);
  return '<div class="gauge"><svg viewBox="0 0 64 40" width="76" height="46">'
    + '<path d="M6 34 A26 26 0 0 1 58 34" fill="none" stroke="var(--border)" stroke-width="7" stroke-linecap="round"/>'
    + '<path d="M6 34 A26 26 0 0 1 58 34" fill="none" stroke="'+cor+'" stroke-width="7" stroke-linecap="round" stroke-dasharray="'+c+'" stroke-dashoffset="'+off+'"/>'
    + '<text x="32" y="31" text-anchor="middle" font-size="13" font-weight="800" fill="var(--txt)">'+Math.round(pct*100)+'%</text></svg>'
    + '<div class="gl">'+esc(label)+'</div><div class="gs muted tiny">'+esc(sub)+'</div></div>';
}
function blocoGaugesHTML() {
  const bs = blocosPlano(hoje()); if (!bs.length) return '';
  return '<div class="gauges">' + bs.map(b => { const ts = tarefasDoBloco(b); const done = ts.filter(t => t.concluida).length;
    return gaugeHTML(ts.length ? done/ts.length : 0, b.titulo, done+'/'+ts.length+' feitas', corDoBloco(b)); }).join('') + '</div>';
}
/* velocímetro único do dia — % concluído entre as tarefas DO PLANO (ou, sem plano, entre as de hoje) */
function velocimetroDiaHTML() {
  const plano = planoDia();
  const base = plano ? planoTarefas() : T('tarefas').filter(t => !t.abandonada && t.vencimento === hoje());
  if (!base.length) return '';
  const done = base.filter(t => t.concluida).length;
  const pct = done / base.length;
  const cor = pct >= 1 ? 'var(--ok)' : pct >= 0.5 ? 'var(--acc)' : 'var(--warn)';
  return '<div class="gauges">' + gaugeHTML(pct, plano ? 'Plano do dia' : 'Concluídas hoje', done + ' de ' + base.length, cor) + '</div>';
}
/* ---- ações de bloco/tarefa ---- */
act('bloco-resumo', el => {
  const b = byId('blocos', el.dataset.id); if (!b) return;
  const ts = tarefasDoBloco(b);
  modal('<div class="bx-h"><div class="h2"><i class="fa-solid fa-cubes" aria-hidden="true"></i> '+esc(b.titulo)+'</div><button class="btn small" data-act="bloco-edit" data-id="'+b.id+'">Editar</button><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
    + '<p class="small muted" style="margin-top:0">'+horaDe(b.inicio)+'–'+horaDe(b.fim)+' · previsto '+fmtMin(blocoPrevistoMin(b))+' · tarefas '+fmtMin(blocoSomaMin(b))+(blocoEsticou(b)?' <span class="warn">(estica)</span>':'')+'</p>'
    + (b.area_id ? '<div class="row wrap" style="gap:6px;margin-bottom:8px">'+areaChipHTML(b.area_id)+'</div>' : '')
    + '<div class="list">'+(ts.length ? ts.map(t => taskItemHTML(t, {blocoMenu:true})).join('') : '<div class="tiny muted" style="padding:8px">Sem tarefas.</div>')+'</div>'
    + '<div class="bx-foot"><button class="btn danger" data-act="bloco-apagar" data-id="'+b.id+'"><i class="fa-solid fa-trash" aria-hidden="true"></i> Apagar bloco</button><span class="sp"></span><button class="btn" data-act="m-close">Fechar</button></div>');
});
act('bloco-apagar', el => confirmBox('Apagar este bloco? As tarefas voltam a ficar soltas (não são apagadas).', () => { apagarBloco(el.dataset.id); closeModal(true); render(); toast('Bloco apagado; tarefas soltas.', {icone:'<i class="fa-solid fa-trash" aria-hidden="true"></i>'}); }, {perigo:1, sim:'Apagar'}));
act('task-bloco-menu', el => {
  const t = byId('tarefas', el.dataset.id); if (!t) return;
  const outros = blocosPlano(hoje()).filter(b => b.id !== t.bloco_id && (b.area_id || null) === (t.area_id || null));
  modal('<div class="bx-h"><div class="h2">Mover "'+esc(t.titulo)+'"</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
    + '<div class="fabmenu">'
    + (outros.length ? outros.map(b => '<button data-act="task-mover-bloco" data-id="'+t.id+'" data-b="'+b.id+'"><span class="em"><i class="fa-solid fa-cubes" aria-hidden="true"></i></span>'+esc(b.titulo)+' <span class="muted tiny">'+horaDe(b.inicio)+'</span></button>').join('') : '<div class="tiny muted" style="padding:6px">Não há outro bloco hoje.</div>')
    + '<button data-act="task-tirar-dia" data-id="'+t.id+'"><span class="em"><i class="fa-solid fa-arrow-up-from-bracket" aria-hidden="true"></i></span>Tirar do dia (vira solta)</button>'
    + '</div>');
});
act('task-mover-bloco', el => { dbPatch('tarefas', el.dataset.id, { bloco_id: el.dataset.b }); closeModal(); render(); });
act('task-tirar-dia', el => { dbPatch('tarefas', el.dataset.id, { bloco_id: null }); closeModal(); render(); toast('Tarefa tirada do dia.', {icone:'<i class="fa-solid fa-arrow-up-from-bracket" aria-hidden="true"></i>'}); });

/* ---- agenda do dia (05h–24h) ---- */
const H_INI = 5, H_FIM = 24, PXH = 52;
function agendaDiaHTML(data) {
  data = data || hoje();
  let horas = '';
  for (let h = H_INI; h < H_FIM; h++) horas += '<div class="tl-hour" data-act="bloco-novo-hora" data-data="'+data+'" data-h="'+h+'"><span class="hh">'+pad2(h)+'h</span></div>';
  let evs = '';
  // blocos de PLANEJAMENTO: posição/altura com esticamento e empurrão; clique = resumo
  for (const { b, iniMs, fimMs, esticou } of blocosPlanoEsticados(data)) {
    const di = new Date(iniMs);
    const top = (di.getHours() - H_INI) * PXH + di.getMinutes() * PXH / 60;
    const alt = Math.max(20, (fimMs - iniMs) / 36e5 * PXH - 2);
    const cor = corDoBloco(b); const ts = tarefasDoBloco(b);
    evs += '<div class="tl-ev" data-act="bloco-resumo" data-id="'+b.id+'" style="top:'+top+'px;height:'+alt+'px;background:'+cor+'1f;border-color:'+cor+'66;color:'+cor+'">'
      + '<i class="fa-solid fa-cubes" aria-hidden="true"></i> '+esc(b.titulo)+'<div class="t">'+hhmm(iniMs)+'–'+hhmm(fimMs)+(esticou?' · esticou':'')+' · '+ts.filter(t=>t.concluida).length+'/'+ts.length+'</div></div>';
  }
  // blocos ANTIGOS (1 tarefa / rotina / timer): desenho original; clique = editar
  for (const b of blocosDoDia(data).filter(b => !ehBlocoAgenda(b))) {
    const ini = new Date(b.inicio), fim = new Date(b.fim);
    const top = (ini.getHours() - H_INI) * PXH + ini.getMinutes() * PXH / 60;
    const alt = Math.max(20, (fim - ini) / 36e5 * PXH - 2);
    const cor = corArea(b.area_id);
    evs += '<div class="tl-ev" data-act="bloco-edit" data-id="'+b.id+'" style="top:'+top+'px;height:'+alt+'px;background:'+cor+'1f;border-color:'+cor+'66;color:'+cor+'">'
      + (b.foco?'<i class="fa-solid fa-bullseye" aria-hidden="true"></i> ':'')+esc(b.titulo)+'<div class="t">'+horaDe(b.inicio)+'–'+horaDe(b.fim)+(b.tempo_real_min?' · real '+fmtMin(b.tempo_real_min):'')+'</div></div>';
  }
  for (const t of tarefasPendentes().filter(t => t.vencimento === data && t.hora)) {
    const [h, m] = t.hora.split(':').map(Number);
    if (h < H_INI) continue;
    const top = (h - H_INI) * PXH + (m||0) * PXH / 60;
    evs += '<div class="tl-task" style="top:'+top+'px" title="tarefa com hora">'
      + '<span data-act="task-open" data-id="'+t.id+'" style="flex:1"><i class="fa-solid fa-alarm-clock" aria-hidden="true"></i> '+fmtHora(t.hora)+' · '+esc(t.titulo)+'</span>'
      + '<button class="iconbtn" data-act="task-to-bloco" data-id="'+t.id+'" title="virar bloco com duração">⤵</button></div>';
  }
  let agora = '';
  if (data === hoje()) {
    const n = new Date();
    if (n.getHours() >= H_INI) agora = '<div class="tl-now" style="top:'+((n.getHours()-H_INI)*PXH + n.getMinutes()*PXH/60)+'px"></div>';
  }
  return '<div class="tl-wrap"><div class="timeline" data-agenda-dia="'+data+'">'+horas+evs+agora+'</div></div>';
}
act('bloco-novo-hora', (el, e) => {
  if (e.target.closest('.tl-ev,.tl-task')) return;
  blocoModal(null, { data: el.dataset.data, inicio: pad2(el.dataset.h)+':00', fim: pad2(Math.min(23, Number(el.dataset.h)+1))+':00' });
});
act('task-to-bloco', el => {
  const t = byId('tarefas', el.dataset.id); if (!t || !t.hora) return;
  const dur = Number(t.estimativa_min) || 60;
  const ini = isoLocal(t.vencimento, t.hora);
  const b = dbUpsert('blocos', { titulo: t.titulo, area_id: t.area_id, projeto_id: t.projeto_id, tarefa_id: t.id,
    inicio: ini, fim: new Date(new Date(ini).getTime() + dur*60000).toISOString(), foco: false });
  toast('Bloco criado na agenda', {icone:'<i class="fa-solid fa-calendar" aria-hidden="true"></i>', undo: () => { dbDelete('blocos', b.id); render(); }});
  render();
});
function blocoModal(b, defs) {
  const v = b ? { titulo:b.titulo, area_id:b.area_id||'', data: dISO(new Date(b.inicio)), inicio: horaDe(b.inicio), fim: horaDe(b.fim), foco: !!b.foco }
              : { data: hoje(), inicio:'09:00', fim:'10:00', ...(defs||{}) };
  const fields = [
    {k:'titulo', l:'Título', req:1, foco:1, ph:'ex.: Deep work — projeto X'},
    {k:'area_id', t:'sel', l:'Área', opts: optsAreas()},
    {k:'data', t:'date', l:'Data', meia:1},
    {k:'inicio', t:'time', l:'Início', meia:1},
    {k:'fim', t:'time', l:'Fim', meia:1},
    {k:'foco', t:'chk', l:'Bloco de foco 🎯'}
  ];
  editModal({ titulo: b ? 'Editar bloco' : 'Novo bloco', fields, vals: v,
    onSave: nv => {
      if (!nv.inicio || !nv.fim) { toast('Defina início e fim.'); return; }
      if (nv.fim <= nv.inicio) { toast('A hora de fim precisa ser depois do início.'); return; }
      const row = { id: b ? b.id : undefined, titulo: nv.titulo, area_id: nv.area_id||null, projeto_id: null,
        tarefa_id: null, inicio: isoLocal(nv.data, nv.inicio), fim: isoLocal(nv.data, nv.fim),
        tempo_real_min: b ? b.tempo_real_min : null, foco: !!nv.foco, template: b ? b.template : null };
      dbUpsert('blocos', row); render();
    },
    onDelete: b ? () => { const bkp = {...b}; dbDelete('blocos', b.id); render();
      toast('Bloco excluído.', {undo: () => { dbUpsert('blocos', bkp); render(); }}); } : null });
}
act('bloco-edit', el => blocoModal(byId('blocos', el.dataset.id)));
act('qa-bloco', () => { closeModal(); blocoModal(null); });

/* ---- TIMER persistente (livre / pomodoro / foco — regra 7) ---- */
const TIMER_LS = 'lifeos.timer';
let TIMER = null;
try { TIMER = JSON.parse(localStorage.getItem(TIMER_LS) || 'null'); } catch(_) {}
const timerSalvar = () => { if (TIMER) localStorage.setItem(TIMER_LS, JSON.stringify(TIMER)); else localStorage.removeItem(TIMER_LS); };
function beep() {
  try { const ctx = new (window.AudioContext||window.webkitAudioContext)(); const o = ctx.createOscillator(), g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination); o.frequency.value = 880; g.gain.value = .07; o.start();
    setTimeout(() => { o.stop(); ctx.close(); }, 300);
  } catch(_) {}
  if (navigator.vibrate) navigator.vibrate(180);
}
function timerIniciar(o) {
  const cfgF = Number(getCfg('pomo_foco',15)), cfgP = Number(getCfg('pomo_pausa',5));
  TIMER = { modo: o.modo||'livre', inicio: Date.now(), inicioFase: Date.now(), fase:'foco', acumFoco: 0,
    rotulo: o.rotulo || (o.modo==='pomo'?'Pomodoro':o.modo==='foco'?'Foco':'Tempo livre'),
    tarefa_id: o.tarefa_id||null, area_id: o.area_id||null, alvoFoco: cfgF, alvoPausa: cfgP, alvoMin: o.alvoMin||null };
  timerSalvar(); renderTimerPill();
  if (o.modo === 'foco') abrirFoco();
}
/* Pomodoro geral: toda tarefa concluída durante a fase de foco entra no ciclo (sem vínculo com uma tarefa) */
function pomoRegistrarConclusao(t) {
  if (!TIMER || TIMER.modo !== 'pomo' || TIMER.fase !== 'foco') return;
  (TIMER.concluidas = TIMER.concluidas || []).push({id: t.id, titulo: t.titulo}); timerSalvar(); renderTimerPill();
}
const pomoConcluidas = () => (TIMER && TIMER.concluidas) || [];
function timerMinTrabalhados() {
  if (!TIMER) return 0;
  if (TIMER.modo === 'pomo') return (TIMER.acumFoco||0) + (TIMER.fase==='foco' ? (Date.now()-TIMER.inicioFase)/60000 : 0);
  return (Date.now() - TIMER.inicio) / 60000;
}
function textoTimer() {
  if (!TIMER) return '';
  if (TIMER.modo === 'pomo') {
    const alvo = (TIMER.fase==='foco' ? TIMER.alvoFoco : TIMER.alvoPausa) * 60;
    const resta = Math.max(0, alvo - (Date.now()-TIMER.inicioFase)/1000);
    return (TIMER.fase==='foco'?'':'☕ ') + fmtDur(resta);
  }
  return fmtDur((Date.now() - TIMER.inicio)/1000);
}
function timerParar(salvar) {
  if (!TIMER) return;
  const t = TIMER, min = Math.round(timerMinTrabalhados());
  TIMER = null; timerSalvar(); renderTimerPill();
  fecharFoco();
  if (salvar && min >= 1) {
    const fim = new Date(), ini = new Date(fim.getTime() - min*60000);
    const tarefa = t.tarefa_id ? byId('tarefas', t.tarefa_id) : null;
    dbUpsert('blocos', { titulo: t.rotulo, area_id: t.area_id || (tarefa ? tarefa.area_id : null),
      projeto_id: tarefa ? tarefa.projeto_id : null, tarefa_id: t.tarefa_id,
      inicio: ini.toISOString(), fim: fim.toISOString(), tempo_real_min: min, foco: t.modo === 'foco' });
    toast(' ' + fmtMin(min) + ' registrados' + (t.modo==='foco' ? ' em foco' : '') + '.');
    if (tarefa && !tarefa.concluida) {
      modal('<div class="bx-h"><div class="h2">Bloco encerrado</div></div>'
        + '<p>Concluir a tarefa <b>'+esc(tarefa.titulo)+'</b>?</p>'
        + '<div class="bx-foot"><button class="btn ghost" data-act="m-close">Ainda não</button>'
        + '<button class="btn primary" data-act="timer-concluir-tarefa" data-id="'+tarefa.id+'"><i class="fa-solid fa-check" aria-hidden="true"></i> Concluir</button></div>');
    }
  } else if (!salvar) toast('Timer descartado.');
  render();
}
act('timer-concluir-tarefa', el => { closeModal(); concluirTarefa(el.dataset.id); });
function renderTimerPill() {
  const el = $('#timerpill'); if (!el) return;
  if (!TIMER) { el.style.display = 'none'; el.innerHTML = ''; return; }
  el.style.display = 'block'; el.setAttribute('aria-live', 'polite');
  el.innerHTML = '<div class="pill" data-act="timer-abrir" role="button" tabindex="0" aria-label="Abrir timer"><span>'+(TIMER.modo==='pomo'?'<i class="fa-solid fa-apple-whole" aria-hidden="true"></i>':TIMER.modo==='foco'?'<i class="fa-solid fa-bullseye" aria-hidden="true"></i>':'<i class="fa-solid fa-stopwatch" aria-hidden="true"></i>')+'</span>'
    + '<b id="tp-tempo">'+textoTimer()+'</b><span class="lbl">'+esc(TIMER.rotulo)+(pomoConcluidas().length ? ' · '+pomoConcluidas().length+(pomoConcluidas().length===1?' feita':' feitas') : '')+'</span></div>';
}
act('timer-abrir', () => {
  if (!TIMER) return;
  modal('<div class="bx-h"><div class="h2">'+(TIMER.modo==='pomo'?'<i class="fa-solid fa-apple-whole" aria-hidden="true"></i> Pomodoro':TIMER.modo==='foco'?'<i class="fa-solid fa-bullseye" aria-hidden="true"></i> Foco':'<i class="fa-solid fa-stopwatch" aria-hidden="true"></i> Timer')+'</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
    + '<div class="center" style="margin:8px 0 16px"><div style="font-size:42px;font-weight:800;font-variant-numeric:tabular-nums" id="tm-big">'+textoTimer()+'</div>'
    + '<div class="muted small">'+esc(TIMER.rotulo)+(TIMER.modo==='pomo'?' · ciclo de '+TIMER.alvoFoco+'/'+TIMER.alvoPausa+' min':'')+'</div></div>'
    + (pomoConcluidas().length ? '<div class="small" style="margin:0 0 12px"><b>Concluídas neste ciclo</b><ul style="margin:4px 0 0 18px">'+pomoConcluidas().map(x => '<li>'+esc(x.titulo)+'</li>').join('')+'</ul></div>' : '')
    + '<div class="col">'
    + '<button class="btn primary big" data-act="timer-stop-salvar"><i class="fa-solid fa-check" aria-hidden="true"></i> Parar e salvar ('+fmtMin(timerMinTrabalhados())+')</button>'
    + (TIMER.modo!=='pomo' ? '<button class="btn big" data-act="timer-tela-cheia"><i class="fa-solid fa-bullseye" aria-hidden="true"></i> Tela cheia</button>' : '')
    + '<button class="btn ghost big" data-act="timer-descartar"><i class="fa-solid fa-trash" aria-hidden="true"></i> Descartar</button></div>');
});
act('timer-stop-salvar', () => { closeModal(); timerParar(true); });
act('timer-descartar', () => { closeModal(); timerParar(false); });
act('timer-tela-cheia', () => { closeModal(); abrirFoco(); });
act('timer-start', el => {
  const sel = $('#tm-tarefa');
  const tid = sel && sel.value || null;
  const tarefa = tid ? byId('tarefas', tid) : null;
  timerIniciar({ modo: el.dataset.m, tarefa_id: tid, rotulo: tarefa ? tarefa.titulo : undefined, area_id: tarefa ? tarefa.area_id : null });
  render();
});

/* foco em tela cheia (atrito positivo para sair) */
function abrirFoco() {
  fecharFoco();
  const f = document.createElement('div');
  f.className = 'focus-full'; f.id = 'focofull';
  document.body.appendChild(f);
  desenharFoco();
}
function fecharFoco() { const f = $('#focofull'); if (f) f.remove(); }
function desenharFoco() {
  const f = $('#focofull'); if (!f || !TIMER) { fecharFoco(); return; }
  const alvo = (TIMER.alvoMin || (TIMER.modo==='pomo' ? (TIMER.fase==='foco'?TIMER.alvoFoco:TIMER.alvoPausa) : 50)) * 60;
  const el = TIMER.modo==='pomo' ? (Date.now()-TIMER.inicioFase)/1000 : (Date.now()-TIMER.inicio)/1000;
  f.innerHTML = '<div class="muted small">'+(TIMER.fase==='pausa'?'<i class="fa-solid fa-mug-hot" aria-hidden="true"></i> pausa':'<i class="fa-solid fa-bullseye" aria-hidden="true"></i> em foco')+'</div>'
    + '<div class="ringwrap">'+svgAnel(Math.min(1, el/alvo), {r:108, sw:11, cor: TIMER.fase==='pausa'?'var(--ok)':'var(--acc)'})
    + '<div class="mid"><div class="tm">'+textoTimer()+'</div><div class="muted small" style="max-width:200px">'+esc(TIMER.rotulo)+'</div></div></div>'
    + '<div class="row"><button class="btn" data-act="foco-sair">Sair</button><button class="btn primary" data-act="timer-stop-salvar"><i class="fa-solid fa-check" aria-hidden="true"></i> Concluir bloco</button></div>';
}
act('foco-sair', () => {
  modal('<div class="bx-h"><div class="h2">Sair do foco?</div></div><p class="muted small" style="margin-top:0">Sem punição — mas que tal mais 5 minutos?</p>'
    + '<div class="bx-foot"><button class="btn ghost" data-act="m-close">Continuar focado</button>'
    + '<button class="btn" data-act="foco-minimizar">Minimizar (timer segue)</button>'
    + '<button class="btn primary" data-act="timer-stop-salvar">Parar e salvar</button></div>');
});
act('foco-minimizar', () => { closeModal(); fecharFoco(); });
setInterval(() => {
  if (!TIMER) return;
  const tp = $('#tp-tempo'); if (tp) tp.textContent = textoTimer();
  const big = $('#tm-big'); if (big) big.textContent = textoTimer();
  if ($('#focofull')) desenharFoco();
  if (TIMER.modo === 'pomo') {
    const alvo = (TIMER.fase==='foco' ? TIMER.alvoFoco : TIMER.alvoPausa) * 60;
    if ((Date.now() - TIMER.inicioFase)/1000 >= alvo) {
      beep();
      if (TIMER.fase === 'foco') { TIMER.acumFoco = (TIMER.acumFoco||0) + TIMER.alvoFoco; TIMER.fase = 'pausa'; const n = pomoConcluidas().length; toast('Foco completo! ' + (n ? n + (n===1?' tarefa concluída':' tarefas concluídas') + ': ' + esc(pomoConcluidas().map(x => x.titulo).join(', ')) : 'Nenhuma tarefa concluída neste ciclo') + '. Pausa de '+TIMER.alvoPausa+' min', {ms: 7000}); TIMER.concluidas = []; }
      else { TIMER.fase = 'foco'; toast(' De volta ao foco!'); }
      TIMER.inicioFase = Date.now(); timerSalvar(); renderTimerPill();
    }
  }
}, 1000);

/* ---- TELA HOJE ---- */
function timerCardHTML() {
  if (TIMER) {
    return '<div class="card"><div class="row"><span style="font-size:20px">'+(TIMER.modo==='pomo'?'<i class="fa-solid fa-apple-whole" aria-hidden="true"></i>':TIMER.modo==='foco'?'<i class="fa-solid fa-bullseye" aria-hidden="true"></i>':'<i class="fa-solid fa-stopwatch" aria-hidden="true"></i>')+'</span>'
      + '<div class="grow"><b id="tm-big">'+textoTimer()+'</b><div class="tiny muted">'+esc(TIMER.rotulo)+'</div></div>'
      + '<button class="btn small primary" data-act="timer-stop-salvar"><i class="fa-solid fa-check" aria-hidden="true"></i> Parar</button>'
      + '<button class="btn small" data-act="timer-tela-cheia"><i class="fa-solid fa-bullseye" aria-hidden="true"></i></button></div></div>';
  }
  const tarefasHoje = tarefasPendentes().filter(t => t.vencimento && t.vencimento <= hoje());
  return '<div class="card"><div class="row wrap">'
    + '<select class="select" id="tm-tarefa" style="flex:1;min-width:150px"><option value=""> Timer — vincular tarefa (opcional)</option>'
    + tarefasHoje.map(t => '<option value="'+t.id+'">'+esc(t.titulo)+'</option>').join('') + '</select>'
    + '<button class="btn" data-act="timer-start" data-m="livre"><i class="fa-solid fa-play" aria-hidden="true"></i> Livre</button>'
    + '<button class="btn" data-act="timer-start" data-m="pomo"><i class="fa-solid fa-apple-whole" aria-hidden="true"></i> Pomodoro</button>'
    + '<button class="btn" data-act="timer-start" data-m="foco"><i class="fa-solid fa-bullseye" aria-hidden="true"></i> Foco</button></div></div>';
}
reg('hoje', {
  titulo: 'Hoje',
  render: () => {
    const h = new Date().getHours();
    const nome = getCfg('nome','');
    const saud = (h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite') + (nome ? ', ' + esc(nome) : '') + '!';
    const pend = tarefasPendentes();
    const atrasadas = pend.filter(t => t.vencimento && t.vencimento < hoje());
    const deHoje = pend.filter(t => t.vencimento === hoje());
    const habPend = habitosAtivos().filter(hb => (hb.tipo === 'semanal' ? !regDoDia(hb) : (diaAtivo(hb, hoje()) && !diaFeito(hb, hoje())))).length;
    const cap = capacidadeDia();
    let html = '<div class="h1">'+saud+'</div>'
      + '<p class="muted small" style="margin:-2px 0 12px">'+ucfirst(fmtData(hoje(),{semHoje:1}))+' · '
      + deHoje.length+' tarefa'+(deHoje.length===1?'':'s')+' hoje'+(atrasadas.length?' <span class="err">(+'+atrasadas.length+' atrasadas)</span>':'')
      + ' · '+habPend+' rotina'+(habPend===1?'':'s')+' pendente'+(habPend===1?'':'s')+' · '+fmtMin(cap.min)+' no plano</p>';
    for (const fn of HojeExtras.alertas) { try { html += fn() || ''; } catch(e) {} }
    if (window.ritualBotoesHTML) html += ritualBotoesHTML();
    html += capacidadeHTML() + velocimetroDiaHTML();
    if (window.insightDoDiaHTML) { try { html += insightDoDiaHTML() || ''; } catch(e) {} }
    html += '<div class="grid2"><div>'
      + '<div class="card">'+quickAddHTML({def_venc: hoje(), ph:'+ nova tarefa… (ex.: ligar médico hoje 15h d30 p2)'})+'</div>'
      + hojePlanoHTML()
      + hojeForaPlanoHTML();
    for (const fn of HojeExtras.cartoes) { try { html += fn() || ''; } catch(e) {} }
    html += '</div><div>'
      + hojeAtrasadasHTML()
      + hojeSemanaHTML()
      + hojeBacklogHTML()
      + '<div class="card"><div class="h3"><i class="fa-solid fa-repeat" aria-hidden="true"></i> Rotinas de hoje</div>'+(habitoChipsHTML() || '<span class="muted small">Nenhuma rotina ativa.</span>')+'</div>'
      + timerCardHTML() + '</div></div>';
    return html;
  },
  mount: () => {
    if (window._qaRefoco) { window._qaRefoco = false; const i = qaInp(qaAtiva()); if (i) i.focus(); }
  }
});
/* ════════════════ ETAPA 6 — RITUAL DIÁRIO (planejar / encerrar — opcional, sem punição) ════════════════ */
const diaRow = data => byId('dias', data || hoje());
function ritualBotoesHTML() {
  const d = diaRow() || {};
  // flex-basis + wrap: lado a lado quando cabe, empilhados em telas estreitas
  // (com nowrap no .btn, forçá-los em uma linha só estourava a largura em 320px)
  return '<div class="row wrap" style="margin-bottom:14px">'
    + '<button class="btn '+(d.planejado?'ok':'primary')+'" data-act="ritual-planejar" style="flex:1 1 150px">'+(d.planejado?'<i class="fa-solid fa-check" aria-hidden="true"></i> Dia planejado':'<i class="fa-solid fa-play" aria-hidden="true"></i> Planejar o dia')+'</button>'
    + '<button class="btn '+(d.encerrado?'ok':'')+'" data-act="ritual-encerrar" style="flex:1 1 150px">'+(d.encerrado?'<i class="fa-solid fa-check" aria-hidden="true"></i> Dia encerrado':'<i class="fa-solid fa-square" aria-hidden="true"></i> Encerrar o dia')+'</button></div>';
}
/* ---- Planejar o dia — SELEÇÃO DE PROJETOS + CORTE DE 8h (sem blocos, sem SQL) ----
   Abre com os projetos que têm tarefa para HOJE já marcados. A lista é montada por
   prioridade da TAREFA (P1→P4) → menor duração (projeto só agrupa/desempata) e cortada
   no limite da janela útil (padrão 8h): o que passa fica "fora do plano" (mas continua
   sendo de hoje). Atrasadas e a semana ficam em seções próprias na tela Hoje, de onde
   você pode enviar ao plano quando quiser. O plano é salvo em `configuracoes` (chave
   plano_dia): { data, projetos: [chaves selecionadas], ordem: [ids no plano] }. */
function planoDia() { const p = getCfg('plano_dia', null); return (p && p.data === spHoje() && Array.isArray(p.ordem)) ? p : null; }
function salvarPlanoDia(projetos, ordem) { setCfg('plano_dia', { data: spHoje(), projetos, ordem }); }
function janelaMin() { return Math.max(1, Number(getCfg('janela_util', 8))) * 60; }
/* ---- Passo 1 do ritual: decidir as atrasadas (#23) ----
   Atrasadas ficavam fora do "Planejar o dia" e eram esquecidas. Agora são a
   PRIMEIRA decisão: o usuário escolhe quais entram no dia; as escolhidas passam
   a valer como tarefas de hoje e seguem, daí em diante, todas as regras atuais
   (prioridade → duração, corte na janela útil). As não escolhidas continuam
   atrasadas, intactas, para decidir depois na tela Hoje. */
function planejarDia() {
  const atrasadas = ordenar(tarefasPendentes().filter(t => t.vencimento && t.vencimento < spHoje()), t => t.vencimento);
  window._planAtr = { lista: atrasadas, sel: new Set() };
  MissaoUI.iniciarPlano();
  if (!atrasadas.length) { MissaoUI.planejar(); return; } // missão do dia e, depois dela, os projetos
  modal('<div id="plan-box"></div>', { onMount: () => planAtrasadasDraw(), fixo: true });
}
function planAtrasadasDraw() {
  const box = $('#plan-box'); if (!box) return;
  const A = window._planAtr;
  const linha = t => {
    const on = A.sel.has(t.id), proj = byId('projetos', t.projeto_id), dias = diffDias(t.vencimento, spHoje());
    return '<div class="item" data-act="plan-atr-tog" data-id="'+t.id+'">'
      + '<span class="check p'+(t.prioridade||4)+(on?' ck':'')+'" style="pointer-events:none"></span>'
      + '<div class="grow"><div class="ttl">'+esc(t.titulo)+'</div><div class="sub">'
      + '<span class="err">'+dias+' dia'+(dias===1?'':'s')+' atrás</span>'
      + (proj ? ' · '+projLabelHTML(proj) : '') + ' · P'+(t.prioridade||4)+' · <i class="fa-solid fa-hourglass-half" aria-hidden="true"></i> '+fmtMin(estMin(t))+'</div></div></div>';
  };
  const escolhidas = A.lista.filter(t => A.sel.has(t.id));
  const soma = sum(escolhidas.map(estMin)), janela = janelaMin();
  box.innerHTML = '<div class="bx-h"><div class="h2"><i class="fa-solid fa-sun" aria-hidden="true"></i> '+MissaoUI.passoPlano('atrasadas')+'Atrasadas</div><button class="iconbtn" data-act="m-close" aria-label="Fechar"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
    + '<p class="muted small" style="margin-top:0">Antes de montar o dia: <b>quais destas '+A.lista.length+' atrasada'+(A.lista.length===1?'':'s')+' entram hoje?</b> '
    + 'As escolhidas passam a valer como tarefas de hoje e seguem as regras normais do planejamento. As demais continuam atrasadas — dá para decidir depois na tela Hoje.</p>'
    + '<div class="row wrap" style="gap:6px;margin-bottom:8px"><button class="btn small" data-act="plan-atr-todas">Selecionar todas</button>'
    + '<button class="btn small ghost" data-act="plan-atr-nenhuma">Nenhuma</button><span class="sp"></span>'
    + '<span class="small '+(soma > janela ? 'err' : 'muted')+'">'+escolhidas.length+' escolhida'+(escolhidas.length===1?'':'s')+' · <i class="fa-solid fa-hourglass-half" aria-hidden="true"></i> '+fmtMin(soma)+'</span></div>'
    + '<div class="card pad0"><div class="list" style="padding:0 10px;max-height:46vh;overflow:auto">'+A.lista.map(linha).join('')+'</div></div>'
    + '<div class="bx-foot"><button class="btn ghost" data-act="m-close">Cancelar</button>'
    + '<button class="btn primary big" data-act="plan-atr-ok">Continuar <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button></div>';
}
act('plan-atr-tog', el => { const A = window._planAtr, id = el.dataset.id;
  if (A.sel.has(id)) A.sel.delete(id); else A.sel.add(id); planAtrasadasDraw(); });
act('plan-atr-todas', () => { const A = window._planAtr; A.lista.forEach(t => A.sel.add(t.id)); planAtrasadasDraw(); });
act('plan-atr-nenhuma', () => { window._planAtr.sel.clear(); planAtrasadasDraw(); });
act('plan-atr-ok', () => MissaoUI.planejar());

/* ---- Passo 2: projetos + corte da janela (regras atuais, inalteradas) ---- */
function planejarProjetos() {
  const A = window._planAtr || { sel: new Set() };
  // as atrasadas escolhidas entram no mesmo bolo das de hoje
  const doDia = tarefasPendentes().filter(t => t.vencimento === spHoje() || A.sel.has(t.id) || MissaoUI.noPlano(t));
  const grupos = {};
  for (const t of doDia) { const k = t.projeto_id || '__none__'; (grupos[k] = grupos[k] || []).push(t); }
  const chaves = Object.keys(grupos).sort((a, b) => (a === '__none__') - (b === '__none__')
    || (byId('projetos', a) ? norm(byId('projetos', a).nome) : '').localeCompare(byId('projetos', b) ? norm(byId('projetos', b).nome) : ''));
  const veioDoPasso1 = !!$('#plan-box');   // já existe caixa aberta: reaproveita em vez de empilhar
  if (!chaves.length && MissaoUI.concluirSoMissao()) return;
  if (!chaves.length) {
    const vazio = '<div class="bx-h"><div class="h2"><i class="fa-solid fa-sun" aria-hidden="true"></i> Planejar o dia</div><button class="iconbtn" data-act="m-close" aria-label="Fechar"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
      + '<div class="empty"><span class="em"><i class="fa-solid fa-cloud-sun" aria-hidden="true"></i></span>Nenhuma tarefa com vencimento hoje.'
      + (A.lista && A.lista.length ? '<br>Você deixou todas as atrasadas de fora — volte e escolha alguma, ou crie tarefas para hoje.' : '<br>Crie tarefas para hoje (ou envie atrasadas/da semana ao plano) e volte aqui.')
      + '</div><div class="bx-foot">'
      + (A.lista && A.lista.length ? '<button class="btn ghost" data-act="plan-voltar-atr"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i> Atrasadas</button><span class="sp"></span>' : '')
      + '<button class="btn primary" data-act="m-close">Fechar</button></div>';
    if (veioDoPasso1) $('#plan-box').innerHTML = vazio; else modal(vazio);
    return;
  }
  const ant = planoDia();
  const previas = ant && Array.isArray(ant.projetos) ? ant.projetos.filter(k => grupos[k]) : null;
  const sel = new Set(previas && previas.length ? previas : chaves);   // tudo marcado por padrão
  window._plan = { grupos, chaves, sel };
  if (veioDoPasso1) planDraw();
  else modal('<div id="plan-box"></div>', { onMount: () => planDraw(), fixo: true });
}
act('plan-voltar-atr', () => planAtrasadasDraw());
/* tarefas dos projetos selecionados, já na ordem do dia */
function _planOrdenado() { const P = window._plan; return P.chaves.filter(k => P.sel.has(k)).flatMap(k => P.grupos[k]).slice().sort(ordDia); }
/* corte pela janela: enche na ordem até estourar; garante ao menos a 1ª. Retorna índice de corte + soma no plano */
function _planCorte(tarefas, janela) {
  let soma = 0, cut = tarefas.length;
  for (let i = 0; i < tarefas.length; i++) { const d = estMin(tarefas[i]); if (i === 0 || soma + d <= janela) soma += d; else { cut = i; break; } }
  return { cut, soma };
}
function planDraw() {
  const box = $('#plan-box'); if (!box) return;
  const P = window._plan, janela = janelaMin();
  const chips = P.chaves.map(k => {
    const proj = k === '__none__' ? null : byId('projetos', k); const on = P.sel.has(k);
    return '<button class="chip mini'+(on?' sel':'')+'" data-act="plan-proj" data-k="'+esc(k)+'">'+(on?'<i class="fa-solid fa-check" aria-hidden="true"></i> ':'')
      + (proj ? projLabelHTML(proj) : '<i class="fa-solid fa-inbox" aria-hidden="true"></i> Sem projeto')+' <span class="muted tiny">'+P.grupos[k].length+'</span></button>';
  }).join(' ');
  const tarefas = _planOrdenado();
  const { cut, soma } = _planCorte(tarefas, janela);
  const linha = (t, dentro) => { const proj = byId('projetos', t.projeto_id);
    return '<div class="item" style="cursor:default;opacity:'+(dentro?1:.5)+'">'
      + '<span class="check p'+(t.prioridade||4)+'" style="pointer-events:none"></span>'
      + '<div class="grow"><div class="ttl">'+esc(t.titulo)+'</div><div class="sub">'
      + (proj ? projLabelHTML(proj)+' · ' : '') + 'P'+(t.prioridade||4)+' · <i class="fa-solid fa-hourglass-half" aria-hidden="true"></i> '+fmtMin(estMin(t))+'</div></div></div>'; };
  let lista = '';
  tarefas.forEach((t, i) => {
    if (i === cut) lista += '<div class="tiny center" style="padding:7px 6px;color:var(--warn);border-top:1px dashed var(--border)">— limite de '+fmtMin(janela)+' atingido · o que segue fica fora do plano —</div>';
    lista += linha(t, i < cut);
  });
  const foraN = tarefas.length - cut, over = soma > janela;
  const A = window._planAtr || { lista: [], sel: new Set() };
  const temPasso1 = !!(A.lista && A.lista.length);
  box.innerHTML = '<div class="bx-h"><div class="h2"><i class="fa-solid fa-sun" aria-hidden="true"></i> '+MissaoUI.passoPlano('projetos')+'Planejar o dia</div><button class="iconbtn" data-act="m-close" aria-label="Fechar"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
    + (temPasso1 ? '<div class="banner '+(A.sel.size?'acc':'warn')+'">'+(A.sel.size
        ? '<i class="fa-solid fa-alarm-clock" aria-hidden="true"></i><span class="bn-t">'+A.sel.size+' atrasada'+(A.sel.size===1?'':'s')+' entra'+(A.sel.size===1?'':'m')+' no dia — passam a valer como de hoje ao confirmar.'
        : '<i class="fa-solid fa-alarm-clock" aria-hidden="true"></i><span class="bn-t">Nenhuma atrasada escolhida — elas continuam atrasadas.')
      + '</span><button class="btn small ghost" data-act="plan-voltar-atr">rever</button></div>' : '') + MissaoUI.planoAvisoHTML()
    + '<p class="muted small" style="margin-top:0">Escolha os projetos do dia (todos já vêm marcados). A lista é montada por <b>prioridade da tarefa</b> <i class="fa-solid fa-arrow-right" aria-hidden="true"></i> menor duração, até o limite de <b>'+fmtMin(janela)+'</b>. O que passar fica <b>fora do plano</b> (mas continua de hoje).</p>'
    + '<div class="row wrap" style="gap:6px;margin-bottom:10px">'+(chips || '<span class="tiny muted">Nenhum projeto com tarefa hoje.</span>')+'</div>'
    + '<div class="card pad0"><div class="list" style="padding:0 10px;max-height:44vh;overflow:auto">'
    + (lista || '<div class="empty" style="padding:16px"><span class="em"><i class="fa-solid fa-cloud-sun" aria-hidden="true"></i></span>Nenhuma tarefa nos projetos escolhidos.</div>')+'</div></div>'
    + '<div class="row" style="margin:8px 0"><span class="small '+(over?'err':'ok')+'">No plano: '+fmtMin(soma)+' / '+fmtMin(janela)+(over?' — acima do limite <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>':'')+'</span>'
    + '<span class="sp"></span>'+(foraN?'<span class="small muted">'+foraN+' fora do plano</span>':'')+'</div>'
    + '<div class="bx-foot"><button class="btn ghost" data-act="m-close">Cancelar</button><button class="btn primary big" data-act="plan-concluir"'+(cut?'':' disabled')+'><i class="fa-solid fa-check" aria-hidden="true"></i> Montar lista do dia</button></div>';
}
act('plan-proj', el => { const P = window._plan; const k = el.dataset.k; if (P.sel.has(k)) P.sel.delete(k); else P.sel.add(k); planDraw(); });
act('plan-concluir', () => {
  const P = window._plan, janela = janelaMin();
  const A = window._planAtr || { sel: new Set() };
  const tarefas = _planOrdenado();
  const { cut } = _planCorte(tarefas, janela);
  const ordem = tarefas.slice(0, cut).map(t => t.id);   // só o que coube no limite entra no plano
  // só agora as atrasadas escolhidas viram tarefas de hoje: cancelar no meio não mexe em nada
  let repro = 0;
  for (const t of tarefas) if (A.sel.has(t.id) && t.vencimento !== spHoje()) { dbPatch('tarefas', t.id, recMover(t, spHoje())); repro++; }
  salvarPlanoDia([...P.sel], ordem);
  MissaoUI.aplicarPlano();
  dbUpsert('dias', { data: spHoje(), ...(diaRow(spHoje())||{}), planejado: true });
  closeModal(true); render();
  const foraN = tarefas.length - cut;
  toast('Dia planejado — '+ordem.length+' no plano'+(foraN?' · '+foraN+' fora':'')+(repro?' · '+repro+' atrasada'+(repro===1?'':'s')+' para hoje':'')+'', {icone:'<i class="fa-solid fa-sun" aria-hidden="true"></i>', ms:4000});
});
/* enviar uma tarefa (de hoje-fora-do-plano, atrasada ou da semana) ao plano do dia — nunca bloqueia, só avisa se estourar 8h */
act('plan-add', el => {
  const t = byId('tarefas', el.dataset.id); if (!t) return;
  if (t.vencimento !== spHoje()) dbPatch('tarefas', t.id, recMover(t, spHoje()));
  const p = planoDia();
  const projs = p && Array.isArray(p.projetos) ? p.projetos.slice() : [];
  const pk = t.projeto_id || '__none__'; if (!projs.includes(pk)) projs.push(pk);
  const ordem = p ? p.ordem.slice() : [];
  if (!ordem.includes(t.id)) ordem.push(t.id);
  salvarPlanoDia(projs, ordem);
  dbUpsert('dias', { data: spHoje(), ...(diaRow(spHoje())||{}), planejado: true });
  const cap = capacidadeDia();
  if (cap.pct > 1) toast('“'+esc(t.titulo)+'” no plano — dia acima de '+fmtMin(cap.janela)+' ('+fmtMin(cap.min)+')', {icone:'<i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>', ms:3800});
  else toast('“'+esc(t.titulo)+'” no plano', {icone:'<i class="fa-solid fa-thumbtack" aria-hidden="true"></i>'});
  render();
});
/* tirar do plano — a tarefa continua de hoje (some para "Hoje, fora do plano") */
act('plan-remove', el => {
  const p = planoDia(); if (!p) { render(); return; }
  salvarPlanoDia(p.projetos, p.ordem.filter(id => id !== el.dataset.id));
  render();
});
/* ---- Planejar (ritual antigo de 3 passos — desativado, mantido p/ referência) ---- */
act('ritual-planejar', () => planejarDia());
function _ritualPlanejarAntigo() {
  window._ritPasso = tarefasPendentes().some(t => t.vencimento && t.vencimento < hoje()) ? 1 : 2;
  modal('<div id="rit-box"></div>', { onMount: () => ritDraw(), fixo: true });
}
function ritDraw() {
  const box = $('#rit-box'); if (!box) return;
  const passo = window._ritPasso;
  const dots = '<div class="steps-dots">'+[1,2,3].map(i => '<i class="'+(i===passo?'on':'')+'"></i>').join('')+'</div>';
  if (passo === 1) {
    const atras = ordenar(tarefasPendentes().filter(t => t.vencimento && t.vencimento < hoje()), t => t.vencimento);
    if (!atras.length) { window._ritPasso = 2; ritDraw(); return; }
    box.innerHTML = '<div class="bx-h"><div class="h2"><i class="fa-solid fa-sun" aria-hidden="true"></i> 1/3 · Tarefas vencidas</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
      + '<p class="muted small" style="margin-top:0">Rollover consciente: decida o destino de cada uma. Abandonar é legítimo.</p>'
      + '<div class="list">' + atras.map(t => taskItemHTML(t, {rollover:true})).join('') + '</div>'
      + '<div class="bx-foot"><button class="btn primary" data-act="rit-prox">Continuar <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button></div>' + dots;
  } else if (passo === 2) {
    const cap = capacidadeDia();
    const cls = cap.pct > 1 ? 'err' : cap.pct > 0.8 ? 'warn' : 'ok';
    const deHoje = ordenar(tarefasPendentes().filter(t => t.vencimento === hoje()), t => t.prioridade||4);
    const backlog = ordenar(tarefasPendentes().filter(t => !t.vencimento), t => t.prioridade||4).slice(0, 20);
    const linha = (t, sel) => '<div class="item" data-act="rit-toggle" data-id="'+t.id+'" style="padding:8px 4px">'
      + '<span class="check p'+(t.prioridade||4)+(sel?' ck':'')+'" style="border-radius:6px"></span>'
      + '<div class="grow"><div class="ttl">'+esc(t.titulo)+'</div><div class="sub">'+(t.estimativa_min?'<i class="fa-solid fa-hourglass-half" aria-hidden="true"></i> '+fmtMin(t.estimativa_min):'sem estimativa')+(t.hora?' · <i class="fa-solid fa-alarm-clock" aria-hidden="true"></i>'+fmtHora(t.hora):'')+'</div></div></div>';
    box.innerHTML = '<div class="bx-h"><div class="h2"><i class="fa-solid fa-sun" aria-hidden="true"></i> 2/3 · O que cabe no dia?</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
      + '<div style="position:sticky;top:-18px;background:var(--card);padding:6px 0;z-index:2"><div class="row" style="margin-bottom:4px"><span class="small bold">Capacidade</span><span class="sp"></span><span class="small '+cls+'">'+fmtMin(cap.min)+' / '+fmtMin(cap.janela)+'</span></div>'
      + '<div class="bar"><i class="'+cls+'" style="width:'+clamp(cap.pct*100,2,100)+'%"></i></div></div>'
      + '<div class="sec-head">Para hoje ('+deHoje.length+') — toque para tirar</div><div class="list">'+(deHoje.map(t => linha(t, true)).join('')||'<span class="tiny muted">nada ainda</span>')+'</div>'
      + '<div class="sec-head">Backlog (sem data) — toque para puxar</div><div class="list">'+(backlog.map(t => linha(t, false)).join('')||'<span class="tiny muted">backlog vazio</span>')+'</div>'
      + '<div class="bx-foot"><button class="btn primary" data-act="rit-prox">Continuar <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button></div>' + dots;
  } else {
    const p1s = tarefasPendentes().filter(t => t.vencimento === hoje() && (t.prioridade||4) === 1);
    const comBloco = new Set(blocosDoDia(hoje()).map(b => b.tarefa_id).filter(Boolean));
    const semBloco = p1s.filter(t => !comBloco.has(t.id));
    box.innerHTML = '<div class="bx-h"><div class="h2"><i class="fa-solid fa-sun" aria-hidden="true"></i> 3/3 · Blocos para as P1</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
      + (semBloco.length
        ? '<p class="muted small" style="margin-top:0">Reservar horário para o mais importante multiplica a chance de acontecer.</p><div class="list">'
          + semBloco.map(t => { const slot = proximoSlotLivre(Number(t.estimativa_min)||60);
            return '<div class="item" style="cursor:default"><div class="grow"><div class="ttl">'+esc(t.titulo)+'</div><div class="sub">P1 · '+(t.estimativa_min?fmtMin(t.estimativa_min):'60min')+'</div></div>'
              + '<button class="btn small primary" data-act="rit-bloco" data-id="'+t.id+'" data-slot="'+slot+'"><i class="fa-solid fa-calendar" aria-hidden="true"></i> '+slot.slice(11,16)+'</button></div>'; }).join('') + '</div>'
        : '<div class="empty"><span class="em">'+(p1s.length?'<i class="fa-solid fa-hands-clapping" aria-hidden="true"></i>':'<i class="fa-solid fa-spa" aria-hidden="true"></i>')+'</span>'+(p1s.length?'Todas as P1 de hoje já têm bloco na agenda.':'Sem P1 hoje — dia de fluxo.')+'</div>')
      + '<div class="bx-foot"><button class="btn primary big" data-act="rit-fim"><i class="fa-solid fa-check" aria-hidden="true"></i> Começar o dia</button></div>' + dots;
  }
}
function proximoSlotLivre(durMin) {
  const ocup = blocosDoDia(hoje()).map(b => [new Date(b.inicio).getTime(), new Date(b.fim).getTime()]);
  const agora = new Date();
  let ini = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate(), Math.max(H_INI, agora.getHours()), agora.getMinutes() < 30 ? 30 : 0);
  if (agora.getMinutes() >= 30) ini.setHours(ini.getHours() + 1);
  if (ini < agora) ini = new Date(agora.getTime() + 10*60000);
  for (let i = 0; i < 36; i++) {
    const fim = new Date(ini.getTime() + durMin*60000);
    if (fim.getHours() >= H_FIM && fim.getMinutes() > 0) break;
    const livre = !ocup.some(([a, b]) => ini.getTime() < b && fim.getTime() > a);
    if (livre) return ini.toISOString();
    ini = new Date(ini.getTime() + 30*60000);
  }
  return ini.toISOString();
}
act('rit-prox', () => { window._ritPasso++; ritDraw(); });
act('rit-toggle', el => {
  const t = byId('tarefas', el.dataset.id); if (!t) return;
  dbPatch('tarefas', t.id, { vencimento: t.vencimento === hoje() ? null : hoje() });
  ritDraw();
});
act('rit-bloco', el => {
  const t = byId('tarefas', el.dataset.id); if (!t) return;
  const ini = el.dataset.slot, dur = Number(t.estimativa_min) || 60;
  dbUpsert('blocos', { titulo: t.titulo, area_id: t.area_id, projeto_id: t.projeto_id, tarefa_id: t.id,
    inicio: ini, fim: new Date(new Date(ini).getTime() + dur*60000).toISOString(), foco: false });
  toast('Bloco criado', {icone:'<i class="fa-solid fa-calendar" aria-hidden="true"></i>'});
  ritDraw();
});
act('rit-fim', () => {
  dbUpsert('dias', { data: hoje(), ...(diaRow()||{}), planejado: true });
  closeModal(true); render();
  toast('Dia planejado. Agora é executar — um passo de cada vez.', {ms:4500});
});
/* ---- Encerrar (noite, ~30 s) ---- */
act('ritual-encerrar', () => {
  const d = diaRow() || {};
  const feitas = T('tarefas').filter(t => t.concluida && (t.concluida_em||'').slice(0,10) === hoje()).length;
  const habs = habitosAtivos().filter(h => h.tipo !== 'semanal' && diaAtivo(h, hoje()));
  const habsOk = habs.filter(h => diaFeito(h, hoje())).length + habitosAtivos().filter(h => h.tipo==='semanal' && regDoDia(h)).length;
  const minFoco = sum(blocosDoDia(hoje()).filter(b => b.tempo_real_min).map(b => b.tempo_real_min));
  const escala = (nome, val, emojis) => '<div class="field"><label>'+nome+'</label><div class="row">'
    + [1,2,3,4,5].map(n => '<button type="button" class="chip'+(val===n?' sel':'')+'" data-rit-esc="'+nome+'" data-v="'+n+'" style="flex:1;justify-content:center">'+emojis[n-1]+'</button>').join('')+'</div></div>';
  modal('<div class="bx-h"><div class="h2"><i class="fa-solid fa-moon" aria-hidden="true"></i> Encerrar o dia</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
    + '<div class="row" style="margin-bottom:12px"><div class="kpi" style="flex:1"><div class="l">tarefas</div><div class="v">'+feitas+'</div></div>'
    + '<div class="kpi" style="flex:1"><div class="l">rotinas</div><div class="v">'+habsOk+'</div></div>'
    + '<div class="kpi" style="flex:1"><div class="l">tempo real</div><div class="v" style="font-size:17px">'+fmtMin(minFoco)+'</div></div></div>'
    + escala('Energia', d.energia, ['🪫','😴','😐','🙂','⚡'])
    + escala('Humor', d.humor, ['😞','😕','😐','🙂','😄'])
    + '<div class="field"><label>Nota do dia (opcional)</label><textarea class="textarea" id="rit-nota" rows="2" placeholder="o que vale lembrar de hoje?">'+esc(d.nota||'')+'</textarea></div>'
    + '<div class="bx-foot"><button class="btn ghost" data-act="m-close">Depois</button><button class="btn primary" data-act="rit-encerrar-save"><i class="fa-solid fa-check" aria-hidden="true"></i> Fechar o dia</button></div>',
    { onMount: ov => {
        ov._energia = d.energia || null; ov._humor = d.humor || null;
        ov.addEventListener('click', e => {
          const b = e.target.closest('[data-rit-esc]'); if (!b) return;
          const grupo = b.dataset.ritEsc;
          if (grupo === 'Energia') ov._energia = Number(b.dataset.v); else ov._humor = Number(b.dataset.v);
          ov.querySelectorAll('[data-rit-esc="'+grupo+'"]').forEach(c => c.classList.toggle('sel', c === b));
        });
      } });
});
act('rit-encerrar-save', el => {
  const ov = el.closest('.overlay');
  dbUpsert('dias', { data: hoje(), ...(diaRow()||{}), energia: ov._energia, humor: ov._humor,
    nota: $('#rit-nota').value.trim() || null, encerrado: true });
  closeModal(); render();
  toast((ov._energia && ov._energia <= 2 ? 'Dia pesado — descansar também é progresso. ' : 'Dia fechado. Até amanhã! '), {ms:4200});
});
/* ════════════════ ETAPA 7 — MUSCULAÇÃO (registro pós-treino, sem timer de descanso) ════════════════ */
const GRUPOS_MUSC = ['Peito','Costas','Pernas','Ombros','Bíceps','Tríceps','Core','Glúteos','Panturrilha','Outro'];
const repsPadrao = () => Math.max(1, Number(getCfg('reps_padrao', 10)));
const epley = (carga, reps) => carga * (1 + reps / 30); // exibido sempre como ESTIMATIVA (regra 8)
const exsDaPlanilha = pid => ordenar(T('treino_exercicios').filter(e => e.planilha_id === pid), e => e.ordem||0);
const regsDaSessao = sid => T('treino_registros').filter(r => r.sessao_id === sid);
function ultimaSessao(planilhaId) {
  return ordenar(T('treino_sessoes').filter(s => s.planilha_id === planilhaId), s => s.data + (s.criado_em||''), true)[0] || null;
}
function maxCargaHistorica(exNome, ateSessaoId) {
  let max = 0;
  for (const r of T('treino_registros')) {
    if (r.exercicio_nome !== exNome || r.sessao_id === ateSessaoId) continue;
    if (Number(r.carga_max) > max) max = Number(r.carga_max);
  }
  return max;
}

/* ---- registro do treino do dia (~1 min) ---- */
act('qa-treino', () => {
  closeModal();
  const pls = ordenar(T('treino_planilhas').filter(p => p.ativo !== false), p => p.ordem||0);
  if (!pls.length) { toast('Crie uma planilha primeiro (página Treino).', {icone:'<i class="fa-solid fa-dumbbell" aria-hidden="true"></i>'}); nav('treino'); return; }
  modal('<div class="bx-h"><div class="h2"><i class="fa-solid fa-dumbbell" aria-hidden="true"></i> Qual treino você fez?</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div><div class="col">'
    + pls.map(p => { const ult = ultimaSessao(p.id);
      return '<button class="btn big" data-act="treino-form" data-id="'+p.id+'" style="justify-content:space-between">'
        + '<span>'+esc(p.nome)+'</span><span class="tiny muted">'+(ult ? 'último: '+fmtData(ult.data) : 'nunca feito')+'</span></button>'; }).join('')
    + '</div>');
});
act('treino-form', el => {
  const p = byId('treino_planilhas', el.dataset.id); if (!p) return;
  const exs = exsDaPlanilha(p.id);
  const ult = ultimaSessao(p.id);
  const ultRegs = ult ? regsDaSessao(ult.id) : [];
  const refDe = ex => ultRegs.find(r => r.exercicio_id === ex.id) || ultRegs.find(r => r.exercicio_nome === ex.nome);
  closeModal();
  modal('<div class="bx-h"><div class="h2"><i class="fa-solid fa-dumbbell" aria-hidden="true"></i> '+esc(p.nome)+'</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
    + (ult ? '<p class="tiny muted" style="margin-top:0">Valores da última sessão ('+fmtData(ult.data)+') já preenchidos — ajuste só o que mudou.</p>' : '')
    + '<div class="frow"><div class="field"><label>Data</label><input type="date" class="input" id="tr-data" value="'+hoje()+'"></div></div>'
    + exs.map(ex => { const ref = refDe(ex);
      return '<div style="border-top:1px solid var(--border);padding:9px 0" data-ex="'+ex.id+'" data-nome="'+esc(ex.nome)+'">'
        + '<div class="row" style="margin-bottom:6px"><b class="small">'+esc(ex.nome)+'</b><span class="tiny muted">'+esc(ex.grupo_muscular||'')+' · alvo '+(ex.series_alvo||3)+'<i class="fa-solid fa-xmark" aria-hidden="true"></i></span>'
        + (ex.observacao ? '<span class="tiny muted" title="'+esc(ex.observacao)+'">ℹ️</span>' : '') + '</div>'
        + '<div class="row"><input class="input" type="number" step="any" inputmode="decimal" data-carga placeholder="carga (kg)" value="'+(ref && ref.carga_max != null ? ref.carga_max : '')+'" style="flex:1">'
        + '<input class="input" type="number" inputmode="numeric" data-series placeholder="séries" value="'+(ref && ref.series_feitas != null ? ref.series_feitas : (ex.series_alvo||3))+'" style="width:84px">'
        + '<input class="input" data-obs placeholder="obs" value="" style="flex:1"></div></div>'; }).join('')
    + (exs.length ? '' : '<div class="empty">Esta planilha não tem exercícios — edite-a na página Treino.</div>')
    + '<div class="field" style="margin-top:10px"><label>Nota da sessão</label><input class="input" id="tr-nota" placeholder="como foi?"></div>'
    + '<div class="bx-foot"><button class="btn ghost" data-act="m-close">Cancelar</button>'
    + '<button class="btn primary big" data-act="treino-salvar" data-pl="'+p.id+'"><i class="fa-solid fa-check" aria-hidden="true"></i> Salvar treino</button></div>', { wide:true });
});
act('treino-salvar', el => {
  const ov = el.closest('.overlay');
  const data = ov.querySelector('#tr-data').value || hoje();
  const linhas = [...ov.querySelectorAll('[data-ex]')].map(div => ({
    exercicio_id: div.dataset.ex, exercicio_nome: div.dataset.nome,
    carga_max: div.querySelector('[data-carga]').value === '' ? null : Number(div.querySelector('[data-carga]').value),
    series_feitas: div.querySelector('[data-series]').value === '' ? null : Number(div.querySelector('[data-series]').value),
    observacao: div.querySelector('[data-obs]').value.trim() || null
  })).filter(l => l.carga_max != null || l.series_feitas != null);
  if (!linhas.length) { toast('Preencha pelo menos um exercício.', {icone:'<i class="fa-solid fa-dumbbell" aria-hidden="true"></i>'}); return; }
  const sessao = dbUpsert('treino_sessoes', { planilha_id: el.dataset.pl, data, nota: ov.querySelector('#tr-nota').value.trim() || null });
  const prs = [];
  for (const l of linhas) {
    if (l.carga_max != null && l.carga_max > 0 && l.carga_max > maxCargaHistorica(l.exercicio_nome, sessao.id)) prs.push(l.exercicio_nome + ' ' + fmtNum(l.carga_max,1) + 'kg');
    dbUpsert('treino_registros', { sessao_id: sessao.id, ...l });
  }
  autoHabito('treino', 1);
  closeModal(true);
  toast('Treino registrado ('+linhas.length+' exercícios)', {icone:'<i class="fa-solid fa-dumbbell" aria-hidden="true"></i>', undo: () => {
    regsDaSessao(sessao.id).forEach(r => dbDelete('treino_registros', r.id));
    dbDelete('treino_sessoes', sessao.id); render();
  }});
  if (prs.length) setTimeout(() => toast(' PR! ' + prs.join(' · '), {ms:6000}), 700);
  if (window.checkConquistas) checkConquistas('treino');
  render();
});

/* ---- página TREINO (musculação + corrida + corpo) ---- */
function treinoResumoHTML() {
  const nSemMusc = T('treino_sessoes').filter(s => s.data >= inicioSemana(hoje())).length;
  const cs = T('corridas'); const anoAtual = new Date().getFullYear();
  const kmAno = sum(cs.filter(c => anoDe(c.data) === anoAtual).map(c => c.distancia_km));
  const rec = recordesCorrida();
  return '<div class="grid4" style="margin-bottom:14px">'
    + '<div class="kpi"><div class="l"><i class="fa-solid fa-dumbbell" aria-hidden="true"></i> sessões/semana</div><div class="v">'+nSemMusc+'</div><div class="d muted tiny">'+T('treino_sessoes').length+' no total</div></div>'
    + '<div class="kpi"><div class="l"><i class="fa-solid fa-person-running" aria-hidden="true"></i> km no ano</div><div class="v">'+fmtNum(kmAno,1)+'</div></div>'
    + '<div class="kpi"><div class="l"><i class="fa-solid fa-trophy" aria-hidden="true"></i> melhor pace</div><div class="v" style="font-size:18px">'+paceFmt(rec.melhorPace)+'</div></div>'
    + '<div class="kpi"><div class="l"><i class="fa-solid fa-trophy" aria-hidden="true"></i> maior distância</div><div class="v">'+fmtNum(rec.maiorKm,1)+' km</div></div></div>';
}

/* ════════ ALIMENTAÇÃO — seção interna do Treino (MVP) ════════ */
const nutricaoPerfil = () => T('nutricao_perfil')[0] || null;
const NUTRI_OBJETIVOS = [{v:'',t:'—'},{v:'perder',t:'Perder gordura'},{v:'ganhar',t:'Ganhar massa'},{v:'recomp',t:'Recomposição'},{v:'manter',t:'Manutenção'}];
const NUTRI_ATIVIDADE = [{v:'',t:'—'},{v:'sedentario',t:'Sedentário'},{v:'leve',t:'Leve'},{v:'moderado',t:'Moderado'},{v:'intenso',t:'Intenso'}];
const nutriMetaFields = [
  {k:'sexo', t:'sel', l:'Sexo', meia:1, opts:[{v:'',t:'—'},{v:'M',t:'Masculino'},{v:'F',t:'Feminino'}]},
  {k:'idade', t:'num', l:'Idade', meia:1},
  {k:'altura', t:'num', l:'Altura (cm)', meia:1},
  {k:'peso', t:'num', l:'Peso atual (kg)', meia:1},
  {k:'objetivo', t:'sel', l:'Objetivo', meia:1, opts: NUTRI_OBJETIVOS},
  {k:'meta_peso_semana', t:'num', l:'Meta semanal de peso (kg)', meia:1, ph:'ex.: 0,3'},
  {k:'nivel_atividade', t:'sel', l:'Nível de atividade', opts: NUTRI_ATIVIDADE},
  {k:'meta_cal', t:'num', l:'Calorias (kcal/dia)', meia:1, ph:'ex.: 2200'},
  {k:'meta_prot', t:'num', l:'Proteína (g/dia)', meia:1, ph:'ex.: 160'},
  {k:'meta_carb', t:'num', l:'Carboidrato (g/dia)', meia:1, ph:'ex.: 220'},
  {k:'meta_gord', t:'num', l:'Gordura (g/dia)', meia:1, ph:'ex.: 70'}
];
function alimentacaoTabHTML() {
  const p = nutricaoPerfil() || {};
  return nutriDiaHTML()
    + nutriChecklistHTML()
    + refeicoesListaHTML()
    + comprasListaHTML()
    + nutriMediasHTML()
    + '<details class="help"><summary><i class="fa-solid fa-apple-whole" aria-hidden="true"></i> Perfil &amp; metas</summary>'
    + '<p class="small muted" style="margin:6px 0 10px">Perfil e metas manuais (sem fórmulas automáticas). As metas de macro são a base das barras de progresso do dia.</p>'
    + '<div id="nutri-metas">' + formHTML(nutriMetaFields, p) + '</div>'
    + '<button class="btn primary" data-act="nutri-metas-save">Salvar perfil e metas</button></details>'
    + alimentosListaHTML();
}
act('nutri-metas-save', () => {
  const v = lerForm($('#nutri-metas'), nutriMetaFields); if (!v) return;
  const p = nutricaoPerfil(), me = usuarioAtual();
  const id = p ? p.id : (me ? detUUID('nutri-perfil:' + me.id) : uid()); // 1 perfil por usuário (id estável)
  dbUpsert('nutricao_perfil', { id, ...v });
  toast('Perfil e metas salvos', {icone:'<i class="fa-solid fa-apple-whole" aria-hidden="true"></i>'}); render();
});

/* ---- Banco de alimentos (CRUD) ---- */
const ALIM_BASE = [{v:'100g', t:'por 100 g'}, {v:'unidade', t:'por 1 unidade'}];
const alimBaseLabel = b => b === 'unidade' ? 'por unidade' : 'por 100g';
const ALIM_CATS = [['proteina','🥩 Proteína'],['carboidrato','🍚 Carboidrato'],['fruta','🍎 Fruta'],['verdura','🥦 Verdura/Legume'],['geral','🛒 Geral']];
const catLabel = v => (ALIM_CATS.find(c => c[0] === v) || ['','🛒 Geral'])[1];
const alimFields = () => [
  {k:'nome', l:'Nome', req:1, foco:1, ph:'ex.: Arroz cozido'},
  {k:'base', t:'seg', l:'Porção de referência', def:'100g', opts: ALIM_BASE},
  {k:'cal', t:'num', l:'Calorias (kcal)', meia:1},
  {k:'prot', t:'num', l:'Proteína (g)', meia:1},
  {k:'carb', t:'num', l:'Carboidrato (g)', meia:1},
  {k:'gord', t:'num', l:'Gordura (g)', meia:1},
  {k:'gramas_unidade', t:'num', l:'Peso de 1 unidade (g) — opcional', dica:'usado p/ converter quando a porção é por unidade'},
  {k:'categoria', t:'sel', l:'Categoria (lista de compras)', def:'geral', opts: ALIM_CATS.map(([v,t]) => ({v,t}))},
  {k:'favorito', t:'chk', l:'⭐ Favorito (aparece no topo)'}
];
const normAlim = v => ({ nome:(v.nome||'').trim(), base: v.base === 'unidade' ? 'unidade' : '100g',
  cal:v.cal||null, prot:v.prot||null, carb:v.carb||null, gord:v.gord||null,
  gramas_unidade:v.gramas_unidade||null, categoria: v.categoria||'geral', favorito: !!v.favorito });
function alimentosListaHTML() {
  const as = ordenar(T('alimentos'), a => (a.favorito ? '0' : '1') + norm(a.nome));
  const item = a => {
    const m = '⚡'+fmtNum(a.cal||0)+' kcal · P'+fmtNum(a.prot||0)+' C'+fmtNum(a.carb||0)+' G'+fmtNum(a.gord||0);
    return '<div class="item" data-act="alim-edit" data-id="'+a.id+'">'
      + '<button class="iconbtn" data-act="alim-fav" data-id="'+a.id+'" title="favorito">'+(a.favorito?'<i class="fa-solid fa-star" aria-hidden="true"></i>':'<i class="fa-solid fa-star" aria-hidden="true"></i>')+'</button>'
      + '<div class="grow"><div class="ttl">'+esc(a.nome)+'</div><div class="sub">'+alimBaseLabel(a.base)
      + (a.base==='unidade' && a.gramas_unidade ? ' ('+fmtNum(a.gramas_unidade)+'g)' : '')+' · '+m+'</div></div></div>';
  };
  return '<div class="card pad0"><div class="card-h" style="padding:12px 14px 4px"><div class="h2"><i class="fa-solid fa-bowl-food" aria-hidden="true"></i> Banco de alimentos</div>'
    + '<button class="btn small primary" data-act="alim-add"><i class="fa-solid fa-plus" aria-hidden="true"></i> Alimento</button></div>'
    + (as.length ? '<div class="list" style="padding:0 10px 8px">'+as.map(item).join('')+'</div>'
        : '<div class="empty" style="padding:18px"><span class="em"><i class="fa-solid fa-bowl-food" aria-hidden="true"></i></span>Nenhum alimento ainda. Cadastre os que você mais come — os favoritos aparecem no topo.</div>')
    + '</div>';
}
act('alim-add', () => editModal({ titulo:'Novo alimento', fields: alimFields(), vals:{ base:'100g' },
  onSave: v => { dbUpsert('alimentos', normAlim(v)); render(); toast('Alimento salvo', {icone:'<i class="fa-solid fa-bowl-food" aria-hidden="true"></i>'}); } }));
act('alim-edit', el => { const a = byId('alimentos', el.dataset.id); if (!a) return;
  editModal({ titulo:'Editar alimento', fields: alimFields(), vals: a,
    onSave: v => { dbPatch('alimentos', a.id, normAlim(v)); render(); },
    onDelete: () => { const bkp = {...a}; dbDelete('alimentos', a.id); render();
      toast('Alimento excluído.', { undo: () => { dbUpsert('alimentos', bkp); render(); } }); } }); });
act('alim-fav', el => { const a = byId('alimentos', el.dataset.id); if (a) { dbPatch('alimentos', a.id, { favorito: !a.favorito }); render(); } });

/* ---- Registro diário + barras de progresso (núcleo) ---- */
const round1 = x => Math.round((Number(x) || 0) * 10) / 10;
const registrosDoDia = data => ordenar(T('nutricao_registros').filter(r => r.data === (data || hoje())), r => r.criado_em || '');
const calcMacros = (a, qtd) => { const f = a.base === 'unidade' ? qtd : qtd / 100; return { cal:(a.cal||0)*f, prot:(a.prot||0)*f, carb:(a.carb||0)*f, gord:(a.gord||0)*f }; };
function somaMacros(regs) { return regs.reduce((s, r) => ({ cal:s.cal+(+r.cal||0), prot:s.prot+(+r.prot||0), carb:s.carb+(+r.carb||0), gord:s.gord+(+r.gord||0) }), {cal:0,prot:0,carb:0,gord:0}); }
function barraNutri(label, consumido, meta, un) {
  consumido = Math.round(consumido); meta = Number(meta) || 0;
  const pct = meta > 0 ? consumido / meta : 0;
  const cls = !meta ? 'ok' : pct > 1 ? 'err' : pct > 0.9 ? 'warn' : 'ok';
  const dir = meta ? (consumido <= meta ? ' · faltam ' + (meta - consumido) + un : ' · +' + (consumido - meta) + un + ' acima') : '';
  return '<div style="margin-bottom:9px"><div class="row" style="margin-bottom:3px"><span class="small bold">' + label + '</span><span class="sp"></span>'
    + '<span class="small ' + cls + '">' + consumido + un + (meta ? ' / ' + Math.round(meta) + un : ' (sem meta)') + dir + '</span></div>'
    + '<div class="bar thick"><i class="' + cls + '" style="width:' + clamp(pct * 100, 2, 100) + '%"></i></div></div>';
}
function nutriDiaHTML() {
  const p = nutricaoPerfil() || {};
  const regs = registrosDoDia(hoje());
  const t = somaMacros(regs);
  let html = '<div class="card"><div class="card-h"><div class="h2"><i class="fa-solid fa-chart-column" aria-hidden="true"></i> Hoje</div><button class="btn small primary" data-act="nutri-add"><i class="fa-solid fa-plus" aria-hidden="true"></i> Registrar alimento</button></div>'
    + barraNutri('Calorias', t.cal, p.meta_cal, ' kcal')
    + barraNutri('Proteína', t.prot, p.meta_prot, ' g')
    + barraNutri('Carboidrato', t.carb, p.meta_carb, ' g')
    + barraNutri('Gordura', t.gord, p.meta_gord, ' g')
    + (!p.meta_cal && !p.meta_prot ? '<div class="tiny muted" style="margin-top:4px">Defina as metas abaixo para ver o saldo restante.</div>' : '')
    + '</div>';
  html += '<div class="card pad0"><div class="sec-head" style="padding:12px 14px 4px"><i class="fa-solid fa-utensils" aria-hidden="true"></i> Registros de hoje ('+regs.length+')</div><div class="list" style="padding:0 10px 8px">'
    + (regs.length ? regs.map(r => '<div class="item"><div class="grow"><div class="ttl">'+esc(r.nome||'avulso')
        + (r.qtd ? ' <span class="muted small">'+fmtNum(r.qtd)+(r.unidade==='un'?' un':' g')+'</span>' : '')+'</div>'
        + '<div class="sub"><i class="fa-solid fa-bolt" aria-hidden="true"></i>'+fmtNum(r.cal||0)+' kcal · P'+fmtNum(r.prot||0)+' C'+fmtNum(r.carb||0)+' G'+fmtNum(r.gord||0)+'</div></div>'
        + '<button class="btn small danger" data-act="nutri-del" data-id="'+r.id+'"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>').join('')
      : '<div class="empty" style="padding:14px"><span class="em"><i class="fa-solid fa-utensils" aria-hidden="true"></i></span>Nada registrado hoje. Toque em "+ Registrar alimento".</div>')
    + '</div></div>';
  return html;
}
function registrarNutri(r) { dbUpsert('nutricao_registros', { data: hoje(), alimento_id:null, qtd:null, unidade:null, carb:null, gord:null, ...r }); }
act('nutri-del', el => { const r = byId('nutricao_registros', el.dataset.id); if (!r) return; const bkp = {...r};
  dbDelete('nutricao_registros', r.id); render();
  toast('Registro removido.', { undo: () => { dbUpsert('nutricao_registros', bkp); render(); } }); });
let _foodTarget = 'dia'; // 'dia' = registra no dia; 'refeicao' = adiciona à refeição em edição
function abrirPickerAlimento(target) {
  _foodTarget = target || 'dia';
  modal('<div class="bx-h"><div class="h2">'+(_foodTarget==='refeicao'?'Adicionar à refeição':'Registrar alimento')+'</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
    + '<input class="input" id="nutri-busca" data-inp="nutri-busca" placeholder="buscar alimento…" autocomplete="off">'
    + '<div id="nutri-add-lista" class="list" style="max-height:46vh;overflow:auto;margin-top:8px"></div>'
    + (_foodTarget==='dia' ? '<div class="bx-foot"><button class="btn" data-act="nutri-min"><i class="fa-solid fa-bolt" aria-hidden="true"></i> Modo mínimo (kcal + proteína)</button></div>' : ''),
    { onMount: () => nutriAddListaDraw('') });
}
act('nutri-add', () => abrirPickerAlimento('dia'));
function nutriAddListaDraw(q) {
  const lista = $('#nutri-add-lista'); if (!lista) return;
  const as = ordenar(T('alimentos').filter(a => !q || norm(a.nome).includes(norm(q))), a => (a.favorito?'0':'1') + norm(a.nome)).slice(0, 50);
  lista.innerHTML = as.length
    ? as.map(a => '<div class="item" data-act="nutri-pick" data-id="'+a.id+'"><span>'+(a.favorito?'<i class="fa-solid fa-star" aria-hidden="true"></i>':'<i class="fa-solid fa-utensils" aria-hidden="true"></i>')+'</span><div class="grow"><div class="ttl">'+esc(a.nome)+'</div><div class="sub">'+alimBaseLabel(a.base)+' · <i class="fa-solid fa-bolt" aria-hidden="true"></i>'+fmtNum(a.cal||0)+' P'+fmtNum(a.prot||0)+'</div></div></div>').join('')
    : '<div class="tiny muted" style="padding:8px">Nenhum alimento. Cadastre no Banco de alimentos abaixo.</div>';
}
act('nutri-busca', el => nutriAddListaDraw(el.value));
act('nutri-pick', el => { const a = byId('alimentos', el.dataset.id); if (!a) return;
  const un = a.base === 'unidade' ? 'unidade(s)' : 'gramas';
  modal('<div class="bx-h"><div class="h2">'+esc(a.nome)+'</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
    + '<div class="field"><label>Quantidade ('+un+')</label><input class="input" id="nutri-qtd" type="number" inputmode="decimal" value="'+(a.base==='unidade'?'1':'100')+'"></div>'
    + '<div id="nutri-prev" class="small muted" style="margin-bottom:6px"></div>'
    + '<div class="bx-foot"><button class="btn ghost" data-act="m-close">Cancelar</button><button class="btn primary" data-act="nutri-add-confirm" data-id="'+a.id+'">Adicionar</button></div>',
    { onMount: ov => { const i = ov.querySelector('#nutri-qtd');
        const upd = () => { const m = calcMacros(a, Number(i.value)||0); ov.querySelector('#nutri-prev').textContent = '⚡'+Math.round(m.cal)+' kcal · P'+round1(m.prot)+' C'+round1(m.carb)+' G'+round1(m.gord); };
        i.addEventListener('input', upd); upd(); setTimeout(() => { i.focus(); i.select(); }, 60); } });
});
act('nutri-add-confirm', el => {
  const a = byId('alimentos', el.dataset.id); const qtd = Number(($('#nutri-qtd')||{}).value) || 0;
  if (!a || qtd <= 0) { toast('Informe a quantidade.', {icone:''}); return; }
  const m = calcMacros(a, qtd);
  const item = { nome:a.nome, alimento_id:a.id, qtd, unidade: a.base==='unidade'?'un':'g', cal:Math.round(m.cal), prot:round1(m.prot), carb:round1(m.carb), gord:round1(m.gord) };
  if (_foodTarget === 'refeicao' && window._refed) { window._refed.itens.push(item); closeModal(true); abrirRefeicao(); return; } // volta ao editor da refeição
  registrarNutri(item);
  closeModal(true); render(); toast('Adicionado', {icone:'<i class="fa-solid fa-utensils" aria-hidden="true"></i>'});
});
act('nutri-min', () => { closeModal(true); editModal({ titulo:'Modo mínimo', salvar:'Adicionar',
  fields:[ {k:'nome', l:'Descrição (opcional)', ph:'ex.: refeição fora'}, {k:'cal', t:'num', l:'Calorias (kcal)', meia:1, foco:1}, {k:'prot', t:'num', l:'Proteína (g)', meia:1} ],
  onSave: v => { registrarNutri({ nome:(v.nome||'avulso'), cal:Math.round(v.cal||0), prot:round1(v.prot||0) }); render(); toast('Adicionado', {icone:'<i class="fa-solid fa-bolt" aria-hidden="true"></i>'}); } }); });

/* ---- Checklist de aderência + streak (Etapa 4) ---- */
const nutricaoDiaRow = data => byId('nutricao_dia', data || hoje());
const setNutriDia = patch => { const d = nutricaoDiaRow(hoje()) || { data: hoje() }; dbUpsert('nutricao_dia', { ...d, ...patch }); };
const nutriChecklistCompleto = d => !!(d && d.chk_prot && d.chk_agua && d.chk_treino && d.chk_cal);
function nutriStreak() {
  let n = 0, dia = hoje();
  if (!nutriChecklistCompleto(nutricaoDiaRow(hoje()))) dia = addDias(hoje(), -1); // tolera hoje ainda incompleto
  for (let i = 0; i < 400 && nutriChecklistCompleto(nutricaoDiaRow(dia)); i++) { n++; dia = addDias(dia, -1); }
  return n;
}
function nutriRecorde() {
  const dias = T('nutricao_dia').filter(nutriChecklistCompleto).map(d => d.data).sort();
  let best = 0, run = 0, prev = null;
  for (const d of dias) { run = (prev && diffDias(prev, d) === 1) ? run + 1 : 1; best = Math.max(best, run); prev = d; }
  return best;
}
function nutriChecklistHTML() {
  const d = nutricaoDiaRow(hoje()) || {};
  const item = (k, label) => '<span class="chip'+(d[k]?' sel':'')+'" data-act="nutri-check" data-k="'+k+'">'+(d[k]?'<i class="fa-solid fa-circle-check" aria-hidden="true"></i>':'<i class="fa-solid fa-square" aria-hidden="true"></i>')+' '+label+'</span>';
  const streak = nutriStreak(), rec = nutriRecorde();
  return '<div class="card"><div class="card-h"><div class="h2"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> Checklist do dia</div><span class="badge ok"><i class="fa-solid fa-fire" aria-hidden="true"></i> '+streak+' dia'+(streak===1?'':'s')+'</span></div>'
    + '<div class="row wrap" style="gap:8px">'+item('chk_prot','Proteína')+item('chk_agua','Água')+item('chk_treino','Treino')+item('chk_cal','Calorias')+'</div>'
    + (rec > streak ? '<div class="tiny muted" style="margin-top:8px">Recorde: '+rec+' dias seguidos</div>' : '') + '</div>';
}
act('nutri-check', el => { const k = el.dataset.k; const d = nutricaoDiaRow(hoje()) || {}; setNutriDia({ [k]: !d[k] }); render(); });

/* ---- Refeições salvas (planejamento) + registrar no dia em 1 toque ---- */
const REF_TIPOS = [['cafe','☕ Café'],['almoco','🍛 Almoço'],['jantar','🍽️ Jantar'],['lanche','🍎 Lanche'],['outro','• Outro']];
const refTipoLabel = v => (REF_TIPOS.find(t => t[0] === v) || ['','• Outro'])[1];
function refeicoesListaHTML() {
  const rs = ordenar(T('nutricao_refeicoes'), r => (r.favorito ? '0' : '1') + norm(r.nome));
  const linha = r => { const tot = somaMacros(r.itens || []);
    return '<div class="item"><button class="iconbtn" data-act="refeicao-fav" data-id="'+r.id+'" title="favorita">'+(r.favorito?'<i class="fa-solid fa-star" aria-hidden="true"></i>':'<i class="fa-solid fa-star" aria-hidden="true"></i>')+'</button>'
      + '<div class="grow" data-act="refeicao-edit" data-id="'+r.id+'"><div class="ttl">'+esc(r.nome)+' <span class="muted small">'+refTipoLabel(r.tipo)+(r.horario?' · '+esc(r.horario):'')+'</span></div>'
      + '<div class="sub">'+(r.itens||[]).length+' itens · <i class="fa-solid fa-bolt" aria-hidden="true"></i>'+Math.round(tot.cal)+' kcal · P'+round1(tot.prot)+' C'+round1(tot.carb)+' G'+round1(tot.gord)+'</div></div>'
      + '<button class="btn small primary" data-act="refeicao-log" data-id="'+r.id+'"><i class="fa-solid fa-plus" aria-hidden="true"></i> hoje</button></div>'; };
  return '<div class="card pad0"><div class="card-h" style="padding:12px 14px 4px"><div class="h2"><i class="fa-solid fa-bowl-rice" aria-hidden="true"></i> Minhas refeições</div><button class="btn small primary" data-act="refeicao-nova"><i class="fa-solid fa-plus" aria-hidden="true"></i> Refeição</button></div>'
    + (rs.length ? '<div class="list" style="padding:0 10px 8px">'+rs.map(linha).join('')+'</div>'
        : '<div class="empty" style="padding:18px"><span class="em"><i class="fa-solid fa-bowl-rice" aria-hidden="true"></i></span>Monte refeições prontas (ex.: "Café padrão") e registre o dia em 1 toque.</div>')
    + '</div>';
}
act('refeicao-log', el => { const r = byId('nutricao_refeicoes', el.dataset.id); if (!r) return;
  for (const it of (r.itens || [])) registrarNutri({ nome:it.nome, alimento_id:it.alimento_id||null, qtd:it.qtd, unidade:it.unidade, cal:it.cal, prot:it.prot, carb:it.carb, gord:it.gord });
  render(); toast('Refeição registrada (' + (r.itens||[]).length + ' itens)', {icone:'<i class="fa-solid fa-bowl-rice" aria-hidden="true"></i>'}); });
act('refeicao-fav', el => { const r = byId('nutricao_refeicoes', el.dataset.id); if (r) { dbPatch('nutricao_refeicoes', r.id, { favorito: !r.favorito }); render(); } });
act('refeicao-nova', () => { window._refed = null; abrirRefeicao(); });
act('refeicao-edit', el => abrirRefeicao(el.dataset.id));
function capturarRefed() { const R = window._refed; if (!R) return;
  const n = $('#refed-nome'), t = $('#refed-tipo'), h = $('#refed-hora'), f = $('#refed-fav');
  if (n) R.nome = n.value; if (t) R.tipo = t.value; if (h) R.horario = h.value; if (f) R.favorito = f.checked; }
function abrirRefeicao(id) {
  if (id !== undefined) { const r = byId('nutricao_refeicoes', id);
    window._refed = r ? { id:r.id, nome:r.nome, tipo:r.tipo||'outro', horario:r.horario||'', favorito:!!r.favorito, itens:(r.itens||[]).map(x => ({...x})) } : null; }
  if (!window._refed) window._refed = { id:null, nome:'', tipo:'almoco', horario:'', favorito:false, itens:[] };
  const R = window._refed, tot = somaMacros(R.itens);
  modal('<div class="bx-h"><div class="h2">'+(R.id?'Editar refeição':'Nova refeição')+'</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
    + '<div class="field"><label>Nome</label><input class="input" id="refed-nome" value="'+esc(R.nome||'')+'" placeholder="ex.: Café padrão"></div>'
    + '<div class="frow"><div class="field"><label>Tipo</label><select class="select" id="refed-tipo">'+REF_TIPOS.map(([v,l]) => '<option value="'+v+'"'+(v===R.tipo?' selected':'')+'>'+l+'</option>').join('')+'</select></div>'
    + '<div class="field"><label>Horário sugerido</label><input class="input" id="refed-hora" type="time" value="'+esc(R.horario||'')+'"></div></div>'
    + '<label class="checkline"><input type="checkbox" id="refed-fav"'+(R.favorito?' checked':'')+'> <i class="fa-solid fa-star" aria-hidden="true"></i> Favorita</label>'
    + '<div class="sec-head">Itens · <i class="fa-solid fa-bolt" aria-hidden="true"></i>'+Math.round(tot.cal)+' kcal · P'+round1(tot.prot)+' C'+round1(tot.carb)+' G'+round1(tot.gord)+'</div>'
    + '<div class="list">'+(R.itens.length ? R.itens.map((it,i) => '<div class="item"><div class="grow"><div class="ttl">'+esc(it.nome)+' <span class="muted small">'+fmtNum(it.qtd)+(it.unidade==='un'?' un':' g')+'</span></div><div class="sub"><i class="fa-solid fa-bolt" aria-hidden="true"></i>'+fmtNum(it.cal||0)+' · P'+fmtNum(it.prot||0)+'</div></div><button class="btn small danger" data-act="refed-rm" data-i="'+i+'"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>').join('') : '<div class="tiny muted" style="padding:6px">Sem itens. Adicione abaixo.</div>')+'</div>'
    + '<div class="row" style="margin-top:6px"><button class="btn" data-act="refed-add-food"><i class="fa-solid fa-plus" aria-hidden="true"></i> Adicionar alimento</button></div>'
    + '<div class="bx-foot">'+(R.id?'<button class="btn danger" data-act="refed-del" data-id="'+R.id+'">Excluir</button><span class="sp"></span>':'')
    + '<button class="btn ghost" data-act="m-close">Cancelar</button><button class="btn primary" data-act="refed-save">Salvar refeição</button></div>');
}
act('refed-add-food', () => { capturarRefed(); abrirPickerAlimento('refeicao'); });
act('refed-rm', el => { capturarRefed(); window._refed.itens.splice(Number(el.dataset.i), 1); abrirRefeicao(); });
act('refed-save', () => { capturarRefed(); const R = window._refed;
  if (!(R.nome||'').trim()) { toast('Dê um nome à refeição.', {icone:'<i class="fa-solid fa-pen-nib" aria-hidden="true"></i>'}); return; }
  dbUpsert('nutricao_refeicoes', { id: R.id || undefined, nome:R.nome.trim(), tipo:R.tipo||'outro', horario:R.horario||null, favorito:!!R.favorito, itens:R.itens });
  window._refed = null; closeModal(true); render(); toast('Refeição salva', {icone:'<i class="fa-solid fa-bowl-rice" aria-hidden="true"></i>'}); });
act('refed-del', el => confirmBox('Excluir esta refeição salva? (os registros já lançados no dia continuam)', () => {
  const bkp = byId('nutricao_refeicoes', el.dataset.id); dbDelete('nutricao_refeicoes', el.dataset.id); window._refed = null; closeModal(true); render();
  toast('Refeição excluída.', { undo: () => { if (bkp) dbUpsert('nutricao_refeicoes', bkp); render(); } }); }, {perigo:1, sim:'Excluir'}));

/* ---- Lista de compras (gerada das refeições; guardada em configuracoes) ---- */
const PERIODOS = [['semanal','Semanal'],['quinzenal','Quinzenal'],['mensal','Mensal']];
const comprasState = () => getCfg('nutri_compras', { periodo:'semanal', itens:[] }) || { periodo:'semanal', itens:[] };
function comprasListaHTML() {
  const st = comprasState(), itens = st.itens || [];
  let body;
  if (!itens.length) body = '<div class="empty" style="padding:18px"><span class="em"><i class="fa-solid fa-cart-shopping" aria-hidden="true"></i></span>Gere a lista a partir das suas refeições (escolha quantas vezes vai comer cada uma no período).</div>';
  else {
    const porCat = {}; itens.forEach((it, idx) => { (porCat[it.categoria] = porCat[it.categoria] || []).push({ ...it, idx }); });
    body = ALIM_CATS.map(c => c[0]).filter(c => porCat[c]).map(c =>
      '<div class="sec-head" style="padding:8px 4px 2px">'+catLabel(c)+'</div>'
      + porCat[c].map(it => '<label class="checkline" style="padding:6px 4px"><input type="checkbox" data-act="compras-check" data-i="'+it.idx+'"'+(it.comprado?' checked':'')+'> '
        + '<span class="grow"'+(it.comprado?' style="text-decoration:line-through;opacity:.55"':'')+'>'+esc(it.nome)+' <span class="muted small">'+fmtNum(it.qtd)+(it.unidade==='un'?' un':' g')+'</span></span></label>').join('')
    ).join('');
  }
  const comprados = itens.filter(i => i.comprado).length;
  return '<div class="card"><div class="card-h"><div class="h2"><i class="fa-solid fa-cart-shopping" aria-hidden="true"></i> Lista de compras'+(itens.length?' <span class="muted small">('+comprados+'/'+itens.length+')</span>':'')+'</div>'
    + '<div class="row" style="gap:6px"><button class="btn small primary" data-act="compras-gerar">Gerar</button>'+(itens.length?'<button class="btn small" data-act="compras-limpar">Limpar</button>':'')+'</div></div>'
    + (itens.length ? '<div class="tiny muted" style="margin:-4px 0 8px">Período: '+(PERIODOS.find(p=>p[0]===st.periodo)||['','Semanal'])[1]+'</div>' : '')
    + body + '</div>';
}
act('compras-gerar', () => {
  const rs = ordenar(T('nutricao_refeicoes'), r => (r.favorito?'0':'1') + norm(r.nome));
  if (!rs.length) { toast('Crie refeições primeiro para gerar a lista.', {icone:'<i class="fa-solid fa-bowl-rice" aria-hidden="true"></i>'}); return; }
  const cur = comprasState();
  modal('<div class="bx-h"><div class="h2">Gerar lista de compras</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
    + '<div class="field"><label>Período</label><select class="select" id="compras-periodo">'+PERIODOS.map(([v,l]) => '<option value="'+v+'"'+(v===cur.periodo?' selected':'')+'>'+l+'</option>').join('')+'</select></div>'
    + '<p class="small muted" style="margin:4px 0">Quantas vezes vai comer cada refeição no período:</p>'
    + '<div class="list" style="max-height:42vh;overflow:auto">'+rs.map(r => '<div class="item"><div class="grow"><div class="ttl">'+esc(r.nome)+' <span class="muted small">'+refTipoLabel(r.tipo)+'</span></div><div class="sub">'+(r.itens||[]).length+' itens</div></div><input class="input" type="number" min="0" inputmode="numeric" value="0" data-compras-ref="'+r.id+'" style="width:64px"></div>').join('')+'</div>'
    + '<div class="bx-foot"><button class="btn ghost" data-act="m-close">Cancelar</button><button class="btn primary" data-act="compras-gerar-confirm">Gerar lista</button></div>');
});
act('compras-gerar-confirm', () => {
  const periodo = ($('#compras-periodo')||{}).value || 'semanal';
  const agg = {};
  $$('[data-compras-ref]').forEach(inp => {
    const vezes = Number(inp.value) || 0; if (vezes <= 0) return;
    const r = byId('nutricao_refeicoes', inp.dataset.comprasRef); if (!r) return;
    for (const it of (r.itens || [])) {
      const ali = it.alimento_id ? byId('alimentos', it.alimento_id) : null;
      const cat = ali ? (ali.categoria || 'geral') : 'geral';
      const key = (it.alimento_id || norm(it.nome)) + '|' + (it.unidade || '');
      if (!agg[key]) agg[key] = { nome: it.nome, categoria: cat, qtd: 0, unidade: it.unidade || '', comprado: false };
      agg[key].qtd += (Number(it.qtd) || 0) * vezes;
    }
  });
  const itens = Object.values(agg).map(i => ({ ...i, qtd: round1(i.qtd) }));
  if (!itens.length) { toast('Marque ao menos 1 refeição com vezes > 0.', {icone:'<i class="fa-solid fa-pen-nib" aria-hidden="true"></i>'}); return; }
  setCfg('nutri_compras', { periodo, itens, gerado_em: nowISO() });
  closeModal(true); render(); toast('Lista gerada ('+itens.length+' itens)', {icone:'<i class="fa-solid fa-cart-shopping" aria-hidden="true"></i>'});
});
act('compras-check', el => { const st = comprasState(), i = Number(el.dataset.i); if (st.itens && st.itens[i]) { st.itens[i].comprado = !st.itens[i].comprado; setCfg('nutri_compras', st); render(); } });
act('compras-limpar', () => confirmBox('Limpar a lista de compras?', () => { setCfg('nutri_compras', { periodo: comprasState().periodo, itens: [] }); render(); }, {sim:'Limpar'}));

/* ---- Relatórios simples (médias, % na meta, kcal 14 dias) ---- */
function nutriMediasHTML() {
  const dias14 = []; for (let i = 0; i < 14; i++) dias14.push(addDias(hoje(), -i));
  const porDia = d => somaMacros(T('nutricao_registros').filter(r => r.data === d));
  const com7 = dias14.slice(0, 7).map(porDia).filter(t => t.cal > 0);
  const med = k => com7.length ? com7.reduce((s, t) => s + t[k], 0) / com7.length : 0;
  const p = nutricaoPerfil() || {};
  let comReg = 0, naMeta = 0;
  for (const d of dias14) { const t = porDia(d); if (t.cal > 0) { comReg++; if (p.meta_cal && t.cal <= Number(p.meta_cal)) naMeta++; } }
  const pctMeta = comReg ? Math.round(naMeta / comReg * 100) : 0;
  const barras = dias14.slice().reverse().map(d => ({ x: fmtDataCurta(d), y: Math.round(porDia(d).cal) }));
  return '<details class="help"><summary><i class="fa-solid fa-chart-line" aria-hidden="true"></i> Relatórios</summary>'
    + '<div class="grid2" style="margin:8px 0"><div class="kpi"><div class="l">média kcal/dia (7d)</div><div class="v">'+fmtNum(med('cal'),0)+'</div></div>'
    + '<div class="kpi"><div class="l">média proteína/dia (7d)</div><div class="v">'+fmtNum(med('prot'),0)+' g</div></div></div>'
    + '<div class="row wrap" style="gap:6px;margin-bottom:8px"><span class="badge">carbo méd '+fmtNum(med('carb'),0)+'g</span><span class="badge">gordura méd '+fmtNum(med('gord'),0)+'g</span>'
    + (p.meta_cal ? '<span class="badge ok">'+pctMeta+'% dias dentro da meta de kcal (14d)</span>' : '<span class="tiny muted">defina a meta de kcal para ver % na dieta</span>')+'</div>'
    + '<div class="h3" style="margin:6px 0 2px">Calorias — 14 dias</div>' + svgBarras(barras, { fmt: v => v })
    + '</details>';
}
reg('treino', {
  titulo: 'Treino',
  render: (params) => {
    const aba = params[0] === 'corrida' ? 'corrida' : params[0] === 'corpo' ? 'corpo' : params[0] === 'alimentacao' ? 'alimentacao' : 'musc';
    const seg = '<div class="h1" style="margin-bottom:10px"><i class="fa-solid fa-dumbbell" aria-hidden="true"></i> Treino</div>'
      + '<div class="seg" style="margin-bottom:12px;max-width:560px;flex-wrap:wrap">'
      + '<button class="seg-b'+(aba==='musc'?' on':'')+'" data-act="nav" data-r="treino"><i class="fa-solid fa-dumbbell" aria-hidden="true"></i> Musculação</button>'
      + '<button class="seg-b'+(aba==='corrida'?' on':'')+'" data-act="nav" data-r="treino/corrida"><i class="fa-solid fa-person-running" aria-hidden="true"></i> Corrida</button>'
      + '<button class="seg-b'+(aba==='corpo'?' on':'')+'" data-act="nav" data-r="treino/corpo"><i class="fa-solid fa-ruler" aria-hidden="true"></i> Corpo</button>'
      + '<button class="seg-b'+(aba==='alimentacao'?' on':'')+'" data-act="nav" data-r="treino/alimentacao"><i class="fa-solid fa-apple-whole" aria-hidden="true"></i> Alimentação</button></div>';
    if (aba === 'alimentacao') return seg + alimentacaoTabHTML();
    const tabs = seg + treinoResumoHTML();
    if (aba === 'corrida') return tabs + corridaTabHTML();
    if (aba === 'corpo') return tabs + corpoTabHTML();
    const sessoes = ordenar(T('treino_sessoes'), s => s.data + (s.criado_em||''), true);
    const exNomes = [...new Set(T('treino_registros').filter(r => r.carga_max != null).map(r => r.exercicio_nome))].sort();
    const exSel = params[0] === 'ex' ? decodeURIComponent(params[1]) : (window._trEx || exNomes[0] || '');
    window._trEx = exSel;
    let html = tabs + '<div class="row" style="margin-bottom:12px"><button class="btn primary" data-act="qa-treino"><i class="fa-solid fa-plus" aria-hidden="true"></i> Registrar treino</button></div>';
    // planilhas
    html += '<div class="grid2">' + ordenar(T('treino_planilhas').filter(p => p.ativo !== false), p => p.ordem||0).map(p => {
      const exs = exsDaPlanilha(p.id); const ult = ultimaSessao(p.id);
      const n = T('treino_sessoes').filter(s => s.planilha_id === p.id).length;
      return '<div class="card"><div class="card-h"><div class="h2">'+esc(p.nome)+'</div><button class="iconbtn" data-act="planilha-edit" data-id="'+p.id+'"><i class="fa-solid fa-pen" aria-hidden="true"></i></button></div>'
        + '<div class="tiny muted" style="margin-bottom:8px">'+exs.length+' exercícios · '+n+' sessões · '+(ult?'último '+fmtData(ult.data):'nunca feito')+'</div>'
        + '<div class="tiny muted" style="margin-bottom:10px">'+exs.slice(0,5).map(e => esc(e.nome)).join(' · ')+(exs.length>5?' …':'')+'</div>'
        + '<button class="btn small primary" data-act="treino-form" data-id="'+p.id+'">Registrar este treino</button></div>';
    }).join('') + '</div>'
    + '<button class="btn small" data-act="planilha-add" style="margin-bottom:14px"><i class="fa-solid fa-plus" aria-hidden="true"></i> Nova planilha</button>';
    // análise por exercício
    if (exNomes.length) {
      const regs = T('treino_registros').filter(r => r.exercicio_nome === exSel && r.carga_max != null)
        .map(r => ({ ...r, data: (byId('treino_sessoes', r.sessao_id)||{}).data })).filter(r => r.data);
      const serie = ordenar(regs, r => r.data).map(r => ({ x: fmtDataCurta(r.data), y: Number(r.carga_max) }));
      const max = Math.max(...regs.map(r => Number(r.carga_max)), 0);
      const ult = serie.length ? serie[serie.length-1].y : 0;
      const reps = repsPadrao();
      html += '<div class="card"><div class="card-h"><div class="h2"><i class="fa-solid fa-chart-line" aria-hidden="true"></i> Evolução de carga</div>'
        + '<select class="select" style="max-width:230px" data-chg="treino-ex-sel">'+exNomes.map(n => '<option'+(n===exSel?' selected':'')+'>'+esc(n)+'</option>').join('')+'</select></div>'
        + svgLinha(serie, { fmt: v => fmtNum(v,1)+'kg' })
        + '<div class="row wrap" style="margin-top:10px">'
        + '<span class="badge acc">carga atual '+fmtNum(ult,1)+'kg</span>'
        + '<span class="badge warn"><i class="fa-solid fa-trophy" aria-hidden="true"></i> recorde '+fmtNum(max,1)+'kg</span>'
        + '<span class="badge">1RM estimado (Epley, '+reps+' reps): <b>'+fmtNum(epley(ult, reps),1)+'kg</b></span>'
        + '</div><div class="tiny muted" style="margin-top:6px">1RM é estimativa de referência, nunca prescrição. Ajuste as repetições padrão em Config.</div></div>';
    }
    // volume por sessão
    const ultimas = sessoes.slice(0, 12).reverse();
    if (ultimas.length) {
      const reps = repsPadrao();
      const vol = ultimas.map(s => ({ x: fmtDataCurta(s.data), y: Math.round(sum(regsDaSessao(s.id).map(r => (Number(r.carga_max)||0) * (Number(r.series_feitas)||0) * reps)) / 1000) }));
      html += '<div class="card"><div class="h2"><i class="fa-solid fa-hashtag" aria-hidden="true"></i> Volume aproximado por sessão <span class="tiny muted">(t = carga×séries×'+reps+' reps)</span></div>'
        + svgBarras(vol, { fmt: v => v+'t' }) + '</div>';
    }
    // frequência
    const porDia = {}; sessoes.forEach(s => porDia[s.data] = (porDia[s.data]||0) + 1);
    const nSem = T('treino_sessoes').filter(s => s.data >= inicioSemana(hoje())).length;
    html += '<div class="card"><div class="card-h"><div class="h2"><i class="fa-solid fa-calendar" aria-hidden="true"></i> Frequência</div><span class="badge ok">'+nSem+' nesta semana</span><span class="badge">'+sessoes.length+' no total</span></div>'
      + heatmapHTML(porDia, 119, v => v ? 4 : 0) + '</div>';
    // histórico
    html += '<div class="card pad0"><div class="sec-head" style="padding:12px 14px 4px">Histórico</div><div class="list" style="padding:0 10px 8px">'
      + (sessoes.slice(0, 30).map(s => { const pl = byId('treino_planilhas', s.planilha_id);
        return '<div class="item" data-act="sessao-abrir" data-id="'+s.id+'"><span><i class="fa-solid fa-dumbbell" aria-hidden="true"></i></span><div class="grow"><div class="ttl">'+esc(pl?pl.nome:'Treino')+'</div>'
          + '<div class="sub">'+fmtData(s.data)+' · '+regsDaSessao(s.id).length+' exercícios'+(s.nota?' · '+esc(s.nota):'')+'</div></div></div>'; }).join('')
      || '<div class="empty"><span class="em"><i class="fa-solid fa-dumbbell" aria-hidden="true"></i></span>Nenhum treino ainda. Registrar leva ~1 minuto.</div>') + '</div></div>';
    return html;
  }
});
act('treino-ex-sel', el => { window._trEx = el.value; render(); });
act('sessao-abrir', el => {
  const s = byId('treino_sessoes', el.dataset.id); if (!s) return;
  const pl = byId('treino_planilhas', s.planilha_id);
  const regs = regsDaSessao(s.id);
  modal('<div class="bx-h"><div class="h2"><i class="fa-solid fa-dumbbell" aria-hidden="true"></i> '+esc(pl?pl.nome:'Treino')+'</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
    + '<p class="muted small" style="margin-top:0">'+fmtData(s.data)+(s.nota?' · '+esc(s.nota):'')+'</p>'
    + '<table class="tbl"><tr><th>Exercício</th><th class="num">Carga</th><th class="num">Séries</th></tr>'
    + regs.map(r => '<tr><td>'+esc(r.exercicio_nome)+(r.observacao?'<div class="tiny muted">'+esc(r.observacao)+'</div>':'')+'</td>'
      + '<td class="num">'+(r.carga_max!=null?fmtNum(r.carga_max,1)+'kg':'—')+'</td><td class="num">'+(r.series_feitas??'—')+'</td></tr>').join('')+'</table>'
    + '<div class="bx-foot"><button class="btn danger" data-act="sessao-del" data-id="'+s.id+'">Excluir sessão</button><span class="sp"></span><button class="btn" data-act="m-close">Fechar</button></div>');
});
act('sessao-del', el => {
  const s = byId('treino_sessoes', el.dataset.id);
  confirmBox('Excluir esta sessão e seus registros?', () => {
    const bkpS = {...s}, bkpR = regsDaSessao(s.id).map(r => ({...r}));
    bkpR.forEach(r => dbDelete('treino_registros', r.id));
    dbDelete('treino_sessoes', s.id);
    closeModal(true); render();
    toast('Sessão excluída.', {undo: () => { dbUpsert('treino_sessoes', bkpS); bkpR.forEach(r => dbUpsert('treino_registros', r)); render(); }});
  }, {perigo:1, sim:'Excluir'});
});

/* ---- editor de planilha ---- */
act('planilha-add', () => editModal({ titulo:'Nova planilha', fields:[{k:'nome', l:'Nome', req:1, foco:1, ph:'ex.: Treino C — Pernas'}],
  onSave: v => { const p = dbUpsert('treino_planilhas', { nome: v.nome, ordem: T('treino_planilhas').length, ativo: true }); render(); Actions['planilha-edit']({dataset:{id:p.id}}); } }));
act('planilha-edit', el => {
  const p = byId('treino_planilhas', el.dataset.id); if (!p) return;
  const exs = exsDaPlanilha(p.id);
  modal('<div class="bx-h"><div class="h2"><i class="fa-solid fa-pen" aria-hidden="true"></i> '+esc(p.nome)+'</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
    + '<div class="field"><label>Nome</label><input class="input" id="pl-nome" value="'+esc(p.nome)+'"></div>'
    + '<div class="field"><label>Exercícios (em ordem)</label><div class="list">'
    + exs.map((ex, i) => '<div class="item" style="cursor:default"><div class="grow"><div class="ttl">'+esc(ex.nome)+'</div>'
      + '<div class="sub">'+esc(ex.grupo_muscular||'')+' · '+(ex.series_alvo||3)+'<i class="fa-solid fa-xmark" aria-hidden="true"></i> '+(ex.observacao?' · '+esc(ex.observacao):'')+'</div></div>'
      + '<button class="iconbtn" data-act="ex-move" data-id="'+ex.id+'" data-d="-1"'+(i===0?' disabled':'')+'><i class="fa-solid fa-arrow-up" aria-hidden="true"></i></button>'
      + '<button class="iconbtn" data-act="ex-move" data-id="'+ex.id+'" data-d="1"'+(i===exs.length-1?' disabled':'')+'><i class="fa-solid fa-arrow-down" aria-hidden="true"></i></button>'
      + '<button class="iconbtn" data-act="ex-edit" data-id="'+ex.id+'"><i class="fa-solid fa-pen" aria-hidden="true"></i></button></div>').join('')
    + (exs.length ? '' : '<span class="muted tiny">nenhum exercício</span>') + '</div></div>'
    + '<button class="btn small" data-act="ex-add" data-pl="'+p.id+'"><i class="fa-solid fa-plus" aria-hidden="true"></i> Exercício</button>'
    + '<div class="bx-foot"><button class="btn danger" data-act="planilha-del" data-id="'+p.id+'">Excluir</button><span class="sp"></span>'
    + '<button class="btn primary" data-act="planilha-save" data-id="'+p.id+'">Salvar</button></div>', { wide:true });
});
act('planilha-save', el => { dbPatch('treino_planilhas', el.dataset.id, { nome: $('#pl-nome').value.trim() || 'Planilha' }); closeModal(); render(); });
act('planilha-del', el => {
  const p = byId('treino_planilhas', el.dataset.id);
  confirmBox('Excluir a planilha "'+esc(p.nome)+'"? O histórico de sessões é preservado (nomes de exercícios ficam gravados nos registros).', () => {
    exsDaPlanilha(p.id).forEach(ex => dbDelete('treino_exercicios', ex.id));
    dbDelete('treino_planilhas', p.id);
    closeModal(true); render();
  }, {perigo:1, sim:'Excluir'});
});
const exFields = [
  {k:'nome', l:'Nome', req:1, foco:1, ph:'ex.: Supino reto'},
  {k:'grupo_muscular', t:'sel', l:'Grupo muscular', meia:1, opts: GRUPOS_MUSC},
  {k:'series_alvo', t:'num', l:'Séries-alvo', meia:1, def:3},
  {k:'observacao', l:'Observação técnica', ph:'ex.: pegada fechada, 2s na descida'}
];
act('ex-add', el => { const pid = el.dataset.pl;
  editModal({ titulo:'Novo exercício', fields: exFields,
    onSave: v => { dbUpsert('treino_exercicios', { planilha_id: pid, ...v, ordem: exsDaPlanilha(pid).length }); closeModal(true); render(); Actions['planilha-edit']({dataset:{id:pid}}); } }); });
act('ex-edit', el => {
  const ex = byId('treino_exercicios', el.dataset.id);
  editModal({ titulo:'Exercício', fields: exFields, vals: ex,
    onSave: v => { dbPatch('treino_exercicios', ex.id, v); closeModal(true); render(); Actions['planilha-edit']({dataset:{id:ex.planilha_id}}); },
    onDelete: () => { dbDelete('treino_exercicios', ex.id); closeModal(true); render(); Actions['planilha-edit']({dataset:{id:ex.planilha_id}}); } });
});
act('ex-move', el => {
  const ex = byId('treino_exercicios', el.dataset.id); const d = Number(el.dataset.d);
  const irmaos = exsDaPlanilha(ex.planilha_id);
  const i = irmaos.findIndex(x => x.id === ex.id), j = i + d;
  if (j < 0 || j >= irmaos.length) return;
  dbPatch('treino_exercicios', irmaos[i].id, {ordem: j}); dbPatch('treino_exercicios', irmaos[j].id, {ordem: i});
  closeModal(true); Actions['planilha-edit']({dataset:{id:ex.planilha_id}});
});
/* ════════════════ ETAPA 8 — CORRIDA + CORPO ════════════════ */
const paceSeg = c => c.distancia_km > 0 ? c.tempo_seg / c.distancia_km : 0;
const paceFmt = segKm => { if (!segKm || !isFinite(segKm)) return '—'; const m = Math.floor(segKm/60), s = Math.round(segKm%60); return m + ':' + pad2(s) + '/km'; };
const TIPOS_CORRIDA = ['leve','longo','intervalado','ritmo','prova','outro'];

act('qa-corrida', () => {
  closeModal();
  modal('<div class="bx-h"><div class="h2"><i class="fa-solid fa-person-running" aria-hidden="true"></i> Registrar corrida</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
    + '<div class="frow"><div class="field"><label>Distância (km) *</label><input class="input" id="cr-km" type="number" step="any" inputmode="decimal" data-inp="cr-pace" autofocus></div>'
    + '<div class="field"><label>Tempo (mm:ss ou hh:mm:ss) *</label><input class="input" id="cr-tempo" placeholder="52:30" data-inp="cr-pace"></div></div>'
    + '<div class="banner acc" id="cr-pace-out" style="margin-bottom:12px">Pace: —</div>'
    + '<div class="frow"><div class="field"><label>Data</label><input class="input" type="date" id="cr-data" value="'+hoje()+'"></div>'
    + '<div class="field"><label>Tipo</label><select class="select" id="cr-tipo">'+TIPOS_CORRIDA.map(t => '<option>'+t+'</option>').join('')+'</select></div></div>'
    + '<div class="field"><label>Percepção de esforço (1 fácil – 10 máximo)</label><div class="row"><input type="range" min="1" max="10" value="5" id="cr-perc" style="flex:1;accent-color:var(--acc)" data-inp="cr-perc-out"><b id="cr-perc-v">5</b></div></div>'
    + '<div class="field"><label>Nota</label><input class="input" id="cr-nota" placeholder="como foi?"></div>'
    + '<div class="bx-foot"><button class="btn ghost" data-act="m-close">Cancelar</button><button class="btn primary" data-act="corrida-salvar"><i class="fa-solid fa-check" aria-hidden="true"></i> Salvar corrida</button></div>');
});
act('cr-pace', () => {
  const km = Number($('#cr-km').value), seg = parseTempo($('#cr-tempo').value);
  $('#cr-pace-out').textContent = (km > 0 && seg > 0) ? 'Pace: ' + paceFmt(seg/km) + ' · ' + fmtDur(seg) + ' para ' + fmtNum(km,2) + ' km' : 'Pace: —';
});
act('cr-perc-out', el => { $('#cr-perc-v').textContent = el.value; });
act('corrida-salvar', () => {
  const km = Number($('#cr-km').value), seg = parseTempo($('#cr-tempo').value);
  if (!(km > 0) || !(seg > 0)) { toast('Preencha distância e tempo.', {icone:'<i class="fa-solid fa-person-running" aria-hidden="true"></i>'}); return; }
  const antes = recordesCorrida();
  const c = dbUpsert('corridas', { data: $('#cr-data').value || hoje(), distancia_km: km, tempo_seg: seg,
    percepcao: Number($('#cr-perc').value) || null, tipo: $('#cr-tipo').value, nota: $('#cr-nota').value.trim() || null });
  autoHabito('corrida', km);
  closeModal();
  toast(' ' + fmtNum(km,2) + ' km @ ' + paceFmt(seg/km) + ' registrados', { undo: () => { dbDelete('corridas', c.id); render(); } });
  const dep = recordesCorrida();
  const novos = [];
  if (dep.maiorKm > antes.maiorKm) novos.push('maior distância: '+fmtNum(dep.maiorKm,2)+'km');
  if (antes.melhorPace && dep.melhorPace < antes.melhorPace) novos.push('melhor pace: '+paceFmt(dep.melhorPace));
  if (novos.length) setTimeout(() => toast(' Recorde! ' + novos.join(' · '), {ms:6000}), 700);
  if (window.checkConquistas) checkConquistas('corrida');
  render();
});
function recordesCorrida() {
  const cs = T('corridas');
  const out = { maiorKm: 0, melhorPace: null, melhorPace5: null, maisKmMes: 0, maisKmSemana: 0, total: 0 };
  const porMes = {}, porSem = {};
  for (const c of cs) {
    const km = Number(c.distancia_km) || 0;
    out.total += km;
    if (km > out.maiorKm) out.maiorKm = km;
    const p = paceSeg(c);
    if (km >= 1 && p > 0 && (out.melhorPace === null || p < out.melhorPace)) out.melhorPace = p;
    if (km >= 5 && p > 0 && (out.melhorPace5 === null || p < out.melhorPace5)) out.melhorPace5 = p;
    porMes[mesDe(c.data)] = (porMes[mesDe(c.data)] || 0) + km;
    porSem[inicioSemana(c.data)] = (porSem[inicioSemana(c.data)] || 0) + km;
  }
  for (const m in porMes) if (porMes[m] > out.maisKmMes) out.maisKmMes = porMes[m];
  for (const s in porSem) if (porSem[s] > out.maisKmSemana) out.maisKmSemana = porSem[s];
  return out;
}

/* ---- CORPO ---- */
const MEDIDAS = [['cintura','Cintura'],['quadril','Quadril'],['peito','Peito'],['braco','Braço'],['coxa','Coxa']];
act('qa-peso', () => {
  closeModal();
  const ult = ordenar(T('corpo_registros'), r => r.data, true)[0];
  modal('<div class="bx-h"><div class="h2"><i class="fa-solid fa-scale-balanced" aria-hidden="true"></i> Peso e medidas</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
    + '<div class="frow"><div class="field"><label>Peso (kg)</label><input class="input" id="cp-peso" type="number" step="any" inputmode="decimal" autofocus placeholder="'+(ult&&ult.peso_kg?fmtNum(ult.peso_kg,1):'')+'"></div>'
    + '<div class="field"><label>Data</label><input class="input" type="date" id="cp-data" value="'+hoje()+'"></div></div>'
    + '<details class="help"><summary>Medidas (cm, opcionais)</summary><div class="frow" style="flex-wrap:wrap;margin-top:8px">'
    + MEDIDAS.map(([k,l]) => '<div class="field" style="min-width:100px"><label>'+l+'</label><input class="input" type="number" step="any" id="cp-'+k+'" placeholder="'+(ult&&ult.medidas&&ult.medidas[k]?ult.medidas[k]:'')+'"></div>').join('')
    + '</div></details>'
    + '<div class="bx-foot"><button class="btn ghost" data-act="m-close">Cancelar</button><button class="btn primary" data-act="corpo-salvar"><i class="fa-solid fa-check" aria-hidden="true"></i> Salvar</button></div>');
});
act('corpo-salvar', () => {
  const peso = $('#cp-peso').value === '' ? null : Number($('#cp-peso').value);
  const medidas = {};
  let temMedida = false;
  MEDIDAS.forEach(([k]) => { const v = $('#cp-'+k).value; if (v !== '') { medidas[k] = Number(v); temMedida = true; } });
  if (peso == null && !temMedida) { toast('Preencha pelo menos o peso ou uma medida.'); return; }
  const r = dbUpsert('corpo_registros', { data: $('#cp-data').value || hoje(), peso_kg: peso, medidas: temMedida ? medidas : null });
  closeModal();
  toast('Registro corporal salvo', {icone:'<i class="fa-solid fa-ruler" aria-hidden="true"></i>', undo: () => { dbDelete('corpo_registros', r.id); render(); }});
  render();
});

/* ---- página CORRIDA (abas Corrida | Corpo) ---- */
// 'corrida' agora vive dentro de Treino; rota mantida p/ links antigos (#/corrida)
reg('corrida', {
  titulo: 'Treino',
  render: (params) => Views.treino.render(params[0] === 'corpo' ? ['corpo'] : ['corrida'])
});
function corridaTabHTML() {
  const cs = ordenar(T('corridas'), c => c.data + (c.criado_em||''), true);
  const rec = recordesCorrida();
  const anoAtual = new Date().getFullYear();
  const kmAno = sum(cs.filter(c => anoDe(c.data) === anoAtual).map(c => c.distancia_km));
  let html = '<button class="btn primary" data-act="qa-corrida" style="margin-bottom:14px"><i class="fa-solid fa-plus" aria-hidden="true"></i> Registrar corrida</button>';
  html += '<div class="grid4">'
    + '<div class="kpi"><div class="l">km no ano</div><div class="v">'+fmtNum(kmAno,1)+'</div></div>'
    + '<div class="kpi"><div class="l"><i class="fa-solid fa-trophy" aria-hidden="true"></i> melhor pace</div><div class="v" style="font-size:18px">'+paceFmt(rec.melhorPace)+'</div><div class="d muted tiny">≥5km: '+paceFmt(rec.melhorPace5)+'</div></div>'
    + '<div class="kpi"><div class="l"><i class="fa-solid fa-trophy" aria-hidden="true"></i> maior distância</div><div class="v">'+fmtNum(rec.maiorKm,1)+' km</div></div>'
    + '<div class="kpi"><div class="l"><i class="fa-solid fa-trophy" aria-hidden="true"></i> melhor mês</div><div class="v">'+fmtNum(rec.maisKmMes,0)+' km</div></div></div>';
  if (cs.length) {
    const ultimas = ordenar(cs.slice(0, 20), c => c.data);
    html += '<div class="card"><div class="h2"><i class="fa-solid fa-stopwatch" aria-hidden="true"></i> Pace no tempo</div>'
      + svgLinha(ultimas.map(c => ({ x: fmtDataCurta(c.data), y: Math.round(paceSeg(c)) })), { fmt: v => paceFmt(v), cor:'var(--p3)' })
      + '<div class="tiny muted">menor = mais rápido</div></div>';
    const semanas = [];
    for (let i = 11; i >= 0; i--) {
      const s = addDias(inicioSemana(hoje()), -7*i);
      semanas.push({ x: fmtDataCurta(s), y: Math.round(sum(cs.filter(c => inicioSemana(c.data) === s).map(c => c.distancia_km))*10)/10 });
    }
    html += '<div class="card"><div class="h2"><i class="fa-solid fa-chart-column" aria-hidden="true"></i> Volume semanal (12 semanas)</div>' + svgBarras(semanas, { fmt: v => v+'km' }) + '</div>';
    const meses = [];
    for (let m = 0; m < 12; m++) {
      const ym = anoAtual + '-' + pad2(m+1);
      meses.push({ x: MESES_C[m], y: Math.round(sum(cs.filter(c => mesDe(c.data) === ym).map(c => c.distancia_km))) });
    }
    html += '<div class="card"><div class="h2"><i class="fa-solid fa-chart-line" aria-hidden="true"></i> km por mês em '+anoAtual+'</div>' + svgBarras(meses, { fmt: v => v }) + '</div>';
  }
  html += '<div class="card pad0"><div class="sec-head" style="padding:12px 14px 4px">Histórico</div><div class="list" style="padding:0 10px 8px">'
    + (cs.slice(0, 30).map(c => '<div class="item" data-act="corrida-edit" data-id="'+c.id+'"><span><i class="fa-solid fa-person-running" aria-hidden="true"></i></span><div class="grow">'
      + '<div class="ttl">'+fmtNum(c.distancia_km,2)+' km · '+paceFmt(paceSeg(c))+'</div>'
      + '<div class="sub">'+fmtData(c.data)+' · '+fmtDur(c.tempo_seg)+' · '+esc(c.tipo||'')+(c.percepcao?' · esforço '+c.percepcao+'/10':'')+(c.nota?' · '+esc(c.nota):'')+'</div></div></div>').join('')
    || '<div class="empty"><span class="em"><i class="fa-solid fa-person-running" aria-hidden="true"></i></span>Primeira corrida ainda não registrada.</div>') + '</div></div>';
  return html;
}
act('corrida-edit', el => {
  const c = byId('corridas', el.dataset.id); if (!c) return;
  editModal({ titulo:'Editar corrida', fields: [
      {k:'data', t:'date', l:'Data', meia:1},
      {k:'distancia_km', t:'num', l:'Distância (km)', meia:1, req:1},
      {k:'tempo', l:'Tempo (mm:ss)', meia:1, req:1},
      {k:'tipo', t:'sel', l:'Tipo', meia:1, opts: TIPOS_CORRIDA},
      {k:'percepcao', t:'num', l:'Percepção 1–10', meia:1},
      {k:'nota', l:'Nota'}
    ], vals: {...c, tempo: fmtDur(c.tempo_seg)},
    onSave: v => { const seg = parseTempo(v.tempo); if (!(seg>0) || !(v.distancia_km>0)) { toast('Tempo/distância inválidos.'); return; }
      dbPatch('corridas', c.id, { data: v.data, distancia_km: v.distancia_km, tempo_seg: seg, tipo: v.tipo, percepcao: v.percepcao, nota: v.nota }); render(); },
    onDelete: () => { const bkp = {...c}; dbDelete('corridas', c.id); render();
      toast('Corrida excluída.', {undo: () => { dbUpsert('corridas', bkp); render(); }}); } });
});
function corpoTabHTML() {
  const rs = ordenar(T('corpo_registros'), r => r.data);
  const comPeso = rs.filter(r => r.peso_kg != null);
  const ult = rs[rs.length-1];
  let html = '<button class="btn primary" data-act="qa-peso" style="margin-bottom:14px"><i class="fa-solid fa-plus" aria-hidden="true"></i> Registrar peso/medidas</button>';
  if (comPeso.length) {
    const atual = comPeso[comPeso.length-1], primeiro = comPeso[0];
    html += '<div class="grid3">'
      + '<div class="kpi"><div class="l">peso atual</div><div class="v">'+fmtNum(atual.peso_kg,1)+' kg</div><div class="d muted tiny">'+fmtData(atual.data)+'</div></div>'
      + '<div class="kpi"><div class="l">variação total</div><div class="v '+(atual.peso_kg-primeiro.peso_kg<=0?'ok':'warn')+'">'+(atual.peso_kg-primeiro.peso_kg>0?'+':'')+fmtNum(atual.peso_kg-primeiro.peso_kg,1)+' kg</div></div>'
      + '<div class="kpi"><div class="l">registros</div><div class="v">'+rs.length+'</div></div></div>'
      + '<div class="card"><div class="h2"><i class="fa-solid fa-scale-balanced" aria-hidden="true"></i> Evolução do peso</div>'
      + svgLinha(comPeso.slice(-30).map(r => ({ x: fmtDataCurta(r.data), y: Number(r.peso_kg) })), { fmt: v => fmtNum(v,1)+'kg', cor:'var(--ok)' }) + '</div>';
  }
  if (ult && ult.medidas) {
    const ant = [...rs].reverse().find(r => r !== ult && r.medidas);
    html += '<div class="card"><div class="h2"><i class="fa-solid fa-ruler" aria-hidden="true"></i> Últimas medidas <span class="tiny muted">('+fmtData(ult.data)+')</span></div><div class="row wrap">'
      + MEDIDAS.filter(([k]) => ult.medidas[k] != null).map(([k,l]) => {
        const d = ant && ant.medidas && ant.medidas[k] != null ? ult.medidas[k] - ant.medidas[k] : null;
        return '<div class="kpi" style="min-width:110px"><div class="l">'+l+'</div><div class="v" style="font-size:18px">'+fmtNum(ult.medidas[k],1)+' cm</div>'
          + (d !== null ? '<div class="d '+(d<=0?'ok':'warn')+'">'+(d>0?'+':'')+fmtNum(d,1)+'</div>' : '') + '</div>'; }).join('') + '</div></div>';
  }
  html += '<div class="card pad0"><div class="sec-head" style="padding:12px 14px 4px">Histórico</div><div class="list" style="padding:0 10px 8px">'
    + ([...rs].reverse().slice(0, 20).map(r => '<div class="item" style="cursor:default"><span><i class="fa-solid fa-ruler" aria-hidden="true"></i></span><div class="grow">'
      + '<div class="ttl">'+(r.peso_kg!=null?fmtNum(r.peso_kg,1)+' kg':'medidas')+'</div><div class="sub">'+fmtData(r.data)
      + (r.medidas ? ' · ' + MEDIDAS.filter(([k]) => r.medidas[k]!=null).map(([k,l]) => l+' '+r.medidas[k]).join(', ') : '') + '</div></div>'
      + '<button class="iconbtn" data-act="corpo-del" data-id="'+r.id+'"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>').join('')
    || '<div class="empty"><span class="em"><i class="fa-solid fa-ruler" aria-hidden="true"></i></span>Nenhum registro corporal.</div>') + '</div></div>';
  return html;
}
act('corpo-del', el => { const r = {...byId('corpo_registros', el.dataset.id)}; dbDelete('corpo_registros', el.dataset.id); render();
  toast('Registro excluído.', {undo: () => { dbUpsert('corpo_registros', r); render(); }}); });
/* ════════════════ ETAPA 9 — LEITURA + REPETIÇÃO ESPAÇADA + INSIGHT DO DIA ════════════════ */
const INTERVALOS_SRS = [1, 3, 7, 21, 60, 120];
const STATUS_LIVRO = [['quero_ler','📚 quero ler'],['lendo','📖 lendo'],['concluido','✅ concluído'],['abandonado','🕊️ abandonado']];
const notasDe = (campo, id) => T('leitura_notas').filter(n => n[campo] === id);
const fonteDaNota = n => n.livro_id ? (byId('livros', n.livro_id)||{}).titulo : n.artigo_id ? (byId('artigos', n.artigo_id)||{}).titulo : null;

/* ---- fila de repetição espaçada (regra 15) ---- */
function filaInsights() {
  return ordenar(T('leitura_notas').filter(n => n.tipo === 'insight' && !n.arquivada && (n.proxima_revisao || hoje()) <= hoje()),
    n => n.proxima_revisao || '').slice(0, 3);
}
function insightDoDiaHTML() {
  const fila = filaInsights();
  if (!fila.length) return '';
  const n = fila[0];
  const fonte = fonteDaNota(n);
  return '<div class="card" style="border-color:rgba(124,92,252,.45)"><div class="card-h"><div class="h2"><i class="fa-solid fa-lightbulb" aria-hidden="true"></i> Insight do Dia</div>'
    + (fila.length > 1 ? '<span class="badge acc">'+fila.length+' na fila</span>' : '') + '</div>'
    + '<div class="prose" style="font-size:15px;margin-bottom:10px">'+mdRender(n.conteudo)+'</div>'
    + (fonte ? '<div class="tiny muted" style="margin-bottom:10px">— '+esc(fonte)+(n.pagina?', p. '+n.pagina:'')+'</div>' : '')
    + '<div class="row wrap"><button class="btn small primary" data-act="srs-lembrei" data-id="'+n.id+'"><i class="fa-solid fa-check" aria-hidden="true"></i> Lembrei</button>'
    + '<button class="btn small" data-act="srs-arquivar" data-id="'+n.id+'"><i class="fa-solid fa-box" aria-hidden="true"></i> Arquivar</button>'
    + '<button class="btn small" data-act="srs-editor" data-id="'+n.id+'"><i class="fa-solid fa-pen-nib" aria-hidden="true"></i> Abrir no editor</button></div></div>';
}
act('srs-lembrei', el => {
  const n = byId('leitura_notas', el.dataset.id); if (!n) return;
  const atual = Number(n.intervalo_dias) || 1;
  const prox = INTERVALOS_SRS.find(i => i > atual) || 120;
  dbPatch('leitura_notas', n.id, { intervalo_dias: prox, proxima_revisao: addDias(hoje(), prox) });
  toast(' Volta em ' + prox + ' dias.');
  render();
});
act('srs-arquivar', el => {
  const n = byId('leitura_notas', el.dataset.id); if (!n) return;
  dbPatch('leitura_notas', n.id, { arquivada: true });
  toast('Insight arquivado.', { undo: () => { dbPatch('leitura_notas', n.id, { arquivada: false }); render(); } });
  render();
});
act('srs-editor', el => {
  const n = byId('leitura_notas', el.dataset.id); if (!n) return;
  const fonte = fonteDaNota(n);
  const tx = dbUpsert('textos', { titulo: 'Sobre: ' + (n.conteudo.slice(0, 40)) + (n.conteudo.length > 40 ? '…' : ''),
    conteudo: '> ' + n.conteudo.replace(/\n/g, '\n> ') + (fonte ? '\n> — ' + fonte : '') + '\n\n', status: 'rascunho',
    tags: ['insight'], palavras: contarPalavras(n.conteudo), atualizado_em: nowISO() });
  Actions['srs-lembrei'](el);
  nav('escrita/editor/' + tx.id);
});

/* ---- registrar páginas (FAB / atalho Hoje) ---- */
act('qa-leitura', () => {
  closeModal();
  const lendo = T('livros').filter(l => l.status === 'lendo');
  if (!lendo.length) { toast('Marque um livro como "lendo" primeiro.', {icone:'<i class="fa-solid fa-book-open" aria-hidden="true"></i>'}); nav('leitura'); return; }
  modal('<div class="bx-h"><div class="h2"><i class="fa-solid fa-book-open" aria-hidden="true"></i> Registrar leitura</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
    + '<div class="field"><label>Livro</label><select class="select" id="lt-livro">'
    + lendo.map(l => '<option value="'+l.id+'">'+esc(l.titulo)+' ('+(l.pagina_atual||0)+'/'+(l.paginas_total||'?')+')</option>').join('') + '</select></div>'
    + '<div class="field"><label>Páginas lidas agora</label><input class="input" type="number" id="lt-pgs" inputmode="numeric" autofocus placeholder="ex.: 12"></div>'
    + '<div class="bx-foot"><button class="btn ghost" data-act="m-close">Cancelar</button><button class="btn primary" data-act="leitura-salvar"><i class="fa-solid fa-check" aria-hidden="true"></i> Registrar</button></div>');
});
act('leitura-salvar', () => {
  const livro = byId('livros', $('#lt-livro').value);
  const pgs = Number($('#lt-pgs').value);
  if (!livro || !(pgs > 0)) { toast('Quantas páginas você leu?', {icone:'<i class="fa-solid fa-book-open" aria-hidden="true"></i>'}); return; }
  registrarPaginas(livro, pgs);
  closeModal();
});
function registrarPaginas(livro, pgs) {
  const reg = dbUpsert('leitura_registros', { livro_id: livro.id, data: hoje(), paginas: pgs });
  const novaPag = Math.min((livro.pagina_atual || 0) + pgs, livro.paginas_total || 99999);
  dbPatch('livros', livro.id, { pagina_atual: novaPag });
  autoHabito('leitura', pgs);
  toast(' +' + pgs + ' páginas em "' + esc(livro.titulo) + '"', { undo: () => {
    dbDelete('leitura_registros', reg.id); dbPatch('livros', livro.id, { pagina_atual: livro.pagina_atual || 0 }); render(); } });
  if (window.checkConquistas) checkConquistas('leitura');
  if (livro.paginas_total && novaPag >= livro.paginas_total && livro.status !== 'concluido') {
    setTimeout(() => modal('<div class="bx-h"><div class="h2"><i class="fa-solid fa-champagne-glasses" aria-hidden="true"></i> Terminou o livro?</div></div>'
      + '<p><b>'+esc(livro.titulo)+'</b> chegou à última página!</p>'
      + '<div class="bx-foot"><button class="btn ghost" data-act="m-close">Ainda não</button>'
      + '<button class="btn primary" data-act="livro-concluir" data-id="'+livro.id+'"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> Concluir livro</button></div>'), 600);
  }
  render();
}
act('livro-concluir', el => {
  dbPatch('livros', el.dataset.id, { status: 'concluido', fim: hoje() });
  closeModal(); render();
  toast('Livro concluído! Avalie-o quando quiser.', {icone:'<i class="fa-solid fa-book" aria-hidden="true"></i>'});
  if (window.checkConquistas) checkConquistas('leitura');
});

/* ---- página LEITURA ---- */
reg('leitura', {
  titulo: 'Leitura',
  render: (params) => {
    const aba = params[0] || 'livros';
    let html = '<div class="row" style="margin-bottom:10px"><div class="h1" style="flex:1"><i class="fa-solid fa-book-open" aria-hidden="true"></i> Leitura</div>'
      + '<div class="seg"><button class="'+(aba==='livros'?'on':'')+'" data-act="nav" data-r="leitura"><i class="fa-solid fa-book" aria-hidden="true"></i> Livros</button>'
      + '<button class="'+(aba==='artigos'?'on':'')+'" data-act="nav" data-r="leitura/artigos"><i class="fa-solid fa-newspaper" aria-hidden="true"></i> Artigos</button>'
      + '<button class="'+(aba==='insights'?'on':'')+'" data-act="nav" data-r="leitura/insights"><i class="fa-solid fa-lightbulb" aria-hidden="true"></i> Insights</button></div></div>';
    if (aba === 'artigos') return html + artigosTabHTML();
    if (aba === 'insights') return html + insightsTabHTML();
    return html + livrosTabHTML();
  }
});
function livroCardHTML(l) {
  const pct = l.paginas_total ? Math.round((l.pagina_atual||0)/l.paginas_total*100) : 0;
  return '<div class="card" style="margin-bottom:10px"><div class="row" data-act="livro-abrir" data-id="'+l.id+'" style="cursor:pointer">'
    + '<span style="font-size:24px"><i class="fa-solid fa-book" aria-hidden="true"></i></span><div class="grow"><b>'+esc(l.titulo)+'</b>'
    + '<div class="tiny muted">'+esc(l.autor||'')+(l.avaliacao?' · '+'<i class="fa-solid fa-star" aria-hidden="true"></i>'.repeat(l.avaliacao):'')+(l.area_id?' · '+(areaDe(l.area_id)||{}).nome:'')+'</div>'
    + (l.status==='lendo' && l.paginas_total ? '<div class="row" style="margin-top:6px"><div class="bar" style="flex:1"><i style="width:'+pct+'%"></i></div><span class="tiny muted">'+(l.pagina_atual||0)+'/'+l.paginas_total+' ('+pct+'%)</span></div>' : '')
    + '</div>'+(l.status==='lendo' ? '<button class="btn small primary" data-act="livro-pgs" data-id="'+l.id+'"><i class="fa-solid fa-plus" aria-hidden="true"></i> págs</button>' : '')+'</div></div>';
}
function livrosTabHTML() {
  const ls = T('livros');
  const grupo = st => ls.filter(l => l.status === st);
  let html = '<button class="btn primary" data-act="livro-add" style="margin-bottom:14px"><i class="fa-solid fa-plus" aria-hidden="true"></i> Livro</button>';
  const lendo = grupo('lendo'), querLer = grupo('quero_ler'), conc = ordenar(grupo('concluido'), l => l.fim||'', true), aband = grupo('abandonado');
  if (lendo.length) html += '<div class="sect"><div class="h2"><i class="fa-solid fa-book-open" aria-hidden="true"></i> Lendo agora</div></div>' + lendo.map(livroCardHTML).join('');
  if (querLer.length) html += '<div class="sect"><div class="h2"><i class="fa-solid fa-book" aria-hidden="true"></i> Quero ler</div></div>' + querLer.map(livroCardHTML).join('');
  if (conc.length) html += '<div class="sect"><div class="h2"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> Concluídos ('+conc.length+')</div></div>' + conc.map(livroCardHTML).join('');
  if (aband.length) html += '<details class="help"><summary><i class="fa-solid fa-dove" aria-hidden="true"></i> Abandonados ('+aband.length+')</summary>' + aband.map(livroCardHTML).join('') + '</details>';
  if (!ls.length) html += '<div class="card"><div class="empty"><span class="em"><i class="fa-solid fa-book" aria-hidden="true"></i></span>Sua biblioteca começa com o primeiro livro.</div></div>';
  return html;
}
act('livro-pgs', el => {
  const l = byId('livros', el.dataset.id);
  modal('<div class="bx-h"><div class="h2"><i class="fa-solid fa-book-open" aria-hidden="true"></i> '+esc(l.titulo)+'</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
    + '<div class="field"><label>Páginas lidas agora</label><input class="input" type="number" id="lt-pgs" autofocus></div>'
    + '<div class="bx-foot"><button class="btn primary" data-act="livro-pgs-save" data-id="'+l.id+'"><i class="fa-solid fa-check" aria-hidden="true"></i> Registrar</button></div>');
});
act('livro-pgs-save', el => { const l = byId('livros', el.dataset.id); const p = Number($('#lt-pgs').value);
  if (!(p>0)) { toast('Quantas páginas?'); return; } closeModal(); registrarPaginas(l, p); });
const livroFields = () => [
  {k:'titulo', l:'Título', req:1, foco:1},
  {k:'autor', l:'Autor', meia:1},
  {k:'area_id', t:'sel', l:'Área', meia:1, opts: optsAreas()},
  {k:'status', t:'sel', l:'Status', meia:1, opts: STATUS_LIVRO.map(([v,t]) => ({v,t}))},
  {k:'paginas_total', t:'num', l:'Total de páginas', meia:1},
  {k:'pagina_atual', t:'num', l:'Página atual', meia:1},
  {k:'inicio', t:'date', l:'Começou em', meia:1},
  {k:'fim', t:'date', l:'Terminou em', meia:1},
  {k:'avaliacao', t:'stars', l:'Avaliação'},
  {k:'resenha', t:'ta', l:'Resenha / impressões', rows:3}
];
act('livro-add', () => editModal({ titulo:'Novo livro', fields: livroFields(), vals:{status:'quero_ler'},
  onSave: v => { dbUpsert('livros', v); render(); } }));
act('livro-abrir', el => {
  const l = byId('livros', el.dataset.id); if (!l) return;
  editModal({ titulo:'📕 Livro', fields: livroFields(), vals: l,
    extra: '<div class="field"><label>Notas deste livro</label>'+notasListaHTML(notasDe('livro_id', l.id))+'</div>'
      + notaFormHTML('livro', l.id),
    onSave: v => { if (v.status === 'concluido' && !v.fim) v.fim = hoje(); if (v.status === 'lendo' && !v.inicio) v.inicio = hoje();
      dbPatch('livros', l.id, v); render(); if (window.checkConquistas) checkConquistas('leitura'); },
    onDelete: () => { notasDe('livro_id', l.id).forEach(n => dbDelete('leitura_notas', n.id));
      T('leitura_registros').filter(r => r.livro_id === l.id).forEach(r => dbDelete('leitura_registros', r.id));
      dbDelete('livros', l.id); render(); toast('Livro excluído.'); } });
});

/* ---- notas (citação / anotação / insight) ----
   Cada tipo tem cor própria (barra lateral + ícone + chip selecionado) para ser
   reconhecido de relance; sem cor, os três tipos ficavam visualmente idênticos. */
const NOTA_TIPOS = [
  { v:'citacao',  icone:'<i class="fa-solid fa-quote-left" aria-hidden="true"></i>',  rotulo:'citação',  plural:'citações',  cor:'#5CC8FC', soft:'rgba(92,200,252,.14)' },
  { v:'anotacao', icone:'<i class="fa-solid fa-note-sticky" aria-hidden="true"></i>', rotulo:'anotação', plural:'anotações', cor:'#FFB454', soft:'rgba(255,180,84,.14)' },
  { v:'insight',  icone:'<i class="fa-solid fa-lightbulb" aria-hidden="true"></i>', rotulo:'insight',  plural:'insights',  cor:'#7C5CFC', soft:'rgba(124,92,252,.16)' }
];
const notaTipo = v => NOTA_TIPOS.find(t => t.v === v) || NOTA_TIPOS[2];
addCSS('.nota-item{border-left:3px solid var(--border);padding-left:11px!important;border-radius:0 8px 8px 0}'
 + '.nota-item .nota-em{font-size:15px;line-height:1.3;flex:none}'
 + '.chip.nt{border-color:currentColor}.chip.nt:not(.sel){color:var(--txt2);border-color:var(--border)}');
function notasListaHTML(notas) {
  if (!notas.length) return '<span class="muted tiny">nenhuma nota ainda</span>';
  return '<div class="list">' + ordenar(notas, n => n.criado_em||'', true).map(n => {
    const tp = notaTipo(n.tipo);
    return '<div class="item nota-item" style="cursor:default;align-items:flex-start;border-left-color:'+tp.cor+'">'
    + '<span class="nota-em" style="color:'+tp.cor+'">'+tp.icone+'</span>'
    + '<div class="grow"><div style="white-space:pre-wrap;font-size:13.5px">'+esc(n.conteudo)+'</div>'
    + '<div class="sub">'+(n.pagina?'p. '+n.pagina+' · ':'')+(n.tags||[]).map(t => '#'+esc(t)).join(' ')
    + (n.tipo==='insight' && !n.arquivada ? ' · <i class="fa-solid fa-repeat" aria-hidden="true"></i> revisão '+fmtData(n.proxima_revisao||hoje()) : '')+'</div></div>'
    + '<button class="iconbtn" data-act="nota-del" data-id="'+n.id+'"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'; }).join('') + '</div>';
}
/* Em artigos, "página" e "tags" não têm uso — o formulário mostra só tipo + texto. */
function notaFormHTML(refTipo, refId) {
  const detalhes = refTipo !== 'artigo';
  return '<div class="card" style="background:var(--bg);padding:12px"><div class="row wrap" style="margin-bottom:8px" id="nota-tipos">'
    + NOTA_TIPOS.map((tp, i) => '<span class="chip mini nt'+(i===2?' sel':'')+'" data-act="nota-tipo" data-v="'+tp.v+'"'
      + ' style="color:'+tp.cor+(i===2?';background:'+tp.soft:'')+'">'+tp.icone+' '+tp.rotulo+'</span>').join('') + '</div>'
    + '<textarea class="textarea" id="nota-txt" rows="2" placeholder="escreva a nota…"></textarea>'
    + '<div class="row" style="margin-top:8px">'
    + (detalhes ? '<input class="input" id="nota-pag" type="number" placeholder="pág." style="width:80px">'
      + '<input class="input" id="nota-tags" placeholder="tags, separadas, por, vírgula" style="flex:1">' : '<span class="sp"></span>')
    + '<button class="btn small primary" data-act="nota-add" data-rt="'+refTipo+'" data-rid="'+refId+'">＋</button></div></div>';
}
act('nota-tipo', el => {
  $$('#nota-tipos .chip').forEach(c => { c.classList.remove('sel'); c.style.background = ''; });
  el.classList.add('sel'); el.style.background = notaTipo(el.dataset.v).soft;
});
act('nota-add', el => {
  const txt = $('#nota-txt').value.trim();
  if (!txt) { toast('Escreva a nota.'); return; }
  const sel = $('#nota-tipos .chip.sel');
  const tipo = sel ? sel.dataset.v : 'insight';
  const pag = $('#nota-pag'), tags = $('#nota-tags');   // ausentes em artigos
  criarNota({ tipo, conteudo: txt, pagina: (pag && Number(pag.value)) || null,
    tags: tags ? tags.value.split(',').map(s => s.trim()).filter(Boolean) : [],
    livro_id: el.dataset.rt === 'livro' ? el.dataset.rid : null,
    artigo_id: el.dataset.rt === 'artigo' ? el.dataset.rid : null });
  $('#nota-txt').value = ''; if (tags) tags.value = ''; if (pag) pag.value = '';
  toast((tipo==='insight'?' Insight salvo — entra na repetição espaçada.':'Nota salva'));
});
function criarNota(n) {
  const row = dbUpsert('leitura_notas', { ...n, proxima_revisao: addDias(hoje(), 1), intervalo_dias: 1, arquivada: false });
  if (window.checkConquistas) checkConquistas('leitura');
  return row;
}
act('nota-del', el => { const n = {...byId('leitura_notas', el.dataset.id)}; dbDelete('leitura_notas', el.dataset.id);
  el.closest('.item').remove(); toast('Nota excluída.', {undo: () => { dbUpsert('leitura_notas', n); render(); }}); });

/* ---- artigos (3 modos em cascata: embed → extração → colar) ---- */
function artigosTabHTML() {
  const as = ordenar(T('artigos'), a => a.criado_em||'', true);
  const paraLer = as.filter(a => a.status !== 'lido'), lidos = as.filter(a => a.status === 'lido');
  const item = a => '<div class="item" data-act="artigo-abrir" data-id="'+a.id+'"><span><i class="fa-solid fa-newspaper" aria-hidden="true"></i></span><div class="grow">'
    + '<div class="ttl">'+esc(a.titulo)+'</div><div class="sub">'+esc(a.fonte||(a.url?new URL(a.url).hostname:''))
    + (a.conteudo_cache?' · <span class="ok">offline <i class="fa-solid fa-check" aria-hidden="true"></i></span>':'')+'</div></div>'
    + (a.status!=='lido'?'<button class="btn small" data-act="artigo-lido" data-id="'+a.id+'"><i class="fa-solid fa-check" aria-hidden="true"></i> lido</button>':'')+'</div>';
  return '<button class="btn primary" data-act="artigo-add" style="margin-bottom:14px"><i class="fa-solid fa-plus" aria-hidden="true"></i> Artigo (URL ou texto)</button>'
    + '<div class="card pad0"><div class="sec-head" style="padding:12px 14px 4px">Para ler ('+paraLer.length+')</div><div class="list" style="padding:0 10px 8px">'
    + (paraLer.map(item).join('') || '<div class="empty small">nada na fila</div>') + '</div></div>'
    + (lidos.length ? '<details class="help"><summary><i class="fa-solid fa-circle-check" aria-hidden="true"></i> Lidos ('+lidos.length+')</summary><div class="list">'+lidos.map(item).join('')+'</div></details>' : '');
}
const artigoFields = () => [
  {k:'titulo', l:'Título', req:1, foco:1},
  {k:'url', l:'URL', ph:'https://…'},
  {k:'fonte', l:'Fonte', meia:1, ph:'ex.: newsletter X'},
  {k:'status', t:'sel', l:'Status', meia:1, opts:[{v:'para_ler',t:'Para ler'},{v:'lido',t:'Lido'}]},
  {k:'conteudo_cache', t:'ta', l:'Texto salvo / leitura offline', rows:7, ph:'Cole o texto do artigo aqui, se quiser manter uma cópia offline.'}
];
function artigoEditorModal(a) {
  editModal({ titulo: a ? 'Editar artigo' : 'Novo artigo', fields: artigoFields(), vals: a || {status:'para_ler'},
    onSave: v => {
      const dados = { ...v, conteudo_cache: (v.conteudo_cache||'').trim() || null };
      const salvo = a ? dbPatch('artigos', a.id, dados) : dbUpsert('artigos', dados);
      render(); abrirArtigo((salvo || a).id);
    },
    onDelete: a ? () => { notasDe('artigo_id', a.id).forEach(n => dbDelete('leitura_notas', n.id)); dbDelete('artigos', a.id); render(); toast('Artigo excluído.'); } : null
  });
}
act('artigo-add', () => artigoEditorModal(null));
act('artigo-lido', el => { dbPatch('artigos', el.dataset.id, { status:'lido' }); render(); });
act('artigo-edit', el => artigoEditorModal(byId('artigos', el.dataset.id)));
act('artigo-abrir', el => abrirArtigo(el.dataset.id));
function abrirArtigo(id) {
  const a = byId('artigos', id); if (!a) return;
  modal('<div class="bx-h"><div class="h2" style="font-size:15px"><i class="fa-solid fa-newspaper" aria-hidden="true"></i> '+esc(a.titulo)+'</div><button class="btn small" data-act="artigo-edit" data-id="'+a.id+'">Editar</button><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
    + '<div id="art-corpo">'+artigoCorpoHTML(a)+'</div>'
    + '<hr class="sep"><div class="h3">Notas</div>'+notasListaHTML(notasDe('artigo_id', a.id))+notaFormHTML('artigo', a.id)
    + '<div class="bx-foot"><button class="btn danger" data-act="artigo-del" data-id="'+a.id+'">Excluir</button><span class="sp"></span>'
    + (a.status!=='lido'?'<button class="btn" data-act="artigo-lido-fechar" data-id="'+a.id+'"><i class="fa-solid fa-check" aria-hidden="true"></i> Marcar lido</button>':'')
    + '<button class="btn" data-act="m-close">Fechar</button></div>', { wide:true });
}
function artigoCorpoHTML(a) {
  if (a.conteudo_cache) return '<div class="prose" style="max-height:46vh;overflow:auto;border:1px solid var(--border);border-radius:10px;padding:14px" data-leitura-pane>'
    + mdRender(a.conteudo_cache) + '</div><div class="row" style="margin-top:8px"><button class="btn small ghost" data-act="artigo-limpar-cache" data-id="'+a.id+'"><i class="fa-solid fa-trash" aria-hidden="true"></i> limpar texto salvo</button>'
    + (a.url?'<a class="btn small ghost" href="'+esc(a.url)+'" target="_blank" rel="noopener"><i class="fa-solid fa-globe" aria-hidden="true"></i> abrir original</a>':'')+'</div>';
  return '<div class="banner acc">Escolha como ler — os modos caem em cascata se um falhar:</div>'
    + '<div class="row wrap" style="margin-bottom:10px">'
    + (a.url ? '<button class="btn" data-act="artigo-embed" data-id="'+a.id+'"><i class="fa-solid fa-globe" aria-hidden="true"></i> 1 · Embed</button>'
      + '<button class="btn" data-act="artigo-extrair" data-id="'+a.id+'"><i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i> 2 · Extrair texto limpo</button>' : '')
    + '<button class="btn" data-act="artigo-colar" data-id="'+a.id+'"><i class="fa-solid fa-clipboard-list" aria-hidden="true"></i> '+(a.url?'3 · ':'')+'Colar texto</button></div>'
    + '<div id="art-leitor"></div>';
}
act('artigo-embed', el => {
  const a = byId('artigos', el.dataset.id);
  $('#art-leitor').innerHTML = '<iframe src="'+esc(a.url)+'" style="width:100%;height:46vh;border:1px solid var(--border);border-radius:10px;background:#fff"></iframe>'
    + '<div class="tiny muted" style="margin-top:6px">Página em branco? O site bloqueia embed — use "Extrair texto" ou "Colar texto".</div>';
});
act('artigo-extrair', async el => {
  const a = byId('artigos', el.dataset.id);
  $('#art-leitor').innerHTML = '<div class="banner acc"><i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i> Extraindo texto limpo… (serviço gratuito r.jina.ai)</div>';
  try {
    const res = await fetch('https://r.jina.ai/' + a.url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    let txt = await res.text();
    if (txt.length > 200000) txt = txt.slice(0, 200000) + '\n\n[texto truncado]';
    dbPatch('artigos', a.id, { conteudo_cache: txt });
    $('#art-corpo').innerHTML = artigoCorpoHTML(byId('artigos', a.id));
    toast('Texto extraído e salvo para leitura offline', {icone:'<i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i>'});
  } catch (e) {
    $('#art-leitor').innerHTML = '<div class="banner warn">A extração falhou (limite do serviço gratuito ou bloqueio do site). O fluxo não trava: use <b>Colar texto</b>.</div>';
  }
});
act('artigo-colar', el => {
  $('#art-leitor').innerHTML = '<textarea class="textarea" id="art-colado" rows="7" placeholder="cole aqui o texto do artigo…"></textarea>'
    + '<button class="btn primary small" data-act="artigo-colar-save" data-id="'+el.dataset.id+'" style="margin-top:8px">Salvar texto</button>';
});
act('artigo-colar-save', el => {
  const txt = $('#art-colado').value.trim();
  if (!txt) { toast('Cole o texto primeiro.'); return; }
  dbPatch('artigos', el.dataset.id, { conteudo_cache: txt });
  $('#art-corpo').innerHTML = artigoCorpoHTML(byId('artigos', el.dataset.id));
  toast('Texto salvo (disponível offline)');
});
act('artigo-limpar-cache', el => { dbPatch('artigos', el.dataset.id, { conteudo_cache: null });
  $('#art-corpo').innerHTML = artigoCorpoHTML(byId('artigos', el.dataset.id)); });
act('artigo-lido-fechar', el => { dbPatch('artigos', el.dataset.id, { status:'lido' }); closeModal(); render(); });
act('artigo-del', el => {
  const a = byId('artigos', el.dataset.id);
  confirmBox('Excluir o artigo e suas notas?', () => {
    notasDe('artigo_id', a.id).forEach(n => dbDelete('leitura_notas', n.id));
    dbDelete('artigos', a.id); closeModal(true); render();
  }, {perigo:1, sim:'Excluir'});
});

/* ---- aba Meus Insights ---- */
function insightsTabHTML() {
  const filtro = window._insFiltro || 'insight';
  const busca = window._insBusca || '';
  let notas = T('leitura_notas').filter(n => filtro === 'todas' ? true : n.tipo === filtro);
  if (!window._insArq) notas = notas.filter(n => !n.arquivada);
  if (busca) notas = notas.filter(n => norm(n.conteudo).includes(norm(busca)) || (n.tags||[]).some(t => norm(t).includes(norm(busca))));
  const naFila = filaInsights().length;
  return (naFila ? '<div class="banner acc"><i class="fa-solid fa-lightbulb" aria-hidden="true"></i> ' + naFila + ' insight'+(naFila>1?'s':'')+' na fila de revisão de hoje — veja na tela Hoje.</div>' : '')
    + '<div class="row wrap" style="margin-bottom:12px">'
    + NOTA_TIPOS.map(tp => '<span class="chip nt'+(filtro===tp.v?' sel':'')+'" data-act="ins-filtro" data-v="'+tp.v+'"'
        + ' style="color:'+tp.cor+(filtro===tp.v?';background:'+tp.soft:'')+'">'+tp.icone+' '+tp.plural+'</span>').join('')
    + '<span class="chip'+(filtro==='todas'?' sel':'')+'" data-act="ins-filtro" data-v="todas">todas</span>'
    + '<span class="chip'+(window._insArq?' sel':'')+'" data-act="ins-arq"><i class="fa-solid fa-box" aria-hidden="true"></i> arquivadas</span>'
    + '<input class="input" data-inp="ins-busca" value="'+esc(busca)+'" placeholder=" buscar…" style="flex:1;min-width:140px"></div>'
    + '<div class="card pad0"><div class="list" style="padding:4px 10px">'
    + (ordenar(notas, n => n.criado_em||'', true).slice(0, 60).map(n => {
      const fonte = fonteDaNota(n), tp = notaTipo(n.tipo);
      return '<div class="item nota-item" style="cursor:default;align-items:flex-start;border-left-color:'+tp.cor+'">'
        + '<span class="nota-em" style="color:'+tp.cor+'">'+tp.icone+'</span>'
        + '<div class="grow"><div style="white-space:pre-wrap">'+esc(n.conteudo)+'</div>'
        + '<div class="sub">'+(fonte?'— '+esc(fonte)+' · ':'')+(n.tags||[]).map(t => '#'+esc(t)).join(' ')
        + (n.tipo==='insight'?(n.arquivada?' · arquivada':' · <i class="fa-solid fa-repeat" aria-hidden="true"></i> '+fmtData(n.proxima_revisao||hoje())):'')+'</div></div>'
        + (n.tipo==='insight' && !n.arquivada ? '<button class="iconbtn" title="arquivar" data-act="srs-arquivar" data-id="'+n.id+'"><i class="fa-solid fa-box" aria-hidden="true"></i></button>' : '')
        + '<button class="iconbtn" data-act="srs-editor" data-id="'+n.id+'" title="abrir no editor"><i class="fa-solid fa-pen-nib" aria-hidden="true"></i></button>'
        + '<button class="iconbtn" data-act="nota-del" data-id="'+n.id+'"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'; }).join('')
    || '<div class="empty"><span class="em"><i class="fa-solid fa-lightbulb" aria-hidden="true"></i></span>Salve insights ao ler — eles voltam para você na hora certa.</div>') + '</div></div>';
}
act('ins-filtro', el => { window._insFiltro = el.dataset.v; render(); });
act('ins-arq', () => { window._insArq = !window._insArq; render(); });
act('ins-busca', debounce(el => { window._insBusca = el.value; const r = rotaAtual(); if (r.nome==='leitura') { $('#main .fadein').innerHTML = Views.leitura.render(r.params); } }, 300));
/* ════════════════ ETAPA 10 — ESCRITA (editor, autosave, modo ⇄, captura, streak) ════════════════ */
addCSS('.ed-wrap{max-width:760px;margin:0 auto}.ed-ta{width:100%;min-height:58vh;background:var(--bg);border:1px solid var(--border);border-radius:12px;'
 + 'padding:22px;color:var(--txt);font-size:16px;line-height:1.75;outline:none;resize:vertical}'
 + '.ed-ta:focus{border-color:var(--acc)}.ed-ta.serif{font-family:var(--serif);font-size:17.5px}'
 + '.ed-split{display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start}'
 + '@media(max-width:899px){.ed-split{grid-template-columns:1fr}.ed-pane-leitura{order:-1}}'
 + '.ed-foco{position:fixed;inset:0;background:var(--bg);z-index:75;overflow:auto;padding:26px 16px}'
 + '.cap-bar{position:sticky;top:0;z-index:4;display:none;gap:8px;background:var(--elev);border:1px solid var(--acc);border-radius:10px;padding:7px 10px;margin-bottom:8px}');

/* Status com cor própria: rascunho (neutro) → em revisão (âmbar) → concluído (verde).
   Antes os três saíam com a mesma cor de accent e não davam para distinguir de relance. */
const STATUS_TEXTO = [['rascunho','📝 rascunho'],['em_revisao','🔍 em revisão'],['concluido','✅ concluído']];
const STATUS_TEXTO_COR = {
  rascunho:  { cor:'#9AA0B0', soft:'rgba(154,160,176,.16)' },
  em_revisao:{ cor:'#FFB454', soft:'rgba(255,180,84,.14)' },
  concluido: { cor:'#3DDC97', soft:'rgba(61,220,151,.14)' }
};
const corStatusTexto = s => STATUS_TEXTO_COR[s] || STATUS_TEXTO_COR.rascunho;
function escritaLog() { return getCfg('escrita_log', {}) || {}; }
function registrarEscritaLog(delta) {
  if (!(delta > 0)) return;
  const log = { ...escritaLog() };
  log[hoje()] = (log[hoje()] || 0) + delta;
  setCfg('escrita_log', log);
  if (window.checkConquistas) checkConquistas('escrita');
}
function streakEscritor() {
  const log = escritaLog();
  let d = (log[hoje()] || 0) > 0 ? hoje() : addDias(hoje(), -1), n = 0;
  while ((log[d] || 0) > 0) { n++; d = addDias(d, -1); }
  return n;
}
function palavrasSemana(ini) { const log = escritaLog(); let tot = 0; for (let i = 0; i < 7; i++) tot += log[addDias(ini, i)] || 0; return tot; }

/* ---- página ESCRITA (lista) ---- */
reg('escrita', {
  titulo: 'Escrita',
  render: (params) => {
    if (params[0] === 'editor') return editorHTML(params[1]);
    const ts = ordenar(T('textos'), t => t.atualizado_em || t.criado_em || '', true); // só textos existentes (apagados não entram)
    const stk = streakEscritor();
    const statusTag = s => (STATUS_TEXTO.find(x => x[0] === s) || ['', s || 'rascunho'])[1];
    const card = t => { const c = corStatusTexto(t.status);
      return '<div class="txt-card" data-act="texto-abrir" data-id="'+t.id+'" style="border-left:3px solid '+c.cor+'">'
      + '<div class="tc-tit">'+esc(t.titulo || 'Sem título')+'</div>'
      + '<div class="row wrap" style="gap:5px;margin-bottom:8px"><span class="tag" style="background:'+c.soft+';color:'+c.cor+'">'+esc(statusTag(t.status))+'</span>'
      + (t.tags||[]).slice(0,3).map(tg => '<span class="tag" style="background:var(--elev);color:var(--txt2)">#'+esc(tg)+'</span>').join('')+'</div>'
      + '<div class="tiny muted">'+fmtNum(t.palavras||0)+' palavras · '+fmtData((t.atualizado_em||t.criado_em||'').slice(0,10))+'</div></div>'; };
    return '<div class="row" style="margin-bottom:10px"><div class="h1" style="flex:1"><i class="fa-solid fa-pen-nib" aria-hidden="true"></i> Escrita</div>'
      + '<button class="btn primary" data-act="texto-novo"><i class="fa-solid fa-plus" aria-hidden="true"></i> Novo texto</button></div>'
      + '<div class="grid2" style="margin-bottom:4px">'
      + '<div class="kpi"><div class="l"><i class="fa-solid fa-fire" aria-hidden="true"></i> streak do escritor</div><div class="v">'+stk+' dia'+(stk===1?'':'s')+'</div></div>'
      + '<div class="kpi"><div class="l">textos</div><div class="v">'+ts.length+'</div></div></div>'
      + '<div class="h2" style="margin:14px 2px 8px"><i class="fa-solid fa-note-sticky" aria-hidden="true"></i> Últimos textos</div>'
      + (ts.length ? '<div class="escrita-cards">'+ts.slice(0,24).map(card).join('')+'</div>'
          : '<div class="card"><div class="empty"><span class="em"><i class="fa-solid fa-pen-nib" aria-hidden="true"></i></span>Comece um texto — o editor salva sozinho a cada pausa.</div></div>');
  }
});
act('texto-novo', () => { const t = dbUpsert('textos', { titulo:'Sem título', conteudo:'', status:'rascunho', tags:[], palavras:0, atualizado_em: nowISO() }); nav('escrita/editor/'+t.id); });
act('texto-abrir', el => nav('escrita/editor/'+el.dataset.id));

/* ---- editor ---- */
function editorHTML(id) {
  const t = byId('textos', id);
  if (!t) return '<div class="empty">Texto não encontrado.</div>';
  window._edPalavrasAntes = t.palavras || 0;
  const serif = getCfg('editor_serif', false);
  const leitura = window._edLeitura;
  const edPane = '<div class="ed-pane-editor">'
    + '<div class="row wrap" style="margin-bottom:10px">'
    + '<input class="input" id="ed-titulo" data-inp="ed-mudou" value="'+esc(t.titulo)+'" style="flex:1;min-width:160px;font-weight:700;font-size:16px">'
    + '<select class="select" id="ed-status" data-chg="ed-status-chg" style="width:auto;'+estiloStatusTexto(t.status)+'">'+STATUS_TEXTO.map(([v,l]) => '<option value="'+v+'"'+(v===t.status?' selected':'')+'>'+l+'</option>').join('')+'</select>'
    + '</div>'
    + '<div class="row wrap" style="margin-bottom:10px">'
    + '<input class="input" id="ed-tags" data-inp="ed-mudou" value="'+esc((t.tags||[]).join(', '))+'" placeholder="tags, por, vírgula" style="flex:1;min-width:120px">'
    + ['**','*','## ','> ','- ','[]('].map((mk,i) => '<button class="btn small icon" data-act="ed-md" data-mk="'+esc(mk)+'" title="markdown">'+['B','I','H','<i class="fa-solid fa-quote-left" aria-hidden="true"></i>','•','<i class="fa-solid fa-link" aria-hidden="true"></i>'][i]+'</button>').join('')
    + '</div>'
    + (window._edPreview
      ? '<div class="prose'+(serif?' serif':'')+'" style="border:1px solid var(--border);border-radius:12px;padding:22px;min-height:40vh" id="ed-preview">'+mdRender(t.conteudo||'')+'</div>'
      : '<textarea class="ed-ta'+(serif?' serif':'')+'" id="ed-area" data-inp="ed-input" placeholder="Escreva…  (markdown: ## título, **negrito**, > citação)">'+esc(t.conteudo||'')+'</textarea>')
    + '</div>';
  const leituraPane = leitura ? '<div class="ed-pane-leitura card" style="position:sticky;top:14px;max-height:84vh;overflow:auto">'+painelLeituraHTML()+'</div>' : '';
  return '<div class="row wrap" style="margin-bottom:12px">'
    + '<button class="btn small" data-act="nav" data-r="escrita"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i> Textos</button>'
    + '<span class="badge" id="ed-count">'+fmtNum(t.palavras||0)+' palavras</span>'
    + '<span class="tiny ok" id="ed-status-save">salvo <i class="fa-solid fa-check" aria-hidden="true"></i></span><span class="sp"></span>'
    + '<button class="btn small'+(window._edPreview?' primary':'')+'" data-act="ed-preview"><i class="fa-solid fa-eye" aria-hidden="true"></i> '+(window._edPreview?'Editar':'Preview')+'</button>'
    + '<button class="btn small'+(leitura?' primary':'')+'" data-act="ed-leitura"><i class="fa-solid fa-right-left" aria-hidden="true"></i> Leitura</button>'
    + '<button class="btn small" data-act="ed-foco"><i class="fa-solid fa-bullseye" aria-hidden="true"></i> Foco</button>'
    + '<button class="btn small danger icon" data-act="texto-del" data-id="'+t.id+'"><i class="fa-solid fa-trash" aria-hidden="true"></i></button></div>'
    + (leitura ? '<div class="ed-split">'+leituraPane+edPane+'</div>' : '<div class="ed-wrap">'+edPane+'</div>');
}
let _edSaveTimer = null;
function edTextoAtual() { const r = rotaAtual(); return r.nome === 'escrita' && r.params[0] === 'editor' ? byId('textos', r.params[1]) : null; }
act('ed-input', () => {
  const ta = $('#ed-area'); if (!ta) return;
  $('#ed-count').textContent = fmtNum(contarPalavras(ta.value)) + ' palavras';
  $('#ed-status-save').textContent = 'digitando…'; $('#ed-status-save').className = 'tiny muted';
  clearTimeout(_edSaveTimer);
  _edSaveTimer = setTimeout(edSalvar, 1500); // autosave debounce ~1,5s (regra 9)
});
act('ed-mudou', () => { clearTimeout(_edSaveTimer); _edSaveTimer = setTimeout(edSalvar, 800); });
/* o seletor de status muda de cor junto com o valor escolhido */
/* background-color (não `background`) para não apagar a seta do .select */
const estiloStatusTexto = s => { const c = corStatusTexto(s); return 'color:'+c.cor+';border-color:'+c.cor+';background-color:'+c.soft; };
act('ed-status-chg', el => { el.setAttribute('style', 'width:auto;'+estiloStatusTexto(el.value)); Actions['ed-mudou'](); });
function edSalvar() {
  const t = edTextoAtual(); if (!t) return;
  const ta = $('#ed-area');
  const conteudo = ta ? ta.value : t.conteudo;
  const palavras = contarPalavras(conteudo);
  const delta = palavras - (window._edPalavrasAntes || 0);
  if (delta > 0) registrarEscritaLog(delta);
  window._edPalavrasAntes = palavras;
  dbPatch('textos', t.id, {
    titulo: ($('#ed-titulo')||{value:t.titulo}).value.trim() || 'Sem título',
    status: ($('#ed-status')||{value:t.status}).value,
    tags: (($('#ed-tags')||{value:''}).value || '').split(',').map(s => s.trim()).filter(Boolean),
    conteudo, palavras, atualizado_em: nowISO()
  });
  const st = $('#ed-status-save'); if (st) { st.textContent = 'salvo ✓'; st.className = 'tiny ok'; }
}
act('ed-md', el => {
  const ta = $('#ed-area'); if (!ta) { toast('Saia do preview para editar.'); return; }
  const mk = el.dataset.mk, s = ta.selectionStart, e = ta.selectionEnd, sel = ta.value.slice(s, e);
  let ins;
  if (mk === '**' || mk === '*') ins = mk + (sel || 'texto') + mk;
  else if (mk === '[](') ins = '[' + (sel || 'link') + '](url)';
  else ins = mk + (sel || '');
  ta.value = ta.value.slice(0, s) + ins + ta.value.slice(e);
  ta.focus(); ta.selectionStart = ta.selectionEnd = s + ins.length;
  Actions['ed-input']();
});
act('ed-preview', () => { edSalvar(); window._edPreview = !window._edPreview; render(); });
act('ed-leitura', () => { edSalvar(); window._edLeitura = !window._edLeitura; render(); });
act('texto-del', el => {
  const t = byId('textos', el.dataset.id);
  confirmBox('Excluir o texto "'+esc(t.titulo)+'"?', () => {
    const bkp = {...t}; dbDelete('textos', t.id); nav('escrita');
    toast('Texto excluído.', {undo: () => { dbUpsert('textos', bkp); render(); }});
  }, {perigo:1, sim:'Excluir'});
});
/* modo foco do editor */
act('ed-foco', () => {
  const t = edTextoAtual(); if (!t) return;
  edSalvar();
  const f = document.createElement('div');
  f.className = 'ed-foco'; f.id = 'edfoco';
  f.innerHTML = '<div class="ed-wrap"><div class="row" style="margin-bottom:12px"><span class="muted small"><i class="fa-solid fa-bullseye" aria-hidden="true"></i> modo foco — só você e o texto</span><span class="sp"></span>'
    + '<span class="badge" id="ed-count">'+fmtNum(t.palavras||0)+' palavras</span><span class="tiny ok" id="ed-status-save">salvo <i class="fa-solid fa-check" aria-hidden="true"></i></span>'
    + '<button class="btn small" data-act="ed-foco-sair">Sair</button></div>'
    + '<textarea class="ed-ta'+(getCfg('editor_serif',false)?' serif':'')+'" id="ed-area" data-inp="ed-input" style="min-height:80vh">'+esc(t.conteudo||'')+'</textarea></div>';
  document.body.appendChild(f);
  const ta = f.querySelector('#ed-area'); ta.focus(); ta.selectionStart = ta.value.length;
});
act('ed-foco-sair', () => { edSalvar(); const f = $('#edfoco'); if (f) f.remove(); render(); });

/* ---- painel de leitura do editor (URL / embed / colar / biblioteca / insights) ---- */
function painelLeituraHTML() {
  const fonte = window._edFonte || { tipo: 'biblioteca' };
  const tabs = [['biblioteca','📑'],['url','🌐'],['colar','📋'],['insights','💡']];
  let corpo = '';
  if (fonte.tipo === 'biblioteca') {
    if (fonte.artigo_id) {
      const a = byId('artigos', fonte.artigo_id);
      corpo = a ? '<div class="row" style="margin-bottom:8px"><button class="btn small" data-act="ed-lt-voltar"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i></button><b class="small" style="flex:1">'+esc(a.titulo)+'</b></div>'
        + (a.conteudo_cache
          ? '<div class="prose" style="font-size:14px" data-leitura-pane data-ref-artigo="'+a.id+'">'+mdRender(a.conteudo_cache)+'</div>'
          : '<div class="banner warn small">Sem texto salvo. '+(a.url?'<button class="btn small" data-act="ed-lt-extrair" data-id="'+a.id+'"><i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i> Extrair agora</button>':'')+'</div>') : 'artigo sumiu';
    } else {
      corpo = '<div class="list">' + (ordenar(T('artigos'), a => a.criado_em||'', true).map(a =>
        '<div class="item" data-act="ed-lt-artigo" data-id="'+a.id+'"><span><i class="fa-solid fa-newspaper" aria-hidden="true"></i></span><div class="grow"><div class="ttl small">'+esc(a.titulo)+'</div>'
        + '<div class="sub">'+(a.conteudo_cache?'<span class="ok">offline <i class="fa-solid fa-check" aria-hidden="true"></i></span>':'sem cache')+'</div></div></div>').join('')
        || '<div class="empty small">nenhum artigo na biblioteca</div>') + '</div>';
    }
  } else if (fonte.tipo === 'url') {
    corpo = '<form class="row" data-sub="ed-lt-url" style="margin-bottom:8px"><input class="input" id="ed-lt-url-inp" placeholder="https://…" value="'+esc(fonte.url||'')+'"><button class="btn small primary" type="submit">Ler</button></form>'
      + (fonte.url ? '<div class="row wrap" style="margin-bottom:8px"><button class="btn small" data-act="ed-lt-url-extrair"><i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i> Extrair texto</button><button class="btn small" data-act="ed-lt-url-embed"><i class="fa-solid fa-globe" aria-hidden="true"></i> Embed</button></div>' : '')
      + '<div id="ed-lt-url-out">'+(fonte.html||'')+'</div>';
  } else if (fonte.tipo === 'colar') {
    corpo = (fonte.texto
      ? '<div class="prose" style="font-size:14px" data-leitura-pane>'+mdRender(fonte.texto)+'</div><button class="btn small ghost" data-act="ed-lt-colar-limpar" style="margin-top:8px">limpar</button>'
      : '<textarea class="textarea" id="ed-lt-colar" rows="6" placeholder="cole o texto de referência…"></textarea><button class="btn small primary" data-act="ed-lt-colar-ok" style="margin-top:8px">Usar texto</button>');
  } else {
    corpo = '<div class="list">' + (ordenar(T('leitura_notas').filter(n => n.tipo === 'insight' && !n.arquivada), n => n.criado_em||'', true).slice(0, 30).map(n =>
      '<div class="item" style="align-items:flex-start"><span><i class="fa-solid fa-lightbulb" aria-hidden="true"></i></span><div class="grow small" style="white-space:pre-wrap">'+esc(n.conteudo)+'</div>'
      + '<button class="iconbtn" data-act="ed-lt-inserir-insight" data-id="'+n.id+'" title="inserir no texto"><i class="fa-solid fa-arrow-down" aria-hidden="true"></i></button></div>').join('')
      || '<div class="empty small">sem insights ainda</div>') + '</div>';
  }
  return '<div class="row" style="margin-bottom:10px">'
    + tabs.map(([v, em]) => '<button class="btn small'+(fonte.tipo===v?' primary':'')+'" data-act="ed-lt-tab" data-v="'+v+'">'+em+'</button>').join('')
    + '<span class="sp"></span><span class="tiny muted">selecione texto p/ capturar</span></div>'
    + '<div class="cap-bar" id="cap-bar"><button class="btn small" data-act="cap-citar"><i class="fa-solid fa-quote-left" aria-hidden="true"></i> Citar no texto</button>'
    + '<button class="btn small" data-act="cap-insight"><i class="fa-solid fa-lightbulb" aria-hidden="true"></i> Salvar insight</button></div>' + corpo;
}
function edRefreshLeitura() { const p = $('.ed-pane-leitura'); if (p) { p.innerHTML = painelLeituraHTML(); } }
act('ed-lt-tab', el => { window._edFonte = { tipo: el.dataset.v }; edRefreshLeitura(); });
act('ed-lt-artigo', el => { window._edFonte = { tipo:'biblioteca', artigo_id: el.dataset.id }; edRefreshLeitura(); });
act('ed-lt-voltar', () => { window._edFonte = { tipo:'biblioteca' }; edRefreshLeitura(); });
act('ed-lt-extrair', async el => {
  const a = byId('artigos', el.dataset.id);
  try { const res = await fetch('https://r.jina.ai/' + a.url); if (!res.ok) throw 0;
    dbPatch('artigos', a.id, { conteudo_cache: (await res.text()).slice(0, 200000) }); edRefreshLeitura();
  } catch (_) { toast('Extração falhou — cole o texto na aba.', {icone:'<i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>'}); }
});
act('ed-lt-url', () => { const url = $('#ed-lt-url-inp').value.trim(); if (!url) return; window._edFonte = { tipo:'url', url }; edRefreshLeitura(); });
act('ed-lt-url-extrair', async () => {
  const f = window._edFonte;
  $('#ed-lt-url-out').innerHTML = '<div class="banner acc small">extraindo…</div>';
  try { const res = await fetch('https://r.jina.ai/' + f.url); if (!res.ok) throw 0;
    f.html = '<div class="prose" style="font-size:14px" data-leitura-pane>'+mdRender((await res.text()).slice(0, 200000))+'</div>';
    $('#ed-lt-url-out').innerHTML = f.html;
  } catch (_) { $('#ed-lt-url-out').innerHTML = '<div class="banner warn small">Falhou. Tente o embed ou cole o texto (aba <i class="fa-solid fa-clipboard-list" aria-hidden="true"></i>).</div>'; }
});
act('ed-lt-url-embed', () => {
  const f = window._edFonte;
  f.html = '<iframe src="'+esc(f.url)+'" style="width:100%;height:52vh;border:1px solid var(--border);border-radius:10px;background:#fff"></iframe>';
  $('#ed-lt-url-out').innerHTML = f.html;
});
act('ed-lt-colar-ok', () => { const v = $('#ed-lt-colar').value.trim(); if (!v) return; window._edFonte = { tipo:'colar', texto: v }; edRefreshLeitura(); });
act('ed-lt-colar-limpar', () => { window._edFonte = { tipo:'colar' }; edRefreshLeitura(); });
act('ed-lt-inserir-insight', el => {
  const n = byId('leitura_notas', el.dataset.id); if (!n) return;
  edInserir('\n> ' + n.conteudo.replace(/\n/g, '\n> ') + (fonteDaNota(n) ? '\n> — ' + fonteDaNota(n) : '') + '\n\n');
});
function edInserir(txt) {
  const ta = $('#ed-area');
  if (!ta) { toast('Abra o modo edição (saia do preview).'); return; }
  const s = ta.selectionStart ?? ta.value.length;
  ta.value = ta.value.slice(0, s) + txt + ta.value.slice(ta.selectionEnd ?? s);
  Actions['ed-input']();
  toast('Inserido no texto');
}
/* captura por seleção (mouseup/touchend no painel de leitura) */
['mouseup','touchend'].forEach(ev => document.addEventListener(ev, () => {
  const bar = $('#cap-bar'); if (!bar) return;
  setTimeout(() => {
    const sel = window.getSelection();
    const txt = sel ? String(sel).trim() : '';
    const dentro = sel && sel.anchorNode && sel.anchorNode.parentElement && sel.anchorNode.parentElement.closest('[data-leitura-pane]');
    if (txt && dentro) { window._edSel = { texto: txt, artigo_id: (dentro.dataset||{}).refArtigo || null }; bar.style.display = 'flex'; }
    else bar.style.display = 'none';
  }, 30);
}));
act('cap-citar', () => {
  const s = window._edSel; if (!s) return;
  edInserir('\n> ' + s.texto.replace(/\n/g, '\n> ') + '\n\n');
  if (s.artigo_id) criarNota({ tipo:'citacao', conteudo: s.texto, artigo_id: s.artigo_id, tags: [] });
  $('#cap-bar').style.display = 'none';
});
act('cap-insight', () => {
  const s = window._edSel; if (!s) return;
  criarNota({ tipo:'insight', conteudo: s.texto, artigo_id: s.artigo_id || null, tags: [] });
  toast(' Insight salvo — entra na repetição espaçada.');
  $('#cap-bar').style.display = 'none';
});
/* ════════════════ ETAPA 11 — AGENDA SEMANAL + TEMPLATES + ROTINAS GUIADAS + RELATÓRIO ════════════════ */
const PXH_W = 30; // px por hora na grade semanal
function agendaSemanaHTML(ini) {
  const horas = H_FIM - H_INI;
  let head = '<div class="wh"></div>', cols = '';
  for (let i = 0; i < 7; i++) {
    const d = addDias(ini, i);
    head += '<div class="wh'+(d===hoje()?' acc':'')+'" data-act="nav" data-r="agenda/dia/'+d+'" style="cursor:pointer">'+DIAS_SEM[pDate(d).getDay()]+'<br>'+pDate(d).getDate()+'</div>';
    let evs = '';
    for (const b of blocosDoDia(d)) {
      const bi = new Date(b.inicio), bf = new Date(b.fim);
      const top = Math.max(0, (bi.getHours()-H_INI)*PXH_W + bi.getMinutes()*PXH_W/60);
      const alt = Math.max(14, (bf-bi)/36e5*PXH_W - 2);
      const cor = corArea(b.area_id);
      evs += '<div class="tl-ev" data-act="bloco-edit" data-id="'+b.id+'" style="left:2px;right:2px;top:'+top+'px;height:'+alt+'px;background:'+cor+'22;border-color:'+cor+'66;color:'+cor+';font-size:10px;padding:1px 4px">'+(b.foco?'<i class="fa-solid fa-bullseye" aria-hidden="true"></i>':'')+esc(b.titulo)+'</div>';
    }
    for (const t of tarefasPendentes().filter(t => t.vencimento === d && t.hora)) {
      const [h, m] = t.hora.split(':').map(Number);
      if (h < H_INI) continue;
      evs += '<div class="tl-task" data-act="task-open" data-id="'+t.id+'" style="left:2px;right:2px;top:'+((h-H_INI)*PXH_W+(m||0)*PXH_W/60)+'px;font-size:9.5px;padding:0 4px"><i class="fa-solid fa-alarm-clock" aria-hidden="true"></i>'+esc(t.titulo)+'</div>';
    }
    let linhas = '';
    for (let h = 0; h < horas; h++) linhas += '<div data-act="ag-slot" data-data="'+d+'" data-h="'+(H_INI+h)+'" style="height:'+PXH_W+'px;border-bottom:1px dashed rgba(42,46,58,.4);cursor:pointer"></div>';
    cols += '<div class="weekcol">'+linhas+evs+'</div>';
  }
  let eixo = '';
  for (let h = H_INI; h < H_FIM; h++) eixo += '<div style="height:'+PXH_W+'px;font-size:9.5px;color:var(--txt2);text-align:right;padding-right:6px">'+pad2(h)+'h</div>';
  return '<div class="card pad0" style="overflow-x:auto"><div class="weekgrid" style="min-width:680px">'+head+'<div>'+eixo+'</div>'+cols+'</div></div>';
}
act('ag-slot', el => blocoModal(null, { data: el.dataset.data, inicio: pad2(el.dataset.h)+':00', fim: pad2(Math.min(23, Number(el.dataset.h)+1))+':00' }));

reg('agenda', {
  titulo: 'Agenda',
  render: (params) => {
    const aba = params[0] || 'semana';
    let html = '<div class="row wrap" style="margin-bottom:10px"><div class="h1" style="flex:1"><i class="fa-solid fa-calendar" aria-hidden="true"></i> Agenda</div>'
      + '<div class="seg"><button class="'+(aba==='semana'?'on':'')+'" data-act="nav" data-r="agenda">Semana</button>'
      + '<button class="'+(aba==='dia'?'on':'')+'" data-act="nav" data-r="agenda/dia/'+hoje()+'">Dia</button>'
      + '<button class="'+(aba==='rotinas'?'on':'')+'" data-act="nav" data-r="agenda/rotinas">Rotinas</button>'
      + '<button class="'+(aba==='relatorio'?'on':'')+'" data-act="nav" data-r="agenda/relatorio">Relatório</button></div></div>';
    if (aba === 'semana') {
      const ini = params[1] || inicioSemana(hoje());
      html += '<div class="row" style="margin-bottom:10px"><button class="btn small" data-act="nav" data-r="agenda/semana/'+addDias(ini,-7)+'"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i></button>'
        + '<b class="small" style="flex:1;text-align:center">'+fmtDataCurta(ini)+' – '+fmtDataCurta(addDias(ini,6))+'</b>'
        + '<button class="btn small" data-act="nav" data-r="agenda">hoje</button>'
        + '<button class="btn small" data-act="nav" data-r="agenda/semana/'+addDias(ini,7)+'"><i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button></div>'
        + agendaSemanaHTML(ini);
    } else if (aba === 'dia') {
      const d = params[1] || hoje();
      html += '<div class="row" style="margin-bottom:10px"><button class="btn small" data-act="nav" data-r="agenda/dia/'+addDias(d,-1)+'"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i></button>'
        + '<b class="small" style="flex:1;text-align:center">'+ucfirst(fmtData(d))+'</b>'
        + '<button class="btn small" data-act="nav" data-r="agenda/dia/'+hoje()+'">hoje</button>'
        + '<button class="btn small" data-act="nav" data-r="agenda/dia/'+addDias(d,1)+'"><i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button></div>'
        + '<div class="row wrap" style="margin-bottom:10px"><button class="btn small primary" data-act="qa-bloco"><i class="fa-solid fa-plus" aria-hidden="true"></i> Bloco</button>'
        + '<button class="btn small" data-act="modelo-salvar-dia" data-d="'+d+'"><i class="fa-solid fa-floppy-disk" aria-hidden="true"></i> Salvar dia como modelo</button>'
        + '<button class="btn small" data-act="modelo-aplicar" data-d="'+d+'"><i class="fa-solid fa-clipboard-list" aria-hidden="true"></i> Aplicar modelo</button></div>'
        + '<div class="card">'+agendaDiaHTML(d)+'</div>';
    } else if (aba === 'rotinas') {
      html += rotinasTabHTML();
    } else {
      const ini = params[1] || inicioSemana(hoje());
      html += relatorioTabHTML(ini);
    }
    return html;
  },
  mount: (params) => {
    if ((params[0]||'semana') === 'dia') {
      let x0 = null;
      const tl = $('.timeline'); if (!tl) return;
      tl.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, {passive:true});
      tl.addEventListener('touchend', e => {
        if (x0 === null) return;
        const dx = e.changedTouches[0].clientX - x0;
        const d = params[1] || hoje();
        if (dx < -60) nav('agenda/dia/'+addDias(d,1));
        if (dx > 60) nav('agenda/dia/'+addDias(d,-1));
        x0 = null;
      }, {passive:true});
    }
  }
});

/* ---- templates de rotina ---- */
act('modelo-salvar-dia', el => {
  const d = el.dataset.d;
  const bs = blocosDoDia(d);
  if (!bs.length) { toast('Este dia não tem blocos para salvar.'); return; }
  editModal({ titulo:'Salvar dia como modelo', fields:[{k:'nome', l:'Nome do modelo', req:1, foco:1, ph:'ex.: Dia ideal de trabalho'}],
    onSave: v => {
      dbUpsert('rotina_modelos', { nome: v.nome, guiada: false,
        blocos: ordenar(bs, b => b.inicio).map(b => ({ titulo: b.titulo, inicio: horaDe(b.inicio), dur_min: Math.round(blocoMin(b)), area_id: b.area_id || null })) });
      toast('Modelo salvo (aba Rotinas)', {icone:'<i class="fa-solid fa-floppy-disk" aria-hidden="true"></i>'}); render();
    } });
});
act('modelo-aplicar', el => {
  const d = el.dataset.d;
  const ms = T('rotina_modelos');
  if (!ms.length) { toast('Nenhum modelo salvo ainda.'); return; }
  modal('<div class="bx-h"><div class="h2"><i class="fa-solid fa-clipboard-list" aria-hidden="true"></i> Aplicar modelo em '+fmtData(d)+'</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div><div class="col">'
    + ms.map(m => '<div class="card" style="margin-bottom:8px"><div class="row"><div class="grow"><b>'+(m.guiada?'<i class="fa-solid fa-compass" aria-hidden="true"></i> ':'<i class="fa-solid fa-clipboard-list" aria-hidden="true"></i> ')+esc(m.nome)+'</b><div class="tiny muted">'+(m.blocos||[]).length+' blocos</div></div>'
      + '<button class="btn small primary" data-act="modelo-aplicar-ok" data-id="'+m.id+'" data-d="'+d+'">Dia</button>'
      + '<button class="btn small" data-act="modelo-aplicar-semana" data-id="'+m.id+'" data-d="'+d+'">Semana</button></div></div>').join('')+'</div>');
});
act('modelo-aplicar-ok', el => {
  const m = byId('rotina_modelos', el.dataset.id); const d = el.dataset.d;
  const criados = [];
  for (const it of (m.blocos||[])) {
    if (!it.inicio) continue;
    const ini = isoLocal(d, it.inicio);
    criados.push(dbUpsert('blocos', { titulo: it.titulo, area_id: it.area_id||null,
      inicio: ini, fim: new Date(new Date(ini).getTime() + (it.dur_min||60)*60000).toISOString(), foco: false, template: m.nome }));
  }
  closeModal(); render();
  toast(criados.length + ' blocos criados a partir de "'+esc(m.nome)+'"', { undo: () => { criados.forEach(b => dbDelete('blocos', b.id)); render(); } });
});
act('modelo-aplicar-semana', el => {
  const m = byId('rotina_modelos', el.dataset.id); const iniSem = inicioSemana(el.dataset.d || hoje());
  const criados = [];
  for (let i = 0; i < 7; i++) {
    const d = addDias(iniSem, i);
    for (const it of (m.blocos||[])) {
      if (!it.inicio) continue;
      const ini = isoLocal(d, it.inicio);
      criados.push(dbUpsert('blocos', { titulo: it.titulo, area_id: it.area_id||null,
        inicio: ini, fim: new Date(new Date(ini).getTime() + (it.dur_min||60)*60000).toISOString(), foco: false, template: m.nome }));
    }
  }
  closeModal(); render();
  toast(criados.length + ' blocos criados na semana a partir de "'+esc(m.nome)+'"', { undo: () => { criados.forEach(b => dbDelete('blocos', b.id)); render(); } });
});
function garantirModeloDiaTrabalho() {
  if (T('rotina_modelos').some(m => m.nome === 'Dia de trabalho')) return;
  const trab = T('areas').find(a => norm(a.nome).includes('trabalho')) || T('areas')[0];
  const area_id = trab ? trab.id : null;
  dbUpsert('rotina_modelos', { nome:'Dia de trabalho', guiada:false, blocos:[
    { titulo:'Planejamento e prioridades', inicio:'09:00', dur_min:30, area_id },
    { titulo:'Trabalho profundo', inicio:'09:30', dur_min:150, area_id },
    { titulo:'Execução e reuniões', inicio:'13:30', dur_min:150, area_id },
    { titulo:'Fechamento do dia', inicio:'16:30', dur_min:30, area_id }
  ] });
}
BootHooks.push(() => { if (FLAGS.onboarded) { try { garantirModeloDiaTrabalho(); } catch(_){} } });
function rotinaBarHTML(m) {
  const blocos = ordenar((m.blocos||[]).filter(b => (b.dur_min||0) > 0), b => b.inicio || '99:99');
  const total = blocos.reduce((s,b) => s + (Number(b.dur_min)||0), 0);
  if (!total) return '<div class="tiny muted">Sem durações definidas para montar a barra.</div>';
  return '<div class="rotina-bar" title="Distribuição visual da rotina">' + blocos.map(b => {
    const cor = b.area_id ? corArea(b.area_id) : '#9AA0B0';
    const a = b.area_id ? areaDe(b.area_id) : null;
    return '<div class="rotina-seg" style="flex:'+(Number(b.dur_min)||0)+' 1 0;background:'+cor+'" title="'+esc(b.titulo)+' · '+(b.dur_min||0)+'min'+(a?' · '+esc(a.nome):'')+'">'
      + '<span>'+esc(b.titulo)+'</span></div>';
  }).join('') + '</div>';
}
function rotinasTabHTML() {
  const ms = T('rotina_modelos');
  return '<button class="btn primary" data-act="modelo-novo" style="margin-bottom:14px"><i class="fa-solid fa-plus" aria-hidden="true"></i> Novo modelo / rotina guiada</button>'
    + (ms.map(m => '<div class="card"><div class="card-h"><div class="h2">'+(m.guiada?'<i class="fa-solid fa-compass" aria-hidden="true"></i> ':'<i class="fa-solid fa-clipboard-list" aria-hidden="true"></i> ')+esc(m.nome)+'</div>'
      + (m.guiada ? '<button class="btn small primary" data-act="rotina-exec" data-id="'+m.id+'"><i class="fa-solid fa-play" aria-hidden="true"></i> Executar</button>' : '')
      + '<button class="iconbtn" data-act="modelo-edit" data-id="'+m.id+'"><i class="fa-solid fa-pen" aria-hidden="true"></i></button></div>'
      + rotinaBarHTML(m)
      + '<div class="tiny muted" style="margin-top:8px">'+(m.blocos||[]).map(b => (b.inicio?b.inicio+' ':'')+esc(b.titulo)+' ('+(b.dur_min||0)+'min)').join(' · ')+'</div></div>').join('')
    || '<div class="card"><div class="empty"><span class="em"><i class="fa-solid fa-clipboard-list" aria-hidden="true"></i></span>Modelos aplicam um dia inteiro de blocos com 1 toque.<br>Rotinas guiadas executam passo a passo com timer.</div></div>');
}
function modeloEditor(m) {
  const blocos = m ? [...(m.blocos||[])] : [{ titulo:'', inicio:'07:00', dur_min:15 }];
  window._modBlocos = blocos;
  const linha = (b, i) => '<div class="row" style="margin-bottom:6px" data-mb="'+i+'">'
    + '<input class="input" value="'+esc(b.titulo||'')+'" data-mb-t placeholder="passo/bloco" style="flex:2">'
    + '<input class="input" type="time" value="'+esc(b.inicio||'')+'" data-mb-i style="width:96px" title="hora (vazio em rotina guiada)">'
    + '<input class="input" type="number" value="'+(b.dur_min||15)+'" data-mb-d style="width:70px" title="minutos">'
    + '<select class="select" data-mb-a style="width:150px" title="área">'+optsAreas().map(o => '<option value="'+o.v+'"'+(o.v===(b.area_id||'')?' selected':'')+'>'+esc(o.t)+'</option>').join('')+'</select>'
    + '<button class="iconbtn" data-act="mod-rm" data-i="'+i+'"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>';
  modal('<div class="bx-h"><div class="h2">'+(m?'Editar':'Novo')+' modelo</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
    + '<div class="field"><label>Nome *</label><input class="input" id="mod-nome" value="'+esc(m?m.nome:'')+'" autofocus></div>'
    + '<label class="checkline"><input type="checkbox" id="mod-guiada"'+(m&&m.guiada?' checked':'')+'> <i class="fa-solid fa-compass" aria-hidden="true"></i> Rotina guiada (executa passo a passo com timer)</label>'
    + '<div class="field" style="margin-top:8px"><label>Blocos / passos</label><div id="mod-blocos">'+blocos.map(linha).join('')+'</div>'
    + '<button class="btn small" data-act="mod-add"><i class="fa-solid fa-plus" aria-hidden="true"></i> passo</button></div>'
    + '<div class="bx-foot">'+(m?'<button class="btn danger" data-act="mod-del" data-id="'+m.id+'">Excluir</button><span class="sp"></span>':'')
    + '<button class="btn primary" data-act="mod-save" data-id="'+(m?m.id:'')+'">Salvar</button></div>', { wide:true });
}
act('modelo-novo', () => modeloEditor(null));
act('modelo-edit', el => modeloEditor(byId('rotina_modelos', el.dataset.id)));
act('mod-add', () => { const div = document.createElement('div');
  $('#mod-blocos').insertAdjacentHTML('beforeend', '<div class="row" style="margin-bottom:6px"><input class="input" data-mb-t placeholder="passo/bloco" style="flex:2"><input class="input" type="time" data-mb-i style="width:96px"><input class="input" type="number" value="15" data-mb-d style="width:70px"><select class="select" data-mb-a style="width:150px">'+optsAreas().map(o => '<option value="'+o.v+'">'+esc(o.t)+'</option>').join('')+'</select><button class="iconbtn" data-act="mod-rm-el"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'); });
act('mod-rm', el => el.closest('.row').remove());
act('mod-rm-el', el => el.closest('.row').remove());
act('mod-save', el => {
  const nome = $('#mod-nome').value.trim(); if (!nome) { toast('Dê um nome.'); return; }
  const blocos = [...$('#mod-blocos').querySelectorAll('.row')].map(r => ({
    titulo: r.querySelector('[data-mb-t]').value.trim(), inicio: r.querySelector('[data-mb-i]').value || null,
    dur_min: Number(r.querySelector('[data-mb-d]').value) || 15,
    area_id: r.querySelector('[data-mb-a]') ? (r.querySelector('[data-mb-a]').value || null) : null
  })).filter(b => b.titulo);
  if (!blocos.length) { toast('Adicione pelo menos um passo.'); return; }
  dbUpsert('rotina_modelos', { id: el.dataset.id || undefined, nome, guiada: $('#mod-guiada').checked, blocos });
  closeModal(); render();
});
act('mod-del', el => { const m = {...byId('rotina_modelos', el.dataset.id)}; dbDelete('rotina_modelos', el.dataset.id); closeModal(); render();
  toast('Modelo excluído.', {undo: () => { dbUpsert('rotina_modelos', m); render(); }}); });

/* ---- rotina guiada (execução passo a passo) ---- */
act('rotina-exec', el => {
  const m = byId('rotina_modelos', el.dataset.id); if (!m || !(m.blocos||[]).length) return;
  window._rotina = { modelo: m, passo: 0, inicioPasso: Date.now(), feitos: [] };
  const f = document.createElement('div'); f.className = 'focus-full'; f.id = 'rotinafull';
  document.body.appendChild(f);
  desenharRotina();
});
function desenharRotina() {
  const f = $('#rotinafull'); const r = window._rotina;
  if (!f || !r) { if (f) f.remove(); return; }
  const passo = r.modelo.blocos[r.passo];
  const alvo = (passo.dur_min || 15) * 60;
  const el = (Date.now() - r.inicioPasso) / 1000;
  f.innerHTML = '<div class="muted small"><i class="fa-solid fa-compass" aria-hidden="true"></i> '+esc(r.modelo.nome)+' · passo '+(r.passo+1)+'/'+r.modelo.blocos.length+'</div>'
    + '<div class="h1" style="font-size:26px;text-align:center">'+esc(passo.titulo)+'</div>'
    + '<div class="ringwrap">'+svgAnel(Math.min(1, el/alvo), {r:96, sw:10, cor: el>=alvo?'var(--ok)':'var(--acc)'})
    + '<div class="mid"><div class="tm" style="font-size:34px">'+fmtDur(Math.max(0, alvo-el))+'</div><div class="tiny muted">'+(el>=alvo?'tempo cumprido <i class="fa-solid fa-check" aria-hidden="true"></i>':'restante')+'</div></div></div>'
    + '<div class="row"><button class="btn" data-act="rotina-pular">Pular</button>'
    + '<button class="btn primary big" data-act="rotina-feito"><i class="fa-solid fa-check" aria-hidden="true"></i> Feito, próximo</button>'
    + '<button class="btn ghost" data-act="rotina-sair">Encerrar</button></div>';
}
setInterval(() => { if ($('#rotinafull')) desenharRotina(); }, 1000);
function rotinaAvancar(registrar) {
  const r = window._rotina; if (!r) return;
  const passo = r.modelo.blocos[r.passo];
  const min = Math.max(1, Math.round((Date.now() - r.inicioPasso) / 60000));
  if (registrar) {
    const fim = new Date(), ini = new Date(fim.getTime() - min*60000);
    r.feitos.push(dbUpsert('blocos', { titulo: passo.titulo, area_id: passo.area_id||null,
      inicio: ini.toISOString(), fim: fim.toISOString(), tempo_real_min: min, foco: false, template: r.modelo.nome }));
  }
  r.passo++;
  if (r.passo >= r.modelo.blocos.length) {
    const n = r.feitos.length;
    window._rotina = null; const f = $('#rotinafull'); if (f) f.remove();
    toast(' Rotina concluída! '+n+' de '+r.modelo.blocos.length+' passos registrados.', {ms:5000});
    render();
  } else { r.inicioPasso = Date.now(); desenharRotina(); }
}
act('rotina-feito', () => rotinaAvancar(true));
act('rotina-pular', () => rotinaAvancar(false));
act('rotina-sair', () => confirmBox('Encerrar a rotina agora? Os passos já feitos ficam registrados.', () => {
  window._rotina = null; const f = $('#rotinafull'); if (f) f.remove(); render();
}));

/* ---- relatório de tempo (planejado × realizado + foco) ---- */
function horasPorArea(ini, fim) {
  const out = {};
  for (const b of T('blocos')) {
    const d = dISO(new Date(b.inicio));
    if (d < ini || d > fim) continue;
    const k = b.area_id || 'sem';
    out[k] = out[k] || { plan: 0, real: 0, foco: 0 };
    out[k].plan += blocoMin(b);
    out[k].real += Number(b.tempo_real_min) || 0;
    if (b.foco) out[k].foco += Number(b.tempo_real_min) || 0;
  }
  return out;
}
function relatorioTabHTML(ini) {
  const fim = addDias(ini, 6);
  const porArea = horasPorArea(ini, fim);
  const blocosSemana = T('blocos').filter(b => { const d = dISO(new Date(b.inicio)); return d >= ini && d <= fim; });
  const focoSessoes = blocosSemana.filter(b => b.foco && b.tempo_real_min);
  const focoMin = sum(focoSessoes.map(b => b.tempo_real_min));
  const linhas = Object.entries(porArea).map(([k, v]) => {
    const a = k === 'sem' ? { nome:'— sem área', cor:'#9AA0B0', icone:'<i class="fa-solid fa-square" aria-hidden="true"></i>' } : (areaDe(k) || { nome:'?', cor:'#9AA0B0', icone:'<i class="fa-solid fa-square" aria-hidden="true"></i>' });
    return { a, ...v };
  }).sort((x, y) => y.plan - x.plan);
  return '<div class="row" style="margin-bottom:10px"><button class="btn small" data-act="nav" data-r="agenda/relatorio/'+addDias(ini,-7)+'"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i></button>'
    + '<b class="small" style="flex:1;text-align:center">'+fmtDataCurta(ini)+' – '+fmtDataCurta(fim)+'</b>'
    + '<button class="btn small" data-act="nav" data-r="agenda/relatorio/'+addDias(ini,7)+'"><i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button></div>'
    + '<div class="grid3">'
    + '<div class="kpi"><div class="l">planejado</div><div class="v">'+fmtMin(sum(linhas.map(l=>l.plan)))+'</div></div>'
    + '<div class="kpi"><div class="l">realizado (timer)</div><div class="v">'+fmtMin(sum(linhas.map(l=>l.real)))+'</div></div>'
    + '<div class="kpi"><div class="l"><i class="fa-solid fa-bullseye" aria-hidden="true"></i> foco</div><div class="v">'+fmtMin(focoMin)+'</div><div class="d muted tiny">'+focoSessoes.length+' sessões</div></div></div>'
    + '<div class="card"><div class="h2">Planejado × realizado por área</div><table class="tbl"><tr><th>Área</th><th class="num">Planejado</th><th class="num">Realizado</th><th class="num">%</th></tr>'
    + (linhas.map(l => '<tr><td><span class="areachip" style="background:'+l.a.cor+'22;color:'+l.a.cor+'">'+l.a.icone+' '+esc(l.a.nome)+'</span></td>'
      + '<td class="num">'+fmtMin(l.plan)+'</td><td class="num">'+fmtMin(l.real)+'</td>'
      + '<td class="num '+(l.plan&&l.real/l.plan>=0.7?'ok':'muted')+'">'+(l.plan?Math.round(l.real/l.plan*100)+'%':'—')+'</td></tr>').join('')
      || '<tr><td colspan="4" class="muted center">sem blocos nesta semana</td></tr>') + '</table></div>'
    + '<div class="card"><div class="h2"><i class="fa-solid fa-pie-chart" aria-hidden="true"></i> Distribuição do tempo planejado</div>'
    + svgPizza(linhas.map(l => ({ label: l.a.nome, valor: Math.round(l.plan), cor: l.a.cor })), { fmt: v => fmtMin(v) }) + '</div>';
}
/* ════════════════ ETAPA 12 — METAS (vínculos automáticos + visão anual) ════════════════ */
const VINCULOS_META = [ // só texto: os rótulos vão para <option>
  ['', 'manual'], ['habito', 'rotina'], ['categoria_financeira', 'categoria financeira'], ['aportes', 'aportes em investimentos'],
  ['corrida_km', 'km de corrida'], ['livros', 'livros concluídos'],
  ['treino_sessoes', 'sessões de treino'], ['peso', 'peso corporal'], ['patrimonio', 'patrimônio']
];
function janelaMeta(m) {
  if (m.ano) return [m.ano + '-01-01', m.ano + '-12-31'];
  const ini = (m.criado_em || nowISO()).slice(0, 10);
  return [ini, m.prazo || '9999-12-31'];
}
/* As regras ficam em assets/services/metas.js (MetasCalc); aqui só se juntam os dados. */
const projetoPorId = id => byId('projetos', id);
const metaAtiva = m => MetasCalc.metaAtiva(m);
const metaDe = tarefa => byId('metas', MetasCalc.metaIdDe(tarefa, projetoPorId)) || null;
function metaBatida(m) { const p = metaProgresso(m); return MetasCalc.batida(m, p.semDados ? null : p.atual); }

/* Valor vindo de Finanças: { atual (null = não sei), estado, ate, mes (o mês usado nas metas de reduzir) } */
function metaFinanceira(m, ini, fim) {
  metasGarantirFinancas();
  const estado = movMetasEstado(), r = { atual: null, estado, ate: null, mes: null };
  if (estado !== 'ok') return r;
  const c = MOV.metas, cat = m.vinculo_tipo === 'aportes' ? null : byId('categorias_financeiras', m.vinculo_id);
  if (m.vinculo_tipo !== 'aportes' && !cat) return { ...r, estado: 'sem_categoria' };
  const porMes = cat ? c.porCat[movMetasChave(cat.tipo === 'entrada' ? 'receita' : 'despesa', cat.nome)] : c.aportes;
  r.ate = c.ultimaData;
  if (!porMes || !Object.keys(porMes).length) return { ...r, estado: cat ? 'sem_movimentacao' : 'sem_aporte' }; // nome que não casa não é gasto zero
  if (m.direcao === 'reduzir') r.mes = MetasCalc.ultimoMesCompleto(c.ultimaData, spHoje());
  r.atual = MetasCalc.atualFinanceiro({ porMes, ini, fim, direcao: m.direcao, ultimaData: c.ultimaData, hoje: spHoje() });
  if (r.atual === null) r.estado = 'sem_mes';
  return r;
}
function metaProgresso(m) { // regra 4: sempre recalculável do histórico
  const [ini, fim] = janelaMeta(m);
  const dentro = d => d >= ini && d <= fim;
  let atual = null, fin = null, passos = null;
  if (m.tipo === 'sim_nao') { passos = MetasCalc.atualSimNao(m, T('tarefas'), projetoPorId); atual = passos.atual; }
  else switch (m.vinculo_tipo) {
    case 'habito':
      atual = sum(T('habito_registros').filter(r => r.habito_id === m.vinculo_id && dentro(r.data)).map(r => r.valor)) * (Number(m.fator_conversao) || 1); break;
    case 'categoria_financeira': case 'aportes':
      fin = metaFinanceira(m, ini, fim); atual = fin.atual; break;
    case 'corrida_km':
      atual = sum(T('corridas').filter(c => dentro(c.data)).map(c => c.distancia_km)); break;
    case 'livros':
      atual = T('livros').filter(l => l.status === 'concluido' && l.fim && dentro(l.fim)).length; break;
    case 'treino_sessoes':
      atual = T('treino_sessoes').filter(s => dentro(s.data)).length; break;
    case 'peso': {
      const regs = ordenar(T('corpo_registros').filter(r => r.peso_kg != null), r => r.data);
      atual = regs.length ? Number(regs[regs.length - 1].peso_kg) : null; break;
    }
    case 'patrimonio':
      atual = window.patrimonioTotal ? patrimonioTotal() : 0; break;
    default:
      atual = MetasCalc.atualManual(m, T('meta_registros'));
  }
  const p = MetasCalc.progresso(m, atual, spHoje(), { ini });
  // sem o valor em mãos não dá para dizer que o prazo venceu sem bater
  if (fin && p.semDados && p.status === 'vencida') p.status = 'andamento';
  return { ...p, fin, passos };
}

/* ---- metas que dependem de Finanças: busca uma vez e redesenha quando chega ---- */
const ROTAS_COM_METAS = new Set(['metas', 'dashboard', 'revisao', 'retro']);
function metasGarantirFinancas(forcar) {
  const p = movGarantirMetas(forcar);
  if (p) p.then(metasRedesenhar);
}
let _metasRedesenho = null;
function metasRedesenhar() {
  clearTimeout(_metasRedesenho); _metasRedesenho = null;
  if (!ROTAS_COM_METAS.has(rotaAtual().nome)) return;
  // redesenhar agora apagaria o que está sendo digitado: espera terminar
  const f = document.activeElement;
  const ocupado = _modals.length || (f && (f.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName)))
    || $$('#main input, #main textarea').some(e => e.value !== e.defaultValue);
  if (ocupado) { _metasRedesenho = setTimeout(metasRedesenhar, 1000); return; }
  render({manterScroll:true, semFade:true});
}
act('meta-fin-recarregar', () => { metasGarantirFinancas(true); render({manterScroll:true, semFade:true}); });

const fmtDataBR = iso => String(iso).slice(0, 10).split('-').reverse().join('/');
function metaSemDadosTxt(m, p) {
  if (!p.fin) return m.vinculo_tipo === 'peso' ? 'sem registro de peso' : 'sem dados';
  return { carregando: 'carregando dados…', erro: 'não consegui carregar', sem_categoria: 'escolha a categoria financeira',
    sem_movimentacao: 'nenhuma movimentação com esta categoria', sem_aporte: 'nenhum aporte encontrado', sem_mes: 'nenhum mês completo no período' }[p.fin.estado] || 'sem dados de Finanças';
}
function metaRitmoTxt(m, p) {
  if (p.ritmo == null || (p.reduzir ? p.ritmo >= 0 : p.ritmo <= 0)) return '';
  const un = m.unidade ? ' ' + esc(m.unidade) : '', b = (v, por) => '<b style="color:var(--warn)">' + fmtNum(Math.abs(v), 1) + un + por + '</b>';
  if (!p.reduzir) return 'precisa de ' + b(p.ritmo, '/sem');
  return 'precisa reduzir ' + (p.fin ? b(p.atual - p.alvo, ' por mês') : b(p.ritmo, '/sem')); // gasto é total do mês, não acumula por semana
}
function metaCardHTML(m, extra) { // extra: HTML no pé do cartão (ignora o índice quando usado em map)
  const p = metaProgresso(m);
  const cor = p.status === 'batida' ? 'var(--ok)' : p.status === 'risco' ? 'var(--warn)' : p.status === 'vencida' ? 'var(--err)' : 'var(--acc)';
  // reduzir sem valor inicial: não há de onde medir a barra
  const semPartida = m.tipo !== 'sim_nao' && p.reduzir && !p.semDados && !p.atingida && p.inicial <= p.alvo;
  const acimaDoTeto = p.fin && p.reduzir && !p.semDados && p.atual > p.alvo && p.status === 'andamento';
  const stBadge = p.semDados && p.status === 'andamento' ? '<span class="badge">sem dados</span>'
    : acimaDoTeto ? '<span class="badge warn">acima do teto</span>'
    : { batida:'<span class="badge ok"><i class="fa-solid fa-champagne-glasses" aria-hidden="true"></i> batida</span>', risco:'<span class="badge warn">em risco</span>',
    vencida:'<span class="badge err">prazo vencido</span>', andamento:'<span class="badge acc">no caminho</span>',
    fila:'<span class="badge"><i class="fa-solid fa-hourglass-start" aria-hidden="true"></i> na fila</span>',
    encerrada:'<span class="badge"><i class="fa-solid fa-box-archive" aria-hidden="true"></i> encerrada</span>' }[p.status];
  const vinculo = VINCULOS_META.find(v => v[0] === (m.vinculo_tipo || ''));
  const simNao = m.tipo === 'sim_nao', un = esc(m.unidade || ''), pct = p.semDados || semPartida ? '—' : Math.round(p.pct*100)+'%';
  const valor = simNao ? (p.passos.total ? '<b style="color:var(--txt)">'+p.passos.feitas+'</b> de '+p.passos.total+(p.passos.total === 1 ? ' tarefa' : ' tarefas') : 'nenhuma tarefa ligada')
    : p.semDados ? metaSemDadosTxt(m, p)+' · alvo '+fmtNum(p.alvo, 1)+' '+un
    : '<b style="color:var(--txt)">'+fmtNum(p.atual, 1)+'</b> / '+fmtNum(p.alvo, 1)+' '+un;
  const ritmo = metaRitmoTxt(m, p);
  return '<div class="card"><div class="card-h"><button type="button" class="h2 mt-nm" data-act="nav" data-r="metas/ver/'+m.id+'">'+esc(m.nome)+'</button>'+stBadge
    + '<button class="iconbtn" data-act="meta-edit" data-id="'+m.id+'" aria-label="Editar meta"><i class="fa-solid fa-pen" aria-hidden="true"></i></button></div>'
    + '<div class="row" style="margin-bottom:6px"><div class="bar thick" style="flex:1"><i style="width:'+(p.semDados ? 0 : Math.round(p.pct*100))+'%;background:'+cor+'"></i></div>'
    + '<b class="small">'+pct+'</b></div>'
    + '<div class="row wrap tiny muted">'
    + '<span>'+valor+(p.reduzir?' (reduzir)':'')+'</span>'
    + (semPartida ? '<span>· sem ponto de partida</span>' : '')
    + (p.fin && p.fin.mes && !p.semDados ? '<span>· total de '+fmtMes(p.fin.mes)+', último mês completo</span>' : '')
    + (p.fin && p.fin.ate ? '<span>· dados até '+fmtDataBR(p.fin.ate)+'</span>' : '')
    + (vinculo && vinculo[0] ? '<span>· '+vinculo[1]+'</span>' : '')
    + (m.prazo ? '<span>· até '+fmtData(m.prazo)+'</span>' : m.ano ? '<span>· '+m.ano+'</span>' : '')
    + (ritmo ? '<span>· '+ritmo+'</span>' : '')
    + (areaDe(m.area_id) ? '<span>· '+areaChipHTML(m.area_id)+'</span>' : '') + '</div>'
    + (p.fin && p.fin.estado === 'erro' ? '<button class="btn small" data-act="meta-fin-recarregar" style="margin-top:8px"><i class="fa-solid fa-rotate-right" aria-hidden="true"></i> Tentar de novo</button>' : '')
    + (!m.vinculo_tipo && !simNao && p.status !== 'encerrada' ? '<button class="btn small" data-act="meta-reg" data-id="'+m.id+'" style="margin-top:8px"><i class="fa-solid fa-plus" aria-hidden="true"></i> Registrar progresso</button>' : '')
    + (typeof extra === 'string' ? extra : '') + '</div>';
}
reg('metas', {
  titulo: 'Metas',
  render: (params) => {
    const aba = params[0] === 'ano' ? 'ano' : 'ativas';
    let html = '<div class="row" style="margin-bottom:10px"><div class="h1" style="flex:1"><i class="fa-solid fa-bullseye" aria-hidden="true"></i> Metas</div>'
      + '<div class="seg"><button class="'+(aba==='ativas'?'on':'')+'" data-act="nav" data-r="metas">Ativas</button>'
      + '<button class="'+(aba==='ano'?'on':'')+'" data-act="nav" data-r="metas/ano">Visão anual</button></div>'
      + '<button class="btn primary small" data-act="meta-add"><i class="fa-solid fa-plus" aria-hidden="true"></i> Meta</button></div>';
    if (aba === 'ativas') {
      const ativas = T('metas').filter(metaAtiva);
      const com = st => T('metas').filter(m => MetasCalc.statusDe(m) === st);
      const grupo = (ms, icone, rotulo) => ms.length ? '<details class="help"><summary><i class="fa-solid '+icone+'" aria-hidden="true"></i> '+rotulo+' ('+ms.length+')</summary>'+ms.map(metaCardHTML).join('')+'</details>' : '';
      html += ativas.map(metaCardHTML).join('') || '<div class="card"><div class="empty"><span class="em"><i class="fa-solid fa-bullseye" aria-hidden="true"></i></span>Metas viram progresso visível — crie a primeira.</div></div>';
      html += grupo(com('fila'), 'fa-hourglass-start', 'Na fila') + grupo(com('batida'), 'fa-flag-checkered', 'Concluídas') + grupo(com('encerrada'), 'fa-box-archive', 'Encerradas');
    } else {
      const ano = Number(params[1]) || new Date().getFullYear();
      const doAno = T('metas').filter(m => (m.ano || (m.prazo ? anoDe(m.prazo) : null)) === ano);
      const batidas = doAno.filter(metaBatida).length;
      html += '<div class="row" style="margin-bottom:10px"><button class="btn small" data-act="nav" data-r="metas/ano/'+(ano-1)+'"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i></button>'
        + '<b style="flex:1;text-align:center">'+ano+'</b><button class="btn small" data-act="nav" data-r="metas/ano/'+(ano+1)+'"><i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button></div>'
        + '<div class="grid3"><div class="kpi"><div class="l">metas do ano</div><div class="v">'+doAno.length+'</div></div>'
        + '<div class="kpi"><div class="l">batidas</div><div class="v ok">'+batidas+'</div></div>'
        + '<div class="kpi"><div class="l">taxa</div><div class="v">'+(doAno.length?Math.round(batidas/doAno.length*100):0)+'%</div></div></div>'
        + doAno.map(metaCardHTML).join('')
        + '<button class="btn" data-act="nav" data-r="retrospectiva" style="margin-top:6px"><i class="fa-solid fa-champagne-glasses" aria-hidden="true"></i> Ver retrospectiva do ano</button>';
    }
    return html;
  }
});
/* formulário (metaModal), registro de avanço e exclusão de metas: assets/components/tela-metas.js */
/* ════════════════ ETAPA 13 — FINANÇAS · FLUXO (Painel A) ════════════════ */
const lancDoMes = ym => T('lancamentos_financeiros').filter(l => mesDe(l.data) === ym);
const catFin = id => byId('categorias_financeiras', id);
const aportadoNoMes = ym => sum(T('investimentos_movimentos').filter(v => v.tipo === 'aporte' && mesDe(v.data) === ym).map(v => v.valor));
function resumoMes(ym) {
  const ls = lancDoMes(ym);
  const entradas = sum(ls.filter(l => l.tipo === 'entrada' && l.pago).map(l => l.valor));
  const saidas = sum(ls.filter(l => l.tipo === 'saida' && l.pago).map(l => l.valor));
  return { entradas, saidas, saldo: entradas - saidas, investido: aportadoNoMes(ym),
    pendentes: T('lancamentos_financeiros').filter(l => !l.pago && l.data <= fimDoMes(ym)).length };
}
const fimDoMes = ym => { const [y, m] = ym.split('-').map(Number); return ym + '-' + pad2(new Date(y, m, 0).getDate()); };
function gastoCategoriaMes(catId, ym) {
  return sum(lancDoMes(ym).filter(l => l.categoria_id === catId && l.tipo === 'saida' && l.pago).map(l => l.valor));
}
const corOrcamento = pct => pct > 1 ? 'err' : pct >= 0.8 ? 'warn' : 'ok';
/* Totais de entradas/saídas de um mês, combinando v_movimentacoes_mensal (importado do
   Supabase) com os lançamentos manuais da tabela local — usado tanto em Fluxo quanto no
   Resumo geral, para os dois baterem entre si. Empréstimo recebido/pago (financiamento)
   conta como entrada/saída real; só aportes/resgates (investimento) ficam de fora. */
function movMesTotais(ym) {
  const mv = MOV.mensal[ym] || movMensalZero(ym);
  const manualEntradas = sum(lancDoMes(ym).filter(l => l.tipo === 'entrada' && l.pago).map(l => l.valor));
  const manualSaidas = sum(lancDoMes(ym).filter(l => l.tipo === 'saida' && l.pago).map(l => l.valor));
  const entradas = Number(mv.entradas_operacionais) + Number(mv.emprestimos_recebidos) + manualEntradas;
  const saidas = Number(mv.saidas_operacionais) + Number(mv.emprestimos_pagos) + manualSaidas;
  return { entradas, saidas, saldo: entradas - saidas, manualEntradas, manualSaidas };
}

/* ---- Limite por categoria (controle pessoal de gasto, sobre o gasto REAL do banco) ----
   Substitui a antiga ideia de "cartão" por um limite mensal definido pelo usuário por
   categoria, comparado ao gasto de `movimentacoes` (dados importados do banco — o que
   realmente reflete o consumo, diferente do orçamento de `categorias_financeiras`, que só
   enxerga lançamentos manuais). Guardado em `configuracoes` (chave/valor já sincronizada),
   sem exigir tabela nova no Supabase. */
const finLimites = () => getCfg('fin_limites_categoria', {}) || {};
const finLimiteCategoria = nome => Number((finLimites())[nome]) || null;
function finSetLimiteCategoria(nome, valor) {
  const l = { ...finLimites() };
  if (valor > 0) l[nome] = valor; else delete l[nome];
  setCfg('fin_limites_categoria', l);
  // histórico com vigência mensal: o limite vale a partir do mês em que foi definido,
  // para o gráfico de 12 meses não reescrever o passado com o limite de hoje.
  const ym = mesDe(hoje()), h = { ...finLimitesHist() };
  const lista = (h[nome] || []).filter(e => e.desde !== ym);
  lista.push({ desde: ym, valor: valor > 0 ? valor : null });
  h[nome] = lista.sort((a, b) => a.desde < b.desde ? -1 : 1);
  setCfg('fin_limites_hist', h);
}
const finLimitesHist = () => getCfg('fin_limites_hist', {}) || {};
/* limite definido que vigorava no mês `ym` (null = nenhum). Limites anteriores ao
   histórico (só no mapa atual) valem a partir do mês corrente. */
function finLimiteNoMes(nome, ym) {
  const lista = finLimitesHist()[nome];
  if (lista && lista.length) {
    let v = null;
    for (const e of lista) if (e.desde <= ym) v = e.valor;
    return v > 0 ? Number(v) : null;
  }
  const atual = finLimiteCategoria(nome);
  return atual && ym >= mesDe(hoje()) ? atual : null;
}
/* gasto do mês por categoria de exibição, a partir dos lançamentos já carregados (mesma
   agregação da pizza "Saídas por categoria"): investimento fica de fora — patrimônio,
   não consumo. */
function movGastoPorCategoriaMes(lancamentos) {
  const porCat = {};
  (lancamentos || []).filter(l => l.tipo === 'despesa' && l.grupo_fluxo !== 'investimento')
    .forEach(l => { const k = movCatExibicao(l); porCat[k] = (porCat[k] || 0) + Number(l.valor); });
  return porCat;
}
/* categorias com limite definido que estouraram ou estão perto (≥80%) no mês — usado no
   card de Finanças e no alerta da tela Hoje. */
function finLimitesStatusMes(ym) {
  const gastos = movGastoPorCategoriaMes(MOV.lancamentos[ym] || []);
  const limites = finLimites();
  const estourou = [], perto = [];
  for (const nome of Object.keys(limites)) {
    const pct = (gastos[nome] || 0) / limites[nome];
    if (pct > 1) estourou.push(nome); else if (pct >= 0.8) perto.push(nome);
  }
  return { estourou, perto };
}

/* geração de recorrências na virada do mês (regra 6) */
function gerarRecorrenciasDoMes() {
  const ym = mesDe(hoje());
  if (getCfg('fin_mes_gerado') === ym) return;
  let n = 0;
  for (const t of T('lancamentos_financeiros').filter(l => l.recorrencia && l.recorrencia.freq === 'mensal')) {
    if (mesDe(t.data) === ym) continue;
    const [y, m] = ym.split('-').map(Number);
    const dia = Math.min((t.recorrencia.dia || pDate(t.data).getDate()), new Date(y, m, 0).getDate());
    const jaExiste = T('lancamentos_financeiros').some(l => l.id !== t.id && mesDe(l.data) === ym
      && norm(l.descricao || '') === norm(t.descricao || '') && l.categoria_id === t.categoria_id);
    if (!jaExiste) { dbUpsert('lancamentos_financeiros', { tipo: t.tipo, valor: t.valor, data: ym + '-' + pad2(dia),
      categoria_id: t.categoria_id, conta_id: t.conta_id, descricao: t.descricao, pago: false, recorrencia: null }); n++; }
  }
  setCfg('fin_mes_gerado', ym);
  if (n) toast(n + ' lançamento'+(n>1?'s':'')+' recorrente'+(n>1?'s':'')+' do mês gerado'+(n>1?'s':'')+'');
}
BootHooks.push(() => { if (FLAGS.onboarded) gerarRecorrenciasDoMes(); });

/* Aviso clicável da Principal: botão de verdade (teclado e toque de 44px); o texto fica num bloco só para quebrar linha */
function avisoHTML(cls, acao, icone, texto) {
  return '<button type="button" class="banner bn-b '+cls+'" '+acao+'><i class="fa-solid fa-'+icone+'" aria-hidden="true"></i><span class="bn-t">'+texto+'</span><i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button>';
}
/* contas vencendo ≤ 3 dias — FORA de HojeExtras.alertas de propósito: depende de lancamentos_financeiros,
   que está vazia (os lançamentos reais vivem em movimentacoes). Mantida para religar quando houver fonte. */
function alertaContasVencendo() {
  const limite = addDias(hoje(), 3);
  const venc = T('lancamentos_financeiros').filter(l => !l.pago && l.data <= limite);
  if (!venc.length) return '';
  const atrasos = venc.filter(l => l.data < hoje()).length;
  return '<div class="banner '+(atrasos ? 'err' : 'warn')+'" data-act="nav" data-r="financas" style="cursor:pointer"><i class="fa-solid fa-money-bill-transfer" aria-hidden="true"></i> '
    + venc.length + ' conta'+(venc.length>1?'s':'')+' vencendo em até 3 dias ('+fmtBRL(sum(venc.map(l=>l.valor)))+')'
    + (atrasos ? ' — '+atrasos+' já vencida'+(atrasos>1?'s':'') : '') + ' <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></div>';
}
/* alerta na Hoje: categorias com limite estourado ou perto (≥80%) no mês corrente */
HojeExtras.alertas.push(() => {
  const ym = mesDe(hoje());
  if (MOV.status[ym] !== 'ok') return '';
  const { estourou, perto } = finLimitesStatusMes(ym);
  if (!estourou.length && !perto.length) return '';
  const partes = [];
  if (estourou.length) partes.push('<i class="fa-solid fa-circle" style="color:var(--err)" aria-hidden="true"></i> ' + estourou.length + ' categoria'+(estourou.length>1?'s':'')+(estourou.length>1?' estouraram':' estourou')+' o limite');
  if (perto.length) partes.push('<i class="fa-solid fa-circle" style="color:var(--warn)" aria-hidden="true"></i> ' + perto.length + ' perto do limite');
  return avisoHTML(estourou.length ? 'err' : 'warn', 'data-act="nav" data-r="financas"', 'bullseye', partes.join(' · ') + ' este mês');
});
/* pré-carrega o mês corrente para o alerta acima funcionar mesmo sem visitar Finanças */
BootHooks.push(() => { if (FLAGS.onboarded) movCarregarMes(mesDe(hoje())).then(() => {
  if (rotaAtual().nome === 'hoje') render({manterScroll:true, semFade:true});
}); });

/* ---- registro rápido de gasto (FAB / atalho) ---- */
act('qa-gasto', () => { closeModal(); lancRapidoModal('saida'); });
function lancRapidoModal(tipo) {
  const cats = T('categorias_financeiras').filter(c => c.tipo === tipo);
  modal('<div class="bx-h"><div class="h2">'+(tipo==='saida'?'<i class="fa-solid fa-money-bill-transfer" aria-hidden="true"></i> Novo gasto':'<i class="fa-solid fa-money-bill" aria-hidden="true"></i> Nova entrada')+'</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
    + '<div class="field"><label>Valor (R$) *</label><input class="input" id="lc-valor" inputmode="decimal" autofocus placeholder="0,00" style="font-size:22px;font-weight:700"></div>'
    + '<div class="frow"><div class="field"><label>Categoria</label><select class="select" id="lc-cat">'
    + cats.map(c => '<option value="'+c.id+'">'+esc(c.nome)+'</option>').join('') + '<option value="">— sem categoria —</option></select></div>'
    + '<div class="field"><label>Conta</label><select class="select" id="lc-conta">'
    + T('contas_financeiras').map(c => '<option value="'+c.id+'">'+esc(c.nome)+'</option>').join('') + '<option value="">—</option></select></div></div>'
    + '<div class="frow"><div class="field"><label>Descrição</label><input class="input" id="lc-desc" placeholder="ex.: mercado"></div>'
    + '<div class="field"><label>Data</label><input class="input" type="date" id="lc-data" value="'+hoje()+'"></div></div>'
    + '<label class="checkline"><input type="checkbox" id="lc-pago" checked> já '+(tipo==='saida'?'pago':'recebido')+'</label>'
    + '<div class="bx-foot"><button class="btn primary big" data-act="lc-salvar" data-tipo="'+tipo+'"><i class="fa-solid fa-check" aria-hidden="true"></i> Salvar</button></div>');
}
act('lc-salvar', el => {
  const valor = parseValor($('#lc-valor').value);
  if (!(valor > 0)) { toast('Informe o valor.'); return; }
  const tipo = el.dataset.tipo;
  const catId = $('#lc-cat').value || null;
  const l = dbUpsert('lancamentos_financeiros', { tipo, valor, data: $('#lc-data').value || hoje(),
    categoria_id: catId, conta_id: $('#lc-conta').value || null,
    descricao: $('#lc-desc').value.trim() || null, pago: $('#lc-pago').checked, recorrencia: null });
  closeModal();
  toast((tipo==='saida'?' −':' +') + fmtBRL(valor) + ' registrado', { undo: () => { dbDelete('lancamentos_financeiros', l.id); render(); } });
  if (tipo === 'saida' && catId) {
    const c = catFin(catId);
    if (c && c.orcamento_mensal > 0) {
      const pct = gastoCategoriaMes(catId, mesDe(hoje())) / c.orcamento_mensal;
      if (pct > 1) setTimeout(() => toast(' ' + esc(c.nome) + ' estourou o orçamento (' + Math.round(pct*100) + '%)', {ms:5000}), 600);
      else if (pct >= 0.8) setTimeout(() => toast(' ' + esc(c.nome) + ' chegou a ' + Math.round(pct*100) + '% do orçamento', {ms:5000}), 600);
    }
  }
  if (window.checkConquistas) checkConquistas('financas');
  render();
});

/* ---- página FINANÇAS (abas Resumo | Fluxo | Investimentos) ---- */
const MOV_UI = { catAberta: {}, foraOrcamento: true, filtroTipo: 'todos', filtroFluxo: 'todos', parcelasAbertas: false,
  recorrentesAbertos: false, previsaoVisao: 'categoria', catTeto: null };
const financasAba = params => params[0] === 'fluxo' ? 'fluxo' : params[0] === 'investimentos' ? 'investimentos' : 'resumo';
reg('financas', {
  titulo: 'Finanças',
  render: (params) => {
    const aba = financasAba(params);
    const ymFluxo = aba === 'fluxo' ? (params[1] || mesDe(hoje())) : mesDe(hoje());
    let html = '<div class="row wrap" style="margin-bottom:10px"><div class="h1" style="flex:1"><i class="fa-solid fa-sack-dollar" aria-hidden="true"></i> Finanças</div>'
      + '<div class="seg"><button class="'+(aba==='resumo'?'on':'')+'" data-act="nav" data-r="financas"><i class="fa-solid fa-chart-column" aria-hidden="true"></i> Resumo</button>'
      + '<button class="'+(aba==='fluxo'?'on':'')+'" data-act="nav" data-r="financas/fluxo/'+ymFluxo+'"><i class="fa-solid fa-money-bill-transfer" aria-hidden="true"></i> Fluxo</button>'
      + '<button class="'+(aba==='investimentos'?'on':'')+'" data-act="nav" data-r="financas/investimentos"><i class="fa-solid fa-chart-line" aria-hidden="true"></i> Investimentos</button></div></div>';
    if (aba === 'investimentos') return html + (window.investTabHTML ? investTabHTML(params) : '<div class="card"><div class="empty"><span class="em"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i></span>Investimentos chegam na próxima etapa.</div></div>');
    if (aba === 'fluxo') return html + fluxoTabHTML(params[1] || mesDe(hoje()));
    return html + resumoTabHTML(mesDe(hoje()));
  },
  mount: (params) => {
    const aba = financasAba(params);
    if (aba === 'investimentos') return;
    if (aba === 'fluxo') {
      const ym = params[1] || mesDe(hoje());
      if (MOV.status[ym] !== 'ok' && MOV.status[ym] !== 'carregando') {
        movCarregarMes(ym).then(() => {
          const r = rotaAtual();
          if (r.nome === 'financas' && financasAba(r.params) === 'fluxo' && (r.params[1] || mesDe(hoje())) === ym) render({manterScroll:true, semFade:true});
        });
      }
    } else {
      const ym = mesDe(hoje());
      if (MOV.resumoStatus !== 'ok' && MOV.resumoStatus !== 'carregando') {
        movCarregarResumo(ym).then(() => {
          const r = rotaAtual();
          if (r.nome === 'financas' && financasAba(r.params) === 'resumo') render({manterScroll:true, semFade:true});
        });
      }
      // card de parcelas só aparece no Resumo agora — sem sentido buscar em Fluxo.
      if (MOV.parcelasStatus !== 'ok' && MOV.parcelasStatus !== 'carregando') {
        movCarregarParcelas().then(() => {
          const r = rotaAtual();
          if (r.nome === 'financas' && financasAba(r.params) === 'resumo') render({manterScroll:true, semFade:true});
        });
      }
    }
  }
});
/* Resumo geral (tela default de Finanças): visão de várias janelas — 6/12 meses de
   histórico, previsão de parcelas (fixa, "a partir de hoje" — por isso pertence aqui e
   não a um mês específico) e segmentação por categoria do mês corrente. */
function resumoTabHTML(ymAtual) {
  const carregando = MOV.resumoStatus === 'carregando' || MOV.resumoStatus === undefined;
  const erro = MOV.resumoStatus === 'erro' ? MOV.resumoErro : null;
  let html = '';
  if (erro) html += '<div class="banner err"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> Não consegui carregar o resumo: '+esc(erro)+' <span class="x" data-act="mov-resumo-recarregar">tentar de novo</span></div>';

  const meses12 = movMesesAte(ymAtual, 12).map(ym => ({ ym, ...movMesTotais(ym) }));
  const meses6 = meses12.slice(-6);
  const temDados = meses12.some(m => m.entradas || m.saidas);
  const entradas6 = sum(meses6.map(m => m.entradas));
  const saidas6 = sum(meses6.map(m => m.saidas));
  const saldo6 = entradas6 - saidas6;
  const taxaPoupanca = entradas6 > 0 ? saldo6 / entradas6 : null;

  html += '<div class="grid4">'
    + '<div class="kpi"><div class="l">saldo acumulado (6 meses)</div><div class="v '+(saldo6>=0?'ok':'err')+'">'+fmtBRL(saldo6)+'</div></div>'
    + '<div class="kpi"><div class="l">receita média mensal</div><div class="v ok">'+fmtBRL(entradas6/6)+'</div></div>'
    + '<div class="kpi"><div class="l">despesa média mensal</div><div class="v err">'+fmtBRL(saidas6/6)+'</div></div>'
    + '<div class="kpi"><div class="l">taxa de poupança</div><div class="v '+(taxaPoupanca==null?'muted':taxaPoupanca>=0?'ok':'err')+'">'
      + (taxaPoupanca==null?'—':(taxaPoupanca>=0?'+':'')+fmtNum(taxaPoupanca*100,1)+'%')+'</div><div class="d muted tiny">últimos 6 meses</div></div></div>'
    + '<div class="row wrap" style="margin:2px 0 14px">'
    + '<button class="btn primary" data-act="nav" data-r="financas/fluxo/'+ymAtual+'"><i class="fa-solid fa-money-bill-transfer" aria-hidden="true"></i> Ver '+fmtMes(ymAtual)+' em detalhe</button>'
    + '<button class="iconbtn" data-act="mov-resumo-recarregar" title="Recarregar resumo">⟳</button></div>';

  if (temDados) {
    html += '<div class="card"><div class="h2"><i class="fa-solid fa-chart-line" aria-hidden="true"></i> Receita, despesa e lucro (12 meses)</div>'
      + '<div class="tiny muted" style="margin-bottom:6px">receita acima do eixo, despesa abaixo; a linha é o lucro do mês (receita − despesa)</div>'
      + svgFluxoMensal(meses12.map(m => ({ x: movMesCurto(m.ym), receita: m.entradas, despesa: m.saidas, lucro: m.saldo })),
          { fmt: v => (v < 0 ? '−' : '') + fmtNum(Math.abs(v)/1000, 1) + 'k' })
      + '</div>';
  } else {
    html += '<div class="card"><div class="tiny muted">'+(carregando?'carregando histórico…':'sem dados ainda')+'</div></div>';
  }

  html += custoCategoriaCardHTML(ymAtual, carregando);

  html += movParcelasCardHTML();

  const todosMes = MOV.lancamentos[ymAtual] || [];
  html += movCategoriaCardHTML(ymAtual, todosMes, 'despesa', '🥧 Saídas por categoria ('+fmtMes(ymAtual)+')', 'err')
    + movCategoriaCardHTML(ymAtual, todosMes, 'receita', '💵 Entradas por categoria ('+fmtMes(ymAtual)+')', 'ok');
  if (!todosMes.length && carregando) html += '<div class="card"><div class="tiny muted">carregando categorias do mês…</div></div>';
  return html;
}
act('mov-resumo-recarregar', async () => {
  const ym = mesDe(hoje());
  movInvalidarResumo(ym);
  render({manterScroll:true, semFade:true});
  await movCarregarResumo(ym);
  const r = rotaAtual();
  if (r.nome === 'financas' && financasAba(r.params) === 'resumo') render({manterScroll:true, semFade:true});
});
function fluxoTabHTML(ym) {
  const carregando = MOV.status[ym] === 'carregando' || MOV.status[ym] === undefined;
  const erro = MOV.status[ym] === 'erro' ? MOV.erro[ym] : null;
  const mv = MOV.mensal[ym] || movMensalZero(ym);
  const { entradas, saidas, saldo, manualEntradas, manualSaidas } = movMesTotais(ym);
  const mesAnt = movMesAdd(ym, -1), mesProx = movMesAdd(ym, 1);
  let html = '<div class="row" style="margin-bottom:10px"><button class="btn small" data-act="nav" data-r="financas/fluxo/'+mesAnt+'"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i></button>'
    + '<b style="flex:1;text-align:center">'+ucfirst(fmtMes(ym))+(carregando?' <span class="muted tiny">carregando…</span>':'')+'</b>'
    + '<button class="btn small" data-act="nav" data-r="financas/fluxo/'+mesProx+'"><i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button>'
    + '<button class="iconbtn" data-act="mov-recarregar" data-ym="'+ym+'" title="Recarregar dados do mês">⟳</button></div>';
  if (erro) html += '<div class="banner err"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> Não consegui carregar os dados deste mês do Supabase: '+esc(erro)+' <span class="x" data-act="mov-recarregar" data-ym="'+ym+'">tentar de novo</span></div>';
  // aviso de cobertura
  const cob = MOV.cobertura[ym], nota = MOV_COBERTURA_NOTAS[ym];
  if (cob && (Number(cob.qtd_receitas) === 0 || Number(cob.qtd_despesas_conta) === 0)) {
    html += '<div class="banner warn"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> Dados incompletos neste mês'+(nota?': '+esc(nota):'.')+'</div>';
  } else if (nota) {
    html += '<div class="banner acc">ℹ️ '+esc(nota)+'</div>';
  }
  html += '<div class="grid4">'
    + '<div class="kpi"><div class="l">entradas</div><div class="v ok">'+fmtBRL(entradas)+'</div>'+(manualEntradas?'<div class="d muted tiny">inclui '+fmtBRL(manualEntradas)+' lançado manualmente</div>':'')+'</div>'
    + '<div class="kpi"><div class="l">saídas</div><div class="v err">'+fmtBRL(saidas)+'</div>'+(manualSaidas?'<div class="d muted tiny">inclui '+fmtBRL(manualSaidas)+' lançado manualmente</div>':'')+'</div>'
    + '<div class="kpi"><div class="l">saldo do mês</div><div class="v '+(saldo>=0?'ok':'err')+'">'+fmtBRL(saldo)+'</div></div>'
    + '<div class="kpi" style="border-color:rgba(124,92,252,.5)"><div class="l acc"><i class="fa-solid fa-chart-line" aria-hidden="true"></i> investido no mês</div><div class="v acc">'+fmtBRL(aportadoNoMes(ym))+'</div><div class="d muted tiny">aporte não é despesa</div></div></div>'
    + '<div class="row wrap" style="margin:2px 0 14px">'
    + '<button class="btn primary" data-act="qa-gasto"><i class="fa-solid fa-plus" aria-hidden="true"></i> Gasto</button>'
    + '<button class="btn" data-act="lc-nova-entrada"><i class="fa-solid fa-plus" aria-hidden="true"></i> Entrada</button>'
    + '<button class="btn" data-act="lc-completo"><i class="fa-solid fa-plus" aria-hidden="true"></i> Conta a pagar / recorrente</button>'
    + '<button class="btn" data-act="fin-import"><i class="fa-solid fa-inbox" aria-hidden="true"></i> Importar CSV</button>'
    + '<button class="btn ghost" data-act="fin-cats"><i class="fa-solid fa-tag" aria-hidden="true"></i> Categorias</button>'
    + '<button class="btn ghost" data-act="fin-contas"><i class="fa-solid fa-building-columns" aria-hidden="true"></i> Contas</button></div>';
  // contas a pagar / receber (lançamentos manuais — inalterado)
  const pend = ordenar(T('lancamentos_financeiros').filter(l => !l.pago), l => l.data).filter(l => l.data <= fimDoMes(ym));
  if (pend.length) {
    html += '<div class="card pad0"><div class="sec-head" style="padding:12px 14px 4px"><i class="fa-solid fa-thumbtack" aria-hidden="true"></i> A pagar / receber</div><div class="list" style="padding:0 10px 8px">'
      + pend.map(l => { const atras = l.data < hoje();
        return '<div class="item" data-act="lc-edit" data-id="'+l.id+'"><span>'+(l.tipo==='saida'?'<i class="fa-solid fa-money-bill-transfer" aria-hidden="true"></i>':'<i class="fa-solid fa-money-bill" aria-hidden="true"></i>')+'</span>'
          + '<div class="grow"><div class="ttl">'+esc(l.descricao||((catFin(l.categoria_id)||{}).nome)||'lançamento')+'</div>'
          + '<div class="sub"><span class="'+(atras?'err':l.data<=addDias(hoje(),3)?'warn':'')+'">vence '+fmtData(l.data)+'</span>'
          + (catFin(l.categoria_id)?' · '+esc(catFin(l.categoria_id).nome):'')+'</div></div>'
          + '<b class="'+(l.tipo==='saida'?'err':'ok')+'">'+fmtBRL(l.valor)+'</b>'
          + '<button class="btn small ok" data-act="lc-pagar" data-id="'+l.id+'"><i class="fa-solid fa-check" aria-hidden="true"></i> '+(l.tipo==='saida'?'pagar':'receber')+'</button></div>'; }).join('') + '</div></div>';
  }
  // lançamentos do mês (usado aqui, no limite por categoria e no bloco "fora do orçamento" logo abaixo)
  const todos = MOV.lancamentos[ym] || [];
  // limite por categoria: controle pessoal de gasto sobre o gasto REAL do banco
  html += limiteCategoriaCardHTML(ym, todos);
  // fora do orçamento: só investimento (aporte/resgate) — patrimônio, não consumo/renda.
  // Financiamento (empréstimo) já soma em entradas/saídas acima, então não entra mais aqui.
  const foraItens = ordenar(todos.filter(l => l.grupo_fluxo === 'investimento'), l => l.data, true);
  html += '<div class="card"><div class="h2"><i class="fa-solid fa-box" aria-hidden="true"></i> Fora do orçamento (investimentos)</div><div class="row wrap" style="gap:22px">'
    + '<div><div class="tiny muted">aportes</div><div class="v acc">'+fmtBRL(mv.aportes_investimento)+'</div></div>'
    + '<div><div class="tiny muted">resgates</div><div class="v acc">'+fmtBRL(mv.resgates_investimento)+'</div></div></div>'
    + '<div class="tiny muted" style="margin:8px 0">Aportes e resgates nunca entram em entradas/saídas — são estes lançamentos:</div>'
    + (foraItens.length ? '<div class="list">' + foraItens.map(l => '<div class="item"><span>'+(l.tipo==='despesa'?'<i class="fa-solid fa-money-bill-transfer" aria-hidden="true"></i>':'<i class="fa-solid fa-money-bill" aria-hidden="true"></i>')+'</span>'
        + '<div class="grow"><div class="ttl">'+esc(l.descricao)+' <span class="badge acc">'+esc(l.grupo_fluxo)+'</span></div>'
        + '<div class="sub">'+fmtData(l.data)+' · '+esc(l.categoria_geral)+' › '+esc(l.categoria_especifica)+'</div></div>'
        + '<b class="'+(l.tipo==='despesa'?'err':'ok')+'">'+(l.tipo==='despesa'?'−':'+')+fmtBRL(l.valor)+'</b></div>').join('') + '</div>'
      : '<div class="tiny muted">'+(carregando?'Carregando…':'Nenhum aporte/resgate neste mês.')+'</div>') + '</div>';
  // saídas e entradas por categoria (pizza + linhas), com drill-down por subcategoria.
  // Montados a partir de `todos`, e não de v_movimentacoes_categoria_mes: a view agrega e
  // perde `descricao`, sem a qual não dá para separar os pagadores do salário. É a mesma
  // tabela e o mesmo filtro de ano_mes, então os totais continuam batendo com os KPIs do
  // topo. Inclui operacional + financiamento (empréstimos), já que ambos somam em
  // entradas/saídas; investimento fica de fora (patrimônio, não consumo).
  html += movCategoriaCardHTML(ym, todos, 'despesa', '🥧 Saídas por categoria', 'err')
    + movCategoriaCardHTML(ym, todos, 'receita', '💵 Entradas por categoria', 'ok')
    + movSalarioCardHTML(ym, carregando);
  // lançamentos do mês
  const filtrados = todos.filter(l => {
    if (l.grupo_fluxo === 'investimento' && !MOV_UI.foraOrcamento) return false;
    if (MOV_UI.filtroTipo !== 'todos' && l.tipo !== MOV_UI.filtroTipo) return false;
    if (MOV_UI.filtroFluxo !== 'todos' && l.grupo_fluxo !== MOV_UI.filtroFluxo) return false;
    return true;
  });
  html += '<div class="card pad0"><div class="sec-head" style="padding:12px 14px 4px">Lançamentos de '+fmtMes(ym)+' ('+filtrados.length+' de '+todos.length+')</div>'
    + '<div class="row wrap" style="gap:10px;padding:0 14px 8px;align-items:center">'
    + '<div class="seg"><button class="'+(MOV_UI.filtroTipo==='todos'?'on':'')+'" data-act="mov-filtro-tipo" data-v="todos">todos</button>'
    + '<button class="'+(MOV_UI.filtroTipo==='despesa'?'on':'')+'" data-act="mov-filtro-tipo" data-v="despesa">saídas</button>'
    + '<button class="'+(MOV_UI.filtroTipo==='receita'?'on':'')+'" data-act="mov-filtro-tipo" data-v="receita">entradas</button></div>'
    + '<div class="seg"><button class="'+(MOV_UI.filtroFluxo==='todos'?'on':'')+'" data-act="mov-filtro-fluxo" data-v="todos">todo fluxo</button>'
    + '<button class="'+(MOV_UI.filtroFluxo==='operacional'?'on':'')+'" data-act="mov-filtro-fluxo" data-v="operacional">operacional</button>'
    + '<button class="'+(MOV_UI.filtroFluxo==='investimento'?'on':'')+'" data-act="mov-filtro-fluxo" data-v="investimento">investimento</button>'
    + '<button class="'+(MOV_UI.filtroFluxo==='financiamento'?'on':'')+'" data-act="mov-filtro-fluxo" data-v="financiamento">financiamento</button></div>'
    + '<label class="checkline tiny"><input type="checkbox" data-chg="mov-toggle-fora" '+(MOV_UI.foraOrcamento?'checked':'')+'> mostrar investimentos (fora do orçamento)</label></div>'
    + '<div class="list" style="padding:0 10px 8px">'
    + (filtrados.map(l => {
        const badges = [];
        if (l.grupo_fluxo !== 'operacional') badges.push('<span class="badge acc">'+esc(l.grupo_fluxo)+'</span>');
        badges.push('<span class="badge">'+esc(movEmissorLabel(l))+'</span>');
        if (l.consolidado) badges.push('<span class="badge ok">consolidado ('+l.qtd_itens+')</span>');
        if (l.revisar) badges.push('<span class="badge warn" title="'+esc(l.motivo_revisao||'')+'">a revisar</span>');
        const clique = l.consolidado ? ' data-act="mov-detalhe" data-chave="'+esc(l.chave_dedupe)+'" data-ym="'+ym+'"' : '';
        return '<div class="item"'+clique+'><span>'+(l.tipo==='despesa'?'<i class="fa-solid fa-money-bill-transfer" aria-hidden="true"></i>':'<i class="fa-solid fa-money-bill" aria-hidden="true"></i>')+'</span>'
          + '<div class="grow"><div class="ttl">'+esc(l.descricao)+'</div>'
          + '<div class="sub">'+fmtData(l.data)+' · '+esc(l.categoria_geral)+' › '+esc(l.categoria_especifica)+' '+badges.join(' ')+'</div></div>'
          + '<b class="'+(l.tipo==='despesa'?'err':'ok')+'">'+(l.tipo==='despesa'?'−':'+')+fmtBRL(l.valor)+'</b></div>';
      }).join('') || '<div class="empty"><span class="em"><i class="fa-solid fa-money-bill-transfer" aria-hidden="true"></i></span>'+(carregando?'Carregando…':'Nenhum lançamento neste mês.')+'</div>') + '</div></div>';
  return html;
}
/* Card "🎯 Limite por categoria": quanto o usuário planeja gastar por categoria no mês,
   comparado ao gasto real (movimentacoes). Cada linha é editável (definir/ajustar/remover
   limite); categorias sem limite aparecem só se já tiveram gasto no mês, com convite para
   definir um. Substitui a antiga ideia de mostrar saldo de cartão de crédito — aqui o
   controle é por categoria de consumo, não por conta/cartão. */
function limiteCategoriaCardHTML(ym, lancamentos) {
  const gastos = movGastoPorCategoriaMes(lancamentos);
  const limites = finLimites();
  const nomes = [...new Set([...Object.keys(limites), ...Object.keys(gastos)])]
    .sort((a, b) => (gastos[b]||0)/(limites[b]||Infinity) - (gastos[a]||0)/(limites[a]||Infinity) || (gastos[b]||0) - (gastos[a]||0));
  const semLimite = MOV_CAT_LIMITAVEIS.filter(n => !limites[n]);
  let estourou = 0, perto = 0;
  const linhas = nomes.map(nome => {
    const gasto = gastos[nome] || 0, limite = limites[nome];
    if (!limite) {
      return '<div class="item" data-act="fin-limite-editar" data-nome="'+esc(nome)+'"><span class="dot" style="background:'+movCatCor(nome)+'"></span>'
        + '<div class="grow"><div class="ttl">'+esc(nome)+'</div><div class="sub">'+fmtBRL(gasto)+' gasto este mês · sem limite definido</div></div>'
        + '<span class="badge acc"><i class="fa-solid fa-bullseye" aria-hidden="true"></i> definir</span></div>';
    }
    const pct = gasto / limite;
    if (pct > 1) estourou++; else if (pct >= 0.8) perto++;
    return '<div class="item" data-act="fin-limite-editar" data-nome="'+esc(nome)+'" style="display:block">'
      + '<div class="row tiny" style="margin-bottom:4px"><span class="dot" style="background:'+movCatCor(nome)+'"></span><b>'+esc(nome)+'</b><span class="sp"></span>'
      + '<span class="'+corOrcamento(pct)+'">'+fmtBRL(gasto)+' / '+fmtBRL(limite)+' ('+Math.round(pct*100)+'%)</span></div>'
      + '<div class="bar"><i class="'+corOrcamento(pct)+'" style="width:'+clamp(pct*100,2,100)+'%"></i></div></div>';
  }).join('');
  const resumo = (estourou || perto)
    ? '<div class="banner '+(estourou?'err':'warn')+' tiny" style="margin-bottom:10px">'
      + (estourou ? '🔴 ' + estourou + ' categoria'+(estourou>1?'s':'')+' estourou'+(estourou>1?'aram':'')+' o limite' : '')
      + (estourou && perto ? ' · ' : '') + (perto ? '<i class="fa-solid fa-circle" aria-hidden="true"></i> ' + perto + ' perto do limite (≥80%)' : '') + '</div>'
    : '';
  return '<div class="card"><div class="card-h"><div class="h2" style="flex:1"><i class="fa-solid fa-bullseye" aria-hidden="true"></i> Limite por categoria</div>'
    + (semLimite.length ? '<button class="btn small" data-act="fin-limite-add"><i class="fa-solid fa-plus" aria-hidden="true"></i> Novo limite</button>' : '')+'</div>'
    + resumo
    + (linhas || '<div class="empty small">Defina quanto pretende gastar por categoria este mês e acompanhe aqui.</div>')
    + '<div class="tiny muted" style="margin-top:10px">Comparado ao gasto real importado do banco (não conta aportes/resgates de investimento).</div></div>';
}
act('fin-limite-add', () => {
  const semLimite = MOV_CAT_LIMITAVEIS.filter(n => !finLimites()[n]);
  if (!semLimite.length) { toast('Todas as categorias já têm limite definido.'); return; }
  editModal({ titulo: '🎯 Novo limite por categoria',
    fields: [
      {k:'nome', t:'sel', l:'Categoria', req:1, opts: semLimite.map(n => ({v:n, t:n}))},
      {k:'valor', t:'money', l:'Limite mensal (R$)', req:1}
    ],
    onSave: v => { finSetLimiteCategoria(v.nome, v.valor); render(); toast(' Limite de '+esc(v.nome)+' definido'); }
  });
});
act('fin-limite-editar', el => {
  const nome = el.dataset.nome, atual = finLimiteCategoria(nome);
  editModal({ titulo: '🎯 ' + nome,
    fields: [ {k:'valor', t:'money', l:'Limite mensal (R$)', req:1} ],
    vals: { valor: atual },
    onDelete: atual ? () => { finSetLimiteCategoria(nome, null); render(); toast('Limite removido.'); } : undefined,
    onSave: v => { finSetLimiteCategoria(nome, v.valor); render(); toast(' Limite de '+esc(nome)+' atualizado'); }
  });
});
function movCategoriaCardHTML(ym, lancamentos, tipo, titulo, cor) {
  // investimento fica de fora (patrimônio, não consumo); financiamento entra, para o
  // total do gráfico bater com os KPIs de entradas/saídas do topo.
  const linhas = lancamentos.filter(l => l.tipo === tipo && l.grupo_fluxo !== 'investimento');
  const porCat = {};
  linhas.forEach(l => {
    const k = movCatExibicao(l);
    const g = porCat[k] || (porCat[k] = { total: 0, qtd: 0, itens: [] });
    g.total += Number(l.valor); g.qtd++; g.itens.push(l);
  });
  const grupos = Object.entries(porCat).sort((a, b) => b[1].total - a[1].total);
  if (!grupos.length) return '';
  return '<div class="card"><div class="h2">'+titulo+'</div>'
    + svgPizza(grupos.map(([nome, g]) => ({ label: nome, valor: g.total, cor: movCatCor(nome) })), { fmt: fmtBRL })
    + '<div class="list" style="margin-top:10px">' + grupos.map(([nome, g]) => {
        const k = ym+':'+tipo+':'+nome, aberta = MOV_UI.catAberta[k];
        return '<div class="item" data-act="mov-cat-toggle" data-k="'+esc(k)+'"><span class="dot" style="background:'+movCatCor(nome)+'"></span>'
          + '<div class="grow"><div class="ttl">'+esc(nome)+' <span class="muted tiny">('+g.qtd+')</span></div>'
          + (aberta ? '<div class="sub" style="flex-direction:column;align-items:flex-start;gap:2px">'
              + movCatDetalheHTML(g.itens) + '</div>' : '')
          + '</div><b class="'+cor+'">'+fmtBRL(g.total)+'</b></div>';
      }).join('') + '</div></div>';
}
/* Drill-down de uma categoria: total consolidado por subcategoria (sem listar os
   lançamentos individuais — detalhe demais para esta tela). */
function movCatDetalheHTML(itens) {
  const porSub = {};
  itens.forEach(l => {
    const s = (l.categoria_geral || '—') + ' › ' + (l.categoria_especifica || '—');
    porSub[s] = (porSub[s] || 0) + Number(l.valor);
  });
  return Object.entries(porSub)
    .sort((a, b) => b[1] - a[1])
    .map(([sub, total]) => '<span>'+esc(sub)+' — '+fmtBRL(total)+'</span>')
    .join('');
}
/* Card "Salário por fonte": a renda do mês vinha como uma linha só porque os dois
   pagadores compartilham categoria_especifica. Aqui cada fonte aparece com os
   lançamentos do mês e a série dos últimos 6 meses — a da UP é plana, a da Tipolis
   (que chega via Wise) oscila com o câmbio, que é o que a tela escondia. */
function movSalarioCardHTML(ym, carregando) {
  const serie = MOV.salario[ym + ':6'];
  const doMes = (MOV.lancamentos[ym] || []).filter(l => l.categoria_app === 'Salário');
  if (!doMes.length && !(serie && serie.linhas.length)) return '';
  const meses = serie ? serie.meses : [ym];
  const porFonte = {};
  (serie ? serie.linhas : doMes).forEach(l => {
    const nome = movFonteSalario(l);
    const g = porFonte[nome] || (porFonte[nome] = { nome: nome, porMes: {}, doMes: 0 });
    g.porMes[l.ano_mes] = (g.porMes[l.ano_mes] || 0) + Number(l.valor);
    if (l.ano_mes === ym) g.doMes += Number(l.valor);
  });
  const fontes = Object.values(porFonte).sort((a, b) => b.doMes - a.doMes);
  return '<div class="card"><div class="h2"><i class="fa-solid fa-briefcase" aria-hidden="true"></i> Salário por fonte</div>'
    + '<div class="tiny muted" style="margin-bottom:12px">Os dois pagadores chegam como Pix e ficavam somados numa linha só.</div>'
    + fontes.map(f => {
        const itens = ordenar(doMes.filter(l => movFonteSalario(l) === f.nome), l => l.data);
        return '<div style="margin-bottom:10px">'
          + '<div class="row tiny" style="margin-bottom:2px"><span class="dot" style="background:'+movCatCor(f.nome)+'"></span>'
          + '<b>'+esc(f.nome)+'</b><span class="sp"></span><b class="'+(f.doMes?'ok':'muted')+'">'+fmtBRL(f.doMes)+'</b></div>'
          + '<div class="tiny muted">'
          + (itens.length ? itens.map(l => fmtData(l.data)+' · '+esc(l.descricao)+' — '+fmtBRL(l.valor)).join('<br>')
             : (carregando ? 'carregando…' : 'sem lançamento neste mês'))
          + '</div></div>';
      }).join('')
    // Um gráfico empilhado, e não um por fonte: assim dá para ler ao mesmo tempo o total
    // do mês, o quanto cada fonte pesa e a oscilação da Tipolis (que varia com o câmbio).
    // Rótulos em milhares — 'R$ 6.151,60' a 9px em 6 barras fica ilegível, e os valores
    // exatos do mês corrente já estão listados acima.
    + (serie ? svgBarrasEmpilhadas(meses, fontes.map(f => ({ nome: f.nome, cor: movCatCor(f.nome), valores: f.porMes })),
                                   { h: 150, rotulo: movMesCurto, fmt: v => fmtNum(v / 1000, 1) + 'k' })
             : '<div class="tiny muted">carregando histórico…</div>')
    + '</div>';
}
/* Card "🎯 Custo × teto por categoria" (Resumo): barras = despesa ocorrida em cada um
   dos últimos 12 meses; linha = teto esperado. O teto é o limite definido que vigorava
   no mês (finLimiteNoMes) ou, sem limite, a média dos 12 meses fechados anteriores ao
   mês corrente — trecho tracejado. "Total" soma os tetos de todas as categorias. */
function custoCategoriaCardHTML(ym, carregando) {
  const serie = MOV.catSerie[ym + ':13'];
  const titulo = '<div class="h2"><i class="fa-solid fa-bullseye" aria-hidden="true"></i> Custo × teto por categoria</div>';
  if (!serie) return '<div class="card">'+titulo+'<div class="tiny muted">'+(carregando?'carregando…':'sem dados ainda')+'</div></div>';
  const meses = serie.meses.slice(-12), fechados = serie.meses.slice(0, 12).filter(m => m < ym);
  const porCat = serie.porCat;
  const total12 = nome => sum(meses.map(m => (porCat[nome] || {})[m] || 0));
  const cats = [...new Set([...MOV_CAT_LIMITAVEIS.filter(n => porCat[n] || finLimiteCategoria(n)), ...Object.keys(porCat)])]
    .sort((a, b) => total12(b) - total12(a));
  if (!cats.length) return '';
  const media = nome => fechados.length ? sum(fechados.map(m => (porCat[nome] || {})[m] || 0)) / fechados.length : 0;
  const teto = (nome, m) => { const l = finLimiteNoMes(nome, m); return l ? { v: l, est: false } : { v: media(nome), est: true }; };
  let sel = MOV_UI.catTeto;
  if (sel !== '__total' && !cats.includes(sel)) sel = cats[0];
  const itens = meses.map(m => {
    let barra, linha, est;
    if (sel === '__total') {
      barra = sum(cats.map(c => (porCat[c] || {})[m] || 0));
      const ts = cats.map(c => teto(c, m));
      linha = sum(ts.map(t => t.v)); est = ts.some(t => t.est);
    } else {
      barra = (porCat[sel] || {})[m] || 0;
      const t = teto(sel, m); linha = t.v; est = t.est;
    }
    return { x: movMesCurto(m), barra, linha, estimado: est,
      dica: movMesCurto(m) + '\ngasto ' + fmtBRL(barra) + '\nteto ' + fmtBRL(linha) + (est ? ' (média 12m)' : ' (limite definido)') };
  });
  const cor = sel === '__total' ? 'var(--acc)' : movCatCor(sel);
  const acima = itens.filter(i => i.linha > 0 && i.barra > i.linha).length;
  const chip = (v, rot, c) => '<button class="chip mini'+(sel===v?' sel':'')+'" data-act="mov-cat-teto" data-v="'+esc(v)+'">'
    + (c ? '<i class="dot" style="background:'+c+'"></i>' : '') + esc(rot) + '</button>';
  return '<div class="card">'+titulo
    + '<div class="row wrap" style="gap:6px;margin:6px 0 10px">' + chip('__total', 'Total') + cats.map(c => chip(c, c, movCatCor(c))).join('') + '</div>'
    + svgBarrasLinha(itens, { cor, fmt: v => fmtNum(v/1000, 1) + 'k' })
    + '<div class="legend" style="gap:14px;margin-top:4px"><span><i class="dot" style="background:'+cor+'"></i>custo ocorrido</span>'
    + '<span><i style="display:inline-block;width:14px;height:2px;background:var(--txt);vertical-align:middle;margin-right:4px"></i>teto (limite definido)</span>'
    + '<span><i style="display:inline-block;width:14px;height:0;border-top:2px dashed var(--txt);vertical-align:middle;margin-right:4px"></i>teto = média dos 12 meses anteriores</span></div>'
    + '<div class="tiny muted" style="margin-top:6px">'+(acima ? '<i class="fa-solid fa-caret-up" aria-hidden="true"></i> ' + acima + ' de 12 meses acima do teto. ' : '')
    + 'Média mensal (12 meses fechados): '+fmtBRL(sel === '__total' ? sum(cats.map(media)) : media(sel))
    + ' · <span class="x" data-act="'+(sel === '__total' ? 'fin-limite-add' : 'fin-limite-editar')+'" data-nome="'+esc(sel)+'">definir limite</span></div></div>';
}
act('mov-cat-teto', el => { MOV_UI.catTeto = el.dataset.v; render({manterScroll:true, semFade:true}); });

/* Card "🔮 Custos previstos" (Resumo): o que já dá para prever dos próximos meses, a
   partir de hoje (não muda ao navegar em Fluxo). Duas fontes, de v_previsao_custos:
   · parcelas — compras parceladas no cartão, pela parcela atual/total da última fatura
     importada (custo "garantido");
   · recorrentes — pix/boleto/transferência da conta que se repetem (≥3 dos últimos 6
     meses), pela mediana mensal; no mês corrente só o que ainda não foi pago.
   Visão por categoria (empilhada) ou por tipo. Somente leitura. */
const PREV_TIPOS = { parcela: { nome: 'Parcelas no cartão', cor: '#7C5CFC' }, recorrente: { nome: 'Recorrentes (pix/boleto)', cor: '#5CC8FC' } };
function movParcelasCardHTML() {
  const titulo = '<div class="h2"><i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i> Custos previstos</div>';
  const carregando = MOV.parcelasStatus === 'carregando' || MOV.parcelasStatus === undefined;
  const erro = MOV.parcelasStatus === 'erro' ? MOV.parcelasErro : null;
  if (erro) {
    return '<div class="card">'+titulo
      + '<div class="banner err"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> Não consegui carregar a previsão: '+esc(erro)+' <span class="x" data-act="mov-parcelas-recarregar">tentar de novo</span></div></div>';
  }
  if (carregando) return '<div class="card">'+titulo+'<div class="tiny muted">carregando…</div></div>';
  const meses = movMesesAte(movMesAdd(mesDe(hoje()), 5), 6);
  const linhas = (MOV.previsaoCustos || []).map(l => ({ ...l, ym: String(l.mes_previsto).slice(0, 7), cat: movCatExibicao(l), v: Number(l.valor_previsto) }))
    .filter(l => meses.includes(l.ym));
  const abertos = ordenar((MOV.parcelasAtivas || []).filter(p => !p.quitada && !p.desatualizada), p => p.vai_pagar_ate || '9999-99-99');
  const recorrentes = MOV.recorrentes || [];
  if (!linhas.length && !abertos.length) return '';
  const totTipo = t => sum(linhas.filter(l => l.fonte === t).map(l => l.v));
  const porCatTot = {};
  linhas.forEach(l => { porCatTot[l.cat] = (porCatTot[l.cat] || 0) + l.v; });
  const visao = MOV_UI.previsaoVisao || 'categoria';
  const series = visao === 'tipo'
    ? Object.entries(PREV_TIPOS).map(([k, t]) => ({ nome: t.nome, cor: t.cor, valores: agruparSoma(linhas.filter(l => l.fonte === k), l => l.ym) }))
    : Object.keys(porCatTot).sort((a, b) => porCatTot[b] - porCatTot[a])
        .map(c => ({ nome: c, cor: movCatCor(c), valores: agruparSoma(linhas.filter(l => l.cat === c), l => l.ym) }));
  let html = '<div class="card"><div class="card-h">'+titulo.replace('class="h2"', 'class="h2" style="flex:1"')
    + '<div class="seg"><button class="'+(visao==='categoria'?'on':'')+'" data-act="mov-prev-visao" data-v="categoria">por categoria</button>'
    + '<button class="'+(visao==='tipo'?'on':'')+'" data-act="mov-prev-visao" data-v="tipo">por tipo</button></div></div>'
    + '<div class="row wrap" style="gap:22px;margin-bottom:10px">'
    + '<div><div class="tiny muted">próximos 6 meses</div><div class="v err">'+fmtBRL(totTipo('parcela') + totTipo('recorrente'))+'</div></div>'
    + '<div><div class="tiny muted"><i class="fa-solid fa-credit-card" aria-hidden="true"></i> parcelas (garantido)</div><div class="v">'+fmtBRL(totTipo('parcela'))+'</div></div>'
    + '<div><div class="tiny muted"><i class="fa-solid fa-repeat" aria-hidden="true"></i> recorrentes (estimado)</div><div class="v">'+fmtBRL(totTipo('recorrente'))+'</div></div></div>'
    + svgBarrasEmpilhadas(meses, series, { h: 170, rotulo: movMesCurto, fmt: v => fmtNum(v/1000, 1) + 'k' })
    + '<div class="legend" style="gap:12px;flex-wrap:wrap;margin-top:4px">'
    + series.map(s => '<span><i class="dot" style="background:'+s.cor+'"></i>'+esc(s.nome)+' <b>'+fmtBRL(sum(Object.values(s.valores)))+'</b></span>').join('') + '</div>'
    + '<div class="tiny muted" style="margin-top:6px">Mês corrente: parcelas da fatura que ainda não fechou + recorrentes ainda não pagos. Não inclui compras à vista futuras no cartão.</div>';
  if (abertos.length) {
    html += '<div class="row" style="margin-top:12px;cursor:pointer" data-act="mov-parcelas-toggle">'
      + '<b class="tiny">'+(MOV_UI.parcelasAbertas?'<i class="fa-solid fa-caret-down" aria-hidden="true"></i>':'<i class="fa-solid fa-caret-right" aria-hidden="true"></i>')+' <i class="fa-solid fa-credit-card" aria-hidden="true"></i> parcelamentos em aberto ('+abertos.length+')</b></div>';
    if (MOV_UI.parcelasAbertas) {
      html += '<div class="list" style="margin-top:6px">' + abertos.map(p => {
        const cat = movCatExibicao(p);
        return '<div class="item"><span class="dot" style="background:'+movCatCor(cat)+'"></span><div class="grow"><div class="ttl">'+esc(p.descricao)+'</div>'
          + '<div class="sub">'+esc(cat)+' · '+p.parcelas_pagas+'/'+p.total_parcelas+' · faltam '+p.faltam+' · até '+(p.vai_pagar_ate ? fmtMes(String(p.vai_pagar_ate).slice(0,7)) : '—')+'</div></div>'
          + '<b class="err">'+fmtBRL(p.valor_parcela)+'</b></div>';
      }).join('') + '</div>';
    }
  }
  if (recorrentes.length) {
    html += '<div class="row" style="margin-top:10px;cursor:pointer" data-act="mov-recorrentes-toggle">'
      + '<b class="tiny">'+(MOV_UI.recorrentesAbertos?'<i class="fa-solid fa-caret-down" aria-hidden="true"></i>':'<i class="fa-solid fa-caret-right" aria-hidden="true"></i>')+' <i class="fa-solid fa-repeat" aria-hidden="true"></i> recorrentes detectados ('+recorrentes.length+')</b></div>';
    if (MOV_UI.recorrentesAbertos) {
      html += '<div class="list" style="margin-top:6px">' + recorrentes.map(r => {
        const cat = movCatExibicao(r);
        return '<div class="item"><span class="dot" style="background:'+movCatCor(cat)+'"></span><div class="grow"><div class="ttl">'+esc(r.descricao)+'</div>'
          + '<div class="sub">'+esc(cat)+' · '+r.meses_janela+' dos últimos 6 meses'
          + (Number(r.pago_mes_atual) ? ' · já pago este mês: '+fmtBRL(r.pago_mes_atual) : '')+'</div></div>'
          + '<b class="err">'+fmtBRL(r.valor_mensal)+'/mês</b></div>';
      }).join('') + '</div>';
    }
  }
  return html + '</div>';
}
const agruparSoma = (arr, chave) => { const o = {}; arr.forEach(l => { const k = chave(l); o[k] = (o[k] || 0) + l.v; }); return o; };
act('mov-prev-visao', el => { MOV_UI.previsaoVisao = el.dataset.v; render({manterScroll:true, semFade:true}); });
act('mov-recorrentes-toggle', () => { MOV_UI.recorrentesAbertos = !MOV_UI.recorrentesAbertos; render({manterScroll:true, semFade:true}); });
act('mov-parcelas-toggle', () => { MOV_UI.parcelasAbertas = !MOV_UI.parcelasAbertas; render({manterScroll:true, semFade:true}); });
act('mov-parcelas-recarregar', async () => {
  movInvalidarParcelas();
  render({manterScroll:true, semFade:true});
  await movCarregarParcelas();
  const r = rotaAtual();
  if (r.nome === 'financas' && r.params[0] !== 'investimentos') render({manterScroll:true, semFade:true});
});
act('mov-recarregar', async el => {
  const ym = el.dataset.ym;
  movInvalidarMes(ym);
  movInvalidarParcelas();
  render({manterScroll:true, semFade:true});
  await Promise.all([movCarregarMes(ym), movCarregarParcelas()]);
  const r = rotaAtual();
  if (r.nome === 'financas' && (r.params[1] || mesDe(hoje())) === ym) render({manterScroll:true, semFade:true});
});
act('mov-cat-toggle', el => { MOV_UI.catAberta[el.dataset.k] = !MOV_UI.catAberta[el.dataset.k]; render({manterScroll:true, semFade:true}); });
act('mov-filtro-tipo', el => { MOV_UI.filtroTipo = el.dataset.v; render({manterScroll:true, semFade:true}); });
act('mov-filtro-fluxo', el => { MOV_UI.filtroFluxo = el.dataset.v; render({manterScroll:true, semFade:true}); });
act('mov-toggle-fora', el => { MOV_UI.foraOrcamento = el.checked; render({manterScroll:true, semFade:true}); });
act('mov-detalhe', async el => {
  const chave = el.dataset.chave, ym = el.dataset.ym;
  const linha = (MOV.lancamentos[ym] || []).find(l => l.chave_dedupe === chave);
  const titulo = linha ? esc(linha.descricao) : 'Detalhe';
  const ov = modal('<div class="bx-h"><div class="h2">'+titulo+'</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div><div class="empty small">carregando…</div>');
  const box = ov.querySelector('.box');
  try {
    const itens = await fetchMovDetalhe(chave);
    const total = sum(itens.map(i => Number(i.valor)));
    box.innerHTML = '<div class="grab"></div><div class="bx-h"><div class="h2">'+titulo+'</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
      + '<div class="list">' + itens.map(i => '<div class="item"><div class="grow"><div class="ttl">'+esc(i.descricao)+'</div><div class="sub">'+fmtData(i.data)+'</div></div><b>'+fmtBRL(i.valor)+'</b></div>').join('') + '</div>'
      + '<div class="row" style="margin-top:8px;justify-content:space-between"><b>Total dos itens</b><b>'+fmtBRL(total)+'</b></div>';
  } catch (e) {
    box.innerHTML = '<div class="grab"></div><div class="bx-h"><div class="h2">'+titulo+'</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
      + '<div class="banner err">Falha ao carregar itens: '+esc(e.msg || String(e))+'</div>';
  }
});
act('lc-nova-entrada', () => lancRapidoModal('entrada'));
act('lc-pagar', el => {
  const l = byId('lancamentos_financeiros', el.dataset.id);
  dbPatch('lancamentos_financeiros', l.id, { pago: true });
  toast(' ' + fmtBRL(l.valor) + ' marcado como ' + (l.tipo==='saida'?'pago':'recebido') + '.', { undo: () => { dbPatch('lancamentos_financeiros', l.id, {pago:false}); render(); } });
  if (window.checkConquistas) checkConquistas('financas');
  render();
});
const lancFields = () => [
  {k:'tipo', t:'sel', l:'Tipo', meia:1, opts:[{v:'saida',t:'💸 saída'},{v:'entrada',t:'💵 entrada'}]},
  {k:'valor', t:'money', l:'Valor (R$)', meia:1, req:1},
  {k:'descricao', l:'Descrição'},
  {k:'categoria_id', t:'sel', l:'Categoria', meia:1, opts: [{v:'',t:'—'}].concat(T('categorias_financeiras').map(c => ({v:c.id, t:(c.tipo==='entrada'?'💵 ':'💸 ')+c.nome})))},
  {k:'conta_id', t:'sel', l:'Conta', meia:1, opts: [{v:'',t:'—'}].concat(T('contas_financeiras').map(c => ({v:c.id, t:c.nome})))},
  {k:'data', t:'date', l:'Data/vencimento', meia:1},
  {k:'pago', t:'chk', l:'Pago / recebido'},
  {k:'recorrente', t:'chk', l:'Repete todo mês (modelo recorrente)', dica:'gera lançamento pendente na virada do mês'}
];
act('lc-completo', () => editModal({ titulo:'Novo lançamento', fields: lancFields(), vals:{tipo:'saida', data: hoje(), pago:false},
  onSave: v => { salvarLancCompleto(v, null); } }));
act('lc-edit', el => {
  const l = byId('lancamentos_financeiros', el.dataset.id);
  editModal({ titulo:'Lançamento', fields: lancFields(), vals: {...l, recorrente: !!l.recorrencia},
    onSave: v => salvarLancCompleto(v, l),
    onDelete: () => { const bkp = {...l}; dbDelete('lancamentos_financeiros', l.id); render();
      toast('Lançamento excluído.', {undo: () => { dbUpsert('lancamentos_financeiros', bkp); render(); }}); } });
});
function salvarLancCompleto(v, existente) {
  if (!(v.valor > 0)) { toast('Informe o valor.'); return; }
  dbUpsert('lancamentos_financeiros', { id: existente ? existente.id : undefined, tipo: v.tipo, valor: v.valor,
    data: v.data || hoje(), categoria_id: v.categoria_id || null, conta_id: v.conta_id || null,
    descricao: v.descricao || null, pago: !!v.pago,
    recorrencia: v.recorrente ? { freq:'mensal', dia: pDate(v.data || hoje()).getDate() } : null });
  render();
}
/* ════════ IMPORTAÇÃO DE CSV (#27) ════════
   Caminho curto para subir listas de gastos e receitas sem digitar uma a uma.
   Tudo é resolvido no cliente e gravado pelo dbUpsert de sempre, então os
   registros entram no Supabase pela fila de sincronização normal — nenhum SQL
   novo, nenhuma coluna nova, nada para o usuário configurar.
   Colunas aceitas: data, descricao, valor, tipo, categoria, conta, status.
   Categorias e contas citadas que ainda não existem são criadas na hora. */
const CSV_COLS = {
  data:      ['data','date','dia','vencimento','data_lancamento'],
  descricao: ['descricao','descrição','description','historico','histórico','memo','titulo','título'],
  valor:     ['valor','value','amount','quantia','montante','preco','preço'],
  tipo:      ['tipo','type','natureza','entrada_saida'],
  categoria: ['categoria','category','segmento','segmentacao','segmentação','classificacao','classificação'],
  conta:     ['conta','account','banco','carteira'],
  status:    ['status','pago','situacao','situação','pago_recebido']
};
const CSV_MODELO = 'data;descricao;valor;tipo;categoria;conta;status\n'
  + '2026-07-01;Salário;7500,00;entrada;Salário;Conta principal;pago\n'
  + '2026-07-03;Mercado do mês;842,35;saida;Mercado;Conta principal;pago\n'
  + '2026-07-05;Assinatura streaming;39,90;saida;Assinaturas;Conta principal;pago\n'
  + '2026-07-10;Aluguel;2200,00;saida;Moradia;Conta principal;pendente\n'
  + '2026-07-15;Freela projeto X;1200,00;entrada;Extra;Carteira;pendente\n';

/* separa uma linha respeitando aspas; aceita ; ou , como separador */
function csvLinha(linha, sep) {
  const out = []; let atual = '', aspas = false;
  for (let i = 0; i < linha.length; i++) {
    const c = linha[i];
    if (c === '"') { if (aspas && linha[i+1] === '"') { atual += '"'; i++; } else aspas = !aspas; }
    else if (c === sep && !aspas) { out.push(atual); atual = ''; }
    else atual += c;
  }
  out.push(atual);
  return out.map(s => s.trim());
}
const csvSeparador = cab => (cab.split(';').length >= cab.split(',').length ? ';' : ',');
/* "1.234,56" (BR) e "1,234.56" (US) → número. Parênteses ou sinal = saída. */
function csvValor(bruto) {
  let s = String(bruto || '').replace(/\s|R\$/gi, '');
  if (!s) return { valor: NaN, negativo: false };
  const negativo = /^\(.*\)$/.test(s) || s.startsWith('-');
  s = s.replace(/[()\-+]/g, '');
  const ultVirg = s.lastIndexOf(','), ultPonto = s.lastIndexOf('.');
  if (ultVirg > ultPonto) s = s.replace(/\./g, '').replace(',', '.');   // BR
  else s = s.replace(/,/g, '');                                        // US
  return { valor: Math.abs(Number(s)), negativo };
}
/* aceita AAAA-MM-DD, DD/MM/AAAA e DD-MM-AAAA */
function csvData(bruto) {
  const s = String(bruto || '').trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return m[1] + '-' + pad2(+m[2]) + '-' + pad2(+m[3]);
  m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/);
  if (m) { const a = m[3].length === 2 ? '20' + m[3] : m[3]; return a + '-' + pad2(+m[2]) + '-' + pad2(+m[1]); }
  return null;
}
function csvMapearColunas(cabecalho) {
  const norms = cabecalho.map(c => norm(c).replace(/^"|"$/g, ''));
  const mapa = {};
  for (const [campo, nomes] of Object.entries(CSV_COLS)) {
    const i = norms.findIndex(c => nomes.some(n => c === norm(n)));
    if (i >= 0) mapa[campo] = i;
  }
  return mapa;
}
/* texto → {linhas:[{...}], erros:[...]}; não grava nada, só interpreta */
function csvInterpretar(texto) {
  const cru = texto.replace(/^﻿/, '').split(/\r?\n/).filter(l => l.trim());
  if (cru.length < 2) return { linhas: [], erros: ['O arquivo precisa ter o cabeçalho e ao menos uma linha.'], mapa: {} };
  const sep = csvSeparador(cru[0]);
  const mapa = csvMapearColunas(csvLinha(cru[0], sep));
  const faltando = ['data','valor'].filter(c => mapa[c] === undefined);
  if (faltando.length) return { linhas: [], mapa, erros: ['Faltam colunas obrigatórias no cabeçalho: ' + faltando.join(', ') + '. Baixe a planilha padrão para ver o formato.'] };
  const linhas = [], erros = [];
  cru.slice(1).forEach((l, i) => {
    const c = csvLinha(l, sep);
    const pega = k => mapa[k] !== undefined ? (c[mapa[k]] || '') : '';
    const data = csvData(pega('data'));
    const { valor, negativo } = csvValor(pega('valor'));
    if (!data) { erros.push('Linha ' + (i+2) + ': data inválida ("' + pega('data') + '").'); return; }
    if (!(valor > 0)) { erros.push('Linha ' + (i+2) + ': valor inválido ("' + pega('valor') + '").'); return; }
    const tipoTxt = norm(pega('tipo'));
    const tipo = tipoTxt ? (/entrada|receita|credito|crédito|receb/.test(tipoTxt) ? 'entrada' : 'saida')
                         : (negativo ? 'saida' : 'entrada');   // sem coluna tipo: sinal do valor decide
    const st = norm(pega('status'));
    linhas.push({ data, valor, tipo,
      descricao: pega('descricao') || null,
      categoria: pega('categoria') || null,
      conta: pega('conta') || null,
      pago: st ? !/pendente|aberto|previsto|nao|não|a pagar|a receber/.test(st) : true });
  });
  return { linhas, erros, mapa };
}
/* já existe lançamento igual (mesma data, valor, tipo e descrição)? evita importar 2x */
const csvDuplicado = r => T('lancamentos_financeiros').some(l => l.data === r.data && Number(l.valor) === Number(r.valor)
  && l.tipo === r.tipo && norm(l.descricao || '') === norm(r.descricao || ''));

function acharOuCriarCategoria(nome, tipo) {
  if (!nome) return null;
  const achou = T('categorias_financeiras').find(c => norm(c.nome) === norm(nome));
  if (achou) return achou.id;
  return dbUpsert('categorias_financeiras', { nome: ucfirst(nome), tipo, cor: tipo === 'entrada' ? '#3DDC97' : '#5CC8FC', orcamento_mensal: null }).id;
}
function acharOuCriarConta(nome) {
  if (!nome) return null;
  const achou = T('contas_financeiras').find(c => norm(c.nome) === norm(nome));
  if (achou) return achou.id;
  return dbUpsert('contas_financeiras', { nome: ucfirst(nome), tipo: 'conta' }).id;
}

act('fin-import', () => {
  window._csv = null;
  modal('<div id="csv-box"></div>', { onMount: () => csvDraw(), wide: true });
});
act('fin-csv-modelo', () => baixarArquivo('life-os-modelo-financas.csv', CSV_MODELO, 'text/csv;charset=utf-8'));
function csvDraw() {
  const box = $('#csv-box'); if (!box) return;
  const r = window._csv;
  let corpo;
  if (!r) {
    corpo = '<p class="muted small" style="margin-top:0">Suba um arquivo <b>.csv</b> com seus gastos e receitas. '
      + 'Colunas aceitas: <kbd>data</kbd> <kbd>descricao</kbd> <kbd>valor</kbd> <kbd>tipo</kbd> <kbd>categoria</kbd> <kbd>conta</kbd> <kbd>status</kbd> '
      + '— só <b>data</b> e <b>valor</b> são obrigatórias. Aceita <code>;</code> ou <code>,</code> como separador, valores em 1.234,56 ou 1,234.56, e datas em AAAA-MM-DD ou DD/MM/AAAA.</p>'
      + '<div class="row wrap" style="margin-bottom:12px"><button class="btn" data-act="fin-csv-modelo"><i class="fa-solid fa-download" aria-hidden="true"></i> Baixar planilha padrão</button></div>'
      + '<div class="field"><label>Arquivo CSV</label><input class="input" type="file" id="csv-file" accept=".csv,text/csv"></div>'
      + '<div class="field"><label>ou cole o conteúdo aqui</label><textarea class="textarea" id="csv-txt" rows="5" placeholder="data;descricao;valor;tipo;categoria;conta;status"></textarea></div>'
      + '<div class="bx-foot"><button class="btn ghost" data-act="m-close">Cancelar</button>'
      + '<button class="btn primary" data-act="csv-analisar">Analisar <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button></div>';
  } else {
    const novas = r.linhas.filter(l => !l.dup), dups = r.linhas.filter(l => l.dup);
    const entradas = sum(novas.filter(l => l.tipo === 'entrada').map(l => l.valor));
    const saidas = sum(novas.filter(l => l.tipo === 'saida').map(l => l.valor));
    const catsNovas = [...new Set(novas.map(l => l.categoria).filter(c => c && !T('categorias_financeiras').some(x => norm(x.nome) === norm(c))))];
    const contasNovas = [...new Set(novas.map(l => l.conta).filter(c => c && !T('contas_financeiras').some(x => norm(x.nome) === norm(c))))];
    corpo = '<div class="grid4" style="margin-bottom:12px">'
      + '<div class="kpi"><div class="l">a importar</div><div class="v">'+novas.length+'</div></div>'
      + '<div class="kpi"><div class="l">entradas</div><div class="v ok" style="font-size:17px">'+fmtBRL(entradas)+'</div></div>'
      + '<div class="kpi"><div class="l">saídas</div><div class="v err" style="font-size:17px">'+fmtBRL(saidas)+'</div></div>'
      + '<div class="kpi"><div class="l">já existiam</div><div class="v">'+dups.length+'</div></div></div>'
      + (r.erros.length ? '<div class="banner warn"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> '+r.erros.length+' linha'+(r.erros.length>1?'s':'')+' ignorada'+(r.erros.length>1?'s':'')+':<br>'
          + r.erros.slice(0, 5).map(esc).join('<br>') + (r.erros.length > 5 ? '<br>…' : '') + '</div>' : '')
      + (dups.length ? '<div class="banner acc">'+dups.length+' lançamento'+(dups.length>1?'s':'')+' já existia'+(dups.length>1?'m':'')+' (mesma data, valor, tipo e descrição) e não '+(dups.length>1?'serão duplicados':'será duplicado')+'.</div>' : '')
      + (catsNovas.length ? '<div class="banner ok"><i class="fa-solid fa-tag" aria-hidden="true"></i> Categorias que serão criadas: '+catsNovas.map(esc).join(', ')+'</div>' : '')
      + (contasNovas.length ? '<div class="banner ok"><i class="fa-solid fa-building-columns" aria-hidden="true"></i> Contas que serão criadas: '+contasNovas.map(esc).join(', ')+'</div>' : '')
      + (novas.length ? '<div class="card pad0"><div class="list" style="padding:0 10px;max-height:38vh;overflow:auto">'
        + novas.slice(0, 60).map(l => '<div class="item" style="cursor:default"><span>'+(l.tipo==='saida'?'<i class="fa-solid fa-money-bill-transfer" aria-hidden="true"></i>':'<i class="fa-solid fa-money-bill" aria-hidden="true"></i>')+'</span>'
          + '<div class="grow"><div class="ttl">'+esc(l.descricao || '(sem descrição)')+'</div>'
          + '<div class="sub">'+fmtData(l.data)+(l.categoria?' · '+esc(l.categoria):'')+(l.conta?' · '+esc(l.conta):'')
          + ' · '+(l.pago?'<span class="ok">pago</span>':'<span class="warn">pendente</span>')+'</div></div>'
          + '<b class="'+(l.tipo==='saida'?'err':'ok')+'">'+fmtBRL(l.valor)+'</b></div>').join('')
        + (novas.length > 60 ? '<div class="tiny muted center" style="padding:6px">+'+(novas.length-60)+' não mostrada(s) — todas serão importadas</div>' : '')
        + '</div></div>' : '<div class="empty"><span class="em"><i class="fa-solid fa-circle-question" aria-hidden="true"></i></span>Nada novo para importar.</div>')
      + '<div class="bx-foot"><button class="btn ghost" data-act="csv-voltar"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i> Trocar arquivo</button><span class="sp"></span>'
      + '<button class="btn primary big" data-act="csv-confirmar"'+(novas.length?'':' disabled')+'><i class="fa-solid fa-check" aria-hidden="true"></i> Importar '+novas.length+' lançamento'+(novas.length===1?'':'s')+'</button></div>';
  }
  box.innerHTML = '<div class="bx-h"><div class="h2"><i class="fa-solid fa-inbox" aria-hidden="true"></i> Importar CSV de finanças</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>' + corpo;
}
act('csv-voltar', () => { window._csv = null; csvDraw(); });
act('csv-analisar', async () => {
  const inp = $('#csv-file'), ta = $('#csv-txt');
  let texto = (ta && ta.value.trim()) || '';
  if (!texto && inp && inp.files && inp.files[0]) texto = await inp.files[0].text();
  if (!texto) { toast('Escolha um arquivo ou cole o conteúdo.', {icone:'<i class="fa-solid fa-file-lines" aria-hidden="true"></i>'}); return; }
  const r = csvInterpretar(texto);
  if (!r.linhas.length && r.erros.length) { toast(r.erros[0], {icone:'<i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>', ms:5000}); return; }
  r.linhas.forEach(l => { l.dup = csvDuplicado(l); });
  window._csv = r;
  csvDraw();
});
act('csv-confirmar', () => {
  const r = window._csv; if (!r) return;
  const novas = r.linhas.filter(l => !l.dup);
  const criados = [];
  for (const l of novas) {
    criados.push(dbUpsert('lancamentos_financeiros', {
      tipo: l.tipo, valor: l.valor, data: l.data,
      categoria_id: acharOuCriarCategoria(l.categoria, l.tipo),
      conta_id: acharOuCriarConta(l.conta),
      descricao: l.descricao, pago: l.pago, recorrencia: null
    }).id);
  }
  window._csv = null;
  closeModal(true);
  nav('financas/fluxo/' + mesDe(novas[0] ? novas[0].data : hoje()));
  render();
  toast(criados.length + ' lançamento' + (criados.length===1?'':'s') + ' importado' + (criados.length===1?'':'s') + '', { icone:'<i class="fa-solid fa-inbox" aria-hidden="true"></i>', ms:5000,
    undo: () => { criados.forEach(id => dbDelete('lancamentos_financeiros', id)); render(); toast('Importação desfeita.'); } });
});

/* categorias e contas */
const catFinFields = [
  {k:'nome', l:'Nome', req:1, foco:1},
  {k:'tipo', t:'sel', l:'Tipo', meia:1, opts:[{v:'saida',t:'💸 saída'},{v:'entrada',t:'💵 entrada'}]},
  {k:'orcamento_mensal', t:'money', l:'Orçamento mensal (R$)', meia:1, dica:'só para saídas'},
  {k:'cor', t:'cor', l:'Cor'}
];
act('fin-cats', () => {
  modal('<div class="bx-h"><div class="h2"><i class="fa-solid fa-tag" aria-hidden="true"></i> Categorias</div><button class="btn small" data-act="cat-add"><i class="fa-solid fa-plus" aria-hidden="true"></i> Nova</button></div><div class="list">'
    + T('categorias_financeiras').map(c => '<div class="item" data-act="cat-edit" data-id="'+c.id+'"><span class="dot" style="background:'+(c.cor||'#5CC8FC')+'"></span>'
      + '<div class="grow"><div class="ttl">'+esc(c.nome)+'</div><div class="sub">'+(c.tipo==='entrada'?'entrada':'saída')+(c.orcamento_mensal?' · orçamento '+fmtBRL(c.orcamento_mensal):'')+'</div></div></div>').join('')+'</div>');
});
act('cat-add', () => { closeModal(); editModal({ titulo:'Nova categoria', fields: catFinFields, vals:{tipo:'saida'},
  onSave: v => { dbUpsert('categorias_financeiras', v); render(); } }); });
act('cat-edit', el => { closeModal();
  const c = byId('categorias_financeiras', el.dataset.id);
  editModal({ titulo:'Categoria', fields: catFinFields, vals: c,
    onSave: v => { dbPatch('categorias_financeiras', c.id, v); render(); },
    onDelete: () => { dbDelete('categorias_financeiras', c.id); render(); toast('Categoria excluída (lançamentos preservados).'); } }); });
act('fin-contas', () => {
  modal('<div class="bx-h"><div class="h2"><i class="fa-solid fa-building-columns" aria-hidden="true"></i> Contas</div><button class="btn small" data-act="conta-add"><i class="fa-solid fa-plus" aria-hidden="true"></i> Nova</button></div><div class="list">'
    + T('contas_financeiras').map(c => '<div class="item" data-act="conta-edit" data-id="'+c.id+'"><span><i class="fa-solid fa-building-columns" aria-hidden="true"></i></span><div class="grow"><div class="ttl">'+esc(c.nome)+'</div><div class="sub">'+esc(c.tipo||'conta')+'</div></div></div>').join('')+'</div>');
});
const contaFields = [ {k:'nome', l:'Nome', req:1, foco:1}, {k:'tipo', t:'sel', l:'Tipo', opts:['conta','dinheiro','cartão','poupança','outro']} ];
act('conta-add', () => { closeModal(); editModal({ titulo:'Nova conta', fields: contaFields, onSave: v => { dbUpsert('contas_financeiras', v); render(); } }); });
act('conta-edit', el => { closeModal();
  const c = byId('contas_financeiras', el.dataset.id);
  editModal({ titulo:'Conta', fields: contaFields, vals: c,
    onSave: v => { dbPatch('contas_financeiras', c.id, v); render(); },
    onDelete: () => { dbDelete('contas_financeiras', c.id); render(); } }); });
/* ════════════════ ETAPA 14 — FINANÇAS · INVESTIMENTOS (Painel B) ════════════════ */
const CLASSES_ATIVO = [['renda_fixa','Renda fixa'],['acoes','Ações'],['fiis','FIIs'],['cripto','Cripto'],['outros','Outros']];
const classeLabel = c => (CLASSES_ATIVO.find(x => x[0] === c) || ['', 'Outros'])[1];
function saldoAtualAtivo(id) {
  const ss = ordenar(T('investimentos_saldos').filter(s => s.ativo_id === id), s => s.data, true);
  return ss.length ? { saldo: Number(ss[0].saldo), data: ss[0].data } : null;
}
function patrimonioTotal() {
  let tot = 0;
  for (const a of T('investimentos_ativos').filter(a => a.ativo !== false)) {
    const s = saldoAtualAtivo(a.id);
    if (s) tot += s.saldo;
  }
  return tot;
}
const movsAtivo = id => T('investimentos_movimentos').filter(m => m.ativo_id === id);
function rentabilidadeAtivo(id) { // regra 5: (saldo atual − total aportado + total resgatado) / total aportado
  const aportes = sum(movsAtivo(id).filter(m => m.tipo === 'aporte').map(m => m.valor));
  const resgates = sum(movsAtivo(id).filter(m => m.tipo === 'resgate').map(m => m.valor));
  const s = saldoAtualAtivo(id);
  if (!aportes || !s) return null;
  return (s.saldo - aportes + resgates) / aportes;
}
function rentabilidadeGeral() {
  const aportes = sum(T('investimentos_movimentos').filter(m => m.tipo === 'aporte').map(m => m.valor));
  const resgates = sum(T('investimentos_movimentos').filter(m => m.tipo === 'resgate').map(m => m.valor));
  if (!aportes) return null;
  return (patrimonioTotal() - aportes + resgates) / aportes;
}
function serieMensalPatrimonio(n) {
  const out = [];
  const agora = new Date();
  for (let i = (n||12) - 1; i >= 0; i--) {
    const d = new Date(agora.getFullYear(), agora.getMonth() - i, 1);
    const fim = dISO(new Date(d.getFullYear(), d.getMonth() + 1, 0));
    let tot = 0;
    for (const a of T('investimentos_ativos')) {
      const ss = ordenar(T('investimentos_saldos').filter(s => s.ativo_id === a.id && s.data <= fim), s => s.data, true);
      if (ss.length) tot += Number(ss[0].saldo);
    }
    out.push({ x: MESES_C[d.getMonth()], y: Math.round(tot) });
  }
  let i0 = out.findIndex(p => p.y > 0);
  return i0 > 0 ? out.slice(Math.max(0, i0 - 1)) : out;
}

/* ---- aporte rápido (FAB) — NUNCA entra como despesa ---- */
act('qa-aporte', () => {
  closeModal();
  const ativos = T('investimentos_ativos').filter(a => a.ativo !== false);
  if (!ativos.length) { toast('Cadastre um ativo primeiro.', {icone:'<i class="fa-solid fa-chart-line" aria-hidden="true"></i>'}); nav('financas/investimentos'); return; }
  modal('<div class="bx-h"><div class="h2"><i class="fa-solid fa-chart-line" aria-hidden="true"></i> Aporte / resgate</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
    + '<div class="row" style="margin-bottom:12px" id="ap-tipo"><span class="chip sel" data-act="ap-tipo-sel" data-v="aporte" style="flex:1;justify-content:center"><i class="fa-solid fa-inbox" aria-hidden="true"></i> Aporte</span>'
    + '<span class="chip" data-act="ap-tipo-sel" data-v="resgate" style="flex:1;justify-content:center"><i class="fa-solid fa-arrow-up-from-bracket" aria-hidden="true"></i> Resgate</span></div>'
    + '<div class="field"><label>Valor (R$) *</label><input class="input" id="ap-valor" inputmode="decimal" autofocus placeholder="0,00" style="font-size:22px;font-weight:700"></div>'
    + '<div class="frow"><div class="field"><label>Ativo</label><select class="select" id="ap-ativo">'
    + ativos.map(a => '<option value="'+a.id+'">'+esc(a.nome)+'</option>').join('') + '</select></div>'
    + '<div class="field"><label>Data</label><input class="input" type="date" id="ap-data" value="'+hoje()+'"></div></div>'
    + '<div class="field"><label>Nota</label><input class="input" id="ap-nota" placeholder="opcional"></div>'
    + '<div class="banner acc tiny">Aporte sai do caixa mas é patrimônio: <b>não entra nas despesas nem no orçamento</b>. O fluxo mostra "Investido no mês" como linha separada.</div>'
    + '<div class="bx-foot"><button class="btn primary big" data-act="ap-salvar"><i class="fa-solid fa-check" aria-hidden="true"></i> Registrar</button></div>');
});
act('ap-tipo-sel', el => { $$('#ap-tipo .chip').forEach(c => c.classList.remove('sel')); el.classList.add('sel'); });
act('ap-salvar', () => {
  const valor = parseValor($('#ap-valor').value);
  if (!(valor > 0)) { toast('Informe o valor.'); return; }
  const tipo = ($('#ap-tipo .chip.sel')||{dataset:{v:'aporte'}}).dataset.v;
  const mv = dbUpsert('investimentos_movimentos', { ativo_id: $('#ap-ativo').value, tipo, valor,
    data: $('#ap-data').value || hoje(), nota: $('#ap-nota').value.trim() || null });
  closeModal();
  toast((tipo==='aporte' ? ' Aporte de ' : ' Resgate de ') + fmtBRL(valor) + ' registrado',
    { undo: () => { dbDelete('investimentos_movimentos', mv.id); render(); } });
  if (window.checkConquistas) checkConquistas('investimento');
  render();
});

/* ---- aba Investimentos ---- */
function investTabHTML() {
  const ativos = T('investimentos_ativos');
  const patr = patrimonioTotal();
  const rg = rentabilidadeGeral();
  const ymAtual = mesDe(hoje());
  const aportadoAno = sum(T('investimentos_movimentos').filter(m => m.tipo === 'aporte' && anoDe(m.data) === new Date().getFullYear()).map(m => m.valor));
  let html = '<div class="grid4">'
    + '<div class="kpi"><div class="l"><i class="fa-solid fa-landmark" aria-hidden="true"></i> patrimônio total</div><div class="v acc">'+fmtBRL(patr)+'</div></div>'
    + '<div class="kpi"><div class="l">investido no mês</div><div class="v">'+fmtBRL(aportadoNoMes(ymAtual))+'</div></div>'
    + '<div class="kpi"><div class="l">aportado no ano</div><div class="v">'+fmtBRL(aportadoAno)+'</div></div>'
    + '<div class="kpi"><div class="l">rentabilidade simples</div><div class="v '+(rg==null?'muted':rg>=0?'ok':'err')+'">'+(rg==null?'—':(rg>=0?'+':'')+fmtNum(rg*100,1)+'%')+'</div><div class="d muted tiny">saldo vs aportado</div></div></div>'
    + '<div class="row wrap" style="margin:2px 0 14px"><button class="btn primary" data-act="qa-aporte"><i class="fa-solid fa-plus" aria-hidden="true"></i> Aporte / resgate</button>'
    + '<button class="btn" data-act="ativo-add"><i class="fa-solid fa-plus" aria-hidden="true"></i> Ativo</button></div>';
  // meta de patrimônio
  const metaPatr = T('metas').find(m => m.vinculo_tipo === 'patrimonio' && metaAtiva(m));
  if (metaPatr) {
    const p = metaProgresso(metaPatr);
    const fimMeta = metaPatr.prazo || (metaPatr.ano ? metaPatr.ano + '-12-31' : null);
    const meses = fimMeta && fimMeta > hoje() ? Math.max(1, Math.round(diffDias(hoje(), fimMeta) / 30)) : null;
    html += '<div class="card" style="border-color:rgba(124,92,252,.5)"><div class="card-h"><div class="h2"><i class="fa-solid fa-bullseye" aria-hidden="true"></i> '+esc(metaPatr.nome)+'</div>'
      + '<button class="iconbtn" data-act="meta-edit" data-id="'+metaPatr.id+'"><i class="fa-solid fa-pen" aria-hidden="true"></i></button></div>'
      + '<div class="row"><div class="bar thick" style="flex:1"><i style="width:'+Math.round(p.pct*100)+'%"></i></div><b class="small">'+Math.round(p.pct*100)+'%</b></div>'
      + '<div class="tiny muted" style="margin-top:6px">'+fmtBRL(p.atual)+' de '+fmtBRL(p.alvo)
      + (meses && !p.atingida ? ' · ritmo necessário: <b class="warn">'+fmtBRL((p.alvo-p.atual)/meses)+'/mês</b> por '+meses+' meses' : p.atingida ? ' · <i class="fa-solid fa-champagne-glasses" aria-hidden="true"></i> batida!' : '')+'</div></div>';
  } else {
    html += '<div class="card"><div class="row"><span class="muted small" style="flex:1">Defina uma meta de patrimônio ("chegar a R$ X") com ritmo de aporte calculado.</span>'
      + '<button class="btn small" data-act="invest-meta-criar"><i class="fa-solid fa-bullseye" aria-hidden="true"></i> Criar meta</button></div></div>';
  }
  // evolução
  const serie = serieMensalPatrimonio(12);
  if (serie.some(p => p.y > 0)) html += '<div class="card"><div class="h2"><i class="fa-solid fa-chart-line" aria-hidden="true"></i> Evolução do patrimônio</div>'
    + svgLinha(serie, { fmt: v => 'R$' + fmtNum(v/1000,1) + 'k', cor:'var(--acc)' }) + '</div>';
  // ativos
  html += ativos.filter(a => a.ativo !== false).map(a => {
    const s = saldoAtualAtivo(a.id);
    const rent = rentabilidadeAtivo(a.id);
    const aportado = sum(movsAtivo(a.id).filter(m => m.tipo === 'aporte').map(m => m.valor));
    const velho = s && diffDias(s.data, hoje()) >= 60;
    return '<div class="card"><div class="card-h"><div style="flex:1"><div class="h2" style="margin:0">'+esc(a.nome)+'</div>'
      + '<div class="tiny muted">'+classeLabel(a.classe)+(a.instituicao?' · '+esc(a.instituicao):'')+'</div></div>'
      + '<div class="center"><div style="font-weight:800;font-size:16px">'+(s?fmtBRL(s.saldo):'—')+'</div>'
      + '<div class="tiny '+(velho?'warn':'muted')+'">'+(s ? (velho?'<i class="fa-solid fa-alarm-clock" aria-hidden="true"></i> ':'')+'saldo de '+fmtData(s.data) : 'sem saldo ainda')+'</div></div>'
      + '<button class="iconbtn" data-act="ativo-edit" data-id="'+a.id+'"><i class="fa-solid fa-pen" aria-hidden="true"></i></button></div>'
      + (velho ? '<div class="banner warn tiny" style="margin:2px 0 10px">Este ativo está há '+diffDias(s.data, hoje())+' dias sem atualização de saldo — que tal atualizar?</div>' : '')
      + '<div class="row wrap tiny muted" style="margin-bottom:10px"><span>aportado: <b>'+fmtBRL(aportado)+'</b></span>'
      + (rent != null ? '<span>· rentabilidade: <b class="'+(rent>=0?'ok':'err')+'">'+(rent>=0?'+':'')+fmtNum(rent*100,1)+'%</b></span>' : '') + '</div>'
      + '<div class="row wrap"><button class="btn small primary" data-act="saldo-atualizar" data-id="'+a.id+'"><i class="fa-solid fa-sack-dollar" aria-hidden="true"></i> Atualizar saldo</button>'
      + '<button class="btn small" data-act="qa-aporte"><i class="fa-solid fa-plus" aria-hidden="true"></i> aporte</button></div></div>';
  }).join('') || '<div class="card"><div class="empty"><span class="em"><i class="fa-solid fa-chart-line" aria-hidden="true"></i></span>Cadastre seus ativos (CDB, ações, FIIs, cripto…) e acompanhe o patrimônio crescer.</div></div>';
  // movimentos recentes
  const movs = ordenar(T('investimentos_movimentos'), m => m.data + (m.criado_em||''), true).slice(0, 20);
  if (movs.length) html += '<div class="card pad0"><div class="sec-head" style="padding:12px 14px 4px">Movimentos recentes</div><div class="list" style="padding:0 10px 8px">'
    + movs.map(m => { const a = byId('investimentos_ativos', m.ativo_id);
      return '<div class="item" style="cursor:default"><span>'+(m.tipo==='aporte'?'<i class="fa-solid fa-inbox" aria-hidden="true"></i>':'<i class="fa-solid fa-arrow-up-from-bracket" aria-hidden="true"></i>')+'</span><div class="grow">'
        + '<div class="ttl">'+(m.tipo==='aporte'?'Aporte':'Resgate')+' · '+esc(a?a.nome:'?')+'</div>'
        + '<div class="sub">'+fmtData(m.data)+(m.nota?' · '+esc(m.nota):'')+'</div></div>'
        + '<b class="'+(m.tipo==='aporte'?'acc':'warn')+'">'+fmtBRL(m.valor)+'</b>'
        + '<button class="iconbtn" data-act="mov-del" data-id="'+m.id+'"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'; }).join('') + '</div></div>';
  const inativos = ativos.filter(a => a.ativo === false);
  if (inativos.length) html += '<details class="help"><summary><i class="fa-solid fa-box" aria-hidden="true"></i> Ativos encerrados ('+inativos.length+')</summary><div class="row wrap" style="margin-top:8px">'
    + inativos.map(a => '<span class="chip" data-act="ativo-edit" data-id="'+a.id+'">'+esc(a.nome)+'</span>').join('') + '</div></details>';
  return html;
}
act('invest-meta-criar', () => { const fin = T('areas').find(a => norm(a.nome).trim() === 'financas');
  metaModal(null, { vinculo_tipo: 'patrimonio', unidade: 'R$', nome: 'Chegar a R$ ', area_id: fin ? fin.id : null }); });
act('mov-del', el => { const m = {...byId('investimentos_movimentos', el.dataset.id)}; dbDelete('investimentos_movimentos', el.dataset.id); render();
  toast('Movimento excluído.', {undo: () => { dbUpsert('investimentos_movimentos', m); render(); }}); });
const ativoFields = [
  {k:'nome', l:'Nome', req:1, foco:1, ph:'ex.: Tesouro Selic 2029'},
  {k:'classe', t:'sel', l:'Classe', meia:1, opts: CLASSES_ATIVO.map(([v,t]) => ({v,t}))},
  {k:'instituicao', l:'Instituição', meia:1, ph:'corretora/banco'},
  {k:'ativo', t:'chk', l:'Ativo (em carteira)', def:true}
];
act('ativo-add', () => editModal({ titulo:'Novo ativo', fields: ativoFields, vals:{ativo:true, classe:'renda_fixa'},
  onSave: v => { const a = dbUpsert('investimentos_ativos', v); render(); Actions['saldo-atualizar']({dataset:{id:a.id}}); } }));
act('ativo-edit', el => {
  const a = byId('investimentos_ativos', el.dataset.id);
  editModal({ titulo:'Editar ativo', fields: ativoFields, vals: a,
    onSave: v => { dbPatch('investimentos_ativos', a.id, v); render(); },
    onDelete: () => confirmBox('Excluir o ativo, seus movimentos e saldos? (encerrar mantém o histórico)', () => {
      movsAtivo(a.id).forEach(m => dbDelete('investimentos_movimentos', m.id));
      T('investimentos_saldos').filter(s => s.ativo_id === a.id).forEach(s => dbDelete('investimentos_saldos', s.id));
      dbDelete('investimentos_ativos', a.id); render();
    }, {perigo:1, sim:'Excluir tudo'}) });
});
act('saldo-atualizar', el => {
  const a = byId('investimentos_ativos', el.dataset.id); if (!a) return;
  const s = saldoAtualAtivo(a.id);
  modal('<div class="bx-h"><div class="h2"><i class="fa-solid fa-sack-dollar" aria-hidden="true"></i> Saldo de '+esc(a.nome)+'</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
    + (s ? '<p class="tiny muted" style="margin-top:0">Último: '+fmtBRL(s.saldo)+' em '+fmtData(s.data)+'</p>' : '')
    + '<div class="frow"><div class="field"><label>Saldo total hoje (R$) *</label><input class="input" id="sd-valor" inputmode="decimal" autofocus placeholder="0,00" style="font-size:20px;font-weight:700"></div>'
    + '<div class="field"><label>Data</label><input class="input" type="date" id="sd-data" value="'+hoje()+'"></div></div>'
    + '<div class="bx-foot"><button class="btn primary" data-act="saldo-salvar" data-id="'+a.id+'"><i class="fa-solid fa-check" aria-hidden="true"></i> Salvar snapshot</button></div>');
});
act('saldo-salvar', el => {
  const valor = parseValor($('#sd-valor').value);
  if (!(valor >= 0) || $('#sd-valor').value === '') { toast('Informe o saldo.'); return; }
  const data = $('#sd-data').value || hoje();
  const existente = T('investimentos_saldos').find(s => s.ativo_id === el.dataset.id && s.data === data);
  if (existente) dbPatch('investimentos_saldos', existente.id, { saldo: valor });
  else dbUpsert('investimentos_saldos', { ativo_id: el.dataset.id, data, saldo: valor });
  closeModal();
  toast('Patrimônio atualizado: ' + fmtBRL(patrimonioTotal()) + '');
  if (window.checkConquistas) checkConquistas('investimento');
  render();
});
/* ════════════════ ETAPA 15 — REVISÃO SEMANAL GUIADA ════════════════ */
/* A tela é a de fechamento-semana.js; os quatro passos daqui ficaram sem rota. metricasSemana continua em uso. */
const semanaEmRevisao = () => MetasCalc.semanaRevisada(spHoje()); // última semana (dom–sáb) cujo sábado já chegou
/* dia das prioridades: a segunda-feira depois do sábado `fim`; se ela já passou, hoje (não nasce atrasada) */
function diaDasPrioridades(fim) { const seg = addDias(fim, 2), h = spHoje(); return seg < h ? h : seg; }
function revisaoPendente() {
  const { fim } = semanaEmRevisao();
  return !T('revisoes').some(r => r.tipo === 'semanal' && r.periodo_fim === fim);
}
HojeExtras.alertas.push(() => fsAvisosHTML()); // fechamento da semana e revisão do trimestre (fechamento-semana.js)

function metricasSemana(ini, fim) {
  const noPeriodo = d => d >= ini && d <= fim;
  const tarefas = T('tarefas').filter(t => t.concluida && t.concluida_em && noPeriodo(fsDia(t.concluida_em))).length; // dia em São Paulo, não em UTC
  let habPoss = 0, habFeitos = 0;
  for (const h of habitosAtivos()) {
    if (h.tipo === 'semanal') { habPoss += h.freq_semanal || 1;
      habFeitos += Math.min(T('habito_registros').filter(r => r.habito_id === h.id && noPeriodo(r.data) && Number(r.valor) > 0).length, h.freq_semanal || 1); }
    else for (let d = ini; d <= fim; d = addDias(d, 1)) if (diaAtivo(h, d)) { habPoss++; if (diaFeito(h, d)) habFeitos++; }
  }
  const log = escritaLog();
  let palavras = 0; for (let d = ini; d <= fim; d = addDias(d, 1)) palavras += log[d] || 0;
  const energias = T('dias').filter(d => noPeriodo(d.data) && d.energia).map(d => d.energia);
  const ym = mesDe(fim);
  return {
    tarefas, habitos_pct: habPoss ? Math.round(habFeitos / habPoss * 100) : null,
    treinos: T('treino_sessoes').filter(s => noPeriodo(s.data)).length,
    km: Math.round(sum(T('corridas').filter(c => noPeriodo(c.data)).map(c => c.distancia_km)) * 10) / 10,
    paginas: sum(T('leitura_registros').filter(r => noPeriodo(r.data)).map(r => r.paginas)),
    palavras,
    gasto_semana: sum(T('lancamentos_financeiros').filter(l => l.tipo === 'saida' && l.pago && noPeriodo(l.data)).map(l => l.valor)),
    gasto_mes: sum(lancDoMes(ym).filter(l => l.tipo === 'saida' && l.pago).map(l => l.valor)),
    orcamento_mes: sum(T('categorias_financeiras').filter(c => c.tipo === 'saida').map(c => c.orcamento_mensal || 0)),
    aportes_mes: aportadoNoMes(ym),
    energia_media: energias.length ? Math.round(sum(energias) / energias.length * 10) / 10 : null,
    foco_min: sum(T('blocos').filter(b => b.foco && b.tempo_real_min && noPeriodo(dISO(new Date(b.inicio)))).map(b => b.tempo_real_min))
  };
}
function metricasCardsHTML(mx) {
  const kpi = (l, v, d) => '<div class="kpi"><div class="l">'+l+'</div><div class="v" style="font-size:19px">'+v+'</div>'+(d?'<div class="d muted tiny">'+d+'</div>':'')+'</div>';
  return '<div class="grid4" style="margin-bottom:4px">'
    + kpi('✅ tarefas', mx.tarefas) + kpi('🔁 rotinas', mx.habitos_pct != null ? mx.habitos_pct + '%' : '—')
    + kpi('🏋️ treinos', mx.treinos) + kpi('🏃 km', fmtNum(mx.km,1))
    + kpi('📖 páginas', mx.paginas) + kpi('✍️ palavras', fmtNum(mx.palavras))
    + kpi('🎯 foco', fmtMin(mx.foco_min)) + kpi('⚡ energia média', mx.energia_media != null ? mx.energia_media + '/5' : '—')
    + kpi('💸 gasto no mês', fmtBRL(mx.gasto_mes), mx.orcamento_mes ? Math.round(mx.gasto_mes / mx.orcamento_mes * 100) + '% do orçamento' : 'sem orçamento')
    + kpi('<i class="fa-solid fa-chart-line" aria-hidden="true"></i> aportes no mês', fmtBRL(mx.aportes_mes), 'fora do consumo') + '</div>';
}
reg('revisao', {
  titulo: 'Revisão semanal',
  render: (params) => {
    if (params[0] === 'historico') return revisaoHistoricoHTML();
    const { ini, fim } = semanaEmRevisao();
    const feita = T('revisoes').find(r => r.tipo === 'semanal' && r.periodo_fim === fim);
    const passo = window._revPasso || 1;
    let html = '<div class="row" style="margin-bottom:8px"><div class="h1" style="flex:1"><i class="fa-solid fa-compass" aria-hidden="true"></i> Revisão semanal</div>'
      + '<button class="btn small" data-act="nav" data-r="revisao/historico">Histórico</button></div>'
      + '<p class="muted small" style="margin:0 0 12px">Semana de '+fmtDataCurta(ini)+' a '+fmtDataCurta(fim)+(feita?' · <span class="ok">já concluída <i class="fa-solid fa-check" aria-hidden="true"></i></span> (refazer substitui)':'')+'</p>'
      + '<div class="steps-dots" style="justify-content:flex-start">'+[1,2,3,4].map(i => '<i class="'+(i===passo?'on':'')+'"></i>').join('')+'</div>';
    const mx = metricasSemana(ini, fim);
    if (passo === 1) {
      html += '<div class="card"><div class="h2">1/4 · O retrospecto — números prontos</div>'+metricasCardsHTML(mx)+'</div>'
        + '<button class="btn primary big" data-act="rev-prox">Continuar <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button>';
    } else if (passo === 2) {
      const streaks = habitosAtivos().map(h => ({ h, s: habitoStreak(h) })).filter(x => x.s.atual > 0).sort((a, b) => b.s.atual - a.s.atual).slice(0, 5);
      const emRisco = T('metas').filter(metaAtiva).map(m => ({ m, p: metaProgresso(m) })).filter(x => x.p.status === 'risco' || x.p.status === 'vencida');
      html += '<div class="card"><div class="h2">2/4 · Streaks vivos <i class="fa-solid fa-fire" aria-hidden="true"></i></div>'
        + (streaks.length ? '<div class="row wrap">'+streaks.map(x => '<span class="chip">'+habIcone(x.h)+' '+esc(x.h.nome)+' <b>'+x.s.atual+(x.h.tipo==='semanal'?'sem':'d')+'</b></span>').join('')+'</div>'
          : '<span class="muted small">Nenhum streak ativo — recomeçar também é constância.</span>') + '</div>'
        + '<div class="card"><div class="h2">Metas pedindo atenção <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i></div>'
        + (emRisco.length ? emRisco.map(x => metaCardHTML(x.m)).join('') : '<span class="muted small">Nenhuma meta em risco. <i class="fa-solid fa-hands-clapping" aria-hidden="true"></i></span>') + '</div>'
        + '<button class="btn primary big" data-act="rev-prox">Continuar <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button>';
    } else if (passo === 3) {
      const r = window._revResp || {};
      html += '<div class="card"><div class="h2">3/4 · Três perguntas</div>'
        + '<div class="field"><label>O que funcionou esta semana?</label><textarea class="textarea" id="rev-q1" rows="2">'+esc(r.q1||'')+'</textarea></div>'
        + '<div class="field"><label>O que travou ou drenou energia?</label><textarea class="textarea" id="rev-q2" rows="2">'+esc(r.q2||'')+'</textarea></div>'
        + '<div class="field"><label>O que aprendeu / quer lembrar?</label><textarea class="textarea" id="rev-q3" rows="2">'+esc(r.q3||'')+'</textarea></div>'
        + '<div class="field"><label>As 3 prioridades da próxima semana (viram tarefas P1 reais)</label>'
        + [0,1,2].map(i => '<input class="input" id="rev-p'+i+'" value="'+esc((r.prioridades||[])[i]||'')+'" placeholder="prioridade '+(i+1)+'" style="margin-bottom:6px">').join('') + '</div></div>'
        + '<button class="btn primary big" data-act="rev-prox">Continuar <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button>';
    } else {
      html += '<div class="card"><div class="h2">4/4 · Planejar a semana</div>'
        + '<p class="muted small">Suas prioridades virarão tarefas P1 '+(diaDasPrioridades(fim) === addDias(fim, 2) ? 'na segunda-feira' : 'de hoje')+' ('+fmtDataCurta(diaDasPrioridades(fim))+').</p>'
        + '<button class="btn primary big" data-act="rev-concluir"><i class="fa-solid fa-check" aria-hidden="true"></i> Concluir revisão</button></div>';
    }
    return html;
  }
});
act('rev-prox', () => {
  if ((window._revPasso || 1) === 3) {
    window._revResp = { q1: $('#rev-q1').value.trim(), q2: $('#rev-q2').value.trim(), q3: $('#rev-q3').value.trim(),
      prioridades: [0,1,2].map(i => $('#rev-p'+i).value.trim()).filter(Boolean) };
  }
  window._revPasso = (window._revPasso || 1) + 1;
  render();
});
act('rev-concluir', () => {
  const { ini, fim } = semanaEmRevisao();
  const resp = window._revResp || {};
  const mx = metricasSemana(ini, fim); // métricas congeladas (regra 11)
  const anterior = T('revisoes').find(r => r.tipo === 'semanal' && r.periodo_fim === fim);
  if (anterior) dbDelete('revisoes', anterior.id);
  dbUpsert('revisoes', { tipo:'semanal', periodo_inicio: ini, periodo_fim: fim, metricas: mx, respostas: resp });
  const dia = diaDasPrioridades(fim), nPri = (resp.prioridades || []).length;
  (resp.prioridades || []).forEach((p, i) => dbUpsert('tarefas', { titulo: p, prioridade: 1, vencimento: dia,
    origem: 'revisao_semanal', ordem: i, subtarefas: [], etiquetas: [], comentarios: [], links: [],
    abandonada: false, concluida: false }));
  window._revPasso = 1; window._revResp = null;
  nav('hoje');
  toast(' Semana fechada! ' + (nPri ? nPri + (nPri === 1 ? ' prioridade virou tarefa P1 de ' : ' prioridades viraram tarefas P1 de ') + (dia === addDias(fim, 2) ? 'segunda' : 'hoje') + ' (' + fmtDataCurta(dia) + ').' : 'Boa semana!'), {ms:5500});
  if (window.checkConquistas) checkConquistas('revisao');
});
function revisaoHistoricoHTML() {
  const rs = ordenar(T('revisoes').filter(r => r.tipo === 'semanal'), r => r.periodo_fim, true);
  return '<div class="row" style="margin-bottom:10px"><div class="h1" style="flex:1"><i class="fa-solid fa-compass" aria-hidden="true"></i> Revisões anteriores</div>'
    + '<button class="btn small" data-act="nav" data-r="revisao"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i> Voltar</button></div>'
    + '<div class="card pad0"><div class="list" style="padding:4px 10px">'
    + (rs.map(r => '<div class="item" data-act="rev-abrir" data-id="'+r.id+'"><span><i class="fa-solid fa-compass" aria-hidden="true"></i></span><div class="grow">'
      + '<div class="ttl">'+fmtDataCurta(r.periodo_inicio)+' – '+fmtDataCurta(r.periodo_fim)+'</div>'
      + '<div class="sub">'+(r.metricas?('<i class="fa-solid fa-circle-check" aria-hidden="true"></i>'+r.metricas.tarefas+' · <i class="fa-solid fa-dumbbell" aria-hidden="true"></i>'+r.metricas.treinos+' · <i class="fa-solid fa-person-running" aria-hidden="true"></i>'+fmtNum(r.metricas.km,1)+'km · <i class="fa-solid fa-pen-nib" aria-hidden="true"></i>'+fmtNum(r.metricas.palavras)):'')+'</div></div></div>').join('')
    || '<div class="empty"><span class="em"><i class="fa-solid fa-compass" aria-hidden="true"></i></span>Nenhuma revisão concluída ainda.</div>') + '</div></div>';
}
act('rev-abrir', el => {
  const r = byId('revisoes', el.dataset.id); if (!r) return;
  const resp = r.respostas || {};
  modal('<div class="bx-h"><div class="h2"><i class="fa-solid fa-compass" aria-hidden="true"></i> '+fmtDataCurta(r.periodo_inicio)+' – '+fmtDataCurta(r.periodo_fim)+'</div><button class="iconbtn" data-act="m-close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>'
    + (r.metricas ? metricasCardsHTML(r.metricas) : '')
    + (resp.q1 ? '<div class="field"><label>Funcionou</label><p class="small" style="margin:2px 0">'+esc(resp.q1)+'</p></div>' : '')
    + (resp.q2 ? '<div class="field"><label>Travou</label><p class="small" style="margin:2px 0">'+esc(resp.q2)+'</p></div>' : '')
    + (resp.q3 ? '<div class="field"><label>Aprendi</label><p class="small" style="margin:2px 0">'+esc(resp.q3)+'</p></div>' : '')
    + ((resp.prioridades||[]).length ? '<div class="field"><label>Prioridades</label><div class="row wrap">'+resp.prioridades.map(p => '<span class="chip mini">'+esc(p)+'</span>').join('')+'</div></div>' : ''),
    { wide:true });
});
/* ============ ETAPA 16: Dashboard Geral + Conquistas ============ */
/* ============ ETAPA 16: Dashboard Geral + Conquistas ============ */
function kpiHTML(l, v, d) {
  return '<div class="kpi"><div class="l">'+l+'</div><div class="v">'+v+'</div>'+(d?'<div class="d muted tiny">'+d+'</div>':'')+'</div>';
}
reg('dashboard', {
  titulo: 'Dashboard',
  render() {
    const h0 = hoje(), ini7 = addDias(h0, -6), ym = mesDe(h0);
    const mx = metricasSemana(ini7, h0); // mesmas métricas congeladas da revisão (últimos 7 dias)
    const pendHoje = T('tarefas').filter(t => !t.concluida && !t.abandonada && t.vencimento === h0).length;
    const feitasHoje = T('tarefas').filter(t => t.concluida && (t.concluida_em||'').slice(0,10) === h0).length;
    const rm = resumoMes(ym);
    const pat = patrimonioTotal();
    // melhor streak entre hábitos ativos
    let melhor = null;
    for (const h of habitosAtivos()) { const s = habitoStreak(h); if (s.atual > 0 && (!melhor || s.atual > melhor.atual)) melhor = { atual: s.atual, h }; }
    // metas
    const metasAtivas = T('metas').filter(metaAtiva);
    const metasBatidas = T('metas').filter(metaBatida).length;
    const metasRisco = metasAtivas.filter(m => { const st = metaProgresso(m).status; return st === 'risco' || st === 'vencida'; });
    // tarefas concluídas por dia — 14 dias
    const barras = [];
    for (let i = 13; i >= 0; i--) {
      const d = addDias(h0, -i);
      barras.push({ x: (i % 2 === 0) ? d.slice(8) : '', y: T('tarefas').filter(t => t.concluida && (t.concluida_em||'').slice(0,10) === d).length });
    }
    // heatmap geral de hábitos (12 semanas): % dos hábitos diários cumpridos no dia
    const porDia = {};
    const hsDiarios = habitosAtivos().filter(h => h.tipo !== 'semanal');
    if (hsDiarios.length) for (let d = addDias(h0, -83); d <= h0; d = addDias(d, 1)) {
      let poss = 0, fei = 0;
      for (const h of hsDiarios) if (diaAtivo(h, d)) { poss++; if (diaFeito(h, d)) fei++; }
      if (poss) porDia[d] = fei / poss;
    }
    const serieP = serieMensalPatrimonio(12);
    const topMetas = metasAtivas.map(m => ({ m, p: metaProgresso(m) })).sort((a, b) => b.p.pct - a.p.pct).slice(0, 3);
    checkConquistas('dashboard');

    return '<div class="row" style="margin-bottom:10px"><div class="h1" style="flex:1"><i class="fa-solid fa-chart-column" aria-hidden="true"></i> Dashboard</div>'
      + '<button class="btn small" data-act="nav" data-r="retro"><i class="fa-solid fa-cloud-sun" aria-hidden="true"></i> Retrospectiva</button></div>'
      + '<div class="grid4" style="margin-bottom:14px">'
      + kpiHTML('<i class="fa-solid fa-circle-check" aria-hidden="true"></i> tarefas hoje', feitasHoje + '<span class="muted" style="font-size:14px"> feitas</span>', pendHoje ? pendHoje + ' pendentes' : 'dia limpo')
      + kpiHTML('🔁 rotinas (7d)', mx.habitos_pct != null ? mx.habitos_pct + '%' : '—', melhor ? '🔥 melhor streak: ' + melhor.atual + (melhor.h.tipo === 'semanal' ? ' sem' : ' dias') : '')
      + kpiHTML('🎯 foco (7d)', fmtMin(mx.foco_min), mx.energia_media != null ? '⚡ energia ' + mx.energia_media + '/5' : '')
      + kpiHTML('🏋️ treinos (7d)', mx.treinos, '🏃 ' + fmtNum(mx.km, 1) + ' km')
      + kpiHTML('📖 páginas (7d)', fmtNum(mx.paginas), '✍️ ' + fmtNum(mx.palavras) + ' palavras')
      + kpiHTML('💸 gasto no mês', fmtBRL(rm.saidas), rm.entradas ? 'saldo ' + fmtBRL(rm.saldo) : 'sem entradas no mês')
      + kpiHTML('📈 investido no mês', fmtBRL(rm.investido), 'fora do consumo')
      + kpiHTML('🏦 patrimônio', fmtBRL(pat), metasAtivas.length ? metasBatidas + ' metas batidas' : '')
      + '</div>'
      + '<div class="grid2">'
      + '<div class="card"><div class="h3" style="margin-bottom:6px"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> Tarefas concluídas — 14 dias</div>' + svgBarras(barras, { h:150 }) + '</div>'
      + '<div class="card"><div class="h3" style="margin-bottom:6px"><i class="fa-solid fa-building-columns" aria-hidden="true"></i> Patrimônio — 12 meses</div>'
        + (serieP.some(p => p.y > 0) ? svgLinha(serieP, { h:150, fmt: v => fmtBRL(v) }) : '<div class="empty small">registre saldos em Finanças <i class="fa-solid fa-arrow-right" aria-hidden="true"></i> Investimentos</div>') + '</div>'
      + '</div>'
      + (hsDiarios.length ? '<div class="card"><div class="h3" style="margin-bottom:6px"><i class="fa-solid fa-repeat" aria-hidden="true"></i> Constância das rotinas — 12 semanas</div>'
        + heatmapHTML(porDia, 84, v => v >= 1 ? 4 : v >= 0.75 ? 3 : v >= 0.4 ? 2 : v > 0 ? 1 : 0) + '</div>' : '')
      + (topMetas.length ? '<div class="card"><div class="card-h"><div class="h2"><i class="fa-solid fa-bullseye" aria-hidden="true"></i> Metas em destaque</div>'
        + '<button class="btn small" data-act="nav" data-r="metas">ver todas <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button></div>'
        + topMetas.map(x => '<div class="row" style="margin-bottom:8px"><span class="small grow" style="font-weight:600">' + esc(x.m.nome) + '</span>'
          + '<div class="bar" style="width:130px"><i style="width:' + (x.p.semDados ? 0 : Math.round(x.p.pct * 100)) + '%"></i></div>'
          + '<b class="small" style="width:42px;text-align:right">' + (x.p.semDados ? '—' : Math.round(x.p.pct * 100) + '%') + '</b></div>').join('')
        + (metasRisco.length ? '<div class="banner warn tiny" style="margin-top:6px"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> ' + metasRisco.length + ' meta' + (metasRisco.length > 1 ? 's' : '') + ' em risco ou vencida' + (metasRisco.length > 1 ? 's' : '') + '</div>' : '')
        + '</div>' : '')
      + '<div class="card"><div class="card-h"><div class="h2"><i class="fa-solid fa-trophy" aria-hidden="true"></i> Conquistas</div>'
      + '<button class="btn small" data-act="nav" data-r="conquistas">ver todas <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button></div>'
      + conquistasResumoHTML() + '</div>';
  }
});

/* ---- Conquistas (salvas na tabela `conquistas` → sincronizam entre dispositivos) ---- */
const CONQUISTAS_DEF = [
  { id:'primeira_tarefa', icon:'✅', nome:'Primeiro check', desc:'Conclua sua primeira tarefa.',
    check: () => T('tarefas').some(t => t.concluida) },
  { id:'tarefas_100', icon:'💯', nome:'Centenário', desc:'Conclua 100 tarefas.',
    check: () => T('tarefas').filter(t => t.concluida).length >= 100 },
  { id:'streak_7', icon:'🔥', nome:'Em chamas', desc:'Streak de 7 em alguma rotina.',
    check: () => habitosAtivos().some(h => habitoStreak(h).atual >= 7) },
  { id:'streak_30', icon:'🌟', nome:'Mês sólido', desc:'Streak de 30 em alguma rotina.',
    check: () => habitosAtivos().some(h => habitoStreak(h).atual >= 30) },
  { id:'treino_1', icon:'🏋️', nome:'Primeiro treino', desc:'Registre seu primeiro treino.',
    check: () => T('treino_sessoes').length > 0 },
  { id:'treino_10', icon:'💪', nome:'Consistente', desc:'10 treinos registrados.',
    check: () => T('treino_sessoes').length >= 10 },
  { id:'corrida_50km', icon:'🏃', nome:'Rodou 50', desc:'Acumule 50 km de corrida.',
    check: () => sum(T('corridas').map(c => c.distancia_km)) >= 50 },
  { id:'corrida_200km', icon:'🚀', nome:'Maratonista de base', desc:'Acumule 200 km de corrida.',
    check: () => sum(T('corridas').map(c => c.distancia_km)) >= 200 },
  { id:'livro_1', icon:'📚', nome:'Primeira página virada', desc:'Conclua seu primeiro livro.',
    check: () => T('livros').some(l => l.status === 'concluido') },
  { id:'livro_5', icon:'🦉', nome:'Leitor de verdade', desc:'Conclua 5 livros.',
    check: () => T('livros').filter(l => l.status === 'concluido').length >= 5 },
  { id:'palavras_1k', icon:'✍️', nome:'Escritor', desc:'Escreva 1.000 palavras.',
    check: () => sum(Object.values(escritaLog())) >= 1000 },
  { id:'palavras_10k', icon:'📜', nome:'Ensaísta', desc:'Escreva 10.000 palavras.',
    check: () => sum(Object.values(escritaLog())) >= 10000 },
  { id:'foco_10h', icon:'🎯', nome:'Profundo', desc:'10 horas de foco registradas.',
    check: () => sum(T('blocos').filter(b => b.foco).map(b => b.tempo_real_min || 0)) >= 600 },
  { id:'revisao_1', icon:'🧭', nome:'Piloto', desc:'Conclua sua primeira revisão semanal.',
    check: () => T('revisoes').some(r => r.tipo === 'semanal') },
  { id:'revisao_4', icon:'🔭', nome:'Disciplinado', desc:'4 revisões semanais concluídas.',
    check: () => T('revisoes').filter(r => r.tipo === 'semanal').length >= 4 },
  { id:'aporte_1', icon:'📈', nome:'Investidor', desc:'Registre seu primeiro aporte.',
    check: () => T('investimentos_movimentos').some(m => m.tipo === 'aporte') },
  { id:'patrimonio_100k', icon:'💰', nome:'Seis dígitos', desc:'Patrimônio acima de R$ 100 mil.',
    check: () => patrimonioTotal() >= 100000 },
  { id:'meta_batida', icon:'🏆', nome:'Alvo no centro', desc:'Bata uma meta.',
    check: () => T('metas').some(metaBatida) }
];
function conquistasMapa() { const m = {}; for (const c of T('conquistas')) m[c.codigo] = c.desbloqueada_em || true; return m; }
function checkConquistas(origem) {
  // migra conquistas antigas guardadas só no navegador (versões anteriores)
  try {
    const old = JSON.parse(localStorage.getItem('lcos_conquistas') || 'null');
    if (old) { for (const k of Object.keys(old)) if (!byId('conquistas', k)) dbUpsert('conquistas', { codigo:k, desbloqueada_em: old[k] || nowISO() });
      localStorage.removeItem('lcos_conquistas'); }
  } catch (_) {}
  const tem = conquistasMapa();
  const novas = [];
  for (const c of CONQUISTAS_DEF) {
    if (tem[c.id]) continue;
    try { if (c.check()) { dbUpsert('conquistas', { codigo: c.id, desbloqueada_em: nowISO() }); novas.push(c); } } catch (_) {}
  }
  if (novas.length === 1) toast('<i class="fa-solid fa-trophy" aria-hidden="true"></i> Conquista desbloqueada: <b>' + esc(novas[0].nome) + '</b>!', { ms: 5000 });
  else if (novas.length > 1) toast(' ' + novas.length + ' conquistas desbloqueadas! Veja no Dashboard.', { ms: 5000 });
}
window.checkConquistas = checkConquistas;
BootHooks.push(() => { if (FLAGS.onboarded) { try { checkConquistas('boot'); } catch (_) {} } });
function conquistasResumoHTML() {
  const tem = conquistasMapa();
  const ok = CONQUISTAS_DEF.filter(c => tem[c.id]).length;
  return '<div class="row wrap" style="gap:8px;margin-bottom:8px">'
    + CONQUISTAS_DEF.map(c => '<span title="' + esc(c.nome) + ' — ' + esc(c.desc) + '" style="font-size:23px;' + (tem[c.id] ? '' : 'opacity:.22;filter:grayscale(1)') + '">' + c.icon + '</span>').join('')
    + '</div><div class="small muted">' + ok + ' de ' + CONQUISTAS_DEF.length + ' desbloqueadas</div>';
}
reg('conquistas', {
  titulo: 'Conquistas',
  render() {
    checkConquistas('tela');
    const tem = conquistasMapa();
    return '<div class="row" style="margin-bottom:12px"><div class="h1" style="flex:1"><i class="fa-solid fa-trophy" aria-hidden="true"></i> Conquistas</div>'
      + '<button class="btn small" data-act="nav" data-r="dashboard"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i> Dashboard</button></div>'
      + '<div class="card pad0"><div class="list" style="padding:4px 10px">'
      + CONQUISTAS_DEF.map(c => {
        const q = tem[c.id];
        return '<div class="item" style="cursor:default;' + (q ? '' : 'opacity:.45') + '">'
          + '<span style="font-size:26px;' + (q ? '' : 'filter:grayscale(1)') + '">' + c.icon + '</span>'
          + '<div class="grow"><div class="ttl">' + esc(c.nome) + (q ? ' <span class="badge ok"><i class="fa-solid fa-check" aria-hidden="true"></i></span>' : '') + '</div>'
          + '<div class="sub">' + esc(c.desc) + (q && typeof q === 'string' ? ' · ' + fmtDataCurta(q.slice(0,10)) : '') + '</div></div></div>';
      }).join('') + '</div></div>';
  }
});

/* lembrete na Hoje: entrar com o Google quando a sincronização estiver pausada.
   Só acusa falta de login DEPOIS de a sessão ter sido verificada (state.ready) —
   a tela é desenhada antes de o Supabase responder, e sem essa checagem o aviso
   aparecia mesmo com sessão válida, pedindo login a cada abertura do app. */
HojeExtras.alertas.push(() => {
  if (!CFG.url || !CFG.key) return '';
  const auth = window.LifeOSAuth && window.LifeOSAuth.state;
  if (!auth || !auth.ready || auth.user) return '';
  return avisoHTML('warn', 'data-act="auth-login"', 'key', 'Sincronização pausada — toque para entrar com o Google e salvar tudo na nuvem');
});

/* ============ ETAPA 17: Retrospectiva Anual ============ */
reg('retro', {
  titulo: 'Retrospectiva',
  render(params) {
    const anoAtual = anoDe(hoje());
    const ano = Number(params[0]) || anoAtual;
    const ini = ano + '-01-01', fim = ano + '-12-31';
    const noAno = d => d && d >= ini && d <= fim;

    const tarefas = T('tarefas').filter(t => t.concluida && noAno((t.concluida_em||'').slice(0,10))).length;
    const diasComHabito = new Set(T('habito_registros').filter(r => noAno(r.data) && Number(r.valor) > 0).map(r => r.data)).size;
    const corridasAno = T('corridas').filter(c => noAno(c.data));
    const km = sum(corridasAno.map(c => c.distancia_km));
    const treinos = T('treino_sessoes').filter(s => noAno(s.data)).length;
    const livros = T('livros').filter(l => l.status === 'concluido' && noAno(l.fim)).length;
    const paginas = sum(T('leitura_registros').filter(r => noAno(r.data)).map(r => r.paginas));
    const log = escritaLog();
    const palavras = sum(Object.keys(log).filter(noAno).map(d => log[d]));
    const focoMin = sum(T('blocos').filter(b => b.foco && b.inicio && noAno(dISO(new Date(b.inicio)))).map(b => b.tempo_real_min || 0));
    const revisoes = T('revisoes').filter(r => r.tipo === 'semanal' && noAno(r.periodo_fim)).length;
    const metasBatidas = T('metas').filter(m => (m.ano === ano || (m.prazo && anoDe(m.prazo) === ano)) && metaBatida(m)).length;
    const lancsAno = T('lancamentos_financeiros').filter(l => l.pago && noAno(l.data));
    const entradas = sum(lancsAno.filter(l => l.tipo === 'entrada').map(l => l.valor));
    const saidas = sum(lancsAno.filter(l => l.tipo === 'saida').map(l => l.valor));
    const aportes = sum(T('investimentos_movimentos').filter(m => m.tipo === 'aporte' && noAno(m.data)).map(m => m.valor));
    const pat = patrimonioTotal();

    const kmMes = MESES_C.map((nome, i) => ({ x: nome, y: Math.round(sum(corridasAno.filter(c => Number(c.data.slice(5,7)) === i + 1).map(c => c.distancia_km)) * 10) / 10 }));

    return '<div class="row" style="margin-bottom:12px">'
      + '<button class="btn small" data-act="nav" data-r="retro/' + (ano - 1) + '"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i></button>'
      + '<div class="h1" style="flex:1;text-align:center"><i class="fa-solid fa-cloud-sun" aria-hidden="true"></i> Retrospectiva ' + ano + '</div>'
      + (ano < anoAtual ? '<button class="btn small" data-act="nav" data-r="retro/' + (ano + 1) + '"><i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button>' : '<span style="width:34px"></span>') + '</div>'
      + (ano === anoAtual && hoje().slice(5,7) !== '12' ? '<div class="banner acc tiny" style="margin-bottom:10px">O ano ainda está rolando — estes números crescem até dezembro. <i class="fa-solid fa-face-smile-wink" aria-hidden="true"></i></div>' : '')
      + '<div class="grid4" style="margin-bottom:14px">'
      + kpiHTML('✅ tarefas concluídas', fmtNum(tarefas), '')
      + kpiHTML('🔁 dias com rotinas', fmtNum(diasComHabito), 'de ' + (ano === anoAtual ? diffDias(ini, hoje()) + 1 : 365))
      + kpiHTML('🏃 km corridos', fmtNum(km, 1), corridasAno.length + ' corridas')
      + kpiHTML('🏋️ treinos', fmtNum(treinos), '')
      + kpiHTML('📚 livros concluídos', fmtNum(livros), fmtNum(paginas) + ' páginas')
      + kpiHTML('✍️ palavras escritas', fmtNum(palavras), '')
      + kpiHTML('🎯 foco', fmtMin(focoMin), '')
      + kpiHTML('🧭 revisões semanais', fmtNum(revisoes), metasBatidas ? metasBatidas + ' metas batidas' : '')
      + '</div>'
      + (km > 0 ? '<div class="card"><div class="h3" style="margin-bottom:6px"><i class="fa-solid fa-person-running" aria-hidden="true"></i> Km por mês</div>' + svgBarras(kmMes, { h:150, vals:false }) + '</div>' : '')
      + '<div class="grid4" style="margin-bottom:14px">'
      + kpiHTML('💵 entradas', fmtBRL(entradas), '')
      + kpiHTML('💸 saídas', fmtBRL(saidas), '')
      + kpiHTML('📈 investido', fmtBRL(aportes), 'fora do consumo')
      + kpiHTML('🏦 patrimônio atual', fmtBRL(pat), '')
      + '</div>'
      + '<div class="row"><button class="btn primary" data-act="retro-compartilhar" data-ano="' + ano + '"><i class="fa-solid fa-arrow-up-from-bracket" aria-hidden="true"></i> Compartilhar resumo</button></div>';
  }
});
act('retro-compartilhar', el => {
  const ano = Number(el.dataset.ano) || anoDe(hoje());
  const ini = ano + '-01-01', fim = ano + '-12-31';
  const noAno = d => d && d >= ini && d <= fim;
  const tarefas = T('tarefas').filter(t => t.concluida && noAno((t.concluida_em||'').slice(0,10))).length;
  const km = sum(T('corridas').filter(c => noAno(c.data)).map(c => c.distancia_km));
  const treinos = T('treino_sessoes').filter(s => noAno(s.data)).length;
  const livros = T('livros').filter(l => l.status === 'concluido' && noAno(l.fim)).length;
  const log = escritaLog();
  const palavras = sum(Object.keys(log).filter(noAno).map(d => log[d]));
  const texto = '🌅 Meu ' + ano + ' no Life OS\n\n'
    + '✅ ' + fmtNum(tarefas) + ' tarefas concluídas\n'
    + '🏃 ' + fmtNum(km, 1) + ' km corridos\n'
    + '🏋️ ' + fmtNum(treinos) + ' treinos\n'
    + '📚 ' + fmtNum(livros) + ' livros\n'
    + '✍️ ' + fmtNum(palavras) + ' palavras escritas';
  if (navigator.share) navigator.share({ title: 'Life OS ' + ano, text: texto }).catch(() => {});
  else copiarTexto(texto, '📋 Resumo copiado — cole onde quiser!');
});
/* ==FIM_ETAPAS== */

/* ============ BOOT ============ */
function runBootHooks() {
  BootHooks.forEach(fn => { try { fn(); } catch (e) { console.error(e); } });
}
function boot() {
  render();
  const authReady = window.LifeOSAuth && typeof window.LifeOSAuth.initAuth === 'function'
    ? window.LifeOSAuth.initAuth().catch(e => console.error('Falha ao inicializar autenticação:', e))
    : Promise.resolve();
  authReady.finally(runBootHooks);
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

/* Scripts com defer rodam com readyState 'interactive' e ANTES do DOMContentLoaded:
   só inicia imediatamente se a página já terminou de carregar, para que as telas
   registradas nos scripts seguintes (telas-*.js) existam no primeiro render. */
if (document.readyState !== 'complete') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
