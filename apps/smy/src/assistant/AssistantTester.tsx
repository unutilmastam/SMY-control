import { errorMessage, useAuth } from '@smy/core';
import type { AssistantCall, AssistantReply } from '@smy/shared/assistant';
import { Button, Input, toast } from '@smy/ui';
import { CheckCircle2, Mic, RotateCcw, Send, Square, Volume2, VolumeX, Zap } from 'lucide-react';
import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { speakAssistant, testAssistant } from './api';
import { runDemo } from './demo';
import {
  canRecord,
  playPcm,
  startRecording,
  stopSpeaking,
  unlockAudio,
  type Recording,
} from './recorder';

interface Turn {
  id: number;
  heard: string;
  voice: boolean;
  reply: AssistantReply;
  results: string[];
}

type Phase = 'idle' | 'rec' | 'wait' | 'speak';

const VOICE_KEY = 'smy-assistant-voice';

const langOf = (l: string): 'uz' | 'uz-Cyrl' | 'ru' =>
  l.startsWith('ru') ? 'ru' : l === 'uz-Cyrl' ? 'uz-Cyrl' : 'uz';

function argText(v: unknown): string {
  const str = (x: unknown) => (typeof x === 'string' || typeof x === 'number' ? String(x) : '');
  if (Array.isArray(v)) {
    return v
      .map((it) => {
        if (it && typeof it === 'object') {
          const o = it as Record<string, unknown>;
          if ('product' in o)
            return `${str(o.product)} × ${str(o.qty) || '?'} ${str(o.unit)}`.trim();
          return Object.values(o).map(str).join(' ');
        }
        return str(it);
      })
      .join(', ');
  }
  if (typeof v === 'number') return v.toLocaleString('ru-RU').replace(/\u00a0|,/g, ' ');
  return typeof v === 'object' && v !== null ? JSON.stringify(v) : str(v);
}

function CallChip({ call, result }: { call: AssistantCall; result: string | undefined }) {
  const { t } = useTranslation();
  const args = Object.entries(call.args);
  return (
    <div className="flex flex-col gap-1.5 rounded-xl border border-primary/30 bg-primary-soft px-3 py-2">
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
      {result ? (
        <p className="flex items-start gap-1.5 border-t border-primary/20 pt-1.5 text-sm font-medium text-1">
          <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
          <span>
            {result} <span className="text-xs font-normal text-3">({t('smy.assistant.mock')})</span>
          </span>
        </p>
      ) : null}
    </div>
  );
}

/**
 * S13: "Sinab ko'rish" — xuddi suhbatdek: bosing va gapiring, gapirib bo'lgach o'zi to'xtaydi,
 * javobni ovoz bilan aytadi va yana tinglaydi. Natijalar MOCK (haqiqiy ilovada — haqiqiy amal).
 */
