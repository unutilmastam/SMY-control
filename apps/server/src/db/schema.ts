/**
 * SMY Control bazasi: egasi (VENDOR) hisoblari va u boshqaradigan loyihalar.
 * Har bir loyiha o'z obunasi, to'lovlari, sozlamalari va oxirgi hisoboti bilan.
 * Kodlash: utf8mb4_unicode_ci (migratsiyada).
 */
import {
  LOCALES,
  ROLE_VALUES,
  SUBSCRIPTION_EVENT_TYPES,
  SUBSCRIPTION_PAYMENT_METHODS,
  type UserPrefs,
} from '@smy/shared';
import {
  bigint,
  boolean,
  char,
  date,
  index,
  int,
  json,
  mediumtext,
  mysqlEnum,
  mysqlTable,
  text,
  tinyint,
  varchar,
} from 'drizzle-orm/mysql-core';
import { fk, id, money, publicId, timestamps, utc } from './columns';

/* ------------------------------------------------------------------ hisoblar */

export const users = mysqlTable(
  'users',
  {
    id: id(),
    publicId: publicId(),
    phone: varchar('phone', { length: 16 }).unique(),
    login: varchar('login', { length: 32 }).unique(),
    email: varchar('email', { length: 254 }).unique(),
    passwordHash: varchar('password_hash', { length: 72 }).notNull(),
    fullName: varchar('full_name', { length: 120 }).notNull(),
    /** SMY'da faqat VENDOR (egasi). Rol ustuni umumiy kod (packages/core) bilan mos bo'lishi uchun. */
    role: mysqlEnum('role', ROLE_VALUES).notNull(),
    avatarUrl: varchar('avatar_url', { length: 255 }),
    prefs: json('prefs').$type<UserPrefs>(),
    locale: mysqlEnum('locale', LOCALES).notNull().default('uz'),
    isActive: boolean('is_active').notNull().default(true),
    mustChangePassword: boolean('must_change_password').notNull().default(false),
    lastSeenAt: utc('last_seen_at'),
    ...timestamps,
  },
  (t) => [index('users_role_idx').on(t.role)],
);

