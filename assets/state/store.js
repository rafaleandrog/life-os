'use strict';
/* ============ ESTADO GLOBAL / MODELO DE DADOS ============ */
/* ════════════════ ETAPA 2 — DADOS: Supabase REST + offline + onboarding + Saúde ════════════════ */

/* ---- Modelo de dados (espelho da seção 5; chave primária por tabela) ---- */
const TABLES = {
  areas:'id', projetos:'id', secoes:'id', etiquetas:'id', tarefas:'id', filtros:'id',
  habitos:'id', habito_registros:'id', blocos:'id', rotina_modelos:'id',
  dias:'data', objetivos:'id', metas:'id', meta_registros:'id',
  categorias_financeiras:'id', contas_financeiras:'id', lancamentos_financeiros:'id',
  investimentos_ativos:'id', investimentos_movimentos:'id', investimentos_saldos:'id',
  treino_planilhas:'id', treino_exercicios:'id', treino_sessoes:'id', treino_registros:'id',
  corridas:'id', corpo_registros:'id',
  livros:'id', artigos:'id', leitura_notas:'id', leitura_registros:'id',
  textos:'id', revisoes:'id', conquistas:'codigo', configuracoes:'chave', feedback:'id', nutricao_perfil:'id', alimentos:'id', nutricao_registros:'id', nutricao_dia:'data', nutricao_refeicoes:'id',
  eventos:'id', entrada:'id'   // espelho do calendário e fila da triagem — SÓ LEITURA no app (quem escreve é o Duet)
};
/* Tabelas que o app apenas lê: nunca entram na fila de escrita, no fullPush nem no SQL de setup. */
const SOMENTE_LEITURA = new Set(['eventos','entrada']);
/* etiquetas faz upsert pela PK (id) — não depende do índice único (user_id,nome),
   que pode não existir se havia duplicatas. A unicidade por nome é garantida no
   cliente (reaproveita etiqueta existente). */
const ON_CONFLICT = { habito_registros:'habito_id,data', investimentos_saldos:'ativo_id,data',
  dias:'user_id,data', configuracoes:'user_id,chave', conquistas:'user_id,codigo', nutricao_dia:'user_id,data' };

/* ---- Ordem de dependência: PAIS antes de FILHOS (evita violar FK no flush) ---- */
const TABLE_ORDER = [
  // raízes (sem dependências) primeiro
  'areas','etiquetas','filtros','categorias_financeiras','contas_financeiras',
  'investimentos_ativos','treino_planilhas','artigos','rotina_modelos',
  'corridas','corpo_registros','revisoes','conquistas','configuracoes','dias','feedback','nutricao_perfil','alimentos','nutricao_registros','nutricao_dia','nutricao_refeicoes','eventos','entrada',
  // dependem de uma raiz
  // metas antes de projetos/habitos: os dois apontam para meta_id
  'objetivos','metas','projetos','habitos','livros','textos',
  // dependem de nível 2
  'secoes','habito_registros','meta_registros','lancamentos_financeiros',
  'investimentos_movimentos','investimentos_saldos','treino_exercicios','treino_sessoes',
  'leitura_notas','leitura_registros',
  // dependem de nível 3
  'tarefas','treino_registros',
  // dependem de nível 4
  'blocos'
];
const tableRank = t => { const i = TABLE_ORDER.indexOf(t); return i < 0 ? 500 : i; };

/* ---- Chaves estrangeiras: tabela → [[campo, tabela_pai, obrigatorio]] ----
   obrigatorio=true  → linha não existe sem o pai; se o pai sumiu, a linha é descartada.
   obrigatorio=false → vínculo opcional; se o pai sumiu, o campo vira null (não quebra a FK). */
const FK_REFS = {
  projetos:[['area_id','areas',true],['pai_id','projetos',false],['meta_id','metas',false]],
  secoes:[['projeto_id','projetos',true]],
  tarefas:[['area_id','areas',false],['projeto_id','projetos',false],['secao_id','secoes',false],['meta_id','metas',false]],
  habitos:[['area_id','areas',false],['meta_id','metas',false]],
  habito_registros:[['habito_id','habitos',true]],
  blocos:[['area_id','areas',false],['projeto_id','projetos',false],['tarefa_id','tarefas',false]],
  objetivos:[['area_id','areas',false]],
  metas:[['area_id','areas',false],['objetivo_id','objetivos',false]],
  meta_registros:[['meta_id','metas',true]],
  lancamentos_financeiros:[['categoria_id','categorias_financeiras',false],['conta_id','contas_financeiras',false]],
  investimentos_movimentos:[['ativo_id','investimentos_ativos',true]],
  investimentos_saldos:[['ativo_id','investimentos_ativos',true]],
  treino_exercicios:[['planilha_id','treino_planilhas',true]],
  treino_sessoes:[['planilha_id','treino_planilhas',false]],
  treino_registros:[['sessao_id','treino_sessoes',true],['exercicio_id','treino_exercicios',false]],
  livros:[['area_id','areas',false]],
  leitura_notas:[['livro_id','livros',false],['artigo_id','artigos',false]],
  leitura_registros:[['livro_id','livros',true]],
  textos:[['area_id','areas',false]]
};

