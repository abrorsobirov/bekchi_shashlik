import { getMenu, getSettings, publicSettings } from '../lib/data.js';
import { send, fail } from '../lib/http.js';

export default async function handler(req, res) {
  try {
    const [menu, settings] = await Promise.all([getMenu(), getSettings()]);
    send(res, 200, { ok: true, menu, settings: publicSettings(settings), serverTime: Date.now() });
  } catch (e) {
    fail(res, e);
  }
}