export const refreshTokens = mysqlTable(
  'refresh_tokens',
  {
    id: id(),
    userId: fk('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: char('token_hash', { length: 64 }).notNull().unique(),
    userAgent: varchar('user_agent', { length: 255 }),
    ip: varchar('ip', { length: 45 }),
    expiresAt: utc('expires_at').notNull(),
    revokedAt: utc('revoked_at'),
    /** Umumiy kod bilan mos (SMY'da qurilma kodi yo'q — doim null). */
    deviceId: fk('device_id'),
    familyId: char('family_id', { length: 32 }),
    parentId: fk('parent_id'),
    ...timestamps,
  },
  (t) => [
    index('refresh_tokens_user_idx').on(t.userId),
    index('refresh_tokens_expires_idx').on(t.expiresAt),
    index('refresh_tokens_family_idx').on(t.familyId),
    index('refresh_tokens_parent_idx').on(t.parentId),
  ],
);

/** Kirish urinishlari hisoblagichi (kalit — xesh). */
export const authThrottle = mysqlTable(
  'auth_throttle',
  {
    keyHash: char('key_hash', { length: 64 }).primaryKey(),
    fails: int('fails').notNull().default(0),
    windowStart: utc('window_start').notNull(),
    blockedUntil: utc('blocked_until'),
    updatedAt: utc('updated_at').notNull(),
  },
  (t) => [index('auth_throttle_updated_idx').on(t.updatedAt)],
);

/** Face ID / Touch ID (WebAuthn) — bazada faqat ochiq kalit. */
export const passkeys = mysqlTable(
  'passkeys',
  {
    id: id(),
    publicId: publicId(),
    userId: fk('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    credentialId: varchar('credential_id', { length: 255 }).notNull().unique(),
    publicKey: text('public_key').notNull(),
    counter: int('counter', { unsigned: true }).notNull().default(0),
    transports: json('transports').$type<string[]>(),
    label: varchar('label', { length: 120 }).notNull(),
    lastUsedAt: utc('last_used_at'),
    ...timestamps,
  },
  (t) => [index('passkeys_user_idx').on(t.userId)],
);

/* ------------------------------------------------------------------ tizim */

export const settings = mysqlTable('settings', {
  key: varchar('key', { length: 60 }).primaryKey(),
  value: json('value').$type<unknown>().notNull(),
  ...timestamps,
});

export const auditLogs = mysqlTable(
  'audit_logs',
  {
    id: id(),
    userId: fk('user_id').references(() => users.id),
    projectId: fk('project_id'),
    action: varchar('action', { length: 60 }).notNull(),
    entity: varchar('entity', { length: 40 }).notNull(),
    entityId: varchar('entity_id', { length: 40 }),
    before: json('before').$type<unknown>(),
    after: json('after').$type<unknown>(),
    ip: varchar('ip', { length: 45 }),
    ...timestamps,
  },
  (t) => [
    index('audit_logs_entity_idx').on(t.entity, t.entityId),
    index('audit_logs_created_idx').on(t.createdAt),
    index('audit_logs_project_idx').on(t.projectId),
  ],
);

/* ------------------------------------------------------------------ loyihalar */

/**
 * Boshqariladigan loyiha (masalan BARFF Diler). Obuna maydonlari shu yerda — SMY yagona manba:
 * loyiha o'z holatini SMY imzolagan litsenziyadan oladi (Ed25519, lib/signing.ts).
 */
export const projects = mysqlTable(
  'projects',
  {
    id: id(),
    publicId: publicId(),
    /** URL va sarlavhada ishlatiladigan qisqa nom: `barff`. O'zgarmaydi. */
    slug: varchar('slug', { length: 40 }).notNull().unique(),
    name: varchar('name', { length: 120 }).notNull(),
    /** Loyiha manzili (masalan https://diler.barff.uz). */
    url: varchar('url', { length: 255 }),
    /** Ulash kaliti (HMAC) — shifrlangan (SecretBox). Loyiha shu kalit bilan so'rovni imzolaydi. */
    connectKeyEnc: varchar('connect_key_enc', { length: 255 }).notNull(),
    isActive: boolean('is_active').notNull().default(true),

    installId: char('install_id', { length: 26 }).notNull(),
    clientName: varchar('client_name', { length: 160 }).notNull(),
    plan: varchar('plan', { length: 40 }).notNull(),
    monthlyFee: money('monthly_fee').notNull(),
    paidUntil: utc('paid_until').notNull(),
    graceDays: tinyint('grace_days', { unsigned: true }).notNull().default(3),
    manualLock: boolean('manual_lock').notNull().default(false),
    lockReason: varchar('lock_reason', { length: 255 }),

    /** Loyihaga yuboriladigan sozlamalar (`connect/sync` javobida). */
    navHidden: boolean('nav_hidden').notNull().default(false),
    region: json('region').$type<unknown>(),
    about: json('about').$type<unknown>(),
    setupControls: json('setup_controls').$type<unknown>(),
    /** S6: loyiha ilovalarida yoqilgan dizaynlar (`DesignPolicy`); null — hammasi yoqilgan. */
    designs: json('designs').$type<unknown>(),
    /** USB "noldan boshlash" kaliti izi (SHA-256) — loyiha faylni shu bilan tekshiradi. */
    resetKeyHash: char('reset_key_hash', { length: 64 }),
    resetKeyCreatedAt: utc('reset_key_created_at'),
    /** Sozlamalar versiyasi — har o'zgarishda +1 (loyiha eskisini yangisidan ajratadi). */
    configVersion: int('config_version', { unsigned: true }).notNull().default(1),

    /** Oxirgi bog'lanish va loyihaning hisoboti (salomatlik, foydalanish, resurslar). */
    lastSyncAt: utc('last_sync_at'),
    lastSyncIp: varchar('last_sync_ip', { length: 45 }),
    /** Takroriy so'rovdan himoya: oxirgi qabul qilingan imzo vaqti (ms). */
    lastNonce: bigint('last_nonce', { mode: 'number' }).notNull().default(0),
    appVersion: varchar('app_version', { length: 60 }),
    report: json('report').$type<unknown>(),
    /** Loyihaning eski ma'lumotlari (obuna, to'lovlar, sozlamalar) ko'chirilgan vaqt. */
    importedAt: utc('imported_at'),
    ...timestamps,
  },
  (t) => [index('projects_active_idx').on(t.isActive)],
);

export const projectPayments = mysqlTable(
  'project_payments',
  {
    id: id(),
    publicId: publicId(),
    projectId: fk('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    amount: money('amount').notNull(),
    months: tinyint('months', { unsigned: true }).notNull(),
    method: mysqlEnum('method', SUBSCRIPTION_PAYMENT_METHODS).notNull(),
    paidAt: utc('paid_at').notNull(),
    periodFrom: date('period_from', { mode: 'string' }).notNull(),
    periodTo: date('period_to', { mode: 'string' }).notNull(),
    note: varchar('note', { length: 500 }),
    createdBy: fk('created_by').references(() => users.id),
    ...timestamps,
  },
  (t) => [index('project_payments_project_paid_idx').on(t.projectId, t.paidAt)],
);

export const projectEvents = mysqlTable(
  'project_events',
  {
    id: id(),
    projectId: fk('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    type: mysqlEnum('type', SUBSCRIPTION_EVENT_TYPES).notNull(),
    meta: json('meta').$type<Record<string, unknown>>(),
    actorId: fk('actor_id').references(() => users.id),
    ...timestamps,
  },
  (t) => [index('project_events_project_idx').on(t.projectId, t.id)],
);

/* ------------------------------------------------------------------ S3: profil, pochta, push */

/** Parolni pochta orqali tiklash havolalari (token — faqat SHA-256 xeshi saqlanadi). */
export const passwordResets = mysqlTable(
  'password_resets',
  {
    id: id(),
    userId: fk('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: char('token_hash', { length: 64 }).notNull().unique(),
    ip: varchar('ip', { length: 45 }),
    expiresAt: utc('expires_at').notNull(),
    usedAt: utc('used_at'),
    ...timestamps,
  },
  (t) => [index('password_resets_user_idx').on(t.userId)],
);

/** Admin rasmi — bazada (shared hostingda fayl tizimiga bog'lanmaslik uchun). */
export const avatars = mysqlTable('avatars', {
  userId: fk('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  mime: varchar('mime', { length: 20 }).notNull(),
  data: mediumtext('data').notNull(),
  ...timestamps,
});

/** Web-push obunalari (har bir qurilma/brauzer). */
export const pushSubscriptions = mysqlTable(
  'push_subscriptions',
  {
    id: id(),
    userId: fk('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    endpoint: varchar('endpoint', { length: 500 }).notNull().unique(),
    p256dh: varchar('p256dh', { length: 120 }).notNull(),
    auth: varchar('auth', { length: 60 }).notNull(),
    userAgent: varchar('user_agent', { length: 255 }),
    lastUsedAt: utc('last_used_at'),
    ...timestamps,
  },
  (t) => [index('push_subscriptions_user_idx').on(t.userId)],
);

/** Ilova ichidagi bildirishnomalar (loyiha oflayn, muddat, to'lov...). */
export const notifications = mysqlTable(
  'notifications',
  {
    id: id(),
    userId: fk('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: varchar('type', { length: 40 }).notNull(),
    title: varchar('title', { length: 160 }).notNull(),
    body: varchar('body', { length: 500 }),
    /** Bosilganda ochiladigan ichki yo'l: `/projects/<publicId>`. */
    link: varchar('link', { length: 160 }),
    readAt: utc('read_at'),
    ...timestamps,
  },
  (t) => [index('notifications_user_read_idx').on(t.userId, t.readAt, t.createdAt)],
);