export function AssistantTester() {
  const { t, i18n } = useTranslation();
  const { session } = useAuth();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState('');
  const [phase, setPhase] = useState<Phase>('idle');
  const [voiceOn, setVoiceOn] = useState(() => {
    try {
      return localStorage.getItem(VOICE_KEY) !== '0';
    } catch {
      return true;
    }
  });
  const recRef = useRef<Recording | null>(null);
  const ringRef = useRef<HTMLSpanElement>(null);
  const idRef = useRef(0);
  const listRef = useRef<HTMLDivElement>(null);
  const turnsRef = useRef<Turn[]>([]);
  const voiceRef = useRef(voiceOn);
  const aliveRef = useRef(true);
  const runRef = useRef(0);
  useEffect(() => {
    turnsRef.current = turns;
  }, [turns]);
  useEffect(() => {
    voiceRef.current = voiceOn;
  }, [voiceOn]);
  /** Shu urinish hali dolzarbmi (oyna yopilmagan, foydalanuvchi to'xtatmagan). */
  const live = (run: number) => aliveRef.current && run === runRef.current;

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      recRef.current?.cancel();
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [turns.length, phase]);

  // ovoz balandligi — halqa kattalashadi
  useEffect(() => {
    if (phase !== 'rec') return;
    let raf = 0;
    const tick = () => {
      const s = 1 + (recRef.current?.level() ?? 0) * 0.6;
      if (ringRef.current) ringRef.current.style.transform = `scale(${s.toFixed(3)})`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
    };
  }, [phase]);

  const history = () =>
    turnsRef.current.slice(-4).flatMap((x) => [
      { role: 'user' as const, text: x.heard || '…' },
      {
        role: 'model' as const,
        text: [x.reply.reply, ...x.results].filter(Boolean).join(' ') || '…',
      },
    ]);

  const ask = async (
    input: { text?: string; audio?: { mime: 'audio/wav'; data: string } },
    run: number,
  ) => {
    setPhase('wait');
    let r: AssistantReply;
    try {
      r = await testAssistant(session, {
        lang: langOf(i18n.language),
        history: history(),
        ...input,
      });
    } catch (e) {
      if (live(run)) {
        toast.error(errorMessage(t, e));
        setPhase('idle');
      }
      return;
    }
    if (!live(run)) return;
    const results = r.calls.map(runDemo);
    idRef.current += 1;
    setTurns((prev) => [
      ...prev,
      {
        id: idRef.current,
        heard: r.heard || (input.text ?? ''),
        voice: Boolean(input.audio),
        reply: r,
        results,
      },
    ]);
    setText('');
    const say = (results.length ? results.join(' ') : r.reply).trim();
    if (voiceRef.current && say) {
      setPhase('speak');
      try {
        const sp = await speakAssistant(session, {
          lang: langOf(i18n.language),
          text: say.slice(0, 500),
        });
        if (live(run)) await playPcm(sp.data, sp.rate);
      } catch {
        /* ovoz chiqmasa — matn baribir ko'rinadi */
      }
    }
    if (!live(run)) return;
    // suhbat: ovoz bilan so'ralgan bo'lsa — yana tinglaymiz
    if (input.audio) void listen(run);
    else setPhase('idle');
  };

  const listen = async (run: number) => {
    try {
      let current: Recording | null = null;
      current = await startRecording((why) => {
        if (!current || recRef.current !== current) return;
        const r = current;
        recRef.current = null;
        if (why === 'silent') {
          r.cancel();
          setPhase('idle');
          return;
        }
        void finish(r, run);
      });
      if (!live(run)) {
        current.cancel();
        return;
      }
      recRef.current = current;
      setPhase('rec');
    } catch {
      setPhase('idle');
      toast.error(t('smy.assistant.micDenied'));
    }
  };

  const finish = async (r: Recording, run: number) => {
    setPhase('wait');
    const out = await r.stop().catch(() => null);
    if (run !== runRef.current) return;
    if (!out) {
      setPhase('idle');
      toast.warning(t('smy.assistant.tooShort'));
      return;
    }
    await ask({ audio: { mime: out.mime, data: out.data } }, run);
  };

  const onMic = () => {
    unlockAudio();
    if (phase === 'rec' && recRef.current) {
      const r = recRef.current;
      recRef.current = null;
      void finish(r, runRef.current);
      return;
    }
    if (phase === 'speak' || phase === 'wait') {
      // to'xtatish: ovoz va suhbat
      runRef.current += 1;
      stopSpeaking();
      setPhase('idle');
      return;
    }
    runRef.current += 1;
    void listen(runRef.current);
  };

  const submit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    unlockAudio();
    const v = text.trim();
    if (!v || phase === 'wait') return;
    recRef.current?.cancel();
    recRef.current = null;
    stopSpeaking();
    runRef.current += 1;
    void ask({ text: v }, runRef.current);
  };

  const toggleVoice = () => {
    const next = !voiceOn;
    setVoiceOn(next);
    if (!next) stopSpeaking();
    try {
      localStorage.setItem(VOICE_KEY, next ? '1' : '0');
    } catch {
      /* */
    }
  };

  const status =
    phase === 'rec'
      ? t('smy.assistant.listening')
      : phase === 'wait'
        ? t('smy.assistant.thinking')
        : phase === 'speak'
          ? t('smy.assistant.speaking')
          : canRecord()
            ? t('smy.assistant.tapToSpeak')
            : t('smy.assistant.noMic');

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-border bg-surface-2 p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold text-1">{t('smy.assistant.testTitle')}</h3>
        <div className="flex items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            aria-pressed={voiceOn}
            aria-label={voiceOn ? t('smy.assistant.voiceOff') : t('smy.assistant.voiceOn')}
            iconLeft={voiceOn ? <Volume2 aria-hidden /> : <VolumeX aria-hidden />}
            onClick={toggleVoice}
          >
            {voiceOn ? t('smy.assistant.voice') : t('smy.assistant.muted')}
          </Button>
          {turns.length ? (
            <Button
              size="sm"
              variant="ghost"
              aria-label={t('smy.assistant.newChat')}
              iconLeft={<RotateCcw aria-hidden />}
              onClick={() => {
                setTurns([]);
              }}
            />
          ) : null}
        </div>
      </div>
      <p className="text-sm text-3">{t('smy.assistant.testHint')}</p>

      {turns.length ? (
        <div
          ref={listRef}
          className="flex max-h-[26rem] flex-col gap-3 overflow-y-auto"
          aria-live="polite"
        >
          {turns.map((x) => (
            <div key={x.id} className="flex flex-col gap-2">
              <p className="max-w-[85%] self-end rounded-2xl rounded-br-md bg-primary px-3 py-2 text-sm text-on-primary">
                {x.heard || (x.voice ? t('smy.assistant.voiceMsg') : '…')}
              </p>
              <div className="flex max-w-[92%] flex-col gap-2 self-start">
                {x.reply.reply && !x.results.length ? (
                  <p className="rounded-2xl rounded-bl-md border border-border bg-surface px-3 py-2 text-sm text-1">
                    {x.reply.reply}
                  </p>
                ) : null}
                {x.reply.calls.map((c, i) => (
                  <CallChip key={`${c.name}-${String(i)}`} call={c} result={x.results[i]} />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      <div className="flex flex-col items-center gap-2 py-2">
        <button
          type="button"
          disabled={!canRecord() && phase === 'idle'}
          onClick={onMic}
          aria-label={phase === 'idle' ? t('smy.assistant.speak') : t('smy.assistant.stop')}
          className="relative grid size-20 place-items-center rounded-full bg-primary text-on-primary shadow-lg transition-transform focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary active:scale-95 disabled:opacity-50"
        >
          {phase === 'rec' ? (
            <span
              ref={ringRef}
              aria-hidden
              className="absolute inset-0 rounded-full bg-primary/30 transition-transform duration-75"
            />
          ) : null}
          {phase === 'speak' ? (
            <span
              aria-hidden
              className="absolute inset-0 animate-ping rounded-full bg-primary/25"
            />
          ) : null}
          {phase === 'wait' ? (
            <span
              aria-hidden
              className="size-7 animate-spin rounded-full border-3 border-on-primary/40 border-t-on-primary"
            />
          ) : phase === 'idle' ? (
            <Mic aria-hidden className="relative size-8" />
          ) : (
            <Square aria-hidden className="relative size-7 fill-current" />
          )}
        </button>
        <span className="text-sm font-medium text-2">{status}</span>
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
          loading={phase === 'wait'}
          disabled={!text.trim()}
        >
          {t('smy.assistant.send')}
        </Button>
      </form>
    </div>
  );
}
