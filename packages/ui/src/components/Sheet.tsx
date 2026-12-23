import { X } from 'lucide-react';
import { m, useDragControls } from 'motion/react';
import { Dialog as RDialog } from 'radix-ui';
import type { ReactNode } from 'react';
import { cn } from '../lib/cn';
import { MotionScope } from '../lib/MotionScope';
import { useIsPhone } from '../lib/useMediaQuery';
import { overlayClass } from './Dialog';
import { IconButton } from './IconButton';
import { useUiStrings } from '../lib/ui-strings';

export interface SheetProps {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  /** auto — telefonda pastdan, planshet/kompyuterda o'ngdan (docs/05 §4). */
  side?: 'auto' | 'bottom' | 'right';
  className?: string;
}

const CLOSE_OFFSET = 120;
const CLOSE_VELOCITY = 600;

/** Yon/pastki panel. Telefonda pastga sudrab yopiladi. */
export function Sheet({
  open,
  defaultOpen,
  onOpenChange,
  trigger,
  title,
  description,
  children,
  footer,
  side = 'auto',
  className,
}: SheetProps) {
  const ui = useUiStrings();
  const isPhone = useIsPhone();
  const bottom = side === 'bottom' || (side === 'auto' && isPhone);
  const drag = useDragControls();

  return (
    <MotionScope>
      <RDialog.Root open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
        {trigger ? <RDialog.Trigger asChild>{trigger}</RDialog.Trigger> : null}
        <RDialog.Portal>
          <RDialog.Overlay className={overlayClass} />
          <RDialog.Content asChild {...(description ? {} : { 'aria-describedby': undefined })}>
            <m.div
              data-side={bottom ? 'bottom' : 'right'}
              drag={bottom ? 'y' : false}
              dragControls={drag}
              dragListener={false}
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.6 }}
              onDragEnd={(_, info) => {
                if (info.offset.y > CLOSE_OFFSET || info.velocity.y > CLOSE_VELOCITY) {
                  onOpenChange?.(false);
                }
              }}
              className={cn(
                'fixed z-50 flex flex-col border-border bg-bg-elevated shadow-xl outline-none',
                bottom
                  ? 'inset-x-0 bottom-(--kb-height) max-h-[calc(92dvh-var(--kb-height))] rounded-t-xl border-t pb-safe [html[data-keyboard]_&]:pb-0 data-[state=open]:animate-slide-up data-[state=closed]:animate-slide-down-out'
                  : 'inset-y-0 right-0 w-full max-w-md border-l data-[state=open]:animate-slide-left data-[state=closed]:animate-slide-right-out',
                className,
              )}
            >
              {bottom ? (
                <div
                  className="flex h-6 shrink-0 cursor-grab touch-none items-center justify-center active:cursor-grabbing"
                  onPointerDown={(e) => {
                    drag.start(e);
                  }}
                >
                  <span aria-hidden className="h-1.5 w-10 rounded-full bg-border-strong" />
                </div>
              ) : null}
              <div
                className={cn(
                  'flex items-start justify-between gap-4 px-5 pb-3',
                  !bottom && 'pt-5',
                )}
                onPointerDown={
                  bottom
                    ? (e) => {
                        drag.start(e);
                      }
                    : undefined
                }
              >
                <div className="flex flex-col gap-1">
                  <RDialog.Title className="font-heading text-xl">{title}</RDialog.Title>
                  {description ? (
                    <RDialog.Description className="text-sm text-2">
                      {description}
                    </RDialog.Description>
                  ) : null}
                </div>
                <RDialog.Close asChild>
                  <IconButton
                    label={ui.close}
                    variant="ghost"
                    icon={<X size={20} aria-hidden />}
                    className="-mt-1 -mr-2"
                  />
                </RDialog.Close>
              </div>
              <div className="min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-5 pb-5">
                {children}
              </div>
              {footer ? (
                <div className="flex gap-2 border-t border-border px-5 py-4 [&>*]:flex-1">
                  {footer}
                </div>
              ) : null}
            </m.div>
          </RDialog.Content>
        </RDialog.Portal>
      </RDialog.Root>
    </MotionScope>
  );
}
