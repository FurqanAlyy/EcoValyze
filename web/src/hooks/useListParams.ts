import { useMemo, useRef } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';

import type { ListQuery, Sort } from '@/types/list';

type ListParamsOptions = {
  /** The IDs of the tabs. The first one is shown when the address has none. */
  tabs?: readonly string[];
  /** The allowed values of each filter. */
  filters?: Readonly<Record<string, readonly string[]>>;
};

/** The same ones every time. New ones would look like a new query, and load the list nonstop. */
const noTabs: readonly string[] = [];
const noFilters: Readonly<Record<string, readonly string[]>> = {};

/** Left in the history when a panel is opened from the list, so closing can go back. */
type HistoryState = { openedFromList?: boolean } | null;

/**
 * Keeps the state of a list in the address: `q`, `tab`, `sort`, `page`, `open` and one for each
 * filter. Refreshing keeps it, and a link can open one record. Opening a record adds a step to the
 * history, so Back closes the panel. Other changes replace the current step.
 */
export function useListParams({ tabs = noTabs, filters = noFilters }: ListParamsOptions) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const openedFromList = (location.state as HistoryState)?.openedFromList === true;
  const openId = params.get('open') || null;
  const closedStep = useRef<string>(undefined);

  const address = params.toString();
  // Unknown values can come from an old link. They are left out.
  const query = useMemo<ListQuery>(() => {
    const current = new URLSearchParams(address);
    const tab = current.get('tab') ?? '';
    const page = Number(current.get('page'));
    return {
      search: current.get('q') ?? '',
      tab: tabs.includes(tab) ? tab : (tabs[0] ?? ''),
      filters: Object.fromEntries(
        Object.entries(filters).flatMap(([id, values]) => {
          const value = current.get(id);
          return value !== null && values.includes(value) ? [[id, value]] : [];
        }),
      ),
      sort: readSort(current.get('sort')),
      page: Number.isInteger(page) && page > 0 ? page : 1,
    };
  }, [address, tabs, filters]);

  function change(
    changes: Record<string, string | undefined>,
    options: { replace: boolean; state?: HistoryState } = { replace: true },
  ) {
    const next = new URLSearchParams(params);
    for (const [name, value] of Object.entries(changes)) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    navigate({ search: next.toString() }, options);
  }

  return {
    query,
    openId,
    setSearch: (search: string) => change({ q: search.trim(), page: undefined }),
    setTab: (tab: string) => change({ tab: tab === tabs[0] ? undefined : tab, page: undefined }),
    setFilter: (id: string, value: string) => change({ [id]: value, page: undefined }),
    /** Removes the search and every filter, and stays on the tab. */
    clear: () =>
      change({
        q: undefined,
        page: undefined,
        ...Object.fromEntries(Object.keys(filters).map((id) => [id, undefined])),
      }),
    setSort: (sort: Sort) =>
      change({ sort: `${sort.direction === 'desc' ? '-' : ''}${sort.column}`, page: undefined }),
    setPage: (page: number) => change({ page: page > 1 ? String(page) : undefined }),
    /** Another record replaces the open one, so one Back still closes the panel. */
    open: (id: string) =>
      change(
        { open: id },
        openId
          ? { replace: true, state: location.state as HistoryState }
          : { replace: false, state: { openedFromList: true } },
      ),
    close: () => {
      // Going back takes a moment. A second Escape must not go back twice.
      if (closedStep.current === location.key) return;
      closedStep.current = location.key;
      if (openedFromList) navigate(-1);
      else change({ open: undefined });
    },
  };
}

function readSort(value: string | null): Sort | undefined {
  if (!value) return undefined;
  return value.startsWith('-')
    ? { column: value.slice(1), direction: 'desc' }
    : { column: value, direction: 'asc' };
}
