import { isApiError, useSession } from '@smy/core';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Input,
  PasswordInput,
  SkeletonCard,
  SkeletonGroup,
  Switch,
  toast,
} from '@smy/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, ExternalLink, KeyRound, LogOut, Trash2, UserPlus, Users, Wand2 } from 'lucide-react';
import { useState, type SyntheticEvent } from 'react';
import {
  KONKURS_KEY,
  createPanelUser,
  deletePanelUser,
  logoutPanelUser,
  panelUsersQuery,
  updatePanelUser,
  type PanelPerms,
  type PanelUser,
} from './api';

/**
 * Zavod egasi uchun alohida hisob: konkurs serverining /panel/ sahifasiga kiradi.
 * SMY Control'ga kirish yo'q. Ruxsatlar shu yerdan yoqiladi/o'chiriladi.
 */
const PERM_LABELS: { key: keyof PanelPerms; title: string; hint: string }[] = [
  {
    key: 'moderate',
    title: 'Ishtirokchilarni tasdiqlash',
    hint: 'Tasdiqlash, shubhali deb belgilash, bekor qilish',
  },
  { key: 'export', title: 'Excel yuklab olish', hint: "Barcha ishtirokchilar ro'yxati" },
  { key: 'draw', title: "G'olibni aniqlash", hint: "Tasodifiy tanlov (natija o'zgarmaydi)" },
  { key: 'broadcast', title: "Botda e'lon yuborish", hint: 'Ishtirokchilarga xabar' },
];
const DEFAULT_PERMS: PanelPerms = { moderate: true, export: false, draw: false, broadcast: false };

function errText(e: unknown): string {
  if (isApiError(e)) {
    if (e.status === 409) return 'Bu login band. Boshqa login tanlang.';
    if (e.status === 404) return 'Konkurs serveri eski versiyada — yangilanishini kuting.';
    if (e.status === 400)
      return "Ma'lumot noto'g'ri: login 3–40 lotin harf/raqam, parol kamida 8 belgi.";
    return e.message;
  }
  return 'Xatolik';
}
function genPassword(): string {
  const abc = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const a = new Uint32Array(12);
  crypto.getRandomValues(a);
  return Array.from(a, (x) => abc[x % abc.length]).join('');
}
const tz = new Intl.DateTimeFormat('uz-UZ', {
  timeZone: 'Asia/Tashkent',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});
const fmt = (s: string) => {
  const d = new Date(s.includes('T') ? s : `${s.replace(' ', 'T')}Z`);
  return Number.isNaN(d.getTime()) ? s : tz.format(d).replace(',', '');
};
const copy = (text: string, ok: string) => {
  void navigator.clipboard.writeText(text).then(
    () => {
      toast.success(ok);
    },
    () => {
      toast.error("Nusxalab bo'lmadi");
    },
  );
};

