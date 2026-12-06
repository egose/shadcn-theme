import { _IdGenerator } from '@angular/cdk/a11y';
import { BreakpointObserver } from '@angular/cdk/layout';
import { NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  model,
  OnChanges,
  OnInit,
  output,
  signal,
  type SimpleChanges,
  type TemplateRef,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { HlmButton } from '@egose/shadcn-theme-ng/button';
import { HlmCard, HlmCardContent } from '@egose/shadcn-theme-ng/card';
import { HlmIcon } from '@egose/shadcn-theme-ng/icon';
import { HlmInput } from '@egose/shadcn-theme-ng/input';
import { HlmSelectImports } from '@egose/shadcn-theme-ng/select';
import { HlmSpinner } from '@egose/shadcn-theme-ng/spinner';
import { HlmTableImports } from '@egose/shadcn-theme-ng/table';
import type { HlmTableSize } from '@egose/shadcn-theme-ng/table';
import { HlmToggleGroup, HlmToggleGroupItem } from '@egose/shadcn-theme-ng/toggle-group';
import { hlm } from '@egose/shadcn-theme-ng/utils';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArrowDown,
  lucideArrowUp,
  lucideChevronsUpDown,
  lucideLayoutGrid,
  lucideLayoutList,
} from '@ng-icons/lucide';
import {
  FlexRender,
  TanStackTable,
  createColumnHelper,
  injectTable,
  type Cell,
  type CellData,
  type ColumnDef,
  type ColumnFiltersState,
  type ColumnVisibilityState,
  type Header,
  type PaginationState,
  type Row,
  type RowData,
  type RowSelectionState,
  type SortingState,
} from '@tanstack/angular-table';
import type { ClassValue } from 'clsx';
import { map, of, switchMap } from 'rxjs';
import { columnLabel } from './eg-data-table-column-label';
import { defaultEgDataTableFeatures, type EgDataTableFeatures } from './eg-data-table-features';
import { injectEgDataTableLabels, type EgDataTableLabels } from './eg-data-table-labels';
import { EgDataTablePagination, type EgPaginationNavMode } from './eg-data-table-pagination';
import { createControlledSelect } from './eg-data-table-select-control';
import { EgTableHeadSelection, EgTableRowSelection } from './eg-data-table-selection';
import { EgDataTableViewOptions } from './eg-data-table-view-options';
import type { EgPaginatedResponse, EgUnknownTotalPage } from './eg-paginated-response';

/** Presentation mode of `EgDataTable`. Two-way bindable via `layout`. */
export type EgDataTableLayout = 'table' | 'grid';

/** Why the visible client page changed or a server page was requested. */
export type EgDataTablePaginationReason = 'page' | 'pageSize' | 'data' | 'reset';

export interface EgDataTablePaginationChange extends PaginationState {
  readonly reason: EgDataTablePaginationReason;
}

/** Context passed to a custom grid sort toolbar template. */
export interface EgDataTableGridSortContext {
  readonly options: readonly { readonly id: string; readonly label: string }[];
  readonly sorting: SortingState;
  /** Propose a sort through the table's `sortingChange` output. */
  readonly setSorting: (sorting: SortingState) => void;
}

/**
 * Generic data table with TanStack-powered sorting, filtering, pagination,
 * selection, column visibility, plus a React-parity grid layout.
 *
 * The caller supplies columns and rows, and can control sorting via `sorting`.
 *
 * - Client mode: pass `data` as an array. Pagination/sorting/filtering run in-browser.
 *   `filterRows` can pre-filter the array before the built-in pipeline.
 * - Server mode: pass an `EgPaginatedResponse` or `EgUnknownTotalPage` with
 *   `manualPagination` set. The slice renders as-is. Handle `paginationChange`,
 *   `sortingChange`, and either `filterChange` or `columnFiltersChange` to fetch the next slice.
 * - Selection: set `enableSelection` to auto-prepend a checkbox column;
 *   selected rows are emitted via `selectionChange` (array of `TData`).
 * - Grid mode: pass `gridColumns` to enable the layout toggle, or `gridBreakpoint`
 *   to switch automatically. `meta.hideInTable` hides a column from the table;
 *   `meta.thumbnail` displays it as the card banner.
 */
