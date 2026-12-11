import { createOrder, userOrders } from '../lib/data.js';
import { notifyOwners, notifyCustomer } from '../lib/notify.js';
import { validateInitData } from '../lib/telegram.js';
import { readBody, send, fail, header, httpError } from '../lib/http.js';

const strip = (o) => ({
  id: o.id, createdAt: o.createdAt, status: o.status, type: o.type, payment: o.payment,
  items: o.items, subtotal: o.subtotal, deliveryFee: o.deliveryFee, total: o.total,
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
    const { order, settings } = await createOrder(body, auth?.user || null);
    await notifyOwners(order, settings);
    await notifyCustomer(order, settings);
    send(res, 200, { ok: true, order: strip(order) });
  } catch (e) {
    fail(res, e);
  }
}
