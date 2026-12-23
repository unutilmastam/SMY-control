# SAVOLLAR — SMY Control

1. Subdomen: `smy.itcode.uz` deb olindi (default). Boshqa manzil kerak bo'lsa —
   `APP_URL`, Release workflow `DEPLOY_URL` (GitHub → Settings → Variables) va
   `~/.smy-deploy/config` dagi `DEPLOY_URL` o'zgartiriladi.
2. Ombor yopiq (private) bo'lsa, server `git fetch` uchun ruxsat kerak (cPanel "Git Version
   Control" yoki deploy key) — hostingda tekshiriladi.
