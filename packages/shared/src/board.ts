/**
 * B18 — boshqaruv paneli: Bosh sahifa (docs/06 §2), Faoliyat hisoboti (docs/15 §A),
 * Magazinlar xaritasi (docs/10 §B), Hisobotlar, Audit jurnali, magazin o'zgartirish so'rovlari.
 * Pul — butun so'm; sana — Toshkent kuni (YYYY-MM-DD).
 */
import { z } from 'zod';
import { moneySchema } from './catalog';
import { ORDER_STATUS_VALUES, ROLE_VALUES } from './enums';
import { isoDaySchema } from './finance';
import { Role } from './roles';

/* ------------------------------------------------------------------ ruxsatlar */

/** Ko'rish: boshqaruv + direktor (faqat ko'rish) + buxgalter. */
export const BOARD_VIEW_ROLES = [Role.ADMIN, Role.MANAGER, Role.OWNER, Role.ACCOUNTANT] as const;
/** Tahrir (magazin, so'rovlar): admin va menejer. Direktor — faqat ko'rish (docs/06). */
export const BOARD_EDIT_ROLES = [Role.ADMIN, Role.MANAGER] as const;
/** Audit jurnali: admin va direktor. */
export const AUDIT_VIEW_ROLES = [Role.ADMIN, Role.OWNER] as const;

/* ------------------------------------------------------------------ Bosh sahifa */

export const dashboardQuerySchema = z.object({
  days: z
    .enum(['7', '30'])
    .default('7')
    .transform((v) => (v === '30' ? 30 : 7)),
});

export const ATTENTION_KINDS = [
  /** 30 daqiqadan beri hech kim olmagan yangi buyurtma. */
  'NEW_STALE',
  /** Yig'ishda kamomad. */
  'PICK_ISSUE',
  /** Kuryerga berilgan, lekin 15 daqiqadan beri qabul qilinmagan. */
  'NOT_ACCEPTED',
  /** Qarz limitdan oshgan magazin. */
  'OVER_LIMIT',
  /** Ombor qoldig'i minimaldan past. */
  'LOW_STOCK',
] as const;
export type AttentionKind = (typeof ATTENTION_KINDS)[number];

export const dashboardSchema = z.object({
  days: z.number().int(),
  kpi: z.object({
    newOrders: z.number().int(),
    inWarehouse: z.number().int(),
    onTheWay: z.number().int(),
    todayOrders: z.number().int(),
    todaySales: moneySchema,
    todayDelivered: moneySchema,
    debtTotal: moneySchema,
    activeShops: z.number().int(),
  }),
  series: z.array(z.object({ date: z.string(), sales: moneySchema, delivered: moneySchema })),
  topShops: z.array(
    z.object({ id: z.string(), name: z.string(), orders: z.number().int(), total: moneySchema }),
  ),
  topProducts: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      flavor: z.string(),
      imageUrl: z.string(),
      packs: z.number().int(),
      total: moneySchema,
    }),
  ),
  attention: z.array(
    z.object({
      kind: z.enum(ATTENTION_KINDS),
      /** Buyurtma / magazin / mahsulot identifikatori. */
      id: z.string(),
      title: z.string(),
      subtitle: z.string(),
      at: z.string().nullable(),
    }),
  ),
  map: z.object({
    total: z.number().int(),
    noLocation: z.number().int(),
    points: z.array(
      z.object({ id: z.string(), lat: z.number(), lng: z.number(), tone: z.string() }),
    ),
  }),
});
export type Dashboard = z.infer<typeof dashboardSchema>;

/* ------------------------------------------------------------------ Faoliyat (docs/15 §A) */

export const ACTIVITY_GROUPS = ['AGENT', 'WAREHOUSE', 'COURIER', 'ADMIN'] as const;
export type ActivityGroup = (typeof ACTIVITY_GROUPS)[number];

export function activityGroupOf(role: string): ActivityGroup | null {
  if (role === 'AGENT' || role === 'WAREHOUSE' || role === 'COURIER') return role;
  if (role === 'ADMIN' || role === 'MANAGER' || role === 'ACCOUNTANT' || role === 'OWNER') {
    return 'ADMIN';
  }
  return null;
}

