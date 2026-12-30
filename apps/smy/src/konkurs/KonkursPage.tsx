import { AuthImage, useSession } from '@smy/core';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Input,
  PasswordInput,
  Select,
  Sheet,
  SkeletonCard,
  SkeletonGroup,
  StatCard,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  cn,
  toast,
} from '@smy/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Bot,
  Camera,
  Download,
  Gift,
  KeyRound,
  Megaphone,
  PauseCircle,
  PlayCircle,
  ScrollText,
  Search,
  Settings2,
  ShieldAlert,
  Trophy,
  UserCheck,
  UserCog,
  Users,
} from 'lucide-react';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useState, type ReactNode, type SyntheticEvent } from 'react';
import { Accounts } from './Accounts';
import {
  KONKURS_KEY,
  broadcastsQuery,
  connectBot,
  connectionQuery,
  disconnectBot,
  drawsQuery,
  exportCsv,
  logsQuery,
  newKey,
  participantsQuery,
  photoUrl,
  rejectionsQuery,
  retryPhoto,
  runDraw,
  saveConnection,
  saveSettings,
  setStatus,
  settingsQuery,
  startBroadcast,
  statusQuery,
  stopBroadcast,
  testChannel,
  type KonkursSettings,
  type KonkursStatus,
  type Participant,
} from './api';

/** Toshkent vaqti: 30.12.2026 09:43 */
const dt = new Intl.DateTimeFormat('uz-UZ', {
  timeZone: 'Asia/Tashkent',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});
const when = (iso: string) => dt.format(new Date(iso)).replace(',', '');
const num = new Intl.NumberFormat('ru-RU');
const errMsg = (e: unknown) => (e instanceof Error ? e.message : 'Xatolik');

const CONTEST: Record<KonkursStatus['contest'], { label: string; cls: string }> = {
  open: { label: 'Faol — qabul qilinmoqda', cls: 'bg-success-soft text-success' },
  before: { label: 'Hali boshlanmagan', cls: 'bg-warning-soft text-warning' },
  after: { label: 'Tugagan', cls: 'bg-danger-soft text-danger' },
  paused: { label: "To'xtatilgan", cls: 'bg-danger-soft text-danger' },
};
const PSTATUS: Record<Participant['status'], { label: string; cls: string }> = {
  active: { label: 'Tasdiqlangan', cls: 'bg-success-soft text-success' },
  suspicious: { label: 'Shubhali', cls: 'bg-warning-soft text-warning' },
  cancelled: { label: 'Bekor qilingan', cls: 'bg-danger-soft text-danger' },
};
const REASON: Record<string, string> = {
  screen: 'Ekrandan olingan',
  too_small: 'Rasm kichik',
  too_big: 'Rasm katta',
  bad_type: 'Format xato',
  bad_image: "O'qib bo'lmadi",
};
const AUDIENCE = [
  { value: 'participants', label: 'Faqat ishtirokchilar' },
  { value: 'registered', label: "Ro'yxatdan o'tganlar" },
  { value: 'all', label: 'Botdagi hamma' },
];

function Badge({ cls, children }: { cls: string; children: ReactNode }) {
  return (
    <span
      className={cn('inline-flex h-7 items-center rounded-full px-2.5 text-xs font-semibold', cls)}
    >
      {children}
    </span>
  );
}

function useInvalidate() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: KONKURS_KEY });
}

/* ------------------------------------------------------------- ulanish */

function ConnectionCard({ url, configured }: { url: string | null; configured: boolean }) {
  const session = useSession();
  const qc = useQueryClient();
  const [u, setU] = useState(url ?? 'https://');
  const [key, setKey] = useState('');
  const save = useMutation({
    // "https://" oldindan yozilgan maydonga to'liq manzil qo'yilsa — takror prefiks olib tashlanadi
    mutationFn: () =>
      saveConnection(
        session,
        u
          .trim()
          .replace(/^(https?:\/\/)+/i, '$1')
          .replace(/\/+$/, ''),
        key.trim() || null,
      ),
    onSuccess: async () => {
      setKey('');
      toast.success('Saqlandi');
      await qc.invalidateQueries({ queryKey: KONKURS_KEY });
    },
    onError: (e) => {
      toast.error(errMsg(e));
    },
  });
  const gen = useMutation({
    mutationFn: () => newKey(session),
    onSuccess: (r) => {
      setKey(r.key);
      void navigator.clipboard.writeText(r.key).then(
        () => {
          toast.success('Kalit nusxalandi');
        },
        () => undefined,
      );
    },
  });
  const submit = (e: SyntheticEvent) => {
    e.preventDefault();
    save.mutate();
  };
  return (
    <Card padding="lg" className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <span className="grid size-11 place-items-center rounded-full bg-primary-soft text-primary">
          <KeyRound className="size-5" aria-hidden />
        </span>
        <div>
          <h2 className="text-lg font-semibold text-1">Konkurs serveriga ulanish</h2>
          <p className="text-sm text-2">
            {configured ? 'Ulangan' : 'Konkurs manzili va ulash kalitini kiriting.'}
          </p>
        </div>
      </div>
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <Input
          label="Konkurs manzili"
          placeholder="https://konkurs.barff.uz"
          value={u}
          inputMode="url"
          onChange={(e) => {
            setU(e.target.value);
          }}
        />
        <PasswordInput
          label="Ulash kaliti"
          hint={
            configured
              ? "Bo'sh qoldirsangiz — eski kalit qoladi. Kalit konkurs serverida SMY_KEY sifatida turadi."
              : 'Kalit konkurs serverida SMY_KEY sifatida turadi.'
          }
          value={key}
          onChange={(e) => {
            setKey(e.target.value);
          }}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" loading={save.isPending}>
            Saqlash
          </Button>
          <Button
            type="button"
            variant="secondary"
            loading={gen.isPending}
            onClick={() => {
              gen.mutate();
            }}
          >
            Yangi kalit yaratish
          </Button>
        </div>
      </form>
    </Card>
  );
}

