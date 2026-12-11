import { T, UNITS, STATUSES, ERRORS } from './i18n.js';

const tg = window.Telegram?.WebApp;
const inTg = Boolean(tg && tg.initData);
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ls = {
  get(k, d) { try { const v = localStorage.getItem(`bs_${k}`); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(`bs_${k}`, JSON.stringify(v)); } catch { /* */ } },
};

// ---------- Holat ----------
const S = {
  lang: ls.get('lang', null) || (String(tg?.initDataUnsafe?.user?.language_code || navigator.language || '').startsWith('ru') ? 'ru' : 'uz'),
  menu: null,
  settings: null,
  cart: ls.get('cart', {}),
  query: '',
  stack: ['menu'],
  form: Object.assign({ type: 'delivery', payment: 'cash', name: '', phone: '', address: '', comment: '', location: null }, ls.get('form', {})),
  sending: false,
  lastOrder: null,
};
if (!S.form.name && tg?.initDataUnsafe?.user) {
  const u = tg.initDataUnsafe.user;
  S.form.name = [u.first_name, u.last_name].filter(Boolean).join(' ');
}

const t = (k, ...a) => { const v = T[S.lang][k] ?? T.uz[k] ?? k; return typeof v === 'function' ? v(...a) : v; };
const L = (o) => (o && (o[S.lang] || o.uz || o.ru)) || '';
const fmt = (n) => String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const money = (n) => `${fmt(n)} ${t('sum')}`;
const unit = (u) => (UNITS[u] || UNITS.portion)[S.lang];

// ---------- Telegram ----------
const haptic = {
  tap: () => tg?.HapticFeedback?.impactOccurred?.('light'),
  soft: () => tg?.HapticFeedback?.selectionChanged?.(),
  ok: () => tg?.HapticFeedback?.notificationOccurred?.('success'),
  err: () => tg?.HapticFeedback?.notificationOccurred?.('error'),
};
const ver = (v) => Boolean(tg?.isVersionAtLeast?.(v));

function applyTheme() {
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  if (tg && ver('6.1')) {
    try { tg.setHeaderColor('#0b0b0c'); tg.setBackgroundColor(bg); } catch { /* */ }
    if (ver('7.10')) try { tg.setBottomBarColor(bg); } catch { /* */ }
  }
}

if (tg) {
  tg.ready();
  tg.expand();
  if (inTg) document.documentElement.classList.add('tg');
  if (ver('7.7')) try { tg.disableVerticalSwipes(); } catch { /* */ }
  tg.onEvent('themeChanged', applyTheme);
  tg.BackButton?.onClick(() => back());
}
applyTheme();

// ---------- API ----------
async function api(path, opts = {}) {
  const r = await fetch(path, {
    ...opts,
    headers: { 'Content-Type': 'application/json', 'X-Tg-Init-Data': tg?.initData || '', ...(opts.headers || {}) },
  });
  const j = await r.json().catch(() => ({ ok: false, error: 'network' }));
  if (!j.ok) { const e = new Error(j.error || 'error'); e.code = j.error; throw e; }
  return j;
}

// ---------- Yordamchilar ----------
let toastTimer;
function toast(msg, err = false) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.toggle('err', err);
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}
const imgUrl = (id) => (id ? `/api/image?id=${encodeURIComponent(id)}` : '');
const catOf = (item) => S.menu.categories.find((c) => c.id === item.cat);
function photo(item, cls = 'ph') {
  if (item.image) return `<div class="${cls}"><img src="${imgUrl(item.image)}" alt="" loading="lazy" onload="this.classList.add('loaded')" /></div>`;
  return `<div class="${cls} empty"><span class="emo">${esc(catOf(item)?.icon || '🍽')}</span></div>`;
}
function thumb(item) {
  if (item?.image) return `<div class="thumb"><img src="${imgUrl(item.image)}" alt="" /></div>`;
  return `<div class="thumb empty">${esc((item && catOf(item)?.icon) || '🍽')}</div>`;
}
const itemById = (id) => S.menu?.items.find((i) => i.id === id);

function resizeImage(file, max = 1400) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      let q = 0.85; let url = c.toDataURL('image/jpeg', q);
      while (url.length > 1_800_000 && q > 0.4) { q -= 0.1; url = c.toDataURL('image/jpeg', q); }
      URL.revokeObjectURL(img.src);
      resolve(url);
    };
    img.onerror = () => reject(new Error('img'));
    img.src = URL.createObjectURL(file);
  });
}
function pickImage() {
  return new Promise((resolve) => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = async () => {
      const f = inp.files[0];
      if (!f) return resolve(null);
      try { resolve(await resizeImage(f)); } catch { toast(t('receiptFail'), true); resolve(null); }
    };
    inp.click();
  });
}
async function uploadReceipt(order, dataUrl) {
  await api('/api/order', { method: 'POST', body: JSON.stringify({ action: 'receipt', id: order.id, key: order.key, dataUrl }) });
  order.receipt = true;
  const mine = ls.get('orders', []).map((o) => (o.id === order.id ? { ...o, receipt: true } : o));
  ls.set('orders', mine);
}

