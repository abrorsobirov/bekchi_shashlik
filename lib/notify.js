import { tg, tgSafe, tgPhoto, ownerIds, esc } from './telegram.js';
import { getOrder, saveOrder, getSettings, STATUSES, UNITS } from './data.js';
import { httpError } from './http.js';

export const money = (n) => `${String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} so'm`;

function fmtTime(ts) {
  const d = new Date(ts + 5 * 3600000);
  const p = (x) => String(x).padStart(2, '0');
  return `${p(d.getUTCDate())}.${p(d.getUTCMonth() + 1)} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

export function ownerText(o, settings) {
  const st = STATUSES[o.status];
  const c = o.customer;
  const lines = [];
  lines.push(`<b>🧾 Buyurtma #${o.id}</b>  ·  ${st.emoji} <b>${st.uz}</b>`);
  lines.push(`🕒 ${fmtTime(o.createdAt)}`);
  lines.push('');
  for (const l of o.items) {
    lines.push(`• ${esc(l.name.uz || l.name.ru)} — ${l.qty} ${UNITS[l.unit]?.uz || ''} × ${money(l.price)} = <b>${money(l.sum)}</b>`);
  }
  lines.push('');
  lines.push(`Taomlar: ${money(o.subtotal)}`);
  if (o.type === 'delivery') lines.push('Yetkazib berish: haydovchi bilan kelishiladi (jamiga qo\'shilmagan)');
  lines.push(`<b>💰 Jami: ${money(o.total)}</b>`);
  lines.push(`To'lov: ${o.payment === 'card' ? "💳 Karta orqali o'tkazma" : '💵 Naqd pul'}`);
  lines.push('');
  lines.push(o.type === 'delivery' ? '🚚 <b>Yetkazib berish</b>' : '🛍 <b>Olib ketish</b>');
  lines.push(`👤 ${esc(c.name)}`);
  lines.push(`📞 ${esc(c.phone)}`);
  if (o.tgUser) {
    const u = o.tgUser;
    lines.push(`✈️ ${u.username ? '@' + esc(u.username) : `<a href="tg://user?id=${u.id}">${esc(u.first_name || 'Telegram')}</a>`}`);
  }
  if (o.type === 'delivery') {
    if (c.address) lines.push(`📍 ${esc(c.address)}`);
    if (c.location) lines.push(`🗺 <a href="https://maps.google.com/?q=${c.location.lat},${c.location.lng}">Xaritada ochish</a>`);
  }
  if (c.comment) lines.push(`💬 ${esc(c.comment)}`);
  if (o.payment === 'card') lines.push(o.receipt ? '🧾 Chek: <b>yuborilgan ✅</b>' : '🧾 Chek: hali yuborilmagan');
  return lines.join('\n');
}

export function ownerKeyboard(o) {
  const b = (text, st) => ({ text, callback_data: `st:${o.id}:${st}` });
  const done = ['done', 'cancelled'].includes(o.status);
  if (done) return { inline_keyboard: [] };
  const rows = [];
  if (o.status === 'new') rows.push([b('✅ Qabul qilish', 'accepted'), b('❌ Bekor qilish', 'cancelled')]);
  else {
    const next = o.type === 'delivery' ? b("🚗 Yo'lga chiqdi", 'delivering') : b('🛍 Tayyor', 'ready');
    rows.push([b('🔥 Tayyorlanmoqda', 'cooking'), next]);
    rows.push([b('🎉 Yakunlandi', 'done'), b('❌ Bekor', 'cancelled')]);
  }
  return { inline_keyboard: rows };
}

export async function notifyOwners(order, settings) {
  const text = ownerText(order, settings);
  const sent = [];
  for (const chatId of ownerIds()) {
    const m = await tgSafe('sendMessage', {
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      link_preview_options: { is_disabled: true },
      reply_markup: ownerKeyboard(order),
    });
    if (m) sent.push({ chat_id: chatId, message_id: m.message_id });
    if (order.customer.location && m) {
      await tgSafe('sendLocation', {
        chat_id: chatId,
        latitude: order.customer.location.lat,
        longitude: order.customer.location.lng,
        reply_parameters: { message_id: m.message_id },
      });
    }
  }
  order.ownerMessages = sent;
  await saveOrder(order);
}

