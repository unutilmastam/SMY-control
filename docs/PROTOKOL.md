# SMY Control ↔ loyiha ulanish protokoli (v1)

SMY Control — markaziy boshqaruv tizimi. Har bir loyiha (masalan BARFF Diler) o'zi SMY ga
murojaat qiladi; SMY loyihaga ulanmaydi. Shu sabab loyiha boshqa hostingda bo'lishi mumkin.

## 1. Loyihani qo'shish

SMY Control → **Loyihalar** → **Loyiha qo'shish**. Keyin **Ulash** tugmasi loyihaning `.env`
fayliga yoziladigan 4 qatorni beradi:

```
SMY_URL=https://smy.itcode.uz
SMY_PROJECT=barff
SMY_PUBLIC_KEY=<ochiq kalit, 43 belgi>
SMY_CONNECT_KEY=<ulash kaliti — faqat bir marta ko'rsatiladi>
```

`SMY_CONNECT_KEY` maxfiy: chatga, GitHub ga yozilmaydi. Yo'qolsa — **Yangi kalit** (eskisi
darhol bekor bo'ladi).

## 2. Sinxronlash so'rovi

Loyiha har ~5 daqiqada:

```
POST {SMY_URL}/api/v1/connect/sync
Content-Type: application/json
X-Smy-Project: barff
X-Smy-Time: 1766500000000            (unix ms, 13 raqam)
X-Smy-Signature: <hex HMAC-SHA256(SMY_CONNECT_KEY, "<X-Smy-Time>.<tana matni>")>
```

Tana (`packages/shared/src/connect.ts` → `syncRequestSchema`), hamma qismi ixtiyoriy,
`appVersion` dan tashqari:

```json
{
  "appVersion": "1.4.0+abc1234",
  "configVersion": 12,
  "health": { ... },
  "usage": { ... },
  "system": { ... },
  "region": { "dataDate": "...", "blocked": [] }
}
```

Birinchi ulanishda loyiha `import` qismini ham yuboradi (`projectImportSchema`): o'zidagi obuna
holati (`installId`, `paidUntil`, `graceDays`, blok, tarif, oylik to'lov), to'lovlar tarixi va
sozlamalar (hudud, "Ilova haqida", tozalash menyulari, USB kalit izi). SMY uni **faqat bir marta**
qabul qiladi; javobda `imported: true` kelgach loyiha `import` ni yubormaydi.

Qoidalar:

- vaqt farqi ≤ 5 daqiqa (javob `CLOCK_SKEW` da SMY vaqti bor — soatni to'g'irlash uchun);
- har bir so'rov vaqti oldingisidan katta bo'lishi shart (qayta yuborish himoyasi);
- tana ≤ 256 KB;
- imzo, loyiha nomi yoki kalit noto'g'ri bo'lsa — bir xil `401` (sabab aytilmaydi).

## 3. Javob

```json
{
  "serverTime": "2026-12-23T10:00:00.000Z",
  "license": "smy1.<payload>.<imzo>",
  "publicKey": "<ochiq kalit>",
  "config": {
    "version": 13,
    "navHidden": false,
    "region": { ... },
    "about": { ... },
    "setupControls": { ... },
    "resetKeyHash": null,
    "resetKeyCreatedAt": null
  },
  "imported": true
}
```

## 4. Litsenziyani tekshirish (loyiha tomonida)

`license` = `smy1.<base64url(JSON)>.<base64url(Ed25519 imzo)>`. Imzo `smy1.<base64url(JSON)>`
matni ustida. Ochiq kalit — Ed25519 JWK ning `x` qiymati (`SMY_PUBLIC_KEY`).

Node.js da (tashqi kutubxonasiz):

```ts
import { createPublicKey, verify } from 'node:crypto';

const key = createPublicKey({ key: { kty: 'OKP', crv: 'Ed25519', x: SMY_PUBLIC_KEY }, format: 'jwk' });
const [prefix, body, sig] = token.split('.');
const ok = prefix === 'smy1' &&
  verify(null, Buffer.from(`smy1.${body}`), key, Buffer.from(sig, 'base64url'));
const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
```

`payload`: `pid` (loyiha), `iid` (o'rnatish), `plan`, `paidUntil`, `graceDays`, `manualLock`,
`lockReason`, `monthlyFee`, `iat`.

Loyiha qoidalari:

- faqat imzosi to'g'ri va `pid` o'ziniki bo'lgan litsenziyani qabul qiladi;
- `iat` saqlangandan kichik bo'lsa — eskisi, e'tiborsiz;
- oxirgi litsenziyani bazada saqlaydi: SMY vaqtincha ishlamasa ham `paidUntil + graceDays`
  gacha ishlaydi;
- `manualLock = true` — darhol to'xtaydi (`lockReason` ko'rsatiladi);
- loyiha SMY da o'chirilgan (faol emas) bo'lsa ham `manualLock = true` keladi.

## 5. Xavfsizlik

- Ulash kaliti SMY bazasida shifrlangan (AES-256-GCM, `SETTINGS_ENCRYPTION_KEY`).
- Litsenziya maxfiy kaliti faqat SMY serverida (bazada shifrlangan); loyihada faqat ochiq kalit.
- Loyiha hech qachon SMY ga parol yoki foydalanuvchi ma'lumotini yubormaydi — faqat hisobot.