// ---------- Savat ----------
function cartLines() {
  return Object.entries(S.cart)
    .map(([id, qty]) => ({ item: itemById(id), qty }))
    .filter((l) => l.item && l.item.available && l.qty > 0);
}
function totals() {
  const lines = cartLines();
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const subtotal = lines.reduce((s, l) => s + l.qty * l.item.price, 0);
  const st = S.settings || {};
  let fee = 0;
  if (S.form.type === 'delivery') {
    fee = st.deliveryFee || 0;
    if (st.freeDeliveryFrom && subtotal >= st.freeDeliveryFrom) fee = 0;
  }
  return { lines, count, subtotal, fee, total: subtotal + fee };
}
function setQty(id, qty) {
  qty = Math.max(0, Math.min(99, qty));
  if (qty) S.cart[id] = qty; else delete S.cart[id];
  ls.set('cart', S.cart);
  haptic.tap();
  refreshCard(id);
  updateActionbar(true);
  if (current() === 'cart') renderCart();
}

// ---------- Navigatsiya ----------
const current = () => S.stack[S.stack.length - 1];
function show(name) {
  $$('.screen').forEach((s) => s.classList.toggle('active', s.id === `s-${name}`));
  if (name !== 'menu') window.scrollTo(0, 0);
  if (tg?.BackButton) (S.stack.length > 1 && name !== 'success') ? tg.BackButton.show() : tg.BackButton.hide();
  if (inTg && ver('6.2')) (name === 'checkout' ? tg.enableClosingConfirmation() : tg.disableClosingConfirmation());
  updateActionbar();
}
let menuScroll = 0;
function go(name) {
  if (current() === 'menu') menuScroll = window.scrollY;
  if (name === 'menu') S.stack = ['menu'];
  else S.stack.push(name);
  render(name);
  show(name);
  if (name === 'menu') requestAnimationFrame(() => window.scrollTo(0, menuScroll));
}
function back() {
  if (sheetOpen()) return closeSheet();
  if (S.stack.length <= 1) return;
  S.stack.pop();
  const name = current();
  render(name);
  show(name);
  if (name === 'menu') requestAnimationFrame(() => window.scrollTo(0, menuScroll));
}
function render(name) {
  if (name === 'cart') renderCart();
  if (name === 'checkout') renderCheckout();
  if (name === 'orders') renderOrders();
}
document.addEventListener('click', (e) => { if (e.target.closest('[data-back]')) back(); });

// ---------- Pastki tugma ----------
function updateActionbar(bump = false) {
  const bar = $('#actionbar');
  const cta = $('#cta');
  const name = current();
  const tt = totals();
  const open = S.settings?.isOpen;
  cta.disabled = false;
  cta.classList.remove('center');
  let left = '';
  let right = '';
  let visible = true;

  if (sheetOpen()) visible = false;
  else if (name === 'menu') {
    visible = tt.count > 0;
    left = `<span class="count">${tt.count}</span>${t('toCart')}`;
    right = money(tt.subtotal);
  } else if (name === 'cart') {
    visible = tt.count > 0;
    left = t('checkoutBtn');
    right = money(tt.subtotal);
    if (!open) { cta.disabled = true; left = t('closedShort'); }
    else if (tt.subtotal < (S.settings.minOrder || 0)) { cta.disabled = true; left = t('minOrderShort', money(S.settings.minOrder)); right = ''; cta.classList.add('center'); }
  } else if (name === 'checkout') {
    visible = tt.count > 0;
    left = S.sending ? '<span class="spinner"></span>' : t('placeOrder');
    right = S.sending ? '' : money(tt.total);
    if (S.sending) { cta.disabled = true; cta.classList.add('center'); }
    if (!open) { cta.disabled = true; left = t('closedShort'); right = ''; }
  } else if (name === 'success') {
    left = t('backToMenu'); cta.classList.add('center');
  } else visible = false;

  bar.classList.toggle('hidden', !visible);
  $('.cta-left', cta).innerHTML = left;
  $('.cta-right', cta).innerHTML = right;
  if (bump) { cta.classList.remove('bump'); void cta.offsetWidth; cta.classList.add('bump'); }
}
$('#cta').addEventListener('click', () => {
  haptic.tap();
  const name = current();
  if (name === 'menu') go('cart');
  else if (name === 'cart') go('checkout');
  else if (name === 'checkout') submitOrder();
  else if (name === 'success') go('menu');
});

