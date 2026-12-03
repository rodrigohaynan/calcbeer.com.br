import {
  computeEntry, rank, displayName, formatBRL, formatNumber, formatPercent,
  formatVolume, priceParts, shareText,
} from './calc.js';

const STORAGE_KEY = 'calcbeer:v2';
const MAX_ENTRIES = 12;

const $ = (sel, el = document) => el.querySelector(sel);
const list = $('#entryList');
const template = $('#entryTemplate');
const rankingBody = $('#rankingBody');
const addBtn = $('#addEntry');
const clearBtn = $('#clearAll');
const peek = $('#peek');

let uid = 0;
const newEntry = () => ({ id: `e${Date.now().toString(36)}${uid++}`, name: '', volume: '', units: '1', price: '' });

let state = load() ?? { entries: [newEntry(), newEntry()] };
let lastBestId = null;
let undoState = null;
let undoTimer = null;

/* ---------- Persistência (opcional, só neste aparelho) ---------- */

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!Array.isArray(data?.entries) || !data.entries.length) return null;
    data.entries = data.entries.slice(0, MAX_ENTRIES).map((e) => ({ ...newEntry(), ...e, id: newEntry().id }));
    return data;
  } catch { return null; }
}

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* modo privado etc. */ }
}

/* ---------- Lista de cervejas ---------- */

function renderEntries(focusId) {
  list.replaceChildren(...state.entries.map((entry, i) => buildEntry(entry, i)));
  refresh();
  if (focusId) {
    const li = list.querySelector(`[data-id="${focusId}"]`);
    li?.classList.add('is-new');
    li?.querySelector('input[name="name"]').focus({ preventScroll: true });
    li?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
}

function buildEntry(entry, i) {
  const li = template.content.firstElementChild.cloneNode(true);
  li.dataset.id = entry.id;
  const n = i + 1;

  $('.entry-index', li).textContent = n;
  const name = $('input[name="name"]', li);
  name.value = entry.name;
  name.placeholder = `Cerveja ${n}`;
  $('.name-field .sr-only', li).textContent = `Nome da cerveja ${n} (opcional)`;

  $('input[name="volume"]', li).value = entry.volume;
  $('input[name="price"]', li).value = entry.price;
  $('input[name="units"]', li).value = entry.units || '1';

  const unitsLabelId = `units-${entry.id}`;
  $('.units-label', li).id = unitsLabelId;
  $('.stepper', li).setAttribute('aria-labelledby', unitsLabelId);
  $('input[name="units"]', li).setAttribute('aria-labelledby', unitsLabelId);
  $('.chips', li).setAttribute('aria-label', `Tamanhos comuns da cerveja ${n}`);

  const remove = $('.remove', li);
  remove.setAttribute('aria-label', `Remover ${displayName(entry.name, i)}`);
  remove.hidden = state.entries.length <= 1;
  return li;
}

function entryOf(el) {
  const li = el.closest('.entry');
  return li && { li, entry: state.entries.find((e) => e.id === li.dataset.id) };
}

list.addEventListener('input', (ev) => {
  const t = ev.target;
  const found = entryOf(t);
  if (!found || !t.name) return;
  if (t.name === 'units') {
    t.value = t.value.replace(/\D/g, '').slice(0, 2);
  }
  found.entry[t.name] = t.value;
  if (t.name === 'name') {
    const i = state.entries.indexOf(found.entry);
    $('.remove', found.li).setAttribute('aria-label', `Remover ${displayName(t.value, i)}`);
  }
  refresh();
});

list.addEventListener('focusout', (ev) => {
  const t = ev.target;
  if (t.name === 'units') {
    const found = entryOf(t);
    if (found && !(Number(t.value) >= 1)) { t.value = '1'; found.entry.units = '1'; refresh(); }
  }
});

list.addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter' && ev.target.name === 'price') ev.target.blur();
});

list.addEventListener('click', (ev) => {
  const found = entryOf(ev.target);
  if (!found) return;
  const { li, entry } = found;

  const chip = ev.target.closest('.chip');
  if (chip) {
    entry.volume = chip.dataset.ml;
    $('input[name="volume"]', li).value = chip.dataset.ml;
    refresh();
    // Próximo passo natural: o preço.
    if (!entry.price) $('input[name="price"]', li).focus();
    return;
  }

  const step = ev.target.closest('.step');
  if (step) {
    const input = $('input[name="units"]', li);
    const next = Math.min(99, Math.max(1, (Number(input.value) || 1) + Number(step.dataset.step)));
    input.value = String(next);
    entry.units = String(next);
    refresh();
    return;
  }

  if (ev.target.closest('.remove')) {
    const idx = state.entries.indexOf(entry);
    state.entries.splice(idx, 1);
    renderEntries();
    const target = list.children[Math.max(0, idx - 1)];
    (target ? $('input[name="name"]', target) : addBtn).focus();
  }
});

