import crypto from 'node:crypto';
import { createOrder, userOrders, getOrder, saveOrder } from '../lib/data.js';
import { kv } from '../lib/store.js';
import { notifyOwners, notifyCustomer, sendReceipt } from '../lib/notify.js';
import { validateInitData } from '../lib/telegram.js';
import { readBody, send, fail, header, httpError } from '../lib/http.js';

const strip = (o) => ({
  id: o.id, createdAt: o.createdAt, status: o.status, type: o.type, payment: o.payment,
  items: o.items, subtotal: o.subtotal, deliveryFee: o.deliveryFee, total: o.total,
  key: o.key, receipt: Boolean(o.receipt),
});

export default async function handler(req, res) {
  try {
    const auth = validateInitData(header(req, 'x-tg-init-data'));
    if (req.method === 'GET') {
      if (!auth?.user) return send(res, 200, { ok: true, orders: [] });
      const orders = await userOrders(auth.user.id);
      return send(res, 200, { ok: true, orders: orders.map(strip) });
    }
    if (req.method !== 'POST') throw httpError(405, 'Method not allowed');
    const body = await readBody(req);
    if (body.action === 'receipt') {
      const order = await getOrder(String(body.id || '').replace(/\D/g, ''));
      const owner = order && ((order.key && body.key === order.key) || (auth?.user && order.tgUser?.id === auth.user.id));
      if (!owner) throw httpError(403, 'forbidden');
      const data = String(body.dataUrl || '');
      const m = data.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
      if (!m || data.length > 3_000_000) throw httpError(400, 'bad_image');
      const imgId = `r${Date.now().toString(36)}${crypto.randomBytes(3).toString('hex')}`;
      await kv.set(`img:${imgId}`, data);
      order.receipt = imgId;
      order.receiptAt = Date.now();
      await saveOrder(order);
      await sendReceipt(order, Buffer.from(m[2], 'base64'));
      return send(res, 200, { ok: true });
    }
    const { order, settings } = await createOrder(body, auth?.user || null);
    await notifyOwners(order, settings);
    await notifyCustomer(order, settings);
    send(res, 200, { ok: true, order: strip(order) });
  } catch (e) {
    fail(res, e);
  }
}
