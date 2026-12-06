# Data Table (`@egose/shadcn-theme-ng/data-table`)

A generic, TanStack-powered data table with sorting, filtering, pagination, row selection, column visibility, and an optional card-grid layout. The caller supplies `columns` and `data`; the table manages its interaction state unless the caller supplies controlled sorting or a server page.

> **Ships as:** `@egose/shadcn-theme-ng/data-table` and `@egose/shadcn-theme-ng-tw/data-table` (the `tw:`-prefixed Tailwind variant). See the [package README](../../README.md) for install steps, peer dependencies, Tailwind setup, and testing/release guidance. Do not publish this project directory independently.

## Installation

```bash
# Plain Tailwind (no prefix)
npm install @egose/shadcn-theme-ng @tanstack/angular-table

# Or the tw:-prefixed variant
npm install @egose/shadcn-theme-ng-tw @tanstack/angular-table
```

`@tanstack/angular-table` (`>=9.1.2 <10.0.0`) is a peer dependency — install it alongside the theme package. See the [package README](../../README.md) for the full peer-dependency table.

## Imports

Import the table, its standalone controls, and their configuration types from the same subpath:

```ts
import {
  EgDataTable,
  EgDataTableColumnHeader,
  EgDataTableImports,
  EgDataTableModule,
  EgDataTablePagination,
  EgDataTableViewOptions,
  EgSortableColumn,
  EgTableHeadSelection,
  EgTableRowSelection,
  defaultEgDataTableFeatures,
  provideEgDataTableLabels,
  type EgDataTableFeatures,
  type EgDataTableGridSortContext,
  type EgDataTableLabels,
  type EgDataTableLayout,
  type EgPaginatedResponse,
  type EgUnknownTotalPage,
  type EgDataTablePaginationChange,
} from '@egose/shadcn-theme-ng/data-table';
// tw variant: swap to '@egose/shadcn-theme-ng-tw/data-table'
```

## Client mode

```ts
import { Component, signal } from '@angular/core';
import { createColumnHelper } from '@tanstack/angular-table';
import { EgDataTable, type EgDataTableFeatures } from '@egose/shadcn-theme-ng/data-table';

interface Payment {
  id: string;
  amount: number;
  status: string;
  email: string;
}

const helper = createColumnHelper<EgDataTableFeatures, Payment>();
const columns = helper.columns([
  helper.accessor('status', { header: 'Status' }),
  helper.accessor('email', { header: 'Email' }),
  helper.accessor('amount', { header: 'Amount' }),
]);

@Component({
  selector: 'app-payments',
  imports: [EgDataTable],
  template: `<eg-data-table [columns]="columns" [data]="payments()" />`,
})
export class PaymentsComponent {
  protected readonly payments = signal<Payment[]>([
    { id: '1', amount: 100, status: 'pending', email: 'm@example.com' },
  ]);
}
```

## Server mode

Pass `data` as a page slice with `manualPagination` set. Sorting and filtering are applied by the server. Handle `paginationChange` once per interaction to get both `pageIndex` (zero-based) and `pageSize`. Handle `sortingChange` and choose `filterChange` for the toolbar query or `columnFiltersChange` for the full column filter state:

```ts
@Component({
  selector: 'app-server-payments',
  imports: [EgDataTable],
  template: `
    <eg-data-table
      [columns]="columns"
      [data]="page()"
      [manualPagination]="true"
      [isLoading]="loading()"
      [paginationDisabled]="loading()"
      [resetPageOnSizeChange]="true"
      (paginationChange)="load($event.pageIndex, $event.pageSize)"
    />
  `,
})
export class ServerPaymentsComponent {
  protected readonly page = signal<EgPaginatedResponse<Payment> | null>(null);
  protected readonly loading = signal(true);

  load(pageIndex: number, pageSize: number) {
    // Fetch the requested page, then set `page` to the returned slice.
  }
}
```

The server page drives the displayed page index and size until a new slice arrives. `pageChange` and `pageSizeChange` remain available; subscribe to `paginationChange` when one action must trigger a single request. Its `reason` is `page`, `pageSize`, `data` (a client-side clamp), or `reset`. `resetPageOnSizeChange` starts at page 1; the default keeps the previous top row in view. `resetPagination()` returns to page 1 without changing the size; in server mode it requests that page if it differs from the displayed page.

For a cursor API, supply an `EgUnknownTotalPage<T>` with `items`, `pageIndex`, `limit`, `hasPrevious`, and `hasNext`. The footer shows the current page with Previous/Next buttons and omits the total and the first/last buttons. Use `[showPageSize]="false"` for a fixed-size cursor API. The caller keeps the cursor history and maps page requests to its own API. Both server page types honor `hasPrevious` and `hasNext`.