// ---------- Menyu ----------
function renderHeader() {
  const st = S.settings;
  document.documentElement.lang = S.lang;
  $('#r-name').textContent = st.name;
  document.title = st.name;
  $('#r-tagline').textContent = L(st.tagline);
  $('#hl-1').textContent = t('hl1');
  $('#hl-2').textContent = t('hl2');
  const promo = [];
  promo.push(`<h2>${t('promoTitle')}</h2><p>${t('promoSub')}</p>`);
  if (st.deliveryEnabled) promo.push(`<div class="row"><b>${t('delivery')}</b><span>${t('promoDelivery')}${st.deliveryFee ? ` · ${money(st.deliveryFee)}` : ` · ${t('free')}`}</span></div>`);
  if (st.pickupEnabled) promo.push(`<div class="row"><b>${t('pickup')}</b><span>${t('promoPickup')}</span></div>`);
  promo.push(`<div class="row"><b>${t('hours')}</b><span>${esc(st.openTime)} – ${esc(st.closeTime)}</span></div>`);
  $('#promo').innerHTML = promo.join('');
  $('#btn-lang').textContent = S.lang === 'uz' ? 'RU' : 'UZ';
  const pill = $('#open-pill');
  pill.classList.toggle('closed', !st.isOpen);
  $('b', pill).textContent = !st.isOpen ? t('closedNow') : st.openTime === st.closeTime ? t('open247') : t('openUntil', st.closeTime);
  $('#time-pill').textContent = `⏱ ${L(st.deliveryTime)}`;
  $('#time-pill').classList.toggle('hidden', !st.deliveryEnabled || !L(st.deliveryTime));
  $('#fee-pill').textContent = st.deliveryEnabled ? `🚚 ${st.deliveryFee ? money(st.deliveryFee) : t('free')}` : `🛍 ${t('pickupOnly')}`;
  const banner = $('#closed-banner');
  banner.classList.toggle('hidden', st.isOpen);
  banner.textContent = st.acceptOrders === false ? t('notAccepting') : t('closedBanner', st.openTime, st.closeTime);
  $('#search').placeholder = t('search');
  $$('[data-i]').forEach((el) => { el.textContent = t(el.dataset.i); });

  const rows = [];
  if (st.phone) rows.push(`<div class="row"><span class="ic">📞</span><a href="tel:${esc(st.phone.replace(/[^\d+]/g, ''))}">${esc(st.phone)}</a></div>`);
  if (L(st.address)) rows.push(`<div class="row"><span class="ic">📍</span><span>${esc(L(st.address))}${st.mapUrl ? ` · <a href="${esc(st.mapUrl)}" target="_blank" rel="noopener">${t('onMap')}</a>` : ''}</span></div>`);
  rows.push(`<div class="row"><span class="ic">🕒</span><span>${t('hours')}: ${esc(st.openTime)} – ${esc(st.closeTime)}</span></div>`);
  $('#contacts').innerHTML = rows.join('');
}

function visibleItems(cat) {
  const q = S.query.trim().toLowerCase();
  return S.menu.items.filter((i) => i.cat === cat.id && (!q || `${i.name.uz} ${i.name.ru} ${i.desc.uz} ${i.desc.ru}`.toLowerCase().includes(q)))
    .sort((a, b) => Number(b.available) - Number(a.available));
}

function cardFoot(item) {
  const q = S.cart[item.id] || 0;
  const price = `<div class="price">${money(item.price)}<small>/ ${esc(unit(item.unit))}</small></div>`;
  if (!item.available) return `${price}<div class="sold">${t('soldOut')}</div>`;
  const ctrl = q
    ? `<div class="stepper"><button data-dec="${item.id}">−</button><b>${q}</b><button data-inc="${item.id}">+</button></div>`
    : `<button class="add-btn" data-inc="${item.id}"><span>+</span>${t('addShort')}</button>`;
  return price + ctrl;
}

function renderMenu() {
  const cats = S.menu.categories.filter((c) => S.menu.items.some((i) => i.cat === c.id));
  $('#tabs').innerHTML = cats.map((c, i) => `<button class="tab${i === 0 ? ' active' : ''}" data-tab="${c.id}"><span class="ico">${esc(c.icon)}</span>${esc(L(c.name))}</button>`).join('');
  let html = '';
  let any = false;
  for (const c of cats) {
    const items = visibleItems(c);
    if (!items.length) continue;
    any = true;
    html += `<section class="section" id="sec-${c.id}" data-sec="${c.id}">
      <div class="section-head"><h3>${esc(L(c.name))}</h3><span>${t('nItems', items.length)}</span></div>
      <div class="grid">${items.map((i, n) => `
        <article class="card${i.available ? '' : ' off'}" data-item="${i.id}">
          <div class="card-top"><span class="num">${String(n + 1).padStart(2, '0')}</span><span class="p">${money(i.price)}</span></div>
          ${photo(i)}
          ${i.popular && i.available ? `<span class="badge">🔥 ${t('hit')}</span>` : ''}
          <div class="card-body">
            <div class="card-title">${esc(L(i.name))}</div>
            ${L(i.desc) ? `<div class="card-desc">${esc(L(i.desc))}</div>` : ''}
            <div class="card-foot" data-foot="${i.id}">${cardFoot(i)}</div>
          </div>
        </article>`).join('')}</div></section>`;
  }
  if (!any) html = `<div class="empty-state"><div class="big">🔍</div><h4>${t('notFound')}</h4><p>${t('notFoundSub')}</p></div>`;
  $('#menu-list').innerHTML = html;
  observeSections();
}

