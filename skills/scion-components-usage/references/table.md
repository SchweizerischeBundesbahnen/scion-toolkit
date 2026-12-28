# `@scion/components/table` Reference

Provides a virtualized Angular table component for tabular and hierarchical (tree-table) data.

> `@experimental` since 22.3.0.

## Component API: `SciTableComponent`

Selector: `sci-table` (Shadow DOM encapsulation; sets `[attr.name]` on host).

| Member | Kind | Type | Description |
|---|---|---|---|
| `name` | required input | `` `table:${string}` `` | Unique table identifier; used as key for persisted user preferences. |
| `table` | required input | `SciTable<ID>` | Table handle created via `table(...)`. |
| `primaryAction` | output | `SciTableEvent<ID>` | Emits `{sourceEvent: MouseEvent \| KeyboardEvent, items: ID[]}` on row double-click or `Enter` on selected rows (also toggles expansion on hierarchical rows). |

## Factory Function: `table()`

Must be called in an injection context (or pass `injector`) and outside a reactive context. Disposed automatically when the injector is destroyed.

```ts
// Shorthand for flat tabular data
function table<T>(
  data: Signal<T[]>,
  columnFactoryFn: SciTableColumnFactoryFn<T>,
  options?: {injector?: Injector},
): SciTable<T>;

// Full descriptor (flat or hierarchical, with optional trackBy)
function table<T>(descriptor: SciTableDescriptor<T>): SciTable<T>;
function table<T, ID>(descriptor: SciTableDescriptor<T, ID> & {trackBy: (item: T) => ID}): SciTable<ID>;
```

### `SciTableDescriptor<T, ID = T>`

| Property | Type | Default | Description |
|---|---|---|---|
| `datasource` | `Signal<T[]> \| SciTableDatasourceProvider<T, ID>` | *required* | Array signal for flat data, or `provideTableDatasource(rootSignal, item => item.children)` for hierarchical data. |
| `columns` | `(table: SciTableColumnFactory<T>) => void` | *required* | Column factory callback. Runs in reactive context; can call `inject()`. |
| `trackBy` | `(item: T) => ID` | object ref | Stable unique item identity for selection and datasource loading. |
| `sortable` | `boolean` | `true` | Enables/disables sorting by clicking column headers. |
| `resizable` | `boolean` | `true` | Enables/disables column resizing. |
| `filterable` | `boolean` | `false` | Displays column filter row. Does not affect `table.filter()`. |
| `selectable` | `'single' \| 'multi' \| false` | `'multi'` | User row selection mode. Does not affect `table.select()`. |
| `showHeader` | `boolean` | `true` | Displays/hides column headers. |
| `wrapHeader` | `boolean` | `false` | Wraps overflowing column headers instead of truncating with ellipsis. |
| `rowActions` | `(toolbar: SciToolbarFactory, item: T, index: number) => void` | — | Actions displayed on row hover (buttons or menus). |
| `contextMenu` | `(menu: SciMenuFactory, selection: ID[], activeItem: ID \| undefined) => void` | — | Context menu on right-click or ContextMenu key; supports keyboard accelerators. |
| `rowBindings` | `(row: SciTableRowBindingFactory, item: T, index: number) => void` | — | Associates icons, `::part()` names, HTML attributes, and CSS classes per row. |
| `bufferSize` | `number` | `10` | Number of rows rendered before and after viewport. |
| `pageSize` | `number` | `50` | Number of items loaded per page. |
| `injector` | `Injector` | current | Custom injector controlling table lifecycle. |

### `SciTable<ID>` Handle

