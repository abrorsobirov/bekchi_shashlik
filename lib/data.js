import crypto from 'node:crypto';
import { kv, getJSON, setJSON, assertStorage } from './store.js';
import { DEFAULT_MENU, DEFAULT_SETTINGS, STATUSES, UNITS } from './defaults.js';
import { httpError } from './http.js';

export async function getMenu() {
  assertStorage();
  let menu = await getJSON('menu');
  if (!menu) {
    menu = structuredClone(DEFAULT_MENU);
    await setJSON('menu', menu);
  }
  return menu;
}

export async function getSettings() {
  assertStorage();
  const s = (await getJSON('settings')) || {};
  return { ...structuredClone(DEFAULT_SETTINGS), ...s };
}

export function publicSettings(s) {
  const { appUrl, ...rest } = s;
  return { ...rest, ...openState(s) };
}

// Toshkent vaqti (UTC+5)
function tashkentMinutes(d = new Date()) {
  const t = new Date(d.getTime() + 5 * 3600000);
  return t.getUTCHours() * 60 + t.getUTCMinutes();
}
const toMin = (hhmm) => {
  const [h, m] = String(hhmm || '0:0').split(':').map((x) => parseInt(x, 10) || 0);
  return h * 60 + m;
};
export function openState(s) {
  const now = tashkentMinutes();
  const o = toMin(s.openTime);
  const c = toMin(s.closeTime);
  let open;
  if (o === c) open = true; // 24/7
  else if (o < c) open = now >= o && now < c;
  else open = now >= o || now < c; // yarim tundan keyin yopiladi
  return { isOpen: open && s.acceptOrders !== false };
}

const str = (v, max = 300) => String(v ?? '').trim().slice(0, max);
const loc = (v, max = 300) => ({ uz: str(v?.uz, max), ru: str(v?.ru, max) });

export function sanitizeMenu(menu) {
  if (!menu || !Array.isArray(menu.categories) || !Array.isArray(menu.items)) throw httpError(400, "Menyu noto'g'ri");
  const categories = menu.categories.slice(0, 50).map((c) => ({
    id: str(c.id, 40) || `c${crypto.randomBytes(4).toString('hex')}`,
    name: loc(c.name, 60),
    icon: str(c.icon, 8),
  }));
  const catIds = new Set(categories.map((c) => c.id));
  const items = menu.items.slice(0, 500).map((i) => ({
    id: str(i.id, 40) || `d${crypto.randomBytes(5).toString('hex')}`,
    cat: catIds.has(i.cat) ? i.cat : categories[0]?.id,
    name: loc(i.name, 80),
    desc: loc(i.desc, 400),
    price: Math.max(0, Math.round(Number(i.price) || 0)),
    unit: UNITS[i.unit] ? i.unit : 'portion',
    image: /^https:\/\/images\.(pexels|unsplash)\.com\/[\w\-./?=&%]+$/.test(String(i.image || ''))
      ? String(i.image).slice(0, 300)
      : str(i.image, 60).replace(/[^a-zA-Z0-9_-]/g, ''),
    available: i.available !== false,
    popular: Boolean(i.popular),
  }));
  return { categories, items };
}

const SETTING_NUMS = ['deliveryFee', 'freeDeliveryFrom', 'minOrder'];
const SETTING_BOOLS = ['acceptOrders', 'deliveryEnabled', 'pickupEnabled', 'cashEnabled', 'cardEnabled'];
const SETTING_LOC = ['tagline', 'address', 'deliveryTime', 'cardNote'];
const SETTING_STR = ['name', 'phone', 'mapUrl', 'openTime', 'closeTime', 'cardNumber', 'cardHolder', 'appUrl'];

export async function saveSettings(patch) {
  const cur = await getSettings();
  const next = { ...cur };
  for (const k of SETTING_NUMS) if (k in patch) next[k] = Math.max(0, Math.round(Number(patch[k]) || 0));
  for (const k of SETTING_BOOLS) if (k in patch) next[k] = Boolean(patch[k]);
  for (const k of SETTING_LOC) if (k in patch) next[k] = loc(patch[k], 400);
  for (const k of SETTING_STR) if (k in patch) next[k] = str(patch[k], 300);
  await setJSON('settings', next);
  return next;
}