function PermSwitches({
  value,
  onChange,
  disabled,
}: {
  value: PanelPerms;
  onChange: (key: keyof PanelPerms, v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-col divide-y divide-border rounded-2xl border border-border">
      <div className="flex min-h-11 items-center justify-between gap-3 px-4 py-2.5">
        <span className="flex flex-col">
          <span className="font-medium text-1">Kuzatish</span>
          <span className="text-xs text-2">Ko'rsatkichlar, ishtirokchilar, rasmlar, g'oliblar</span>
        </span>
        <span className="text-xs font-semibold text-success">Doim yoqiq</span>
      </div>
      {PERM_LABELS.map((p) => (
        <label key={p.key} className="flex min-h-11 items-center justify-between gap-3 px-4 py-2.5">
          <span className="flex flex-col">
            <span className="font-medium text-1">{p.title}</span>
            <span className="text-xs text-2">{p.hint}</span>
          </span>
          <Switch
            aria-label={p.title}
            checked={value[p.key]}
            disabled={disabled}
            onCheckedChange={(v) => {
              onChange(p.key, v);
            }}
          />
        </label>
      ))}
    </div>
  );
}

interface Creds {
  login: string;
  password: string;
}

function CreateForm({ onDone }: { onDone: (c?: Creds) => void }) {
  const session = useSession();
  const qc = useQueryClient();
  const [name, setName] = useState('Zavod egasi');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState(genPassword);
  const [perms, setPerms] = useState<PanelPerms>(DEFAULT_PERMS);
  const valid =
    name.trim().length >= 2 && /^[a-z0-9._-]{3,40}$/i.test(login.trim()) && password.length >= 8;
  const create = useMutation({
    mutationFn: () =>
      createPanelUser(session, {
        name: name.trim(),
        login: login.trim().toLowerCase(),
        password,
        perms,
      }),
    onSuccess: async () => {
      toast.success('Hisob yaratildi');
      await qc.invalidateQueries({ queryKey: [...KONKURS_KEY, 'panel-users'] });
      onDone({ login: login.trim().toLowerCase(), password });
    },
    onError: (e) => {
      toast.error(errText(e));
    },
  });
  const submit = (e: SyntheticEvent) => {
    e.preventDefault();
    if (valid) create.mutate();
  };
  return (
    <Card padding="lg" className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <span className="grid size-11 place-items-center rounded-full bg-primary-soft text-primary">
          <UserPlus className="size-5" aria-hidden />
        </span>
        <div>
          <h2 className="text-lg font-semibold text-1">Yangi hisob</h2>
          <p className="text-sm text-2">
            Login va parolni o'zingiz belgilaysiz va egasiga berasiz.
          </p>
        </div>
      </div>
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <Input
          label="Ism (panelda ko'rinadi)"
          value={name}
          maxLength={80}
          onChange={(e) => {
            setName(e.target.value);
          }}
        />
        <Input
          label="Login"
          hint="Lotin harf, raqam, nuqta yoki chiziqcha (3–40)"
          value={login}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={40}
          onChange={(e) => {
            setLogin(e.target.value.replace(/\s/g, ''));
          }}
        />
        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <PasswordInput
              label="Parol"
              hint="Kamida 8 belgi"
              value={password}
              maxLength={100}
              autoComplete="new-password"
              onChange={(e) => {
                setPassword(e.target.value);
              }}
            />
          </div>
          <Button
            type="button"
            variant="secondary"
            aria-label="Yangi parol yaratish"
            className="mb-6"
            onClick={() => {
              setPassword(genPassword());
            }}
          >
            <Wand2 aria-hidden />
          </Button>
        </div>
        <PermSwitches
          value={perms}
          onChange={(k, v) => {
            setPerms({ ...perms, [k]: v });
          }}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="lg" disabled={!valid} loading={create.isPending}>
            <UserPlus aria-hidden />
            Hisob yaratish
          </Button>
          <Button
            type="button"
            size="lg"
            variant="ghost"
            onClick={() => {
              onDone();
            }}
          >
            Bekor qilish
          </Button>
        </div>
      </form>
    </Card>
  );
}

function AccountCard({ u, onCreds }: { u: PanelUser; onCreds: (c: Creds) => void }) {
  const session = useSession();
  const qc = useQueryClient();
  const [pw, setPw] = useState('');
  const [pwOpen, setPwOpen] = useState(false);
  const [askDel, setAskDel] = useState(false);
  const refresh = () => qc.invalidateQueries({ queryKey: [...KONKURS_KEY, 'panel-users'] });
  const upd = useMutation({
    mutationFn: (body: Parameters<typeof updatePanelUser>[2]) =>
      updatePanelUser(session, u.id, body),
    onSuccess: async (_r, body) => {
      if (body.password) {
        toast.success('Parol almashtirildi');
        onCreds({ login: u.login, password: body.password });
        setPw('');
        setPwOpen(false);
      } else toast.success('Saqlandi');
      await refresh();
    },
    onError: (e) => {
      toast.error(errText(e));
    },
  });
  const out = useMutation({
    mutationFn: () => logoutPanelUser(session, u.id),
    onSuccess: async () => {
      toast.success('Barcha qurilmalardan chiqarildi');
      await refresh();
    },
    onError: (e) => {
      toast.error(errText(e));
    },
  });
  const del = useMutation({
    mutationFn: () => deletePanelUser(session, u.id),
    onSuccess: async () => {
      toast.success("Hisob o'chirildi");
      await refresh();
    },
    onError: (e) => {
      toast.error(errText(e));
    },
  });
  return (
    <Card padding="lg" className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-lg font-semibold text-1">{u.name}</h3>
          <p className="text-sm text-2">
            Login: <b className="text-1">{u.login}</b>
          </p>
          <p className="mt-1 text-xs text-2">
            {u.lastLoginAt ? `Oxirgi kirish: ${fmt(u.lastLoginAt)}` : 'Hali kirmagan'}
            {u.sessions ? ` · ${String(u.sessions)} qurilmada ochiq` : ''}
          </p>
        </div>
        <span
          className={
            u.disabled
              ? 'shrink-0 rounded-full bg-danger-soft px-2.5 py-1 text-xs font-semibold text-danger'
              : u.locked
                ? 'shrink-0 rounded-full bg-warning-soft px-2.5 py-1 text-xs font-semibold text-warning'
                : 'shrink-0 rounded-full bg-success-soft px-2.5 py-1 text-xs font-semibold text-success'
          }
        >
          {u.disabled ? "O'chirilgan" : u.locked ? 'Qulflangan' : 'Faol'}
        </span>
      </div>
      <label className="flex min-h-11 items-center justify-between gap-3 rounded-2xl bg-surface-2 px-4 py-2.5">
        <span className="flex flex-col">
          <span className="font-medium text-1">Kirish ruxsati</span>
          <span className="text-xs text-2">O'chirilsa — darhol panelidan chiqariladi</span>
        </span>
        <Switch
          aria-label="Kirish ruxsati"
          checked={!u.disabled}
          disabled={upd.isPending}
          onCheckedChange={(v) => {
            upd.mutate({ disabled: !v });
          }}
        />
      </label>
      <PermSwitches
        value={u.perms}
        disabled={upd.isPending}
        onChange={(k, v) => {
          upd.mutate({ perms: { [k]: v } });
        }}
      />
      {pwOpen ? (
        <form
          className="flex flex-col gap-3"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (pw.length >= 8) upd.mutate({ password: pw });
          }}
        >
          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <PasswordInput
                label="Yangi parol"
                hint="Eski kirishlar bekor bo'ladi"
                value={pw}
                autoComplete="new-password"
                onChange={(e) => {
                  setPw(e.target.value);
                }}
              />
            </div>
            <Button
              type="button"
              variant="secondary"
              aria-label="Yangi parol yaratish"
              className="mb-6"
              onClick={() => {
                setPw(genPassword());
              }}
            >
              <Wand2 aria-hidden />
            </Button>
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={pw.length < 8} loading={upd.isPending}>
              Saqlash
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setPwOpen(false);
                setPw('');
              }}
            >
              Bekor qilish
            </Button>
          </div>
        </form>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {!pwOpen ? (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setPwOpen(true);
              setPw(genPassword());
            }}
          >
            <KeyRound aria-hidden />
            Parolni almashtirish
          </Button>
        ) : null}
        <Button
          size="sm"
          variant="secondary"
          loading={out.isPending}
          onClick={() => {
            out.mutate();
          }}
        >
          <LogOut aria-hidden />
          Hamma qurilmadan chiqarish
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="text-danger"
          onClick={() => {
            setAskDel(true);
          }}
        >
          <Trash2 aria-hidden />
          O'chirish
        </Button>
      </div>
      <ConfirmDialog
        open={askDel}
        onOpenChange={setAskDel}
        title={`${u.name} hisobini o'chirasizmi?`}
        description="U endi panelga kira olmaydi. Uning amallari jurnalda qoladi."
        confirmLabel="O'chirish"
        tone="danger"
        onConfirm={() => {
          setAskDel(false);
          del.mutate();
        }}
      />
    </Card>
  );
}

