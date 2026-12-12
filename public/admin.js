const tg = window.Telegram?.WebApp;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const money = (n) => `${fmt(n)} so'm`;
const imgUrl = (id) => (/^https:/.test(id) ? id : `/api/image?id=${encodeURIComponent(id)}`);
const UNITS = { skewer: 'six', portion: 'porsiya', piece: 'dona', kg: 'kg', l: 'litr' };
const ST = {
  new: 'Yangi', accepted: 'Qabul qilindi', cooking: 'Tayyorlanmoqda', delivering: "Yo'lda", ready: 'Tayyor', done: 'Yakunlandi', cancelled: 'Bekor qilindi',
};

const A = { token: localStorage.getItem('bs_admin') || '', menu: null, settings: null, env: {}, orders: [], filter: 'active', tab: 'orders' };

if (tg) {
  tg.ready(); tg.expand();
  document.documentElement.classList.toggle('dark', tg.colorScheme === 'dark');
  try { tg.setHeaderColor('#0b0b0c'); } catch { /* */ }
} else if (matchMedia('(prefers-color-scheme: dark)').matches) document.documentElement.classList.add('dark');

async function api(action, data = {}) {
  const r = await fetch('/api/admin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Admin-Token': A.token, 'X-Tg-Init-Data': tg?.initData || '' },
    body: JSON.stringify({ action, ...data }),
  });
  const j = await r.json().catch(() => ({ ok: false, error: `Server xatosi (${r.status})` }));
  if (r.status === 401 && action !== 'login') { logout(); throw new Error('Qayta kiring'); }
  if (!j.ok) throw new Error(j.error || 'Xatolik');
  return j;
}

let tt;
function toast(msg, err = false) {
  const el = $('#toast');
  el.textContent = msg; el.classList.toggle('err', err); el.classList.add('show');
  clearTimeout(tt); tt = setTimeout(() => el.classList.remove('show'), 2600);
}
const haptic = (t = 'light') => tg?.HapticFeedback?.impactOccurred?.(t);

// ---------- Kirish ----------
function logout() {
  A.token = ''; localStorage.removeItem('bs_admin');
  $('#main').classList.add('hidden'); $('#login').classList.remove('hidden');
}
$('#logout').onclick = logout;
$('#login-form').onsubmit = async (e) => {
  e.preventDefault();
  const btn = e.target.querySelector('button');
  btn.disabled = true;
  try {
    const r = await api('login', { password: $('#pw').value });
    A.token = r.token; localStorage.setItem('bs_admin', r.token);
    await start();
  } catch (err) { toast(err.message, true); $('#pw').classList.add('err'); }
  btn.disabled = false;
};

async function start() {
  const r = await api('getAll');
  A.menu = r.menu; A.settings = r.settings; A.env = r.env;
  $('#login').classList.add('hidden'); $('#main').classList.remove('hidden');
  $('#a-title').textContent = A.settings.name;
  renderMenu(); renderSettings();
  await loadOrders(true);
  setInterval(() => loadOrders(false), 15000);
}

// ---------- Tablar ----------
$('.a-nav').onclick = (e) => {
  const b = e.target.closest('[data-tab]'); if (!b) return;
  haptic();
  A.tab = b.dataset.tab;
  $$('.a-nav button').forEach((x) => x.classList.toggle('on', x === b));
  $$('.a-tab').forEach((x) => x.classList.toggle('hidden', x.id !== `tab-${A.tab}`));
  window.scrollTo(0, 0);
  if (A.tab === 'orders') loadOrders(false);
};

// ---------- Buyurtmalar ----------
function beep() {
  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.18].forEach((d) => {
      const o = ac.createOscillator(); const g = ac.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(ac.destination);
      g.gain.setValueAtTime(0.2, ac.currentTime + d); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + d + 0.15);
      o.start(ac.currentTime + d); o.stop(ac.currentTime + d + 0.16);
    });
  } catch { /* */ }
}

