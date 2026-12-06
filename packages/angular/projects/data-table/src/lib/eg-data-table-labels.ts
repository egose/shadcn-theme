import { inject, InjectionToken, type ValueProvider } from '@angular/core';

/** Visible text and accessible names shared by the table and its standalone controls. */
export interface EgDataTableLabels {
  readonly filterLabel: string;
  readonly filterPlaceholder: string;
  readonly emptyMessage: string;
  readonly loading: string;
  readonly refreshing: string;
  readonly tableView: string;
  readonly gridView: string;
  readonly sortBy: string;
  readonly sortByColumn: (column: string) => string;
  readonly sortAscending: string;
  readonly sortDescending: string;
  readonly ascending: string;
  readonly descending: string;
  readonly hideColumn: string;
  readonly view: string;
  readonly toggleColumns: string;
  readonly selectAll: string;
  readonly selectRow: string;
  readonly rowsPerPage: string;
  readonly firstPage: string;
  readonly previousPage: string;
  readonly nextPage: string;
  readonly lastPage: string;
  readonly goToFirstPage: string;
  readonly goToPreviousPage: string;
  readonly goToNextPage: string;
  readonly goToLastPage: string;
  /** `page` is one-based; `pageCount` is omitted when the total is unknown. */
  readonly pageStatus: (page: number, pageCount?: number) => string;
  readonly rowCount: (count: number, onPage: boolean) => string;
  readonly selectedRows: (selected: number, total: number) => string;
  /** `from` and `to` are one-based for a nonempty slice, or both zero for an empty slice. */
  readonly rowRange: (from: number, to: number, total: number) => string;
}

const defaultLabels: EgDataTableLabels = {
  filterLabel: 'Filter rows',
  filterPlaceholder: 'Filter...',
  emptyMessage: 'No results found.',
  loading: 'Loading results',
  refreshing: 'Refreshing…',
  tableView: 'Table view',
  gridView: 'Grid view',
  sortBy: 'Sort by',
  sortByColumn: (column) => `Sort by ${column}`,
  sortAscending: 'Sort ascending',
  sortDescending: 'Sort descending',
  ascending: 'Asc',
  descending: 'Desc',
  hideColumn: 'Hide',
  view: 'View',
  toggleColumns: 'Toggle columns',
  selectAll: 'Select all',
  selectRow: 'Select row',
  rowsPerPage: 'Rows per page',
  firstPage: 'First',
  previousPage: 'Previous',
  nextPage: 'Next',
  lastPage: 'Last',
  goToFirstPage: 'Go to first page',
  goToPreviousPage: 'Go to previous page',
  goToNextPage: 'Go to next page',
  goToLastPage: 'Go to last page',
  pageStatus: (page, count) => (count === undefined ? `Page ${page}` : `Page ${page} of ${count}`),
  rowCount: (count, onPage) => (onPage ? `${count} row(s) on this page.` : `${count} row(s).`),
  selectedRows: (selected, total) => `${selected} of ${total} row(s) selected`,
  rowRange: (from, to, total) => `Showing ${from} to ${to} of ${total} records`,
};

const labelsToken = new InjectionToken<EgDataTableLabels>('EgDataTableLabels');

/** Override data-table text in an application or component's providers. Omitted labels use English. */
export function provideEgDataTableLabels(labels: Partial<EgDataTableLabels>): ValueProvider {
  const overrides = Object.entries(labels).filter(([, value]) => value !== undefined);
  return { provide: labelsToken, useValue: { ...defaultLabels, ...Object.fromEntries(overrides) } };
}

export function injectEgDataTableLabels(): EgDataTableLabels {
  return inject(labelsToken, { optional: true }) ?? defaultLabels;
}