function refreshCard(id) {
  const item = itemById(id);
  const foot = $(`[data-foot="${id}"]`);
  if (item && foot) foot.innerHTML = cardFoot(item);
}

$('#menu-list').addEventListener('click', (e) => {
  const inc = e.target.closest('[data-inc]');
  const dec = e.target.closest('[data-dec]');
  if (inc) { e.stopPropagation(); setQty(inc.dataset.inc, (S.cart[inc.dataset.inc] || 0) + 1); return; }
  if (dec) { e.stopPropagation(); setQty(dec.dataset.dec, (S.cart[dec.dataset.dec] || 0) - 1); return; }
  const card = e.target.closest('[data-item]');
  if (card) openItem(card.dataset.item);
});

$('#tabs').addEventListener('click', (e) => {
  const b = e.target.closest('[data-tab]');
  if (!b) return;
  haptic.soft();
  const sec = $(`#sec-${b.dataset.tab}`);
  if (!sec) return;
  spyLock = Date.now() + 700;
  setActiveTab(b.dataset.tab);
  const y = sec.getBoundingClientRect().top + window.scrollY - $('#sticky-bar').offsetHeight - 4;
  window.scrollTo({ top: y, behavior: 'smooth' });
});

let spyLock = 0;
function setActiveTab(id) {
  $$('.tab').forEach((x) => x.classList.toggle('active', x.dataset.tab === id));
  const act = $(`.tab[data-tab="${id}"]`);
  act?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
}
function observeSections() {
  const onScroll = () => {
    $('#sticky-bar').classList.toggle('stuck', $('#sticky-bar').getBoundingClientRect().top <= 0.5);
    if (Date.now() < spyLock || current() !== 'menu') return;
    const off = $('#sticky-bar').offsetHeight + 40;
    let active = null;
    for (const s of $$('[data-sec]')) if (s.getBoundingClientRect().top - off <= 0) active = s.dataset.sec;
    active = active || $('[data-sec]')?.dataset.sec;
    if (active && !$(`.tab.active[data-tab="${active}"]`)) setActiveTab(active);
  };
  window.onscroll = onScroll;
  onScroll();
}

let searchT;
$('#search').addEventListener('input', (e) => {
  S.query = e.target.value;
  $('#search-clear').classList.toggle('hidden', !S.query);
  clearTimeout(searchT);
  searchT = setTimeout(renderMenu, 120);
});
$('#search').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });
$('#search-clear').addEventListener('click', () => { $('#search').value = ''; S.query = ''; $('#search-clear').classList.add('hidden'); renderMenu(); });

$('#btn-lang').addEventListener('click', () => {
  haptic.soft();
  S.lang = S.lang === 'uz' ? 'ru' : 'uz';
  ls.set('lang', S.lang);
  renderHeader();
  renderMenu();
  render(current());
  updateActionbar();
});
$('#btn-orders').addEventListener('click', () => { haptic.tap(); go('orders'); });