export const ACTIVITY_METRIC_KEYS = [
  // diler (agent)
  'orders',
  'amount',
  'shopsVisited',
  'newShops',
  'cancelled',
  'avgCheck',
  'farFromShop',
  // omborchi
  'confirmed',
  'picked',
  'packs',
  'avgPickMin',
  'shortages',
  'handedOver',
  // kuryer
  'delivered',
  'failed',
  'avgDeliveryMin',
  'late',
  'cashCollected',
  'cashHandedOver',
  'distanceKm',
  // admin/menejer
  'edited',
  'rejected',
  'payments',
  'paymentsAmount',
  'assigned',
] as const;
export type ActivityMetricKey = (typeof ACTIVITY_METRIC_KEYS)[number];

/** Rol kartasida ko'rsatiladigan ko'rsatkichlar (tartib bilan, docs/15 §A1 jadvali). */
export const ACTIVITY_METRICS: Record<ActivityGroup, readonly ActivityMetricKey[]> = {
  AGENT: ['orders', 'amount', 'shopsVisited', 'newShops', 'cancelled', 'avgCheck', 'farFromShop'],
  WAREHOUSE: ['confirmed', 'picked', 'packs', 'avgPickMin', 'shortages', 'handedOver'],
  COURIER: [
    'delivered',
    'failed',
    'avgDeliveryMin',
    'late',
    'cashCollected',
    'cashHandedOver',
    'distanceKm',
  ],
  ADMIN: ['confirmed', 'edited', 'rejected', 'payments', 'paymentsAmount', 'assigned'],
};

/** Pul ko'rsatkichlari (formatlash uchun). */
export const ACTIVITY_MONEY_METRICS: readonly ActivityMetricKey[] = [
  'amount',
  'avgCheck',
  'cashCollected',
  'cashHandedOver',
  'paymentsAmount',
];

export const activityRangeQuerySchema = z
  .object({
    from: isoDaySchema.optional(),
    to: isoDaySchema.optional(),
    group: z.enum(ACTIVITY_GROUPS).optional(),
  })
  .refine((q) => !q.from || !q.to || q.from <= q.to, { error: 'from ≤ to' });
export type ActivityRangeQuery = z.infer<typeof activityRangeQuerySchema>;

const metricsSchema = z.partialRecord(z.enum(ACTIVITY_METRIC_KEYS), z.number());

export const activityUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: z.enum(ROLE_VALUES),
  group: z.enum(ACTIVITY_GROUPS),
  avatarUrl: z.string().nullable(),
  firstAt: z.string().nullable(),
  lastAt: z.string().nullable(),
  /** Soat bo'yicha harakatlar soni (0–23, Toshkent). */
  hours: z.array(z.number().int()).length(24),
  actions: z.number().int(),
  metrics: metricsSchema,
});
export type ActivityUser = z.infer<typeof activityUserSchema>;

export const activitySummarySchema = z.object({
  from: z.string(),
  to: z.string(),
  totals: z.object({
    orders: z.number().int(),
    amount: moneySchema,
    newShops: z.number().int(),
    pickedPacks: z.number().int(),
    delivered: z.number().int(),
    failed: z.number().int(),
    cashCollected: moneySchema,
    distanceKm: z.number(),
  }),
  users: z.array(activityUserSchema),
});
export type ActivitySummary = z.infer<typeof activitySummarySchema>;

/** Vaqt chizig'i / lenta yozuvi: faoliyat jurnali yoki buyurtma holati o'tishi. */
export const activityEventSchema = z.object({
  id: z.string(),
  at: z.string(),
  userId: z.string().nullable(),
  userName: z.string().nullable(),
  role: z.enum(ROLE_VALUES).nullable(),
  /** `ORDER_CREATED`, `SHOP_CREATED` ... yoki `STATUS:DELIVERED`. */
  action: z.string(),
  summary: z.string(),
  amount: z.number().int().nullable(),
  orderId: z.string().nullable(),
  lat: z.number().nullable(),
  lng: z.number().nullable(),
});
export type ActivityEvent = z.infer<typeof activityEventSchema>;

export const activityDayQuerySchema = z.object({ date: isoDaySchema.optional() });

export const activityUserDaySchema = z.object({
  date: z.string(),
  user: activityUserSchema,
  timeline: z.array(activityEventSchema),
  /** Diler tashriflari (tartib raqami bilan) — magazin nuqtalari. */
  visits: z.array(
    z.object({
      n: z.number().int(),
      shopId: z.string(),
      name: z.string(),
      lat: z.number(),
      lng: z.number(),
      at: z.string(),
    }),
  ),
  /** Kuryer izi (`[lat, lng]`), docs/11. */
  track: z.array(z.tuple([z.number(), z.number()])),
  orders: z.array(
    z.object({
      id: z.string(),
      number: z.string(),
      shopName: z.string(),
      status: z.enum(ORDER_STATUS_VALUES),
      total: moneySchema,
      at: z.string(),
    }),
  ),
});
export type ActivityUserDay = z.infer<typeof activityUserDaySchema>;