/* ---- Colunas EXATAS de cada tabela no Supabase (espelho do schema SQL) ----
   Usado para normalizar cada registro antes do envio: mesmo conjunto de chaves
   para todos (evita o 400 "All object keys must match") e sem campos extras
   (evita 400 "column ... does not exist"). user_id é acrescentado no flush. */
const COLS = {
  areas:['id','nome','cor','icone','ordem','criado_em'],
  projetos:['id','area_id','nome','icone','status','prazo','criado_em','tipo','pai_id','meta_id'],
  secoes:['id','projeto_id','nome','ordem'],
  etiquetas:['id','nome','cor'],
  tarefas:['id','titulo','descricao','area_id','projeto_id','secao_id','vencimento','hora','prioridade','estimativa_min','recorrencia','subtarefas','etiquetas','comentarios','links','ordem','origem','abandonada','concluida','concluida_em','criado_em','bloco_id','tipo_acao','urgencia','responder_a','meta_id','versao_minima','formato'],
  filtros:['id','nome','criterios','ordem'],
  habitos:['id','nome','icone','area_id','tipo','meta_quantidade','unidade','freq_semanal','dias_ativos','tolerancia_streak','fonte_auto','ativo','criado_em','meta_id','hora','duracao_min','versao_minima'],
  habito_registros:['id','habito_id','data','valor'],
  blocos:['id','titulo','area_id','projeto_id','tarefa_id','inicio','fim','tempo_real_min','foco','template','ordem','projetos_incluidos'],
  rotina_modelos:['id','nome','guiada','blocos'],
  dias:['data','energia','humor','nota','planejado','encerrado','missao_tipo','missao_id','missao_resultado','missao_motivo'],
  objetivos:['id','area_id','nome','ano','status','ordem','criado_em'],
  metas:['id','nome','area_id','valor_alvo','valor_atual','unidade','direcao','prazo','ano','vinculo_tipo','vinculo_id','fator_conversao','concluida','criado_em','objetivo_id','valor_inicial','tipo','status','trimestres_chave','mentor'],
  meta_registros:['id','meta_id','data','valor','nota'],
  categorias_financeiras:['id','nome','tipo','cor','orcamento_mensal'],
  contas_financeiras:['id','nome','tipo'],
  lancamentos_financeiros:['id','tipo','valor','data','categoria_id','conta_id','descricao','pago','recorrencia','criado_em'],
  investimentos_ativos:['id','nome','classe','instituicao','ativo','criado_em'],
  investimentos_movimentos:['id','ativo_id','tipo','valor','data','nota','criado_em'],
  investimentos_saldos:['id','ativo_id','data','saldo'],
  treino_planilhas:['id','nome','ordem','ativo','criado_em'],
  treino_exercicios:['id','planilha_id','nome','grupo_muscular','series_alvo','observacao','ordem'],
  treino_sessoes:['id','planilha_id','data','nota','criado_em'],
  treino_registros:['id','sessao_id','exercicio_id','exercicio_nome','carga_max','series_feitas','observacao'],
  corridas:['id','data','distancia_km','tempo_seg','percepcao','tipo','nota','criado_em'],
  corpo_registros:['id','data','peso_kg','medidas'],
  livros:['id','titulo','autor','status','paginas_total','pagina_atual','inicio','fim','avaliacao','resenha','area_id','criado_em'],
  artigos:['id','titulo','url','fonte','status','conteudo_cache','criado_em'],
  leitura_notas:['id','livro_id','artigo_id','tipo','conteudo','pagina','tags','proxima_revisao','intervalo_dias','arquivada','criado_em'],
  leitura_registros:['id','livro_id','data','paginas'],
  textos:['id','titulo','conteudo','status','tags','area_id','palavras','criado_em','atualizado_em'],
  revisoes:['id','tipo','periodo_inicio','periodo_fim','metricas','respostas','criado_em'],
  conquistas:['codigo','desbloqueada_em'],
  configuracoes:['chave','valor'],
  feedback:['id','titulo','tipo','assunto','problema','solucao','status','criado_em','implementado_em','commit_ref'],
  nutricao_perfil:['id','meta_cal','meta_prot','meta_carb','meta_gord','sexo','idade','altura','peso','objetivo','meta_peso_semana','nivel_atividade'],
  alimentos:['id','nome','base','cal','prot','carb','gord','gramas_unidade','favorito','categoria','criado_em'],
  nutricao_registros:['id','data','alimento_id','nome','qtd','unidade','cal','prot','carb','gord','criado_em'],
  nutricao_dia:['data','chk_prot','chk_agua','chk_treino','chk_cal'],
  nutricao_refeicoes:['id','nome','tipo','horario','favorito','itens','criado_em'],
  eventos:['id','fonte','conta','calendario','evento_ref','titulo','inicio','fim','dia_inteiro','local','link','status','area_id','projeto_id','atualizado_em'],
  entrada:['id','texto','origem','canal','remetente','recebido_em','conta_origem','ref_externa','status_triagem','motivo','resultado','tarefa_id','processado_em','criado_em']
};

