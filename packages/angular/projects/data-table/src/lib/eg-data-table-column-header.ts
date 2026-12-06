import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { HlmButton } from '@egose/shadcn-theme-ng/button';
import { HlmDropdownMenuImports } from '@egose/shadcn-theme-ng/dropdown-menu';
import { HlmIcon } from '@egose/shadcn-theme-ng/icon';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideArrowDown, lucideArrowUp, lucideChevronsUpDown, lucideEyeOff } from '@ng-icons/lucide';
import type { SortDirection } from '@tanstack/angular-table';
import { hlm } from '@egose/shadcn-theme-ng/utils';
import type { HlmTableSize } from '@egose/shadcn-theme-ng/table';
import { injectEgDataTableLabels, type EgDataTableLabels } from './eg-data-table-labels';

/**
 * Minimal column surface `EgDataTableColumnHeader` needs.
 *
 * A real TanStack `Column` always satisfies this (its methods only use
 * primitive params/returns), while the structural type keeps this component
 * generic over any `TData`/`TValue` without variance friction when wiring
 * `flexRenderComponent(..., { inputs: { column, title } })`.
 */
export interface EgSortableColumn {
  readonly id: string;
  getCanSort(): boolean;
  getIsSorted(): false | SortDirection;
  toggleSorting(desc?: boolean): void;
  toggleVisibility(value?: boolean): void;
  /** Whether the column can be hidden (`columnDef.enableHiding` and table `enableHiding`). Optional for back-compat mocks — absent means hideable. */
  getCanHide?(): boolean;
}

/**
 * Sortable + hideable column header.
 *
 * Render via `flexRenderComponent(EgDataTableColumnHeader, { inputs: { column, title } })`
 * so the extra `title` input flows alongside the flex-render `column` context.
 * Non-sortable columns render a plain label. The `Hide` menu item only renders
 * when `column.getCanHide()` is true — `EgDataTable` ties table-level
 * `enableHiding` to its `showColumnToggle` input so there is always a way back
 * via the View menu, and per-column `enableHiding: false` further disables it.
 */
@Component({
  selector: 'eg-data-table-column-header',
  imports: [HlmButton, HlmDropdownMenuImports, NgIcon, HlmIcon],
  providers: [provideIcons({ lucideArrowDown, lucideArrowUp, lucideChevronsUpDown, lucideEyeOff })],
  template: `
    @if (column().getCanSort()) {
      <div class="tw:flex tw:items-center tw:gap-2">
        <button
          hlmButton
          variant="ghost"
          size="sm"
          [class]="_buttonClass()"
          type="button"
          [hlmDropdownMenuTrigger]="_menu"
        >
          <span>{{ title() }}</span>
          @switch (_sorted()) {
            @case ('desc') {
              <ng-icon hlm size="sm" name="lucideArrowDown" />
            }
            @case ('asc') {
              <ng-icon hlm size="sm" name="lucideArrowUp" />
            }
            @default {
              <ng-icon hlm size="sm" name="lucideChevronsUpDown" />
            }
          }
        </button>
        <ng-template #_menu>
          <div hlmDropdownMenu>
            <button hlmDropdownMenuItem type="button" (click)="column().toggleSorting(false)">
              <ng-icon hlm size="sm" name="lucideArrowUp" />
              {{ _labels.ascending }}
            </button>
            <button hlmDropdownMenuItem type="button" (click)="column().toggleSorting(true)">
              <ng-icon hlm size="sm" name="lucideArrowDown" />
              {{ _labels.descending }}
            </button>
            @if (_canHide()) {
              <div hlmDropdownMenuSeparator></div>
              <button hlmDropdownMenuItem type="button" (click)="column().toggleVisibility(false)">
                <ng-icon hlm size="sm" name="lucideEyeOff" />
                {{ _labels.hideColumn }}
              </button>
            }
          </div>
        </ng-template>
      </div>
    } @else {
      <div>{{ title() }}</div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EgDataTableColumnHeader {
  public readonly column = input.required<EgSortableColumn>();
  public readonly title = input.required<string>();
  /** Density of the trigger button. */
  public readonly size = input<HlmTableSize>('default');

  protected readonly _labels: EgDataTableLabels = injectEgDataTableLabels();
  protected readonly _sorted = computed(() => this.column().getIsSorted());

  /** Hideable only when TanStack allows it (table + column `enableHiding`). Absent `getCanHide` (legacy mocks) means hideable. */
  protected readonly _canHide = computed(() => this.column().getCanHide?.() ?? true);

  /** Height per density. Merged by `hlmButton`. */
  protected readonly _buttonClass = computed(() =>
    hlm('tw:-ml-3', this.size() === 'sm' ? 'tw:h-7' : this.size() === 'lg' ? 'tw:h-9' : 'tw:h-8'),
  );
}