export const activityFeedQuerySchema = z.object({
  /** Shundan keyingilar (jonli lenta) — ISO vaqt. */
  since: z.iso.datetime({ offset: true }).optional(),
  /** Shundan oldingilar (sahifalash). */
  before: z.iso.datetime({ offset: true }).optional(),
  userId: z.string().optional(),
  action: z.string().max(40).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});
export const activityFeedSchema = z.object({
  items: z.array(activityEventSchema),
  serverTime: z.string(),
});
export type ActivityFeed = z.infer<typeof activityFeedSchema>;

export const RANKING_PERIODS = ['week', 'month'] as const;
export type RankingPeriod = (typeof RANKING_PERIODS)[number];

export const activityRankingQuerySchema = z.object({
  period: z.enum(RANKING_PERIODS).default('week'),
});

const rankRow = z.object({
  id: z.string(),
  name: z.string(),
  avatarUrl: z.string().nullable(),
  value: z.number(),
  /** Qo'shimcha: soni yoki foiz. */
  extra: z.number().nullable(),
});
export const activityRankingSchema = z.object({
  period: z.enum(RANKING_PERIODS),
  from: z.string(),
  to: z.string(),
  /** Dilerlar — sotuv summasi (extra: buyurtmalar soni). */
  agents: z.array(rankRow),
  /** Kuryerlar — yetkazilgan (extra: o'z vaqtida %). */
  couriers: z.array(rankRow),
  /** Omborchilar — o'rtacha yig'ish daqiqasi (kam — yaxshi; extra: yig'ilgan buyurtmalar). */
  warehouse: z.array(rankRow),
});
export type ActivityRanking = z.infer<typeof activityRankingSchema>;

export const activityExportQuerySchema = z.object({
  from: isoDaySchema.optional(),
  to: isoDaySchema.optional(),
  format: z.enum(['pdf', 'xlsx']).default('pdf'),
});

/* ------------------------------------------------------------------ Magazinlar xaritasi (docs/10 §B) */

/** Marker rangi (docs/10 §B jadvali; v2: "yangi ariza" o'rniga — so'nggi 7 kunda qo'shilgan). */
export const MAP_SHOP_TONES = ['ok', 'debt', 'overdue', 'blocked', 'new'] as const;
export type MapShopTone = (typeof MAP_SHOP_TONES)[number];

export const mapShopSchema = z.object({
  id: z.string(),
  name: z.string(),
  ownerFullName: z.string(),
  phone: z.string(),
  addressText: z.string(),
  landmark: z.string().nullable(),
  region: z.string(),
  district: z.string(),
  lat: z.number().nullable(),
  lng: z.number().nullable(),
  status: z.enum(['ACTIVE', 'BLOCKED']),
  tone: z.enum(MAP_SHOP_TONES),
  debt: moneySchema,
  creditLimit: moneySchema,
  creditBlocked: z.boolean(),
  /** So'nggi 30 kun yetkazilgan summa. */
  monthlyVolume: moneySchema,
  /** 1–3: aylanma bo'yicha marker o'lchami. */
  sizeLevel: z.number().int().min(1).max(3),
  /** "Uxlab yotgan": N kundan beri buyurtma yo'q. */
  sleeping: z.boolean(),
  lastOrderAt: z.string().nullable(),
  createdAt: z.string(),
  priceListId: z.number().int(),
  priceListName: z.string(),
  agentId: z.string().nullable(),
  agentName: z.string().nullable(),
  createdById: z.string().nullable(),
  createdByName: z.string().nullable(),
});
export type MapShop = z.infer<typeof mapShopSchema>;

export const shopMapSchema = z.object({
  items: z.array(mapShopSchema),
  sleepDays: z.number().int(),
  factory: z.object({ lat: z.number(), lng: z.number(), name: z.string() }).nullable(),
});
export type ShopMap = z.infer<typeof shopMapSchema>;

export const MAP_DEBT_FILTERS = ['any', 'none', 'debt', 'overdue', 'overLimit'] as const;
export const MAP_ACTIVITY_FILTERS = ['any', 'week', 'month', 'sleeping', 'never'] as const;

