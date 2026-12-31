# Life OS — instruções para o Claude

## Ícones
- **Nunca use emoji nem glifos Unicode (✓, ★, →, 📅…) na interface.** Use sempre Font Awesome, com o ícone antes do texto.
  Ex.: `<i class="fa-solid fa-calendar" aria-hidden="true"></i> Agenda`.
- Font Awesome Free (`@fortawesome/fontawesome-free` 7.x) está em `assets/vendor/fontawesome/` (local, para funcionar offline). Não misture com outro conjunto de ícones nem com SVG inline.
- Ícone que só decora leva `aria-hidden="true"`. Ícone que é o único conteúdo de um botão leva `aria-label` no botão.
- Nos campos que não aceitam HTML (`<option>`, `placeholder`, `title`) não use ícone: escreva só o texto.
- `assets/components/fa-icones.js` converte glifos que venham de dados salvos (ícone de área/hábito) em Font Awesome na hora de mostrar. Não depender disso em código novo: escreva `<i class="fa-solid fa-...">` direto.
- Em telas de tarefas use `ICO.nome` (em `telas-base.js`), que já devolve o `<i>` do Font Awesome.

## Celular (mobile-first)
- Alvo de toque mínimo 44×44px; campos de texto com `font-size:16px` (evita zoom no iOS); nada de rolagem horizontal na página (testar 360, 390 e 430px).
- Respeitar `env(safe-area-inset-*)`; usar `100dvh`, não `100vh`.

## Fluxo
- Não criar PR sem o usuário pedir. Desenvolver na branch indicada pela sessão. Responder em português do Brasil.

## Testes
- Sincronização: `NODE_PATH=$(npm root -g) node tests/sync.test.js` (servidor estático na porta 8765). Cobre exclusão remota, criado offline, quarentena, falha de rede e troca de conta.
- Interface: `NODE_PATH=$(npm root -g) node tests/ui.test.js` (servidor estático na porta 8765, dados de `tests/mock.js`). Cobre semana, chips, gaveta, Agenda por frente, fechamento do dia, Geral e Backlog.
- Recorrência (motor puro): `node tests/recorrencia.test.js`.
- Metas (cálculo puro): `node tests/metas.test.js`.
