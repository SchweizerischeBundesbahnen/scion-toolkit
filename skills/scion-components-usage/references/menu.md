# `@scion/components/menu` Reference

Provides a declarative, contribution-based menu system supporting popover/context menus (`SciMenuService`), toolbars (`<sci-toolbar>`), menubars (`<sci-menubar>`), keyboard accelerators, scoped contexts, and adapters.

> `@experimental` since 22.3.0.

## Contributing Menu Items: `contributeMenu()`

Contributes items to any menu (`menu:*`), toolbar (`toolbar:*`), or menubar (`menubar:*`). Must be called in an injection context (or pass `options.injector`) and outside a reactive context. Returns a `Disposable` (also auto-disposed when the injector is destroyed).

```ts
// Overloads by location prefix
contributeMenu(location: `menu:${string}` | SciMenuContributionLocation, fn: SciMenuFactoryFn, options?: SciMenuContributionOptions): Disposable;
contributeMenu(location: `toolbar:${string}` | SciToolbarContributionLocation, fn: SciToolbarFactoryFn, options?: SciMenuContributionOptions): Disposable;
contributeMenu(location: `menubar:${string}` | SciMenubarContributionLocation, fn: SciMenubarFactoryFn, options?: SciMenuContributionOptions): Disposable;
```

### Positioning Contributions

Pass a location object instead of a string to control placement:

- **Menu:** `{location: 'menu:ctx', before?: 'menuitem:...' | 'menu:...', after?: 'menuitem:...' | 'menu:...', position?: 'start' | 'end'}` (at most one of `before`/`after`/`position`).
- **Toolbar:** `{location: 'toolbar:main', before?: 'menuitem:...' | 'toolbar:...', after?: 'menuitem:...' | 'toolbar:...', position?: 'start' | 'end'}`.
- **Menubar:** `{location: 'menubar:app', before?: 'menu:...', after?: 'menu:...', position?: 'start' | 'end'}`.

### `SciMenuContributionOptions`

- `requiredContext?: Map<string, unknown>` — Contribution only applies if the menu location's context contains all specified key/value pairs. Use `'*'` to match any defined value for a key.
- `injector?: Injector` — Custom injector controlling contribution lifetime.

## Opening Popover / Context Menus: `SciMenuService`

Provided in `'root'` by default (use `provideMenuService()` to create a scoped instance in a child injector).

```ts
const menuRef = inject(SciMenuService).open('menu:contextmenu', {
  anchor: mouseEvent, // HTMLElement | ElementRef<HTMLElement> | SciMenuOrigin ({x, y, width?, height?}) | MouseEvent
  align: 'vertical',  // 'vertical' | 'horizontal' | 'center'
  offset: {x: 0, y: 4},
  filter: true,       // boolean | {placeholder?, notFoundMessage?, focus?}
  width: '280px',
  maxHeight: '400px',
  context: new Map([['role', 'admin']]),
  viewContainerRef: inject(ViewContainerRef),
  cssClass: 'my-menu',
  attributes: {'data-menu': 'ctx'},
});

menuRef.onClose(() => console.log('closed'));
// menuRef.close();
// menuService.closeAll();
```

### `SciMenuFactory` (inside `menu:*` contributions)

- `addMenuItem(descriptor: SciMenuItemDescriptor): this`
  - `label` (required): `MaybeSignal<Translatable> | ComponentType<unknown> | SciComponentDescriptor`
  - `onSelect` (required): `() => void | boolean | Promise<void | boolean>` (return `false` to keep popover open)
  - Optional: `name?: \`menuitem:${string}\``, `icon`, `checked?: MaybeSignal<boolean>`, `active?: MaybeSignal<boolean>`, `tooltip?: MaybeSignal<Translatable>`, `accelerator?: SciKeyboardAccelerator`, `disabled?: MaybeSignal<boolean>`, `visible?: MaybeSignal<boolean>`, `actions?: (actions: SciToolbarFactory) => void`, `onFilter?: (filter: string) => boolean`, `cssClass`, `attributes`
