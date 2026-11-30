import { Loading } from '../feedback/loading';
import type { ReactNode } from 'react';
import type { GridQuery } from '@magic/contracts';
import { useTranslation } from 'react-i18next';
export type GridColumn<T> = { title: string; cell: (row: T) => ReactNode };
type Props<T> = {
  title: string;
  sortBy?: 'Date' | 'Name' | 'Email';
  columns: GridColumn<T>[];
  rows: T[];
  rowId: (row: T) => string;
  total: number;
  input: GridQuery;
  change: (patch: Partial<GridQuery>) => void;
  loading: boolean;
  failed: boolean;
  retry: () => void;
  searchLabel: string;
  filters: { value: GridQuery['filter']; label: string }[];
};
export function DataGrid<T>(props: Props<T>) {
  const { t } = useTranslation('common');
  const { input, change } = props;
  return (
    <div className="data-grid">
      <div className="grid-toolbar">
        <label className="grid-search">
          {props.searchLabel}
          <input
            type="search"
            maxLength={100}
            value={input.search}
            onChange={(e) => change({ search: e.target.value })}
          />
        </label>
        <label>
          {t('filter')}
          <select
            value={input.filter}
            onChange={(e) => change({ filter: e.target.value as GridQuery['filter'] })}
          >
            {props.filters.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('sort')}
          <select
            value={input.direction}
            onChange={(e) => change({ direction: e.target.value as GridQuery['direction'] })}
          >
            <option value="asc">{t(`sort${props.sortBy ?? 'Name'}Asc`)}</option>
            <option value="desc">{t(`sort${props.sortBy ?? 'Name'}Desc`)}</option>
          </select>
        </label>
      </div>
      {props.loading ? (
        <p className="grid-state">
          <Loading />
        </p>
      ) : props.failed ? (
        <div className="grid-state" role="alert">
          {t('loadError')} <button onClick={props.retry}>{t('retry')}</button>
        </div>
      ) : (
        <div
          className="grid-scroll"
          tabIndex={0}
          role="region"
          aria-label={t('tableRegion', { title: props.title })}
        >
          <table aria-label={props.title}>
            <thead>
              <tr>
                {props.columns.map((column, index) => (
                  <th
                    key={column.title}
                    scope="col"
                    aria-sort={
                      index === 0
                        ? input.direction === 'asc'
                          ? 'ascending'
                          : 'descending'
                        : undefined
                    }
                  >
                    {column.title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {props.rows.map((row) => (
                <tr key={props.rowId(row)}>
                  {props.columns.map((column) => (
                    <td key={column.title}>{column.cell(row)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {props.rows.length === 0 && <p className="grid-state">{t('empty')}</p>}
        </div>
      )}
      <nav className="grid-pagination" aria-label={t('pagination')}>
        <span>{t('total', { count: props.total })}</span>
        <label>
          {t('pageSize')}
          <select value={input.size} onChange={(e) => change({ size: Number(e.target.value) })}>
            {[10, 20, 50].map((size) => (
              <option key={size}>{size}</option>
            ))}
          </select>
        </label>
        <button
          disabled={props.loading || input.page === 1}
          onClick={() => change({ page: input.page - 1 })}
        >
          {t('previous')}
        </button>
        <span>{t('page', { page: input.page })}</span>
        <button
          disabled={props.loading || props.failed || input.page * input.size >= props.total}
          onClick={() => change({ page: input.page + 1 })}
        >
          {t('next')}
        </button>
      </nav>
    </div>
  );
}
