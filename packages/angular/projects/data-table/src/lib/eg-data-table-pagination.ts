import { _IdGenerator } from '@angular/cdk/a11y';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { HlmButton } from '@egose/shadcn-theme-ng/button';
import { HlmIcon } from '@egose/shadcn-theme-ng/icon';
import { HlmSelectImports } from '@egose/shadcn-theme-ng/select';
import { injectTableContext } from '@tanstack/angular-table';
import { hlm } from '@egose/shadcn-theme-ng/utils';
import type { HlmTableSize } from '@egose/shadcn-theme-ng/table';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideChevronLeft, lucideChevronRight, lucideChevronsLeft, lucideChevronsRight } from '@ng-icons/lucide';
import { injectEgDataTableLabels, type EgDataTableLabels } from './eg-data-table-labels';
import { createControlledSelect } from './eg-data-table-select-control';

/** Pager navigation-button content: icons only, text labels only, or both. */
export type EgPaginationNavMode = 'icons' | 'text' | 'both';

/**
 * Standalone pagination controls with an optional rows-per-page selector.
 *
 * Reads the table from the nearest `[tanStackTable]` directive, so no table
 * input or generics are needed and the same component works with any table.
 * Wrap the usage site: `<div [tanStackTable]="table"><eg-data-table-pagination /></div>`.
 * With TanStack's `pageCount: -1` (unknown total), the pager shows only Previous/Next
 * and the current page number. Bind `hasNext` and `hasPrevious` to API limits when available.
 *
 * Page-size changes flow through `table.setPageSize()`: client-side tables
 * re-paginate immediately, while server-driven (`manualPagination`) tables
 * surface the change via their `onPaginationChange` handler (e.g. the
 * `pageSizeChange` output of `EgDataTable`) so the caller can refetch.
 */
