'use strict';
/* ============ TELA: BACKLOG ============
   Critério: prioridade 4, sem vencimento, não concluída, não abandonada.
   Duas seções: Ideias (etiqueta Ideia) e Para fazer ou ler. Mais recentes primeiro.
   Etiqueta reavaliar:AAAA-MM-DD = silenciado até a data. Só leitura. */
const grupoBacklogDe = t => { const fr = frenteDe(t); return fr ? fr.nome : (areaNome(t.area_id) || 'Sem área'); };
function bkTarefas() { return T('tarefas').filter(ehBacklog); }
function bkSecaoHTML(chave, titulo, lista) {
  if (!lista.length) return '';
  const porArea = new Map();
  for (const t of lista) {
    const fr = frenteDe(t), aid = t.area_id || (fr && fr.area_id) || '';
    if (!porArea.has(aid)) porArea.set(aid, new Map());
    const m = porArea.get(aid), fk = fr ? fr.id : '';
    if (!m.has(fk)) m.set(fk, []);
    m.get(fk).push(t);
  }
  let corpo = '';
  const areasOrd = ordenar([...porArea.keys()], id => { const a = areaDe(id); return a ? (a.ordem || 0) : 999; });
  for (const aid of areasOrd) {
    const a = areaDe(aid), frs = porArea.get(aid);
    let sub = '';
    for (const fk of ordenar([...frs.keys()], k => { const p = byId('projetos', k); return p ? norm(p.nome) : '~'; })) {
      const fr = byId('projetos', fk);
      const itens = ordenar(frs.get(fk), t => (silenciadoAte(t) ? '1' : '0') + String(9e15 - new Date(t.criado_em || 0).getTime()));
      sub += grupoHTML('b-' + chave + aid + fk, fr ? esc(fr.nome) : 'Sem frente', itens.length, itens.map(t => linhaTarefa(t, { semFrente: true, links: true, semPrio: true })).join(''), { sub: true });
    }
    const n = [...frs.values()].reduce((s, l) => s + l.length, 0);
    corpo += grupoHTML('b-' + chave + aid, a ? esc(a.nome) : 'Sem área', n, sub, { cor: a ? a.cor : null });
  }
  return '<section class="bk-sec"><h2 class="bk-h">' + titulo + '<span>' + lista.length + '</span></h2>' + corpo + '</section>';
}
function bkCorpoHTML() {
  if (TelaEstado.carregando && !T('tarefas').length) return esqueletoHTML(8);
  const f = FILTROS.backlog || (FILTROS.backlog = { g: '' });
  let ts = bkTarefas();
  if (f.g) ts = ts.filter(t => grupoBacklogDe(t) === f.g);
  if (!ts.length) return vazioHTML('Backlog vazio.', 'Nada guardado para depois.');
  const ideias = ts.filter(ehIdeia), resto = ts.filter(t => !ehIdeia(t));
  return bkSecaoHTML('i', 'Ideias', ideias) + bkSecaoHTML('r', 'Para fazer ou ler', resto);
}
function bkChips() {
  const f = FILTROS.backlog || (FILTROS.backlog = { g: '' });
  const cont = {};
  for (const t of bkTarefas()) { const g = grupoBacklogDe(t); cont[g] = (cont[g] || 0) + 1; }
  const prefer = ['Tipolis', 'Urbitá', 'Mente'];
  const nomes = Object.keys(cont).sort((a, b) => { const ia = prefer.indexOf(a), ib = prefer.indexOf(b); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || norm(a).localeCompare(norm(b)); });
  const total = bkTarefas().length;
  return '<div class="chips-r" role="group" aria-label="Filtrar por frente"><button class="chip' + (!f.g ? ' sel' : '') + '" data-act="bk-g" data-g="">Tudo <span class="c">' + total + '</span></button>'
    + nomes.map(n => '<button class="chip' + (f.g === n ? ' sel' : '') + '" data-act="bk-g" data-g="' + esc(n) + '">' + esc(n) + ' <span class="c">' + cont[n] + '</span></button>').join('') + '</div>';
}
act('bk-g', el => { (FILTROS.backlog || (FILTROS.backlog = {})).g = el.dataset.g; render({ manterScroll: true, semFade: true }); });
reg('backlog', {
  titulo: 'Backlog',
  render: () => {
    garantirCarga();
    const n = bkTarefas().length;
    return '<div class="pg">' + cabecalhoTela('Backlog', n + (n === 1 ? ' item guardado' : ' itens guardados')) + bkChips()
      + '<div class="lst bk">' + bkCorpoHTML() + '</div></div>';
  }
});
