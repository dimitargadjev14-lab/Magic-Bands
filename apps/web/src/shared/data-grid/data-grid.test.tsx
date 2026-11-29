/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { gridQuerySchema } from '@magic/contracts';
import { DataGrid } from './data-grid';
import { createGridStore } from './grid.store';
import { LanguageProvider } from '../i18n/language-provider';
test('grid exposes bounded paging, sorting, filters and page-size controls without hiding errors', () => {
  const change = jest.fn();
  const retry = jest.fn();
  const props = {
    title: 'Accounts',
    rows: [{ id: 'one', name: 'Alice' }],
    columns: [
      { title: 'Name', cell: (row: { name: string }) => row.name },
      { title: 'Role', cell: () => 'Admin' },
    ],
    rowId: (row: { id: string }) => row.id,
    input: gridQuerySchema.parse({ page: 2 }),
    change,
    retry,
    total: 50,
    loading: false,
    failed: false,
    searchLabel: 'Email',
    filters: [
      { value: 'all' as const, label: 'All' },
      { value: 'admin' as const, label: 'Admin' },
    ],
  };
  const view = (extra = {}) => (
    <LanguageProvider>
      <DataGrid {...props} {...extra} />
    </LanguageProvider>
  );
  const { rerender } = render(view());
  expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  );
  expect(screen.getByRole('cell', { name: 'Alice' })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'ali' } });
  fireEvent.change(screen.getByLabelText('Филтър'), { target: { value: 'admin' } });
  fireEvent.change(screen.getByLabelText('Подредба'), { target: { value: 'desc' } });
  fireEvent.change(screen.getByLabelText('Редове'), { target: { value: '50' } });
  fireEvent.click(screen.getByRole('button', { name: 'Предишна' }));
  fireEvent.click(screen.getByRole('button', { name: 'Следваща' }));
  expect(change.mock.calls).toEqual([
    [{ search: 'ali' }],
    [{ filter: 'admin' }],
    [{ direction: 'desc' }],
    [{ size: 50 }],
    [{ page: 1 }],
    [{ page: 3 }],
  ]);
  rerender(view({ input: { ...props.input, direction: 'desc' } }));
  expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveAttribute(
    'aria-sort',
    'descending',
  );
  rerender(view({ loading: true }));
  expect(screen.getByRole('status')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Следваща' })).toBeDisabled();
  rerender(view({ failed: true }));
  fireEvent.click(screen.getByRole('button', { name: 'Опитай отново' }));
  expect(retry).toHaveBeenCalledTimes(1);
  rerender(view({ rows: [], total: 0, input: { ...props.input, page: 1 } }));
  expect(screen.getByText('Няма резултати.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Предишна' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Следваща' })).toBeDisabled();
});
test('grid filters reset pagination, page changes preserve filters and stores are isolated', () => {
  const first = createGridStore();
  const second = createGridStore('desc');
  first.getState().change({ page: 3 });
  first.getState().change({ search: 'Alice', size: 50, filter: 'admin' });
  expect(first.getState().input).toMatchObject({ page: 1, search: 'Alice', size: 50 });
  first.getState().change({ page: 2 });
  expect(first.getState().input).toMatchObject({ page: 2, filter: 'admin' });
  expect(second.getState().input).toMatchObject({ page: 1, search: '', direction: 'desc' });
});