/* ---- Estado local (offline-first, regra 12) ---- */
const LSK = { data:'lifeos.dados', queue:'lifeos.fila', cfg:'lifeos.supabase', flags:'lifeos.flags', dead:'lifeos.fila_erros', vistos:'lifeos.vistos' };
const appSupabaseConfig = () => window.LifeOSSupabase ? { url: window.LifeOSSupabase.url, key: window.LifeOSSupabase.anonKey } : {};
function tabelasVazias(){ return Object.fromEntries(Object.keys(TABLES).map(t => [t, []])); }
const S = { data: tabelasVazias(), queue: [], deadQueue: [], flushing: false, sincronizando: false,
  syncErr: null, syncPausado: false, retry: 0, retryTimer: null, lastPull: null,
  vistos: { uid: null, t: {} } };   // ids confirmados na nuvem no último pull (detecta exclusão remota)
let CFG = {};
let FLAGS = {};
function loadLocal() {
  try { CFG = JSON.parse(localStorage.getItem(LSK.cfg) || '{}'); } catch(_) { CFG = {}; }
  CFG = { ...CFG, ...appSupabaseConfig() };
  if (CFG.url && CFG.key) saveCfg();
  try { FLAGS = JSON.parse(localStorage.getItem(LSK.flags) || '{}'); } catch(_) { FLAGS = {}; }
  try {
    const d = JSON.parse(localStorage.getItem(LSK.data) || 'null');
    if (d) for (const t of Object.keys(TABLES)) S.data[t] = Array.isArray(d[t]) ? d[t] : [];
  } catch(_) {}
  dedupPorId(); // consolida qualquer id repetido herdado de cache corrompido
  try { S.queue = JSON.parse(localStorage.getItem(LSK.queue) || '[]'); } catch(_) { S.queue = []; }
  try { S.deadQueue = JSON.parse(localStorage.getItem(LSK.dead) || '[]'); } catch(_) { S.deadQueue = []; }
  // fila gravada pela versão anterior: dias e metas iam por linha inteira, e os vazios apagariam o que há na nuvem. Uma vez só
  if (!FLAGS.filaPorColuna) {
    for (const it of [...S.queue, ...S.deadQueue]) if (it.op === 'up' && it.rows && POR_COLUNA.has(it.t)) it.rows = it.rows.map(r => Object.fromEntries(Object.entries(r).filter(([, v]) => v !== null)));
    FLAGS.filaPorColuna = 1; saveFlags(); saveQueue(); saveDead();
  }
  try { const v = JSON.parse(localStorage.getItem(LSK.vistos) || 'null'); if (v && v.t) S.vistos = v; } catch(_) {}
}
/* Deduplicação defensiva: nunca manter dois registros com a MESMA chave primária
   no cache local (realimentaria o loop). Mantém a última ocorrência. */
function dedupPorId() {
  for (const t of Object.keys(TABLES)) {
    const arr = S.data[t]; if (!Array.isArray(arr) || arr.length < 2) continue;
    const pk = TABLES[t], vistos = new Map();
    for (const r of arr) { const k = r[pk]; if (k != null) vistos.set(k, r); }
    if (vistos.size !== arr.length) S.data[t] = Array.from(vistos.values());
  }
}
const saveLocal = debounce(() => { try { localStorage.setItem(LSK.data, JSON.stringify(S.data)); } catch(e) { toast('Atenção: armazenamento local cheio.', {icone:'<i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>'}); } }, 250);
const saveQueue = () => { try { localStorage.setItem(LSK.queue, JSON.stringify(S.queue)); } catch(_) {} };
const saveVistos = () => { try { localStorage.setItem(LSK.vistos, JSON.stringify(S.vistos)); } catch(_) {} };
const saveDead = () => { try { localStorage.setItem(LSK.dead, JSON.stringify(S.deadQueue)); } catch(_) {} };
const saveFlags = () => localStorage.setItem(LSK.flags, JSON.stringify(FLAGS));
const saveCfg = () => localStorage.setItem(LSK.cfg, JSON.stringify(CFG));

