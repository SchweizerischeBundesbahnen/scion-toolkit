---
name: scion-components-usage
description: >-
  Use when building Angular UIs with `@scion/components` secondary entry
  points: table, tree, menu/toolbar, viewport, sashbox, splitter, throbber,
  dimension, icon, text, common, and design tokens. Do NOT use for
  `@scion/toolkit` utilities (use `scion-toolkit-usage`), `@scion/workbench`,
  `@scion/microfrontend-platform`, or `@scion/components.internal`.
license: EPL-2.0
metadata:
  package: "@scion/components"
  version: "22.9.1"
  repository: "https://github.com/SchweizerischeBundesbahnen/scion-toolkit"
---

# `@scion/components` Usage

`@scion/components` is a standalone Angular component and directive library (Angular 22+, signal-based APIs) providing virtualized tables/trees, extensible menus/toolbars/menubars, overlay-scrollbar viewports, resizable sashboxes/splitters, throbbers, dimension observers, icons, localization, and design tokens.

## Installation & Global Setup

Install peer dependencies:

```shell
npm install @scion/components @scion/toolkit @angular/cdk
```

> **Note:** `@scion/components` currently requires `@angular/animations` as a peer dependency (planned for removal in 2027).

Load design tokens and the SCION icon font in `src/styles.scss`:

```scss
// Installs built-in `scion-light` and `scion-dark` themes and all `--sci-*` CSS tokens.
@use '@scion/components';

// Load SCION icon font (required for built-in `scion:*` icons).
@import url('https://cdn.jsdelivr.net/npm/@scion/icons/scion-icon-font.css');
```

For self-hosting icons (or CSP configuration) and custom themes, see [references/theming-icons-localization.md](references/theming-icons-localization.md).

## Entry-Point Map

Import every symbol from its exact secondary entry point (the root `@scion/components` TypeScript entry point exports nothing; the root Sass export installs themes/tokens):

| Entry Point | Key Exports | Selectors |
|---|---|---|
| `@scion/components` (Sass) | `@use '@scion/components'` (`$themes`) | — |
| `@scion/components/table` | `SciTableComponent`, `table`, `provideTableDatasource`, `provideTableRowBinding` | `<sci-table>` |
| `@scion/components/tree` | `SciTreeComponent`, `tree`, `provideTreeDatasource` | `<sci-tree>` |
| `@scion/components/menu` | `SciMenuService`, `provideMenuService`, `contributeMenu`, `installMenuAccelerators`, `SciToolbarComponent`, `SciMenubarComponent`, `provideMenuContextProvider`, `provideMenuInjectionContextProvider`, `provideMenuAcceleratorTargetProvider`, `SciMenuAdapter` | `<sci-toolbar>`, `<sci-menubar>` |
| `@scion/components/viewport` | `SciViewportComponent`, `SciScrollbarComponent`, `SciScrollableDirective` | `<sci-viewport>`, `<sci-scrollbar>`, `[sciScrollable]` |
| `@scion/components/sashbox` | `SciSashboxComponent`, `SciSashDirective` | `<sci-sashbox>`, `ng-template[sciSash]` |
| `@scion/components/splitter` | `SciSplitterComponent`, `SplitterMoveEvent`, `EventPosition` | `<sci-splitter>` |
| `@scion/components/throbber` | `SciThrobberComponent` | `<sci-throbber>` |
| `@scion/components/dimension` | `SciDimensionDirective`, `dimension`, `boundingClientRect`, `SciDimension` | `[sciDimension]` |
| `@scion/components/icon` | `SciIconComponent`, `provideIconProvider`, `SciIconFontComponent` | `<sci-icon>`, `<sci-icon-font>` |
| `@scion/components/text` | `provideTextProvider`, `text`, `SciTextPipe`, `Translatable` | `sciText` pipe |
| `@scion/components/common` | `SciComponentOutletDirective`, `SciTooltipOnOverflowDirective`, `SCI_LOCALE`, `coerceSignal`, `toLazyObservable`, `provideComponentsStorage`, `SciComponentDescriptor`, `SciTemplateDescriptor`, `MaybeSignal` | `*sciComponentOutlet`, `[sciTooltipOnOverflow]` |