/* ------------------------------------------------------------- umumiy */

function Overview({ st }: { st: KonkursStatus }) {
  const session = useSession();
  const invalidate = useInvalidate();
  const [ask, setAsk] = useState(false);
  const paused = st.contest === 'paused';
  const toggle = useMutation({
    mutationFn: () => saveSettings(session, { paused: !paused }),
    onSuccess: async () => {
      toast.success(paused ? 'Konkurs davom etmoqda' : "Konkurs to'xtatildi");
      await invalidate();
    },
    onError: (e) => {
      toast.error(errMsg(e));
    },
  });
  const c = st.counts;
  const max = Math.max(1, ...st.days.map((d) => d.count));
  return (
    <div className="flex flex-col gap-5">
      <Card
        padding="lg"
        className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between"
      >
        <div className="flex flex-col gap-2">
          <h2 className="text-xl font-bold text-1">{st.title}</h2>
          <div className="flex flex-wrap items-center gap-2">
            <Badge cls={CONTEST[st.contest].cls}>{CONTEST[st.contest].label}</Badge>
            <Badge
              cls={st.bot.connected ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger'}
            >
              {st.bot.connected ? `Bot: @${st.bot.username ?? ''}` : 'Bot ulanmagan'}
            </Badge>
            {st.storageChannels === 0 ? (
              <Badge cls="bg-warning-soft text-warning">Saqlash kanali yo'q</Badge>
            ) : null}
          </div>
        </div>
        <Button
          variant={paused ? 'success' : 'danger'}
          size="lg"
          loading={toggle.isPending}
          onClick={() => {
            if (paused) toggle.mutate();
            else setAsk(true);
          }}
        >
          {paused ? <PlayCircle aria-hidden /> : <PauseCircle aria-hidden />}
          {paused ? 'Davom ettirish' : "To'xtatish"}
        </Button>
      </Card>
      <ConfirmDialog
        open={ask}
        onOpenChange={setAsk}
        title="Konkursni to'xtatasizmi?"
        description="Yangi ishtirokchilar qabul qilinmaydi. Botga yozganlarga to'xtatilganlik matni ko'rsatiladi."
        confirmLabel="To'xtatish"
        tone="danger"
        onConfirm={() => {
          setAsk(false);
          toggle.mutate();
        }}
      />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        <StatCard
          label="Ishtirokchilar"
          value={num.format(c.active + c.suspicious)}
          icon={<Trophy />}
          tone="done"
          delta={`+${num.format(c.last24h)} so'nggi 24 soatda`}
        />
        <StatCard
          label="Ro'yxatdan o'tgan"
          value={num.format(c.registered)}
          icon={<UserCheck />}
          tone="primary"
          delta={`${num.format(c.users)} botga kirgan`}
          deltaTone="neutral"
        />
        <StatCard
          label="Shubhali"
          value={num.format(c.suspicious)}
          icon={<ShieldAlert />}
          tone="warning"
          delta={`${num.format(c.cancelled)} bekor qilingan`}
          deltaTone="neutral"
        />
        <StatCard
          label="Rad etilgan rasm"
          value={num.format(c.rejected24h)}
          icon={<Camera />}
          tone="danger"
          delta="so'nggi 24 soatda"
          deltaTone="neutral"
        />
      </div>
      {c.queued > 0 || c.failed > 0 ? (
        <Card padding="md" className="flex flex-wrap gap-4 text-sm">
          <span>
            Navbatda: <b>{c.queued}</b>
          </span>
          {c.failed > 0 ? (
            <span className="text-danger">
              Saqlanmagan: <b>{c.failed}</b> (Ishtirokchilar bo'limidan qayta yuboring)
            </span>
          ) : null}
        </Card>
      ) : null}
      <Card padding="lg" className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-1">So'nggi 14 kun</h2>
        {st.days.length === 0 ? (
          <p className="text-sm text-3">Hali ishtirokchi yo'q.</p>
        ) : (
          <ul className="flex h-40 items-end gap-1.5" aria-label="Kunlik ishtirokchilar">
            {st.days.map((d) => (
              <li
                key={d.date}
                className="flex h-full flex-1 flex-col items-center justify-end gap-1"
              >
                <span className="text-xs font-semibold text-2 tabular-nums">{d.count}</span>
                <span
                  className="w-full rounded-t-md bg-primary"
                  style={{ height: `${Math.max(4, (d.count / max) * 100)}%` }}
                />
                <span className="text-[11px] text-3 tabular-nums">
                  {d.date.slice(8)}.{d.date.slice(5, 7)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------- ishtirokchilar */

function ParticipantSheet({ p, onClose }: { p: Participant; onClose: () => void }) {
  const session = useSession();
  const invalidate = useInvalidate();
  const [note, setNote] = useState(p.note ?? '');
  const [notify, setNotify] = useState(true);
  const change = useMutation({
    mutationFn: (s: Participant['status']) => setStatus(session, p.id, s, note.trim(), notify),
    onSuccess: async () => {
      toast.success('Saqlandi');
      await invalidate();
      onClose();
    },
    onError: (e) => {
      toast.error(errMsg(e));
    },
  });
  const retry = useMutation({
    mutationFn: () => retryPhoto(session, p.photoId ?? 0),
    onSuccess: async () => {
      toast.success('Navbatga qo‘yildi');
      await invalidate();
    },
  });
  return (
    <Sheet
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={p.code}
      description={`${p.name} · ${p.phone}`}
    >
      <div className="flex flex-col gap-4 pb-4">
        {p.photoId && p.photoStatus === 'stored' ? (
          <AuthImage
            url={photoUrl(p.photoId)}
            alt={`${p.code} rasmi`}
            className="w-full rounded-lg object-contain"
          />
        ) : (
          <div className="flex flex-col gap-2 rounded-lg bg-bg-subtle p-4 text-sm text-2">
            <span>Rasm holati: {p.photoStatus === 'failed' ? 'saqlanmadi' : 'navbatda'}</span>
            {p.photoStatus === 'failed' ? (
              <Button
                size="sm"
                variant="secondary"
                loading={retry.isPending}
                onClick={() => {
                  retry.mutate();
                }}
              >
                Qayta yuborish
              </Button>
            ) : null}
          </div>
        )}
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="text-3">Holat</dt>
            <dd>
              <Badge cls={PSTATUS[p.status].cls}>{PSTATUS[p.status].label}</Badge>
            </dd>
          </div>
          <div>
            <dt className="text-3">Sana</dt>
            <dd className="font-medium text-1">{when(p.createdAt)}</dd>
          </div>
          <div>
            <dt className="text-3">Ekran bali</dt>
            <dd className="font-medium text-1">{p.screenScore ?? '—'} / 100</dd>
          </div>
          <div>
            <dt className="text-3">Telegram</dt>
            <dd className="font-medium text-1">
              {p.username ? `@${p.username}` : p.tgId}
              {p.botBlocked ? ' (botni bloklagan)' : ''}
            </dd>
          </div>
        </dl>
        <Textarea
          label="Izoh (sabab)"
          value={note}
          rows={2}
          maxLength={250}
          onChange={(e) => {
            setNote(e.target.value);
          }}
        />
        <label className="flex min-h-11 items-center justify-between gap-3">
          <span className="font-medium">Ishtirokchiga botda xabar berish</span>
          <Switch aria-label="Xabar berish" checked={notify} onCheckedChange={setNotify} />
        </label>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <Button
            variant="success"
            disabled={p.status === 'active'}
            loading={change.isPending && change.variables === 'active'}
            onClick={() => {
              change.mutate('active');
            }}
          >
            Tasdiqlash
          </Button>
          <Button
            variant="secondary"
            disabled={p.status === 'suspicious'}
            loading={change.isPending && change.variables === 'suspicious'}
            onClick={() => {
              change.mutate('suspicious');
            }}
          >
            Shubhali
          </Button>
          <Button
            variant="danger"
            disabled={p.status === 'cancelled'}
            loading={change.isPending && change.variables === 'cancelled'}
            onClick={() => {
              change.mutate('cancelled');
            }}
          >
            Bekor qilish
          </Button>
        </div>
      </div>
    </Sheet>
  );
}

function Participants() {
  const session = useSession();
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [status, setSt] = useState('all');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<Participant | null>(null);
  const list = useQuery(participantsQuery(session, query, status, page));
  const dl = useMutation({
    mutationFn: () => exportCsv(session),
    onSuccess: (blob) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'barff-konkurs.csv';
      a.click();
      setTimeout(() => {
        URL.revokeObjectURL(a.href);
      }, 5000);
    },
    onError: (e) => {
      toast.error(errMsg(e));
    },
  });
  const submit = (e: SyntheticEvent) => {
    e.preventDefault();
    setPage(1);
    setQuery(q.trim());
  };
  const pages = list.data ? Math.max(1, Math.ceil(list.data.total / list.data.size)) : 1;
  return (
    <div className="flex flex-col gap-4">
      <Card padding="md" className="flex flex-col gap-3 md:flex-row md:items-end">
        <form className="flex flex-1 gap-2" onSubmit={submit} role="search">
          <Input
            className="flex-1"
            label="Qidirish"
            placeholder="Raqam, ism, telefon yoki @username"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
            }}
          />
          <Button type="submit" variant="secondary" className="self-end" aria-label="Qidirish">
            <Search aria-hidden />
          </Button>
        </form>
        <Select
          label="Holat"
          value={status}
          onValueChange={(v) => {
            setSt(v);
            setPage(1);
          }}
          options={[
            { value: 'all', label: 'Hammasi' },
            { value: 'active', label: 'Tasdiqlangan' },
            { value: 'suspicious', label: 'Shubhali' },
            { value: 'cancelled', label: 'Bekor qilingan' },
          ]}
        />
        <Button
          variant="secondary"
          loading={dl.isPending}
          onClick={() => {
            dl.mutate();
          }}
        >
          <Download aria-hidden />
          Excel (CSV)
        </Button>
      </Card>
      {list.isPending ? (
        <SkeletonGroup>
          <SkeletonCard />
          <SkeletonCard />
        </SkeletonGroup>
      ) : list.isError ? (
        <ErrorState
          description={errMsg(list.error)}
          onRetry={() => {
            void list.refetch();
          }}
        />
      ) : list.data.items.length === 0 ? (
        <Card padding="lg">
          <EmptyState
            icon={<Users />}
            title="Ishtirokchi topilmadi"
            description={
              query ? "Boshqa so'z bilan qidirib ko'ring." : "Ishtirokchilar shu yerda ko'rinadi."
            }
          />
        </Card>
      ) : (
        <Card padding="none" className="overflow-hidden">
          <p className="border-b border-border px-4 py-3 text-sm text-2">
            Jami: <b className="text-1">{num.format(list.data.total)}</b>
          </p>
          <ul className="divide-y divide-border">
            {list.data.items.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left hover:bg-bg-subtle focus-visible:bg-bg-subtle"
                  onClick={() => {
                    setOpen(p);
                  }}
                >
                  <span className="shrink-0 whitespace-nowrap font-bold tabular-nums text-1">
                    {p.code}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-1">{p.name}</span>
                    <span className="block truncate text-sm text-3">
                      {p.phone} · {when(p.createdAt)}
                    </span>
                  </span>
                  <Badge cls={PSTATUS[p.status].cls}>{PSTATUS[p.status].label}</Badge>
                </button>
              </li>
            ))}
          </ul>
          {pages > 1 ? (
            <div className="flex items-center justify-between border-t border-border px-4 py-2">
              <Button
                size="sm"
                variant="ghost"
                disabled={page <= 1}
                onClick={() => {
                  setPage(page - 1);
                }}
              >
                Oldingi
              </Button>
              <span className="text-sm text-2 tabular-nums">
                {page} / {pages}
              </span>
              <Button
                size="sm"
                variant="ghost"
                disabled={page >= pages}
                onClick={() => {
                  setPage(page + 1);
                }}
              >
                Keyingi
              </Button>
            </div>
          ) : null}
        </Card>
      )}
      {open ? (
        <ParticipantSheet
          p={open}
          onClose={() => {
            setOpen(null);
          }}
        />
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------- g'oliblar */

function Winners() {
  const session = useSession();
  const invalidate = useInvalidate();
  const draws = useQuery(drawsQuery(session));
  const [title, setTitle] = useState('Bosh sovrin');
  const [count, setCount] = useState('1');
  const [susp, setSusp] = useState(false);
  const [ask, setAsk] = useState(false);
  const n = Number(count);
  const valid = title.trim().length >= 2 && Number.isInteger(n) && n >= 1 && n <= 100;
  const run = useMutation({
    mutationFn: () => runDraw(session, title.trim(), n, susp),
    onSuccess: async (r) => {
      toast.success(`${r.winners.length} ta g'olib aniqlandi (${r.poolSize} ishtirokchidan)`);
      await invalidate();
    },
    onError: (e) => {
      toast.error(errMsg(e));
    },
  });
  return (
    <div className="flex flex-col gap-4">
      <Card padding="lg" className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-full bg-warning-soft text-warning">
            <Gift className="size-5" aria-hidden />
          </span>
          <div>
            <h2 className="text-lg font-semibold text-1">G'olibni aniqlash</h2>
            <p className="text-sm text-2">
              Tasodifiy (kriptografik) tanlov. Avval yutganlar qayta tanlanmaydi. Natija jurnalga
              yoziladi.
            </p>
          </div>
        </div>
        <div className="grid gap-3 md:grid-cols-[1fr_140px]">
          <Input
            label="Sovrin nomi"
            value={title}
            maxLength={120}
            onChange={(e) => {
              setTitle(e.target.value);
            }}
          />
          <Input
            label="Nechta g'olib"
            inputMode="numeric"
            value={count}
            onChange={(e) => {
              setCount(e.target.value.replace(/\D/g, ''));
            }}
          />
        </div>
        <label className="flex min-h-11 items-center justify-between gap-3">
          <span className="font-medium">Shubhali ishtirokchilar ham qatnashsin</span>
          <Switch aria-label="Shubhalilar ham" checked={susp} onCheckedChange={setSusp} />
        </label>
        <Button
          size="lg"
          disabled={!valid}
          loading={run.isPending}
          onClick={() => {
            setAsk(true);
          }}
        >
          <Trophy aria-hidden />
          G'olibni aniqlash
        </Button>
      </Card>
      <ConfirmDialog
        open={ask}
        onOpenChange={setAsk}
        title={`${title.trim()}: ${n} ta g'olib`}
        description="Natija saqlanadi va o'zgartirib bo'lmaydi."
        confirmLabel="Aniqlash"
        onConfirm={() => {
          setAsk(false);
          run.mutate();
        }}
      />
      {draws.isPending ? (
        <SkeletonCard />
      ) : draws.isError ? (
        <ErrorState
          onRetry={() => {
            void draws.refetch();
          }}
        />
      ) : draws.data.items.length === 0 ? (
        <Card padding="lg">
          <EmptyState icon={<Trophy />} title="Hali g'olib aniqlanmagan" />
        </Card>
      ) : (
        draws.data.items.map((d) => (
          <Card key={d.id} padding="lg" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-lg font-semibold text-1">{d.title}</h3>
              <span className="text-sm text-3">
                {when(d.createdAt)} · {d.poolSize} ishtirokchidan · {d.actor ?? ''}
              </span>
            </div>
            <ol className="flex flex-col gap-2">
              {d.winners.map((w) => (
                <li
                  key={w.code}
                  className="flex items-center gap-3 rounded-lg bg-bg-subtle px-3 py-2.5"
                >
                  <span className="grid size-8 place-items-center rounded-full bg-warning-soft text-sm font-bold text-warning">
                    {w.place}
                  </span>
                  <span className="font-bold tabular-nums text-1">{w.code}</span>
                  <span className="min-w-0 flex-1 truncate text-2">
                    {w.name} · {w.phone}
                    {w.username ? ` · @${w.username}` : ''}
                  </span>
                </li>
              ))}
            </ol>
          </Card>
        ))
      )}
    </div>
  );
}

/* ------------------------------------------------------------- e'lon */

function Broadcasts() {
  const session = useSession();
  const invalidate = useInvalidate();
  const list = useQuery(broadcastsQuery(session));
  const [aud, setAud] = useState('participants');
  const [text, setText] = useState('');
  const [ask, setAsk] = useState(false);
  const start = useMutation({
    mutationFn: () => startBroadcast(session, aud, text.trim()),
    onSuccess: async (r) => {
      toast.success(`Yuborilmoqda: ${r.total} kishiga`);
      setText('');
      await invalidate();
    },
    onError: (e) => {
      toast.error(errMsg(e));
    },
  });
  const stop = useMutation({
    mutationFn: (id: number) => stopBroadcast(session, id),
    onSuccess: invalidate,
  });
  return (
    <div className="flex flex-col gap-4">
      <Card padding="lg" className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-1">Botda e'lon yuborish</h2>
        <Select label="Kimga" value={aud} onValueChange={setAud} options={AUDIENCE} />
        <Textarea
          label="Matn"
          hint="Qalin: <b>matn</b>. G'oliblarni e'lon qilish uchun ham shu yerdan."
          value={text}
          rows={5}
          maxLength={4000}
          onChange={(e) => {
            setText(e.target.value);
          }}
        />
        <Button
          size="lg"
          disabled={text.trim().length < 2}
          loading={start.isPending}
          onClick={() => {
            setAsk(true);
          }}
        >
          <Megaphone aria-hidden />
          Yuborish
        </Button>
      </Card>
      <ConfirmDialog
        open={ask}
        onOpenChange={setAsk}
        title="E'lonni yuborasizmi?"
        description={`${AUDIENCE.find((a) => a.value === aud)?.label ?? ''} — xabar bekor qilib bo'lmaydi.`}
        confirmLabel="Yuborish"
        onConfirm={() => {
          setAsk(false);
          start.mutate();
        }}
      />
      {list.isPending ? (
        <SkeletonCard />
      ) : list.isError ? (
        <ErrorState
          onRetry={() => {
            void list.refetch();
          }}
        />
      ) : list.data.items.length === 0 ? (
        <Card padding="lg">
          <EmptyState icon={<Megaphone />} title="Hali e'lon yuborilmagan" />
        </Card>
      ) : (
        <Card padding="none" className="overflow-hidden">
          <ul className="divide-y divide-border">
            {list.data.items.map((b) => (
              <li key={b.id} className="flex flex-col gap-2 px-4 py-3">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <Badge
                    cls={
                      b.status === 'running'
                        ? 'bg-primary-soft text-primary'
                        : b.status === 'done'
                          ? 'bg-success-soft text-success'
                          : 'bg-bg-subtle text-2'
                    }
                  >
                    {b.status === 'running'
                      ? 'Yuborilmoqda'
                      : b.status === 'done'
                        ? 'Tugadi'
                        : "To'xtatildi"}
                  </Badge>
                  <span className="text-2 tabular-nums">
                    {b.sent} / {b.total}
                    {b.failed ? ` · ${b.failed} xato` : ''}
                  </span>
                  <span className="ml-auto text-3">{when(b.createdAt)}</span>
                </div>
                <p className="line-clamp-2 text-sm text-1">{b.text}</p>
                {b.status === 'running' ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    className="self-start"
                    loading={stop.isPending}
                    onClick={() => {
                      stop.mutate(b.id);
                    }}
                  >
                    To'xtatish
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

/* ------------------------------------------------------------- sozlamalar */

const toLocal = (iso: string | null) => {
  if (!iso) return '';
  const d = new Date(new Date(iso).getTime() + 5 * 3600_000);
  return d.toISOString().slice(0, 16);
};
const fromLocal = (v: string) => (v ? new Date(`${v}:00+05:00`).toISOString() : null);

function BotCard({
  connected,
  username,
  webhookUrl,
}: {
  connected: boolean;
  username: string | null;
  webhookUrl: string;
}) {
  const session = useSession();
  const invalidate = useInvalidate();
  const [token, setToken] = useState('');
  const connect = useMutation({
    mutationFn: () => connectBot(session, token.trim()),
    onSuccess: async (r) => {
      toast.success(`Bot ulandi: @${r.username ?? ''}`);
      setToken('');
      await invalidate();
    },
    onError: (e) => {
      toast.error(errMsg(e));
    },
  });
  const off = useMutation({ mutationFn: () => disconnectBot(session), onSuccess: invalidate });
  return (
    <Card padding="lg" className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <span className="grid size-11 place-items-center rounded-full bg-primary-soft text-primary">
          <Bot className="size-5" aria-hidden />
        </span>
        <div>
          <h2 className="text-lg font-semibold text-1">Telegram bot</h2>
          <p className="text-sm text-2">
            {connected
              ? `Ulangan: @${username ?? ''}`
              : 'Token @BotFather dan olinadi. Shifrlab saqlanadi, qayta ko‘rsatilmaydi.'}
          </p>
        </div>
      </div>
      <PasswordInput
        label={connected ? 'Yangi token (almashtirish)' : 'Bot tokeni'}
        value={token}
        onChange={(e) => {
          setToken(e.target.value);
        }}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          disabled={token.trim().length < 30}
          loading={connect.isPending}
          onClick={() => {
            connect.mutate();
          }}
        >
          Ulash
        </Button>
        {connected ? (
          <Button
            variant="ghost"
            loading={off.isPending}
            onClick={() => {
              off.mutate();
            }}
          >
            Uzish
          </Button>
        ) : null}
      </div>
      <p className="text-xs text-3">Webhook: {webhookUrl}</p>
    </Card>
  );
}

function SettingsForm({ s }: { s: KonkursSettings }) {
  const session = useSession();
  const invalidate = useInvalidate();
  const [f, setF] = useState(s);
  const [start, setStart] = useState(toLocal(s.contestStart));
  const [end, setEnd] = useState(toLocal(s.contestEnd));
  const [channel, setChannel] = useState(s.storageChannels.join('\n'));
  const set = <K extends keyof KonkursSettings>(k: K, v: KonkursSettings[K]) => {
    setF((p) => ({ ...p, [k]: v }));
  };
  const channels = channel
    .split(/[\s,]+/)
    .map((x) => x.trim())
    .filter(Boolean);
  const save = useMutation({
    mutationFn: () =>
      saveSettings(session, {
        ...f,
        contestStart: fromLocal(start),
        contestEnd: fromLocal(end),
        storageChannels: channels,
      }),
    onSuccess: async () => {
      toast.success('Saqlandi');
      await invalidate();
    },
    onError: (e) => {
      toast.error(errMsg(e));
    },
  });
  const test = useMutation({
    mutationFn: (id: string) => testChannel(session, id),
    onSuccess: (r) => {
      toast.success(`Kanal ishlayapti: ${r.title}`);
    },
    onError: (e) => {
      toast.error(errMsg(e));
    },
  });
  const submit = (e: SyntheticEvent) => {
    e.preventDefault();
    save.mutate();
  };
  const text = (
    k: 'welcomeText' | 'rulesText' | 'helpText' | 'successText' | 'closedText' | 'pausedText',
    label: string,
    hint?: string,
  ) => (
    <Textarea
      label={label}
      {...(hint ? { hint } : {})}
      value={f[k]}
      rows={4}
      onChange={(e) => {
        set(k, e.target.value);
      }}
    />
  );
  return (
    <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
      <Card padding="lg" className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-1">Konkurs</h2>
        <Input
          label="Nomi"
          value={f.contestTitle}
          maxLength={80}
          onChange={(e) => {
            set('contestTitle', e.target.value);
          }}
        />
        <div className="grid gap-3 md:grid-cols-2">
          <Input
            type="datetime-local"
            label="Boshlanish (Toshkent)"
            hint="Bo'sh — darhol"
            value={start}
            onChange={(e) => {
              setStart(e.target.value);
            }}
          />
          <Input
            type="datetime-local"
            label="Tugash (Toshkent)"
            hint="Bo'sh — muddatsiz"
            value={end}
            onChange={(e) => {
              setEnd(e.target.value);
            }}
          />
        </div>
      </Card>
      <Card padding="lg" className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-1">Rasmlar saqlanadigan kanal</h2>
        <Textarea
          label="Kanal ID yoki @nomi"
          hint="Botni kanalga admin qiling. Ko'p rasm bo'lsa 2–3 ta kanal yozing (har qatorga bittadan)."
          value={channel}
          rows={2}
          onChange={(e) => {
            setChannel(e.target.value);
          }}
        />
        <div className="flex flex-wrap gap-2">
          {channels.map((c) => (
            <Button
              key={c}
              type="button"
              size="sm"
              variant="secondary"
              loading={test.isPending && test.variables === c}
              onClick={() => {
                test.mutate(c);
              }}
            >
              Tekshirish: {c}
            </Button>
          ))}
        </div>
      </Card>
      <Card padding="lg" className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-1">Ekrandan olingan rasmni aniqlash</h2>
        <Select
          label="Rejim"
          value={f.screenMode}
          onValueChange={(v) => {
            set('screenMode', v === 'flag' ? 'flag' : v === 'off' ? 'off' : 'reject');
          }}
          options={[
            { value: 'reject', label: 'Rad etish (tavsiya)' },
            { value: 'flag', label: 'Qabul qilish, lekin «Shubhali» deb belgilash' },
            { value: 'off', label: "O'chirilgan" },
          ]}
        />
        <div className="grid gap-3 md:grid-cols-2">
          <Input
            label="Rad etish chegarasi (0–100)"
            inputMode="numeric"
            value={String(f.screenRejectAt)}
            onChange={(e) => {
              set('screenRejectAt', Math.min(100, Number(e.target.value.replace(/\D/g, '')) || 0));
            }}
          />
          <Input
            label="Shubhali chegarasi (0–100)"
            inputMode="numeric"
            value={String(f.screenFlagAt)}
            onChange={(e) => {
              set('screenFlagAt', Math.min(100, Number(e.target.value.replace(/\D/g, '')) || 0));
            }}
          />
        </div>
        <p className="text-xs text-3">
          Aniqlash 100% emas: shubhali rasmlarni Ishtirokchilar bo'limida ko'zdan kechiring.
        </p>
      </Card>
      <Card padding="lg" className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-1">Bot matnlari</h2>
        {text('welcomeText', 'Salomlashish', '{name} — foydalanuvchi ismi. Qalin: <b>matn</b>')}
        {text('rulesText', 'Qoidalar')}
        {text('successText', 'Qabul qilinganidan keyin')}
        {text('helpText', 'Yordam')}
        {text('closedText', 'Konkurs faol emas')}
        {text('pausedText', "To'xtatilganda")}
      </Card>
      <div className="sticky bottom-[calc(var(--tabbar-h,0px)+12px)] z-10">
        <Button type="submit" size="lg" fullWidth loading={save.isPending}>
          <Settings2 aria-hidden />
          Saqlash
        </Button>
      </div>
    </form>
  );
}

function SettingsTab({ url, configured }: { url: string | null; configured: boolean }) {
  const session = useSession();
  const q = useQuery({ ...settingsQuery(session), enabled: configured });
  return (
    <div className="flex flex-col gap-4">
      {configured ? (
        q.isPending ? (
          <SkeletonGroup>
            <SkeletonCard />
            <SkeletonCard />
          </SkeletonGroup>
        ) : q.isError ? (
          <ErrorState
            description={errMsg(q.error)}
            onRetry={() => {
              void q.refetch();
            }}
          />
        ) : (
          <>
            <BotCard
              connected={q.data.bot?.connected ?? false}
              username={q.data.bot?.username ?? null}
              webhookUrl={q.data.webhookUrl ?? ''}
            />
            <SettingsForm s={q.data.settings} />
          </>
        )
      ) : null}
      <ConnectionCard url={url} configured={configured} />
    </div>
  );
}

/* ------------------------------------------------------------- jurnal */

function Journal() {
  const session = useSession();
  const logs = useQuery(logsQuery(session));
  const rej = useQuery(rejectionsQuery(session));
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card padding="none" className="overflow-hidden">
        <h2 className="border-b border-border px-4 py-3 text-lg font-semibold text-1">
          Amallar jurnali
        </h2>
        {logs.isPending ? (
          <SkeletonGroup>
            <SkeletonCard />
            <SkeletonCard />
          </SkeletonGroup>
        ) : logs.isError ? (
          <ErrorState
            onRetry={() => {
              void logs.refetch();
            }}
          />
        ) : logs.data.items.length === 0 ? (
          <EmptyState icon={<ScrollText />} title="Bo'sh" />
        ) : (
          <ul className="divide-y divide-border">
            {logs.data.items.map((l) => (
              <li key={l.id} className="px-4 py-2.5 text-sm">
                <span className="font-semibold text-1">{l.action}</span>
                {l.target ? <span className="text-2"> · {l.target}</span> : null}
                <span className="block text-3">
                  {when(l.createdAt)} · {l.actor ?? 'tizim'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card padding="none" className="overflow-hidden">
        <h2 className="border-b border-border px-4 py-3 text-lg font-semibold text-1">
          Rad etilgan rasmlar
        </h2>
        {rej.isPending ? (
          <SkeletonGroup>
            <SkeletonCard />
            <SkeletonCard />
          </SkeletonGroup>
        ) : rej.isError ? (
          <ErrorState
            onRetry={() => {
              void rej.refetch();
            }}
          />
        ) : rej.data.items.length === 0 ? (
          <EmptyState icon={<Camera />} title="Rad etilgan rasm yo'q" />
        ) : (
          <ul className="divide-y divide-border">
            {rej.data.items.map((r) => (
              <li key={r.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-1">
                    {r.name ?? '—'}
                    {r.phone ? ` · ${r.phone}` : ''}
                  </span>
                  <span className="block text-3">{when(r.createdAt)}</span>
                </span>
                <Badge cls="bg-danger-soft text-danger">
                  {REASON[r.reason] ?? r.reason}
                  {r.score !== null ? ` · ${Math.round(r.score)}` : ''}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------- sahifa */

/**
 * K2: SMY Control → Konkurs (BARFF Grand Giveaway): umumiy holat, ishtirokchilar va ularning
 * rasmlari, g'olibni aniqlash, botda e'lon, sozlamalar (bot tokeni, kanal, sanalar, matnlar).
 * Barcha ma'lumot konkurs serveridan (SMY serveri orqali, imzolangan).
 */
export function KonkursPage() {
  const session = useSession();
  const conn = useQuery(connectionQuery(session));
  const configured = conn.data?.configured ?? false;
  const st = useQuery({ ...statusQuery(session), enabled: configured });
  const [tab, setTab] = useState('overview');
  const navigate = useNavigate();
  // Orqadagi SMY sahifasi aylanmasin
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  let body: ReactNode;
  if (conn.isPending)
    body = (
      <SkeletonGroup>
        <SkeletonCard />
        <SkeletonCard />
      </SkeletonGroup>
    );
  else if (conn.isError)
    body = (
      <ErrorState
        description={errMsg(conn.error)}
        onRetry={() => {
          void conn.refetch();
        }}
      />
    );
  else if (!configured)
    body = (
      <div className="flex flex-col gap-4">
        <Card padding="lg">
          <EmptyState
            icon={<Gift />}
            title="Konkurs hali ulanmagan"
            description="Pastda konkurs serveri manzili va ulash kalitini kiriting."
          />
        </Card>
        <ConnectionCard url={conn.data.url} configured={false} />
      </div>
    );
  else
    body = (
      <Tabs value={tab} onValueChange={setTab} className="flex flex-col gap-4">
        <TabsList aria-label="Konkurs bo'limlari">
          <TabsTrigger value="overview">
            <Trophy aria-hidden />
            Umumiy
          </TabsTrigger>
          <TabsTrigger value="people">
            <Users aria-hidden />
            Ishtirokchilar
          </TabsTrigger>
          <TabsTrigger value="winners">
            <Gift aria-hidden />
            G'oliblar
          </TabsTrigger>
          <TabsTrigger value="news">
            <Megaphone aria-hidden />
            E'lon
          </TabsTrigger>
          <TabsTrigger value="accounts">
            <UserCog aria-hidden />
            Zavod hisobi
          </TabsTrigger>
          <TabsTrigger value="settings">
            <Settings2 aria-hidden />
            Sozlamalar
          </TabsTrigger>
          <TabsTrigger value="log">
            <ScrollText aria-hidden />
            Jurnal
          </TabsTrigger>
        </TabsList>
        <TabsContent value="overview">
          {st.isPending ? (
            <SkeletonGroup>
              <SkeletonCard />
              <SkeletonCard />
            </SkeletonGroup>
          ) : st.isError ? (
            <ErrorState
              title="Konkurs serveri javob bermadi"
              description={errMsg(st.error)}
              onRetry={() => {
                void st.refetch();
              }}
            />
          ) : (
            <Overview st={st.data} />
          )}
        </TabsContent>
        <TabsContent value="people">
          <Participants />
        </TabsContent>
        <TabsContent value="winners">
          <Winners />
        </TabsContent>
        <TabsContent value="news">
          <Broadcasts />
        </TabsContent>
        <TabsContent value="accounts">
          <Accounts />
        </TabsContent>
        <TabsContent value="settings">
          <SettingsTab url={conn.data.url} configured />
        </TabsContent>
        <TabsContent value="log">
          <Journal />
        </TabsContent>
      </Tabs>
    );
  // Alohida oyna: SMY menyusi, loyiha tanlovi va pastki panel ko'rinmaydi.
  return (
    <div
      className="fixed inset-0 z-[45] overflow-y-auto overscroll-contain bg-bg"
      role="region"
      aria-label="BARFF Konkurs oynasi"
    >
      <header className="sticky top-0 z-30 border-b border-border bg-header px-4 pt-[max(var(--safe-top),12px)] pb-3">
        <div className="mx-auto flex max-w-6xl items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            aria-label="SMY Control'ga qaytish"
            onClick={() => {
              void navigate({ to: '/' });
            }}
          >
            <ArrowLeft aria-hidden />
            SMY
          </Button>
          <span className="grid size-10 place-items-center rounded-2xl bg-warning-soft text-warning">
            <Gift className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-bold text-1">BARFF Konkurs</h1>
            <p className="truncate text-xs text-2">Mini App, bot va zavod paneli boshqaruvi</p>
          </div>
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 pt-5 pb-[max(var(--safe-bottom),24px)]">
        {body}
      </div>
    </div>
  );
}