// ---------- Taom oynasi ----------
const sheetOpen = () => $('#sheet').classList.contains('open');
let sheetQty = 1;
function openItem(id) {
  const item = itemById(id);
  if (!item) return;
  haptic.soft();
  sheetQty = S.cart[id] || 1;
  const draw = () => {
    $('#sheet-content').innerHTML = `
      <button class="sheet-close" data-close>✕</button>
      ${photo(item)}
      <div class="sheet-body">
        <h3>${esc(L(item.name))}</h3>
        ${L(item.desc) ? `<p>${esc(L(item.desc))}</p>` : ''}
        <div class="sheet-price">${money(item.price)} <small>/ 1 ${esc(unit(item.unit))}</small></div>
      </div>
      <div class="sheet-actions">
        ${item.available ? `
          <div class="stepper lg soft"><button data-sq="-1">−</button><b>${sheetQty}</b><button data-sq="1">+</button></div>
          <button class="cta" data-addsheet><span>${S.cart[id] ? t('update') : t('addShort')}</span><span>${money(item.price * sheetQty)}</span></button>`
        : `<button class="cta center" disabled>${t('soldOut')}</button>`}
      </div>`;
  };
  draw();
  $('#sheet-content').onclick = (e) => {
    const sq = e.target.closest('[data-sq]');
    if (sq) { sheetQty = Math.max(1, Math.min(99, sheetQty + Number(sq.dataset.sq))); haptic.tap(); draw(); return; }
    if (e.target.closest('[data-addsheet]')) {
      setQty(id, sheetQty);
      haptic.ok();
      closeSheet();
    }
  };
  $('#sheet').classList.add('open');
  document.body.style.overflow = 'hidden';
  if (tg?.BackButton) tg.BackButton.show();
  updateActionbar();
}
function closeSheet() {
  $('#sheet').classList.remove('open');
  document.body.style.overflow = '';
  if (tg?.BackButton && S.stack.length <= 1) tg.BackButton.hide();
  updateActionbar();
}
$('#sheet').addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeSheet(); });
(() => { // pastga surib yopish
  let y0 = null;
  const sh = $('.sheet');
  sh.addEventListener('touchstart', (e) => { y0 = sh.scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
  sh.addEventListener('touchmove', (e) => {
    if (y0 == null) return;
    const dy = e.touches[0].clientY - y0;
    if (dy > 0) { sh.style.transition = 'none'; sh.style.transform = `translateY(${dy}px)`; }
  }, { passive: true });
  sh.addEventListener('touchend', (e) => {
    if (y0 == null) return;
    const dy = e.changedTouches[0].clientY - y0;
    sh.style.transition = ''; sh.style.transform = '';
    if (dy > 110) closeSheet();
    y0 = null;
  });
})();

// ---------- Savat sahifasi ----------
function summaryHtml(tt, withFee) {
  const st = S.settings;
  let html = `<div class="block summary">
    <div class="row"><span>${t('subtotal')}</span><b>${money(tt.subtotal)}</b></div>`;
  if (withFee && S.form.type === 'delivery') {
    html += `<div class="row"><span>${t('delivery')}</span><b class="${tt.fee ? '' : 'free'}">${tt.fee ? money(tt.fee) : t('free')}</b></div>`;
  }
  html += `<div class="row total"><span>${t('total')}</span><b>${money(withFee ? tt.total : tt.subtotal)}</b></div>`;
  if (st.minOrder && tt.subtotal < st.minOrder) {
    html += `<div class="hint warn">${t('minOrderHint', money(st.minOrder), money(st.minOrder - tt.subtotal))}</div>`;
  } else if (st.deliveryEnabled && st.freeDeliveryFrom && st.deliveryFee && tt.subtotal < st.freeDeliveryFrom) {
    const p = Math.min(100, (tt.subtotal / st.freeDeliveryFrom) * 100);
    html += `<div class="hint">${t('freeDeliveryHint', money(st.freeDeliveryFrom - tt.subtotal))}<div class="progress"><i style="width:${p}%"></i></div></div>`;
  }
  return `${html}</div>`;
}

function renderCart() {
  const tt = totals();
  $('#cart-clear').classList.toggle('hidden', !tt.count);
  if (!tt.count) {
    $('#cart-body').innerHTML = `<div class="empty-state"><div class="big">🛒</div><h4>${t('cartEmpty')}</h4><p>${t('cartEmptySub')}</p><button class="chip-btn" data-back>${t('toMenu')}</button></div>`;
    return;
  }
  $('#cart-body').innerHTML = `
    <div class="block">${tt.lines.map(({ item, qty }) => `
      <div class="cart-item">
        ${thumb(item)}
        <div class="ci-info">
          <div class="ci-name">${esc(L(item.name))}</div>
          <div class="ci-price">${money(item.price)} / ${esc(unit(item.unit))}</div>
          <div class="ci-sum">${money(item.price * qty)}</div>
        </div>
        <div class="stepper soft"><button data-dec="${item.id}">−</button><b>${qty}</b><button data-inc="${item.id}">+</button></div>
      </div>`).join('')}
    </div>
    ${summaryHtml(tt, false)}`;
}
$('#cart-body').addEventListener('click', (e) => {
  const inc = e.target.closest('[data-inc]');
  const dec = e.target.closest('[data-dec]');
  if (inc) setQty(inc.dataset.inc, (S.cart[inc.dataset.inc] || 0) + 1);
  if (dec) setQty(dec.dataset.dec, (S.cart[dec.dataset.dec] || 0) - 1);
});
$('#cart-clear').addEventListener('click', () => {
  const doClear = () => { S.cart = {}; ls.set('cart', {}); renderMenu(); renderCart(); updateActionbar(); haptic.ok(); };
  if (inTg && ver('6.2')) tg.showConfirm(t('clearConfirm'), (ok) => ok && doClear());
  else if (confirm(t('clearConfirm'))) doClear();
});

// ---------- Rasmiylashtirish ----------
function formatPhone(v) {
  let d = String(v || '').replace(/\D/g, '');
  if (d.startsWith('998')) d = d.slice(3);
  d = d.slice(0, 9);
  const p = [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean);
  return `+998 ${p.join(' ')}`.trim();
}
function saveForm() {
  const { type, payment, name, phone, address } = S.form;
  ls.set('form', { type, payment, name, phone, address });
}

function renderCheckout() {
  const st = S.settings;
  if (!st.deliveryEnabled) S.form.type = 'pickup';
  if (!st.pickupEnabled) S.form.type = 'delivery';
  if (!st.cardEnabled) S.form.payment = 'cash';
  if (!st.cashEnabled) S.form.payment = 'card';
  const f = S.form;
  const tt = totals();
  const canContact = inTg && ver('6.9');
  const loc = f.location;

  $('#checkout-body').innerHTML = `
    ${st.deliveryEnabled && st.pickupEnabled ? `
    <div class="block-title">${t('howGet')}</div>
    <div class="seg">
      <button data-type="delivery" class="${f.type === 'delivery' ? 'on' : ''}"><span>🚚</span>${t('delivery')}</button>
      <button data-type="pickup" class="${f.type === 'pickup' ? 'on' : ''}"><span>🛍</span>${t('pickup')}</button>
    </div>` : ''}

    <div class="block-title">${t('contacts')}</div>
    <div class="block">
      <div class="field"><label>${t('name')}</label><input class="input" id="f-name" value="${esc(f.name)}" autocomplete="name" placeholder="${t('namePh')}" /></div>
      <div class="field" style="margin:0">
        <label>${t('phone')}</label>
        <input class="input" id="f-phone" type="tel" inputmode="tel" value="${esc(f.phone || '+998 ')}" autocomplete="tel" />
        ${canContact ? `<button class="chip-btn" id="share-phone">📱 ${t('sharePhone')}</button>` : ''}
      </div>
    </div>

    ${f.type === 'delivery' ? `
    <div class="block-title">${t('addressTitle')}</div>
    <div class="block">
      <div class="field" style="margin:0">
        <label for="f-address">${t('addressLabel')}</label>
        <textarea class="input" id="f-address" rows="3" placeholder="${t('addressPh')}">${esc(f.address)}</textarea>
        <button class="chip-btn ${loc ? 'ok' : ''}" id="get-loc">${loc ? `✅ ${t('locAdded')}` : `📍 ${t('addLoc')}`}</button>
      </div>
    </div>` : `
    <div class="block-title">${t('pickupFrom')}</div>
    <div class="block"><b>${esc(st.name)}</b><div style="color:var(--muted);margin-top:4px">📍 ${esc(L(st.address))}</div>
      ${st.mapUrl ? `<a class="chip-btn" href="${esc(st.mapUrl)}" target="_blank" rel="noopener">🗺 ${t('onMap')}</a>` : ''}</div>`}

    <div class="block-title">${t('payment')}</div>
    <div class="pay">
      ${st.cashEnabled ? `<button class="pay-opt ${f.payment === 'cash' ? 'on' : ''}" data-pay="cash"><span class="pi">💵</span><span class="pt"><b>${t('cash')}</b><small>${t('cashSub')}</small></span><span class="radio"></span></button>` : ''}
      ${st.cardEnabled ? `<button class="pay-opt ${f.payment === 'card' ? 'on' : ''}" data-pay="card"><span class="pi">💳</span><span class="pt"><b>${t('card')}</b><small>Click · Payme · Uzum · ${t('bankApp')}</small></span><span class="radio"></span></button>` : ''}
    </div>
    ${f.payment === 'card' && st.cardEnabled ? cardBox(tt.total, S.receipt
      ? `<div class="rcpt-row"><img src="${S.receipt}" alt="" /><span>✅ ${t('receiptAttached')}</span><button data-rcpt-del>✕</button></div>`
      : `<button class="rcpt-btn" data-rcpt-add>📎 ${t('attachReceipt')}</button><small class="rcpt-note">${t('receiptOptional')}</small>`) : ''}

    <div class="block-title">${t('comment')}</div>
    <div class="block"><textarea class="input" id="f-comment" rows="2" placeholder="${t('commentPh')}">${esc(f.comment)}</textarea></div>

    <div class="block-title">${t('yourOrder')}</div>
    <div class="block">${tt.lines.map(({ item, qty }) => `<div class="summary"><div class="row"><span>${esc(L(item.name))} × ${qty}</span><b>${money(item.price * qty)}</b></div></div>`).join('')}</div>
    ${summaryHtml(tt, true)}`;

  const bind = (id, key, fn) => { const el = $(id); if (el) el.addEventListener('input', () => { S.form[key] = fn ? fn(el) : el.value; el.classList.remove('err'); saveForm(); }); };
  bind('#f-name', 'name');
  bind('#f-address', 'address');
  bind('#f-comment', 'comment');
  bind('#f-phone', 'phone', (el) => { const v = formatPhone(el.value); if (el.value !== v) el.value = v; return v; });
}

function cardBox(total, receiptHtml = '') {
  const st = S.settings;
  return `<div class="card-box">
    <small>${t('transferTo')} · ${money(total)}</small>
    <div class="cn">${esc(st.cardNumber)}</div>
    <small>${esc(st.cardHolder)}</small>
    <div><button class="copy" data-copy="${esc(String(st.cardNumber).replace(/\s/g, ''))}">📋 ${t('copy')}</button></div>
    ${L(st.cardNote) ? `<p>${esc(L(st.cardNote))}</p>` : ''}
    ${receiptHtml}
  </div>`;
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); } catch {
    const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch { /* */ } ta.remove();
  }
  haptic.ok();
  toast(t('copied'));
}
document.addEventListener('click', (e) => { const c = e.target.closest('[data-copy]'); if (c) copyText(c.dataset.copy); });