const CUSTOMER_MSG = {
  uz: {
    new: (o) => `Buyurtmangiz #${o.id} qabul qilindi! Tez orada operator tasdiqlaydi.`,
    accepted: (o) => `✅ Buyurtma #${o.id} tasdiqlandi. Tayyorlashni boshlaymiz!`,
    cooking: (o) => `🔥 Buyurtma #${o.id} tayyorlanmoqda.`,
    delivering: (o) => `🚗 Buyurtma #${o.id} yo'lda! Kuryer tez orada yetib boradi.`,
    ready: (o) => `🛍 Buyurtma #${o.id} tayyor! Kelib olib ketishingiz mumkin.`,
    done: (o) => `🎉 Buyurtma #${o.id} yakunlandi. Yoqimli ishtaha! Bizni tanlaganingiz uchun rahmat.`,
    cancelled: (o) => `❌ Buyurtma #${o.id} bekor qilindi. Savollar bo'lsa, bizga qo'ng'iroq qiling.`,
  },
  ru: {
    new: (o) => `Ваш заказ #${o.id} принят! Оператор скоро подтвердит его.`,
    accepted: (o) => `✅ Заказ #${o.id} подтверждён. Начинаем готовить!`,
    cooking: (o) => `🔥 Заказ #${o.id} готовится.`,
    delivering: (o) => `🚗 Заказ #${o.id} в пути! Курьер скоро будет у вас.`,
    ready: (o) => `🛍 Заказ #${o.id} готов! Можете забрать.`,
    done: (o) => `🎉 Заказ #${o.id} завершён. Приятного аппетита! Спасибо, что выбрали нас.`,
    cancelled: (o) => `❌ Заказ #${o.id} отменён. Если есть вопросы — позвоните нам.`,
  },
};

export async function notifyCustomer(order, settings) {
  if (!order.tgUser?.id) return;
  const lang = order.lang === 'ru' ? 'ru' : 'uz';
  let text = CUSTOMER_MSG[lang][order.status]?.(order);
  if (!text) return;
  if (order.status === 'new' && order.payment === 'card' && settings?.cardNumber) {
    text += lang === 'ru'
      ? `\n\n💳 Сумма к оплате: <b>${money(order.total).replace("so'm", 'сум')}</b>\nКарта: <code>${esc(settings.cardNumber)}</code> (${esc(settings.cardHolder)})\nПосле оплаты отправьте скриншот чека сюда.`
      : `\n\n💳 To'lov summasi: <b>${money(order.total)}</b>\nKarta: <code>${esc(settings.cardNumber)}</code> (${esc(settings.cardHolder)})\nTo'lovdan so'ng chek rasmini shu yerga yuboring.`;
  }
  await tgSafe('sendMessage', { chat_id: order.tgUser.id, text, parse_mode: 'HTML' });
}

export async function sendReceipt(order, buf) {
  const caption = `🧾 <b>To'lov cheki</b> · Buyurtma #${order.id}\n💰 ${money(order.total)}\n👤 ${esc(order.customer.name)} · ${esc(order.customer.phone)}`;
  for (const m of order.ownerMessages || []) {
    await tgPhoto(m.chat_id, buf, caption, { reply_parameters: { message_id: m.message_id, allow_sending_without_reply: true } });
  }
  if (!order.ownerMessages?.length) for (const id of ownerIds()) await tgPhoto(id, buf, caption);
  const settings = await getSettings();
  for (const m of order.ownerMessages || []) {
    await tgSafe('editMessageText', {
      chat_id: m.chat_id, message_id: m.message_id, text: ownerText(order, settings), parse_mode: 'HTML',
      link_preview_options: { is_disabled: true }, reply_markup: ownerKeyboard(order),
    });
  }
  if (order.tgUser?.id) {
    await tgSafe('sendMessage', { chat_id: order.tgUser.id, text: order.lang === 'ru' ? `✅ Чек по заказу #${order.id} получен. Спасибо!` : `✅ #${order.id} buyurtma cheki qabul qilindi. Rahmat!` });
  }
}

export async function setStatus(id, status) {
  if (!STATUSES[status]) throw httpError(400, "Noto'g'ri holat");
  const order = await getOrder(id);
  if (!order) throw httpError(404, 'Buyurtma topilmadi');
  if (order.status === status) return order;
  order.status = status;
  order.history = [...(order.history || []), { status, at: Date.now() }];
  await saveOrder(order);
  const settings = await getSettings();
  for (const m of order.ownerMessages || []) {
    await tgSafe('editMessageText', {
      chat_id: m.chat_id,
      message_id: m.message_id,
      text: ownerText(order, settings),
      parse_mode: 'HTML',
      link_preview_options: { is_disabled: true },
      reply_markup: ownerKeyboard(order),
    });
  }
  await notifyCustomer(order, settings);
  return order;
}

export { tg };
