# PROGRESS — SMY Control

## S16 — Konkurs: alohida oyna + zavod paneli hisoblari (2026-12-30)

**Qilindi**

- Konkurs oynasi to'liq ekran, SMY menyusi, loyiha tanlovi va pastki panel ko'rinmaydi; "← SMY" tugmasi bilan qaytiladi.
- Yangi "Zavod hisobi" bo'limi: zavod egasi uchun login/parol yaratish, ruxsatlar (tasdiqlash, Excel,
  g'olib aniqlash, e'lon), kirishni o'chirish, parolni almashtirish, hamma qurilmadan chiqarish, o'chirish.
  Login/parol yaratilgach ekranda ko'rsatiladi (nusxalash tugmasi).
- Proksi ro'yxatiga `panel-users` yo'llari qo'shildi.
- Zavod egasi konkurs serverining `/panel/` sahifasiga kiradi — SMY Control'ga kirish yo'q.

**Tekshiruv:** lint, typecheck, test, build, size (179.93 kB) — yashil.

## S15 — Konkurs oynasi (BARFF Grand Giveaway) (2026-12-30)

**Qilindi**

- Server: `modules/konkurs` — konkurs serveri manzili va ulash kaliti `settings` jadvalida (kalit shifrlangan, qaytarilmaydi).
  `/konkurs/api/*` — imzolangan proksi (HMAC: vaqt, usul, yo'l, foydalanuvchi, tana izi) konkurs serverining `/smy/v1/*` ga.
  Faqat ruxsat etilgan yo'llar uzatiladi; konkurs 401 qaytarsa SMY 502 beradi (SMY sessiyasi tushmaydi). Faqat VENDOR.
- UI: `/konkurs` sahifasi (bosh sahifadagi "Konkurs" tugmasi): Umumiy (ko'rsatkichlar, 14 kunlik grafik, to'xtatish/davom),
  Ishtirokchilar (qidiruv, holat, rasm, tasdiqlash/shubhali/bekor, CSV), G'oliblar (tasodifiy aniqlash, tarix),
  E'lon (botda xabar), Sozlamalar (bot tokeni, saqlash kanali, sanalar, ekran tekshiruvi, bot matnlari, ulanish), Jurnal.
- Ikki bosqichli lazy yuklash — boshlang'ich JS 179.92 kB.

**Tekshiruv:** lint, typecheck, test (konkurs integratsiya testi 5 ta), build, size — yashil. Lokal: SMY ↔ konkurs serveri haqiqiy imzo bilan sinaldi.

**Ochiq:** konkurs serveri hostingga qo'yilgach SMY'da manzil va kalitni kiritish.


## S9 — Yangi yil bezagi tugmasi

**Qilindi**
- `setupControls.newYear` (standart — o'chiq) — loyihaga sinxronlashda yuboriladi.
- Boshqaruv sahifasida har loyiha uchun "Yangi yil bezagi" kartasi (BARFF ham, Unutilmas Ta'm ham): qor yog'ishi, logo va tepadagi tugmalar ustida qor, sarlavhada gulchambar, tabrik.
- Matnlar uz / ўз / ru; test (App.test).

**Tekshiruv:** lint, typecheck, test, build, size (179.49 kB) — yashil.

## S8 — Unutilmas Ta'm: SINO tugmasi va agent ilovasini to'xtatish (2026-12-26)

Qilindi:

- `setupControls` ga yangi maydonlar (`packages/shared/src/reset-key.ts`): `sino`, `agent`,
  `agentNote`, `contactPhone`, `contactTelegram` (standart: hammasi yoqiq, aloqa bo'sh).
  Saqlash — mavjud `setup_controls` JSON ustuni, migratsiya shart emas.
- Boshqaruv sahifasida faqat Unutilmas Ta'm loyihasi uchun `SinoCard`: SINO tugmasini
  ko'rsatish/yashirish, agent ilovasini to'xtatish, izoh, telefon va Telegram.
- UT server sozlamani `smyConfig.setupControls` dan o'qiydi (sinxron har 5 daqiqada).

Qoldi: yo'q.

## S3 — O'z boshqaruv tizimi: BARFF izlari yo'q, profil, pochta, push, monitoring, tungi rejim (2026-12-24)

Qilindi:

- **BARFF izlari olib tashlandi:** kirish/tiklash sahifalari SMY brendida (logotip, matn,
  rasmlar), BARFF mahsulot rasmlari va logotiplari o'chirildi, ishlatilmaydigan BARFF modullari
  (buyurtma, ombor, chat, qarz, arxiv, oflayn navbat va h.k.) `packages/core` dan olib
  tashlandi. "Ilovalaringiz xavfsiz va nazorat ostida" banneri olib tashlandi. Kod nomlari:
  `SmyApp`, `createSmyApp`, `smyPwaOptions`. Push SW sarlavhasi — "SMY Control".
- **Profil:** ism, telefon, pochta (`PATCH /auth/me`), rasm yuklash (`POST/DELETE
  /auth/me/avatar`, ≤ 1.5 MB, PNG/JPEG/WebP tekshiriladi, `GET /avatar/:id`).
- **Pochta orqali parolni tiklash:** `/auth/password/forgot` + `/auth/password/reset`
  (token SHA-256, 30 daqiqa, bir martalik). SMTP sozlamasi Sozlamalar → Elektron pochta
  (Gmail/Yandex/Mail.ru/cPanel tayyor qiymatlari, sinov xati); parol shifrlangan holda saqlanadi.
- **Push ishlaydi:** VAPID kalitlari birinchi ishga tushishda avtomatik yaratiladi
  (shifrlangan, `settings`) — "server hali sozlanmagan" xatosi yo'q. Obuna, o'chirish, sinov
  (`/push/test`).
- **Bildirishnomalar:** haqiqiy jadval; turlar — loyiha ishlamay qoldi / qayta ishladi,
  obuna tugayapti (7/3/1 kun) / tugadi, to'lov, kirish (qurilma bilan), xavfsizlik. Muhimlari
  pochtaga ham (sozlamada yoqiladi). Bosilganda tegishli loyihaga o'tadi.
- **Loyihalar monitoringi:** har ~5 daqiqada loyiha `/api/v1/health` tekshiriladi; javob
  vaqti, 24 soatlik ishlash foizi, grafik; 3 marta javob bo'lmasa — ogohlantirish.
  Bosh sahifada karta + "Hozir tekshirish". Cron yurak urishi (`server-pull.sh`).
- **Faoliyat jurnali** (saralash, kun bo'yicha, CSV), **faol qurilmalar** va "hammasidan chiqish".
- **Tungi rejim:** SMY uchun alohida to'q palitra (`design/tokens.css`), Sozlamalar → Mavzu.
- **Ovoz va effektlar:** tugma, muvaffaqiyat, xato, yangi xabar, ogohlantirish ovozlari +
  bildirishnoma toasti; Sozlamalardagi "Ovoz effektlari" bilan o'chiriladi.
- Loyiha hali ulanmagan bo'lsa — "xato" o'rniga "Ulash" taklifi.
- Testlar: server integratsiya testi (profil, rasm, tiklash, push, monitoring, eslatma,
  qurilmalar) — 7 ta yangi.

Qoldi / foydalanuvchi qiladi:

- Hostingda pochta (SMTP) sozlash va profilga pochta yozish — keyin tiklash ishlaydi.
- Telefonda push'ni yoqish (Sozlamalar → Push-bildirishnomalar).

## S2 — Loyiha ma'lumotlarini ko'chirish (2026-12-24)

- Ulanish protokoliga `import` qo'shildi: loyiha birinchi ulanganda obuna holati, to'lovlar
  tarixi va sozlamalari SMY'ga bir marta ko'chiriladi (`projects.imported_at`).
- Javobda `imported` va sozlamalarda `resetKeyCreatedAt`.
- Loyiha tanlanmagan sahifalarda "Loyiha qo'shish" oynasi (kulrang bo'sh kartalar o'rniga).
- Server hostingda: https://smy.itcode.uz (S1 deploy ishladi).

## S1 — Mustaqil ombor: ilova + o'z serveri (2026-12-23)

Qilindi:

- SMY Control ilovasi BARFF omboridan alohida omborga ko'chirildi; manzil ildizda (`/`).
- O'z serveri (`apps/server`): kirish, Face ID (passkey), egasi avtomatik yaratiladi,
  loyihalar, obuna, to'lovlar, qulflash, hudud, "Ilova haqida", tozalash sozlamalari.
- Ko'p loyiha: **Loyihalar** sahifasi, sarlavhada loyiha tanlagich; barcha bo'limlar
  tanlangan loyiha bo'yicha.
- Ulanish protokoli (docs/PROTOKOL.md): loyiha imzolangan so'rov yuboradi (HMAC), SMY
  imzolangan litsenziya qaytaradi (Ed25519).
- CI (lint, typecheck, test + MySQL, build, hajm ≤ 180 KB, server ishga tushishi) va
  avtomatik deploy (`deploy` branchi + `scripts/server-pull.sh`, cPanel Cron).

Qoldi:

- S2: BARFF Diler ga ulagich (litsenziyani SMY dan olish) + mavjud obuna/to'lov
  ma'lumotlarini ko'chirish.
- S3: SMY ni BARFF dan butunlay olib tashlash.

Ochiq savollar: docs/SAVOLLAR.md.

## S4 — Ikkinchi dizayn: "Yumshoq" (neumorfizm)

- Sozlamalar → Ko'rinish → **Dizayn**: Klassik (asosiy) / Yumshoq. Tanlov qurilmada saqlanadi
  (`localStorage` `smy-design`), birinchi chizishdan oldin `index.html` da qo'llanadi.
- `<html data-design="soft">`: ranglar — `design/tokens.css` S4 bloki (kunduzgi #E9E7E3, tungi #1F2024,
  binafsha urg'u); shakl — `packages/ui/src/styles/soft.css` (bo'rtiq kartalar, botiq maydonlar,
  o'chirgich, segment, pastki menyu). Komponentlarga `ui-*` ilgak klasslari qo'shildi.
- Tuzatish: Loyihalar sahifasi to'g'ridan-to'g'ri ochilganda `smy.css` yuklanmay, karta burchaklari
  to'g'ri chiqardi — `home/parts.tsx` endi `smy.css` ni o'zi import qiladi.
- Test: `packages/ui/src/theme/design.test.tsx`. Bundle 179.48 kB (≤ 180).
- Deploy tuzatishi: `server-pull.sh` veb fayllarni `public_html/smy` ga yozardi, sayt esa boshqa
  Document Root'dan ochilardi (24.12 dan beri veb yangilanmagan, faqat API). Endi skript cPanel
  Passenger bloki (`PassengerAppRoot "$APP_DIR"`) turgan `.htaccess` papkasini o'zi topadi,
  `~/.smy-deploy/config` ga `WEB_DIR=` deb eslab qoladi va shu commitni qayta joylaydi. Deploydan
  keyin sayt yangi `index.html` ni berayotgani ham tekshiriladi.

## S5 — PIN-kod qulfi, minimal Face ID, sessiya barqarorligi, yumshoq dizayn sayqali

**Qilindi**
- Sessiya: refresh faqat 401/403 da sessiyani o'chiradi; server vaqtincha javob bermasa (502, tarmoq) sessiya saqlanadi va 30 s dan keyin qayta uriniladi. Parol bilan kirilgach, faqat "Chiqish" bosilganda yana so'raladi.
- PIN-kod qulfi (`apps/smy/src/face/pin.ts`): 4 raqam, faqat qurilmada (PBKDF2-SHA256 120k + tuz). 5 marta xato — PIN o'chadi va chiqiladi.
- Yangi qulf ekrani (`UnlockScreen`, `PinPad`): video uslubidagi raqam paneli; pastki chapda Face ID tugmasi; mavzu almashtirgich; muvaffaqiyat/xato animatsiyalari; klaviatura qo'llab-quvvatlanadi.
- Face ID joylari ixchamlandi: bosh sahifadagi taklif kartasi olib tashlandi; kirish sahifasida kichik matnli tugma; Sozlamalar → "Ilova qulfi" guruhi (PIN-kod, Face ID, ovozlar).
- Yumshoq dizayn: ikonka plitkalari, bo'sh/xato holat belgilari, bildirishnoma belgilari, ichki bloklar, progress ariqlari, holat yorliqlari, monitoring chiziqlari yumshoq uslubga o'tkazildi.
- Eski skaner CSS olib tashlandi (`SecureAccess.tsx` o'chirilgan).

**Tekshiruv:** lint, typecheck, test (shared 2608, ui 92, core 88, smy 23, server 48 bazali), build — yashil. Size: 179.99 kB / 180 kB.

**Qoldi / ochiq:** boshlang'ich JS hajmi chegaraga juda yaqin — keyingi ishlarda lazy-yuklashni ko'paytirish kerak.

## S6 — BARFF ilovalari dizaynini SMY'dan boshqarish

**Qilindi**
- `packages/shared/src/design-policy.ts` (BARFF bilan bir xil): har ilova (admin, diler, ombor, kuryer) uchun Klassik/Yumshoq yoqilganmi; kamida bittasi.
- Server: `projects.designs` (JSON, migratsiya `0003_s6_designs`), `GET/PUT /vendor/p/:project/designs`, audit `project.designs`, o'zgarsa `configVersion + 1`; `connect/sync` javobida `config.designs`.
- Ilova: Boshqaruv → "BARFF ilovalari dizayni" kartasi — har ilova uchun ikkita kalit, holat yozuvi (Xodim tanlaydi / Faqat Klassik / Faqat Yumshoq); oxirgi yoqilgan dizaynni o'chirib bo'lmaydi. 3 tilda.

**Tekshiruv:** lint, typecheck, test (shared 2608, ui 92, core 88, smy 23, server 31 + bazali connect 11) — yashil.

**Qoldi:** yo'q.

## S7 — Agent uchun uchinchi dizayn "Klassik silliq"

**Qilindi:** `design-policy.ts` (BARFF bilan bir xil) — `softClassic` (faqat Agent, standart yoqilgan). Boshqaruv → "BARFF ilovalari dizayni": Agent qatorida uchinchi kalit "Klassik silliq", izoh matni; oxirgi yoqilganini o'chirib bo'lmaydi. 3 tilda.

**Tekshiruv:** lint, typecheck, test — yashil.

## S12 — Unutilmas Ta'm: "Silliq" ikkinchi dizayn kalitlari

**Qilindi:** `setupControls` ga `softAdmin`, `softClient` (standart o'chiq). Boshqaruv → "Silliq dizayn (ikkinchi dizayn)" kartochkasi: admin va mijoz ilovasi uchun alohida kalit (faqat Unutilmas Ta'm). 3 tilda. UT tomoni `/festive` orqali o'qiydi.

**Tekshiruv:** lint, typecheck, test — yashil.

## S13 — Ovozli yordamchi (Google Gemini, bepul) — SMY markazi

**Qilindi:**
- Sozlamalar → "Ovozli yordamchi": bepul Gemini kaliti (serverda SecretBox bilan shifrlanadi, faqat oxirgi 4 belgisi ko'rinadi), model, har loyiha uchun kunlik chegara, bugungi so'rovlar soni.
- "Sinab ko'rish": mikrofon (16 kHz WAV) yoki matn, MOCK magazin/mahsulotlar bilan — yordamchi nima eshitgani, javobi va qaysi amalni qanday qiymatlar bilan bajarishi ko'rinadi (hech narsa bajarilmaydi). Ketma-ket savol-javob (qayta so'rash) ishlaydi.
- Boshqaruv → "Ovozli yordamchi": loyiha ilovalari bo'yicha alohida kalitlar (BARFF: admin, diler, ombor, kuryer; UT: admin, client, agent) — `setupControls.assistantApps`, sync orqali loyihaga ham boradi.
- `POST /api/v1/connect/assistant` — loyiha ulash kaliti bilan imzolanadi (HMAC, takror imzo rad etiladi, `lastNonce` ga tegmaydi). Ilova yoqilmagan — 403. Gemini'ga faqat gap/ovoz, funksiyalar va nomlar ro'yxati boradi; javobdagi ro'yxatda yo'q funksiyalar tashlab yuboriladi. Bajarish va ruxsat — loyiha serverida.
- Umumiy sxema: `@smy/shared/assistant`.

**Qoldi:** BARFF va Unutilmas Ta'm ilovalaridagi mikrofon tugmasi va funksiyalar (egasi qaysi ilovaga ruxsat berishini hal qiladi).

**Tekshiruv:** lint, typecheck, test (shared 2610, smy 28, server 56 — MySQL bilan), build, size — yashil. Haqiqiy Gemini kaliti bilan sinalmagan (kalit egasida).

### S13b — tez javob, ovozli javob, suhbat rejimi

- Standart model `gemini-flash-lite-latest`, "o'ylash" o'chiq (`thinkingBudget: 0`; qo'llamasa — usiz qayta); band/chegara/yo'q modelda zaxira modellar. Eski standart saqlangan bo'lsa — yangisi ishlatiladi.
- Ovozli javob: `POST /assistant/speak` (sinov) va `POST /connect/assistant/speak` (loyiha, imzo + ilova ruxsati) — Gemini TTS, 24 kHz PCM.
- Sinov oynasi: gapirib bo'lgach jimlikdan o'zi to'xtaydi, javobni ovoz bilan aytadi va yana tinglaydi; amal natijasi (MOCK) ko'rinadi va aytiladi; ovozni o'chirish tugmasi.
- Tekshiruv: lint, typecheck, test (server 59), build, size — yashil. Haqiqiy Gemini (va TTS o'zbek talaffuzi) — egasining telefonida tekshiriladi.

### S14 — yordamchi ko'p qadamli (loyiha amalni bajarib natijani qaytaradi)

- `/connect/assistant` ga `steps` (chaqiruv + natija): loyiha topilgan ma'lumotni (masalan do'kon qarzi) qaytaradi, yordamchi haqiqiy raqam bilan javob beradi yoki keyingi amalni chaqiradi. Gemini "fikr imzosi" (`sig`) shaffof qaytariladi.
- Birinchi ulanish: Unutilmas Ta'm admin ilovasi (`app: admin`).

## S18 — Konkurs oynasi: tartibli navigatsiya, ishtirokchini o'chirish, AI tekshiruv

- Tepadagi uzun tab qatori olib tashlandi. Telefonda pastki panel (Umumiy · Ishtirokchilar · G'oliblar · Boshqaruv); "Boshqaruv" — E'lon, Zavod hisobi, Sozlamalar, Jurnal kartochkalari. Kompyuterda chap menyu ("Asosiy" / "Boshqaruv"). Sarlavhada joriy bo'lim, ichki bo'limda orqaga strelka.
- Ishtirokchi oynasi: "Butunlay o'chirish" (tasdiqlash oynasi bilan) — raqam va rasm yozuvi o'chadi, odam qaytadan qatnasha oladi; "xabar berish" yoqilgan bo'lsa botda xabar boradi. AI xulosasi (BARFF / boshqa mahsulot / ishonch %, sabab) ko'rinadi.
- Sozlamalar → "BARFF mahsulotini aniqlash (AI)": Gemini kaliti (shifrlab saqlanadi), rejim (rad etish / belgilash / o'chiq), ishonch darajasi, rad javobi matni, qo'shimcha izoh, sinov rasmi (rasm brauzerda JPEG ga aylantiriladi — HEIC/WebP ham).
- Server proksi: `ai`, `ai/test` yo'llari ruxsat ro'yxatida.
- Tekshiruv: lint, typecheck, test, build, size — yashil (Konkurs sahifasi lazy, asosiy bundle o'zgarmadi). Haqiqiy Gemini kaliti bilan sinalmagan (kalit egasida).
