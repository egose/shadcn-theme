import { effect } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl } from '@angular/forms';

/** Keep the select on the accepted value, including when the caller rejects or hasn't applied a proposal. */
export function createControlledSelect<T>(value: () => T | null, onSelect: (value: T) => void): FormControl<T | null> {
  const control = new FormControl<T | null>(null);
  const syncValue = () => {
    const current = value();
    if (!Object.is(control.value, current)) control.setValue(current, { emitEvent: false });
  };

  effect(syncValue);
  control.valueChanges.pipe(takeUntilDestroyed()).subscribe((requested) => {
    if (requested !== null && !Object.is(requested, value())) onSelect(requested);
    syncValue();
  });
  return control;
}