Set `paginationDisabled` to disable navigation and page-size changes without hiding the pager. It defaults to `false` independently of `isLoading`, so a server table can bind it to a pending request while using `keepRowsWhileLoading` to retain its rows. The standalone pager exposes the same behavior through `disabled`.

### Client-side pagination options

- `preservePageOnDataChange` keeps the current page on a refresh and clamps it when fewer pages remain. Sorting, column filtering, and changes to the `filterRows` function still start on page 1. These automatic adjustments emit `paginationChange` only, with reason `data` (clamp) or `reset` (query). Call `resetPagination()` for query changes applied outside the table.
- `[paginate]="false"` shows all client rows, with filtering, sorting, selection, and the footer status still available. `hideFooter` controls the footer independently.

### Switching datasets

Bind a stable string or number to `resetKey` (for example, `[resetKey]="selectedMonth()"`). A new key restores `initialSorting` (when uncontrolled), `initialColumnFilters`, and `initialColumnVisibility`, and returns the client table to page 1 at `defaultPageSize`. The toolbar input shows the restored string for `filterColumnId`, or clears an unbound search. Selection is cleared; `initialRowSelection` seeds the first dataset only.

Set `preservePageOnDataChange` separately to retain the client page on same-key refreshes. Selection on refresh follows the normal `getRowId` rules. A key change emits `filterChange` if the toolbar query changed, `columnFiltersChange` if the column filter state changed, and `selectionChange` if selection was cleared. Controlled sorting and server pagination remain caller-owned: supply the new server dataset's first page and update any external query state when switching keys.

## Selection, sorting, grid layout

```ts
<eg-data-table
  [columns]="columns"
  [gridColumns]="gridColumns"
  [data]="payments()"
  [enableSelection]="true"
  [getRowId]="paymentId"
  [(layout)]="layout"
  (selectionChange)="onSelect($event)"
/>
```

- `enableSelection` auto-prepends a checkbox column; `selectionChange` emits the selected rows.
- Define `readonly paymentId = (payment: Payment): string => payment.id` on the host. `getRowId` is a pure callback returning a unique, stable string per entity; keep the callback reference stable.
- `gridBreakpoint="(max-width: 767px)"` automatically uses cards when the media query matches and the table otherwise. This mode reuses `columns` if `gridColumns` is omitted, and replaces the manual layout toggle. The server and first hydration render use table layout.
- `showGridSort` adds a themed sort-column picker and direction button beside the toolbar actions in card view. Both layouts use the same sorting state. Use `[(sorting)]` with a writable value, or `[sorting]` and `(sortingChange)`, to share the state with another control. `initialSorting` sets the uncontrolled default on creation and on a dataset reset.
- `meta.label` supplies the readable name used by card labels, column menus, and inline sort buttons. Set it when the header is a custom component or contains markup.
- `[(layout)]` toggles `'table' | 'grid'` (grid requires `gridColumns`). Column `meta: { hideInTable: true }` hides a column in table layout; `meta: { thumbnail: true }` renders it as the card banner.
- Sortable plain-string headers get an inline sort button; richer headers should use `EgDataTableColumnHeader` via `flexRenderComponent` (no type arguments needed — its `column` input accepts any TanStack column through the `EgSortableColumn` structural type):

```ts
import { flexRenderComponent } from '@tanstack/angular-table';
import { EgDataTableColumnHeader } from '@egose/shadcn-theme-ng/data-table';

helper.accessor('email', {
  meta: { label: 'Email' },
  header: ({ column }) => flexRenderComponent(EgDataTableColumnHeader, { inputs: { column, title: 'Email' } }),
});
```

To replace the built-in grid sort controls, pass `[gridSortTemplate]="sortControls"` with `[showGridSort]="true"`. The template receives `options` (sortable column IDs and labels), `sorting`, and `setSorting` through `EgDataTableGridSortContext`. Applying a sort through the template follows the usual `sortingChange` contract.

```html
<ng-template #sortControls let-options="options" let-setSorting="setSorting">
  @for (option of options; track option.id) {
    <button type="button" (click)="setSorting([{ id: option.id, desc: false }])">
      {{ option.label }}
    </button>
  }
</ng-template>
```

### Styling, semantics, and loading

