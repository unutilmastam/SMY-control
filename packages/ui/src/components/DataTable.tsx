import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type RowData,
  type SortingState,
  type VisibilityState,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown, Check, Columns3, Search } from 'lucide-react';
import { DropdownMenu } from 'radix-ui';
import { useState, type ReactNode } from 'react';
import { cn } from '../lib/cn';
import { useIsPhone } from '../lib/useMediaQuery';
import { Button } from './Button';
import { Input } from './Input';
import { popoverPanelClass } from './Select';
import { EmptyState, ErrorState, Skeleton, SkeletonCard, SkeletonGroup } from './States';

declare module '@tanstack/react-table' {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData extends RowData, TValue> {
    /** Ustun nomi (ustun tanlash menyusi va telefon kartalari uchun). */
    label?: string;
    align?: 'left' | 'right';
  }
}

export interface DataTableProps<T> {
  data: readonly T[];
  /** `ColumnDef<Row>[]` (accessorKey / accessorFn) — `any` ishlatilmaydi. */
  columns: ColumnDef<T>[];
  getRowId?: (row: T) => string;
  onRowClick?: (row: T) => void;
  /** Telefonda (< 640px) jadval o'rniga karta. Berilmasa — ustunlar ro'yxati. */
  renderCard?: (row: T) => ReactNode;
  searchable?: boolean;
  searchPlaceholder?: string;
  /** Ustun tanlash menyusi. */
  columnToggle?: boolean;
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  emptyIcon?: ReactNode;
  emptyTitle?: ReactNode;
  emptyDescription?: ReactNode;
  toolbar?: ReactNode;
  className?: string;
}

