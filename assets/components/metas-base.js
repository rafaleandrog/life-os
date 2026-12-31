'use strict';
/* ============ METAS — funções comuns às telas (Metas, Principal, Revisão, Importar) ============
   O cálculo puro fica em assets/services/metas.js (MetasCalc); aqui só se junta dado e cálculo. */
const projetoPorId = id => byId('projetos', id);
const metasChaveAgora = () => MetasCalc.metasChave(T('metas'), spHoje());
/* frase do ano e dos trimestres: configuracoes.temporadas = {"2027":{"frase":"","1":"","2":"","3":"","4":""}} */
function temporada(ano) { return { frase: '', 1: '', 2: '', 3: '', 4: '', ...((getCfg('temporadas', {}) || {})[ano] || {}) }; }
function salvarTemporada(ano, patch) { setCfg('temporadas', { ...(getCfg('temporadas', {}) || {}), [ano]: { ...temporada(ano), ...patch } }); }
/* dia (0 = domingo), hora e duração do fechamento da semana */
const fechamentoSemanaCfg = () => ({ dia: 0, hora: '18:00', min: 20, ...(getCfg('fechamento_semana', {}) || {}) });
/* áreas que recebem metas novas; sem configuração, Saúde, Finanças e Trabalho pelo nome */
function areasComMeta() {
  const cfg = getCfg('areas_com_meta', null);
  if (Array.isArray(cfg)) return cfg.filter(id => byId('areas', id));
  return T('areas').filter(a => ['saude', 'financas', 'trabalho'].includes(norm(a.nome).trim())).map(a => a.id);
}
/* esforço da meta na semana: {feitas, previstas, pct}; sem datas, a semana de hoje */
function esforcoMeta(metaId, ini, fim) {
  const a = ini || inicioSemana(spHoje());
  return MetasCalc.esforco({ metaId, ini: a, fim: fim || addDias(a, 6), tarefas: T('tarefas'), habitos: T('habitos'), registros: T('habito_registros'), projetoPorId });
}