| Member | Type | Description |
|---|---|---|
| `activeItem` | `Signal<ID \| undefined>` | Active row ID (keyboard navigation target). |
| `selectedItems` | `Signal<ID[]>` | Currently selected row IDs. |
| `filterable` | `WritableSignal<boolean>` | Toggle column filter row at runtime. |
| `showHeader` | `WritableSignal<boolean>` | Toggle header visibility at runtime. |
| `wrapHeader` | `WritableSignal<boolean>` | Toggle header wrapping at runtime. |
| `sortable` | `WritableSignal<boolean>` | Toggle sorting at runtime. |
| `resizable` | `WritableSignal<boolean>` | Toggle column resizing at runtime. |
| `selectable` | `WritableSignal<'single' \| 'multi' \| false>` | Change selection mode at runtime. |
| `filter(text: string \| null)` | `void` | Cross-column filter (ignores `filterable` visibility setting). Pass `null` to clear. |
| `select(id: MaybeArray<ID>)` | `void` | Replaces selection; expands parent rows in tree tables. Pass `[]` to clear. |
| `expandAll()` | `void` | Expands all rows (hierarchical datasource only). |
| `collapseAll()` | `void` | Collapses all rows (hierarchical datasource only). |

## Datasources

### In-Memory Flat or Hierarchical (`provideTableDatasource`)

```ts
import {table, provideTableDatasource} from '@scion/components/table';

// Flat (or pass `users.value` directly)
table({
  datasource: provideTableDatasource(users.value),
  columns: cols => cols.addStringColumn('Name', u => u.name),
});

// Hierarchical (tree-table)
table({
  datasource: provideTableDatasource(users.value, user => user.children),
  trackBy: user => user.id,
  columns: cols => cols
    .addStringColumn('Name', u => u.name)
    .addStringColumn('Role', u => u.role),
});
```

## Column Types (`SciTableColumnFactory<T>`)

All column descriptors extend `SciTableColumnDescriptor`:

| Property | Type | Default | Description |
|---|---|---|---|
| `name` | `` `column:${string}` `` | auto | Explicit column name (also added to cell `part` attribute). |
| `header` | `SciColumnHeaderLike` | — | `Translatable` or `{icon?: string; label?: Translatable; tooltip?: Translatable}`. |
| `resizable` | `boolean` | `true` | Whether this column can be resized. |
| `width` | `string` | `'1fr'` | CSS grid track width (`'1fr'`, `'2fr'`, `'120px'`, `'max-content'`). |
| `minWidth` | `number` | `100` | Minimum width in pixels. |

### 1. String Column — `addStringColumn`
Overloads: `(header, value)`, `(value)`, or `(descriptor: SciStringColumnDescriptor<T>)`.
- `value: (item: T) => MaybeSignal<Translatable | undefined>`
- `sortable?: boolean | {comparator: SciTableColumnSortComparatorFn<T, string>}`
- `filterable?: boolean | {matcher: SciTableColumnFilterMatcherFn<T, string>}`

### 2. Number Column — `addNumberColumn`
Overloads: `(header, value)`, `(value)`, or `(descriptor: SciNumberColumnDescriptor<T>)`.
- `value: (item: T) => MaybeSignal<number | undefined>`
- `format?: Intl.NumberFormatOptions` (e.g., `{useGrouping: false}`, `{minimumFractionDigits: 2, maximumFractionDigits: 2}`, `{style: 'currency', currency: 'EUR'}`, `{style: 'unit', unit: 'kilometer-per-hour'}`)
- `locale?: MaybeSignal<string>` (defaults to `SCI_LOCALE`)
- `sortable?: boolean`, `filterable?: boolean`
- Renders with tabular figures (`font-variant-numeric: tabular-nums`) by default.

### 3. Boolean Column — `addBooleanColumn`
Overloads: `(header, value)`, `(value)`, or `(descriptor: SciBooleanColumnDescriptor<T>)`.
- `value: (item: T) => MaybeSignal<boolean | undefined>`
- Displays checkmark for `true`, X for `false`, and Yes/No in filter menu. For custom display, use `addEnumColumn`.

### 4. Date Column — `addDateColumn`
Overloads: `(header, value)`, `(value)`, or `(descriptor: SciDateColumnDescriptor<T>)`.
- `value: (item: T) => MaybeSignal<SciDateLike | undefined>` (`SciDateLike = string | number | Date`; supports ISO 8601 date/time strings, UTC epoch ms, or `Date`).
- `format?: string` (Angular `DatePipe` format, e.g., `'mediumDate'`, `'dd.MM.yyyy'`, `'HH:mm'`; defaults to `DATE_PIPE_DEFAULT_OPTIONS` or `'mediumDate'`).
- `timezone?: string` (UTC/GMT offset like `'+0200'`).
- `locale?: MaybeSignal<string>` (defaults to `SCI_LOCALE`).
- Renders with tabular figures (`font-variant-numeric: tabular-nums`) by default.

