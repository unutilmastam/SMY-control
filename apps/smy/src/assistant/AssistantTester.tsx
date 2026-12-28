import { errorMessage, useAuth } from '@smy/core';
import type { AssistantCall, AssistantReply } from '@smy/shared/assistant';
import { Button, Input, toast } from '@smy/ui';
import { useMutation } from '@tanstack/react-query';
import { Mic, RotateCcw, Send, Square, Zap } from 'lucide-react';
import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { testAssistant } from './api';
import { canRecord, startRecording, type Recording } from './recorder';

interface Turn {
  id: number;
  heard: string;
  reply: AssistantReply;
}

const langOf = (l: string): 'uz' | 'uz-Cyrl' | 'ru' =>
  l.startsWith('ru') ? 'ru' : l === 'uz-Cyrl' ? 'uz-Cyrl' : 'uz';

function argText(v: unknown): string {
  if (Array.isArray(v)) {
    return v
      .map((it) => {
        if (it && typeof it === 'object') {
          const o = it as Record<string, unknown>;
          if ('product' in o) {
            const str = (x: unknown) =>
              typeof x === 'string' || typeof x === 'number' ? String(x) : '';
            return `${str(o.product)} × ${str(o.qty) || '?'} ${str(o.unit)}`.trim();
          }
          return Object.values(o).map(String).join(' ');
        }
        return String(it);
      })
      .join(', ');
  }
  if (typeof v === 'number') return v.toLocaleString('ru-RU').replace(/,/g, ' ');
  return typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v);
}