$('#checkout-body').addEventListener('click', (e) => {
  const ty = e.target.closest('[data-type]');
  if (ty) { S.form.type = ty.dataset.type; haptic.soft(); saveForm(); renderCheckout(); updateActionbar(); return; }
  const pay = e.target.closest('[data-pay]');
  if (pay) { S.form.payment = pay.dataset.pay; haptic.soft(); saveForm(); renderCheckout(); return; }
  if (e.target.closest('#share-phone')) {
    tg.requestContact((sent, res) => {
      const phone = res?.responseUnsafe?.contact?.phone_number;
      if (sent && phone) { S.form.phone = formatPhone(phone); saveForm(); renderCheckout(); haptic.ok(); }
      else if (sent) toast(t('phoneShared'));
    });
    return;
  }
  if (e.target.closest('#get-loc')) getLocation();
  if (e.target.closest('[data-rcpt-add]')) pickImage().then((d) => { if (d) { S.receipt = d; haptic.ok(); renderCheckout(); } });
  if (e.target.closest('[data-rcpt-del]')) { S.receipt = null; renderCheckout(); }
});

function getLocation() {
  const done = (lat, lng) => { S.form.location = { lat, lng }; haptic.ok(); renderCheckout(); toast(t('locAdded')); };
  const fail = () => { haptic.err(); toast(t('locFail'), true); };
  const browserGeo = () => {
    if (!navigator.geolocation) return fail();
    navigator.geolocation.getCurrentPosition((p) => done(p.coords.latitude, p.coords.longitude), fail, { enableHighAccuracy: true, timeout: 15000 });
  };
  const lm = tg?.LocationManager;
  if (inTg && ver('8.0') && lm) {
    lm.init(() => {
      if (!lm.isLocationAvailable) return browserGeo();
      lm.getLocation((l) => {
        if (l) done(l.latitude, l.longitude);
        else if (lm.isAccessRequested && !lm.isAccessGranted) { toast(t('locFail'), true); lm.openSettings?.(); }
        else browserGeo();
      });
    });
  } else browserGeo();
}