async function loadOrders(first) {
  try {
    const r = await api('listOrders');
    const prevIds = new Set(A.orders.map((o) => o.id));
    const fresh = r.orders.filter((o) => !prevIds.has(o.id) && o.status === 'new');
    A.orders = r.orders;
    if (!first && fresh.length) { beep(); tg?.HapticFeedback?.notificationOccurred?.('success'); toast(`🔔 Yangi buyurtma #${fresh[0].id}`); }
    renderOrders();
  } catch (e) { if (first) toast(e.message, true); }
}

const isToday = (ts) => new Date(ts + 5 * 3600000).toISOString().slice(0, 10) === new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 10);
const timeStr = (ts) => new Date(ts).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

const FILTERS = [
  ['active', 'Faol', (o) => !['done', 'cancelled'].includes(o.status)],
  ['new', 'Yangi', (o) => o.status === 'new'],
  ['today', 'Bugun', (o) => isToday(o.createdAt)],
  ['done', 'Yakunlangan', (o) => o.status === 'done'],
  ['cancelled', 'Bekor', (o) => o.status === 'cancelled'],
  ['all', 'Hammasi', () => true],
];

function actions(o) {
  const b = (st, label, cls = '') => `<button class="${cls}" data-st="${st}" data-id="${o.id}">${label}</button>`;
  if (o.status === 'new') return b('accepted', '✅ Qabul qilish', 'pri') + b('cancelled', '❌ Bekor', 'no');
  if (['done', 'cancelled'].includes(o.status)) return '';
  const next = o.type === 'delivery' ? b('delivering', "🚗 Yo'lga chiqdi") : b('ready', '🛍 Tayyor');
  return (o.status === 'accepted' ? b('cooking', '🔥 Tayyorlanmoqda') : '') + next + b('done', '🎉 Yakunlandi', 'ok') + b('cancelled', '❌', 'no');
}

function renderOrders() {
  const today = A.orders.filter((o) => isToday(o.createdAt) && o.status !== 'cancelled');
  const newCount = A.orders.filter((o) => o.status === 'new').length;
  const badge = $('#new-badge');
  badge.textContent = newCount; badge.classList.toggle('hidden', !newCount);
  const f = FILTERS.find((x) => x[0] === A.filter);
  const list = A.orders.filter(f[2]);
  $('#tab-orders').innerHTML = `
    <div class="stats">
      <div class="stat ${newCount ? 'hot' : ''}"><small>Yangi</small><b>${newCount}</b></div>
      <div class="stat"><small>Bugun</small><b>${today.length} ta</b></div>
      <div class="stat"><small>Bugungi tushum</small><b>${fmt(today.reduce((s, o) => s + o.total, 0))}</b></div>
    </div>
    <div class="chips">${FILTERS.map(([id, label, fn]) => `<button class="chip ${A.filter === id ? 'on' : ''}" data-filter="${id}">${label} · ${A.orders.filter(fn).length}</button>`).join('')}</div>
    ${list.length ? list.map((o) => {
      const c = o.customer;
      return `<div class="o-card ${o.status === 'new' ? 'new' : ''}">
        <div class="order-top"><div><b>#${o.id}</b><small>${timeStr(o.createdAt)} · ${o.type === 'delivery' ? '🚚 Yetkazib berish' : '🛍 Olib ketish'}</small></div><span class="st ${o.status}">${ST[o.status]}</span></div>
        <div class="o-meta">
          <div>👤 ${esc(c.name)}${o.tgUser?.username ? ` · <a href="https://t.me/${esc(o.tgUser.username)}">@${esc(o.tgUser.username)}</a>` : ''}</div>
          <div>📞 <a href="tel:${esc(c.phone.replace(/[^\d+]/g, ''))}">${esc(c.phone)}</a></div>
          ${o.type === 'delivery' && c.address ? `<div>📍 ${esc(c.address)}</div>` : ''}
          ${c.location ? `<div>🗺 <a href="https://maps.google.com/?q=${c.location.lat},${c.location.lng}" target="_blank">Xaritada ochish</a></div>` : ''}
          ${c.comment ? `<div>💬 ${esc(c.comment)}</div>` : ''}
          <div>${o.payment === 'card' ? "💳 Karta orqali o'tkazma" : '💵 Naqd pul'}</div>
          ${o.payment === 'card' ? (o.receipt ? `<a class="rcpt" href="${imgUrl(o.receipt)}" target="_blank"><img src="${imgUrl(o.receipt)}" alt="" /><span>🧾 To'lov cheki — ko'rish uchun bosing</span></a>` : '<div class="muted">🧾 Chek hali yuborilmagan</div>') : ''}
        </div>
        <div class="o-items">
          ${o.items.map((l) => `<div class="row"><span>${esc(l.name.uz || l.name.ru)} × ${l.qty}</span><span>${money(l.sum)}</span></div>`).join('')}
          ${o.type === 'delivery' ? `<div class="row"><span>Yetkazib berish</span><span>haydovchi bilan kelishiladi</span></div>` : ''}
          <div class="row t"><span>Jami</span><span>${money(o.total)}</span></div>
        </div>
        <div class="o-actions">${actions(o)}</div>
      </div>`;
    }).join('') : `<div class="empty-state"><div class="big">🧾</div><h4>Buyurtmalar yo'q</h4><p>Yangi buyurtmalar shu yerda va Telegram botda paydo bo'ladi.</p></div>`}`;
}

