# Layout & Scrolling Reference (`viewport`, `sashbox`, `splitter`)

---

## `@scion/components/viewport`

Exports: `SciViewportComponent`, `ScrollbarStyle`, `SciScrollbarComponent`, `SciScrollableDirective`.

### `SciViewportComponent` (`<sci-viewport>`)

Shadow DOM viewport that renders slotted `<ng-content>` in a single-column CSS grid and displays overlay scrollbars when content overflows (uses OS native overlay scrollbars when already on-top, e.g., macOS; otherwise shifts native scrollbars out of view while preserving native touch/drag scrolling).

| Member | Kind | Type | Default / Notes |
|---|---|---|---|
| `scrollbarStyle` | input | `'native' \| 'on-top' \| 'hidden'` | `'on-top'` |
| `scroll` | output | `Event` | Emits **outside** the Angular zone. |
| `scrolling` | readonly signal | `Signal<boolean>` | `true` while actively scrolling (150ms debounce). |
| `scrollTop` / `scrollLeft` | get / set | `number` | Vertical / horizontal scroll offset in px. |
| `scrollHeight` / `scrollWidth` | get | `number` | Scrollable client height / width in px. |
| `viewportElement` | get | `HTMLElement` | Inner scrollable viewport element. |
| `viewportClientElement` | get | `HTMLElement` | Inner content container element. |
| `focus()` | method | `void` | Focuses `viewportElement`. |
| `isElementInView(el, fit)` | method | `boolean` | `fit: 'full' \| 'partial'`; checks if `el` is visible in viewport. |
| `scrollIntoView(el, offset?)` | method | `void` | Scrolls `el` into view with `offset` px gap (default `50`). |
| `computeOffset(el, border)` | method | `number \| null` | Distance to `'left' \| 'top'` border, or `null` if hidden/outside. |

#### Flex Layout Sizing Gotcha

`<sci-viewport>` grows to fit its content unless constrained. Inside a flex container, prevent unbounded growth with `flex: 1 1 0` (or `flex: auto` + `overflow: hidden` / `min-height: 0` on ancestors).

#### Styling Slotted Content & Scrollbar Color

```scss
sci-viewport {
  flex: 1 1 0;
  --sci-viewport-scrollbar-color: var(--sci-color-gray-700);
}

// Change inner content layout (default is 1-column CSS grid)
sci-viewport::part(content) {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}
```

### `SciScrollbarComponent` (`<sci-scrollbar>`)

Standalone overlay scrollbar for custom viewports (e.g., Angular CDK `<cdk-virtual-scroll-viewport>`).

| Member | Kind | Type | Default |
|---|---|---|---|
| `viewport` | required input | `HTMLElement` | — |
| `direction` | input | `'vscroll' \| 'hscroll'` | `'vscroll'` |

CSS variable: `--sci-scrollbar-color`.

```html
<cdk-virtual-scroll-viewport #cdkViewport [itemSize]="25">
  <div *cdkVirtualFor="let item of items" [style.height.px]="25">{{item}}</div>
</cdk-virtual-scroll-viewport>
<sci-scrollbar direction="vscroll" [viewport]="cdkViewport.getElementRef().nativeElement"/>
```
```scss
cdk-virtual-scroll-viewport {
  scrollbar-width: none;
  anchor-name: --viewport;
  &:not(:hover) + sci-scrollbar { opacity: 0; }
}
sci-scrollbar {
  position: absolute;
  top: anchor(--viewport top);
  right: anchor(--viewport right);
  bottom: anchor(--viewport bottom);
}
```

> **Deprecation note:** The Sass mixins in `@use '@scion/components/scrollbar'` (`scrollbar-position`, `scrollbar-hide-when-inactive`) are deprecated since 22.6.0 (removal planned in 23.0.0). Use standard CSS positioning and `opacity: 0` instead.

### `SciScrollableDirective` (`[sciScrollable]`, `exportAs: 'sciScrollable'`)

Makes a host element natively scrollable while cropping non-overlay native scrollbars out of the parent (`overflow: hidden` required on parent).

- Input: `sciScrollableDisplayNativeScrollbar: boolean` (default `false`).
- Signal: `isNativeScrollbarCropped: Signal<boolean>` — render `<sci-scrollbar>` only when `true`.

