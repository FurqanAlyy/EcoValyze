import { useId, type ReactNode } from 'react';

import type { useApiData } from '@/hooks/useApiData';
import type { useListParams } from '@/hooks/useListParams';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { panelBesideWidth } from '@/theme/breakpoints';
import type { ListPage, Sort } from '@/types/list';
import { classNames } from '@/utils/classNames';

import { Button } from './Button';
import styles from './DataTable.module.css';
import { Icon } from './Icon';
import { getOpenerId } from './pageElements';
import { SearchField } from './SearchField';
import { SelectField, type SelectOption } from './SelectField';
import { EmptyState, ErrorState, LoadingState } from './States';
import { Tabs, type Tab } from './Tabs';

export type Column<Row> = {
  id: string;
  header: string;
  /** A share of the table, such as "20%". */
  width: string;
  /** On a narrow screen, where other columns are left out. */
  smallWidth?: string;
  align?: 'right';
  /** The API can sort by it. The ID of the column is sent. */
  sortable?: boolean;
  /** Leaves the column out beside an open panel, or also on every narrow screen. */
  hideWhen?: 'panelOpen' | 'small';
  render: (row: Row) => ReactNode;
};

export type TableFilter = {
  id: string;
  label: string;
  /** The choice that shows everything, such as "All statuses". */
  allLabel: string;
  options: readonly SelectOption[];
};

type DataTableProps<Row> = {
  /** What the rows are, such as "submissions". */
  noun: string;
  columns: readonly Column<Row>[];
  /** The reference of a row. The first column opens the row with it. */
  getId: (row: Row) => string;
  /** Shown in the first column, when the reference is not what people know the row by. */
  getName?: (row: Row) => string;
  /** A column before the reference, such as a photo. */
  leadingColumn?: Column<Row>;
  /** Shows the reference in another way than a button that opens the panel. */
  renderId?: (row: Row) => ReactNode;
  /** Header and width of that first column. */
  idColumn: { header: string; width: string; smallWidth?: string; sortable?: boolean };
  /** The search, filters and page, which are in the address. */
  list: ReturnType<typeof useListParams>;
  /** The rows from the API. The table never searches, sorts or counts them itself. */
  response: ReturnType<typeof useApiData<ListPage<Row>, string>>;
  /** Without it there is no search. */
  searchPlaceholder?: string;
  /** A heading at the left of the search, when the table is a part of its page. */
  title?: string;
  filters?: readonly TableFilter[];
  tabs?: { label: string; items: readonly Pick<Tab, 'id' | 'label'>[] };
  /** When nothing was added yet. */
  emptyTitle: string;
  emptyText?: string;
  /** Instead of the short text when a search or filter finds nothing. */
  noMatch?: ReactNode;
};