- `addMenu(descriptor: SciMenuDescriptor, menuFactoryFn?: (menu: SciMenuFactory) => void): this` — Adds a submenu. Name `descriptor.menu.name` as `menu:...` to allow external `contributeMenu` extensions.
- `addGroup(groupFactoryFn)` or `addGroup(descriptor: SciMenuGroupDescriptor, groupFactoryFn?): this`
  - `SciMenuGroupDescriptor`: `name?: \`menu:${string}\``, `label?: MaybeSignal<Translatable>`, `collapsible?: boolean | {collapsed: boolean}`, `glyphArea?: false`, `disabled`, `visible`, `actions?: (actions: SciToolbarFactory) => void`, `cssClass`.

## Toolbar: `SciToolbarComponent` (`<sci-toolbar>`)

Selector: `sci-toolbar` (sets `[attr.name]` on host). Automatically installs accelerators for all contributed items.

| Member | Kind | Type | Default |
|---|---|---|---|
| `name` | required input | `` `toolbar:${string}` `` | — |
| `orientation` | input | `'horizontal' \| 'vertical'` | `'horizontal'` |
| `context` | input | `Map<string, unknown>` | — |
| `acceleratorTarget` | input | `MaybeArray<Element \| ElementRef<Element>>` | `Document` (or provider) |
| `popoverViewContainerRef` | input | `ViewContainerRef` | host `ViewContainerRef` |
| `menuOpen` | readonly signal | `Signal<boolean>` | `false` |

Hide an empty toolbar via CSS: `sci-toolbar:empty { display: none; }`.

### `SciToolbarFactory` (inside `toolbar:*` contributions)

- `addToolbarButton(descriptor: SciToolbarButtonDescriptor): this` — Button or toggle (set `checked?: MaybeSignal<boolean>`). Supports `name`, `icon`, `label`, `tooltip`, `accelerator`, `disabled`, `visible`, `cssClass`, `attributes`, `onSelect`.
- `addToolbarSplitButton(descriptor, menuFactoryFn?): this` — Primary action button + dropdown menu.
- `addToolbarMenu(descriptor: SciToolbarMenuDescriptor, menuFactoryFn?): this` — Dropdown menu button (`visualMenuIndicator?: boolean`, default `true`).
- `addToolbarControl(descriptor: SciToolbarControlDescriptor): this` — Custom Angular component (`component`, `bindings?: Binding[]`, `injector?`, `providers?`, `tooltip?`, `visible?`, `cssClass?`, `attributes?`).
- `addToolbarSplitControl(descriptor, menuFactoryFn?): this` — Custom control + dropdown menu.
- `addGroup(groupFactoryFn)` or `addGroup(descriptor: SciToolbarGroupDescriptor, groupFactoryFn?): this` — Groups items visually; name as `toolbar:...` for external contributions or relative positioning.

```ts
contributeMenu('toolbar:main', toolbar => toolbar
  .addToolbarButton({icon: 'undo', tooltip: 'Undo', accelerator: {ctrl: true, key: 'z'}, onSelect: () => undo()})
  .addGroup({name: 'toolbar:clipboard'}, group => group
    .addToolbarSplitButton(
      {icon: 'content_paste', tooltip: 'Paste', onSelect: () => paste()},
      menu => menu
        .addMenuItem({label: 'Paste Plain Text', onSelect: () => pastePlain()}),
    ),
  )
  .addToolbarControl({
    component: FilterFieldComponent,
    bindings: [inputBinding('placeholder', signal('Filter...'))],
  }),
);
```

## Menubar: `SciMenubarComponent` (`<sci-menubar>`)

Selector: `sci-menubar` (sets `[attr.name]` on host). Automatically installs accelerators for all contributed menus.

| Member | Kind | Type | Default |
|---|---|---|---|
| `name` | required input | `` `menubar:${string}` `` | — |
| `context` | input | `Map<string, unknown>` | — |
| `acceleratorTarget` | input | `MaybeArray<Element \| ElementRef<Element>>` | `Document` (or provider) |
| `viewContainerRef` | input | `ViewContainerRef` | host `ViewContainerRef` |

### `SciMenubarFactory`

- `addMenu(descriptor: SciMenubarMenuDescriptor, menuFactoryFn: (menu: SciMenuFactory) => void): this`
  - `descriptor`: `{name?: \`menuitem:${string}\`, label: MaybeSignal<Translatable>, visible?, cssClass?, attributes?, menu?: SciMenuDescriptor['menu']}`

