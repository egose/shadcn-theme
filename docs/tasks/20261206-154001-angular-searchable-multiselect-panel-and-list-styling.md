# Configurable Angular Searchable Multiselect Panel and List Sizing

Created: 2026-12-06 15:40:01 MST

Status: completed

Kind: feature

Priority: P2 — long option labels are hard to scan in the default 16rem picker, and consumers need a global CSS override to resize it today.

## Objective and scope

Let consumers size a searchable multiselect's portaled panel and scrollable option list per instance, with optional application defaults for form wrappers. The existing `class` and `controlClass` inputs style the host elements; they do not reach the panel. This is an additive change to the `searchable-multiselect` and `form-searchable-multiselect` subpaths of both `@egose/shadcn-theme-ng` and `@egose/shadcn-theme-ng-tw`.

Use `panelClass` and include `listClass` in the same change. These two slots cover width, padding, responsive caps, and list height through the same styling mechanism, with little extra scope beyond width alone. Keep the current default sizes and trigger sizing. Changes to shared popover placement, React's multiselect, remote search, virtualization, and custom option rendering are outside this task.

## Feasibility

- The standalone template already has separate panel and list elements. The wrapper already merges global styling defaults with instance classes, and its existing subpath exports `EgFormSearchableMultiselectConfig` and its provider. No new dependency or package entry point is needed.
- [`HlmPopoverContent`](../../packages/angular/projects/popover/src/lib/hlm-popover-content.ts) supplies its own `tw:w-72` and `tw:p-4`. Verify precedence and reactive updates on the actual `hlm-popover-content` element inside the overlay. The portal directive's `class` input targets the CDK overlay pane, which is a different element.
- The existing focused suites passed before implementation (25 standalone and 8 wrapper tests). Isolated checks confirmed that the installed Tailwind tooling generates the example width and cap in both variants, that `hlm`'s merge dependency removes the conflicting width or max-height, and that the build rewriter handles the proposed `hlm` class literals. Rendered class precedence and viewport fit still need verification during implementation.

## Implementation

1. In [`EgSearchableMultiselect`](../../packages/angular/projects/searchable-multiselect/src/lib/searchable-multiselect.ts), add optional string inputs `panelClass` and `listClass`, both defaulting to `''`. Merge each with `hlm` after its existing classes and bind the results to the panel and scrollable option list respectively. Keep `tw:w-64 tw:p-2` on the panel and `tw:max-h-60 tw:overflow-auto tw:flex tw:flex-col tw:gap-1` on the list when there are no overrides. Keep the multiselect-specific defaults in the standalone component.
2. In [`EgFormSearchableMultiselect`](../../packages/angular/projects/form-searchable-multiselect/src/lib/form-searchable-multiselect.ts), expose the same inputs and forward the merged classes to the standalone control. Add optional `panelClass?: string` and `listClass?: string` to [`EgFormSearchableMultiselectConfig`](../../packages/angular/projects/form-searchable-multiselect/src/lib/form-searchable-multiselect.token.ts) for use with `provideEgFormSearchableMultiselectConfig`. For conflicting utilities, precedence is library defaults < wrapper config < instance input. Retain nonconflicting utilities from each layer; an empty instance input falls back to the configured classes and then the library defaults.
3. Update the [standalone README](../../packages/angular/projects/searchable-multiselect/README.md) and [wrapper README](../../packages/angular/projects/form-searchable-multiselect/README.md) API and theming sections, and add a short usage note to the [shipped Angular README](../../packages/angular/README.md). Replace the fixed-dimensions note with a viewport-aware example, such as `panelClass="w-[32rem] max-w-[calc(100vw-2rem)]"` and `listClass="max-h-80"`. Show a `provideEgFormSearchableMultiselectConfig` default and how one field overrides it. Explain that defaults are unchanged and that consumers use unprefixed utilities with the plain package and add `tw:` to each utility with the `-tw` package.

## Acceptance criteria

1. With no inputs or config, the panel retains its current width, padding, and appearance, and the options list retains its current maximum height, scrolling, and layout.
2. With overrides, the actual portaled panel contains the requested width and padding utilities in place of conflicting multiselect and popover defaults. The list supports overriding `max-h-60` while retaining scrolling and other nonconflicting classes. The host, trigger, and unrelated popovers do not pick up either class input. The public API needs no global selector, `:has()`, or `!important`.
3. Updating either input while the picker is open removes stale utilities and applies the new classes; clearing restores the applicable config or library defaults. Rendered wrapper tests cover provider defaults, per-instance conflicts, and retention of nonconflicting classes from config.
4. In a Tailwind-enabled browser, the documented capped-width example widens the panel for long labels on desktop and stays within the viewport at a narrow width. Check the rendered panel bounds with the existing anchored placement; checking class names alone does not establish viewport fit.
5. Search, no-results feedback, selection, chip removal, disabled behavior, focus and Escape-to-close, and standalone/CVA value ownership continue to pass their existing tests. Styling changes do not emit selection changes or touch the control.
6. Both published variants have the same behavior with their respective class prefixes. Their generated declaration files expose both component inputs and the optional config fields through the existing public subpaths.

## Verification

- Add rendered regressions to the existing standalone and wrapper specs. Open the pickers and assert against the panel and list in `OverlayContainer`, including defaults, conflicting utilities, live updates, clearing, and per-instance isolation. Run `pnpm --dir packages/angular test:library searchable-multiselect form-searchable-multiselect` and the shared Angular package checks in [CI](../../.github/workflows/test.yml).
- Run `pnpm --dir packages/angular prepare:release --version 0.0.0-multiselect-sizing.0` and `pnpm --dir packages/angular verify:consumers --release-dir release`. Inspect both staged artifacts' export maps and declarations. Exercise the example in Tailwind-enabled consumers of both variants to verify the effective width, cap, and scrolling.

## Implementation evidence

- Three subagents worked in order: standalone control and tests, form wrapper and tests, then consumer documentation. The standalone panel registers its reactive classes with the same class manager as `HlmPopoverContent`, so the overrides and restored defaults merge correctly while the overlay is open. The wrapper merges provider classes under the instance inputs and forwards the results to the standalone control.
- `pnpm --dir packages/angular test:library searchable-multiselect form-searchable-multiselect`: **28 standalone + 10 wrapper tests passed**. The added cases cover the default DOM, conflicting utilities, live changes and clearing, isolation from the host, trigger and other popovers, and unchanged selected values and form notification state.
- `pnpm --dir packages/angular test:libraries`: **564 browser tests passed across 33 suites**, plus **2 source-export checks**.
- The Angular build pipeline, dependency contract, example boundary, public API, package validator, and variant suites passed **38 checks**. The standard example production build prerendered **95 routes**. Focused Prettier and `git diff --check` passed.
- The standard example `test:ci` run passed **609 of 610** specs. The team-management stable-ID sorting spec expects `button[aria-label="Sort by name"]`, which is absent. Running `team-management-interleavings.spec.ts` alone on the unchanged `HEAD` reproduced the same failure (**59 passed, 1 failed**).
- `prepare:release --version 0.0.0-multiselect-sizing.0`, staged package validation, and `verify:consumers --release-dir release` passed in an isolated verification workspace. Both variants built **87 projects** and packed **351 files** each. The existing subpath exports resolve to declarations with both inputs and the wrapper config fields.
- Chrome checks against both fresh tarball installs measured a **256px** default panel with a **240px** scrollable list cap, matching the installed baseline. The documented override measured **512px** at a 1024px viewport and stayed within the 320px viewport at **288px**, with the list capped at **320px** and still scrolling. The wrapper field retained the provider's padding while overriding width and list height.
