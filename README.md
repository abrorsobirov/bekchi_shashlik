# 🔥 Bekchi Shashlik — Telegram Mini App

Mijozlar Telegram ichida menyuni ko'radi, savatga taom qo'shadi va buyurtma beradi.
Buyurtma darhol egasining Telegramiga keladi. Admin panelda taomlar, rasmlar, narxlar va sozlamalar boshqariladi.

## Imkoniyatlar
**Mijoz uchun:** Shashliklar va Milliy taomlar alohida bo'limlarda · qidiruv · o'zbek/rus tili ·
savat · yetkazib berish yoki olib ketish · telefonni bir tugma bilan yuborish · joylashuv yuborish ·
naqd yoki karta orqali o'tkazma (karta raqamini nusxalash) · buyurtma holatini kuzatish.

**Egasi uchun:** har bir yangi buyurtma botga keladi (tugmalar: Qabul qilish / Tayyorlanmoqda / Yo'lda / Yakunlandi / Bekor) ·
mijozga holat haqida avtomatik xabar boradi · mijoz botga yozgan xabar (masalan, to'lov cheki) sizga keladi, «Reply» qilsangiz javobingiz mijozga boradi ·
admin panel: buyurtmalar, bugungi tushum, yangi buyurtma ovozi, taom qo'shish/tahrirlash/rasm yuklash, "tugagan" belgisi, ish vaqti, yetkazish narxi, karta raqami.

---

## 📱 Mini App'ni botga ulash (qadamma-qadam)

### 1-usul (eng oson) — admin panel orqali
1. Telefon yoki kompyuterda brauzerni oching va sayt manzilining oxiriga `/admin` qo'shib kiring.
   Masalan: `https://bekchi-shashlik.vercel.app/admin`
2. Parolni kiriting (siz bergan `ADMIN_PASSWORD`).
3. Pastdagi **⚙️ Sozlamalar** bo'limiga o'ting.
4. Eng pastdagi **🔗 Botni shu saytga ulash** tugmasini bosing.
5. "✅ @botingiz ulandi!" degan yozuv chiqadi. Tayyor!
6. Telegramda botingizni oching → `/start` yozing → **🍢 Menyuni ochish** tugmasi chiqadi.
   Yozuv maydonining chap tomonida **Menyu** tugmasi ham paydo bo'ladi.
7. Xuddi shu yerda **📨 Sinov xabarini yuborish** tugmasini bosib, buyurtmalar sizga kelishini tekshiring.

### 2-usul — BotFather orqali (bot profilida "Ochish" tugmasi uchun)
1. Telegramda **@BotFather** ni oching.
2. `/mybots` yozing → botingizni tanlang.
3. **Bot Settings** → **Configure Mini App** → **Enable Mini App** ni bosing.
4. BotFather manzil so'raydi — sayt manzilini yuboring (masalan `https://bekchi-shashlik.vercel.app`).
5. Endi botingiz profilida **Open App / Ochish** tugmasi chiqadi va `https://t.me/BOTINGIZ?startapp` havolasi ishlaydi —
   bu havolani Instagram, Telegram kanal va boshqa joylarga qo'yishingiz mumkin.
6. (Ixtiyoriy) **Bot Settings** → **Menu Button** → **Configure menu button** → manzilni yuboring → tugma nomini yozing (masalan `Menyu`).

> Admin panelni Telegram ichida ochsangiz (botda `/start` → **⚙️ Admin panel**), parol so'ralmaydi — siz egasi sifatida tanilasiz.

---

## 🔐 Xavfsizlik
- Bot tokeni chatda yuborilgan bo'lsa, keyinchalik **@BotFather** → `/mybots` → bot → **API Token** → **Revoke current token** orqali yangilang
  va yangi tokenni Vercel'dagi `BOT_TOKEN` ga kiriting, so'ng admin paneldan "Botni ulash"ni qayta bosing.
- Admin parolini hech kimga bermang.

Texnik ma'lumot va deploy tartibi: [CLAUDE.md](CLAUDE.md).