// ---- Buyurtmalar ----
export async function getOrder(id) {
  return getJSON(`order:${id}`);
}
export async function saveOrder(o) {
  await setJSON(`order:${o.id}`, o);
}

export async function listOrders(limit = 200) {
  const ids = await kv.lrange('orders', 0, limit - 1);
  if (!ids?.length) return [];
  const raw = await kv.mget(ids.map((i) => `order:${i}`));
  return raw.filter(Boolean).map((r) => (typeof r === 'string' ? JSON.parse(r) : r));
}

export async function userOrders(uid, limit = 30) {
  const ids = await kv.lrange(`user_orders:${uid}`, 0, limit - 1);
  if (!ids?.length) return [];
  const raw = await kv.mget(ids.map((i) => `order:${i}`));
  return raw.filter(Boolean).map((r) => (typeof r === 'string' ? JSON.parse(r) : r));
}

export async function createOrder(input, tgUser) {
  const [menu, settings] = await Promise.all([getMenu(), getSettings()]);
  if (!openState(settings).isOpen) throw httpError(400, 'closed');

  const byId = new Map(menu.items.map((i) => [i.id, i]));
  const lines = [];
  for (const row of Array.isArray(input.items) ? input.items.slice(0, 100) : []) {
    const item = byId.get(String(row.id));
    const qty = Math.min(99, Math.max(0, parseInt(row.qty, 10) || 0));
    if (!item || !qty) continue;
    if (!item.available) throw httpError(400, 'unavailable');
    lines.push({ id: item.id, name: item.name, price: item.price, unit: item.unit, qty, sum: item.price * qty });
  }
  if (!lines.length) throw httpError(400, 'empty');

  const type = input.type === 'pickup' ? 'pickup' : 'delivery';
  if (type === 'delivery' && !settings.deliveryEnabled) throw httpError(400, 'no_delivery');
  if (type === 'pickup' && !settings.pickupEnabled) throw httpError(400, 'no_pickup');
  const payment = input.payment === 'card' ? 'card' : 'cash';
  if (payment === 'card' && !settings.cardEnabled) throw httpError(400, 'no_card');
  if (payment === 'cash' && !settings.cashEnabled) throw httpError(400, 'no_cash');

  const subtotal = lines.reduce((s, l) => s + l.sum, 0);
  if (subtotal < (settings.minOrder || 0)) throw httpError(400, 'min_order');
  // Yetkazib berish narxi buyurtmaga qo'shilmaydi: mijoz haydovchi bilan kelishadi
  const deliveryFee = 0;

  const name = str(input.name, 80);
  const phone = str(input.phone, 30);
  const address = str(input.address, 300);
  if (!name || phone.replace(/\D/g, '').length < 9) throw httpError(400, 'contact');
  if (type === 'delivery' && !address && !input.location) throw httpError(400, 'address');

  let location = null;
  if (input.location && Number.isFinite(+input.location.lat) && Number.isFinite(+input.location.lng)) {
    location = { lat: +(+input.location.lat).toFixed(6), lng: +(+input.location.lng).toFixed(6) };
  }

  const seq = await kv.incr('order_seq');
  const order = {
    id: String(1000 + seq),
    createdAt: Date.now(),
    status: 'new',
    type,
    payment,
    items: lines,
    subtotal,
    deliveryFee,
    total: subtotal + deliveryFee,
    customer: { name, phone, address, location, comment: str(input.comment, 500) },
    lang: input.lang === 'ru' ? 'ru' : 'uz',
    tgUser: tgUser ? { id: tgUser.id, username: tgUser.username || '', first_name: tgUser.first_name || '', last_name: tgUser.last_name || '' } : null,
    key: crypto.randomBytes(8).toString('hex'),
    receipt: '',
    ownerMessages: [],
    history: [{ status: 'new', at: Date.now() }],
  };
  await saveOrder(order);
  await kv.lpush('orders', order.id);
  if (tgUser?.id) await kv.lpush(`user_orders:${tgUser.id}`, order.id);
  return { order, settings };
}

export { STATUSES, UNITS };