addBtn.addEventListener('click', () => {
  if (state.entries.length >= MAX_ENTRIES) return;
  const e = newEntry();
  state.entries.push(e);
  renderEntries(e.id);
});

clearBtn.addEventListener('click', () => {
  if (undoState) { // Desfazer
    state = undoState;
    undoState = null;
    clearTimeout(undoTimer);
    clearBtn.textContent = 'Limpar tudo';
    renderEntries();
    return;
  }
  undoState = structuredClone(state);
  state = { entries: [newEntry(), newEntry()] };
  renderEntries();
  clearBtn.textContent = 'Desfazer limpeza';
  undoTimer = setTimeout(() => { undoState = null; clearBtn.textContent = 'Limpar tudo'; }, 8000);
});

/* ---------- Resultado ---------- */

function refresh() {
  const ranking = rank(state.entries);
  const bestIds = new Set(ranking.filter((r) => r.isBest).map((r) => r.id));
  const comparing = ranking.length >= 2;

  // Linha de resultado em cada cartão
  state.entries.forEach((entry) => {
    const li = list.querySelector(`[data-id="${entry.id}"]`);
    if (!li) return;
    const c = computeEntry(entry);
    const out = $('.entry-result', li);
    li.classList.toggle('is-best', comparing && bestIds.has(entry.id));

    $$('.chip', li).forEach((chip) => {
      chip.setAttribute('aria-pressed', String(Number(chip.dataset.ml) === c.volumeMl));
    });
    $('.stepper [data-step="-1"]', li).disabled = c.units <= 1;

    if (c.valid) {
      const pack = c.units > 1
        ? `. São ${formatVolume(c.liters)} no total, ${formatBRL(c.pricePerUnit)} cada unidade.`
        : '';
      out.replaceChildren(
        el('strong', {}, formatBRL(c.pricePerLiter)),
        document.createTextNode(` o litro${pack}`),
      );
    } else if (c.missing.length === 2) {
      out.textContent = 'Escolha o tamanho e digite o preço.';
    } else {
      out.textContent = c.missing[0] === 'volume' ? 'Falta o tamanho.' : 'Falta o preço.';
    }
  });

  renderRanking(ranking);
  updatePeek(ranking);
  addBtn.disabled = state.entries.length >= MAX_ENTRIES;
  save();
}

function renderRanking(ranking) {
  if (!ranking.length) {
    rankingBody.replaceChildren(
      el('p', { className: 'empty' }, 'Preencha o tamanho e o preço de pelo menos duas cervejas para ver qual compensa mais.'),
    );
    lastBestId = null;
    return;
  }

  const best = ranking[0];
  const tied = ranking.filter((r) => r.isBest);
  const comparing = ranking.length >= 2;

  const kicker = !comparing ? 'Preço do litro' : tied.length > 1 ? 'Empate: mais baratas' : 'Mais barata';
  const parts = priceParts(best.pricePerLiter);
  const tag = el('div', { className: 'tag' },
    el('p', { className: 'tag-kicker' }, kicker),
    el('p', { className: 'tag-name' }, tied.length > 1 ? tied.map((t) => t.label).join(' e ') : best.label),
    el('p', { className: 'tag-price', ariaLabel: `${formatBRL(best.pricePerLiter)} por litro` },
      el('span', { className: 'cur', ariaHidden: 'true' }, 'R$'),
      el('span', { className: 'int', ariaHidden: 'true' }, parts.int),
      el('span', { className: 'tail', ariaHidden: 'true' },
        el('span', { className: 'cents' }, `,${parts.cents}`),
        el('span', { className: 'per' }, 'o litro'),
      ),
    ),
    el('p', { className: 'tag-detail' }, packageText(best)),
  );
  if (comparing && lastBestId && lastBestId !== best.id) {
    requestAnimationFrame(() => tag.classList.add('pop'));
  }
  lastBestId = best.id;

  const nodes = [tag];

  if (!comparing) {
    nodes.push(el('p', { className: 'empty', style: 'margin-top:1rem' }, 'Adicione outra cerveja para comparar.'));
    rankingBody.replaceChildren(...nodes);
    return;
  }

  const worst = ranking[ranking.length - 1];
  if (!worst.isBest) {
    const saving = worst.pricePerLiter - best.pricePerLiter;
    const percentLess = 1 - best.pricePerLiter / worst.pricePerLiter;
    nodes.push(el('p', { className: 'verdict' },
      `Escolhendo ${tied.length > 1 ? 'uma das mais baratas' : best.label}, você economiza até `,
      el('b', {}, `${formatBRL(saving)} por litro`),
      `: ${formatPercent(percentLess)} a menos do que na ${worst.label}.`,
    ));
  } else {
    nodes.push(el('p', { className: 'verdict' }, 'Todas saem pelo mesmo preço por litro. Escolha a que você prefere.'));
  }

  const others = ranking.filter((r) => !r.isBest);
  if (others.length) {
    nodes.push(el('ol', { className: 'others', start: String(tied.length + 1), ariaLabel: 'Demais opções, da mais barata para a mais cara' },
      ...others.map((r) => el('li', { className: 'other' },
        el('span', { className: 'other-pos', ariaHidden: 'true' }, `${r.position}º`),
        el('span', { className: 'other-name' }, r.label),
        el('span', { className: 'other-ppl' }, formatBRL(r.pricePerLiter), el('small', {}, ' /L')),
        el('p', { className: 'other-more' },
          el('b', {}, `+${formatPercent(r.percentMore)}`),
          ` no litro. Os ${formatVolume(r.liters)} desta embalagem sairiam por ${formatBRL(r.bestCostSameVolume)} na mais barata, `,
          `${formatBRL(r.extraSameVolume)} a menos.`,
        ),
      )),
    ));
  }

  const status = el('p', { className: 'share-status', role: 'status' });
  const shareBtn = el('button', { type: 'button', className: 'btn btn-share' }, 'Compartilhar resultado');
  shareBtn.addEventListener('click', () => share(ranking, status));
  nodes.push(el('div', { className: 'share-row' }, shareBtn, status));

  rankingBody.replaceChildren(...nodes);
}