- `striped` applies alternating body-row backgrounds. `wrapCells` wraps long content and top-aligns body cells. `rowClass` accepts a pure `(row, layout) => ClassValue` callback for table rows and grid cards. Like `meta.headerClass` and `meta.cellClass`, it supports strings, arrays, and conditional class objects.
- Set `meta.headerClass` and `meta.cellClass` on a column for alignment, wrapping, or width overrides. Cell classes also apply to the value in a card's label/value pair.
- `caption` adds a native table caption. `meta.rowHeader` renders a column's table body cells as `<th scope="row">`.
- `renderAsText` renders cell strings literally. Override it for a column with `meta.renderAsText`. By default string results are sanitized HTML; Angular templates and component renderers work in either mode.
- `keepRowsWhileLoading` preserves visible rows and marks the table busy while refreshing. `loadingTemplate` replaces the initial spinner; `refreshingTemplate` supplies an optional indicator while rows stay visible.

### Selection identity and scope

- **Stable IDs:** supply `getRowId` whenever rows can be refreshed, reordered, or fetched from a server. Selection follows IDs still present in the supplied rows, and refreshes emit the current objects, not stale snapshots. Removed IDs are discarded and are not selected if they later return. Changing the callback clears selection.
- **Server pages:** selection is scoped to the loaded slice, not an accumulated cross-page bulk-action set. Replacing a page keeps only selected IDs also in the new slice. Refreshing the same slice preserves selection when IDs match. Passing `null` or an empty slice clears it; keep the current slice and set `isLoading` if selection should survive loading a refresh.
- **Client filtering/paging:** `filterRows` defines the available selection scope; removing a row there discards its selection. Built-in column filters and client pagination only hide rows: hidden selections remain in `selectionChange`. Header selection toggles only the displayed page; table and grid share selection. The footer selection count describes the filtered subset.
- **Without `getRowId`:** existing positional `initialRowSelection` keys (`'0'`, `'1'`, etc.) remain supported for the initial rows. Replacing the source array (including a same-record refresh) or changing the `filterRows` result array clears selection rather than transferring an index to a different entity. Built-in sorting/filtering/paging with the same source array preserves it. This intentionally tightens the former unsafe positional behavior.
- **Updates and outputs:** update row arrays/objects immutably; in-place mutations are not tracked. `initialRowSelection` seeds only IDs present on initialization; later seed changes are ignored. `selectionChange` fires once on initialization, then when the selected objects or their source order change, including removal and refreshed object references. Unchanged selections do not re-emit for sorting, layout, or other unrelated state changes. IDs must be unique and must not be reused for different entities.

## Localization

Use `provideEgDataTableLabels` in app or ancestor component `providers`. It covers visible text, status formatters, and accessible names for the table and standalone controls, with English defaults for omitted labels. Explicit `emptyMessage`, `filterLabel`, `filterPlaceholder`, and selection `ariaLabel` inputs take precedence. Formatters receive numbers so they can use the app's number formatting and pluralization. `pageStatus` receives a one-based page number and an undefined page count for unknown totals.

```ts
import { provideEgDataTableLabels } from '@egose/shadcn-theme-ng/data-table';

const tableLabels = provideEgDataTableLabels({
  rowsPerPage: 'Filas por página',
  nextPage: 'Siguiente',
  goToNextPage: 'Ir a la página siguiente',
  pageStatus: (page, count) => (count === undefined ? `Página ${page}` : `Página ${page} de ${count}`),
});

// Add tableLabels to your app or component's providers.
```

## API reference

| Symbol                                               | Kind                                                                                                       |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `EgDataTable`                                        | Component (`eg-data-table`), generic over `TData extends RowData`                                          |
| `EgDataTableColumnHeader`                            | Sortable/hideable header component for `flexRenderComponent` usage (non-generic; takes `EgSortableColumn`) |
| `EgSortableColumn`                                   | Minimal structural column surface the header needs (any TanStack `Column` satisfies it)                    |
| `EgDataTablePagination`                              | Standalone pager (`[tanStackTable]` DI) with page navigation + rows-per-page selector                      |
| `EgDataTableViewOptions`                             | Column-visibility dropdown reading the table from `[tanStackTable]` DI                                     |
| `EgTableHeadSelection` / `EgTableRowSelection`       | Selection checkboxes (auto-used when `enableSelection`)                                                    |
| `defaultEgDataTableFeatures` / `EgDataTableFeatures` | Default TanStack feature registry + type                                                                   |
| `EgPaginatedResponse` / `EgUnknownTotalPage`         | Server page slices with and without a known total                                                          |
| `EgDataTablePaginationChange`                        | Zero-based page index, page size, and reason for a pagination change                                       |
| `EgDataTableGridSortContext`                         | Sort options, current sorting, and setter passed to a custom grid sort template                            |
| `provideEgDataTableLabels` / `EgDataTableLabels`      | Scoped labels and status formatters for the data table and standalone controls                             |
| `EgDataTableLayout`                                  | `'table' \| 'grid'`                                                                                        |
| `EgDataTableImports` / `EgDataTableModule`           | Standalone imports array / NgModule                                                                        |

