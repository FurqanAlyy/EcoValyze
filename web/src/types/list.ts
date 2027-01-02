export type SortDirection = 'asc' | 'desc';
export type Sort = { column: string; direction: SortDirection };

/** What a list asks the API for. The API searches, filters, sorts and pages. */
export type ListQuery = {
  search: string;
  /** The ID of a tab, or an empty string when the list has none. */
  tab: string;
  /** Only the filters that are set. */
  filters: Record<string, string>;
  /** Missing for the order that the API chooses. */
  sort?: Sort;
  /** The first page is 1. */
  page: number;
};

/** One page of a list. The table only displays it. */
export type ListPage<Row> = {
  rows: Row[];
  /** How many rows match, on all pages. */
  total: number;
  /** The page of these rows. It differs from the request when that page does not exist. */
  page: number;
  pageSize: number;
  /** How many rows each tab has. */
  tabCounts: Record<string, number>;
};
