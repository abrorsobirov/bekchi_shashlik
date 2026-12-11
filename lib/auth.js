import crypto from 'node:crypto';
import { BOT_TOKEN, ownerIds, validateInitData } from './telegram.js';
import { header, httpError } from './http.js';

const PASSWORD = process.env.ADMIN_PASSWORD || '';
const SECRET = `${PASSWORD}::${BOT_TOKEN}::bekchi`;

function sign(payload) {
  return crypto.createHmac('sha256', SECRET).update(payload).digest('hex');
}

export function checkPassword(pw) {
  if (!PASSWORD) throw httpError(400, "ADMIN_PASSWORD o'rnatilmagan");
  const a = crypto.createHash('sha256').update(String(pw || '')).digest();
  const b = crypto.createHash('sha256').update(PASSWORD).digest();
  return crypto.timingSafeEqual(a, b);
}

export function issueToken(days = 30) {
  const exp = String(Date.now() + days * 86400000);
  return `${exp}.${sign(exp)}`;
}

function tokenValid(token) {
  if (!token || !PASSWORD) return false;
  const [exp, sig] = String(token).split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const good = sign(exp);
  return good.length === sig.length && crypto.timingSafeEqual(Buffer.from(good), Buffer.from(sig));
}

// Admin: parol bilan olingan token YOKI egasining Telegram akkaunti (OWNER_CHAT_ID)
export function isAdmin(req) {
  if (tokenValid(header(req, 'x-admin-token'))) return true;
  const v = validateInitData(header(req, 'x-tg-init-data'));
  if (v?.user && ownerIds().includes(String(v.user.id))) return true;
  return false;
}

export function requireAdmin(req) {
  if (!isAdmin(req)) throw httpError(401, 'Kirish taqiqlangan');
}