async function submitOrder() {
  if (S.sending) return;
  const f = S.form;
  const errs = [];
  if (!f.name.trim()) errs.push('#f-name');
  if (String(f.phone).replace(/\D/g, '').length < 12) errs.push('#f-phone');
  if (f.type === 'delivery' && !f.address.trim() && !f.location) errs.push('#f-address');
  if (errs.length) {
    errs.forEach((s) => $(s)?.classList.add('err'));
    $(errs[0])?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    haptic.err();
    toast(t('fillFields'), true);
    return;
  }
  S.sending = true;
  updateActionbar();
  try {
    const tt = totals();
    const r = await api('/api/order', {
      method: 'POST',
      body: JSON.stringify({
        items: tt.lines.map((l) => ({ id: l.item.id, qty: l.qty })),
        type: f.type, payment: f.payment, name: f.name, phone: f.phone,
        address: f.type === 'delivery' ? f.address : '', location: f.type === 'delivery' ? f.location : null,
        comment: f.comment, lang: S.lang,
      }),
    });
    S.lastOrder = r.order;
    if (S.receipt && r.order.payment === 'card') {
      try { await uploadReceipt(r.order, S.receipt); } catch { toast(t('receiptFail'), true); }
    }
    S.receipt = null;
    const mine = ls.get('orders', []);
    ls.set('orders', [r.order, ...mine].slice(0, 30));
    S.cart = {};
    ls.set('cart', {});
    S.form.comment = '';
    S.form.location = null;
    renderMenu();
    haptic.ok();
    renderSuccess();
    S.stack = ['menu', 'success'];
    show('success');
  } catch (e) {
    haptic.err();
    toast(ERRORS[S.lang][e.code] || t('orderFail'), true);
    if (e.code === 'unavailable' || e.code === 'closed') loadMenu();
  } finally {
    S.sending = false;
    updateActionbar();
  }
}

