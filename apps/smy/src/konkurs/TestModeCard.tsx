import { isApiError, useSession } from '@smy/core';
import { Card, Switch, toast } from '@smy/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FlaskConical } from 'lucide-react';
import { KONKURS_KEY, saveSettings, type KonkursSettings } from './api';

/**
 * Sinov rejimi: AI (BARFF mahsulotini aniqlash) va ekran tekshiruvi bir bosishda o'chadi —
 * botni ekrandan olingan rasm bilan sinab ko'rish uchun. O'chirilsa, ikkalasi yana «Rad etish» ga qaytadi.
 */
export function TestModeCard({ s }: { s: KonkursSettings }) {
  const session = useSession();
  const qc = useQueryClient();
  const on = s.aiMode === 'off' && s.screenMode === 'off';
  const save = useMutation({
    mutationFn: (test: boolean) =>
      saveSettings(
        session,
        test ? { aiMode: 'off', screenMode: 'off' } : { aiMode: 'reject', screenMode: 'reject' },
      ),
    onSuccess: async (_r, test) => {
      toast.success(
        test ? 'Sinov rejimi yoqildi — rasmlar tekshirilmaydi' : 'Tekshiruv qayta yoqildi',
      );
      await qc.invalidateQueries({ queryKey: KONKURS_KEY });
    },
    onError: (e) => {
      toast.error(isApiError(e) ? e.message : 'Saqlab bo‘lmadi');
    },
  });
  return (
    <Card
      padding="lg"
      className={on ? 'flex flex-col gap-3 ring-2 ring-warning' : 'flex flex-col gap-3'}
    >
      <label className="flex cursor-pointer items-center gap-3">
        <span
          className={
            on
              ? 'grid size-11 place-items-center rounded-full bg-warning-soft text-warning'
              : 'grid size-11 place-items-center rounded-full bg-bg-elevated text-2'
          }
        >
          <FlaskConical className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-semibold text-1">Sinov rejimi</span>
          <span className="block text-sm text-2">
            {on
              ? 'Yoqilgan — AI va ekran tekshiruvi o‘chiq, har qanday rasm qabul qilinadi'
              : 'AI va ekran tekshiruvini vaqtincha o‘chirish'}
          </span>
        </span>
        <Switch
          aria-label="Sinov rejimi"
          checked={on}
          disabled={save.isPending}
          onCheckedChange={(v) => {
            save.mutate(v);
          }}
        />
      </label>
      {on ? (
        <p className="rounded-xl bg-warning-soft p-3 text-sm text-1">
          Diqqat: hozir ekrandan olingan rasm ham, boshqa mahsulot ham qabul qilinadi. Sinovdan
          keyin albatta o‘chiring va sinov ishtirokchilarini ro‘yxatdan o‘chiring.
        </p>
      ) : null}
    </Card>
  );
}
