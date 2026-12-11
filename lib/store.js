// Ma'lumotlar ombori: Upstash Redis (REST). Kalitlar bo'lmasa — lokal sinov uchun xotira/fayl.
import fs from 'node:fs';
import path from 'node:path';

const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '';
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '';

export const hasRedis = Boolean(REDIS_URL && REDIS_TOKEN);

async function redis(args) {
  const r = await fetch(REDIS_URL.replace(/\/$/, ''), {
    method: 'POST',
    headers: { Authorization: `Bearer ${REDIS_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  const j = await r.json().catch(() => ({ error: `Redis HTTP ${r.status}` }));
  if (j.error) throw new Error(`Redis: ${j.error}`);
  return j.result;
}

// ---- Lokal (dev) ombor ----
const DEV_FILE = path.join(process.cwd(), '.data', 'db.json');
let mem = null;
function memLoad() {
  if (mem) return mem;
  try { mem = JSON.parse(fs.readFileSync(DEV_FILE, 'utf8')); } catch { mem = {}; }
  return mem;
}
function memSave() {
  if (process.env.VERCEL) return;
  try {
    fs.mkdirSync(path.dirname(DEV_FILE), { recursive: true });
    fs.writeFileSync(DEV_FILE, JSON.stringify(mem));
  } catch { /* ignore */ }
}
const local = {
  async get(k) { const m = memLoad(); return m[k] ?? null; },
  async set(k, v) { const m = memLoad(); m[k] = String(v); memSave(); return 'OK'; },
  async del(k) { const m = memLoad(); delete m[k]; memSave(); return 1; },
  async incr(k) { const m = memLoad(); m[k] = String((parseInt(m[k] || '0', 10) || 0) + 1); memSave(); return parseInt(m[k], 10); },
  async lpush(k, v) { const m = memLoad(); const a = m[k] ? JSON.parse(m[k]) : []; a.unshift(String(v)); m[k] = JSON.stringify(a); memSave(); return a.length; },
  async lrange(k, s, e) { const m = memLoad(); const a = m[k] ? JSON.parse(m[k]) : []; return a.slice(s, e === -1 ? undefined : e + 1); },
  async mget(keys) { const m = memLoad(); return keys.map((k) => m[k] ?? null); },
};

const remote = {
  get: (k) => redis(['GET', k]),
  set: (k, v) => redis(['SET', k, String(v)]),
  del: (k) => redis(['DEL', k]),
  incr: (k) => redis(['INCR', k]),
  lpush: (k, v) => redis(['LPUSH', k, String(v)]),
  lrange: (k, s, e) => redis(['LRANGE', k, String(s), String(e)]),
  mget: (keys) => (keys.length ? redis(['MGET', ...keys]) : Promise.resolve([])),
};

export const kv = hasRedis ? remote : local;

export function assertStorage() {
  if (!hasRedis && process.env.VERCEL) {
    const e = new Error("Ma'lumotlar bazasi ulanmagan: UPSTASH_REDIS_REST_URL va UPSTASH_REDIS_REST_TOKEN kiritilmagan");
    e.status = 500;
    throw e;
  }
}

export async function getJSON(k, fallback = null) {
  const v = await kv.get(k);
  if (v == null) return fallback;
  try { return typeof v === 'string' ? JSON.parse(v) : v; } catch { return fallback; }
}
export const setJSON = (k, v) => kv.set(k, JSON.stringify(v));
