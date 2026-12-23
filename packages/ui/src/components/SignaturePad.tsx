import { Eraser } from 'lucide-react';
import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type PointerEvent,
  type Ref,
} from 'react';
import { cn } from '../lib/cn';
import { Button } from './Button';
import { useUiStrings } from '../lib/ui-strings';

type Point = readonly [number, number];

export interface SignaturePadHandle {
  clear: () => void;
  isEmpty: () => boolean;
  /** PNG data URL. */
  toPNG: () => string;
  /** SVG matn (vektor). */
  toSVG: () => string;
}

export interface SignaturePadProps {
  ref?: Ref<SignaturePadHandle>;
  onChange?: (empty: boolean) => void;
  label?: string;
  className?: string;
}

/** Qo'lda imzo (canvas). Ref orqali PNG/SVG eksport. */
export function SignaturePad({ ref, onChange, label, className }: SignaturePadProps) {
  const ui = useUiStrings();
  label ??= ui.signature;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Point[][]>([]);
  const drawing = useRef(false);
  const [empty, setEmpty] = useState(true);

  const ink = () => {
    const c = canvasRef.current;
    return c ? getComputedStyle(c).color : 'currentColor';
  };

  const redraw = () => {
    const c = canvasRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.strokeStyle = ink();
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const s of strokes.current) {
      const first = s[0];
      if (!first) continue;
      ctx.beginPath();
      ctx.moveTo(first[0], first[1]);
      for (const [px, py] of s.slice(1)) ctx.lineTo(px, py);
      ctx.stroke();
    }
  };

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      c.width = Math.round(c.clientWidth * dpr);
      c.height = Math.round(c.clientHeight * dpr);
      redraw();
    };
    resize();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(resize);
    ro.observe(c);
    return () => {
      ro.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- faqat bir marta ulanadi
  }, []);

  const setEmptyState = (v: boolean) => {
    setEmpty(v);
    onChange?.(v);
  };

  const clear = () => {
    strokes.current = [];
    redraw();
    setEmptyState(true);
  };

  useImperativeHandle(ref, () => ({
    clear,
    isEmpty: () => strokes.current.length === 0,
    toPNG: () => canvasRef.current?.toDataURL('image/png') ?? '',
    toSVG: () => {
      const c = canvasRef.current;
      const w = c?.clientWidth ?? 0;
      const h = c?.clientHeight ?? 0;
      const paths = strokes.current
        .map(
          (s) =>
            `<path d="${s.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`).join(' ')}"/>`,
        )
        .join('');
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" fill="none" stroke="black" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
    },
  }));

  const point = (e: PointerEvent<HTMLCanvasElement>): Point => {
    const r = e.currentTarget.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };

  return (
    <div className={cn('relative', className)}>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={label}
        className="block h-48 w-full touch-none rounded-lg border-2 border-dashed border-border-strong bg-surface text-1"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drawing.current = true;
          strokes.current.push([point(e)]);
          redraw();
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return;
          strokes.current.at(-1)?.push(point(e));
          redraw();
        }}
        onPointerUp={() => {
          if (!drawing.current) return;
          drawing.current = false;
          if (empty) setEmptyState(false);
        }}
        onPointerCancel={() => {
          drawing.current = false;
        }}
      />
      {empty ? (
        <span className="pointer-events-none absolute inset-0 grid place-items-center text-sm text-3">
          Shu yerga imzo qo‘ying
        </span>
      ) : (
        <Button
          variant="ghost"
          size="sm"
          onClick={clear}
          className="absolute top-2 right-2"
          iconLeft={<Eraser size={16} aria-hidden />}
        >
          Tozalash
        </Button>
      )}
    </div>
  );
}
