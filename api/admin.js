import crypto from 'node:crypto';
import { getMenu, getSettings, saveSettings, sanitizeMenu, listOrders } from '../lib/data.js';
import { setJSON, kv } from '../lib/store.js';
import { setStatus } from '../lib/notify.js';
import { checkPassword, issueToken, requireAdmin } from '../lib/auth.js';
import { tg, ownerIds, webhookSecret, BOT_TOKEN } from '../lib/telegram.js';
import { readBody, send, fail, httpError } from '../lib/http.js';

export default async function handler(req, res) {
  try {
    if (req.method !== 'POST') throw httpError(405, 'Method not allowed');
    const body = await readBody(req);
    const { action } = body;

    if (action === 'login') {
      if (!checkPassword(body.password)) {
        await new Promise((r) => setTimeout(r, 800));
        throw httpError(401, "Parol noto'g'ri");
      }
      return send(res, 200, { ok: true, token: issueToken() });
    }

    requireAdmin(req);

    switch (action) {
      case 'me':
        return send(res, 200, { ok: true });

      case 'getAll': {
        const [menu, settings] = await Promise.all([getMenu(), getSettings()]);
        return send(res, 200, {
          ok: true, menu, settings,
          env: { bot: Boolean(BOT_TOKEN), owners: ownerIds().length, redis: Boolean(process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL) },
        });
      }

      case 'saveMenu': {
        const old = await getMenu();
        const menu = sanitizeMenu(body.menu);
        await setJSON('menu', menu);
        const keep = new Set(menu.items.map((i) => i.image).filter(Boolean));
        for (const i of old.items) if (i.image && !/^https:/.test(i.image) && !keep.has(i.image)) await kv.del(`img:${i.image}`).catch(() => {});
        return send(res, 200, { ok: true, menu });
      }

      case 'uploadImage': {
        const data = String(body.dataUrl || '');
        if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(data)) throw httpError(400, "Rasm formati noto'g'ri");
        if (data.length > 1_400_000) throw httpError(400, 'Rasm juda katta');
        const id = `i${Date.now().toString(36)}${crypto.randomBytes(3).toString('hex')}`;
        await kv.set(`img:${id}`, data);
        return send(res, 200, { ok: true, id });
      }

      case 'saveSettings': {
        const settings = await saveSettings(body.settings || {});
        return send(res, 200, { ok: true, settings });
      }

      case 'listOrders': {
        const orders = await listOrders(Math.min(500, Number(body.limit) || 200));
        return send(res, 200, { ok: true, orders });
      }

      case 'setStatus': {
        const order = await setStatus(String(body.id), String(body.status));
        return send(res, 200, { ok: true, order });
      }

      case 'connectBot': {
        const appUrl = String(body.appUrl || '').replace(/\/+$/, '');
        if (!/^https:\/\/[^\s/]+$/.test(appUrl)) throw httpError(400, "Bot faqat https:// manzilga ulanadi (Vercel'dagi manzildan oching)");
        await tg('setWebhook', {
          url: `${appUrl}/api/bot`,
          secret_token: webhookSecret(),
          allowed_updates: ['message', 'callback_query'],
          drop_pending_updates: true,
        });
        await tg('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Menyu', web_app: { url: appUrl } } });
        await tg('setMyCommands', { commands: [{ command: 'start', description: 'Menyuni ochish / Открыть меню' }] });
        for (const id of ownerIds()) {
          await tg('setChatMenuButton', { chat_id: Number(id), menu_button: { type: 'web_app', text: 'Menyu', web_app: { url: appUrl } } }).catch(() => {});
        }
        await saveSettings({ appUrl });
        const me = await tg('getMe');
        return send(res, 200, { ok: true, username: me.username });
      }

      case 'testBot': {
        const ids = ownerIds();
        if (!ids.length) throw httpError(400, "OWNER_CHAT_ID o'rnatilmagan");
        for (const id of ids) await tg('sendMessage', { chat_id: id, text: '✅ Sinov xabari: bot ishlayapti! Yangi buyurtmalar shu yerga keladi.' });
        return send(res, 200, { ok: true });
      }

      default:
        throw httpError(400, "Noma'lum amal");
    }
  } catch (e) {
    fail(res, e);
  }
}