$('#tab-orders').onclick = async (e) => {
  const f = e.target.closest('[data-filter]');
  if (f) { A.filter = f.dataset.filter; haptic(); renderOrders(); return; }
  const b = e.target.closest('[data-st]');
  if (!b) return;
  if (b.dataset.st === 'cancelled' && !confirm(`#${b.dataset.id} buyurtmani bekor qilasizmi?`)) return;
  b.disabled = true; haptic('medium');
  try {
    const r = await api('setStatus', { id: b.dataset.id, status: b.dataset.st });
    A.orders = A.orders.map((o) => (o.id === r.order.id ? r.order : o));
    renderOrders();
    toast(`#${r.order.id}: ${ST[r.order.status]}`);
  } catch (err) { toast(err.message, true); b.disabled = false; }
};

// ---------- Menyu ----------
async function saveMenu(msg = 'Saqlandi ✓') {
  const r = await api('saveMenu', { menu: A.menu });
  A.menu = r.menu;
  renderMenu();
  toast(msg);
}

function renderMenu() {
  const { categories, items } = A.menu;
  $('#tab-menu').innerHTML = `
    <button class="cta center" id="add-item" style="margin-bottom:14px">＋ Yangi taom qo'shish</button>
    ${categories.map((c, ci) => {
      const list = items.filter((i) => i.cat === c.id);
      return `<div class="m-cat">
        <div class="m-cat-head"><h3>${esc(c.icon)} ${esc(c.name.uz)} <span class="muted" style="font-size:13px;font-weight:500">· ${list.length}</span></h3>
          <button class="link" data-editcat="${ci}">Tahrirlash</button></div>
        ${list.map((i) => `
          <div class="m-row ${i.available ? '' : 'off'}">
            <div class="ord"><button data-up="${i.id}">▲</button><button data-down="${i.id}">▼</button></div>
            ${i.image ? `<div class="thumb"><img src="${imgUrl(i.image)}" alt="" /></div>` : `<div class="thumb empty">${esc(c.icon || '🍽')}</div>`}
            <div class="info" data-edit="${i.id}"><b>${i.popular ? '🔥 ' : ''}${esc(i.name.uz)}</b><small>${money(i.price)} / ${UNITS[i.unit]}${i.available ? '' : ' · tugagan'}</small></div>
            <label class="switch" title="Mavjud"><input type="checkbox" data-avail="${i.id}" ${i.available ? 'checked' : ''} /><span></span></label>
          </div>`).join('') || '<p class="muted" style="margin:4px">Bu bo\'limda hali taom yo\'q</p>'}
      </div>`;
    }).join('')}
    <button class="add-cat" id="add-cat">＋ Yangi bo'lim qo'shish</button>`;
}