function packageText(r) {
  const size = `${formatNumber(r.volumeMl)} ml`;
  return r.units > 1
    ? `${r.units} × ${size} por ${formatBRL(r.price)} (${formatVolume(r.liters)} no total).`
    : `${size} por ${formatBRL(r.price)}.`;
}

async function share(ranking, status) {
  const text = shareText(ranking);
  if (window.CalcBeerAndroid?.share) { // dentro do app Android
    window.CalcBeerAndroid.share(text);
    return;
  }
  if (navigator.share) {
    try { await navigator.share({ text }); return; } catch (err) { if (err?.name === 'AbortError') return; }
  }
  try {
    await navigator.clipboard.writeText(text);
    status.textContent = 'Resultado copiado. Cole no WhatsApp ou onde quiser.';
  } catch {
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  }
}

/* ---------- Barra "mais barata agora" no celular ---------- */

let rankingVisible = false;
function updatePeek(ranking) {
  const show = ranking.length >= 2 && !rankingVisible;
  peek.hidden = !show;
  if (ranking.length >= 2) {
    const tied = ranking.filter((r) => r.isBest);
    $('#peekName').textContent = tied.length > 1 ? `${tied.length} empatadas` : ranking[0].label;
    $('#peekPrice').textContent = `${formatBRL(ranking[0].pricePerLiter)}/L`;
  }
}
if ('IntersectionObserver' in window) {
  new IntersectionObserver(([e]) => {
    rankingVisible = e.isIntersecting;
    updatePeek(rank(state.entries));
  }, { rootMargin: '0px 0px -30% 0px' }).observe($('#ranking'));
}

/* ---------- Utilidades ---------- */

function $$(sel, root = document) { return root.querySelectorAll(sel); }

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'ariaLabel') node.setAttribute('aria-label', v);
    else if (k === 'ariaHidden') node.setAttribute('aria-hidden', v);
    else if (k === 'style') node.setAttribute('style', v);
    else if (k === 'start') node.setAttribute('start', v);
    else node[k] = v;
  }
  node.append(...children); // texto entra como texto, nunca como HTML
  return node;
}

/* ---------- Aviso do app para Android ---------- */

const IN_APP = /CalcBeerApp/.test(navigator.userAgent);
const BANNER_KEY = 'calcbeer:app-banner-fechado';
const BANNER_PAUSE_DAYS = 30;

function setupAppBanner() {
  const banner = $('#appBanner');
  if (IN_APP) { $$('.app-only-hide').forEach((a) => a.remove()); return; }

  const isAndroid = /Android/i.test(navigator.userAgent);
  const standalone = matchMedia('(display-mode: standalone)').matches;
  let closedAt = 0;
  try { closedAt = Number(localStorage.getItem(BANNER_KEY)) || 0; } catch { /* sem armazenamento */ }
  const paused = Date.now() - closedAt < BANNER_PAUSE_DAYS * 864e5;
  if (!isAndroid || standalone || paused) return;

  banner.hidden = false;
  $('#appBannerClose').addEventListener('click', () => {
    banner.hidden = true;
    try { localStorage.setItem(BANNER_KEY, String(Date.now())); } catch { /* ok */ }
  });
  $('#appBannerLink').addEventListener('click', () => {
    const text = $('#appBannerText');
    text.replaceChildren(
      el('strong', {}, 'Baixando o app'),
      el('span', {}, 'Abra o calcbeer.apk ao terminar e, se pedir, permita instalar.'),
    );
    try { localStorage.setItem(BANNER_KEY, String(Date.now())); } catch { /* ok */ }
  });
}

setupAppBanner();
$('#year').textContent = new Date().getFullYear();
renderEntries();

const offlineCopyInApp = location.hostname === 'appassets.androidplatform.net';
if ('serviceWorker' in navigator && !offlineCopyInApp && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
