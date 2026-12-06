/**
 * Server-driven page slice, mirroring the React `PaginatedResponse` contract.
 *
 * - `items` is the current page slice (server already sliced it).
 * - `total` is the total record count across all pages.
 * - `limit` is the server page size, `offset` the zero-based record offset.
 * - `hasPrevious` / `hasNext` limit which directions the pager can navigate.
 */
export interface EgPaginatedResponse<TData> {
  readonly items: readonly TData[];
  readonly total: number;
  readonly limit: number;
  readonly offset: number;
  readonly hasPrevious: boolean;
  readonly hasNext: boolean;
}

/** A server page with no known total or addressable last page. The caller owns cursors, if any. */
export interface EgUnknownTotalPage<TData> {
  readonly items: readonly TData[];
  readonly pageIndex: number;
  readonly limit: number;
  readonly hasPrevious: boolean;
  readonly hasNext: boolean;
}
