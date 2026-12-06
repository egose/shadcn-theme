import { OverlayContainer } from '@angular/cdk/overlay';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { configureLibraryTestBed, settleDom } from '../../../../test/setup';
import { EgFormSearchableMultiselect } from './form-searchable-multiselect';
import { provideEgFormSearchableMultiselectConfig } from './form-searchable-multiselect.token';
import { SelectOption } from '@egose/shadcn-theme-ng/searchable-multiselect';

async function openPicker(fixture: ComponentFixture<unknown>) {
  const host: HTMLElement = fixture.nativeElement;
  const trigger = host.querySelector<HTMLButtonElement>('button[hlmpopovertrigger]')!;
  trigger.click();
  await fixture.whenStable();
  await settleDom();

  const overlay = TestBed.inject(OverlayContainer).getContainerElement();
  const panel = overlay.querySelector<HTMLElement>(
    `[id="${trigger.getAttribute('aria-controls')}"] hlm-popover-content`,
  )!;
  const list = panel.querySelector('[role="checkbox"]')!.closest('label')!.parentElement!;
  return { overlay, panel, list };
}

function expectPanelSize(panel: HTMLElement, ...classes: string[]): void {
  const sizeClasses = Array.from(panel.classList).filter((name) => /^tw:(w|max-w|p)-/.test(name));
  expect(sizeClasses).toEqual(jasmine.arrayWithExactContents(classes));
}

function expectOptionsListClasses(list: HTMLElement, heightClass: string, ...extraClasses: string[]): void {
  expect(Array.from(list.classList)).toEqual(
    jasmine.arrayWithExactContents([
      heightClass,
      'tw:overflow-auto',
      'tw:flex',
      'tw:flex-col',
      'tw:gap-1',
      ...extraClasses,
    ]),
  );
}

@Component({
  imports: [ReactiveFormsModule, EgFormSearchableMultiselect],
  template: `<form [formGroup]="form">
    <eg-form-searchable-multiselect
      controlName="value"
      label="Tags"
      [id]="id()"
      [disabled]="disabled()"
      [class]="userClass()"
      error="Tags required"
      hint="Choose tags"
      [options]="options()"
      searchLabel="Find tags"
      searchPlaceholder="Filter tags…"
      emptyMessage="No tags found"
      [removeLabel]="removeLabel"
      [showSearch]="showSearch()"
      [showSelectedChips]="showSelectedChips()"
      required
    />
  </form>`,
})
class Host {
  readonly form = new FormGroup({
    value: new FormControl<string[]>([], { nonNullable: true, validators: Validators.required }),
  });
  readonly id = signal<string | undefined>('tags');
  readonly disabled = signal(false);
  readonly userClass = signal('');
  readonly showSearch = signal<boolean | undefined>(undefined);
  readonly showSelectedChips = signal<boolean | undefined>(undefined);
  readonly options = signal([{ value: 'angular', label: 'Angular' }]);
  readonly removeLabel = (option: SelectOption) => `Unassign ${option.label}`;
}

