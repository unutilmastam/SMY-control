import { Check, ChevronsUpDown, Search } from 'lucide-react';
import { Popover } from 'radix-ui';
import { useId, useMemo, useState, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from '../lib/cn';
import { Field, controlBoxClass, controlStateClass } from './Field';
import { popoverPanelClass } from './Select';
import { useUiStrings } from '../lib/ui-strings';

export interface ComboboxOption {
  value: string;
  label: string;
  /** Qo'shimcha matn (telefon, tuman ...) — qidiruvda ham ishtirok etadi. */
  description?: string;
}

export interface ComboboxProps {
  options: readonly ComboboxOption[];
  value: string | null;
  onValueChange: (value: string | null) => void;
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  className?: string;
}

function normalize(s: string): string {
  return s.toLocaleLowerCase('uz').replace(/[ʻʼ‘’`']/g, "'");
}

/** Qidiruvli tanlash (masalan diler qidirish). */
export function Combobox({
  options,
  value,
  onValueChange,
  label,
  hint,
  error,
  required,
  disabled,
  placeholder,
  searchPlaceholder,
  emptyText,
  className,
}: ComboboxProps) {
  const ui = useUiStrings();
  placeholder ??= ui.choose;
  searchPlaceholder ??= ui.search;
  emptyText ??= ui.nothingFound;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const listId = useId();

  const filtered = useMemo(() => {
    const q = normalize(query.trim());
    if (!q) return options;
    return options.filter((o) => normalize(`${o.label} ${o.description ?? ''}`).includes(q));
  }, [options, query]);

  const selected = options.find((o) => o.value === value) ?? null;

  const choose = (opt: ComboboxOption) => {
    onValueChange(opt.value === value ? null : opt.value);
    setOpen(false);
    setQuery('');
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, filtered.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const opt = filtered[active];
      if (opt) choose(opt);
    }
  };

  return (
    <Field label={label} hint={hint} error={error} required={required} className={className}>
      {({ id, describedBy, invalid }) => (
        <Popover.Root
          open={open}
          onOpenChange={(o) => {
            setOpen(o);
            if (o) setActive(0);
            else setQuery('');
          }}
        >
          <Popover.Trigger
            id={id}
            disabled={disabled}
            aria-invalid={invalid || undefined}
            aria-describedby={describedBy}
            aria-haspopup="listbox"
            className={cn(
              controlBoxClass,
              controlStateClass(invalid, disabled),
              'h-11 cursor-pointer justify-between text-left text-md',
              'focus-visible:border-primary focus-visible:shadow-ring focus-visible:outline-none',
            )}
          >
            <span className={cn('truncate', !selected && 'text-3')}>
              {selected ? selected.label : placeholder}
            </span>
            <ChevronsUpDown size={18} className="text-3" aria-hidden />
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              align="start"
              sideOffset={6}
              className={cn(popoverPanelClass, 'w-(--radix-popover-trigger-width) min-w-64')}
            >
              <div className="flex items-center gap-2 border-b border-border px-3">
                <Search size={18} className="text-3" aria-hidden />
                <input
                  autoFocus
                  role="combobox"
                  aria-expanded
                  aria-controls={listId}
                  aria-autocomplete="list"
                  aria-activedescendant={
                    filtered[active] ? `${listId}-${filtered[active].value}` : undefined
                  }
                  aria-label={searchPlaceholder}
                  placeholder={searchPlaceholder}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActive(0);
                  }}
                  onKeyDown={onKeyDown}
                  className="h-11 min-w-0 flex-1 bg-transparent text-md outline-none placeholder:text-3"
                />
              </div>
              <ul id={listId} role="listbox" className="max-h-72 overflow-y-auto p-1">
                {filtered.length === 0 ? (
                  <li className="px-3 py-6 text-center text-sm text-3">{emptyText}</li>
                ) : (
                  filtered.map((o, i) => (
                    <li
                      key={o.value}
                      id={`${listId}-${o.value}`}
                      role="option"
                      aria-selected={o.value === value}
                      onPointerEnter={() => {
                        setActive(i);
                      }}
                      onClick={() => {
                        choose(o);
                      }}
                      className={cn(
                        'flex min-h-11 cursor-pointer items-center gap-3 rounded-sm px-3 py-2',
                        i === active && 'bg-surface-2',
                      )}
                    >
                      <span className="flex w-5 text-primary">
                        {o.value === value ? <Check size={18} aria-hidden /> : null}
                      </span>
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate font-medium">{o.label}</span>
                        {o.description ? (
                          <span className="truncate text-sm text-3">{o.description}</span>
                        ) : null}
                      </span>
                    </li>
                  ))
                )}
              </ul>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      )}
    </Field>
  );
}
