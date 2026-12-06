import type { EgColumnMeta } from './eg-data-table-features';

export function columnLabel(column: {
  readonly id: string;
  readonly columnDef: { readonly header?: unknown; readonly meta?: EgColumnMeta };
}): string {
  const { header, meta } = column.columnDef;
  return meta?.label ?? (typeof header === 'string' ? header : column.id.replace(/_/g, ' '));
}