---

## `@scion/components/sashbox`

Exports: `SciSashboxComponent`, `SciSashDirective`.

Splits content into resizable sashes arranged in a row or column with automatic `<sci-splitter>` handles between sashes. Double-clicking a splitter resets the two adjacent sashes to equal size.

### `SciSashboxComponent` (`<sci-sashbox>`)

| Member | Kind | Type | Default |
|---|---|---|---|
| `direction` | input | `'row' \| 'column'` | `'row'` |
| `sashStart` | output | `void` | Emits when sashing starts. |
| `sashEnd` | output | `{[key: string]: number}` | Emits map of sash `key` (or zero-based index) to new pixel sizes. |

### `SciSashDirective` (`ng-template[sciSash]`, `exportAs: 'sciSash'`)

| Member | Kind | Type | Default |
|---|---|---|---|
| `size` | input | `string \| number` | `'1'` — Fixed size with unit (`'250px'`, `'30%'`) OR unitless proportion (`>= 1`, e.g., `'1'`, `'2'`). |
| `minSize` | input | `string \| number \| undefined` | — Minimum size in px (unitless or `'px'`) or `'%'`. |
| `key` | input | `string \| undefined` | — Key used in `sashEnd` event map. |
| `animate` | input (booleanAttribute) | `boolean` | `false` — Animates enter/leave after initial render (fixed-size sashes only, e.g., toggled via `@if`). |

```html
<sci-sashbox direction="row" (sashEnd)="onSashEnd($event)">
  @if (showSidebar()) {
    <ng-template sciSash size="260px" minSize="150px" key="sidebar" animate>
      <app-sidebar/>
    </ng-template>
  }
  <ng-template sciSash size="2" minSize="20%" key="editor">
    <app-editor/>
  </ng-template>
  <ng-template sciSash size="1" key="preview">
    <app-preview/>
  </ng-template>
</sci-sashbox>
```

### Sashbox CSS Variables

`--sci-sashbox-gap` (default `10px`), `--sci-sashbox-splitter-background-color`, `--sci-sashbox-splitter-background-color-hover`, `--sci-sashbox-splitter-size`, `--sci-sashbox-splitter-size-hover`, `--sci-sashbox-splitter-touch-target-size`, `--sci-sashbox-splitter-cross-axis-size`, `--sci-sashbox-splitter-cross-axis-start`, `--sci-sashbox-splitter-cross-axis-end`, `--sci-sashbox-splitter-border-radius`, `--sci-sashbox-splitter-opacity-hover`, `--sci-sashbox-splitter-opacity-active`.

---

## `@scion/components/splitter`

Exports: `SciSplitterComponent`, `SplitterMoveEvent`, `EventPosition`.

Low-level draggable splitter handle. Does **not** resize adjacent elements itself—subscribe to `(move)` and update your layout.

### `SciSplitterComponent` (`<sci-splitter>`)

| Member | Kind | Type | Notes |
|---|---|---|---|
| `orientation` | input | `'vertical' \| 'horizontal'` | Default `'vertical'` (`ew-resize` cursor). |
| `start` | output | `void` | Emits when dragging starts (inside Angular zone). |
| `move` | output | `SplitterMoveEvent` | `{distance: number, position: EventPosition}` where `EventPosition = {clientPos, pagePos, screenPos}`. Throttled to 1/frame; emits **outside** Angular zone. |
| `end` | output | `void` | Emits when dragging ends (inside Angular zone). |
| `reset` | output | `void` | Emits on double-click. |

```html
<sci-splitter orientation="vertical" (move)="onMove($event.distance)" (reset)="onReset()"/>
```

### Splitter CSS Variables

`--sci-splitter-background-color`, `--sci-splitter-background-color-hover`, `--sci-splitter-size` (`1px`), `--sci-splitter-size-hover` (`8px`), `--sci-splitter-touch-target-size` (`15px`), `--sci-splitter-cross-axis-size` (`100%`), `--sci-splitter-cross-axis-start` (`auto`), `--sci-splitter-cross-axis-end` (`auto`), `--sci-splitter-border-radius` (`0`), `--sci-splitter-opacity-hover` (`.3`), `--sci-splitter-opacity-active` (`1`).