| Inputs                                                                                                                                                       | Purpose                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| `columns` (required), `gridColumns`, `data`, `resetKey`, `getRowId`, `features`                                                                              | Column definitions, rows or a server page, dataset and row identity, and TanStack features. |
| `manualPagination`, `paginate`, `preservePageOnDataChange`, `resetPageOnSizeChange`, `defaultPageSize`, `hideFooter`, `showPageSize`, `pageSizes`, `navMode` | Paging mode, page retention, and footer controls.                                           |
| `paginationDisabled`                                                                                                                                         | Disable pager interaction while keeping the footer visible.                                 |
| `layout`, `gridBreakpoint`, `showLayoutToggle`, `showGridSort`, `gridSortTemplate`, `sorting`                                                               | Manual or responsive layout and shared sorting.                                             |
| `showToolbar`, `filterColumnId`, `filterPlaceholder`, `filterLabel`, `showColumnToggle`, `toolbarActions`, `filterRows`, `enableSelection`                   | Filter, column visibility, toolbar content, and selection controls.                         |
| `isLoading`, `keepRowsWhileLoading`, `loadingTemplate`, `refreshingTemplate`, `emptyMessage`, `caption`                                                      | Loading, refresh, and empty states; table caption.                                          |
| `size`, `class`, `striped`, `wrapCells`, `rowClass`, `renderAsText`                                                                                          | Density, styling, and literal cell rendering.                                               |
| `initialSorting`, `initialColumnFilters`, `initialColumnVisibility`                                                                                        | Defaults on creation and on a dataset reset.                                                |
| `initialRowSelection`                                                                                                                                      | One-time seed, read at creation.                                                            |

Outputs: `selectionChange` (also fires once on init), `paginationChange`, `pageChange`, `pageSizeChange`, `rowClick`, `sortingChange`, `columnFiltersChange`, `filterChange` (toolbar input string), `columnVisibilityChange`.

`showToolbar` enables the filter input. `filterLabel` supplies its accessible name. With `filterColumnId`, input changes filter the indicated column in client mode; without it, keystrokes only emit `filterChange`. `showColumnToggle` enables the View dropdown at all viewport widths, independently of the filter input. It also enables the `Hide` action in `EgDataTableColumnHeader`. Data columns can hide unless `enableHiding` is `false`; display columns stay fixed unless `enableHiding` is `true`. `toolbarActions` renders a custom template to the right of the built-in controls.

`size` scales spatial density one step down/up (`sm`: `h-8` headers, `p-1` cells, `h-7` buttons; `lg`: `h-12` headers, `p-3` cells, `h-9` buttons; filter input, page-size trigger, and pager meta texts follow). `EgDataTableColumnHeader` (consumer-instantiated via `flexRenderComponent`) takes the same `size` — for reactive updates put every input in `bindings` (`inputBinding('size', ...)`, plus `column`/`title`, since `bindings` cannot mix with `inputs`).

`rowClick` fires for table-row and grid-card clicks with the row's data. Clicks from nested interactive elements (buttons, links, inputs, checkboxes, selects) are ignored so selection checkboxes and row-action buttons keep working without also firing `rowClick`.

The footer pager includes a rows-per-page selector (`pageSizes`, default `[10, 20, 30, 40, 50]`; the table's current size is appended when absent). Set `showPageSize` to `false` to hide it. `navMode` switches the navigation buttons between `icons` (default), `text`, and `both`. Standalone `EgDataTablePagination` supports `showStatus`, `showPageSize`, `pageSizes`, `navMode`, `disabled`, and optional `hasPrevious`/`hasNext` limits. When composing it with your own TanStack table, set `manualPagination: true` and `pageCount: -1` for an unknown total. The pager shows the current page and Previous/Next only; bind `hasNext` to the API result because TanStack otherwise assumes another page exists.

## Related subpaths

- `@egose/shadcn-theme-ng/table` — the underlying styling directives.
- `@egose/shadcn-theme-ng/checkbox` — selection cells.
- `@egose/shadcn-theme-ng/card` — grid-layout cards.
- `@egose/shadcn-theme-ng/toggle-group` — layout switch.
- `@egose/shadcn-theme-ng/spinner` — loading indicator.
- `@egose/shadcn-theme-ng/pagination` — standalone paging controls for custom compositions.
