import { Camera, RefreshCw, Trash2 } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { compressImage, type CompressOptions } from '../lib/image';
import { cn } from '../lib/cn';
import { Button } from './Button';
import { IconButton } from './IconButton';
import { useUiStrings } from '../lib/ui-strings';

export interface PhotoCaptureProps {
  value: Blob | null;
  onChange: (photo: Blob | null) => void;
  label?: string;
  compress?: CompressOptions;
  className?: string;
}

/** Kamera orqali rasm (yetkazish dalili): brauzerda siqiladi, oldindan ko'rinadi. */
export function PhotoCapture({ value, onChange, label, compress, className }: PhotoCaptureProps) {
  const ui = useUiStrings();
  label ??= ui.takePhoto;
  const inputRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<{ blob: Blob; url: string } | null>(null);

  // Oldindan ko'rish — data URL (revoke kerak emas, StrictMode'da ham barqaror).
  useEffect(() => {
    if (!value) return;
    let alive = true;
    const reader = new FileReader();
    reader.onload = () => {
      if (alive && typeof reader.result === 'string')
        setLoaded({ blob: value, url: reader.result });
    };
    reader.readAsDataURL(value);
    return () => {
      alive = false;
      if (reader.readyState === FileReader.LOADING) reader.abort();
    };
  }, [value]);
  const preview = value && loaded?.blob === value ? loaded.url : null;

  const pick = () => inputRef.current?.click();

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          setBusy(true);
          setError(null);
          compressImage(file, compress)
            .then(onChange)
            .catch(() => {
              setError(ui.photoError);
            })
            .finally(() => {
              setBusy(false);
            });
        }}
      />
      {preview ? (
        <div className="relative overflow-hidden rounded-lg border border-border">
          <img src={preview} alt="Olingan rasm" className="block max-h-72 w-full object-cover" />
          <div className="absolute top-2 right-2 flex gap-2">
            <IconButton
              label={ui.retakePhoto}
              icon={<RefreshCw size={18} aria-hidden />}
              onClick={pick}
            />
            <IconButton
              label={ui.removePhoto}
              variant="danger"
              icon={<Trash2 size={18} aria-hidden />}
              onClick={() => {
                onChange(null);
              }}
            />
          </div>
        </div>
      ) : (
        <Button
          variant="secondary"
          size="lg"
          fullWidth
          loading={busy}
          onClick={pick}
          iconLeft={<Camera size={22} aria-hidden />}
          className="border-dashed"
        >
          {label}
        </Button>
      )}
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
