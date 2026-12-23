#!/usr/bin/env bash
# SMY Control — serverdagi .env faylini tayyorlaydi (docs/HOSTING.md).
#   bash smy-deploy/setup-env.sh
# - maxfiy kalitlarni (JWT_*, SETTINGS_ENCRYPTION_KEY) o'zi yaratadi, bor bo'lsa tegmaydi;
# - buzilgan qatorlarni tashlab, faylni toza qayta yozadi;
# - qiymatlarni ekranga chiqarmaydi, faqat nima to'ldirilishi kerakligini aytadi.
set -euo pipefail

APP_DIR="${APP_DIR:-$HOME/smy-control-server}"
ENV_FILE="$APP_DIR/.env"
KEYS=(NODE_ENV APP_URL JWT_ACCESS_SECRET JWT_REFRESH_SECRET SETTINGS_ENCRYPTION_KEY DATABASE_URL SMY_OWNER_LOGIN SMY_OWNER_PASSWORD)

[[ -d "$APP_DIR" ]] || {
  echo "XATO: $APP_DIR papkasi yo'q — avval cPanel → Setup Node.js App da ilova yarating."
  exit 1
}

declare -A val=()
if [[ -f "$ENV_FILE" ]]; then
  while IFS= read -r line || [[ -n "$line" ]]; do
    line="${line%$'\r'}"
    [[ "$line" =~ ^([A-Z_]+)=(.*)$ ]] || continue
    k="${BASH_REMATCH[1]}"
    v="${BASH_REMATCH[2]}"
    # Buzilgan (bir qatorga yopishib qolgan) qiymat — tashlanadi.
    [[ "$v" == *=* ]] && continue
    for known in "${KEYS[@]}"; do [[ "$k" == "$known" ]] && val[$k]="$v"; done
  done < "$ENV_FILE"
  cp -p "$ENV_FILE" "$ENV_FILE.bak"
fi

secret() { openssl rand -hex 32 2>/dev/null || head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n'; }

val[NODE_ENV]="production"
[[ -n "${val[APP_URL]:-}" ]] || val[APP_URL]="https://smy.itcode.uz"
for k in JWT_ACCESS_SECRET JWT_REFRESH_SECRET SETTINGS_ENCRYPTION_KEY; do
  cur="${val[$k]:-}"
  ((${#cur} >= 32)) || val[$k]="$(secret)"
done
[[ -n "${val[DATABASE_URL]:-}" ]] || val[DATABASE_URL]="mysql://FOYDALANUVCHI:PAROL@localhost:3306/BAZA"

umask 077
{
  for k in "${KEYS[@]}"; do echo "$k=${val[$k]:-}"; done
} > "$ENV_FILE.new"
mv "$ENV_FILE.new" "$ENV_FILE"
chmod 600 "$ENV_FILE"
rm -f "$ENV_FILE.bak"

echo "✓ $ENV_FILE tayyor (maxfiy kalitlar joyida)."
todo=0
if [[ "${val[DATABASE_URL]}" == *FOYDALANUVCHI* || "${val[DATABASE_URL]}" == *BAZA ]]; then
  echo "→ DATABASE_URL qatoriga baza foydalanuvchisi, parol va baza nomini yozing."
  todo=1
fi
if [[ -z "${val[SMY_OWNER_LOGIN]:-}" ]]; then
  echo "→ SMY_OWNER_LOGIN= dan keyin loginingizni yozing."
  todo=1
fi
if [[ -z "${val[SMY_OWNER_PASSWORD]:-}" ]]; then
  echo "→ SMY_OWNER_PASSWORD= dan keyin vaqtinchalik parol yozing (birinchi kirishgacha)."
  todo=1
fi
if ((todo)); then
  echo "File Manager → smy-control-server → .env → Edit. Saqlagach 5 daqiqada o'zi o'rnatiladi."
else
  echo "Hammasi to'ldirilgan. 5 daqiqada o'zi o'rnatiladi (yoki: bash smy-deploy/server-pull.sh force)."
fi