function CallChip({ call }: { call: AssistantCall }) {
  const { t } = useTranslation();
  const args = Object.entries(call.args);
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-primary/30 bg-primary-soft px-3 py-2">
      <span className="flex items-center gap-1.5 text-sm font-semibold text-primary">
        <Zap aria-hidden className="size-4" />
        {t(`smy.assistant.demo.${call.name}`, { defaultValue: call.name })}
      </span>
      {args.length ? (
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 text-xs text-2">
          {args.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-3">{t(`smy.assistant.arg.${k}`, { defaultValue: k })}:</dt>
              <dd className="font-medium text-1">
                {t(`smy.assistant.val.${argText(v)}`, { defaultValue: argText(v) })}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
    </div>
  );
}

/**
 * S13: "Sinab ko'rish" — mikrofon yoki matn. Namuna (MOCK) magazin va mahsulotlar bilan:
 * yordamchi gapni qanday tushunganini va qaysi amalni bajarishini ko'rsatadi. Hech narsa bajarilmaydi.
 */
export function AssistantTester() {
  const { t, i18n } = useTranslation();
  const { session } = useAuth();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState('');
  const [rec, setRec] = useState<Recording | null>(null);
  const ringRef = useRef<HTMLSpanElement>(null);
  const idRef = useRef(0);
  const listRef = useRef<HTMLDivElement>(null);

  const history = turns.slice(-4).flatMap((x) => [
    { role: 'user' as const, text: x.heard || '…' },
    { role: 'model' as const, text: x.reply.reply || x.reply.calls.map((c) => c.name).join(', ') },
  ]);

  const ask = useMutation({
    mutationFn: (input: { text?: string; audio?: { mime: 'audio/wav'; data: string } }) =>
      testAssistant(session, { lang: langOf(i18n.language), history, ...input }),
    onSuccess: (r, input) => {
      idRef.current += 1;
      setTurns((prev) => [
        ...prev,
        { id: idRef.current, heard: r.heard || (input.text ?? ''), reply: r },
      ]);
      setText('');
    },
    onError: (e) => {
      toast.error(errorMessage(t, e));
    },
  });

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [turns.length]);

  // ovoz balandligi — halqa kattalashadi
  useEffect(() => {
    if (!rec) return;
    let raf = 0;
    const tick = () => {
      const s = 1 + rec.level() * 0.6;
      if (ringRef.current) ringRef.current.style.transform = `scale(${s.toFixed(3)})`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
    };
  }, [rec]);

  useEffect(() => () => rec?.cancel(), [rec]);

  const finish = async (r: Recording) => {
    setRec(null);
    const out = await r.stop().catch(() => null);
    if (!out) {
      toast.warning(t('smy.assistant.tooShort'));
      return;
    }
    ask.mutate({ audio: { mime: out.mime, data: out.data } });
  };

  const toggle = async () => {
    if (rec) {
      await finish(rec);
      return;
    }
    try {
      let current: Recording | null = null;
      current = await startRecording(() => {
        if (current) void finish(current);
      });
      setRec(current);
    } catch {
      toast.error(t('smy.assistant.micDenied'));
    }
  };

  const submit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const v = text.trim();
    if (v && !ask.isPending) ask.mutate({ text: v });
  };

  const busy = ask.isPending;
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-border bg-surface-2 p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold text-1">{t('smy.assistant.testTitle')}</h3>
        {turns.length ? (
          <Button
            size="sm"
            variant="ghost"
            iconLeft={<RotateCcw aria-hidden />}
            onClick={() => {
              setTurns([]);
            }}
          >
            {t('smy.assistant.newChat')}
          </Button>
        ) : null}
      </div>
      <p className="text-sm text-3">{t('smy.assistant.testHint')}</p>

      {turns.length ? (
        <div
          ref={listRef}
          className="flex max-h-96 flex-col gap-3 overflow-y-auto"
          aria-live="polite"
        >
          {turns.map((x) => (
            <div key={x.id} className="flex flex-col gap-2">
              <p className="self-end rounded-2xl rounded-br-md bg-primary px-3 py-2 text-sm text-on-primary">
                {x.heard || '…'}
              </p>
              <div className="flex max-w-[92%] flex-col gap-2 self-start">
                {x.reply.reply ? (
                  <p className="rounded-2xl rounded-bl-md border border-border bg-surface px-3 py-2 text-sm text-1">
                    {x.reply.reply}
                  </p>
                ) : null}
                {x.reply.calls.map((c, i) => (
                  <CallChip key={`${c.name}-${String(i)}`} call={c} />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      <div className="flex flex-col items-center gap-2 py-2">
        <button
          type="button"
          disabled={busy || !canRecord()}
          onClick={() => void toggle()}
          aria-label={rec ? t('smy.assistant.stop') : t('smy.assistant.speak')}
          className="relative grid size-20 place-items-center rounded-full bg-primary text-on-primary shadow-lg transition-transform active:scale-95 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
        >
          {rec ? (
            <span
              ref={ringRef}
              aria-hidden
              className="absolute inset-0 rounded-full bg-primary/30 transition-transform duration-75"
            />
          ) : null}
          {busy ? (
            <span
              aria-hidden
              className="size-7 animate-spin rounded-full border-3 border-on-primary/40 border-t-on-primary"
            />
          ) : rec ? (
            <Square aria-hidden className="relative size-7 fill-current" />
          ) : (
            <Mic aria-hidden className="relative size-8" />
          )}
        </button>
        <span className="text-sm font-medium text-2">
          {busy
            ? t('smy.assistant.thinking')
            : rec
              ? t('smy.assistant.listening')
              : canRecord()
                ? t('smy.assistant.tapToSpeak')
                : t('smy.assistant.noMic')}
        </span>
      </div>

      <form onSubmit={submit} className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
        <Input
          label={t('smy.assistant.orType')}
          value={text}
          maxLength={1000}
          placeholder={t('smy.assistant.example')}
          onChange={(e) => {
            setText(e.target.value);
          }}
        />
        <Button
          type="submit"
          aria-label={t('smy.assistant.send')}
          iconLeft={<Send aria-hidden />}
          loading={busy}
          disabled={!text.trim()}
        >
          {t('smy.assistant.send')}
        </Button>
      </form>
    </div>
  );
}
