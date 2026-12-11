// Telegram webhook: /start, buyurtma holati tugmalari, mijoz <-> egasi yozishmasi
import { getSettings, userOrders } from '../lib/data.js';
import { setStatus } from '../lib/notify.js';
import { kv } from '../lib/store.js';
import { tgSafe, ownerIds, webhookSecret, esc } from '../lib/telegram.js';
import { readBody, header } from '../lib/http.js';

const ok = (res) => { res.statusCode = 200; res.end('ok'); };

export default async function handler(req, res) {
  if (req.method !== 'POST') return ok(res);
  if (header(req, 'x-telegram-bot-api-secret-token') !== webhookSecret()) { res.statusCode = 401; return res.end('no'); }
  try {
    const u = await readBody(req);
    const owners = ownerIds();

    if (u.callback_query) {
      const q = u.callback_query;
      const m = String(q.data || '').match(/^st:(\w+):(\w+)$/);
      if (!m || !owners.includes(String(q.from.id))) {
        await tgSafe('answerCallbackQuery', { callback_query_id: q.id, text: 'Ruxsat yo‘q' });
        return ok(res);
      }
      try {
        await setStatus(m[1], m[2]);
        await tgSafe('answerCallbackQuery', { callback_query_id: q.id, text: 'Holat yangilandi ✅' });
      } catch (e) {
        await tgSafe('answerCallbackQuery', { callback_query_id: q.id, text: e.message.slice(0, 190), show_alert: true });
      }
      return ok(res);
    }

    const msg = u.message;
    if (!msg || msg.chat?.type !== 'private') return ok(res);
    const settings = await getSettings();
    const appUrl = settings.appUrl;
    const fromOwner = owners.includes(String(msg.from.id));
    const ru = String(msg.from.language_code || '').startsWith('ru');

    if (msg.text && msg.text.startsWith('/start')) {
      const rows = [];
      if (appUrl) rows.push([{ text: ru ? '🍢 Открыть меню' : '🍢 Menyuni ochish', web_app: { url: appUrl } }]);
      if (fromOwner && appUrl) rows.push([{ text: '⚙️ Admin panel', web_app: { url: `${appUrl}/admin.html` } }]);
      const text = ru
        ? `Добро пожаловать в <b>${esc(settings.name)}</b>! 🔥\n\nШашлыки на углях и национальные блюда с доставкой. Нажмите кнопку ниже, чтобы открыть меню и оформить заказ.`
        : `<b>${esc(settings.name)}</b>ga xush kelibsiz! 🔥\n\nOlovda pishgan shashliklar va milliy taomlar — yetkazib berish va olib ketish. Menyuni ochish uchun pastdagi tugmani bosing.`;
      await tgSafe('sendMessage', { chat_id: msg.chat.id, text, parse_mode: 'HTML', reply_markup: rows.length ? { inline_keyboard: rows } : undefined });
      return ok(res);
    }

    if (fromOwner) {
      // Egasi mijoz xabariga "reply" qilsa — javob mijozga yuboriladi
      const r = msg.reply_to_message;
      if (r) {
        const target = await kv.get(`fwd:${msg.chat.id}:${r.message_id}`);
        if (target) {
          const sent = await tgSafe('copyMessage', { chat_id: target, from_chat_id: msg.chat.id, message_id: msg.message_id });
          await tgSafe('sendMessage', { chat_id: msg.chat.id, text: sent ? '✅ Mijozga yuborildi' : '⚠️ Yuborib bo‘lmadi', reply_parameters: { message_id: msg.message_id } });
          return ok(res);
        }
      }
      if (appUrl) {
        await tgSafe('sendMessage', {
          chat_id: msg.chat.id,
          text: "Buyurtmalarni boshqarish uchun admin panelni oching. Mijoz xabariga javob berish uchun o'sha xabarga «Reply» qiling.",
          reply_markup: { inline_keyboard: [[{ text: '⚙️ Admin panel', web_app: { url: `${appUrl}/admin.html` } }]] },
        });
      }
      return ok(res);
    }

    // Mijoz xabari (masalan, to'lov cheki) — egasiga uzatamiz
    const last = (await userOrders(msg.from.id, 1).catch(() => []))[0];
    const who = `${esc([msg.from.first_name, msg.from.last_name].filter(Boolean).join(' '))}${msg.from.username ? ' (@' + esc(msg.from.username) + ')' : ''}`;
    for (const chatId of owners) {
      await tgSafe('sendMessage', {
        chat_id: chatId,
        parse_mode: 'HTML',
        text: `💬 <b>Mijozdan xabar</b>: ${who}${last ? `\nOxirgi buyurtma: #${last.id} (${last.total.toLocaleString('ru-RU')} so'm)` : ''}\n<i>Javob berish uchun pastdagi xabarga «Reply» qiling.</i>`,
      });
      const copied = await tgSafe('copyMessage', { chat_id: chatId, from_chat_id: msg.chat.id, message_id: msg.message_id });
      if (copied) await kv.set(`fwd:${chatId}:${copied.message_id}`, msg.chat.id);
    }
    await tgSafe('sendMessage', {
      chat_id: msg.chat.id,
      text: ru ? '✅ Сообщение отправлено ресторану. Скоро ответим!' : '✅ Xabaringiz restoranga yuborildi. Tez orada javob beramiz!',
    });
  } catch (e) {
    console.error(e);
  }
  return ok(res);
}