## Core Conventions & Rules

1. **Typed Naming Prefixes** — Many APIs enforce template-literal prefixes at compile time:
   - Table name: `` `table:${string}` `` (`<sci-table name="table:users">`)
   - Tree name: `` `tree:${string}` `` (`<sci-tree name="tree:files">`)
   - Menu / Toolbar / Menubar locations: `` `menu:${string}` ``, `` `toolbar:${string}` ``, `` `menubar:${string}` ``
   - Named items / columns / parts: `` `menuitem:${string}` ``, `` `column:${string}` ``, `` `row:${string}` ``, `` `node:${string}` ``
2. **Injection Context & Non-Reactive Context** — Factory/observer functions (`table()`, `tree()`, `contributeMenu()`, `installMenuAccelerators()`, `dimension()`, `boundingClientRect()`, `text()`) **must** be called in an injection context (or given `{injector}`) and **outside** a reactive/tracking context (use `untracked()` if needed). Resources are automatically cleaned up when the injector is destroyed.
3. **Reactive Callbacks & `MaybeSignal<T>`** — Callback factories (`columns`, `rowActions`, `contextMenu`, `rowBindings`, `contributeMenu` factory) run in a reactive context and can call `inject()`. For properties that change frequently (e.g., `disabled`, `visible`, `checked`, `label`), pass a `Signal` directly rather than reading the signal inside the factory so the factory does not re-run unnecessarily.
4. **Shadow DOM & `::part()` Styling** — `SciTableComponent`, `SciTreeComponent` (renders `SciTableComponent` internally), and `SciViewportComponent` use Shadow DOM. Style inner parts via `::part(...)` and escape colons with `\:`:
   ```scss
   sci-table::part(row\:even row\:not\:selected) { background-color: var(--sci-color-gray-100); }
   sci-viewport::part(content) { display: flex; flex-direction: column; }
   ```
5. **Zone Behavior** — `SciSplitterComponent.move` and `SciViewportComponent.scroll` emit **outside** the Angular zone. `SciDimensionDirective` emits inside the Angular zone by default (`[emitOutsideAngular]="true"` to opt out).
6. **Translatable Strings** — Properties typed as `Translatable` treat strings starting with `%` as translation keys (with optional matrix params: `'%greeting;name=Alice'`; escape literal semicolons as `\\;`). Plain strings render as-is.
7. **Icons** — Icon strings resolve through registered `provideIconProvider` functions in order, falling back to Material Icon ligatures if unhandled. Built-in SCION icons use the `scion:` prefix—return `undefined` for `icon.startsWith('scion:')` in custom providers unless intentionally overriding them.
8. **Private/Experimental APIs** — Do not use `@scion/components.internal` or `ɵ`-prefixed symbols (`ɵSciTable`, `ɵprovideTableDatasource`, `ɵSciMenuService`, etc.) in application code. Note that `table`, `tree`, and `menu` are marked `@experimental` in 22.x.

## Quick-Start Examples

### Table (`@scion/components/table`)

```ts
import {Component} from '@angular/core';
import {httpResource} from '@angular/common/http';
import {SciTableComponent, table} from '@scion/components/table';

@Component({
  selector: 'app-users',
  imports: [SciTableComponent],
  template: `<sci-table name="table:users" [table]="userTable" (primaryAction)="onOpen($event)"/>`,
})
export class UsersComponent {
  private readonly users = httpResource<User[]>(() => '/api/users', {defaultValue: []});

  protected readonly userTable = table({
    datasource: this.users.value,
    trackBy: user => user.id,
    filterable: true,
    selectable: 'single',
    columns: cols => cols
      .addNumberColumn('ID', u => u.id)
      .addStringColumn('Name', u => u.name)
      .addBooleanColumn('Active', u => u.active)
      .addDateColumn({header: 'Expires', value: u => u.expiresAt, format: 'dd.MM.yyyy'}),
  });
}
```

### Tree (`@scion/components/tree`)