export function DataTable<Row>({
  noun,
  columns,
  getId,
  getName = getId,
  leadingColumn,
  renderId,
  idColumn,
  list,
  response,
  searchPlaceholder,
  title,
  filters = [],
  tabs,
  emptyTitle,
  emptyText,
  noMatch,
}: DataTableProps<Row>) {
  const contentId = useId();
  const isWide = useMediaQuery(`(min-width: ${panelBesideWidth}px)`);
  const { query, openId } = list;
  const { result, lastResult } = response;
  const loading = response.loading && !response.refreshing;

  const fit = <Item extends { width: string; smallWidth?: string }>({
    smallWidth,
    ...item
  }: Item) => ({ ...item, width: isWide ? item.width : (smallWidth ?? item.width) });
  const shownColumns = columns.filter(
    ({ hideWhen }) =>
      !(hideWhen === 'small' && !isWide) && !(hideWhen && isWide && openId !== null),
  );
  // The old rows stay while new ones load, so the page does not jump.
  const page = lastResult?.ok ? lastResult.data : undefined;
  const isNarrowed =
    query.search !== '' ||
    Object.keys(query.filters).length > 0 ||
    (tabs !== undefined && query.tab !== tabs.items[0]?.id);

  // While it tries again by itself, the error stays.
  const shownError = result ? !result.ok : response.refreshing && lastResult?.ok === false;

  function renderContent() {
    if (shownError) return <ErrorState onRetry={response.reload} />;
    if (!page) return <LoadingState label={`Loading ${noun}`} />;
    if (page.total === 0) {
      if (!isNarrowed) return <EmptyState title={emptyTitle} text={emptyText} />;
      if (noMatch) return noMatch;
      const other = [filters.length > 0 && 'filter', tabs && 'tab'].filter(Boolean).join(' or ');
      return (
        <p className={styles.noMatch}>
          No {noun} match. Clear the search{other ? ` or choose another ${other}` : ''}.
        </p>
      );
    }
    return (
      <table aria-label={noun} aria-busy={loading || undefined} className={styles.table}>
        <thead>
          <tr>
            {leadingColumn ? <HeaderCell {...leadingColumn} onSort={list.setSort} /> : null}
            <HeaderCell {...fit(idColumn)} id="reference" sort={query.sort} onSort={list.setSort} />
            {shownColumns.map((column) => (
              <HeaderCell key={column.id} {...fit(column)} sort={query.sort} onSort={list.setSort} />
            ))}
          </tr>
        </thead>
        <tbody>
          {page.rows.map((row) => {
            const id = getId(row);
            return (
              <tr key={id}>
                {leadingColumn ? <td>{leadingColumn.render(row)}</td> : null}
                <td>
                  {renderId ? (
                    renderId(row)
                  ) : (
                    <button
                      type="button"
                      id={getOpenerId(id)}
                      aria-label={`Open ${getName(row)}`}
                      aria-expanded={id === openId}
                      onClick={() => list.open(id)}
                      className={styles.open}
                    >
                      {getName(row)}
                    </button>
                  )}
                </td>
                {shownColumns.map((column) => (
                  <td key={column.id} className={classNames(column.align && styles.right)}>
                    {column.render(row)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    );
  }

  const visible = shownError ? undefined : page;
  const first = visible ? (visible.page - 1) * visible.pageSize + 1 : 0;
  const isFirstPage = !visible || visible.page <= 1;
  const isLastPage = !visible || visible.page * visible.pageSize >= visible.total;
  return (
    <>
      {searchPlaceholder ? (
      <div className={classNames(styles.toolbar, title && styles.titled)}>
        {title ? <h2 className={styles.title}>{title}</h2> : null}
        <div className={styles.search}>
          <SearchField
            value={query.search}
            onSearch={list.setSearch}
            placeholder={searchPlaceholder}
          />
        </div>
        {filters.map(({ id, label, allLabel, options }) => (
          <div key={id} className={styles.filter}>
            <SelectField
              label={label}
              value={query.filters[id] ?? ''}
              options={[{ value: '', label: allLabel }, ...options]}
              onChange={(value) => list.setFilter(id, value)}
            />
          </div>
        ))}
      </div>
      ) : null}
      <div className={styles.list}>
        {tabs ? (
          <Tabs
            label={tabs.label}
            tabs={tabs.items.map((tab) => ({ ...tab, count: page?.tabCounts[tab.id] }))}
            value={query.tab}
            onChange={list.setTab}
            controls={contentId}
          />
        ) : null}
        <div
          id={contentId}
          role={tabs ? 'tabpanel' : undefined}
          aria-label={tabs?.items.find(({ id }) => id === query.tab)?.label}
        >
          {renderContent()}
        </div>
        <div className={styles.bottom}>
          <span role="status" className={styles.count}>
            {visible && visible.total > 0 ? (
              `${first} to ${first + visible.rows.length - 1} of ${visible.total}`
            ) : visible && isNarrowed ? (
              <span className="visually-hidden">No {noun} match</span>
            ) : null}
          </span>
          {visible && visible.total > 0 ? (
            <div className={styles.pages}>
              <Button
                variant="secondary"
                aria-disabled={loading || isFirstPage}
                onClick={() => list.setPage(visible.page - 1)}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                aria-disabled={loading || isLastPage}
                onClick={() => list.setPage(visible.page + 1)}
              >
                Next
              </Button>
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}

type HeaderCellProps = {
  id: string;
  header: string;
  width: string;
  align?: 'right';
  sortable?: boolean;
  sort?: Sort;
  onSort: (sort: Sort) => void;
};

function HeaderCell({ id, header, width, align, sortable, sort, onSort }: HeaderCellProps) {
  const direction = sort?.column === id ? sort.direction : undefined;
  return (
    <th
      scope="col"
      style={{ width }}
      aria-sort={direction ? (direction === 'asc' ? 'ascending' : 'descending') : undefined}
      className={classNames(align && styles.right)}
    >
      {sortable ? (
        <button
          type="button"
          onClick={() => onSort({ column: id, direction: direction === 'asc' ? 'desc' : 'asc' })}
          className={classNames(styles.sort, direction && styles.sorted)}
        >
          {header}
          {direction ? (
            <span className={classNames(styles.arrow, direction === 'asc' && styles.up)}>
              <Icon name="chevronDown" size={16} />
            </span>
          ) : null}
        </button>
      ) : (
        header
      )}
    </th>
  );
}