$('#tab-menu').onclick = async (e) => {
  const t = e.target;
  if (t.closest('#add-item')) return editItem(null);
  if (t.closest('#add-cat')) return editCat(-1);
  const ec = t.closest('[data-editcat]'); if (ec) return editCat(Number(ec.dataset.editcat));
  const ed = t.closest('[data-edit]'); if (ed) return editItem(ed.dataset.edit);
  const up = t.closest('[data-up]'); const dn = t.closest('[data-down]');
  if (up || dn) {
    const id = (up || dn).dataset[up ? 'up' : 'down'];
    const items = A.menu.items;
    const idx = items.findIndex((i) => i.id === id);
    const cat = items[idx].cat;
    let j = idx;
    do { j += up ? -1 : 1; } while (j >= 0 && j < items.length && items[j].cat !== cat);
    if (j < 0 || j >= items.length) return;
    [items[idx], items[j]] = [items[j], items[idx]];
    haptic();
    renderMenu();
    try { await saveMenu('Tartib saqlandi ✓'); } catch (err) { toast(err.message, true); }
  }
};
$('#tab-menu').onchange = async (e) => {
  const a = e.target.closest('[data-avail]');
  if (!a) return;
  const it = A.menu.items.find((i) => i.id === a.dataset.avail);
  it.available = a.checked;
  haptic();
  try { await saveMenu(a.checked ? 'Menyuda ko‘rinadi ✓' : 'Tugagan deb belgilandi'); } catch (err) { toast(err.message, true); }
};

// --- Sheet ---
function openSheet(html) {
  $('#sheet-content').innerHTML = html;
  $('#sheet').classList.add('open');
  document.body.style.overflow = 'hidden';
}
function closeSheet() { $('#sheet').classList.remove('open'); document.body.style.overflow = ''; }
$('#sheet').addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeSheet(); });

function resizeImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const max = 1000;
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      let q = 0.84; let url = c.toDataURL('image/jpeg', q);
      while (url.length > 900000 && q > 0.4) { q -= 0.1; url = c.toDataURL('image/jpeg', q); }
      URL.revokeObjectURL(img.src);
      resolve(url);
    };
    img.onerror = () => reject(new Error("Rasmni o'qib bo'lmadi"));
    img.src = URL.createObjectURL(file);
  });
}

