# SAVOLLAR — SMY Control

1. Subdomen: `smy.itcode.uz` deb olindi (default). Boshqa manzil kerak bo'lsa —
   `APP_URL`, Release workflow `DEPLOY_URL` (GitHub → Settings → Variables) va
   `~/.smy-deploy/config` dagi `DEPLOY_URL` o'zgartiriladi.
2. Ombor yopiq (private) bo'lsa, server `git fetch` uchun ruxsat kerak (cPanel "Git Version
   Control" yoki deploy key) — hostingda tekshiriladi.
3. S3: Parolni tiklash xati uchun SMTP kerak. Default — sozlanmagan (xat ketmaydi, javob baribir
   "yuborildi" — kim borligini oshkor qilmaslik uchun). Gmail ilova paroli tavsiya etiladi.
4. S3: Monitoring loyiha manzilidagi `/api/v1/health` ni tekshiradi. Boshqa turdagi loyiha
   (oddiy sayt) qo'shilsa — sog'liq manzili sozlamasi keyin qo'shiladi (hozircha 404 = ishlamayapti).
