# CLAUDE.md — SMY Control

- Foydalanuvchiga **oddiy o'zbek (lotin)** tilida javob ber; u texnik emas, telefondan ishlaydi.
- Hujjatlar: `README.md`, `docs/HOSTING.md`, `docs/PROTOKOL.md`, `docs/PROGRESS.md`, `docs/SAVOLLAR.md`.
- Bosqichlar `S1`, `S2`, ... Commit: `S2: ...`. Har bosqich oxirida `docs/PROGRESS.md` (yangi bo'lim tepaga).
- Tekshiruv yashil bo'lishi shart: `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm size`
  (server testlari uchun `TEST_DATABASE_URL=mysql://...`).
- TypeScript strict, `any` va `!` yo'q, kirish ma'lumotlari Zod bilan (`packages/shared`).
- Ruxsat faqat serverda. Rang/o'lcham faqat tokenlar orqali. Ikonka faqat SVG (lucide).
- Har ekran 4 holat: yuklanmoqda, bo'sh, xato, ma'lumot. Bosiladigan element ≥ 44px.
- Native modul yo'q (cPanel shared hosting): `bcryptjs`, `mysql2`, `drizzle-orm`.
- Boshlang'ich JS ≤ 180 KB gzip; og'ir narsalar lazy.
- Maxfiy kalitlar repoga tushmaydi (faqat `.env.example`). Foydalanuvchidan parolni chatga yozishni so'rama.
- Pul — butun son (so'm). Vaqt — bazada UTC, ekranda Asia/Tashkent.
