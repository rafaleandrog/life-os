/* Font Awesome em tudo: troca emojis/glifos Unicode por <i class="fa-solid fa-..."> depois de cada renderização.
   Cobre texto vindo de dados (ícone de área, hábito, projeto) que o código não controla.
   Em <option>, placeholder, title e aria-label não cabe HTML: o glifo é removido. */
(function () {
  const MAPA = {"🏗": "helmet-safety", "🌆": "city", "🍴": "utensils", "💲": "dollar-sign", "🚗": "car", "✈": "plane", "🎵": "music", "🎬": "film", "🎮": "gamepad", "🧾": "receipt", "👨": "user", "👩": "user", "👥": "users", "🤝": "handshake", "📱": "mobile-screen", "💻": "laptop", "🖥": "desktop", "📷": "camera", "🎓": "graduation-cap", "⚽": "futbol", "🛏": "bed", "🧳": "suitcase", "🏖": "umbrella-beach", "🎁": "gift", "🐶": "dog", "🐱": "cat", "🌳": "tree", "💊": "pills", "🏥": "hospital", "🛍": "bag-shopping", "📢": "bullhorn", "🔔": "bell", "🔧": "wrench", "🏢": "building", "🏭": "industry", "🧪": "flask", "🎨": "palette", "🍺": "beer-mug-empty", "🍕": "pizza-slice", "🛡": "shield-halved", "📺": "tv", "🎧": "headphones", "🗺": "map", "📍": "location-dot", "🌎": "earth-americas", "🌍": "earth-americas", "⚓": "anchor", "⌛": "hourglass-half", "⏳": "hourglass-half", "✈️": "plane", "✓": "check", "✔": "check", "☑": "square-check", "✕": "xmark", "❌": "xmark", "✅": "circle-check", "→": "arrow-right", "←": "arrow-left", "↑": "arrow-up", "↓": "arrow-down", "↗": "arrow-up-right-from-square", "↘": "arrow-down", "⇄": "right-left", "🎯": "bullseye", "🔁": "repeat", "⚠": "triangle-exclamation", "🏋": "dumbbell", "🏃": "person-running", "📋": "clipboard-list", "💸": "money-bill-transfer", "✍": "pen-nib", "🧭": "compass", "📈": "chart-line", "⚡": "bolt", "📖": "book-open", "💡": "lightbulb", "📥": "inbox", "🏆": "trophy", "☀": "sun", "💵": "money-bill", "⏰": "alarm-clock", "📚": "book", "🗑": "trash", "✏": "pen", "🎉": "champagne-glasses", "📅": "calendar", "🔥": "fire", "📁": "folder", "⏳": "hourglass-half", "🏷": "tag", "🔗": "link", "🕊": "dove", "📦": "box", "⏱": "stopwatch", "🏦": "building-columns", "💰": "sack-dollar", "●": "circle", "➕": "plus", "⭐": "star", "★": "star", "☆": "star", "📤": "arrow-up-from-bracket", "🍅": "apple-whole", "🔐": "lock", "🌐": "globe", "🔒": "lock", "⬇": "download", "🔍": "magnifying-glass", "🔎": "magnifying-glass", "📆": "calendar-days", "🌤": "cloud-sun", "🍎": "apple-whole", "🛒": "cart-shopping", "🍽": "utensils", "🍱": "bowl-rice", "📏": "ruler", "✨": "wand-magic-sparkles", "📌": "thumbtack", "💾": "floppy-disk", "🐛": "bug", "🐞": "bug", "▶": "play", "☕": "mug-hot", "📊": "chart-column", "⚖": "scale-balanced", "📰": "newspaper", "🔄": "rotate", "☁": "cloud", "💼": "briefcase", "🩺": "stethoscope", "⬆": "upload", "🧱": "cubes", "🌙": "moon", "🥗": "bowl-food", "❝": "quote-left", "📝": "note-sticky", "🥧": "pie-chart", "🔴": "circle", "🟡": "circle", "🚧": "triangle-exclamation", "🌅": "cloud-sun", "🏠": "house", "🧘": "spa", "⌫": "delete-left", "⚙": "gear", "👤": "user", "🛠": "screwdriver-wrench", "📭": "inbox", "📄": "file-lines", "➖": "minus", "🌱": "seedling", "🏁": "flag-checkered", "🗓": "calendar-days", "👏": "hands-clapping", "💪": "dumbbell", "😐": "face-meh", "🙂": "face-smile", "📕": "book", "▫": "square", "▲": "caret-up", "🔮": "wand-magic-sparkles", "💳": "credit-card", "▾": "caret-down", "▸": "caret-right", "🏛": "landmark", "📲": "mobile-screen", "💧": "droplet", "🎛": "sliders", "🗂": "folder-open", "🔓": "lock-open", "💬": "comment", "🚩": "flag", "📞": "phone", "🧠": "brain", "🧹": "broom", "❤": "heart", "▼": "caret-down", "◼": "square", "🪫": "battery-quarter", "😴": "bed", "😞": "face-frown", "😕": "face-frown-open", "😄": "face-laugh", "🥩": "drumstick-bite", "🍚": "bowl-rice", "🥦": "carrot", "⬜": "square", "🍛": "bowl-rice", "🔢": "hashtag", "👁": "eye", "📑": "file-lines", "✋": "hand", "🤷": "circle-question", "💯": "award", "🌟": "star", "🚀": "rocket", "🦉": "feather", "📜": "scroll", "🔭": "binoculars", "🔑": "key", "😉": "face-smile-wink", "👋": "hand", "☰": "bars"};
  const chaves = Object.keys(MAPA).sort((a, b) => b.length - a.length);
  const RE = new RegExp('(' + chaves.map(c => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + '|(?=\\p{Extended_Pictographic})[\u2190-\u2bff\u{1F000}-\u{1FFFF}])', 'gu');
  const RE_VS = /[\ufe0f\u{1F3FB}-\u{1F3FF}\u200d]/gu;
  const RE_PICT = /\p{Extended_Pictographic}/u;
  const SEM_HTML = new Set(['OPTION', 'TITLE', 'TEXTAREA', 'SCRIPT', 'STYLE', 'NOSCRIPT']);
  const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
  let trabalhando = false;
  function iconeEl(nome) {
    const i = document.createElement('i');
    i.className = 'fa-solid fa-' + nome; i.setAttribute('aria-hidden', 'true'); return i;
  }
  function trocarTexto(no) {
    const t = no.nodeValue.replace(RE_VS, ''); RE.lastIndex = 0;
    if (!RE.test(t)) { if (t !== no.nodeValue) no.nodeValue = t; return; }
    const pai = no.parentNode; if (!pai) return;
    if (SEM_HTML.has(pai.nodeName) || pai.isContentEditable) { no.nodeValue = t.replace(RE, '').replace(RE_VS, '').replace(/^\s+/, ''); return; }
    const frag = document.createDocumentFragment(); let ult = 0, m; RE.lastIndex = 0;
    while ((m = RE.exec(t))) {
      if (m.index > ult) frag.appendChild(document.createTextNode(t.slice(ult, m.index)));
      const nome = MAPA[m[1]] || 'circle';
      if (nome) frag.appendChild(iconeEl(nome));
      ult = m.index + m[0].length;
      if (nome && t[ult] !== ' ' && ult < t.length && /[\wÀ-ú]/.test(t[ult])) frag.appendChild(document.createTextNode(' '));
    }
    if (ult < t.length) frag.appendChild(document.createTextNode(t.slice(ult)));
    pai.replaceChild(frag, no);
  }
  function varrer(raiz) {
    if (!raiz || trabalhando) return; trabalhando = true;
    try {
      if (raiz.nodeType === 3) trocarTexto(raiz);
      else if (raiz.nodeType === 1) {
        const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, { acceptNode: n => (n.nodeValue && /[^\x00-\u2018]/.test(n.nodeValue)) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT });
        const nos = []; while (w.nextNode()) nos.push(w.currentNode);
        nos.forEach(trocarTexto);
        const els = [raiz].concat(Array.from(raiz.querySelectorAll('[placeholder],[title],[aria-label],[alt]')));
        els.forEach(el => ATTRS.forEach(a => { const v = el.getAttribute && el.getAttribute(a); if (v) { RE.lastIndex = 0; if (RE.test(v) || v.indexOf('\ufe0f') >= 0) el.setAttribute(a, v.replace(RE, '').replace(RE_VS, '').trim()); } }));
      }
    } finally { trabalhando = false; }
  }
  window.faVarrer = varrer;
  function iniciar() {
    varrer(document.body);
    new MutationObserver(muts => {
      if (trabalhando) return;
      for (const m of muts) m.addedNodes.forEach(n => { if (n.nodeType === 1 || n.nodeType === 3) varrer(n); });
    }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