### 5. Enum Column — `addEnumColumn`
Takes an inline descriptor object (note: `SciEnumColumnDescriptor` is not re-exported from `@scion/components/table`):
- `value: (item: T) => MaybeSignal<SciEnumValueLike | undefined>` (`string | number | boolean`)
- `values: MaybeSignal<SciEnumColumnValues>` — `{value, label: Translatable, icon?: string, tooltip?: Translatable | null}[]`. Array order determines sort order.
- `format?: {icon?: true; label?: true; filter?: {icon?: true}}` — Defaults to `{label: true, filter: {icon: true}}`; defaults are unset when specifying a custom `format`.
- `sortable?: boolean` (default `true`), `filterable?: 'single' | 'multi' | false` (default `'multi'`).

### 6. Icon Column — `addIconColumn`
Takes an inline descriptor object (note: `SciIconColumnDescriptor` is not re-exported from `@scion/components/table`). Standardized enum column for icons; if header has only `icon` and no `label`, defaults to non-resizable and fits icon width:
- `value: (item: T) => MaybeSignal<string | number | boolean | undefined>`
- `values: MaybeSignal<SciIconColumnValues>` — `{value, label: Translatable, icon: string, tooltip?: Translatable | null}[]`.
- `sortable?: boolean` (default `true`), `filterable?: 'single' | 'multi' | false` (default `'multi'`).

### 7. Component Column — `addComponentColumn`
Takes `SciComponentColumnDescriptor<T>`:
- `component: (item: T) => SciComponentDescriptor`
- `padding?: boolean` (default `true`; set `false` to fill full cell bounds)
- `sortable?: boolean | {comparator: SciTableColumnSortComparatorFn<T, void>}` (requires explicit comparator to sort)
- `filterable?: boolean | {matcher: SciTableColumnFilterMatcherFn<T, void, string>}` (requires explicit matcher to filter)

```ts
import {inputBinding} from '@angular/core';
import {table} from '@scion/components/table';

table(users.value, cols => cols.addComponentColumn({
  header: 'Status',
  component: user => ({
    component: StatusChipComponent,
    bindings: [inputBinding('status', () => user.status)],
  }),
  filterable: {matcher: (text, ctx) => ctx.item.status.includes(text)},
  sortable: {comparator: (a, b) => a.item.status.localeCompare(b.item.status)},
}));
```

### 8. Template Column — `addTemplateColumn`
Takes `SciTemplateColumnDescriptor<T>`:
- `template: (item: T) => SciTemplateDescriptor`
- `padding?: boolean` (default `true`)
- `sortable?`, `filterable?` (require explicit comparator/matcher)

```ts
const statusTpl = viewChild.required<TemplateRef<{$implicit: User}>>('status');

table(users.value, cols => cols.addTemplateColumn({
  header: 'Status',
  template: () => ({template: statusTpl}),
  filterable: {matcher: (text, ctx) => ctx.item.status.includes(text)},
  sortable: {comparator: (a, b) => a.item.status.localeCompare(b.item.status)},
}));
```
```html
<ng-template #status let-user>
  <app-chip>{{user.status}}</app-chip>
</ng-template>
```

## Row Actions, Context Menu & Row Bindings

