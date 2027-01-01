import { isApiError, useSession } from '@smy/core';
import { Button, Card, Input, Textarea, toast } from '@smy/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Megaphone } from 'lucide-react';
import { useState, type SyntheticEvent } from 'react';
import { KONKURS_KEY, saveSettings, type KonkursSettings } from './api';
import { normLink, normTelegram } from './social';

/** K15: konkursda qatnashish sharti — Telegram kanal, Instagram, YouTube obunasi. */
export function SocialCard({ s }: { s: KonkursSettings }) {
  const session = useSession();
  const qc = useQueryClient();
  const [tg, setTg] = useState(s.subTelegram ?? '');
  const [ig, setIg] = useState(s.subInstagram ?? '');
  const [yt, setYt] = useState(s.subYoutube ?? '');
  const [text, setText] = useState(s.subText);
  const [err, setErr] = useState<{ tg?: string; ig?: string; yt?: string }>({});
  const save = useMutation({
    mutationFn: (patch: Partial<KonkursSettings>) => saveSettings(session, patch),
    onSuccess: async () => {
      toast.success('Saqlandi');
      await qc.invalidateQueries({ queryKey: KONKURS_KEY });
    },
    onError: (e) => {
      toast.error(
        isApiError(e) && e.status === 400
          ? 'Manzil noto‘g‘ri yoki konkurs serveri hali yangilanmagan.'
          : isApiError(e)
            ? e.message
            : 'Saqlab bo‘lmadi',
      );
    },
  });
  const submit = (e: SyntheticEvent) => {
    e.preventDefault();
    const t = normTelegram(tg);
    const i = normLink(ig, 'instagram');
    const y = normLink(yt, 'youtube');
    const next = {
      ...(t === false ? { tg: 'Masalan: @barff_uz yoki t.me/barff_uz' } : {}),
      ...(i === false ? { ig: 'Masalan: https://instagram.com/barff' } : {}),
      ...(y === false ? { yt: 'Masalan: https://youtube.com/@barff' } : {}),
    };
    setErr(next);
    if (t === false || i === false || y === false) return;
    setTg(t ?? '');
    setIg(i ?? '');
    setYt(y ?? '');
    save.mutate({
      subTelegram: t,
      subInstagram: i,
      subYoutube: y,
      ...(text.trim().length >= 2 ? { subText: text.trim() } : {}),
    });
  };
  const on = [s.subTelegram, s.subInstagram, s.subYoutube].some(Boolean);
  return (
    <form onSubmit={submit} noValidate>
      <Card padding="lg" className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-full bg-primary-soft text-primary">
            <Megaphone className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold text-1">Obuna shartlari</h2>
            <p className="text-sm text-2">
              {on
                ? 'Yoqilgan — avval obuna bo‘ladi, keyin qatnashadi'
                : 'Manzil kiritilmagan — shart yo‘q'}
            </p>
          </div>
        </div>
        <p className="text-sm text-2">
          Qatnashmoqchi bo‘lgan mijozga bot shu sahifalarni tugma qilib ko‘rsatadi. Telegram obunasi
          bot orqali tekshiriladi: buning uchun botni kanalga <b>admin</b> qiling. Instagram va
          YouTube obunasini tekshirib bo‘lmaydi — mijoz «Obuna bo‘ldim» tugmasini bosadi. Bo‘sh
          qoldirilgan maydon shart qilinmaydi.
        </p>
        <Input
          label="Telegram kanal"
          placeholder="@barff_uz"
          value={tg}
          {...(err.tg ? { error: err.tg } : {})}
          autoCapitalize="off"
          autoCorrect="off"
          onChange={(e) => {
            setTg(e.target.value);
          }}
        />
        <Input
          label="Instagram sahifa"
          placeholder="https://instagram.com/barff"
          inputMode="url"
          value={ig}
          {...(err.ig ? { error: err.ig } : {})}
          autoCapitalize="off"
          autoCorrect="off"
          onChange={(e) => {
            setIg(e.target.value);
          }}
        />
        <Input
          label="YouTube kanal"
          placeholder="https://youtube.com/@barff"
          inputMode="url"
          value={yt}
          {...(err.yt ? { error: err.yt } : {})}
          autoCapitalize="off"
          autoCorrect="off"
          onChange={(e) => {
            setYt(e.target.value);
          }}
        />
        <Textarea
          label="Botdagi matn"
          value={text}
          rows={3}
          maxLength={1500}
          onChange={(e) => {
            setText(e.target.value);
          }}
        />
        <Button type="submit" loading={save.isPending} className="self-start">
          Saqlash
        </Button>
      </Card>
    </form>
  );
}