function renderSuccess() {
  const o = S.lastOrder;
  $('#success-body').innerHTML = `
    <div class="check"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>
    <h2>${t('orderAccepted', o.id)}</h2>
    <p class="sub">${o.type === 'delivery' ? t('successDelivery') : t('successPickup')}${inTg ? ` ${t('botWillNotify')}` : ''}</p>
    ${o.payment === 'card' && S.settings.cardEnabled ? cardBox(o.total, o.receipt
      ? `<div class="rcpt-row"><span>✅ ${t('receiptSent')}</span></div>`
      : `<button class="rcpt-btn" data-rcpt-order="${esc(o.id)}">📎 ${t('sendReceipt')}</button>`) : ''}
    <div class="block summary" style="margin-top:12px">
      ${o.items.map((l) => `<div class="row"><span>${esc(L(l.name))} × ${l.qty}</span><b>${money(l.sum)}</b></div>`).join('')}
      ${o.type === 'delivery' ? `<div class="row"><span>${t('delivery')}</span><b>${o.deliveryFee ? money(o.deliveryFee) : t('free')}</b></div>` : ''}
      <div class="row total"><span>${t('total')}</span><b>${money(o.total)}</b></div>
    </div>
    <button class="btn-sec" id="to-orders">${t('myOrders')}</button>`;
  $('#to-orders').onclick = () => { S.stack = ['menu']; go('orders'); };
}

// ---------- Buyurtmalarim ----------
const TRACK = { delivery: ['new', 'accepted', 'cooking', 'delivering', 'done'], pickup: ['new', 'accepted', 'cooking', 'ready', 'done'] };
function dateStr(ts) {
  const d = new Date(ts);
  return d.toLocaleString(S.lang === 'ru' ? 'ru-RU' : 'uz-UZ', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}
async function renderOrders() {
  const body = $('#orders-body');
  let orders = ls.get('orders', []);
  const draw = () => {
    if (!orders.length) {
      body.innerHTML = `<div class="empty-state"><div class="big">🧾</div><h4>${t('noOrders')}</h4><p>${t('noOrdersSub')}</p><button class="chip-btn" data-back>${t('toMenu')}</button></div>`;
      return;
    }
    body.innerHTML = orders.map((o) => {
      const steps = TRACK[o.type] || TRACK.delivery;
      const idx = steps.indexOf(o.status);
      return `<div class="block order">
        <div class="order-top"><div><b>#${esc(o.id)}</b><small>${dateStr(o.createdAt)} · ${o.type === 'delivery' ? '🚚 ' + t('delivery') : '🛍 ' + t('pickup')}</small></div>
          <span class="st ${esc(o.status)}">${STATUSES[o.status]?.[S.lang] || o.status}</span></div>
        ${o.status !== 'cancelled' ? `<div class="track">${steps.map((s, i) => `<i class="${i <= idx ? 'on' : ''}"></i>`).join('')}</div>` : ''}
        <div class="order-items">${o.items.map((l) => `${esc(L(l.name))} × ${l.qty}`).join(', ')}</div>
        <div class="order-bottom"><span>${o.payment === 'card' ? '💳 ' + t('card') : '💵 ' + t('cash')}</span><span>${money(o.total)}</span></div>
        ${o.payment === 'card' && o.status !== 'cancelled' ? (o.receipt
          ? `<div class="rcpt-done">✅ ${t('receiptSent')}</div>`
          : (o.key || inTg) && o.status !== 'done' ? `<button class="chip-btn" data-rcpt-order="${esc(o.id)}">📎 ${t('sendReceipt')}</button>` : '') : ''}
      </div>`;
    }).join('');
  };
  draw();
  if (inTg) {
    try {
      const r = await api('/api/order');
      if (r.orders.length) { orders = r.orders; ls.set('orders', orders); draw(); }
    } catch { /* oflayn */ }
  }
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-rcpt-order]');
  if (!b) return;
  const id = b.dataset.rcptOrder;
  const order = (S.lastOrder?.id === id && S.lastOrder) || ls.get('orders', []).find((o) => o.id === id);
  if (!order) return;
  const d = await pickImage();
  if (!d) return;
  b.disabled = true;
  b.textContent = '…';
  try {
    await uploadReceipt(order, d);
    if (S.lastOrder?.id === id) S.lastOrder.receipt = true;
    haptic.ok();
    toast(t('receiptSent'));
    if (current() === 'success') renderSuccess(); else renderOrders();
  } catch { haptic.err(); toast(t('receiptFail'), true); b.disabled = false; b.textContent = `📎 ${t('sendReceipt')}`; }
});
$('#orders-refresh').addEventListener('click', () => { haptic.soft(); renderOrders(); });

// ---------- Yuklash ----------
async function loadMenu() {
  try {
    const r = await api('/api/menu');
    S.menu = r.menu;
    S.settings = r.settings;
    for (const id of Object.keys(S.cart)) if (!itemById(id)) delete S.cart[id];
    renderHeader();
    renderMenu();
    updateActionbar();
  } catch (e) {
    $('#menu-list').innerHTML = `<div class="empty-state"><div class="big">📡</div><h4>${t('loadFail')}</h4><p>${esc(e.message)}</p><button class="chip-btn" onclick="location.reload()">↻ ${t('retry')}</button></div>`;
  }
}
loadMenu();
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.menu) loadMenu(); });