function editItem(id) {
  const orig = id ? A.menu.items.find((i) => i.id === id) : null;
  const it = orig ? structuredClone(orig) : { id: '', cat: A.menu.categories[0]?.id, name: { uz: '', ru: '' }, desc: { uz: '', ru: '' }, price: '', unit: 'portion', image: '', available: true, popular: false };
  const photoHtml = () => (it.image
    ? `<img src="${imgUrl(it.image)}" alt="" /><button type="button" class="ph-del" data-delimg>✕</button><span class="ph-change">📷 Almashtirish</span>`
    : '<div class="ph-hint"><span>📷</span>Rasm yuklash</div>');
  openSheet(`<form class="sheet-body form" id="item-form">
    <h3>${orig ? 'Taomni tahrirlash' : 'Yangi taom'}</h3>
    <div class="photo-pick" id="pick">${photoHtml()}</div>
    <div class="field"><label>Nomi (o'zbekcha) *</label><input class="input" name="nuz" value="${esc(it.name.uz)}" required /></div>
    <div class="field"><label>Nomi (ruscha)</label><input class="input" name="nru" value="${esc(it.name.ru)}" /></div>
    <div class="field"><label>Tavsif (o'zbekcha)</label><textarea class="input" name="duz" rows="2">${esc(it.desc.uz)}</textarea></div>
    <div class="field"><label>Tavsif (ruscha)</label><textarea class="input" name="dru" rows="2">${esc(it.desc.ru)}</textarea></div>
    <div class="grid2">
      <div class="field"><label>Narxi (so'm) *</label><input class="input" name="price" inputmode="numeric" value="${esc(it.price)}" required /></div>
      <div class="field"><label>O'lchov</label><select class="input" name="unit">${Object.entries(UNITS).map(([k, v]) => `<option value="${k}" ${it.unit === k ? 'selected' : ''}>1 ${v}</option>`).join('')}</select></div>
    </div>
    <div class="field"><label>Bo'lim</label><select class="input" name="cat">${A.menu.categories.map((c) => `<option value="${c.id}" ${it.cat === c.id ? 'selected' : ''}>${esc(c.icon)} ${esc(c.name.uz)}</option>`).join('')}</select></div>
    <div class="block" style="padding:4px 14px">
      <div class="form-row"><div class="lbl"><b>Mavjud</b><small>O'chirsangiz "Tugagan" deb ko'rinadi</small></div><label class="switch"><input type="checkbox" name="available" ${it.available ? 'checked' : ''} /><span></span></label></div>
      <div class="form-row"><div class="lbl"><b>🔥 Hit</b><small>Mashhur taom belgisi</small></div><label class="switch"><input type="checkbox" name="popular" ${it.popular ? 'checked' : ''} /><span></span></label></div>
    </div>
    <div class="btn-row">${orig ? '<button type="button" class="btn-del" id="del-item">O‘chirish</button>' : ''}<button class="cta center" type="submit">Saqlash</button></div>
  </form>`);

  const pick = $('#pick');
  pick.onclick = (e) => {
    if (e.target.closest('[data-delimg]')) { e.stopPropagation(); it.image = ''; pick.innerHTML = photoHtml(); return; }
    const f = $('#file'); f.value = '';
    f.onchange = async () => {
      const file = f.files[0]; if (!file) return;
      pick.classList.add('loading');
      try {
        const dataUrl = await resizeImage(file);
        const r = await api('uploadImage', { dataUrl });
        it.image = r.id; pick.innerHTML = photoHtml(); toast('Rasm yuklandi ✓');
      } catch (err) { toast(err.message, true); }
      pick.classList.remove('loading');
    };
    f.click();
  };
  const priceEl = $('[name=price]');
  priceEl.oninput = () => { const d = priceEl.value.replace(/\D/g, ''); priceEl.value = d ? fmt(d) : ''; };
  priceEl.oninput();

  $('#del-item')?.addEventListener('click', async () => {
    if (!confirm(`"${it.name.uz}" taomini o'chirasizmi?`)) return;
    A.menu.items = A.menu.items.filter((x) => x.id !== id);
    try { await saveMenu("O'chirildi"); closeSheet(); } catch (err) { toast(err.message, true); }
  });
  $('#item-form').onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    it.name = { uz: fd.get('nuz').trim(), ru: fd.get('nru').trim() };
    it.desc = { uz: fd.get('duz').trim(), ru: fd.get('dru').trim() };
    it.price = Number(String(fd.get('price')).replace(/\D/g, ''));
    it.unit = fd.get('unit'); it.cat = fd.get('cat');
    it.available = fd.get('available') === 'on'; it.popular = fd.get('popular') === 'on';
    if (!it.name.uz || !it.price) return toast('Nomi va narxini kiriting', true);
    if (orig) A.menu.items = A.menu.items.map((x) => (x.id === id ? it : x));
    else { it.id = `d${Date.now().toString(36)}`; A.menu.items.push(it); }
    try { await saveMenu(); closeSheet(); haptic('medium'); } catch (err) { toast(err.message, true); }
  };
}

