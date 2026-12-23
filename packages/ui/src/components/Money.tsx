import { formatMoney, formatMoneyShort, type Sum } from '@smy/shared';
import { cn } from '../lib/cn';
import { useCountUp } from '../lib/useCountUp';

export interface MoneyProps {
  value: Sum;
  /** Qisqa ko'rinish: "84,6 mln". To'liq qiymat title'da. */
  short?: boolean;
  /** "so'm" qo'shimchasi (faqat to'liq ko'rinishda). */
  suffix?: boolean;
  /** Raqam sanab chiqadi (KPI, bosh sahifa). Ekran o'quvchiga faqat yakuniy qiymat. */
  animate?: boolean;
  className?: string;
}

function format(value: Sum, short: boolean, suffix: boolean): string {
  return short ? formatMoneyShort(value) : formatMoney(value, suffix);
}

/** Pul summasi: "1 250 000 so'm" (tabular raqamlar, qatorga bo'linmaydi). */
export function Money({ value, short = false, suffix = true, animate, className }: MoneyProps) {
  const cls = cn('whitespace-nowrap tabular-nums', className);
  const title = short ? formatMoney(value) : undefined;
  if (animate) {
    return (
      <span className={cls} title={title}>
        <AnimatedMoney value={Number(value)} short={short} suffix={suffix} />
      </span>
    );
  }
  return (
    <span className={cls} title={title}>
      {format(value, short, suffix)}
    </span>
  );
}

function AnimatedMoney({
  value,
  short,
  suffix,
}: {
  value: number;
  short: boolean;
  suffix: boolean;
}) {
  const shown = useCountUp(value);
  return <Counting final={format(value, short, suffix)} now={format(shown, short, suffix)} />;
}

/** Sanash paytida ekran o'quvchiga faqat yakuniy qiymat; tugagach — bitta oddiy matn. */
function Counting({ final, now }: { final: string; now: string }) {
  if (final === now) return <>{final}</>;
  return (
    <>
      <span className="sr-only">{final}</span>
      <span aria-hidden>{now}</span>
    </>
  );
}

const fmtInt = (n: number) => n.toLocaleString('ru-RU').replace(/\u00a0/g, ' ');

export interface AnimatedNumberProps {
  value: number;
  className?: string;
}

/** Butun son sanab chiqadi (buyurtmalar soni va h.k.). */
export function AnimatedNumber({ value, className }: AnimatedNumberProps) {
  const shown = useCountUp(value);
  return (
    <span className={cn('tabular-nums', className)}>
      <Counting final={fmtInt(value)} now={fmtInt(shown)} />
    </span>
  );
}