export const mapFilterSchema = z.object({
  q: z.string().trim().max(80).optional(),
  region: z.string().max(60).optional(),
  district: z.string().max(60).optional(),
  tone: z.enum(MAP_SHOP_TONES).optional(),
  priceListId: z.coerce.number().int().positive().optional(),
  /** Qaysi diler qo'shgan / biriktirilgan (v2). */
  agentId: z.string().optional(),
  debt: z.enum(MAP_DEBT_FILTERS).default('any'),
  activity: z.enum(MAP_ACTIVITY_FILTERS).default('any'),
  minVolume: z.coerce.number().int().min(0).optional(),
});
export type MapFilter = z.input<typeof mapFilterSchema>;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Brauzer va server bir xil filtrlaydi (eksport aynan ko'ringanini beradi). */
export function filterMapShops(
  items: readonly MapShop[],
  f: MapFilter,
  now: Date = new Date(),
): MapShop[] {
  const q = f.q?.trim().toLowerCase() ?? '';
  const digits = q.replace(/\D/g, '');
  const debt = f.debt ?? 'any';
  const activity = f.activity ?? 'any';
  return items.filter((s) => {
    if (q) {
      const hay = `${s.name} ${s.ownerFullName} ${s.addressText}`.toLowerCase();
      const phoneHit = digits.length >= 3 && s.phone.replace(/\D/g, '').includes(digits);
      if (!hay.includes(q) && !phoneHit) return false;
    }
    if (f.region && s.region !== f.region) return false;
    if (f.district && s.district !== f.district) return false;
    if (f.tone && s.tone !== f.tone) return false;
    if (f.priceListId !== undefined && s.priceListId !== Number(f.priceListId)) return false;
    if (f.agentId && s.agentId !== f.agentId && s.createdById !== f.agentId) return false;
    if (f.minVolume !== undefined && s.monthlyVolume < Number(f.minVolume)) return false;
    if (debt === 'none' && s.debt > 0) return false;
    if (debt === 'debt' && s.debt <= 0) return false;
    if (debt === 'overdue' && s.tone !== 'overdue') return false;
    if (debt === 'overLimit' && !(s.debt > s.creditLimit)) return false;
    if (activity !== 'any') {
      const last = s.lastOrderAt ? new Date(s.lastOrderAt).getTime() : null;
      const ago = last === null ? Infinity : (now.getTime() - last) / DAY_MS;
      if (activity === 'week' && ago > 7) return false;
      if (activity === 'month' && ago > 30) return false;
      if (activity === 'sleeping' && !s.sleeping) return false;
      if (activity === 'never' && last !== null) return false;
    }
    return true;
  });
}

export const mapOrdersQuerySchema = z.object({ date: isoDaySchema.optional() });
export const mapOrdersSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      number: z.string(),
      shopName: z.string(),
      status: z.enum(ORDER_STATUS_VALUES),
      total: moneySchema,
      lat: z.number(),
      lng: z.number(),
    }),
  ),
});
export type MapOrders = z.infer<typeof mapOrdersSchema>;

/* ------------------------------------------------------------------ Hisobotlar */

export const BOARD_REPORTS = [
  'sales-daily',
  'sales-shops',
  'sales-products',
  'sales-regions',
  'agents',
  'couriers',
  'debts',
] as const;
export type BoardReport = (typeof BOARD_REPORTS)[number];

export const boardReportQuerySchema = z.object({
  from: isoDaySchema.optional(),
  to: isoDaySchema.optional(),
  format: z.enum(['json', 'pdf', 'xlsx']).default('json'),
});

const cellSchema = z.union([z.string(), z.number(), z.null()]);
export const reportViewSchema = z.object({
  title: z.string(),
  subtitle: z.string(),
  columns: z.array(z.object({ title: z.string(), align: z.enum(['left', 'right']) })),
  /** Pul ustunlari (formatlash uchun) — indekslar. */
  money: z.array(z.number().int()),
  rows: z.array(z.array(cellSchema)),
  totals: z.array(cellSchema).nullable(),
});
export type ReportView = z.infer<typeof reportViewSchema>;

/* ------------------------------------------------------------------ Audit */

