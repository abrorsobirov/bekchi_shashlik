# Bekchi Shashlik — Telegram Mini App

Loyiha nomi (Vercel): **bekchi-shashlik**
Production manzil: https://bekchi-shashlik.vercel.app (admin: /admin)
Telegram bot: @bekchi_shashlik_bot
Egasi: Abror (dasturchi emas — tushuntirishlar oddiy o'zbek tilida bo'lsin).

## Tuzilma
- `public/` — statik sahifalar: `index.html` + `app.js` (mijoz mini app), `admin.html` + `admin.js` (admin panel), `i18n.js` (UZ/RU matnlar).
- `api/` — Vercel serverless funksiyalari (Hobby rejada 12 tadan oshmasin): `menu`, `order`, `admin`, `image`, `bot` (Telegram webhook).
- `lib/` — umumiy kod: `store.js` (Upstash Redis REST, kalit bo'lmasa lokal `.data/db.json`), `data.js`, `notify.js`, `telegram.js`, `auth.js`, `defaults.js` (boshlang'ich menyu/sozlamalar).
- Tashqi npm paketlar yo'q, build bosqichi yo'q (`vercel.json` → `outputDirectory: public`).

## Environment variables (Vercel → Production)
| Nomi | Izoh |
|---|---|
| `BOT_TOKEN` | BotFather bergan token |
| `OWNER_CHAT_ID` | Buyurtma keladigan Telegram chat ID (vergul bilan bir nechta) |
| `ADMIN_PASSWORD` | `/admin` sahifasi paroli |
| `UPSTASH_REDIS_REST_URL` | Upstash Redis REST URL |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis REST token |

Hech qachon bu qiymatlarni repoga commit qilmang.

## Lokal sinov
```bash
ADMIN_PASSWORD=test npm run dev   # http://localhost:3000 va /admin
```

## Deploy tartibi
1. Env o'zgaruvchilarni (bir marta) qo'shish (2026-12-11 da qo'shilgan):
   ```bash
   npx vercel link --yes --project bekchi-shashlik --token "$VERCEL_TOKEN"
   printf '%s' "$BOT_TOKEN" | npx vercel env add BOT_TOKEN production --token "$VERCEL_TOKEN"
   # ... OWNER_CHAT_ID, ADMIN_PASSWORD, UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN ham shunday
   ```
2. Production deploy:
   ```bash
   npx vercel deploy --prod --yes --token "$VERCEL_TOKEN"
   ```
3. Deploydan keyin `https://<manzil>/admin` → Sozlamalar → **"Botni shu saytga ulash"** (webhook + Menyu tugmasi o'rnatiladi).
4. Manzil o'zgarsa 3-qadamni takrorlang.