describe('EgFormSearchableMultiselect', () => {
  let fixture: ComponentFixture<Host>;
  beforeEach(async () => {
    configureLibraryTestBed();
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });
  afterEach(() => fixture.destroy());

  it('aligns explicit/generated trigger IDs, label, error, and hint', () => {
    const trigger = () => fixture.nativeElement.querySelector('button[hlmpopovertrigger]') as HTMLButtonElement;
    expect(trigger().id).toBe('tags');
    expect(fixture.nativeElement.querySelector('label').htmlFor).toBe('tags');
    fixture.componentInstance.form.controls.value.setValue(['angular']);
    fixture.componentInstance.form.controls.value.setValue([]);
    fixture.componentInstance.form.controls.value.markAsTouched();
    fixture.detectChanges();
    expect(trigger().getAttribute('aria-describedby')).toBe('tags-error');
    expect(fixture.nativeElement.querySelector('#tags-error').textContent).toContain('Tags required');
    fixture.componentInstance.form.controls.value.setValue(['angular']);
    fixture.detectChanges();
    expect(trigger().getAttribute('aria-describedby')).toBe('tags-hint');
    expect(fixture.nativeElement.querySelector('#tags-hint').textContent).toContain('Choose tags');
    fixture.componentInstance.id.set(undefined);
    fixture.detectChanges();
    expect(trigger().id).toMatch(/^eg-form-searchable-multiselect-.+-\d+$/);
    expect(fixture.nativeElement.querySelector('label').htmlFor).toBe(trigger().id);
  });

  it('honors wrapper and reactive-form disabled state', () => {
    const trigger = () => fixture.nativeElement.querySelector('button[hlmpopovertrigger]') as HTMLButtonElement;
    fixture.componentInstance.disabled.set(true);
    fixture.detectChanges();
    expect(trigger().disabled).toBeTrue();
    fixture.componentInstance.disabled.set(false);
    fixture.componentInstance.form.controls.value.disable();
    fixture.detectChanges();
    expect(trigger().disabled).toBeTrue();
  });

  it('forwards search copy and preserves async form assignments across filters, locks and reset', async () => {
    const host = fixture.componentInstance;
    const control = host.form.controls.value;
    host.options.set([]);
    control.setValue(['missing', 'angular']);
    await fixture.whenStable();
    const changes = jasmine.createSpy('valueChanges');
    control.valueChanges.subscribe(changes);
    (fixture.nativeElement.querySelector('button[hlmpopovertrigger]') as HTMLButtonElement).click();
    await fixture.whenStable();
    const overlay = TestBed.inject(OverlayContainer).getContainerElement();
    const search = overlay.querySelector<HTMLInputElement>('input[type="search"]')!;
    const searchFor = async (value: string) => {
      search.value = value;
      search.dispatchEvent(new Event('input', { bubbles: true }));
      await fixture.whenStable();
    };
    const options = () => Array.from(overlay.querySelectorAll<HTMLButtonElement>('[role="checkbox"]'));
    expect(search.labels![0].textContent).toContain('Find tags');
    expect(search.placeholder).toBe('Filter tags…');
    expect(overlay.querySelector('[role="status"]')!.textContent).toContain('No tags found');
    await searchFor('react');
    host.options.set([
      { value: 'angular', label: 'Angular' },
      { value: 'react', label: 'React' },
    ]);
    await fixture.whenStable();
    expect(options().length).toBe(1);
    expect(fixture.nativeElement.querySelector('button[aria-label="Unassign Angular"]')).not.toBeNull();
    expect(changes).not.toHaveBeenCalled();
    expect(control.untouched).toBeTrue();
    options()[0].click();
    await fixture.whenStable();
    expect(control.value).toEqual(['missing', 'angular', 'react']);
    expect(changes).toHaveBeenCalledOnceWith(['missing', 'angular', 'react']);
    expect(control.touched).toBeTrue();
    await searchFor('angular');
    expect(options()[0].getAttribute('aria-checked')).toBe('true');
    host.disabled.set(true);
    await fixture.whenStable();
    expect(search.disabled).toBeTrue();
    options()[0].click();
    await searchFor('no-match');
    expect(options().length).toBe(1);
    expect(changes).toHaveBeenCalledTimes(1);
    host.disabled.set(false);
    control.disable({ emitEvent: false });
    await fixture.whenStable();
    expect(search.disabled).toBeTrue();
    control.enable({ emitEvent: false });
    await fixture.whenStable();
    expect(search.disabled).toBeFalse();
    control.reset();
    await fixture.whenStable();
    expect(options()[0].getAttribute('aria-checked')).toBe('false');
    expect(control.value).toEqual([]);
    expect(control.untouched).toBeTrue();
    expect(changes.calls.allArgs()).toEqual([[['missing', 'angular', 'react']], [[]]]);
    await searchFor('');
    expect(options().length).toBe(2);
    expect(changes).toHaveBeenCalledTimes(2);
  });

  it('applies userClass to the host while keeping the full-width base', () => {
    const host = () => fixture.nativeElement.querySelector('eg-form-searchable-multiselect') as HTMLElement;
    expect(host().className).toContain('tw:w-full');
    fixture.componentInstance.userClass.set('tw:max-w-xs');
    fixture.detectChanges();
    expect(host().className).toContain('tw:w-full');
    expect(host().className).toContain('tw:max-w-xs');
  });

  it('keeps the default panel size and scrollable options layout when styling inputs are omitted', async () => {
    const { panel, list } = await openPicker(fixture);
    expectPanelSize(panel, 'tw:w-64', 'tw:p-2');
    expectOptionsListClasses(list, 'tw:max-h-60');
  });

  it('forwards per-instance show search and chips toggles to the underlying picker', async () => {
    const host = fixture.componentInstance;
    host.form.controls.value.setValue(['angular']);
    fixture.detectChanges();
    const chips = () =>
      fixture.nativeElement.querySelectorAll('eg-searchable-multiselect button:not([hlmpopovertrigger])').length;
    expect(chips()).toBe(1);
    host.showSelectedChips.set(false);
    host.showSearch.set(false);
    fixture.detectChanges();
    expect(chips()).withContext('chips hidden through the wrapper').toBe(0);
    (fixture.nativeElement.querySelector('button[hlmpopovertrigger]') as HTMLButtonElement).click();
    await fixture.whenStable();
    const overlay = TestBed.inject(OverlayContainer).getContainerElement();
    expect(overlay.querySelector('input[type="search"]')).withContext('search hidden through the wrapper').toBeNull();
    expect(overlay.querySelectorAll('[role="checkbox"]').length).toBe(1);
    host.showSelectedChips.set(true);
    host.showSearch.set(true);
    await fixture.whenStable();
    expect(overlay.querySelector('input[type="search"]')).not.toBeNull();
    expect(chips()).toBe(1);
  });

  it('keeps async assignments through relabeling and chip edits, then renders external writes and reset', async () => {
    const host = fixture.componentInstance;
    const control = host.form.controls.value;
    const values = Object.freeze(['missing', 'angular']) as unknown as string[];
    host.options.set([]);
    control.setValue(values);
    await fixture.whenStable();
    const changes = jasmine.createSpy('valueChanges');
    control.valueChanges.subscribe(changes);
    expect(fixture.nativeElement.textContent).toContain('2 selected');
    host.options.set([{ value: 'angular', label: 'Angular updated' }]);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Angular updated');
    expect(changes).not.toHaveBeenCalled();
    expect(control.untouched).toBeTrue();
    const chips = fixture.nativeElement.querySelectorAll('eg-searchable-multiselect button:not([hlmpopovertrigger])');
    (chips[1] as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(control.value).toEqual(['missing']);
    expect(control.touched).toBeTrue();
    expect(changes).toHaveBeenCalledOnceWith(['missing']);
    expect(values).toEqual(['missing', 'angular']);
    control.setValue(['angular']);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Angular updated');
    expect(fixture.nativeElement.textContent).not.toContain('missing');
    control.reset();
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('0 selected');
    expect(control.untouched).toBeTrue();
    expect(changes.calls.allArgs()).toEqual([[['missing']], [['angular']], [[]]]);
  });
});

@Component({
  imports: [ReactiveFormsModule, EgFormSearchableMultiselect],
  template: `<form [formGroup]="form">
    <eg-form-searchable-multiselect
      controlName="value"
      label="Tags"
      [labelClass]="labelClass()"
      [controlClass]="controlClass()"
      [panelClass]="panelClass()"
      [listClass]="listClass()"
      [showSearch]="showSearch()"
      [showSelectedChips]="showSelectedChips()"
      [options]="options"
    />
  </form>`,
})
class ConfigHost {
  readonly form = new FormGroup({ value: new FormControl<string[]>([]) });
  readonly labelClass = signal('');
  readonly controlClass = signal('');
  readonly panelClass = signal('');
  readonly listClass = signal('');
  readonly showSearch = signal<boolean | undefined>(undefined);
  readonly showSelectedChips = signal<boolean | undefined>(undefined);
  readonly options = [{ value: 'angular', label: 'Angular' }];
}

describe('EgFormSearchableMultiselect global config defaults', () => {
  let fixture: ComponentFixture<ConfigHost>;
  beforeEach(async () => {
    configureLibraryTestBed([
      provideEgFormSearchableMultiselectConfig({
        labelClass: 'tw:text-xs',
        controlClass: 'tw:text-xs',
        panelClass: 'tw:w-80 tw:p-3 tw:max-w-[calc(100vw-2rem)]',
        listClass: 'tw:max-h-72 tw:pr-2',
        showSearch: false,
        showSelectedChips: false,
      }),
    ]);
    await TestBed.configureTestingModule({ imports: [ConfigHost] }).compileComponents();
    fixture = TestBed.createComponent(ConfigHost);
    fixture.detectChanges();
  });
  afterEach(() => fixture.destroy());

  it('merges global config classes under per-instance classes', () => {
    const label = () => fixture.nativeElement.querySelector('label') as HTMLLabelElement;
    // controlClass binds EgSearchableMultiselect's `class` input alias and lands on its host.
    const control = () => fixture.nativeElement.querySelector('eg-searchable-multiselect') as HTMLElement;
    expect(label().className).toContain('tw:text-xs');
    expect(control().className).toContain('tw:text-xs');
    fixture.componentInstance.labelClass.set('tw:text-lg');
    fixture.componentInstance.controlClass.set('tw:text-lg');
    fixture.detectChanges();
    expect(label().className).toContain('tw:text-lg');
    expect(label().className).not.toContain('tw:text-xs');
    expect(control().className).toContain('tw:text-lg');
    expect(control().className).not.toContain('tw:text-xs');
  });

  it('merges and clears instance classes on the open picker without changing the form control', async () => {
    const host = fixture.componentInstance;
    const control = host.form.controls.value;
    control.setValue(['angular']);
    await fixture.whenStable();
    const changes = jasmine.createSpy('valueChanges');
    control.valueChanges.subscribe(changes);

    const { overlay, panel, list } = await openPicker(fixture);
    const viewportCap = 'tw:max-w-[calc(100vw-2rem)]';
    const configuredPanelSize = ['tw:w-80', 'tw:p-3', viewportCap];
    expectPanelSize(panel, ...configuredPanelSize);
    expectOptionsListClasses(list, 'tw:max-h-72', 'tw:pr-2');

    host.panelClass.set('tw:w-96 tw:p-6 form-picker-panel');
    host.listClass.set('tw:max-h-80 form-picker-list');
    await fixture.whenStable();
    await settleDom();
    expectPanelSize(panel, 'tw:w-96', 'tw:p-6', viewportCap);
    expectOptionsListClasses(list, 'tw:max-h-80', 'tw:pr-2', 'form-picker-list');
    expect(Array.from(overlay.querySelectorAll('.form-picker-panel, .form-picker-list'))).toEqual([panel, list]);
    expect(fixture.nativeElement.querySelector('.form-picker-panel, .form-picker-list')).toBeNull();

    host.panelClass.set('');
    await fixture.whenStable();
    await settleDom();
    expectPanelSize(panel, ...configuredPanelSize);
    expect(panel.classList).not.toContain('form-picker-panel');
    expectOptionsListClasses(list, 'tw:max-h-80', 'tw:pr-2', 'form-picker-list');

    host.listClass.set('');
    await fixture.whenStable();
    await settleDom();
    expectPanelSize(panel, ...configuredPanelSize);
    expectOptionsListClasses(list, 'tw:max-h-72', 'tw:pr-2');
    expect(overlay.contains(panel)).toBeTrue();
    expect(panel.contains(list)).toBeTrue();

    expect(list.querySelector('[role="checkbox"]')!.getAttribute('aria-checked')).toBe('true');
    expect(control.value).toEqual(['angular']);
    expect(control.untouched).toBeTrue();
    expect(control.pristine).toBeTrue();
    expect(changes).not.toHaveBeenCalled();
  });

  it('applies global visibility defaults while explicit per-instance values win', async () => {
    const host = fixture.componentInstance;
    const chips = () =>
      fixture.nativeElement.querySelectorAll('eg-searchable-multiselect button:not([hlmpopovertrigger])').length;
    host.form.controls.value.setValue(['angular']);
    fixture.detectChanges();
    expect(chips()).withContext('global config hides the chips row').toBe(0);
    (fixture.nativeElement.querySelector('button[hlmpopovertrigger]') as HTMLButtonElement).click();
    await fixture.whenStable();
    const overlay = TestBed.inject(OverlayContainer).getContainerElement();
    expect(overlay.querySelector('input[type="search"]'))
      .withContext('global config hides the search field')
      .toBeNull();
    host.showSearch.set(true);
    host.showSelectedChips.set(true);
    await fixture.whenStable();
    expect(overlay.querySelector('input[type="search"]')).withContext('per-instance value wins').not.toBeNull();
    expect(chips()).withContext('per-instance value wins').toBe(1);
  });
});
