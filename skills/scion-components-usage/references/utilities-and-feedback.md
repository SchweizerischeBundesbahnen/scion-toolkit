# Utilities & Feedback Reference (`throbber`, `dimension`, `common`)

---

## `@scion/components/throbber`

Exports: `SciThrobberComponent`.

### `SciThrobberComponent` (`<sci-throbber>`)

Animated loading indicator with 4 visual styles.

| Member | Kind | Type | Default |
|---|---|---|---|
| `type` | input | `'ellipsis' \| 'ripple' \| 'roller' \| 'spinner'` | `'spinner'` |

```html
<sci-throbber type="roller"/>
```

CSS variables:
- `--sci-throbber-color` (default `var(--sci-color-gray-300)`)
- `--sci-throbber-size` (default `50px`)
- `--sci-throbber-duration` (default `1.25s`)

---

## `@scion/components/dimension`

Exports: `SciDimensionDirective`, `dimension`, `boundingClientRect`, `SciDimension`.

```ts
interface SciDimension {
  offsetWidth: number;
  offsetHeight: number;
  clientWidth: number;
  clientHeight: number;
  element: HTMLElement;
}
```

### `SciDimensionDirective` (`[sciDimension]`)

Observes host element size via `ResizeObserver` (scheduled on `requestAnimationFrame`).

| Member | Kind | Type | Default |
|---|---|---|---|
| `emitOutsideAngular` | input | `boolean` | `false` |
| `sciDimensionChange` | output | `SciDimension` | — |

```html
<div sciDimension [emitOutsideAngular]="true" (sciDimensionChange)="onResize($event)"></div>
```

### `dimension()` Signal

Reactive signal observing element size via `ResizeObserver`. Must be called in an injection context (or pass `{injector}`) and outside a reactive context. Accepts an `HTMLElement`, `ElementRef<HTMLElement>`, or a `Signal` (e.g., `viewChild`).

```ts
import {Component, effect, ElementRef, inject, viewChild} from '@angular/core';
import {dimension} from '@scion/components/dimension';

@Component({/* ... */})
export class PanelComponent {
  private readonly hostSize = dimension(inject(ElementRef<HTMLElement>));
  private readonly contentEl = viewChild<ElementRef<HTMLElement>>('content');
  private readonly contentSize = dimension(this.contentEl);

  constructor() {
    effect(() => console.log(this.hostSize().clientWidth, this.contentSize()?.clientHeight));
  }
}
```

### `boundingClientRect()` Signal

Reactive signal returning `Signal<DOMRect>` (or `Signal<DOMRect | undefined>` for optional signal inputs) using `IntersectionObserver` + `ResizeObserver`. Same injection/non-reactive context rules as `dimension()`.

> **Note:** For size-only tracking, prefer `dimension()`. `boundingClientRect()` ensures the target element and `<html>` have `position: relative` or `absolute` (sets `relative` if static).

---

## `@scion/components/common`

Shared directives, signal utilities, descriptors, locale token, and storage provider.

### `SciComponentOutletDirective` (`ng-template[sciComponentOutlet]`)

Renders a dynamic component from a `SciComponentDescriptor` with Angular `Binding[]` (`inputBinding`, `outputBinding`, `twoWayBinding`), directives, injector, providers, CSS classes, and HTML attributes.

```html
<ng-container *sciComponentOutlet="descriptor"/>
```
```ts
import {inputBinding, signal} from '@angular/core';
import {SciComponentDescriptor, SciComponentOutletDirective} from '@scion/components/common';

protected readonly descriptor: SciComponentDescriptor = {
  component: FilterComponent,
  bindings: [inputBinding('placeholder', signal('Filter items...'))],
  cssClass: ['compact'],
  attributes: {'data-role': 'filter'},
};
```

`SciComponentDescriptor` properties:
- `component: ComponentType<unknown>` (required)
- `bindings?: Binding[]`
- `directives?: Array<Type<unknown> | {type: Type<unknown>; bindings: Binding[]}>`
- `injector?: Injector`
- `providers?: Provider[]`
- `cssClass?: MaybeSignal<string | string[]>`
- `attributes?: MaybeSignal<{[name: string]: string | undefined}>`

`SciTemplateDescriptor`: `{template: MaybeSignal<TemplateRef<unknown>>; context?: {[key: string]: MaybeSignal<unknown>}}`.

### `SciTooltipOnOverflowDirective` (`[sciTooltipOnOverflow]`)

Sets the native `title` attribute to the element's text content (or `<input>` value) on `mouseenter` only when text overflows horizontally or vertically.

| Input / DI Token | Type | Description |
|---|---|---|
| `sciTooltipOnOverflowSourceElement` / `TOOLTIP_ON_OVERFLOW_DIRECTIVE_SOURCE_ELEMENT` | `Element \| ElementRef<Element>` | Custom element to measure/read text from (defaults to host). |
| `sciTooltipOnOverflowAdditionalText` / `TOOLTIP_ON_OVERFLOW_DIRECTIVE_ADDITIONAL_TEXT` | `string` | Extra text always shown in tooltip, appended on a new line if overflowing. |

```html
<div class="truncate" sciTooltipOnOverflow [sciTooltipOnOverflowAdditionalText]="'Ctrl+Click to open'">
  Very long text that may overflow
</div>
```

### Signal Utilities & Tokens

- `MaybeSignal<T>` — Type alias `T | Signal<T>`.
- `coerceSignal(value, options?)` — Returns `value` if already a signal, wraps non-signals in `signal(value)`. Returns `undefined` for `undefined` unless `{coerceUndefined: true}`.
- `toLazyObservable(signal, options?)` — Like `toObservable()`, but creates the internal `effect` lazily on subscription (cleaned up on unsubscribe) and emits the initial value synchronously.
- `SCI_LOCALE` — `InjectionToken<WritableSignal<string>>` initialized from `LOCALE_ID`; controls date/number formatting in SCION components.
- `provideComponentsStorage(storageClass)` — Returns `EnvironmentProviders` (register in `ApplicationConfig.providers` or route `providers`) for a custom persistent storage service (`load(name: \`scion.components:${string}\`)` and `store(name: \`scion.components:${string}\`, value: string)`) replacing `localStorage`.