@Component({
  selector: 'eg-data-table',
  imports: [
    FlexRender,
    TanStackTable,
    NgTemplateOutlet,
    ReactiveFormsModule,
    HlmTableImports,
    HlmButton,
    HlmCard,
    HlmCardContent,
    HlmIcon,
    HlmInput,
    HlmSelectImports,
    HlmSpinner,
    HlmToggleGroup,
    HlmToggleGroupItem,
    NgIcon,
    EgDataTablePagination,
    EgDataTableViewOptions,
  ],
  providers: [
    provideIcons({ lucideArrowDown, lucideArrowUp, lucideChevronsUpDown, lucideLayoutGrid, lucideLayoutList }),
  ],
  template: `
    <div [class]="_containerClass()" [attr.aria-busy]="isLoading() || null">
      @if (isLoading() && !_showLoadingState()) {
        <ng-container *ngTemplateOutlet="refreshingTemplate() || _defaultRefreshing" />
      }
      @if (_showLayoutToggle()) {
        <div class="tw:flex tw:items-center tw:justify-between">
          <div hlmToggleGroup type="single" [value]="_effectiveLayout()" (valueChange)="_onLayoutToggle($event)">
            <button hlmToggleGroupItem value="table" [aria-label]="_labels.tableView">
              <ng-icon hlm name="lucideLayoutList" />
            </button>
            <button hlmToggleGroupItem value="grid" [aria-label]="_labels.gridView">
              <ng-icon hlm name="lucideLayoutGrid" />
            </button>
          </div>
          <div></div>
        </div>
      }

      @if (_hasToolbarControls() || _showGridSorting() || toolbarActions()) {
        <div class="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2 tw:py-1" [tanStackTable]="_table">
          @if (_hasToolbarControls()) {
            <div class="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
              @if (showToolbar()) {
                <input
                  hlmInput
                  class="tw:w-full tw:min-w-0 tw:md:w-80"
                  [size]="size()"
                  [attr.aria-label]="filterLabel()"
                  [placeholder]="filterPlaceholder()"
                  [formControl]="_filterControl"
                />
              }
              @if (showColumnToggle()) {
                <eg-data-table-view-options [size]="size()" />
              }
            </div>
          }
          @if (_showGridSorting() || toolbarActions()) {
            <div class="tw:ms-auto tw:flex tw:flex-wrap tw:items-center tw:gap-2">
              @if (_showGridSorting()) {
                <ng-container *ngTemplateOutlet="gridSortTemplate() || _gridSortView; context: _gridSortContext()" />
              }
              <ng-container *ngTemplateOutlet="toolbarActions()" />
            </div>
          }
        </div>
      }

      @if (_effectiveLayout() === 'grid') {
        <ng-container *ngTemplateOutlet="_gridView" />
      } @else {
        <ng-container *ngTemplateOutlet="_tableView" />
      }

      <ng-template #_gridSortView>
        <div class="tw:flex tw:items-center tw:gap-2">
          <span class="tw:sr-only" [id]="_gridSortLabelId">{{ _labels.sortBy }}</span>
          <div hlmSelect [formControl]="_gridSortControl" [itemToString]="_gridSortLabel">
            <hlm-select-trigger [aria-labelledby]="_gridSortLabelId" [size]="size() === 'sm' ? 'sm' : 'default'">
              <hlm-select-value [placeholder]="_labels.sortBy" />
            </hlm-select-trigger>
            <hlm-select-content *hlmSelectPortal>
              @for (option of _gridSortOptions(); track option.id) {
                <hlm-select-item [value]="option.id">{{ option.label }}</hlm-select-item>
              }
            </hlm-select-content>
          </div>
          @if (_gridSortColumn(); as column) {
            @let descending = column.getIsSorted() === 'desc';
            <button
              hlmButton
              variant="secondary"
              appearance="outline"
              [size]="size() === 'sm' ? 'icon-sm' : 'icon'"
              type="button"
              [attr.aria-label]="descending ? _labels.sortAscending : _labels.sortDescending"
              (click)="column.toggleSorting(!descending, false)"
            >
              <ng-icon hlm size="sm" [name]="descending ? 'lucideArrowDown' : 'lucideArrowUp'" />
            </button>
          }
        </div>
      </ng-template>

      <ng-template #_defaultRefreshing>
        <span class="tw:sr-only" role="status">{{ _labels.refreshing }}</span>
      </ng-template>
      <ng-template #_defaultLoading>
        <hlm-spinner class="tw:inline-flex" [attr.aria-label]="_labels.loading" />
      </ng-template>

      <ng-template #_tableView>
        <div data-slot="data-table-frame" class="tw:overflow-hidden tw:rounded-md tw:border tw:border-border">
          <div hlmTableContainer>
            <table hlmTable>
              @if (caption()) {
                <caption hlmTableCaption>
                  {{
                    caption()
                  }}
                </caption>
              }
              <thead hlmTHead>
                @for (headerGroup of _table.getHeaderGroups(); track headerGroup.id) {
                  <tr hlmTr>
                    @for (header of headerGroup.headers; track header.id) {
                      <th
                        hlmTh
                        [size]="size()"
                        [class]="_cellClass(header.column.columnDef.meta?.headerClass)"
                        [attr.colspan]="header.colSpan"
                        [attr.scope]="header.isPlaceholder ? null : header.subHeaders.length ? 'colgroup' : 'col'"
                        [attr.aria-sort]="_ariaSort(header)"
                      >
                        @if (!header.isPlaceholder) {
                          <div class="tw:flex tw:items-center tw:gap-1">
                            <ng-container
                              *flexRender="header.column.columnDef.header; props: header.getContext(); let headerText"
                            >
                              <div [innerHTML]="headerText"></div>
                            </ng-container>
                            @if (_showHeaderSortButton(header)) {
                              <button
                                hlmButton
                                variant="ghost"
                                size="sm"
                                [class]="_sortButtonClass()"
                                type="button"
                                [attr.aria-label]="_labels.sortByColumn(_columnLabel(header.column))"
                                (click)="_toggleHeaderSorting(header)"
                              >
                                @switch (header.column.getIsSorted()) {
                                  @case ('asc') {
                                    <ng-icon hlm size="sm" name="lucideArrowUp" />
                                  }
                                  @case ('desc') {
                                    <ng-icon hlm size="sm" name="lucideArrowDown" />
                                  }
                                  @default {
                                    <ng-icon hlm size="sm" name="lucideChevronsUpDown" />
                                  }
                                }
                              </button>
                            }
                          </div>
                        }
                      </th>
                    }
                  </tr>
                }
              </thead>
              <tbody hlmTBody [class]="_bodyClass()">
                @if (_showLoadingState()) {
                  <tr hlmTr>
                    <td hlmTd [attr.colspan]="_visibleColumnCount()" class="tw:h-24 tw:text-center">
                      <ng-container *ngTemplateOutlet="loadingTemplate() || _defaultLoading" />
                    </td>
                  </tr>
                } @else if (_table.getRowModel().rows.length === 0) {
                  <tr hlmTr>
                    <td hlmTd [attr.colspan]="_visibleColumnCount()" class="tw:h-24 tw:text-center">
                      {{ emptyMessage() }}
                    </td>
                  </tr>
                } @else {
                  @for (row of _table.getRowModel().rows; track row.id) {
                    <tr
                      hlmTr
                      [class]="rowClass()?.(row.original, 'table')"
                      [attr.data-state]="row.getIsSelected() ? 'selected' : null"
                      (click)="_onRowClick($event, row)"
                    >
                      @for (cell of row.getVisibleCells(); track cell.id) {
                        @let meta = cell.column.columnDef.meta;
                        @if (meta?.rowHeader) {
                          <th hlmTableCell scope="row" [size]="size()" [class]="_cellClass(meta?.cellClass)">
                            <ng-container *flexRender="cell.column.columnDef.cell; props: cell.getContext(); let value">
                              <ng-container
                                *ngTemplateOutlet="_renderedCell; context: { value, text: meta?.renderAsText }"
                              />
                            </ng-container>
                          </th>
                        } @else {
                          <td hlmTd [size]="size()" [class]="_cellClass(meta?.cellClass)">
                            <ng-container *flexRender="cell.column.columnDef.cell; props: cell.getContext(); let value">
                              <ng-container
                                *ngTemplateOutlet="_renderedCell; context: { value, text: meta?.renderAsText }"
                              />
                            </ng-container>
                          </td>
                        }
                      }
                    </tr>
                  }
                }
              </tbody>
            </table>
          </div>
        </div>
      </ng-template>

      <ng-template #_gridView>
        @if (_showLoadingState()) {
          <div
            class="tw:flex tw:h-64 tw:items-center tw:justify-center tw:rounded-lg tw:border tw:border-dashed tw:border-border"
          >
            <ng-container *ngTemplateOutlet="loadingTemplate() || _defaultLoading" />
          </div>
        } @else if (_table.getRowModel().rows.length === 0) {
          <div
            class="tw:text-muted-foreground tw:flex tw:h-64 tw:items-center tw:justify-center tw:rounded-lg tw:border tw:border-dashed tw:border-border"
          >
            {{ emptyMessage() }}
          </div>
        } @else {
          <div class="tw:grid tw:grid-cols-1 tw:gap-4 tw:md:grid-cols-2 tw:xl:grid-cols-3 tw:2xl:grid-cols-4">
            @for (row of _table.getRowModel().rows; track row.id) {
              <div
                hlmCard
                [class]="_cardClass(row.original)"
                [attr.data-state]="row.getIsSelected() ? 'selected' : null"
                (click)="_onRowClick($event, row)"
              >
                @if (_thumbnailCell(row); as thumbnail) {
                  <div [class]="_thumbnailClass(thumbnail.column.columnDef.meta?.cellClass)">
                    <ng-container
                      *flexRender="thumbnail.column.columnDef.cell; props: thumbnail.getContext(); let value"
                    >
                      <ng-container
                        *ngTemplateOutlet="
                          _renderedCell;
                          context: {
                            value,
                            text: thumbnail.column.columnDef.meta?.renderAsText,
                          }
                        "
                      />
                    </ng-container>
                  </div>
                }
                @if (_selectionCell(row); as selection) {
                  <div class="tw:absolute tw:top-4 tw:right-4">
                    <ng-container
                      *flexRender="selection.column.columnDef.cell; props: selection.getContext(); let value"
                    >
                      <div [innerHTML]="value"></div>
                    </ng-container>
                  </div>
                }
                <div hlmCardContent class="tw:space-y-3">
                  <dl class="tw:m-0 tw:space-y-3">
                    @for (cell of _contentCells(row); track cell.id) {
                      <div class="tw:flex tw:flex-col">
                        <dt
                          class="tw:text-[10px] tw:font-bold tw:tracking-wider tw:uppercase tw:text-muted-foreground/80"
                        >
                          {{ _columnLabel(cell.column) }}
                        </dt>
                        <dd [class]="_cardCellClass(cell.column.columnDef.meta?.cellClass)">
                          <ng-container *flexRender="cell.column.columnDef.cell; props: cell.getContext(); let value">
                            <ng-container
                              *ngTemplateOutlet="
                                _renderedCell;
                                context: {
                                  value,
                                  text: cell.column.columnDef.meta?.renderAsText,
                                }
                              "
                            />
                          </ng-container>
                        </dd>
                      </div>
                    }
                  </dl>
                </div>
              </div>
            }
          </div>
        }
      </ng-template>

      <ng-template #_renderedCell let-value="value" let-text="text">
        @if (text ?? renderAsText()) {
          <div>{{ value }}</div>
        } @else {
          <div [innerHTML]="value"></div>
        }
      </ng-template>

      @if (!hideFooter()) {
        <div
          class="tw:flex tw:flex-col tw:gap-2 tw:px-2 tw:py-4 tw:sm:flex-row tw:sm:items-center tw:sm:justify-between"
          [tanStackTable]="_table"
        >
          <div class="tw:text-muted-foreground tw:flex-1 tw:text-sm">{{ _statusText() }}</div>
          @if (!_unpaginated()) {
            <eg-data-table-pagination
              [showStatus]="false"
              [disabled]="paginationDisabled()"
              [showPageSize]="showPageSize()"
              [pageSizes]="pageSizes()"
              [navMode]="navMode()"
              [size]="size()"
              [hasPrevious]="_page()?.hasPrevious"
              [hasNext]="_page()?.hasNext"
            />
          }
        </div>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EgDataTable<TData extends RowData> implements OnInit, OnChanges {
  protected readonly _labels: EgDataTableLabels = injectEgDataTableLabels();

  /** Column definitions for table layout (required). */
  public readonly columns = input.required<ColumnDef<EgDataTableFeatures, TData>[]>();
  /** Column definitions for grid layout; falls back to `columns` when using the responsive layout. */
  public readonly gridColumns = input<ColumnDef<EgDataTableFeatures, TData>[]>();
  /** Client rows, or a server page slice when `manualPagination` is set (`null` while loading). */
  public readonly data = input<readonly TData[] | EgPaginatedResponse<TData> | EgUnknownTotalPage<TData> | null>([]);
  /** Reset table-owned state when the dataset changes. */
  public readonly resetKey = input<string | number>();
  /**
   * Pure stable identity callback, e.g. `(record) => record.id`. Return a unique
   * string per entity, independent of position, and keep the callback reference stable.
   * Selection survives refreshes only for IDs still in the supplied rows (after
   * `filterRows`); server selection is limited to the loaded slice. Without this
   * callback, IDs are positional and replacing the rows clears selection.
   * Changing the callback clears selection. Update data immutably.
   */
  public readonly getRowId = input<(row: TData) => string>();
  /** When true, `data` is a server page slice and the table uses TanStack `manualPagination`. Sorting and filtering are then display-only: the slice is shown as-is while `sortingChange` / `filterChange` (`columnFiltersChange`) notify the caller to refetch. */
  public readonly manualPagination = input<boolean>(false);
  /** Show all client rows and omit the pager. Server mode takes precedence. */
  public readonly paginate = input<boolean>(true);
  /** Disable the built-in pager's controls, independently of loading. */
  public readonly paginationDisabled = input<boolean>(false);
  /** TanStack feature registry. Defaults to filtering + visibility + pagination + selection + sorting. */
  public readonly features = input<EgDataTableFeatures>(defaultEgDataTableFeatures);
  public readonly isLoading = input<boolean>(false);
  /** Keep the visible rows mounted during a refresh. */
  public readonly keepRowsWhileLoading = input<boolean>(false);
  public readonly loadingTemplate = input<TemplateRef<unknown>>();
  public readonly refreshingTemplate = input<TemplateRef<unknown>>();
  public readonly emptyMessage = input<string>(this._labels.emptyMessage);
  public readonly caption = input<string>('');
  /** Render string cell results as text. A column's `meta.renderAsText` can override this. */
  public readonly renderAsText = input<boolean>(false);
  public readonly striped = input<boolean>(false);
  public readonly wrapCells = input<boolean>(false);
  /** Classes for a body row or a grid card. Use a stable, pure callback returning a clsx class value. */
  public readonly rowClass = input<(row: TData, layout: EgDataTableLayout) => ClassValue>();
  /** When true, a checkbox column is auto-prepended and `selectionChange` emits the selected rows. */
  public readonly enableSelection = input<boolean>(false);
  public readonly hideFooter = input<boolean>(false);
  /** Density of toolbar, table, and pagination chrome. Type scale is untouched. */
  public readonly size = input<HlmTableSize>('default');
  /** Presentation mode. Two-way bindable: `[(layout)]`. Grid requires `gridColumns`. */
  public readonly layout = model<EgDataTableLayout>('table');
  /** CSS media query for automatic grid layout. When set, it takes precedence over `layout`. */
  public readonly gridBreakpoint = input<string>();
  /** Show the table/grid toggle (only rendered when `gridColumns` is set). */
  public readonly showLayoutToggle = input<boolean>(true);
  /** Offer a sort-column selector and direction control in grid view. */
  public readonly showGridSort = input<boolean>(false);
  /** Replace the grid sort controls rendered by `showGridSort`. */
  public readonly gridSortTemplate = input<TemplateRef<EgDataTableGridSortContext>>();
  /** Show the toolbar's filter input. */
  public readonly showToolbar = input<boolean>(false);
  /** Column id the toolbar filter input writes to (e.g. `'email'`). Empty means client-side filtering is skipped and keystrokes only emit `filterChange` (server-side pattern). */
  public readonly filterColumnId = input<string>('');
  public readonly filterLabel = input<string>(this._labels.filterLabel);
  public readonly filterPlaceholder = input<string>(this._labels.filterPlaceholder);
  /** Show the View dropdown and enable column hiding, independently of `showToolbar`. */
  public readonly showColumnToggle = input<boolean>(false);
  /** Custom right-side toolbar content (e.g. action buttons) as a template. Renders the toolbar row even when `showToolbar` is false; built-ins stay on the left. */
  public readonly toolbarActions = input<TemplateRef<unknown> | undefined>(undefined);
  /** Default client-side page size. Changing it later resets the pager to the new size. */
  public readonly defaultPageSize = input<number>(10);
  /** Keep the page on client data refreshes, clamping to the last page. Sorting and filtering still reset to page 1. */
  public readonly preservePageOnDataChange = input<boolean>(false);
  /** Start at the first page when the user selects a different page size. */
  public readonly resetPageOnSizeChange = input<boolean>(false);
  /** Caller-provided frontend filter: receives all client rows, returns the kept rows. Runs before built-in filtering/sorting/pagination; ignored in server mode. Must be pure. */
  public readonly filterRows = input<((rows: readonly TData[]) => readonly TData[]) | null>(null);
  /** Default uncontrolled sorting, applied at creation and on a dataset reset. */
  public readonly initialSorting = input<SortingState>([]);
  /** Controlled sorting. When supplied, apply `sortingChange` to accept the proposed sort. */
  public readonly sorting = input<SortingState>();
  /** Default column filters, applied at creation and on a dataset reset. */
  public readonly initialColumnFilters = input<ColumnFiltersState>([]);
  /** Default column visibility, applied at creation and on a dataset reset. */
  public readonly initialColumnVisibility = input<ColumnVisibilityState>({});
  /** Seeds selection once for current rows: keys come from `getRowId`, or positional indices without it. Missing IDs are discarded. Later changes are ignored. */
  public readonly initialRowSelection = input<RowSelectionState>({});
  /** Show the rows-per-page selector in the footer pager. */
  public readonly showPageSize = input<boolean>(true);
  /** Page-size options for the footer selector. The current size is appended when absent. */
  public readonly pageSizes = input<readonly number[]>([10, 20, 30, 40, 50]);
  /** Footer navigation-button content: icons only, text labels only, or both. */
  public readonly navMode = input<EgPaginationNavMode>('icons');
  public readonly userClass = input<string>('', { alias: 'class' });

  /** Emits on init and when selected row identities/order or object references change. Includes rows hidden by built-in filters/client pagination, but never rows absent from `data`/`filterRows`. */
  public readonly selectionChange = output<readonly TData[]>();
  /** Legacy page-index output. With page retention, automatic adjustments emit only `paginationChange`. */
  public readonly pageChange = output<number>();
  public readonly pageSizeChange = output<number>();
  /** Emits both zero-based page index and page size once per pagination change. */
  public readonly paginationChange = output<EgDataTablePaginationChange>();
  /** Emits the row's data when a row (table) or card (grid) is clicked. Clicks from nested interactive elements (buttons, links, inputs, checkboxes, selects) are ignored. */
  public readonly rowClick = output<TData>();
  public readonly sortingChange = output<SortingState>();
  public readonly columnFiltersChange = output<ColumnFiltersState>();
  /** Emits the toolbar filter string whenever it changes. Empty when cleared or unset. */
  public readonly filterChange = output<string>();
  public readonly columnVisibilityChange = output<ColumnVisibilityState>();

  protected readonly _containerClass = computed(() => hlm('tw:space-y-2', this.userClass()));
  protected readonly _bodyClass = computed(() =>
    this.striped() ? 'tw:[&>tr:nth-child(even):not([data-state=selected]):not(:hover)]:bg-muted' : '',
  );
  protected readonly _columnLabel = columnLabel;
  protected readonly _gridSortLabelId = inject(_IdGenerator).getId('eg-data-table-grid-sort-');

  /** Inline TH sort-button footprint per density. Merged by `hlmButton` via the `class` binding. */
  protected readonly _sortButtonClass = computed(() =>
    hlm('tw:p-0', this.size() === 'sm' ? 'tw:h-5 tw:w-5' : this.size() === 'lg' ? 'tw:h-7 tw:w-7' : 'tw:h-6 tw:w-6'),
  );

  private readonly _localSorting = signal<SortingState>([]);
  private readonly _sorting = computed(() => this.sorting() ?? this._localSorting());
  private readonly _columnFilters = signal<ColumnFiltersState>([]);
  protected readonly _filterControl = new FormControl('', { nonNullable: true });
  private readonly _columnVisibility = signal<ColumnVisibilityState>({});
  private readonly _clientPageIndex = linkedSignal({ source: this.paginate, computation: () => 0 });
  // Linked so the bound `defaultPageSize` applies once inputs are set, while
  // pager-driven `set()` writes below are preserved until it changes again.
  private readonly _clientPageSize = linkedSignal<number>(() => this.defaultPageSize());
  private readonly _paginationDefaults = signal<
    { autoResetPageIndex: boolean | undefined; pageCount: number | undefined } | undefined
  >(undefined);
  private readonly _isServer = computed(() => this.manualPagination());
  protected readonly _unpaginated = computed(() => !this._isServer() && !this.paginate());
  private readonly _responsiveReady = signal(false);
  private readonly _gridQuery = computed(() => this.gridBreakpoint()?.trim() || '');
  private readonly _breakpointObserver = inject(BreakpointObserver);
  private readonly _compact = toSignal(
    toObservable(computed(() => (this._responsiveReady() ? this._gridQuery() : ''))).pipe(
      switchMap((query) =>
        query ? this._breakpointObserver.observe(query).pipe(map(({ matches }) => matches)) : of(false),
      ),
    ),
    { initialValue: false },
  );

  /** The server page slice when in server mode; `null` for client data, misuse shapes, or `null` while loading. */
  protected readonly _page = computed(() => {
    if (!this._isServer()) return null;
    const data = this.data();
    return data && 'items' in data ? data : null;
  });
  protected readonly _hasToolbarControls = computed(() => this.showToolbar() || this.showColumnToggle());

  private readonly _items = computed<readonly TData[]>(() => {
    const page = this._page();
    if (page) return page.items;
    const data = this.data();
    const rows = data && 'items' in data ? data.items : (data ?? []);
    const filter = this._isServer() ? null : this.filterRows();
    return filter ? filter(rows) : rows;
  });

  // TanStack uses data-reference changes to reset pagination. State/layout
  // updates must not look like a new data set (including selecting page rows).
  private readonly _tableItems = computed(() => {
    // A different identity function must also rebuild TanStack's cached rows.
    this.getRowId();
    return [...this._items()];
  });

  // Reconcile synchronously with the data source, before either TanStack or the
  // output can observe old positional keys against new records. An effect-based
  // reset would permit a transient wrong-entity selection.
  private readonly _rowSelection = linkedSignal<
    {
      items: readonly TData[];
      getRowId: ((row: TData) => string) | undefined;
      resetKey: string | number | undefined;
    },
    RowSelectionState
  >({
    source: () => ({ items: this._items(), getRowId: this.getRowId(), resetKey: this.resetKey() }),
    computation: (source, previous) => {
      if (
        !previous ||
        source.getRowId !== previous.source.getRowId ||
        !Object.is(source.resetKey, previous.source.resetKey)
      )
        return {};
      if (!source.getRowId && source.items !== previous.source.items) return {};
      return this._keepCurrentSelection(previous.value);
    },
  });

  private _keepCurrentSelection(selection: RowSelectionState): RowSelectionState {
    const getRowId = this.getRowId();
    return Object.fromEntries(
      this._items()
        .map((row, index) => (getRowId ? getRowId(row) : String(index)))
        .filter((id) => Object.hasOwn(selection, id) && selection[id])
        .map((id) => [id, true]),
    );
  }

  private readonly _serverPageCount = computed(() => {
    const paginated = this._page();
    if (!paginated) return 1;
    if (!('total' in paginated)) return -1;
    if (paginated.limit <= 0) return 1;
    return Math.max(1, Math.ceil(paginated.total / paginated.limit));
  });

  private readonly _serverPageIndex = computed(() => {
    const paginated = this._page();
    if (!paginated || paginated.limit <= 0) return 0;
    return 'total' in paginated ? Math.floor(paginated.offset / paginated.limit) : paginated.pageIndex;
  });

  private readonly _paginationState = computed<PaginationState>(() => {
    const paginated = this._page();
    if (paginated) return { pageIndex: this._serverPageIndex(), pageSize: paginated.limit };
    return { pageIndex: this._clientPageIndex(), pageSize: this._clientPageSize() };
  });

  private _setPagination(next: PaginationState, reason?: EgDataTablePaginationReason, notifyLegacy = true): void {
    const current = this._paginationState();
    const pageChanged = next.pageIndex !== current.pageIndex;
    const sizeChanged = next.pageSize !== current.pageSize;
    if (!pageChanged && !sizeChanged) return;

    if (!this._isServer()) {
      this._clientPageIndex.set(next.pageIndex);
      this._clientPageSize.set(next.pageSize);
    }
    this.paginationChange.emit({ ...next, reason: reason ?? (sizeChanged ? 'pageSize' : 'page') });
    if (!notifyLegacy) return;
    if (pageChanged) this.pageChange.emit(next.pageIndex);
    if (sizeChanged) this.pageSizeChange.emit(next.pageSize);
  }

  /** Reset to page 1 without changing page size, or request page 1 in server mode. */
  public resetPagination(): void {
    if (!this._unpaginated()) this._setPagination({ ...this._paginationState(), pageIndex: 0 }, 'reset');
  }

  private readonly _selectionHelper = computed(() => createColumnHelper<EgDataTableFeatures, TData>());

  private _withDisplayColumnDefaults(
    columns: readonly ColumnDef<EgDataTableFeatures, TData>[],
  ): ColumnDef<EgDataTableFeatures, TData>[] {
    return columns.map((column) => {
      if ('columns' in column && column.columns) {
        return { ...column, columns: this._withDisplayColumnDefaults(column.columns) };
      }
      if ('accessorFn' in column || 'accessorKey' in column || column.enableHiding !== undefined) return column;
      return { ...column, enableHiding: false };
    });
  }

  /** Caller columns + auto-injected selection column + layout filtering. */
  protected readonly _finalColumns = computed<ColumnDef<EgDataTableFeatures, TData>[]>(() => {
    const isGrid = this._effectiveLayout() === 'grid';
    const base = isGrid ? (this.gridColumns() ?? this.columns()) : this.columns();
    const visible = this._withDisplayColumnDefaults(
      isGrid ? base : base.filter((column) => column.meta?.hideInTable !== true),
    );
    if (!this.enableSelection()) return [...visible];
    const helper = this._selectionHelper();
    const selectionColumn = helper.display({
      id: 'select',
      header: () => EgTableHeadSelection,
      cell: () => EgTableRowSelection,
      enableSorting: false,
      enableHiding: false,
    });
    return [selectionColumn, ...visible];
  });

  protected readonly _table = injectTable(() => {
    const server = this._isServer();
    const paginationDefaults = this._paginationDefaults();
    return {
      features: this.features(),
      columns: this._finalColumns(),
      data: this._tableItems(),
      getRowId: this.getRowId(),
      // Hiding is only allowed when the View menu can bring columns back.
      // This drives `column.getCanHide()` for both `EgDataTableColumnHeader`
      // (Hide item) and `EgDataTableViewOptions` (toggle list).
      enableHiding: this.showColumnToggle(),
      manualPagination: server || this._unpaginated(),
      manualSorting: server,
      manualFiltering: server,
      ...(server
        ? { pageCount: this._serverPageCount() }
        : paginationDefaults
          ? { pageCount: paginationDefaults.pageCount }
          : {}),
      ...(paginationDefaults
        ? {
            autoResetPageIndex:
              this.preservePageOnDataChange() && !server ? false : paginationDefaults.autoResetPageIndex,
          }
        : {}),
      state: {
        sorting: this._sorting(),
        columnFilters: this._columnFilters(),
        columnVisibility: this._columnVisibility(),
        rowSelection: this._rowSelection(),
        pagination: this._paginationState(),
      },
      onSortingChange: (updater) => {
        const next = typeof updater === 'function' ? updater(this._sorting()) : updater;
        if (this.sorting() === undefined) this._localSorting.set(next);
        this.sortingChange.emit(next);
      },
      onColumnFiltersChange: (updater) => {
        const next = typeof updater === 'function' ? updater(this._columnFilters()) : updater;
        this._columnFilters.set(next);
        const text = this.filterColumnId() ? this._columnFilterText(next) : undefined;
        if (text !== undefined && text !== this._filterControl.value) {
          this._filterControl.setValue(text, { emitEvent: false });
        }
        this.columnFiltersChange.emit(next);
        if (text !== undefined) this.filterChange.emit(text);
      },
      onColumnVisibilityChange: (updater) => {
        const next = typeof updater === 'function' ? updater(this._columnVisibility()) : updater;
        this._columnVisibility.set(next);
        this.columnVisibilityChange.emit(next);
      },
      onRowSelectionChange: (updater) => {
        const next = typeof updater === 'function' ? updater(this._rowSelection()) : updater;
        this._rowSelection.set(next);
      },
      onPaginationChange: (updater) => {
        const current = this._paginationState();
        const next = typeof updater === 'function' ? updater(current) : updater;
        const reset = this.resetPageOnSizeChange() && next.pageSize !== current.pageSize;
        this._setPagination(reset ? { ...next, pageIndex: 0 } : next);
      },
    };
  });

  private _previousPageQuery?: {
    sorting: SortingState;
    filters: ColumnFiltersState;
    filterRows: ((rows: readonly TData[]) => readonly TData[]) | null;
  };
  private readonly _reconcilePage = effect(() => {
    if (!this.preservePageOnDataChange() || this._isServer() || this._unpaginated()) {
      this._previousPageQuery = undefined;
      return;
    }
    const sorting = this._sorting();
    const filters = this._columnFilters();
    const filterRows = this.filterRows();
    const previous = this._previousPageQuery;
    this._previousPageQuery = { sorting, filters, filterRows };
    const reset =
      previous && (previous.sorting !== sorting || previous.filters !== filters || previous.filterRows !== filterRows);
    const lastPageIndex = Math.max(0, this._table.getPageCount() - 1);

    untracked(() => {
      const state = this._paginationState();
      const pageIndex = reset ? 0 : Math.min(state.pageIndex, lastPageIndex);
      // This is reconciliation, not a request from the pager.
      this._setPagination({ ...state, pageIndex }, reset ? 'reset' : 'data', false);
    });
  });

  private readonly _selectedRows = computed(() => this._table.getSelectedRowModel().rows.map((row) => row.original), {
    equal: (a, b) => a.length === b.length && a.every((row, index) => row === b[index]),
  });

  private readonly _emitSelection = effect(() => {
    const selected = this._selectedRows();
    // Consumer handlers may read signals; those reads must not retrigger us.
    untracked(() => this.selectionChange.emit(selected));
  });

  /**
   * Seeds internal state from the `initial*` inputs. Runs in `ngOnInit` (after
   * first bindings, before first render) exactly once, so inline-literal
   * bindings (new references every change detection) cannot clobber user
   * interaction afterwards. Values are copied to avoid aliasing caller data.
   */
  public ngOnInit(): void {
    this._localSorting.set([...this.initialSorting()]);
    this._columnFilters.set([...this.initialColumnFilters()]);
    this._filterControl.setValue(this._columnFilterText(this._columnFilters()), { emitEvent: false });
    this._columnVisibility.set({ ...this.initialColumnVisibility() });
    this._rowSelection.set(this._keepCurrentSelection(this.initialRowSelection()));
    // Preserve feature-provided defaults when the table has no override.
    const { autoResetPageIndex, pageCount } = this._table.options;
    this._paginationDefaults.set({ autoResetPageIndex, pageCount: this._isServer() ? undefined : pageCount });
  }

  public ngOnChanges(changes: SimpleChanges): void {
    // Let ngOnInit seed the first dataset before handling later changes.
    if (!this._paginationDefaults()) return;
    const key = changes['resetKey'];
    if (!key || Object.is(key.previousValue, key.currentValue)) {
      if (changes['filterColumnId']) {
        this._filterControl.setValue(this._columnFilterText(this._columnFilters()), { emitEvent: false });
      }
      return;
    }

    const previousFilters = this._columnFilters();
    const previousText = this._filterControl.value;
    const filters = [...this.initialColumnFilters()];
    const filtersChanged =
      previousFilters.length !== filters.length ||
      previousFilters.some(
        (filter, index) => filter.id !== filters[index].id || !Object.is(filter.value, filters[index].value),
      );

    this._localSorting.set([...this.initialSorting()]);
    if (filtersChanged) this._columnFilters.set(filters);
    this._columnVisibility.set({ ...this.initialColumnVisibility() });
    this._clientPageIndex.set(0);
    this._clientPageSize.set(this.defaultPageSize());

    const text = this._columnFilterText(filters);
    this._filterControl.setValue(text, { emitEvent: false });
    if (filtersChanged) this.columnFiltersChange.emit(filters);
    if (previousText !== text) this.filterChange.emit(text);
  }

  constructor() {
    this._filterControl.valueChanges.pipe(takeUntilDestroyed()).subscribe((value) => this._onFilterInput(value));
    afterNextRender(() => this._responsiveReady.set(true));
  }

  protected readonly _hasGrid = computed(() => this.gridColumns() !== undefined);
  protected readonly _effectiveLayout = computed<EgDataTableLayout>(() => {
    if (this._gridQuery()) return this._compact() ? 'grid' : 'table';
    return this.layout() === 'grid' && this._hasGrid() ? 'grid' : 'table';
  });
  protected readonly _showLayoutToggle = computed(
    () => this.showLayoutToggle() && !this._gridQuery() && this._hasGrid(),
  );
  private readonly _gridSortableColumns = computed(() =>
    this._effectiveLayout() === 'grid' && this.showGridSort()
      ? this._table.getAllLeafColumns().filter((column) => column.getCanSort())
      : [],
  );
  protected readonly _gridSortOptions = computed(() =>
    this._gridSortableColumns().map((column) => ({ id: column.id, label: columnLabel(column) })),
  );
  protected readonly _gridSortColumn = computed(() =>
    this._gridSortableColumns().find((column) => column.id === this._sorting()[0]?.id),
  );
  protected readonly _gridSortLabel = (id: unknown): string =>
    this._gridSortOptions().find((option) => option.id === id)?.label ?? this._labels.sortBy;
  protected readonly _gridSortControl = createControlledSelect(
    () => this._gridSortColumn()?.id ?? null,
    (id) => {
      const column = this._gridSortableColumns().find((column) => column.id === id);
      column?.toggleSorting(false, false);
    },
  );
  protected readonly _showGridSorting = computed(() => this._gridSortOptions().length > 0);
  private readonly _setGridSorting = (sorting: SortingState): void => this._table.setSorting(sorting);
  protected readonly _gridSortContext = computed<EgDataTableGridSortContext>(() => ({
    options: this._gridSortOptions(),
    sorting: this._sorting(),
    setSorting: this._setGridSorting,
  }));

  protected readonly _showLoadingState = computed(
    () => this.isLoading() && (!this.keepRowsWhileLoading() || this._table.getRowModel().rows.length === 0),
  );

  protected readonly _visibleColumnCount = computed(() => {
    const count = this._table.getVisibleLeafColumns().length;
    return count > 0 ? count : 1;
  });

  protected readonly _statusText = computed(() => {
    const paginated = this._page();
    const table = this._table;
    const selected = table.getFilteredSelectedRowModel().rows.length;
    if (this.enableSelection() && selected > 0) {
      const total = paginated && 'total' in paginated ? paginated.total : table.getFilteredRowModel().rows.length;
      return this._labels.selectedRows(selected, total);
    }
    if (paginated && 'total' in paginated) {
      const from = paginated.items.length === 0 ? 0 : paginated.offset + 1;
      const to = paginated.items.length === 0 ? 0 : paginated.offset + paginated.items.length;
      return this._labels.rowRange(from, to, paginated.total);
    }
    const total = table.getFilteredRowModel().rows.length;
    return this._labels.rowCount(total, paginated !== null);
  });

  protected _onLayoutToggle(value: unknown): void {
    if (value === 'table' || value === 'grid') this.layout.set(value);
  }

  private _onFilterInput(value: string): void {
    const id = this.filterColumnId();
    const column = id ? this._table.getColumn(id) : undefined;
    if (!column) {
      this.filterChange.emit(value);
      return;
    }
    column.setFilterValue(value);
  }

  private _columnFilterText(filters: ColumnFiltersState): string {
    const id = this.filterColumnId();
    const value = id ? filters.find((filter) => filter.id === id)?.value : undefined;
    return typeof value === 'string' ? value : '';
  }

  /**
   * Row/card click handler. Ignores clicks originating from nested interactive
   * elements (selection checkboxes, action buttons, links, inputs) so those
   * controls keep working without also firing `rowClick`.
   */
  protected _onRowClick(event: MouseEvent, row: Row<EgDataTableFeatures, TData>): void {
    const target = event.target as Element | null;
    if (target instanceof Element && target.closest('button, a, input, select, textarea, [role="checkbox"]')) {
      return;
    }
    this.rowClick.emit(row.original);
  }

  /** Show the inline TH sort button only for sortable plain-string headers (component headers own their UI). */
  protected _showHeaderSortButton(header: Header<EgDataTableFeatures, TData, unknown>): boolean {
    return header.column.getCanSort() && typeof header.column.columnDef.header === 'string';
  }

  protected _toggleHeaderSorting(header: Header<EgDataTableFeatures, TData, unknown>): void {
    header.column.toggleSorting(header.column.getIsSorted() === 'asc');
  }

  protected _ariaSort(header: Header<EgDataTableFeatures, TData, unknown>): 'ascending' | 'descending' | null {
    // ARIA expects aria-sort on only one header; announce the primary sort.
    const first = this._sorting()[0];
    if (!first || header.isPlaceholder || first.id !== header.column.id) return null;
    return first.desc ? 'descending' : 'ascending';
  }

  protected _cellClass(userClass: ClassValue): string {
    return hlm(this.wrapCells() ? 'tw:whitespace-normal tw:wrap-anywhere tw:align-top' : '', userClass);
  }

  protected _cardCellClass(userClass: ClassValue): string {
    return hlm('tw:mt-0.5 tw:text-sm tw:leading-none tw:font-medium', this._cellClass(userClass));
  }

  protected _thumbnailClass(userClass: ClassValue): string {
    return hlm('tw:border-b tw:border-border tw:bg-muted/30', this._cellClass(userClass));
  }

  protected _cardClass(row: TData): string {
    return hlm(
      'tw:group tw:relative tw:transition-all tw:hover:shadow-md tw:data-[state=selected]:border-primary tw:data-[state=selected]:ring-1 tw:data-[state=selected]:ring-primary/20',
      this.rowClass()?.(row, 'grid'),
    );
  }

  protected _selectionCell(
    row: Row<EgDataTableFeatures, TData>,
  ): Cell<EgDataTableFeatures, TData, CellData> | undefined {
    return row.getVisibleCells().find((cell) => cell.column.id === 'select') as
      | Cell<EgDataTableFeatures, TData, CellData>
      | undefined;
  }

  protected _thumbnailCell(
    row: Row<EgDataTableFeatures, TData>,
  ): Cell<EgDataTableFeatures, TData, CellData> | undefined {
    return row.getVisibleCells().find((cell) => cell.column.columnDef.meta?.thumbnail === true) as
      | Cell<EgDataTableFeatures, TData, CellData>
      | undefined;
  }

  protected _contentCells(row: Row<EgDataTableFeatures, TData>): Cell<EgDataTableFeatures, TData, CellData>[] {
    return row
      .getVisibleCells()
      .filter((cell) => cell.column.id !== 'select' && cell.column.columnDef.meta?.thumbnail !== true) as Cell<
      EgDataTableFeatures,
      TData,
      CellData
    >[];
  }
}
