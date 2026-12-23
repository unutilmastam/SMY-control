import { AlertDialog } from 'radix-ui';
import { useState, type ReactNode } from 'react';
import { cn } from '../lib/cn';
import { Button } from './Button';
import { overlayClass } from './Dialog';
import { useUiStrings } from '../lib/ui-strings';

export interface ConfirmDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** danger — o'chirish, rad etish kabi xavfli amallar. */
  tone?: 'primary' | 'danger';
  /** Promise qaytarsa — tugash kutiladi (spinner), xato bo'lsa oyna ochiq qoladi. */
  onConfirm: () => void | Promise<void>;
  children?: ReactNode;
}

/** Xavfli amalni tasdiqlash oynasi. */
export function ConfirmDialog({
  open: openProp,
  onOpenChange,
  trigger,
  title,
  description,
  confirmLabel,
  cancelLabel,
  tone = 'primary',
  onConfirm,
  children,
}: ConfirmDialogProps) {
  const ui = useUiStrings();
  confirmLabel ??= ui.confirm;
  cancelLabel ??= ui.cancel;
  const [inner, setInner] = useState(false);
  const [busy, setBusy] = useState(false);
  const open = openProp ?? inner;
  const setOpen = (o: boolean) => {
    if (openProp === undefined) setInner(o);
    onOpenChange?.(o);
  };

  const confirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
      setOpen(false);
    } catch {
      // xatoni chaqiruvchi ko'rsatadi (toast); oyna ochiq qoladi
    } finally {
      setBusy(false);
    }
  };

  return (
    <AlertDialog.Root open={open} onOpenChange={setOpen}>
      {trigger ? <AlertDialog.Trigger asChild>{trigger}</AlertDialog.Trigger> : null}
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={overlayClass} />
        <AlertDialog.Content
          className={cn(
            'fixed top-1/2 left-1/2 z-50 flex w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-4',
            'rounded-xl border border-border bg-bg-elevated p-5 shadow-xl outline-none',
            'data-[state=open]:animate-zoom-in data-[state=closed]:animate-zoom-out',
          )}
          {...(description ? {} : { 'aria-describedby': undefined })}
        >
          <div className="flex flex-col gap-1.5">
            <AlertDialog.Title className="font-heading text-xl">{title}</AlertDialog.Title>
            {description ? (
              <AlertDialog.Description className="text-sm text-2">
                {description}
              </AlertDialog.Description>
            ) : null}
          </div>
          {children}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <AlertDialog.Cancel asChild>
              <Button variant="secondary" disabled={busy}>
                {cancelLabel}
              </Button>
            </AlertDialog.Cancel>
            <Button
              variant={tone === 'danger' ? 'danger' : 'primary'}
              loading={busy}
              onClick={() => {
                void confirm();
              }}
            >
              {confirmLabel}
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