export function Accounts() {
  const session = useSession();
  const q = useQuery(panelUsersQuery(session));
  const [adding, setAdding] = useState(false);
  const [creds, setCreds] = useState<Creds | null>(null);
  if (q.isPending)
    return (
      <SkeletonGroup>
        <SkeletonCard />
        <SkeletonCard />
      </SkeletonGroup>
    );
  if (q.isError)
    return (
      <ErrorState
        description={errText(q.error)}
        onRetry={() => {
          void q.refetch();
        }}
      />
    );
  const { panelUrl, items } = q.data;
  return (
    <div className="flex flex-col gap-4">
      <Card padding="lg" className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-full bg-primary-soft text-primary">
            <Users className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-1">Zavod paneli</h2>
            <p className="text-sm text-2">
              Zavod egasi alohida sahifaga o'z login-paroli bilan kiradi: kuzatadi va siz ruxsat
              bergan amallarni bajaradi. SMY Control'ga kira olmaydi.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-2xl bg-surface-2 px-4 py-3">
          <span className="min-w-0 flex-1 truncate font-medium text-1">{panelUrl}</span>
          <Button
            size="sm"
            variant="ghost"
            aria-label="Manzilni nusxalash"
            onClick={() => {
              copy(panelUrl, 'Manzil nusxalandi');
            }}
          >
            <Copy aria-hidden />
          </Button>
          <a
            className="grid size-11 place-items-center rounded-xl text-2 hover:text-1"
            href={panelUrl}
            target="_blank"
            rel="noreferrer noopener"
            aria-label="Panelni ochish"
          >
            <ExternalLink className="size-5" aria-hidden />
          </a>
        </div>
      </Card>
      {creds ? (
        <Card padding="lg" className="flex flex-col gap-3 border border-success">
          <h3 className="text-lg font-semibold text-1">Zavod egasiga bering</h3>
          <p className="text-sm text-2">
            Parol faqat hozir ko'rinadi. Nusxalab, egasiga xavfsiz yo'l bilan yuboring.
          </p>
          <div className="rounded-2xl bg-surface-2 px-4 py-3 font-mono text-sm text-1 select-all">
            <div>Manzil: {panelUrl}</div>
            <div>Login: {creds.login}</div>
            <div>Parol: {creds.password}</div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => {
                copy(
                  `Manzil: ${panelUrl}\nLogin: ${creds.login}\nParol: ${creds.password}`,
                  'Nusxalandi',
                );
              }}
            >
              <Copy aria-hidden />
              Nusxalash
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setCreds(null);
              }}
            >
              Yopish
            </Button>
          </div>
        </Card>
      ) : null}
      {adding ? (
        <CreateForm
          onDone={(c) => {
            setAdding(false);
            if (c) setCreds(c);
          }}
        />
      ) : (
        <Button
          size="lg"
          onClick={() => {
            setAdding(true);
          }}
        >
          <UserPlus aria-hidden />
          Hisob qo'shish
        </Button>
      )}
      {items.length === 0 && !adding ? (
        <Card padding="lg">
          <EmptyState
            icon={<Users />}
            title="Hali hisob yo'q"
            description="Zavod egasi uchun hisob yarating — login va parolni unga bering."
          />
        </Card>
      ) : (
        items.map((u) => <AccountCard key={u.id} u={u} onCreds={setCreds} />)
      )}
    </div>
  );
}