/** Jadval: saralash, qidirish, ustun tanlash; telefonda kartalarga aylanadi; 4 holat. */
export function DataTable<T>({
  data,
  columns,
  getRowId,
  onRowClick,
  renderCard,
  searchable = true,
  searchPlaceholder = 'Qidirish…',
  columnToggle = true,
  loading = false,
  error = false,
  onRetry,
  emptyIcon = <Search aria-hidden />,
  emptyTitle = "Ma'lumot yo'q",
  emptyDescription,
  toolbar,
  className,
}: DataTableProps<T>) {
  const isPhone = useIsPhone();
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState('');
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});

  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Table v8
  const table = useReactTable<T>({
    data: data as T[],
    columns,
    state: { sorting, globalFilter, columnVisibility },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    ...(getRowId ? { getRowId: (row: T) => getRowId(row) } : {}),
  });

  const rows = table.getRowModel().rows;
  const visibleColumns = table.getVisibleLeafColumns();
  const labelOf = (id: string, meta?: { label?: string }) => meta?.label ?? id;

  let body: ReactNode;
  if (loading) {
    body = (
      <SkeletonGroup className="flex flex-col gap-2 p-3">
        {isPhone
          ? [0, 1, 2].map((i) => <SkeletonCard key={i} />)
          : [0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-10 w-full" />)}
      </SkeletonGroup>
    );
  } else if (error) {
    body = <ErrorState onRetry={onRetry} />;
  } else if (rows.length === 0) {
    body = (
      <EmptyState
        icon={emptyIcon}
        title={globalFilter ? 'Hech narsa topilmadi' : emptyTitle}
        description={globalFilter ? "Boshqa so'z bilan qidirib ko'ring." : emptyDescription}
      />
    );
  } else if (isPhone) {
    body = (
      <ul className="flex flex-col gap-2 p-3">
        {rows.map((row) => (
          <li key={row.id}>
            <div
              role={onRowClick ? 'button' : undefined}
              tabIndex={onRowClick ? 0 : undefined}
              onClick={
                onRowClick
                  ? () => {
                      onRowClick(row.original);
                    }
                  : undefined
              }
              onKeyDown={
                onRowClick
                  ? (e) => {
                      if (e.key === 'Enter') onRowClick(row.original);
                    }
                  : undefined
              }
              className={cn(
                'rounded-md border border-border bg-surface p-3.5 shadow-xs',
                onRowClick && 'cursor-pointer active:scale-[0.99]',
              )}
            >
              {renderCard ? (
                renderCard(row.original)
              ) : (
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                  {row.getVisibleCells().map((cell) => (
                    <div key={cell.id} className="contents">
                      <dt className="text-3">
                        {labelOf(cell.column.id, cell.column.columnDef.meta)}
                      </dt>
                      <dd className="text-right font-medium">
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          </li>
        ))}
      </ul>
    );
  } else {
    body = (
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id} className="border-b border-border">
                {hg.headers.map((h) => {
                  const sorted = h.column.getIsSorted();
                  const right = h.column.columnDef.meta?.align === 'right';
                  return (
                    <th
                      key={h.id}
                      scope="col"
                      aria-sort={
                        sorted === 'asc'
                          ? 'ascending'
                          : sorted === 'desc'
                            ? 'descending'
                            : undefined
                      }
                      className={cn(
                        'h-11 px-4 text-xs font-semibold whitespace-nowrap text-3',
                        right ? 'text-right' : 'text-left',
                      )}
                    >
                      {h.isPlaceholder ? null : h.column.getCanSort() ? (
                        <button
                          type="button"
                          onClick={h.column.getToggleSortingHandler()}
                          className={cn(
                            'inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-xs hover:text-1',
                            right && 'flex-row-reverse',
                          )}
                        >
                          {flexRender(h.column.columnDef.header, h.getContext())}
                          {sorted === 'asc' ? (
                            <ArrowUp size={14} aria-hidden />
                          ) : sorted === 'desc' ? (
                            <ArrowDown size={14} aria-hidden />
                          ) : (
                            <ArrowUpDown size={14} aria-hidden className="opacity-40" />
                          )}
                        </button>
                      ) : (
                        flexRender(h.column.columnDef.header, h.getContext())
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.id}
                onClick={
                  onRowClick
                    ? () => {
                        onRowClick(row.original);
                      }
                    : undefined
                }
                className={cn(
                  'border-b border-border last:border-b-0 transition-colors duration-(--dur-fast)',
                  onRowClick && 'cursor-pointer hover:bg-surface-2',
                )}
              >
                {row.getVisibleCells().map((cell) => (
                  <td
                    key={cell.id}
                    className={cn(
                      'h-12 px-4',
                      cell.column.columnDef.meta?.align === 'right' && 'text-right tabular-nums',
                    )}
                  >
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  const showToolbar = searchable || columnToggle || toolbar;

  return (
    <div
      className={cn(
        'overflow-hidden rounded-lg border border-border bg-surface shadow-sm',
        className,
      )}
    >
      {showToolbar ? (
        <div className="flex flex-wrap items-end gap-2 border-b border-border p-3">
          {searchable ? (
            <Input
              aria-label={searchPlaceholder}
              placeholder={searchPlaceholder}
              type="search"
              value={globalFilter}
              onChange={(e) => {
                setGlobalFilter(e.target.value);
              }}
              iconLeft={<Search aria-hidden />}
              containerClassName="min-w-0 flex-1 sm:max-w-xs"
              className="h-11"
            />
          ) : null}
          {toolbar}
          {columnToggle && !isPhone ? (
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <Button
                  variant="secondary"
                  className="ml-auto"
                  iconLeft={<Columns3 size={18} aria-hidden />}
                >
                  Ustunlar
                </Button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  sideOffset={6}
                  className={cn(popoverPanelClass, 'min-w-48 p-1')}
                >
                  {table
                    .getAllLeafColumns()
                    .filter((c) => c.getCanHide())
                    .map((c) => (
                      <DropdownMenu.CheckboxItem
                        key={c.id}
                        checked={c.getIsVisible()}
                        onCheckedChange={(v) => {
                          c.toggleVisibility(v);
                        }}
                        onSelect={(e) => {
                          e.preventDefault();
                        }}
                        className="relative flex min-h-10 cursor-pointer items-center rounded-sm py-2 pr-3 pl-9 text-sm outline-none data-[highlighted]:bg-surface-2"
                      >
                        <DropdownMenu.ItemIndicator className="absolute left-2.5 text-primary">
                          <Check size={16} aria-hidden />
                        </DropdownMenu.ItemIndicator>
                        {labelOf(c.id, c.columnDef.meta)}
                      </DropdownMenu.CheckboxItem>
                    ))}
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          ) : null}
        </div>
      ) : null}
      {body}
      {!loading && !error && rows.length > 0 ? (
        <div className="border-t border-border px-4 py-2.5 text-xs text-3">
          {rows.length} ta · {visibleColumns.length} ustun
        </div>
      ) : null}
    </div>
  );
}

export type { ColumnDef } from '@tanstack/react-table';
