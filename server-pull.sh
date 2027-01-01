#!/usr/bin/env bash
# SMY Control — SSH'siz deploy: cPanel serverida Cron har 5 daqiqada ishga tushiradi (docs/HOSTING.md).
#
#   GitHub Actions (release.yml) → "deploy" branchi (faqat build fayllari):
#     web/  — SMY Control ilovasi (subdomen ildizi, masalan public_html/smy)
#     api/  — server.js, app.cjs, migrations/ ... (~/smy-control-server)
#     server-pull.sh, RELEASE (manba commit)
#
#   Shu skript (serverda):
#     1. lock (bir vaqtda bitta nusxa)
#     2. git fetch deploy → yangi commit yo'q bo'lsa jim chiqadi
#     3. yangi build tekshiruvi → zaxira (eski versiya)
#     4. migratsiya (yangi kod, haqiqiy .env) — xato bo'lsa hech narsaga tegilmaydi
#     5. API va veb fayllar almashtiriladi (.env, tmp/, uploads/, loglar saqlanadi)
#     6. tmp/restart.txt → /api/v1/health (yangi versiya kutiladi)
#     7. health xato → zaxiradan eski versiya tiklanadi
#   Log: ~/smy-deploy.log
#
# Foydalanish:
#   bash ~/smy-deploy/server-pull.sh            # cron
#   bash ~/smy-deploy/server-pull.sh --force    # yangi commit bo'lmasa ham / xato bo'lgan commitni qayta
#   bash ~/smy-deploy/server-pull.sh --status   # hozirgi holat
#
# Sozlamalar (ixtiyoriy, muhit o'zgaruvchisi yoki ~/.smy-deploy/config faylida KEY=qiymat):
#   REPO_DIR    ~/smy-deploy                deploy branchi klon qilingan papka
#   APP_DIR     ~/smy-control-server        cPanel Node.js App ildizi (.env shu yerda)
#   WEB_DIR     ~/public_html/smy           subdomen Document Root
#   DEPLOY_URL  https://smy.itcode.uz       health tekshiruvi uchun
#   HEALTH_URL  $DEPLOY_URL/api/v1/health
#   BRANCH      deploy
#   LOG_FILE    ~/smy-deploy.log
#   NODE_BIN    (cPanel nodevenv'dan avtomatik topiladi)
#
# Muhim: butun skript main() ichida — bash uni to'liq o'qib bo'lgach bajaradi, shuning uchun
# `git reset` skriptning o'zini yangilasa ham ishlab turgan nusxa buzilmaydi.

