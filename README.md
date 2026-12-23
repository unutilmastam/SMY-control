# SMY Control

Barcha loyihalarni (BARFF Diler va boshqalar) bitta joydan boshqarish tizimi: obuna, to'lovlar,
qulflash, hudud cheklovi, "Ilova haqida", tizim holati.

- `apps/smy` — boshqaruv ilovasi (PWA), manzil: `https://smy.itcode.uz`
- `apps/server` — SMY serveri (Fastify + MySQL), `/api/v1`
- `packages/*` — umumiy kod (UI, core, sxemalar)

Hujjatlar:

- [docs/HOSTING.md](docs/HOSTING.md) — hostingga o'rnatish (cPanel)
- [docs/PROTOKOL.md](docs/PROTOKOL.md) — loyiha qanday ulanadi
- [docs/PROGRESS.md](docs/PROGRESS.md) — bajarilgan ishlar

Tekshiruv: `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm size`.
GitHub Actions: `CI` (har push) → `Release` (`main` yashil bo'lsa `deploy` branchi).
