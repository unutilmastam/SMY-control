# SMY Control — hostingga o'rnatish (itcode.uz, cPanel)

Bir martalik sozlash. Keyin har bir yangilanish o'zi tushadi: GitHub → `deploy` branchi →
serverdagi Cron (har 5 daqiqa) → yangi versiya.

> Parol va kalitlarni chatga yozmang. Ular faqat cPanel ichiga kiritiladi.

## 1. Subdomen

cPanel → **Domains** (yoki Subdomains) → `smy.itcode.uz` yarating.
Document Root: `public_html/smy`. Keyin **SSL/TLS Status** → AutoSSL ni ishga tushiring.

## 2. MySQL baza

cPanel → **MySQL Databases**:

1. baza yarating (masalan `itcode_smy`);
2. foydalanuvchi yarating, kuchli parol bilan;
3. foydalanuvchini bazaga qo'shing — **ALL PRIVILEGES**.

## 3. Node.js ilova

cPanel → **Setup Node.js App** → **Create Application**:

| Maydon | Qiymat |
| --- | --- |
| Node.js version | 22 (yoki eng yangi 20+) |
| Application mode | Production |
| Application root | `smy-control-server` |
| Application URL | `smy.itcode.uz` / `api` |
| Application startup file | `app.cjs` |

**Environment variables** (shu sahifada, "Add variable"):

| Nomi | Qiymati |
| --- | --- |
| `NODE_ENV` | `production` |
| `APP_URL` | `https://smy.itcode.uz` |
| `DATABASE_URL` | `mysql://FOYDALANUVCHI:PAROL@localhost:3306/BAZA` |
| `JWT_ACCESS_SECRET` | 32+ belgili tasodifiy matn |
| `JWT_REFRESH_SECRET` | boshqa 32+ belgili tasodifiy matn |
| `SETTINGS_ENCRYPTION_KEY` | yana boshqa 32+ belgili tasodifiy matn |
| `SMY_OWNER_LOGIN` | sizning loginingiz |
| `SMY_OWNER_PASSWORD` | vaqtinchalik parol (birinchi kirishda almashtiriladi) |

`SETTINGS_ENCRYPTION_KEY` ni keyin o'zgartirmang — aks holda loyihalarni qayta ulash kerak.

Amalda sozlamalar `~/smy-control-server/.env` faylida turadi (yuqoridagi jadvalni cPanel ga
yozish shart emas). Faylni 4-qadamdan keyin `bash smy-deploy/setup-env.sh` yaratadi: maxfiy
kalitlarni o'zi qo'yadi, siz faqat `DATABASE_URL`, `SMY_OWNER_LOGIN`, `SMY_OWNER_PASSWORD`
qatorlarini File Manager da to'ldirasiz.

## 4. Deploy branchini olish

cPanel → **Terminal** (yoki "Git Version Control" → Clone):

```
git clone -b deploy https://github.com/unutilmastam/smy-control.git ~/smy-deploy
```

Ombor yopiq (private) bo'lsa — "Git Version Control" orqali yoki GitHub "deploy key" bilan.

## 5. Cron (har 5 daqiqa)

cPanel → **Cron Jobs** → Common Settings: *Once per five minutes*:

```
bash $HOME/smy-deploy/server-pull.sh >/dev/null 2>&1
```

Birinchi marta qo'lda: Terminal → `bash smy-deploy/server-pull.sh force`
(telefonda `--` uzun chiziqqa aylansa ham ishlaydi). `.env` tuzatilsa, Cron o'zi qayta uradi.
Holat: `bash ~/smy-deploy/server-pull.sh --status`. Log: `~/smy-deploy.log`.

## 6. Tekshirish

- `https://smy.itcode.uz/api/v1/health` → `"status":"ok"`.
- `https://smy.itcode.uz` → kirish sahifasi. `SMY_OWNER_LOGIN` bilan kiring, parolni almashtiring.
- Shundan keyin cPanel dagi `SMY_OWNER_PASSWORD` ni o'chirib qo'yish mumkin.

Parol unutilsa: Terminal →
`cd ~/smy-control-server && node server.js owner:password <login> <yangi-parol>`.