function editCat(idx) {
  const orig = A.menu.categories[idx];
  const c = orig ? structuredClone(orig) : { id: '', name: { uz: '', ru: '' }, icon: '🍽' };
  const count = orig ? A.menu.items.filter((i) => i.cat === orig.id).length : 0;
  openSheet(`<form class="sheet-body form" id="cat-form">
    <h3>${orig ? "Bo'limni tahrirlash" : "Yangi bo'lim"}</h3>
    <div class="grid2" style="grid-template-columns:90px 1fr">
      <div class="field"><label>Belgi</label><input class="input" name="icon" value="${esc(c.icon)}" maxlength="4" style="text-align:center;font-size:22px" /></div>
      <div class="field"><label>Nomi (o'zbekcha) *</label><input class="input" name="nuz" value="${esc(c.name.uz)}" required /></div>
    </div>
    <div class="field"><label>Nomi (ruscha)</label><input class="input" name="nru" value="${esc(c.name.ru)}" /></div>
    ${orig ? `<div class="btn-row" style="margin-bottom:8px"><button type="button" class="chip" data-move="-1">▲ Yuqoriga</button><button type="button" class="chip" data-move="1">▼ Pastga</button></div>` : ''}
    <div class="btn-row">${orig ? '<button type="button" class="btn-del" id="del-cat">O‘chirish</button>' : ''}<button class="cta center" type="submit">Saqlash</button></div>
  </form>`);
  $('#cat-form').onclick = async (e) => {
    const mv = e.target.closest('[data-move]');
    if (!mv) return;
    const j = idx + Number(mv.dataset.move);
    if (j < 0 || j >= A.menu.categories.length) return;
    const cs = A.menu.categories; [cs[idx], cs[j]] = [cs[j], cs[idx]];
    try { await saveMenu('Tartib saqlandi ✓'); closeSheet(); } catch (err) { toast(err.message, true); }
  };
  $('#del-cat')?.addEventListener('click', async () => {
    if (count) return toast(`Avval bu bo'limdagi ${count} ta taomni o'chiring yoki boshqa bo'limga o'tkazing`, true);
    if (!confirm("Bo'limni o'chirasizmi?")) return;
    A.menu.categories.splice(idx, 1);
    try { await saveMenu("O'chirildi"); closeSheet(); } catch (err) { toast(err.message, true); }
  });
  $('#cat-form').onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    c.name = { uz: fd.get('nuz').trim(), ru: fd.get('nru').trim() };
    c.icon = fd.get('icon').trim();
    if (!c.name.uz) return toast('Nomini kiriting', true);
    if (orig) A.menu.categories[idx] = c;
    else { c.id = `c${Date.now().toString(36)}`; A.menu.categories.push(c); }
    try { await saveMenu(); closeSheet(); } catch (err) { toast(err.message, true); }
  };
}