export const auditQuerySchema = z.object({
  q: z.string().trim().max(60).optional(),
  entity: z.string().trim().max(40).optional(),
  userId: z.string().optional(),
  from: isoDaySchema.optional(),
  to: isoDaySchema.optional(),
  /** Shundan kichik id (sahifalash). */
  before: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const auditEntrySchema = z.object({
  id: z.number().int(),
  at: z.string(),
  userId: z.string().nullable(),
  userName: z.string().nullable(),
  role: z.enum(ROLE_VALUES).nullable(),
  action: z.string(),
  entity: z.string(),
  entityId: z.string().nullable(),
  before: z.unknown(),
  after: z.unknown(),
  ip: z.string().nullable(),
});
export type AuditEntry = z.infer<typeof auditEntrySchema>;

export const auditListSchema = z.object({
  items: z.array(auditEntrySchema),
  nextBefore: z.number().int().nullable(),
  entities: z.array(z.string()),
});
export type AuditList = z.infer<typeof auditListSchema>;

/* ------------------------------------------------------------------ Magazin boshqaruvi (admin) */

export const adminShopQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  status: z.enum(['ACTIVE', 'BLOCKED']).optional(),
  agentId: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
});

export const adminShopRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  ownerFullName: z.string(),
  phone: z.string(),
  region: z.string(),
  district: z.string(),
  addressText: z.string(),
  status: z.enum(['ACTIVE', 'BLOCKED']),
  debt: moneySchema,
  creditLimit: moneySchema,
  priceListName: z.string(),
  agentName: z.string().nullable(),
  lastOrderAt: z.string().nullable(),
  hasLocation: z.boolean(),
  pendingRequests: z.number().int(),
});
export type AdminShopRow = z.infer<typeof adminShopRowSchema>;

export const adminShopListSchema = z.object({
  items: z.array(adminShopRowSchema),
  total: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
  pendingRequests: z.number().int(),
});
export type AdminShopList = z.infer<typeof adminShopListSchema>;

export const adminShopPatchSchema = z
  .object({
    status: z.enum(['ACTIVE', 'BLOCKED']),
    priceListId: z.number().int().positive(),
    assignedAgentId: z.string().nullable(),
    minOrderAmount: moneySchema.nullable(),
    notes: z.string().trim().max(1000).nullable(),
    /** B70: qarz limiti. */
    creditLimit: moneySchema.max(10_000_000_000),
  })
  .partial();
export type AdminShopPatch = z.infer<typeof adminShopPatchSchema>;

export const adminShopDetailSchema = z.object({
  shop: mapShopSchema.extend({
    inn: z.string().nullable(),
    extraPhone: z.string().nullable(),
    photoUrl: z.string().nullable(),
    ownerPhotoUrl: z.string().nullable(),
    minOrderAmount: moneySchema.nullable(),
    notes: z.string().nullable(),
    assignedAgentId: z.string().nullable(),
  }),
  stats: z.object({
    orders: z.number().int(),
    delivered: moneySchema,
    avgCheck: moneySchema,
  }),
  recentOrders: z.array(
    z.object({
      id: z.string(),
      number: z.string(),
      status: z.enum(ORDER_STATUS_VALUES),
      total: moneySchema,
      createdAt: z.string(),
    }),
  ),
});
export type AdminShopDetail = z.infer<typeof adminShopDetailSchema>;

export const SHOP_REQUEST_DECISIONS = ['APPROVE', 'REJECT'] as const;

export const shopRequestSchema = z.object({
  id: z.string(),
  shopId: z.string(),
  shopName: z.string(),
  requestedBy: z.string(),
  createdAt: z.string(),
  /** Maydon → [joriy, so'ralgan] (matn ko'rinishida). */
  changes: z.array(z.object({ field: z.string(), from: z.string(), to: z.string() })),
});
export type ShopRequest = z.infer<typeof shopRequestSchema>;

export const shopRequestListSchema = z.object({ items: z.array(shopRequestSchema) });

export const shopRequestDecisionSchema = z.object({
  decision: z.enum(SHOP_REQUEST_DECISIONS),
  comment: z.string().trim().max(255).optional(),
});

/* ------------------------------------------------------------------ Agentlar va kuryerlar */

export const staffBoardQuerySchema = z.object({ date: isoDaySchema.optional() });

export const agentBoardSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      phone: z.string().nullable(),
      avatarUrl: z.string().nullable(),
      isActive: z.boolean(),
      lastSeenAt: z.string().nullable(),
      shops: z.number().int(),
      todayOrders: z.number().int(),
      todayAmount: moneySchema,
      monthOrders: z.number().int(),
      monthAmount: moneySchema,
      debt: moneySchema,
    }),
  ),
});
export type AgentBoard = z.infer<typeof agentBoardSchema>;
