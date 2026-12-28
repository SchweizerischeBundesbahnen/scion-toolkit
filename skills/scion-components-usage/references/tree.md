# `@scion/components/tree` Reference

Provides a virtualized Angular tree component built on top of `SciTableComponent`.

> `@experimental` since 22.7.0.

## Component API: `SciTreeComponent`

Selector: `sci-tree` (internally attaches a `SciTableComponent` onto the `<sci-tree>` host element; inner row elements retain `sci-table-row` tag names).

| Member | Kind | Type | Description |
|---|---|---|---|
| `name` | required input | `` `tree:${string}` `` | Unique tree identifier for persisted user preferences. |
| `tree` | required input | `SciTree<ID>` | Tree handle created via `tree(...)`. |
| `primaryAction` | output | `SciTableEvent<ID>` | Emits `{sourceEvent: MouseEvent \| KeyboardEvent, items: ID[]}` on node double-click or `Enter` on selected nodes (also toggles node expansion). Note: import `SciTableEvent` from `@scion/components/table` if typing explicitly (`SciTreeEvent` is not exported). |

## Factory Function: `tree()`

Must be called in an injection context (or pass `injector`) and outside a reactive context. Disposed automatically when the injector is destroyed.

```ts
function tree<T>(descriptor: SciTreeDescriptor<T>): SciTree<T>;
function tree<T, ID = T>(descriptor: SciTreeDescriptor<T, ID> & {trackBy: (item: T) => ID}): SciTree<ID>;
```

### `SciTreeDescriptor<T, ID = T>`

| Property | Type | Default | Description |
|---|---|---|---|
| `datasource` | `SciTreeDatasourceProvider<T, ID>` | *required* | Created via `provideTreeDatasource(rootSignal, item => item.children)`. |
| `label` | `((item: T) => MaybeSignal<Translatable \| undefined>) \| {component: (item: T) => SciComponentDescriptor; padding?: boolean} \| {template: (item: T) => SciTemplateDescriptor; padding?: boolean}` | *required* | Text/translation key function, or custom component/template descriptor. |
| `matcher` | `(text: string, context: SciTreeNodeContext<T>) => boolean` | label text match | Custom filter matcher. **Required** for filtering when using component or template labels. |
| `trackBy` | `(item: T) => ID` | object ref | Stable unique item identity for selection and datasource loading. |
| `selectable` | `'single' \| 'multi' \| false` | `'multi'` | User selection mode. Does not affect `tree.select()`. |
| `nodeActions` | `(toolbar: SciToolbarFactory, item: T, index: number) => void` | — | Actions displayed on node hover (buttons or menus). |
| `contextMenu` | `(menu: SciMenuFactory, selection: ID[], activeItem: ID \| undefined) => void` | — | Context menu on right-click or ContextMenu key; supports keyboard accelerators. |
| `nodeBindings` | `(node: SciTreeNodeBindingFactory, item: T, index: number) => void` | — | Associates icons, `::part()` names, HTML attributes, and CSS classes per node. |
| `bufferSize` | `number` | `10` | Number of nodes rendered before and after viewport. |
| `pageSize` | `number` | `50` | Number of items loaded per page. |
| `injector` | `Injector` | current | Custom injector controlling tree lifecycle. |

### `SciTree<ID>` Handle

| Member | Type | Description |
|---|---|---|
| `activeItem` | `Signal<ID \| undefined>` | Active node ID (keyboard navigation target). |
| `selectedItems` | `Signal<ID[]>` | Currently selected node IDs. |
| `selectable` | `WritableSignal<'single' \| 'multi' \| false>` | Change selection mode at runtime. |
| `filter(text: string \| null)` | `void` | Filters tree nodes (connect to an external filter input). Pass `null` to clear. |
| `select(id: MaybeArray<ID>)` | `void` | Replaces selection and expands ancestor nodes. Pass `[]` to clear. |
| `expandAll()` | `void` | Expands all nodes in the tree. |
| `collapseAll()` | `void` | Collapses all nodes in the tree. |

## Datasource (`provideTreeDatasource`)

```ts
import {provideTreeDatasource, tree} from '@scion/components/tree';

const fileTree = tree({
  datasource: provideTreeDatasource(files.value, file => file.children),
  trackBy: file => file.id,
  label: file => file.name,
});
```

`children` is called eagerly for each item in a reactive context and should return an array of child items (or `[]` for leaves).

## Custom Node Labels (Component & Template)