// ---------- Sozlamalar ----------
function renderSettings() {
  const s = A.settings;
  const inp = (name, label, val, extra = '') => `<div class="field"><label>${label}</label><input class="input" name="${name}" value="${esc(val)}" ${extra} /></div>`;
  const sw = (name, title, sub) => `<div class="form-row"><div class="lbl"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</div><label class="switch"><input type="checkbox" name="${name}" ${s[name] ? 'checked' : ''} /><span></span></label></div>`;
  const num = (name, label) => inp(name, label, s[name] ? fmt(s[name]) : '0', 'inputmode="numeric" data-num');
  $('#tab-settings').innerHTML = `<form id="set-form">
    <div class="block-title">Buyurtmalar</div>
    <div class="block" style="padding:4px 14px">${sw('acceptOrders', 'Buyurtma qabul qilish', "O'chirsangiz, mijozlar buyurtma bera olmaydi")}</div>

    <div class="block-title">Restoran</div>
    <div class="block">
      ${inp('name', 'Nomi', s.name)}
      ${inp('tagline.uz', 'Qisqa tavsif (UZ)', s.tagline.uz)}
      ${inp('tagline.ru', 'Qisqa tavsif (RU)', s.tagline.ru)}
      ${inp('phone', 'Telefon', s.phone, 'type="tel"')}
      ${inp('address.uz', 'Manzil (UZ)', s.address.uz)}
      ${inp('address.ru', 'Manzil (RU)', s.address.ru)}
      ${inp('mapUrl', 'Xarita havolasi (Google/Yandex)', s.mapUrl, 'placeholder="https://..."')}
    </div>

    <div class="block-title">Ish vaqti</div>
    <div class="block"><div class="grid2">${inp('openTime', 'Ochilish', s.openTime, 'type="time"')}${inp('closeTime', 'Yopilish', s.closeTime, 'type="time"')}</div>
      <small class="muted">Ikkalasi bir xil bo'lsa — 24 soat ochiq.</small></div>

    <div class="block-title">Yetkazib berish</div>
    <div class="block">
      <div style="margin:-6px 0 8px">${sw('deliveryEnabled', 'Yetkazib berish')}${sw('pickupEnabled', 'Olib ketish')}</div>
      ${num('minOrder', "Minimal buyurtma (so'm, 0 = yo'q)")}
      <small class="muted" style="display:block;margin:-4px 2px 10px">Yetkazib berish narxi buyurtmaga qo'shilmaydi — mijoz haydovchi bilan kelishadi.</small>
      <div class="grid2">${inp('deliveryTime.uz', 'Yetkazish vaqti (UZ)', s.deliveryTime.uz)}${inp('deliveryTime.ru', 'Yetkazish vaqti (RU)', s.deliveryTime.ru)}</div>
    </div>

    <div class="block-title">To'lov</div>
    <div class="block">
      <div style="margin:-6px 0 8px">${sw('cashEnabled', 'Naqd pul')}${sw('cardEnabled', "Karta orqali o'tkazma", 'Click, Payme, Uzum va boshqalar')}</div>
      ${inp('cardNumber', 'Karta raqami', s.cardNumber, 'inputmode="numeric"')}
      ${inp('cardHolder', 'Karta egasi', s.cardHolder)}
      ${inp('cardNote.uz', "Mijozga izoh (UZ)", s.cardNote.uz)}
      ${inp('cardNote.ru', "Mijozga izoh (RU)", s.cardNote.ru)}
    </div>
    <div class="save-bar"><button class="cta center" type="submit">Sozlamalarni saqlash</button></div>
  </form>

  <div class="block-title">Telegram bot</div>
  <div class="block">
    <div class="env">
      <div><span>Bot tokeni</span><b>${A.env.bot ? '✅' : '❌ yo‘q'}</b></div>
      <div><span>Buyurtma oluvchilar (chat ID)</span><b>${A.env.owners ? `✅ ${A.env.owners} ta` : '❌ yo‘q'}</b></div>
      <div><span>Ma'lumotlar bazasi</span><b>${A.env.redis ? '✅' : '⚠️ sinov rejimi'}</b></div>
      <div><span>Ulangan manzil</span><b style="font-weight:600;font-size:12.5px;word-break:break-all;text-align:right">${esc(s.appUrl || '—')}</b></div>
    </div>
    <button class="cta center" id="connect-bot" style="margin-top:14px">🔗 Botni shu saytga ulash</button>
    <button class="btn-sec" id="test-bot">📨 Sinov xabarini yuborish</button>
    <p class="muted" style="font-size:12.5px;margin:10px 2px 0">"Botni ulash" tugmasi botdagi «Menyu» tugmasini shu saytga bog'laydi va buyurtma tugmalarini ishga tushiradi. Saytning manzili o'zgarsa, qayta bosing.</p>
  </div>`;

  $$('[data-num]').forEach((el) => { el.oninput = () => { const d = el.value.replace(/\D/g, ''); el.value = d ? fmt(d) : ''; }; });
  $('#set-form').onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const patch = {};
    for (const el of e.target.elements) {
      if (!el.name) continue;
      let v = el.type === 'checkbox' ? el.checked : el.value;
      if (el.dataset.num !== undefined) v = Number(String(v).replace(/\D/g, '')) || 0;
      if (el.name.includes('.')) { const [k, l] = el.name.split('.'); patch[k] = { ...(patch[k] || s[k]), [l]: v }; } else patch[el.name] = v;
    }
    void fd;
    try {
      const r = await api('saveSettings', { settings: patch });
      A.settings = r.settings; $('#a-title').textContent = A.settings.name;
      toast('Sozlamalar saqlandi ✓'); haptic('medium');
    } catch (err) { toast(err.message, true); }
  };
  $('#connect-bot').onclick = async (e) => {
    e.target.disabled = true;
    try {
      const r = await api('connectBot', { appUrl: location.origin });
      A.settings.appUrl = location.origin;
      renderSettings();
      toast(`✅ @${r.username} ulandi!`);
    } catch (err) { toast(err.message, true); }
    e.target.disabled = false;
  };
  $('#test-bot').onclick = async (e) => {
    e.target.disabled = true;
    try { await api('testBot'); toast('Xabar yuborildi — Telegramni tekshiring ✓'); } catch (err) { toast(err.message, true); }
    e.target.disabled = false;
  };
}

// ---------- Boshlash ----------
(async () => {
  if (A.token || tg?.initData) {
    try { await start(); return; } catch { /* */ }
  }
  $('#login').classList.remove('hidden');
})();
