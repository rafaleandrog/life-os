'use strict';
/* ============ TELA: PROJETOS ============
   Grade por frente (área › frente › projeto com fim › tarefa). Cada cartão: tarefas
   abertas, próximo vencimento e projetos com barra de progresso. A página do projeto
   lista os passos por `ordem`, com concluídos riscados, agendados com data/hora e o
   total de horas estimadas que faltam. Só leitura. */
function tarefasDaFrente(fid) {
  const filhos = new Set(T('projetos').filter(p => p.pai_id === fid).map(p => p.id));
  return T('tarefas').filter(t => !t.abandonada && (t.projeto_id === fid || filhos.has(t.projeto_id)));
}
function proximoVenc(lista) { return lista.filter(t => aberta(t) && t.vencimento).map(t => t.vencimento).sort()[0] || null; }
function iconeFrente(f) {
  const a = areaDe(f.area_id), cor = a ? a.cor : 'var(--txt3)';
  const custom = f.icone && f.icone !== '📁';
  return '<span class="fr-ic" style="--c:' + cor + '">' + (custom ? esc(f.icone) : ICO.projetos) + '</span>';
}
function cartaoFrente(f) {
  const ts = tarefasDaFrente(f.id), abertas = ts.filter(aberta), pv = proximoVenc(ts);
  const projs = ordenar(T('projetos').filter(p => p.pai_id === f.id && p.tipo === 'projeto' && p.status !== 'arquivado'), p => norm(p.nome));
  return '<article class="fr-card"><header class="fr-h" role="button" tabindex="0" data-act="pj-abrir" data-id="' + f.id + '">' + iconeFrente(f)
    + '<div class="fr-n"><h3>' + esc(f.nome) + '</h3><span>' + esc(areaNome(f.area_id)) + '</span></div></header>'
    + '<dl class="fr-m"><div><dt>Abertas</dt><dd>' + abertas.length + '</dd></div>'
    + '<div><dt>Próximo vencimento</dt><dd class="' + (pv && pv < spHoje() ? 'err' : '') + '">' + (pv ? relData(pv) : '—') + '</dd></div></dl>'
    + (projs.length ? '<ul class="fr-p">' + projs.map(p => { const pass = passosDoProjeto(p.id), fe = pass.filter(x => x.concluida).length;
        return '<li><button data-act="pj-abrir" data-id="' + p.id + '"><span class="fr-pn">' + esc(p.nome) + '</span>' + barraProgresso(fe, pass.length) + '</button></li>'; }).join('') + '</ul>'
      : '<div class="fr-sem">Sem projetos com fim</div>')
    + '</article>';
}
act('pj-abrir', el => nav('projetos/' + el.dataset.id));
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.fr-h[data-act]')) { e.preventDefault(); e.target.click(); } });
function gradeProjetosHTML() {
  if (TelaEstado.carregando && !T('projetos').length) return esqueletoHTML(5);
  const frentes = T('projetos').filter(p => p.tipo !== 'projeto' && p.status !== 'arquivado');
  if (!frentes.length) return vazioHTML('Nenhuma frente cadastrada.');
  const areas = ordenar(T('areas'), a => (norm(a.nome) === 'trabalho' ? -1 : a.ordem || 0));
  let html = '';
  for (const a of areas) {
    const fs = ordenar(frentes.filter(f => f.area_id === a.id), f => norm(f.nome)); if (!fs.length) continue;
    html += '<section class="fr-area"><h2 class="bk-h"><i class="grp-dot" style="background:' + a.cor + '"></i>' + esc(a.nome) + '<span>' + fs.length + '</span></h2><div class="fr-grid">' + fs.map(cartaoFrente).join('') + '</div></section>';
  }
  return html;
}
function paginaProjetoHTML(id) {
  const p = byId('projetos', id);
  if (!p) return '<div class="pg">' + cabecalhoTela('Projeto não encontrado') + vazioHTML('Esse projeto não existe mais.') + '<p><button class="btn" data-act="nav" data-r="projetos">Voltar para Projetos</button></p></div>';
  const ehFrente = p.tipo !== 'projeto', pai = p.pai_id ? byId('projetos', p.pai_id) : null;
  let passos = ehFrente ? ordenar(T('tarefas').filter(t => t.projeto_id === id && !t.abandonada), t => t.ordem || 0) : passosDoProjeto(id);
  const feitos = passos.filter(t => t.concluida), abertos = passos.filter(aberta);
  const restMin = abertos.reduce((s, t) => s + duracaoMin(t), 0), semEst = abertos.filter(t => !duracaoMin(t)).length;
  const subs = ehFrente ? T('projetos').filter(x => x.pai_id === id && x.tipo === 'projeto') : [];
  const linha = (t, i) => {
    const ag = t.vencimento ? '<span class="venc' + (t.vencimento < spHoje() && !t.concluida ? ' atras' : '') + '">' + fmtDM(t.vencimento) + (t.hora ? ' ' + fmtHora(t.hora) : '') + ' · ' + relData(t.vencimento) + '</span>' : '';
    return '<div class="tr pj-passo p' + prioDe(t) + (t.concluida ? ' feita' : '') + '" role="button" tabindex="0" data-act="tt-abrir" data-id="' + t.id + '"><span class="pj-n">' + (i + 1) + '</span>'
      + '<span class="anel' + (t.concluida ? ' ok' : '') + '"></span><div class="tr-m"><div class="tr-t">' + esc(t.titulo) + '</div>'
      + (t.responder_a ? '<div class="tr-c"><span class="para">para: ' + esc(t.responder_a) + '</span></div>' : '') + '</div>'
      + '<div class="tr-d">' + chipTipo(t) + ag + (duracaoMin(t) ? '<span class="dur">' + ICO.clock + fmtHoras(duracaoMin(t)) + '</span>' : '') + (temLink(t) ? '<span class="lk">' + ICO.link + '</span>' : '') + '</div></div>';
  };
  return '<div class="pg"><nav class="mig"><button class="btn ghost small" data-act="nav" data-r="projetos">' + ICO.chevL + 'Projetos</button>'
    + (pai ? '<span>/</span><button class="btn ghost small" data-act="pj-abrir" data-id="' + pai.id + '">' + esc(pai.nome) + '</button>' : '') + '</nav>'
    + cabecalhoTela(p.nome, esc(areaNome(p.area_id)) + (ehFrente ? ' · frente' : ' · projeto' + (p.prazo ? ' · prazo ' + fmtDM(p.prazo) : '')))
    + '<div class="pj-resumo"><div><dt>Progresso</dt><dd>' + barraProgresso(feitos.length, passos.length, { grande: true }) + '</dd></div>'
    + '<div><dt>Passos restantes</dt><dd>' + abertos.length + '</dd></div>'
    + '<div><dt>Horas estimadas restantes</dt><dd>' + fmtHoras(restMin) + (semEst ? '<small> · ' + semEst + ' sem estimativa</small>' : '') + '</dd></div></div>'
    + (subs.length ? '<h2 class="bk-h">Projetos<span>' + subs.length + '</span></h2><ul class="fr-p solo">' + subs.map(s => { const ps = passosDoProjeto(s.id); return '<li><button data-act="pj-abrir" data-id="' + s.id + '"><span class="fr-pn">' + esc(s.nome) + '</span>' + barraProgresso(ps.filter(x => x.concluida).length, ps.length) + '</button></li>'; }).join('') + '</ul>' : '')
    + '<h2 class="bk-h">' + (ehFrente ? 'Tarefas da frente' : 'Passos') + '<span>' + passos.length + '</span></h2>'
    + (passos.length ? '<div class="lst">' + passos.map(linha).join('') + '</div>' : vazioHTML('Nenhum passo ainda.')) + '</div>';
}
reg('projetos', {
  titulo: 'Projetos',
  render: (params) => {
    garantirCarga();
    if (params[0]) return paginaProjetoHTML(params[0]);
    const n = T('projetos').filter(p => p.tipo !== 'projeto').length;
    return '<div class="pg">' + cabecalhoTela('Projetos', n + (n === 1 ? ' frente' : ' frentes')) + gradeProjetosHTML() + '</div>';
  }
});
