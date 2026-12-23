# PROGRESS — SMY Control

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