```ts
const userTable = table({
  datasource: users.value,
  trackBy: u => u.id,
  columns: cols => cols.addStringColumn('Name', u => u.name),
  rowActions: (toolbar, user) => toolbar
    .addToolbarButton({icon: 'edit', tooltip: 'Edit', onSelect: () => editUser(user)})
    .addToolbarMenu({icon: 'more_vert', visualMenuIndicator: false}, menu => menu
      .addMenuItem({icon: 'delete', label: 'Delete', onSelect: () => deleteUser(user)}),
    ),
  contextMenu: (menu, selection, activeItem) => menu
    .addMenuItem({
      icon: 'edit',
      label: 'Edit',
      disabled: activeItem === undefined,
      onSelect: () => editUser(activeItem!),
    })
    .addMenuItem({
      icon: 'delete',
      label: 'Delete',
      disabled: selection.length === 0,
      accelerator: {key: 'Delete'},
      onSelect: () => deleteUsers(selection),
    }),
  rowBindings: (row, user, index) => row
    .addIconBinding('account_circle')
    .addPartBinding(index % 2 === 0 ? 'row:even' : 'row:odd')
    .addAttributeBinding('data-userid', user.id)
    .addClassBinding(user.inactive ? 'inactive' : undefined),
});
```

- **Accelerators:** Row actions only appear on hover and do not register keyboard accelerators; register the same action in `contextMenu` for keyboard shortcuts.
- **Scoped Row Bindings via DI:** Use `provideTableRowBinding(bindingsFn)` in component/route providers to contribute row bindings to all tables within that injector hierarchy.

## Persisting User Settings

Column widths and user settings are stored in `localStorage` by default under `scion.components:...` keys. Override storage via `provideComponentsStorage` from `@scion/components/common`:

```ts
import {Injectable} from '@angular/core';
import {provideComponentsStorage} from '@scion/components/common';

@Injectable()
export class CustomStorage {
  public load(name: `scion.components:${string}`): Promise<string | null> | string | null {
    return sessionStorage.getItem(name);
  }
  public store(name: `scion.components:${string}`, value: string): Promise<void> | void {
    sessionStorage.setItem(name, value);
  }
}

// In ApplicationConfig.providers:
provideComponentsStorage(CustomStorage)
```

## Styling & CSS Custom Properties

All rows must have equal fixed height (`--sci-table-row-height`, default `2em`).

### Supported CSS Variables

| Variable | Default (Light Theme) |
|---|---|
| `--sci-table-gridline-color` | `transparent` |
| `--sci-table-header-height` | `2em` |
| `--sci-table-header-cursor` | `var(--sci-button-cursor)` |
| `--sci-table-header-background-color` | `var(--sci-color-background-primary)` |
| `--sci-table-header-background-color-hover` | `var(--sci-table-row-background-color-hover)` |
| `--sci-table-header-font-family` | `inherit` |
| `--sci-table-header-font-size` | `1em` |
| `--sci-table-header-font-weight` | `700` |
| `--sci-table-header-text-color` | `inherit` |
| `--sci-table-header-column-divider` | `visible` (`hidden` to hide) |
| `--sci-table-row-height` | `2em` |
| `--sci-table-row-indent` | `1em` |
| `--sci-table-row-background-color-hover` | tinted gray-200 |
| `--sci-table-row-background-color-selected` | `var(--sci-color-background-accent)` |
| `--sci-table-row-border-radius` | `var(--sci-corner-small)` |
| `--sci-table-row-outline-color` | `var(--sci-color-accent)` |
| `--sci-table-row-outline-width` | `1px` |
| `--sci-table-row-outline-style` | `dotted` |
| `--sci-table-row-action-background-color` | `var(--sci-color-background-primary)` |
| `--sci-table-row-action-background-color-selected` | `var(--sci-color-background-primary)` |
| `--sci-table-cell-padding-inline` | `.5em` |

### Cell & Row Styling via `::part()`

Built-in parts contributed to cells:
- Column data type: `column:string`, `column:number`, `column:boolean`, `column:date`, `column:enum`, `column:icon`, `column:component`, `column:template`
- Column name: `column:<name>`
- Row state: `row:selected`, `row:not:selected`, `row:active`, `row:not:active`
- Custom row bindings: `row:<custom>` via `addPartBinding('row:...')`

```scss
// Disable tabular figures for number columns
sci-table::part(column\:number) {
  font-variant-numeric: normal;
}

// Style striped rows without overriding selected row background
sci-table::part(row\:even row\:not\:selected) {
  background-color: var(--sci-color-gray-100);
}

// Intersection of row part and column part
sci-table::part(row\:highlight column\:status) {
  font-weight: 600;
  user-select: text;
}
```
