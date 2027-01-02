import { atTime, getDay } from '@/api/mock/dates';
import { queryList } from '@/api/mock/queryList';
import type { ListQuery } from '@/types/list';

const rows = Array.from({ length: 23 }, (_, index) => ({
  name: `Item ${index + 1}`,
  size: (index * 7) % 23,
  kind: index % 2 === 0 ? 'even' : 'odd',
}));
const rules = {
  searchIn: (row: (typeof rows)[number]) => [row.name],
  tabs: { all: () => true, big: (row: (typeof rows)[number]) => row.size > 11 },
  filters: { kind: (row: (typeof rows)[number], value: string) => row.kind === value },
  sorts: { size: (row: (typeof rows)[number]) => row.size },
};
const ask = (query: Partial<ListQuery>) =>
  queryList(rows, { search: '', tab: 'all', filters: {}, page: 1, ...query }, rules);

test('pages the rows and returns the total', () => {
  expect(ask({}).rows).toHaveLength(10);
  expect(ask({ page: 3 })).toMatchObject({ page: 3, total: 23, tabCounts: { all: 23, big: 11 } });
  expect(ask({ page: 3 }).rows).toHaveLength(3);
});

test('a page that does not exist becomes the last one', () => {
  expect(ask({ page: 99 }).page).toBe(3);
  expect(ask({ search: 'nothing', page: 4 })).toMatchObject({ rows: [], total: 0, page: 1 });
});

test('searches, filters and sorts together, before paging', () => {
  expect(ask({ search: '  ITEM 2 ' }).total).toBe(5);
  expect(ask({ search: 'item 2', filters: { kind: 'odd' } }).total).toBe(3);
  const sizes = ask({ sort: { column: 'size', direction: 'desc' } }).rows.map(({ size }) => size);
  expect(sizes).toEqual([22, 21, 20, 19, 18, 17, 16, 15, 14, 13]);
});

test('ignores an unknown tab, filter and sort from an edited address', () => {
  const sort = { column: 'constructor', direction: 'asc' } as const;
  expect(ask({ tab: 'nope', filters: { nope: 'x' }, sort }).total).toBe(23);
});

test('sample dates are counted from today in Pakistan', () => {
  // 1 am on 2 January in Lahore, while it is still 1 January in London.
  const now = new Date('2027-01-01T20:00:00Z');
  expect(getDay(now, 0)).toBe('2027-01-02');
  expect(getDay(now, -2)).toBe('2026-12-31');
  expect(atTime('2027-01-02', '18:10')).toBe('2027-01-02T18:10:00+05:00');
});