```ts
import {SciTreeComponent, tree, provideTreeDatasource} from '@scion/components/tree';

protected readonly fileTree = tree({
  datasource: provideTreeDatasource(this.files.value, file => file.children),
  trackBy: file => file.id,
  label: file => file.name,
  nodeBindings: (node, file) => node.addIconBinding(file.type === 'folder' ? 'folder' : 'description'),
});
```
```html
<sci-tree name="tree:files" [tree]="fileTree" (primaryAction)="onOpen($event)"/>
```

### Menu & Toolbar (`@scion/components/menu`)

```ts
import {Component, inject} from '@angular/core';
import {contributeMenu, SciMenuService, SciToolbarComponent} from '@scion/components/menu';

@Component({
  selector: 'app-editor',
  imports: [SciToolbarComponent],
  template: `<sci-toolbar name="toolbar:editor"/>`,
})
export class EditorComponent {
  private readonly menuService = inject(SciMenuService);

  constructor() {
    contributeMenu('toolbar:editor', toolbar => toolbar
      .addToolbarButton({icon: 'save', tooltip: 'Save', accelerator: {ctrl: true, key: 's'}, onSelect: () => this.save()})
      .addToolbarMenu({icon: 'more_vert', visualMenuIndicator: false}, menu => menu
        .addMenuItem({icon: 'delete', label: 'Delete', onSelect: () => this.remove()}),
      ),
    );
  }

  protected openContextMenu(event: MouseEvent): void {
    event.preventDefault();
    this.menuService.open('menu:editor-context', {anchor: event});
  }
}
```

### Sashbox & Viewport (`@scion/components/sashbox`, `@scion/components/viewport`)

```html
<sci-sashbox direction="row">
  <ng-template sciSash size="260px" minSize="180px" key="sidebar" animate>
    <sci-viewport>Sidebar content</sci-viewport>
  </ng-template>
  <ng-template sciSash size="1" key="main">
    <sci-viewport>Main content</sci-viewport>
  </ng-template>
</sci-sashbox>
```

## Reference Guides

Read the relevant reference file for full API tables, type definitions, CSS variables, and advanced examples:

- **[references/table.md](references/table.md)** — Read when configuring `<sci-table>`: all 8 column types (`string`, `number`, `boolean`, `date`, `enum`, `icon`, `component`, `template`), hierarchical tree-table datasources, filtering, sorting, selection, context menus, row actions, row bindings, user settings persistence, and `::part()` styling.
- **[references/tree.md](references/tree.md)** — Read when configuring `<sci-tree>`: `tree()`, `provideTreeDatasource`, custom component/template labels, filtering with custom matchers, expansion, node actions, context menus, node bindings, and `::part()` styling.
- **[references/menu.md](references/menu.md)** — Read when building popovers/context menus (`SciMenuService`), toolbars (`<sci-toolbar>`), menubars (`<sci-menubar>`), modular `contributeMenu` placement, keyboard accelerators (`installMenuAccelerators`), menu context/DI/target providers, or `SciMenuAdapter`.
- **[references/layout-and-scrolling.md](references/layout-and-scrolling.md)** — Read when using `<sci-viewport>`, `<sci-scrollbar>`, `[sciScrollable]`, `<sci-sashbox>` / `sciSash`, or `<sci-splitter>`, including flex-layout sizing gotchas and CDK virtual-scroll integration.
- **[references/utilities-and-feedback.md](references/utilities-and-feedback.md)** — Read when using `<sci-throbber>`, `[sciDimension]`, `dimension()`, `boundingClientRect()`, `*sciComponentOutlet`, `[sciTooltipOnOverflow]`, `coerceSignal`, `toLazyObservable`, or `provideComponentsStorage`.
- **[references/theming-icons-localization.md](references/theming-icons-localization.md)** — Read when customizing themes/design tokens (`@use '@scion/components'`), registering icon providers (`provideIconProvider`, `<sci-icon>`, `SciIconFontComponent`), or configuring localization (`provideTextProvider`, `text()`, `sciText`, `SCI_LOCALE`, built-in keys).
