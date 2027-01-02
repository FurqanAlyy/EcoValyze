// Mock only. The real server does this in its database.
import type { ListPage, ListQuery } from '@/types/list';

type ListRules<Row> = {
  /** The words that a search looks in. */
  searchIn: (row: Row) => string[];
  tabs?: Record<string, (row: Row) => boolean>;
  filters?: Record<string, (row: Row, value: string) => boolean>;
  sorts?: Record<string, (row: Row) => string | number>;
  pageSize?: number;
};

/** Anything unknown in the query is ignored, because it can come from an edited address. */
export function queryList<Row>(all: Row[], query: ListQuery, rules: ListRules<Row>): ListPage<Row> {
  const { searchIn, tabs = {}, filters = {}, sorts = {}, pageSize = 10 } = rules;
  const words = query.search.trim().toLowerCase().replace(/\s+/g, ' ');
  const found = all.filter(
    (row) =>
      searchIn(row).join(' ').toLowerCase().includes(words) &&
      Object.entries(query.filters).every(([id, value]) => filters[id]?.(row, value) ?? true),
  );
  const inTab = tabs[query.tab];
  const matching = inTab ? found.filter(inTab) : found;

  const getValue = query.sort && sorts[query.sort.column];
  const turn = query.sort?.direction === 'desc' ? -1 : 1;
  const sorted = getValue
    ? [...matching].sort((a, b) => turn * compare(getValue(a), getValue(b)))
    : matching;

  const lastPage = Math.max(1, Math.ceil(sorted.length / pageSize));
  const page = Math.min(Math.max(1, query.page), lastPage);
  return {
    rows: sorted.slice((page - 1) * pageSize, page * pageSize),
    total: sorted.length,
    page,
    pageSize,
    // As in the designs, a tab says how many there are in all, whatever is searched.
    tabCounts: Object.fromEntries(
      Object.entries(tabs).map(([id, matches]) => [id, all.filter(matches).length]),
    ),
  };
}

function compare(a: string | number, b: string | number): number {
  return typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b));
}