```ts
contributeMenu('menubar:app', menubar => menubar
  .addMenu({label: 'File'}, menu => menu
    .addMenuItem({label: 'Save', accelerator: {ctrl: true, key: 's'}, onSelect: () => save()}),
  ),
);
```
```html
<sci-menubar name="menubar:app"/>
```

## Keyboard Accelerators: `installMenuAccelerators()`

`SciToolbarComponent` and `SciMenubarComponent` install accelerators automatically. For standalone popover/context menus (`menu:*`), call `installMenuAccelerators`:

```ts
installMenuAccelerators('menu:contextmenu', {
  target: inject(ElementRef), // Element | ElementRef | array, or a Signal thereof (e.g., viewChild); defaults to Document (or provideMenuAcceleratorTargetProvider)
  context: new Map([['scope', 'editor']]),
  injector: customInjector,
});
```

`SciKeyboardAccelerator`: `{key: string; ctrl?: boolean; shift?: boolean; alt?: boolean; location?: 'numpad' | 'left' | 'right'}`.
- On macOS, `ctrl: true` matches `Cmd` (`metaKey`) or `Ctrl`.
- A modifier (`ctrl`, `alt`, or `shift`) is required unless `key` is `F1`–`F20` or `Delete`.
- Key events originating from text inputs are ignored automatically.

## Environment Providers & Adapters

Register in component, route, or application `providers` (hierarchical across injectors):

- `provideMenuContextProvider((callingInjector) => MaybeSignal<Map<string, unknown> | undefined>)` — Provides inherited context to all menu locations & contributions in this injector scope (also provides a scoped `SciMenuService`).
- `provideMenuInjectionContextProvider((context) => Provider[])` — Exposes additional DI tokens injectable inside `contributeMenu` factory functions for a given context.
- `provideMenuAcceleratorTargetProvider((callingInjector) => MaybeSignal<MaybeArray<Element | ElementRef<Element>> | undefined>)` — Sets default accelerator target(s) for menu locations in scope.
- `SciMenuAdapter` — Abstract class for integrators to intercept `contributeMenu`, `menuContributions`, `menuItems`, `openMenu`, `closeMenus`, and `accelerators` via a middleware chain (`next: SciMenuAdapterChain`).

## Styling CSS Custom Properties

- **Menu (`sci-menu`):** `--sci-menu-font-size`, `--sci-menu-border-radius`, `--sci-menu-min-width`, `--sci-menu-submenu-min-width`, `--sci-menu-item-size` (default `16px`, scales font & padding), `--sci-menu-item-cursor`, `--sci-menu-item-text-color`, `--sci-menu-item-text-color-disabled`, `--sci-menu-item-background-color-hover`, `--sci-menu-item-background-color-active`, `--sci-menu-item-border-radius`, `--sci-menu-item-outline-width`, `--sci-menu-item-accelerator-text-color`, `--sci-menu-item-active-indicator-size`, `--sci-menu-item-active-indicator-background-color`, `--sci-menu-item-active-indicator-border-radius`, `--sci-menu-group-header-font-family`, `--sci-menu-group-header-font-size`, `--sci-menu-group-header-font-weight`, `--sci-menu-group-header-text-color`, `--sci-menu-filter-outline-width`, `--sci-menu-filter-outline-radius`.
- **Toolbar (`sci-toolbar`):** `--sci-toolbar-font-size`, `--sci-toolbar-item-size` (default `16px`), `--sci-toolbar-item-cursor`, `--sci-toolbar-item-text-color`, `--sci-toolbar-item-text-color-disabled`, `--sci-toolbar-item-background-color`, `--sci-toolbar-item-background-color-hover`, `--sci-toolbar-item-background-color-active`, `--sci-toolbar-item-background-color-checked`, `--sci-toolbar-item-border-radius`, `--sci-toolbar-item-border-color-hover`, `--sci-toolbar-item-border-color-checked`, `--sci-toolbar-item-outline-width`, `--sci-toolbar-item-menu-indicator-color`, `--sci-toolbar-item-menu-indicator-color-disabled`, `--sci-toolbar-item-menu-indicator-size`.
- **Menubar (`sci-menubar`):** `--sci-menubar-font-size`, `--sci-menubar-item-size`, `--sci-menubar-item-cursor`, `--sci-menubar-item-border-radius`, `--sci-menubar-item-background-color-hover`, `--sci-menubar-item-background-color-active`, `--sci-menubar-item-outline-width`.