```ts
import {inputBinding, TemplateRef, viewChild} from '@angular/core';
import {provideTreeDatasource, tree} from '@scion/components/tree';

// Component label (must provide `matcher` to support `tree.filter()`)
const componentTree = tree({
  datasource: provideTreeDatasource(files.value, f => f.children),
  label: {
    component: file => ({
      component: FileNodeComponent,
      bindings: [inputBinding('file', () => file)],
    }),
  },
  matcher: (text, ctx) => ctx.item.name.toLowerCase().includes(text.toLowerCase()),
});

// Template label (`$implicit` is the node item, bound via `let-file`)
const fileTpl = viewChild.required<TemplateRef<{$implicit: FileItem}>>('fileTpl');
const templateTree = tree({
  datasource: provideTreeDatasource(files.value, f => f.children),
  label: {template: () => ({template: fileTpl})},
  matcher: (text, ctx) => ctx.item.name.toLowerCase().includes(text.toLowerCase()),
});
```
```html
<ng-template #fileTpl let-file>
  <span>{{file.name}} ({{file.size}})</span>
</ng-template>
```

## Node Actions, Context Menu & Node Bindings

```ts
const fileTree = tree({
  datasource: provideTreeDatasource(files.value, f => f.children),
  trackBy: f => f.id,
  label: f => f.name,
  nodeBindings: (node, file) => node
    .addIconBinding(file.type === 'folder' ? 'folder' : 'description')
    .addPartBinding(file.locked ? 'node:locked' : undefined)
    .addAttributeBinding('data-filename', file.name)
    .addClassBinding(file.hidden ? 'hidden' : undefined),
  nodeActions: (toolbar, file) => toolbar
    .addToolbarButton({
      icon: 'download',
      tooltip: 'Download',
      visible: file.type === 'file',
      onSelect: () => downloadFile(file),
    })
    .addToolbarMenu({icon: 'more_vert', visualMenuIndicator: false}, menu => menu
      .addMenuItem({icon: 'edit', label: 'Rename', onSelect: () => renameFile(file)})
      .addGroup(group => group
        .addMenuItem({icon: 'delete', label: 'Delete', onSelect: () => deleteFile(file)}),
      ),
    ),
  contextMenu: (menu, selection, activeItem) => menu
    .addMenuItem({
      icon: 'edit',
      label: 'Rename',
      disabled: activeItem === undefined,
      onSelect: () => renameFile(activeItem!),
    })
    .addMenuItem({
      icon: 'delete',
      label: 'Delete',
      disabled: selection.length === 0,
      accelerator: {key: 'Delete'},
      onSelect: () => deleteFiles(selection),
    }),
});
```

- Node binding factory methods (inferred in `nodeBindings` callback; `SciTreeNodeBindingFactory` is not exported from `@scion/components/tree`): `addIconBinding(icon: string)`, `addPartBinding(name: \`node:${string}\` | undefined)`, `addAttributeBinding(name: string, value: unknown | undefined)`, `addClassBinding(name: string | undefined)`.
- For E2E selectors using attribute bindings, note that inner node elements are `sci-table-row`: `sci-tree[name="tree:files"] sci-table-row[data-filename="README.md"]`.

## Styling & CSS Custom Properties

All nodes must have equal fixed height (`--sci-tree-node-height`, default `2em`).

| Variable | Default |
|---|---|
| `--sci-tree-node-height` | `var(--sci-table-row-height)` (`2em`) |
| `--sci-tree-node-indent` | `var(--sci-table-row-indent)` (`1em`) |
| `--sci-tree-node-background-color-hover` | `var(--sci-table-row-background-color-hover)` |
| `--sci-tree-node-background-color-selected` | `var(--sci-table-row-background-color-selected)` |
| `--sci-tree-node-border-radius` | `var(--sci-table-row-border-radius)` |
| `--sci-tree-node-outline-color` | `var(--sci-table-row-outline-color)` |
| `--sci-tree-node-outline-width` | `var(--sci-table-row-outline-width)` |
| `--sci-tree-node-outline-style` | `var(--sci-table-row-outline-style)` |
| `--sci-tree-node-action-background-color` | `var(--sci-table-row-action-background-color)` |
| `--sci-tree-node-action-background-color-selected` | `var(--sci-table-row-action-background-color-selected)` |

### Node Styling via `::part()`

Built-in node state parts: `node:selected`, `node:not:selected`, `node:active`, `node:not:active`, plus custom `node:<name>` parts added via `addPartBinding`.

```scss
sci-tree::part(node\:locked) {
  color: var(--sci-color-text-subtlest);
}

sci-tree::part(node\:highlight node\:not\:selected) {
  background-color: var(--sci-color-gray-100);
}
```