/* ---- API local de dados ---- */
const T = t => S.data[t] || [];
const byId = (t, id) => T(t).find(r => r[TABLES[t]] === id);
const ordenar = (arr, fn, desc) => [...arr].sort((a, b) => { const x = fn(a), y = fn(b); return (x<y?-1:x>y?1:0) * (desc?-1:1); });
/* Tabelas em que cada coluna é lançada num momento e talvez num aparelho (metas: o nome aqui, a virada do trimestre lá; dias: energia de manhã no celular, missão no
   computador). Delas vai para a fila só o que mudou: a linha inteira levaria o valor velho das outras colunas e
   apagaria o que outro aparelho lançou. No banco, o upsert só mexe nas colunas enviadas; na criação, as que faltam
   ficam com o padrão. */
const POR_COLUNA = new Set(['dias', 'metas']);
const GRUPOS_COLUNA = [c => c.startsWith('missao_'), c => c === 'status' || c === 'concluida']; // vão sempre juntas
const colunasMudadas = (t, antes, row) => { const pk = TABLES[t], v = x => x === undefined ? null : x, out = { [pk]: row[pk] };
  for (const c of COLS[t]) if (c !== pk && (antes ? JSON.stringify(v(antes[c])) !== JSON.stringify(v(row[c])) : row[c] !== undefined)) out[c] = v(row[c]);
  // a resposta de uma missão não pode cair em outra, escolhida em outro aparelho; nem a situação da meta desmentir concluida
  for (const g of GRUPOS_COLUNA) { const cs = COLS[t].filter(g); if (cs.some(c => c in out)) for (const c of cs) out[c] = v(row[c]); }
  return out; };
function enviarMudanca(t, antes, row) {
  if (!POR_COLUNA.has(t)) { enqueue('up', t, [row]); return; }
  const m = colunasMudadas(t, antes, row);
  if (!antes && t === 'metas') for (const c of COLS[t]) if (!(c in m)) m[c] = null; // criação ou volta: linha completa (nome e alvo são obrigatórios)
  if (!antes || Object.keys(m).length > 1) enqueue('up', t, [m]);
}
function dbUpsert(t, row) {
  const pk = TABLES[t];
  if (row[pk] === undefined || row[pk] === null) row[pk] = pk === 'id' ? uid() : row[pk];
  if (!row.criado_em && ['areas','projetos','tarefas','habitos','lancamentos_financeiros','investimentos_ativos','investimentos_movimentos','treino_planilhas','treino_sessoes','corridas','livros','artigos','leitura_notas','textos','revisoes','metas','objetivos','feedback','alimentos','nutricao_registros','nutricao_refeicoes'].includes(t)) row.criado_em = nowISO();
  const arr = T(t);
  const i = arr.findIndex(r => r[pk] === row[pk]), antes = i < 0 ? null : arr[i];
  if (i < 0) arr.push(row); else arr[i] = row;
  enviarMudanca(t, antes === row ? null : antes, row);
  saveLocal();
  if (window.aoMudarDado) aoMudarDado(t, antes, row); // missão do dia (missao.js)
  return row;
}
function dbPatch(t, id, patch) {
  const row = byId(t, id);
  if (!row) return null;
  const antes = { ...row };
  Object.assign(row, patch);
  enviarMudanca(t, antes, row);
  saveLocal();
  if (window.aoMudarDado) aoMudarDado(t, antes, row);
  return row;
}
function dbDelete(t, id, se) { // se: só apaga na nuvem se ela ainda estiver igual (ver reabrirTarefa)
  const pk = TABLES[t];
  const arr = T(t);
  const i = arr.findIndex(r => r[pk] === id);
  if (i < 0) return null;
  const [row] = arr.splice(i, 1);
  enqueue('del', t, id, se);
  saveLocal();
  if (window.aoMudarDado) aoMudarDado(t, row, null);
  return row;
}
/* configurações sincronizadas (tabela configuracoes) */
const getCfg = (chave, def) => { const r = byId('configuracoes', chave); return r && r.valor !== undefined && r.valor !== null ? r.valor : def; };
const setCfg = (chave, valor) => dbUpsert('configuracoes', { chave, valor });
