import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderUI } from '../test/utils';
import { Combobox } from './Combobox';
import { ConfirmDialog } from './ConfirmDialog';
import { DataTable, type ColumnDef } from './DataTable';
import { Button } from './Button';
import { EmptyState, ErrorState } from './States';
import { Timeline } from './Timeline';

describe('EmptyState / ErrorState', () => {
  it("bo'sh holat: sarlavha va harakat", () => {
    renderUI(
      <EmptyState icon={<svg />} title="Buyurtma yo'q" action={<Button>Katalogga</Button>} />,
    );
    expect(screen.getByRole('heading', { name: "Buyurtma yo'q" })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Katalogga' })).toBeInTheDocument();
  });

  it('xato: qayta urinish', async () => {
    const onRetry = vi.fn();
    renderUI(<ErrorState onRetry={onRetry} />);
    expect(screen.getByRole('alert')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Qayta urinish' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});

describe('Timeline', () => {
  it('joriy bosqich aria-current="step"', () => {
    renderUI(
      <Timeline
        items={[
          { key: 'a', title: 'Qabul qilindi', state: 'done' },
          { key: 'b', title: "Yo'lda", state: 'current' },
          { key: 'c', title: 'Yetkazildi', state: 'pending' },
        ]}
      />,
    );
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[1]).toHaveAttribute('aria-current', 'step');
    expect(items[0]).toHaveTextContent('bajarildi');
  });
});

describe('ConfirmDialog', () => {
  it('tasdiqlaganda onConfirm va yopiladi', async () => {
    const onConfirm = vi.fn();
    renderUI(
      <ConfirmDialog
        trigger={<Button>Rad etish</Button>}
        title="Buyurtmani rad etasizmi?"
        tone="danger"
        confirmLabel="Ha, rad etish"
        onConfirm={onConfirm}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Rad etish' }));
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Buyurtmani rad etasizmi?');
    await userEvent.click(screen.getByRole('button', { name: 'Ha, rad etish' }));
    expect(onConfirm).toHaveBeenCalledOnce();
    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    });
  });
});

describe('Combobox', () => {
  it('qidiradi va tanlaydi', async () => {
    const onChange = vi.fn();
    renderUI(
      <Combobox
        label="Diler"
        value={null}
        onValueChange={onChange}
        options={[
          { value: '1', label: 'Denov Savdo', description: 'Denov' },
          { value: '2', label: 'Termiz Market', description: 'Termiz' },
        ]}
      />,
    );
    await userEvent.click(screen.getByLabelText('Diler'));
    await userEvent.type(screen.getByRole('combobox'), 'termiz');
    expect(screen.getAllByRole('option')).toHaveLength(1);
    await userEvent.keyboard('{Enter}');
    expect(onChange).toHaveBeenCalledWith('2');
  });
});

interface Row {
  id: string;
  dealer: string;
  total: number;
}

const columns: ColumnDef<Row>[] = [
  { accessorKey: 'dealer', header: 'Diler', meta: { label: 'Diler' } },
  { accessorKey: 'total', header: 'Summa', meta: { label: 'Summa', align: 'right' } },
];

const rows: Row[] = [
  { id: 'a', dealer: 'Termiz Market', total: 2_140_000 },
  { id: 'b', dealer: 'Boysun Fresh', total: 960_000 },
];

describe('DataTable', () => {
  it('saralaydi', async () => {
    renderUI(<DataTable data={rows} columns={columns} getRowId={(r) => r.id} />);
    await userEvent.click(screen.getByRole('button', { name: /Diler/ }));
    const cells = screen.getAllByRole('cell').filter((_, i) => i % 2 === 0);
    expect(cells.map((c) => c.textContent)).toEqual(['Boysun Fresh', 'Termiz Market']);
    expect(screen.getByRole('columnheader', { name: /Diler/ })).toHaveAttribute(
      'aria-sort',
      'ascending',
    );
  });

  it('qidiradi va bo‘sh natija holati', async () => {
    renderUI(<DataTable data={rows} columns={columns} />);
    await userEvent.type(screen.getByRole('searchbox'), 'yoq-narsa');
    expect(screen.getByText('Hech narsa topilmadi')).toBeInTheDocument();
  });

  it('yuklanish va xato holatlari', async () => {
    const onRetry = vi.fn();
    const { rerender } = renderUI(<DataTable data={[]} columns={columns} loading />);
    expect(screen.getByRole('status', { name: 'Yuklanmoqda' })).toBeInTheDocument();
    rerender(<DataTable data={[]} columns={columns} error onRetry={onRetry} />);
    await userEvent.click(screen.getByRole('button', { name: 'Qayta urinish' }));
    expect(onRetry).toHaveBeenCalled();
  });
});
