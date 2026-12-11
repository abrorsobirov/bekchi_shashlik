import crypto from 'node:crypto';

export const BOT_TOKEN = process.env.BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || '';

export function ownerIds() {
  return String(process.env.OWNER_CHAT_ID || '')
    .split(/[,\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export async function tg(method, params = {}) {
  if (!BOT_TOKEN) throw new Error('BOT_TOKEN kiritilmagan');
  const r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const j = await r.json().catch(() => ({ ok: false, description: `HTTP ${r.status}` }));
  if (!j.ok) throw new Error(`Telegram ${method}: ${j.description}`);
  return j.result;
}

export async function tgPhoto(chatId, buf, caption, extra = {}) {
  const fd = new FormData();
  fd.append('chat_id', String(chatId));
  fd.append('caption', caption);
  fd.append('parse_mode', 'HTML');
  for (const [k, v] of Object.entries(extra)) fd.append(k, typeof v === 'string' ? v : JSON.stringify(v));
  fd.append('photo', new Blob([buf], { type: 'image/jpeg' }), 'chek.jpg');
  try {
    const r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendPhoto`, { method: 'POST', body: fd });
    const j = await r.json();
    if (!j.ok) console.warn('sendPhoto', j.description);
    return j.ok ? j.result : null;
  } catch (e) { console.warn(e.message); return null; }
}

export async function tgSafe(method, params) {
  try { return await tg(method, params); } catch (e) { console.warn(e.message); return null; }
}

// Telegram Mini App initData ni tekshirish (https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app)
export function validateInitData(initData, maxAgeSec = 7 * 24 * 3600) {
  if (!initData || !BOT_TOKEN) return null;
  try {
    const params = new URLSearchParams(initData);
    const hash = params.get('hash');
    if (!hash) return null;
    params.delete('hash');
    const dataCheck = [...params.entries()]
      .map(([k, v]) => `${k}=${v}`)
      .sort()
      .join('\n');
    const secret = crypto.createHmac('sha256', 'WebAppData').update(BOT_TOKEN).digest();
    const calc = crypto.createHmac('sha256', secret).update(dataCheck).digest('hex');
    if (calc.length !== hash.length || !crypto.timingSafeEqual(Buffer.from(calc), Buffer.from(hash))) return null;
    const authDate = parseInt(params.get('auth_date') || '0', 10);
    if (maxAgeSec && Date.now() / 1000 - authDate > maxAgeSec) return null;
    const user = params.get('user') ? JSON.parse(params.get('user')) : null;
    return { user, authDate };
  } catch {
    return null;
  }
}

export function webhookSecret() {
  return crypto.createHash('sha256').update(`whk:${BOT_TOKEN}`).digest('hex').slice(0, 48);
}

export function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