@Component({
  selector: 'eg-data-table-pagination',
  imports: [HlmButton, HlmIcon, HlmSelectImports, NgIcon, ReactiveFormsModule],
  providers: [provideIcons({ lucideChevronLeft, lucideChevronRight, lucideChevronsLeft, lucideChevronsRight })],
  template: `
    <div class="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2 tw:px-2">
      @if (showStatus()) {
        <div class="tw:text-muted-foreground tw:flex-1 {{ _metaTextClass() }}">{{ _statusText() }}</div>
      }
      <div class="tw:flex tw:flex-wrap tw:items-center tw:gap-x-6 tw:gap-y-2 tw:lg:gap-x-8">
        @if (showPageSize()) {
          <div class="tw:flex tw:items-center tw:gap-2">
            <span [id]="_pageSizeLabelId" class="tw:font-medium {{ _metaTextClass() }}">{{ _labels.rowsPerPage }}</span>
            <!-- Also close an open overlay on disable. Null lets the select own its open state. -->
            <div
              hlmSelect
              class="tw:inline-flex"
              [formControl]="_pageSizeControl"
              [state]="disabled() ? 'closed' : null"
            >
              <hlm-select-trigger
                class="tw:w-[70px]"
                [size]="size() === 'sm' ? 'sm' : 'default'"
                [aria-labelledby]="_pageSizeLabelId"
              >
                <hlm-select-value />
              </hlm-select-trigger>
              <hlm-select-content *hlmSelectPortal>
                @for (size of _pageSizeOptions(); track size) {
                  <hlm-select-item [value]="size" [disabled]="disabled()">{{ size }}</hlm-select-item>
                }
              </hlm-select-content>
            </div>
          </div>
        }
        @if (_showPager()) {
          <div
            class="tw:flex tw:min-w-[100px] tw:items-center tw:justify-center tw:font-medium {{ _metaTextClass() }}"
            aria-live="polite"
          >
            {{ _pageLabel() }}
          </div>
          <div class="tw:flex tw:items-center tw:gap-2">
            @if (!_unknownTotal()) {
              <button
                hlmButton
                variant="secondary"
                appearance="outline"
                size="sm"
                [class]="_edgeNavButtonClass()"
                type="button"
                [disabled]="!_canPrevious()"
                (click)="_navigate('firstPage')"
                [attr.aria-label]="_labels.goToFirstPage"
              >
                @if (navMode() !== 'text') {
                  <ng-icon hlm size="sm" name="lucideChevronsLeft" />
                }
                @if (navMode() !== 'icons') {
                  <span>{{ _labels.firstPage }}</span>
                }
              </button>
            }
            <button
              hlmButton
              variant="secondary"
              appearance="outline"
              size="sm"
              [class]="_navButtonClass()"
              type="button"
              [disabled]="!_canPrevious()"
              (click)="_navigate('previousPage')"
              [attr.aria-label]="_labels.goToPreviousPage"
            >
              @if (navMode() !== 'text') {
                <ng-icon hlm size="sm" name="lucideChevronLeft" />
              }
              @if (navMode() !== 'icons') {
                <span>{{ _labels.previousPage }}</span>
              }
            </button>
            <button
              hlmButton
              variant="secondary"
              appearance="outline"
              size="sm"
              [class]="_navButtonClass()"
              type="button"
              [disabled]="!_canNext()"
              (click)="_navigate('nextPage')"
              [attr.aria-label]="_labels.goToNextPage"
            >
              @if (navMode() !== 'icons') {
                <span>{{ _labels.nextPage }}</span>
              }
              @if (navMode() !== 'text') {
                <ng-icon hlm size="sm" name="lucideChevronRight" />
              }
            </button>
            @if (!_unknownTotal()) {
              <button
                hlmButton
                variant="secondary"
                appearance="outline"
                size="sm"
                [class]="_edgeNavButtonClass()"
                type="button"
                [disabled]="!_canNext()"
                (click)="_navigate('lastPage')"
                [attr.aria-label]="_labels.goToLastPage"
              >
                @if (navMode() !== 'icons') {
                  <span>{{ _labels.lastPage }}</span>
                }
                @if (navMode() !== 'text') {
                  <ng-icon hlm size="sm" name="lucideChevronsRight" />
                }
              </button>
            }
          </div>
        }
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EgDataTablePagination {
  /** Show the `selected of total` status text. Set false when the host renders its own status. */
  public readonly showStatus = input<boolean>(true);
  /** Show the rows-per-page selector. */
  public readonly showPageSize = input<boolean>(true);
  /** Page-size options. The table's current size is appended when absent. */
  public readonly pageSizes = input<readonly number[]>([10, 20, 30, 40, 50]);
  /** Navigation-button content: icons only, text labels only, or both. */
  public readonly navMode = input<EgPaginationNavMode>('icons');
  /** Density of buttons, trigger, and meta texts. Type scale of buttons is untouched. */
  public readonly size = input<HlmTableSize>('default');
  /** Disable navigation and the page-size selector while leaving the pager visible. */
  public readonly disabled = input<boolean>(false);
  /** Optional server-side navigation limits. */
  public readonly hasPrevious = input<boolean>();
  public readonly hasNext = input<boolean>();

  protected readonly _labels: EgDataTableLabels = injectEgDataTableLabels();
  protected readonly _pageSizeLabelId = inject(_IdGenerator).getId('eg-data-table-page-size-');
  protected readonly _table = injectTableContext();

  protected readonly _pageCount = computed(() => this._table().getPageCount());
  // `atoms` are signal-backed, so the pager stays in sync with the table.
  protected readonly _pageIndex = computed(() => this._table().atoms.pagination.get().pageIndex);
  protected readonly _pageSize = computed(() => this._table().atoms.pagination.get().pageSize);
  protected readonly _pageSizeControl = createControlledSelect(this._pageSize, (size) => {
    if (!this.disabled()) this._table().setPageSize(size);
  });
  protected readonly _unknownTotal = computed(() => this._pageCount() === -1);
  protected readonly _canPrevious = computed(
    () => !this.disabled() && this.hasPrevious() !== false && this._table().getCanPreviousPage(),
  );
  protected readonly _canNext = computed(
    () => !this.disabled() && this.hasNext() !== false && this._table().getCanNextPage(),
  );
  protected readonly _showPager = computed(() => this._unknownTotal() || this._pageCount() > 1);
  protected readonly _pageLabel = computed(() =>
    this._labels.pageStatus(this._pageIndex() + 1, this._unknownTotal() ? undefined : this._pageCount()),
  );

  /** Icon-only buttons stay square; labeled buttons size to their text. Merged by `hlmButton` via the `class` binding. */
  protected readonly _navButtonClass = computed(() =>
    hlm(
      this.size() === 'sm' ? 'tw:h-7 tw:p-0' : this.size() === 'lg' ? 'tw:h-9 tw:p-0' : 'tw:h-8 tw:p-0',
      this.navMode() === 'icons'
        ? this.size() === 'sm'
          ? 'tw:w-7'
          : this.size() === 'lg'
            ? 'tw:w-9'
            : 'tw:w-8'
        : 'tw:gap-1 tw:px-2',
    ),
  );
  /** First/last buttons stay desktop-only. */
  protected readonly _edgeNavButtonClass = computed(() => hlm('tw:hidden tw:lg:flex', this._navButtonClass()));

  /** Meta-text size per density (status, page indicator, rows-per-page label). */
  protected readonly _metaTextClass = computed(() =>
    this.size() === 'sm' ? 'tw:text-xs' : this.size() === 'lg' ? 'tw:text-base' : 'tw:text-sm',
  );

  protected readonly _pageSizeOptions = computed(() => {
    const sizes = this.pageSizes();
    const current = this._pageSize();
    if (sizes.includes(current)) return sizes;
    return [...sizes, current].sort((left, right) => left - right);
  });

  protected readonly _statusText = computed(() => {
    const table = this._table();
    const selected = table.getFilteredSelectedRowModel().rows.length;
    const total = table.getFilteredRowModel().rows.length;
    if (selected > 0) return this._labels.selectedRows(selected, total);
    return this._labels.rowCount(total, false);
  });

  constructor() {
    effect(() => {
      if (this.disabled()) this._pageSizeControl.disable({ emitEvent: false });
      else this._pageSizeControl.enable({ emitEvent: false });
    });
  }

  protected _navigate(action: 'firstPage' | 'previousPage' | 'nextPage' | 'lastPage'): void {
    const canNavigate = action === 'firstPage' || action === 'previousPage' ? this._canPrevious() : this._canNext();
    if (canNavigate) this._table()[action]();
  }
}
