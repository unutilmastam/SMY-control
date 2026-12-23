import { Lock, Phone, RefreshCw, Send } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '../components/Button';
import { cn } from '../lib/cn';

export interface SuspendedScreenContact {
  phoneHref: string;
  phoneLabel: string;
  telegramHref: string;
  telegramLabel: string;
}

export interface SuspendedScreenProps {
  title: ReactNode;
  description: ReactNode;
  /** Faqat ADMIN/OWNER: to'lov summasi (masalan, "1 500 000 so'm"). */
  amount?: ReactNode;
  amountLabel?: ReactNode;
  /** Faqat ADMIN/OWNER: yetkazib beruvchi kontaktlari. */
  contact?: SuspendedScreenContact;
  /** Faqat ADMIN/OWNER: oxirgi to'lovlar ro'yxati. */
  payments?: ReactNode;
  onRetry: () => void;
  retrying?: boolean;
  retryLabel: string;
  /** Qo'shimcha amal (masalan, "Chiqish"). */
  secondaryAction?: ReactNode;
  className?: string;
}

/**
 * Obuna to'xtatilganda butun ilova o'rniga (docs/09 §7): sokin, neytral (qizil emas),
 * `--brf-950` fon, markazda qulf. Matn rolga qarab (§2) — chaqiruvchi beradi.
 */
export function SuspendedScreen({
  title,
  description,
  amount,
  amountLabel,
  contact,
  payments,
  onRetry,
  retrying = false,
  retryLabel,
  secondaryAction,
  className,
}: SuspendedScreenProps) {
  return (
    <div
      className={cn(
        'relative isolate flex min-h-dvh flex-col items-center justify-center bg-brf-950 px-5 text-brf-100',
        'pt-[max(var(--safe-top),32px)] pb-[max(var(--safe-bottom),40px)]',
        className,
      )}
    >
      <main
        aria-labelledby="suspended-title"
        className="flex w-full max-w-md flex-col items-center gap-5 text-center"
      >
        <span className="grid size-20 place-items-center rounded-full border border-brf-500/30 bg-brf-500/10 text-brf-300">
          <Lock aria-hidden className="size-9" strokeWidth={1.75} />
        </span>
        <div className="flex flex-col gap-2">
          <h1
            id="suspended-title"
            className="font-heading text-2xl font-bold tracking-tight text-fg-inverse"
          >
            {title}
          </h1>
          <p className="text-md text-brf-300">{description}</p>
        </div>

        {amount ? (
          <div className="w-full rounded-lg border border-brf-500/20 bg-brf-500/5 px-4 py-3">
            {amountLabel ? <p className="text-xs text-brf-300">{amountLabel}</p> : null}
            <p className="font-heading text-xl font-bold text-fg-inverse tabular-nums">{amount}</p>
          </div>
        ) : null}

        <div className="flex w-full flex-col gap-3 sm:flex-row sm:justify-center">
          {contact ? (
            <>
              <a
                href={contact.phoneHref}
                className="inline-flex h-12 min-w-11 items-center justify-center gap-2 rounded-md bg-brf-500 px-5 font-semibold text-brf-950 transition-opacity duration-(--dur) hover:opacity-90 focus-visible:shadow-ring focus-visible:outline-none"
              >
                <Phone aria-hidden className="size-5" />
                {contact.phoneLabel}
              </a>
              <a
                href={contact.telegramHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-12 min-w-11 items-center justify-center gap-2 rounded-md border border-brf-500/40 px-5 font-semibold text-brf-100 transition-colors duration-(--dur) hover:bg-brf-500/10 focus-visible:shadow-ring focus-visible:outline-none"
              >
                <Send aria-hidden className="size-5" />
                {contact.telegramLabel}
              </a>
            </>
          ) : null}
        </div>

        <Button
          variant="ghost"
          onClick={onRetry}
          loading={retrying}
          iconLeft={<RefreshCw aria-hidden className="size-4.5" />}
          className="text-brf-300 hover:bg-brf-500/10 hover:text-fg-inverse"
        >
          {retryLabel}
        </Button>

        {payments ? <div className="w-full text-left">{payments}</div> : null}
        {secondaryAction}
      </main>
    </div>
  );
}
