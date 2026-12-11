import { kv } from '../lib/store.js';
import { getQuery } from '../lib/http.js';

export default async function handler(req, res) {
  const id = String(getQuery(req).id || '').replace(/[^a-zA-Z0-9_-]/g, '');
  const data = id ? await kv.get(`img:${id}`).catch(() => null) : null;
  const m = typeof data === 'string' && data.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
  if (!m) {
    res.statusCode = 404;
    res.end('Not found');
    return;
  }
  res.statusCode = 200;
  res.setHeader('Content-Type', m[1]);
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.end(Buffer.from(m[2], 'base64'));
}