main() {
  set -uo pipefail
  umask 022
  # Cron'da PATH qisqa; cPanel git'i ba'zan faqat 3rdparty papkada.
  export PATH="$PATH:/usr/local/bin:/usr/local/cpanel/3rdparty/bin"
  command -v git > /dev/null 2>&1 || {
    echo "git topilmadi" >&2
    return 1
  }

  local STATE_DIR="${STATE_DIR:-$HOME/.smy-deploy}"
  if [[ -f "$STATE_DIR/config" ]]; then
    # shellcheck disable=SC1091
    set -a && . "$STATE_DIR/config" && set +a
  fi

  abs() { [[ "$1" = /* ]] && echo "$1" || echo "$HOME/$1"; }
  REPO_DIR="$(abs "${REPO_DIR:-smy-deploy}")"
  APP_DIR="$(abs "${APP_DIR:-smy-control-server}")"
  local WEB_DIR_SET="${WEB_DIR:+1}"
  WEB_DIR="$(abs "${WEB_DIR:-public_html/smy}")"
  DEPLOY_URL="${DEPLOY_URL:-https://smy.itcode.uz}"
  HEALTH_URL="${HEALTH_URL:-$DEPLOY_URL/api/v1/health}"
  BRANCH="${BRANCH:-deploy}"
  LOG_FILE="$(abs "${LOG_FILE:-smy-deploy.log}")"
  HEALTH_TRIES="${HEALTH_TRIES:-12}"
  HEALTH_DELAY="${HEALTH_DELAY:-5}"

  local FORCE=0 STATUS=0
  for arg in "$@"; do
    case "$arg" in
      # Telefon klaviaturasi "--" ni uzun chiziqqa (— yoki –) aylantirishi mumkin.
      --force | —force | –force | force) FORCE=1 ;;
      --status | —status | –status | status) STATUS=1 ;;
      *)
        echo "Noma'lum parametr: $arg (--force | --status)" >&2
        return 2
        ;;
    esac
  done

  mkdir -p "$STATE_DIR"
  local LOCK_DIR="$STATE_DIR/lock" BACKUP_DIR="$STATE_DIR/backup"
  local CURRENT_FILE="$STATE_DIR/current" FAILED_FILE="$STATE_DIR/failed"

  log() {
    local line
    line="$(TZ=Asia/Tashkent date '+%Y-%m-%d %H:%M:%S') $*"
    echo "$line" >> "$LOG_FILE"
    # Terminalda qo'lda ishga tushirilganda ekranga ham.
    [[ -t 1 ]] && echo "$line"
    return 0
  }

  if ((STATUS)); then
    echo "Joriy versiya:   $(cat "$CURRENT_FILE" 2>/dev/null || echo '— (hali deploy bo‘lmagan)')"
    echo "Xato bo'lgan:    $(cat "$FAILED_FILE" 2>/dev/null || echo '—')"
    echo "Klon:            $REPO_DIR ($(git -C "$REPO_DIR" rev-parse --short HEAD 2>/dev/null || echo 'yo‘q'))"
    echo "Lock:            $([[ -d "$LOCK_DIR" ]] && echo "band (pid $(cat "$LOCK_DIR/pid" 2>/dev/null))" || echo 'bo‘sh')"
    echo "Log (oxirgi 15): $LOG_FILE"
    tail -n 15 "$LOG_FILE" 2>/dev/null
    return 0
  fi

  # Log 1 MB dan oshsa — oxirgi 2000 qator qoladi.
  if [[ -f "$LOG_FILE" ]] && (($(wc -c < "$LOG_FILE") > 1048576)); then
    tail -n 2000 "$LOG_FILE" > "$LOG_FILE.tmp" && mv "$LOG_FILE.tmp" "$LOG_FILE"
  fi

  # ── 1. Lock (mkdir — atomar; flock bo'lmagan hostingda ham ishlaydi) ─────────
  if ! mkdir "$LOCK_DIR" 2>/dev/null; then
    local other
    other="$(cat "$LOCK_DIR/pid" 2>/dev/null || true)"
    if [[ -n "$other" ]] && kill -0 "$other" 2>/dev/null; then
      return 0 # oldingi deploy hali ishlayapti
    fi
    # Egasi yo'q (server qayta yuklangan / jarayon o'ldirilgan) — eskirgan lock.
    if (($(date +%s) - $(stat -c %Y "$LOCK_DIR" 2>/dev/null || echo 0) < 1800)) && [[ -z "$other" ]]; then
      return 0 # boshqa nusxa endigina yaratdi, pid hali yozilmagan
    fi
    log "⚠ eskirgan lock olib tashlandi (pid ${other:-?})"
    rm -rf "$LOCK_DIR"
    mkdir "$LOCK_DIR" 2>/dev/null || return 0
  fi
  echo $$ > "$LOCK_DIR/pid"
  # shellcheck disable=SC2064 # yo'l hozir qo'yiladi (main tugagach local o'zgaruvchi yo'q)
  trap "rm -rf '$LOCK_DIR'" EXIT
  # shellcheck disable=SC2064
  trap "rm -rf '$LOCK_DIR'; exit 130" INT TERM HUP

  fail() {
    log "✗ $*"
    return 1
  }

  # ── 2. Yangi commit bormi? ──────────────────────────────────────────────────
  [[ -d "$REPO_DIR/.git" ]] || {
    fail "$REPO_DIR git klon emas — docs/HOSTING.md"
    return 1
  }
  cd "$REPO_DIR" || return 1
  local fetch_out
  if ! fetch_out="$(git fetch --quiet --depth=1 origin "$BRANCH" 2>&1)"; then
    # Tarmoq bir lahzaga uzilishi mumkin — keyingi cron'da qayta uriniladi.
    log "✗ git fetch xato: ${fetch_out//$'\n'/ }"
    return 1
  fi
  local remote current failed
  remote="$(git rev-parse FETCH_HEAD)"
  current="$(cat "$CURRENT_FILE" 2>/dev/null || true)"
  failed="$(cat "$FAILED_FILE" 2>/dev/null || true)"
  local WEB_MOVED=0
  # S4: subdomenning haqiqiy Document Root'i. cPanel Node.js App o'z Passenger blokini aynan
  # o'sha papkadagi .htaccess ga yozadi (PassengerAppRoot "$APP_DIR"). WEB_DIR config'da
  # aniq berilmagan bo'lsa va standart papka u emas bo'lsa — topilgan papka ishlatiladi.
  # (Avval veb fayllar public_html/smy ga yozilib, sayt boshqa papkadan ochilgan edi.)
  if [[ -z "$WEB_DIR_SET" ]] && ! grep -qs "PassengerAppRoot \"\?$APP_DIR\"\?\s*$" "$WEB_DIR/.htaccess"; then
    local ht found=""
    while IFS= read -r ht; do
      if grep -qs "PassengerAppRoot \"\?$APP_DIR\"\?\s*$" "$ht"; then
        found="$(dirname "$ht")"
        break
      fi
    done < <(find "$HOME" -maxdepth 4 -name .htaccess -not -path "$APP_DIR/*" -not -path "$REPO_DIR/*" \
      -not -path "$STATE_DIR/*" -not -path '*/node_modules/*' 2> /dev/null)
    if [[ -n "$found" && "$found" != "$WEB_DIR" ]]; then
      log "Document Root topildi: $found (oldin: $WEB_DIR)"
      WEB_DIR="$found"
      WEB_MOVED=1
      # Keyingi ishga tushirishlarda qidirmaslik uchun eslab qolinadi.
      if ! grep -qs '^WEB_DIR=' "$STATE_DIR/config"; then
        echo "WEB_DIR=$found" >> "$STATE_DIR/config"
      fi
    fi
  fi

  # Document Root endi topilgan bo'lsa — shu commit ham qayta joylanadi.
  if ((!FORCE && !WEB_MOVED)); then
    if [[ "$remote" == "$current" ]]; then
      # S3: yurak urishi — SMY jarayoni uyg'onadi va loyihalar monitoringini bajaradi.
      curl -s -o /dev/null --max-time 25 "$HEALTH_URL" || true
      return 0
    fi
    # Shu commit avval xato bergan — har 5 daqiqada takrorlamaymiz (yangi commit yoki --force kutiladi).
    # Lekin .env xatodan keyin tuzatilgan bo'lsa — qayta urinamiz.
    if [[ "$remote" == "$failed" ]]; then
      [[ -f "$APP_DIR/.env" && "$APP_DIR/.env" -nt "$FAILED_FILE" ]] || return 0
      log "↻ .env o'zgargan — qayta urinish"
    fi
  fi

  local prev="${current:0:7}"
  log "── Deploy boshlandi: ${remote:0:7} (oldingi: ${prev:-yo‘q})"
  git reset --quiet --hard "$remote" || {
    fail "git reset xato"
    return 1
  }
  git clean -qfdx

  local release
  release="$(head -n 1 RELEASE 2>/dev/null || echo '?')"
  log "Manba commit: $release"
  mark_failed() {
    echo "$remote" > "$FAILED_FILE"
    log "✗ Deploy to'xtadi (${remote:0:7}). Tuzatilgach yangi commit avtomatik olinadi; qayta urinish: bash $REPO_DIR/server-pull.sh --force"
  }

  # ── 3. Build tekshiruvi ─────────────────────────────────────────────────────
  local missing=()
  for f in api/server.js api/app.cjs api/package.json api/migrations web/index.html web/.htaccess web/sw.js web/manifest.webmanifest; do
    [[ -e "$REPO_DIR/$f" ]] || missing+=("$f")
  done
  if ((${#missing[@]})); then
    fail "build to'liq emas: ${missing[*]}"
    mark_failed
    return 1
  fi
  [[ -d "$APP_DIR" ]] || {
    fail "$APP_DIR yo'q — cPanel → Setup Node.js App (docs/HOSTING.md)"
    mark_failed
    return 1
  }
  [[ -f "$APP_DIR/.env" ]] || {
    fail "$APP_DIR/.env yo'q"
    mark_failed
    return 1
  }

  # ── Node: cPanel nodevenv (~/nodevenv/<ilova>/<versiya>/bin) yoki PATH ───────
  if [[ -z "${NODE_BIN:-}" ]]; then
    local app_name venv=""
    app_name="$(basename "$APP_DIR")"
    if [[ -d "$HOME/nodevenv/$app_name" ]]; then
      venv="$(find "$HOME/nodevenv/$app_name" -mindepth 1 -maxdepth 1 -type d | sort -V | tail -n 1)"
    fi
    if [[ -n "$venv" && -x "$venv/bin/node" ]]; then
      NODE_BIN="$venv/bin/node"
    elif command -v node > /dev/null 2>&1; then
      NODE_BIN="$(command -v node)"
    else
      fail "node topilmadi (Setup Node.js App da ilova bormi?)"
      mark_failed
      return 1
    fi
  fi
  local node_version major
  node_version="$("$NODE_BIN" --version 2>/dev/null)"
  major="${node_version#v}"
  major="${major%%.*}"
  if ! [[ "$major" =~ ^[0-9]+$ ]] || ((major < 20)); then
    fail "Node '$node_version' ($NODE_BIN) — kamida 20 kerak"
    mark_failed
    return 1
  fi

  # ── Fayl nusxalash: rsync bo'lsa rsync, bo'lmasa cp + ortiqchalarni o'chirish ─
  # sync_dir <manba> <nishon> <himoyalangan ildiz nomlari (glob)...>
  # Himoyalangan nomlar faqat nishonning ildizida tekshiriladi va ularga tegilmaydi.
  sync_dir() {
    local src="$1" dst="$2"
    shift 2
    local protected=("$@")
    mkdir -p "$dst" || return 1
    if command -v rsync > /dev/null 2>&1; then
      local ex=() p
      for p in "${protected[@]}"; do ex+=(--exclude "/$p"); done
      rsync -a --delete "${ex[@]}" "$src/" "$dst/"
      return
    fi
    is_protected() {
      local top="${1%%/*}" p
      for p in "${protected[@]}"; do
        # shellcheck disable=SC2053
        [[ "$top" == $p ]] && return 0
      done
      return 1
    }
    # 1) nusxalash (himoyalanganlar bundan mustasno)
    local entry name
    for entry in "$src"/* "$src"/.[!.]* "$src"/..?*; do
      [[ -e "$entry" || -L "$entry" ]] || continue
      name="$(basename "$entry")"
      is_protected "$name" && continue
      if [[ -d "$entry" && ! -L "$entry" ]]; then
        rm -rf "${dst:?}/$name.__new" && cp -a "$entry" "$dst/$name.__new" || return 1
        rm -rf "${dst:?}/$name" && mv "$dst/$name.__new" "$dst/$name" || return 1
      else
        cp -a "$entry" "$dst/$name.__new" && mv -f "$dst/$name.__new" "$dst/$name" || return 1
      fi
    done
    # 2) manbada yo'q ildiz elementlarini o'chirish
    for entry in "$dst"/* "$dst"/.[!.]* "$dst"/..?*; do
      [[ -e "$entry" || -L "$entry" ]] || continue
      name="$(basename "$entry")"
      is_protected "$name" && continue
      [[ -e "$src/$name" || -L "$src/$name" ]] || rm -rf "${dst:?}/$name"
    done
  }

  # Serverga tegishli, deploy tegmaydigan nomlar.
  local API_KEEP=(.env .env.* tmp uploads node_modules logs '*.log' .htaccess public .well-known)
  local WEB_KEEP=(api .well-known cgi-bin .user.ini php.ini error_log)

  # ── 4. Zaxira (eski versiya) ────────────────────────────────────────────────
  local have_backup=0
  if [[ -n "$current" && -f "$APP_DIR/server.js" ]]; then
    rm -rf "$BACKUP_DIR"
    mkdir -p "$BACKUP_DIR/api" "$BACKUP_DIR/web"
    if sync_dir "$APP_DIR" "$BACKUP_DIR/api" "${API_KEEP[@]}" &&
      sync_dir "$WEB_DIR" "$BACKUP_DIR/web" "${WEB_KEEP[@]}"; then
      echo "$current" > "$BACKUP_DIR/sha"
      have_backup=1
      log "Zaxira: ${current:0:7} → $BACKUP_DIR"
    else
      fail "zaxira yaratib bo'lmadi (disk to'lganmi?)"
      mark_failed
      return 1
    fi
  else
    log "Zaxira yo'q (birinchi deploy)"
  fi

  # ── 5. Migratsiya (yangi kod, eski server hali ishlab turadi) ────────────────
  log "Migratsiya ($NODE_BIN $node_version)"
  local mig_out
  if ! mig_out="$(cd "$REPO_DIR/api" && SMY_ENV_FILE="$APP_DIR/.env" "$NODE_BIN" server.js migrate 2>&1)"; then
    log "$mig_out"
    fail "migratsiya xato — ishlab turgan versiyaga tegilmadi"
    if [[ "$mig_out" == *"Muhit o'zgaruvchilari"* ]]; then
      log "→ .env to'liq emas. Tuzatish: bash smy-deploy/setup-env.sh (docs/HOSTING.md)"
    fi
    mark_failed
    return 1
  fi
  [[ -n "$mig_out" ]] && log "$(printf '%s' "$mig_out" | tail -n 5)"

  # ── 6. Almashtirish ─────────────────────────────────────────────────────────
  rollback() {
    if ((!have_backup)); then
      log "Zaxira yo'q — orqaga qaytarib bo'lmadi"
      return 1
    fi
    log "↺ Orqaga qaytarilmoqda: $(cat "$BACKUP_DIR/sha" | cut -c1-7)"
    sync_dir "$BACKUP_DIR/api" "$APP_DIR" "${API_KEEP[@]}" &&
      sync_dir "$BACKUP_DIR/web" "$WEB_DIR" "${WEB_KEEP[@]}" || {
      log "✗ orqaga qaytarish ham xato — qo'lda tekshiring"
      return 1
    }
    mkdir -p "$APP_DIR/tmp" && touch "$APP_DIR/tmp/restart.txt"
    curl -s -o /dev/null --max-time 20 "$HEALTH_URL" || true
    log "↺ Eski versiya tiklandi (bazadagi migratsiya qaytmaydi — yangi migratsiyalar orqaga mos yoziladi, docs/07 §4)"
  }

  # Veb .htaccess: cPanel/CloudLinux yozgan Passenger blokini saqlash.
  local new_htaccess="$STATE_DIR/htaccess.new"
  cp "$REPO_DIR/web/.htaccess" "$new_htaccess"
  if [[ -f "$WEB_DIR/.htaccess" ]]; then
    local block
    block="$(sed -n '/CLOUDLINUX PASSENGER CONFIGURATION BEGIN/,/CLOUDLINUX PASSENGER CONFIGURATION END/p' "$WEB_DIR/.htaccess")"
    if [[ -n "$block" ]]; then
      { printf '%s\n\n' "$block"; cat "$REPO_DIR/web/.htaccess"; } > "$new_htaccess"
    fi
  fi

  log "API → $APP_DIR"
  if ! sync_dir "$REPO_DIR/api" "$APP_DIR" "${API_KEEP[@]}"; then
    fail "API fayllarini ko'chirib bo'lmadi"
    rollback
    mark_failed
    return 1
  fi
  find "$APP_DIR" -maxdepth 3 -name '*.map' -delete 2>/dev/null
  chmod 600 "$APP_DIR/.env"

  log "Veb → $WEB_DIR"
  # 1) avval yangi xeshlangan fayllar (eski index.html ochiq foydalanuvchilar buzilmaydi), keyin kirish nuqtalari
  local web_ok=1
  mkdir -p "$WEB_DIR"
  if [[ -d "$REPO_DIR/web/assets" ]]; then
    mkdir -p "$WEB_DIR/assets"
    cp -a "$REPO_DIR/web/assets/." "$WEB_DIR/assets/" || web_ok=0
  fi
  ((web_ok)) && sync_dir "$REPO_DIR/web" "$WEB_DIR" "${WEB_KEEP[@]}" || web_ok=0
  ((web_ok)) && cp "$new_htaccess" "$WEB_DIR/.htaccess" || web_ok=0
  if ((!web_ok)); then
    fail "veb fayllarini ko'chirib bo'lmadi"
    rollback
    mark_failed
    return 1
  fi
  find "$WEB_DIR" -name '*.map' -not -path "$WEB_DIR/api/*" -delete 2>/dev/null

  # ── 7. Restart + health ─────────────────────────────────────────────────────
  mkdir -p "$APP_DIR/tmp"
  touch "$APP_DIR/tmp/restart.txt"
  local expected="+${release:0:7}" body="" i
  log "Health: $HEALTH_URL (versiya $expected)"
  for ((i = 1; i <= HEALTH_TRIES; i++)); do
    body="$(curl -fsS --max-time 15 "$HEALTH_URL" 2>/dev/null || true)"
    if [[ "$body" == *'"status":"ok"'* && "$body" == *"$expected\""* ]]; then
      break
    fi
    body=""
    sleep "$HEALTH_DELAY"
  done
  if [[ -z "$body" ]]; then
    fail "health javob bermadi yoki eski versiya ($APP_DIR/stderr.log ni ko'ring)"
    rollback
    mark_failed
    return 1
  fi
  log "✓ $body"

  # Veb tekshiruvi (ogohlantirish — API ishlayapti, orqaga qaytarilmaydi)
  local path code bad=()
  for path in / /projects; do
    code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 15 "$DEPLOY_URL$path" || true)"
    [[ "$code" == 200 ]] || bad+=("$path=$code")
  done
  ((${#bad[@]})) && log "⚠ veb sahifalar: ${bad[*]} (subdomen Document Root $WEB_DIR ekanini tekshiring)"
  # S4: sayt haqiqatan yangi index.html ni beryaptimi (boshqa papkadan ochilmayaptimi).
  local js
  js="$(grep -o 'assets/index-[^"]*\.js' "$WEB_DIR/index.html" | head -n 1)"
  if [[ -n "$js" ]] && ! curl -s --max-time 15 "$DEPLOY_URL/?v=${release:0:7}" | grep -q "$js"; then
    log "⚠ sayt eski index.html ni beryapti — Document Root $WEB_DIR emas. ~/.smy-deploy/config ga WEB_DIR=<papka> yozing"
  fi

  echo "$remote" > "$CURRENT_FILE"
  rm -f "$FAILED_FILE"
  # Eski (orphan) deploy commitlari diskda to'planmasin.
  git reflog expire --expire=now --all > /dev/null 2>&1
  git gc --quiet --prune=now > /dev/null 2>&1
  log "✓ Deploy tugadi: ${remote:0:7} (manba $release)"
  return 0
}

main "$@"
exit $?
