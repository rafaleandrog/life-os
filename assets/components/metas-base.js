'use strict';
/* ============ METAS — funções comuns às telas (Metas, Principal, Revisão, Importar) ============
   O cálculo puro fica em assets/services/metas.js (MetasCalc); aqui só se junta dado e cálculo. */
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

/* ---- botão de adicionar: missão de hoje e avanço de meta ---- */
act('qa-missao', () => { closeModal(); Missao.escolher(); });
/* só metas de número que andam por registro: as automáticas e as de sim ou não não recebem valor */
const metasComRegistro = () => { const chave = new Set(metasChaveAgora().map(m => m.id));
  return ordenar(T('metas').filter(m => metaAtiva(m) && m.tipo !== 'sim_nao' && !mtVinculoAuto(m)), m => (chave.has(m.id) ? '0' : '1') + norm(m.nome)); };
act('qa-avanco', () => {
  closeModal(); const ms = metasComRegistro(), cab = '<div class="bx-h"><div class="h2">' + mtIco('bullseye') + ' Avanço de meta</div><button class="iconbtn" data-act="m-close" aria-label="Fechar">' + mtIco('xmark') + '</button></div>';
  if (ms.length === 1) { mtRegistroModal(ms[0]); return; }
  if (!ms.length) {
    modal(cab + '<p class="muted">' + (T('metas').some(metaAtiva) ? 'Nenhuma meta ativa recebe avanço à mão: as que existem se atualizam sozinhas ou são de sim ou não.' : 'Ainda não há meta ativa para receber avanço.') + '</p>'
      + '<div class="bx-foot qa-perg-pe"><button class="btn ghost" data-act="nav-close" data-r="metas">Ver Metas</button><button class="btn primary" data-act="qa-avanco-criar">' + mtIco('plus') + ' Criar meta</button></div>');
    return;
  }
  modal(cab + '<p class="muted">Qual meta avançou?</p><div class="qa-metas">' + ms.map(m => '<button type="button" class="btn" data-act="qa-avanco-meta" data-id="' + esc(m.id) + '">' + mtIco('bullseye') + '<span>' + esc(m.nome)
    + '<small>' + fmtNum(MetasCalc.atualManual(m, T('meta_registros')), 2) + ' de ' + fmtNum(m.valor_alvo, 2) + (m.unidade ? ' ' + esc(m.unidade) : '') + ' · ' + esc(metaDetalhe(m)) + '</small></span></button>').join('') + '</div>');
});
act('qa-avanco-meta', el => { const m = byId('metas', el.dataset.id); closeModal(); if (m) mtRegistroModal(m); });
act('qa-avanco-criar', () => { closeModal(); metaModal(null, {}); });
