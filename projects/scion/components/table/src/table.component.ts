/*
 * Copyright (c) 2018-2026 Swiss Federal Railways
 *
 * This program and the accompanying materials are made
 * available under the terms of the Eclipse Public License 2.0
 * which is available at https://www.eclipse.org/legal/epl-2.0/
 *
 * SPDX-License-Identifier: EPL-2.0
 */

import {Component, computed, DestroyRef, effect, ElementRef, inject, input, output, Provider, Signal, untracked, viewChild, viewChildren, ViewEncapsulation} from '@angular/core';
import {SciTable, SciTableEvent, skeletonRowId} from './table.model';
import {ɵSCI_TABLE, ɵSciTable} from './ɵtable.model';
import {SciScrollbarComponent} from '@scion/components/viewport';
import {dimension} from '@scion/components/dimension';
import {SciTableSelectionService} from './table-selection.service';
import {SciTableRowComponent} from './table-row/table-row.component';
import {SciTableKeyboardNavigatorDirective} from './table-keyboard-navigator.directive';
import {SciTableColumnSplittersComponent} from './table-column-splitters/table-column-splitters.component';
import {SciTextPipe} from '@scion/components/text';
import {SciThrobberComponent} from '@scion/components/throbber';
import {SciTableGridComponent} from './table-grid.component';
import {SciTableBodyComponent} from './table-body.component';
import {SciTableHeaderComponent} from './table-header/table-header.component';
import {SciAttributesDirective, ɵisEventFromInput} from '@scion/components/common';
import {SciIconComponent} from '@scion/components/icon';
import {contributeMenu, installMenuAccelerators, SciMenuRef, SciMenuService, SciToolbarComponent} from '@scion/components/menu';
import {UUID} from '@scion/toolkit/uuid';
import {SciTableColumnsComponent} from './table-columns/table-columns.component';

/**
 * Provides a table to display tabular or hierarchical data.
 *
 * ### Usage
 *
 * Create a table using the `table()` function, passing a signal containing the items to display in the table and a factory function to define the columns.
 * Alternatively, pass a descriptor to display a tree structure, configure a custom datasource, or set additional options.
 *
 * ```ts
 * import {SciTableComponent, table} from '@scion/components/table';
 * import {httpResource} from '@angular/common/http';
 *
 * // Load data to display in the table.
 * const users = httpResource<User[]>(() => '/api/users', {defaultValue: []});
 *
 * // Create the table and pass data.
 * const userTable = table(users.value, table => table
 *   .addNumberColumn('ID', user => user.id)
 *   .addStringColumn('Name', user => user.name)
 *   .addBooleanColumn('Inactive', user => user.inactive)
 *   .addDateColumn('Expiration', user => user.expiration),
 * );
 * ```
 *
 * In the HTML, bind the created table instance to `<sci-table>` and assign it a name.
 * The name must start with the `table:` prefix and is used to store user settings.
 *
 * ```html
 * <sci-table name="table:users" [table]="userTable"/>
 * ```
 *
 * ### Fixed Row Height
 *
 * All rows in the table must have equal height, which is `2em` by default. The height can be changed per table using the CSS variable `--sci-table-row-height`.
 *
 * ```scss
 * sci-table {
 *   --sci-table-row-height: 30px;
 * }
 * ```
 *
 * ### Styling
 *
 * The appearance of the table can be customized using the following CSS variables, either globally in the `:root` or at the table level.
 *
 * - `--sci-table-inset`
 * - `--sci-table-gridline-color`
 * - `--sci-table-header-height`
 * - `--sci-table-header-cursor`
 * - `--sci-table-header-background-color`
 * - `--sci-table-header-background-color-hover`
 * - `--sci-table-header-font-family`
 * - `--sci-table-header-font-size`
 * - `--sci-table-header-font-weight`
 * - `--sci-table-header-text-color`
 * - `--sci-table-header-column-divider`
 * - `--sci-table-row-height`
 * - `--sci-table-row-indent`
 * - `--sci-table-row-background-color-hover`
 * - `--sci-table-row-background-color-selected`
 * - `--sci-table-row-border-radius`
 * - `--sci-table-row-outline-color`
 * - `--sci-table-row-outline-width`
 * - `--sci-table-row-outline-style`
 * - `--sci-table-row-action-background-color`
 * - `--sci-table-row-action-padding`
 * - `--sci-table-row-action-border`
 * - `--sci-table-row-action-border-radius`
 * - `--sci-table-cell-padding-inline`
 *
 * @experimental since 22.3.0; API and behavior may change in any version without notice.
 */
@Component({
  selector: 'sci-table',
  templateUrl: './table.component.html',
  styleUrl: './table.component.scss',
  encapsulation: ViewEncapsulation.ShadowDom,
  host: {
    '[attr.name]': 'name()', // Public API: Enables selecting the table by name in CSS (also if the table has a dynamic name input binding)
    '[style.--ɵsci-table-scrolling]': 'table().scrolling() ? `true` : null',
    '[style.--ɵsci-table-resizing]': 'table().resizing() ? `true` : null',
  },
  imports: [
    SciTableHeaderComponent,
    SciTableGridComponent,
    SciTableBodyComponent,
    SciTableRowComponent,
    SciTableColumnSplittersComponent,
    SciTableKeyboardNavigatorDirective,
    SciAttributesDirective,
    SciScrollbarComponent,
    SciTextPipe,
    SciThrobberComponent,
    SciIconComponent,
    SciToolbarComponent,
    SciTableColumnsComponent,
  ],
  providers: [
    provideSciTable(),
    SciTableSelectionService,
  ],
})
export class SciTableComponent<T = unknown, ID = T> {

  /**
   * Specifies a unique table identifier, used as the key for storing user preferences.
   */
  public readonly name = input.required<`table:${string}`>();

  /**
   * Specifies the table definition and datasource.
   */
  public readonly table = input.required({transform: (table: SciTable<ID>) => table as ɵSciTable<T, ID>});

  /**
   * Emits when the user double-clicks a row or presses `Enter` on selected rows.
   */
  public readonly primaryAction = output<SciTableEvent<ID>>();

  private _contextMenuRef?: SciMenuRef;
  private readonly _contextMenuName = `menu:${UUID.randomUUID()}` as const;

  private readonly _menuService = inject(SciMenuService);
  private readonly _host = inject(ElementRef).nativeElement as HTMLElement;

  private readonly _verticalViewport = viewChild.required('vertical_viewport', {read: ElementRef}) as Signal<ElementRef<HTMLElement>>;
  private readonly _horizontalViewport = viewChild.required('horizontal_viewport', {read: ElementRef}) as Signal<ElementRef<HTMLElement>>;
  private readonly _tableHeader = viewChild(SciTableHeaderComponent, {read: ElementRef});
  private readonly _tableBody = viewChild.required(SciTableBodyComponent, {read: ElementRef});
  private readonly _tableInsetSyntheticElement = viewChild.required<ElementRef<HTMLElement>>('table_inset_synthetic_element');
  private readonly _itemSizeSyntheticElement = viewChild.required<ElementRef<HTMLElement>>('item_size_synthetic_element');
  private readonly _cellPaddingSyntheticElement = viewChild.required<ElementRef<HTMLElement>>('cell_padding_synthetic_element');
  private readonly _rowActionToolbar = viewChild.required(SciToolbarComponent);
  private readonly _rowActionToolbarElement = viewChild.required(SciToolbarComponent, {read: ElementRef});

  protected readonly rows = viewChildren(SciTableRowComponent);
  protected readonly rowActionToolbarName = `toolbar:${UUID.randomUUID()}` as const;
  protected readonly rowActionsVisible = this.computeRowActionsVisible();

  constructor() {
    this.connectToModel();
    this.scrollActiveRowIntoViewport();
    this.installContextMenu();
    this.installRowActions();
  }

  protected onRowPrimaryAction(event: SciTableEvent<ID>): void {
    this.primaryAction.emit(event);
    event.items.forEach(item => this.table().toggleRow(item));
  }

  protected onRetry(): void {
    this.table().reloadFailed();
  }

  protected async onContextMenuOpen(event: PointerEvent): Promise<void> {
    if (this.table().contextMenu === undefined || ɵisEventFromInput(event) || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    const menuRef = this._contextMenuRef = this.openContextMenu(event);

    menuRef.onClose(() => {
      if (menuRef === this._contextMenuRef) {
        this._contextMenuRef = undefined;
      }
    });
  }

  protected onTableBodyClick(event: PointerEvent): void {
    if (event.target === this._tableBody().nativeElement) {
      this.table().updateSelectedItems(() => new Set());
    }
  }

  protected onRowActionToolbarClick(): void {
    this.table().setActiveItem(this.table().hoveredRow()!.id as ID);
  }

  protected onRowActionToolbarWheel(event: WheelEvent): void {
    // Enable scrolling when hovering toolbar.
    const delta = event.deltaY;
    event.preventDefault();

    if (event.shiftKey) {
      this._horizontalViewport().nativeElement.scrollBy({left: delta, behavior: 'smooth'});
    }
    else {
      this._verticalViewport().nativeElement.scrollBy({top: delta, behavior: 'smooth'});
    }
  }

  protected onToolbarMouseLeave(event: MouseEvent): void {
    const next = event.relatedTarget;

    // Do not unset hovered row when hovering a row.
    if (next instanceof Element && next.closest('sci-table-row')) {
      return;
    }

    // Do not unset hovered row when hovering a column resize splitter.
    if (next instanceof Element && next.closest('sci-splitter')) {
      return;
    }

    // Do not unset hovered row toolbar menu is open.
    if (this.table().tableViewRef()?.rowActionToolbar.menuOpen()) {
      return;
    }

    this.table().hoveredIndex.set(-1);
  }

  private connectToModel(): void {
    const verticalViewportDimension = dimension(this._verticalViewport);
    const horizontalViewportDimension = dimension(this._horizontalViewport);
    const tableHeaderDimension = dimension(this._tableHeader);
    const cellPadding = dimension(this._cellPaddingSyntheticElement);
    const itemSizeDimension = dimension(this._itemSizeSyntheticElement);
    const tableInsetSyntheticElement = dimension(this._tableInsetSyntheticElement);

    effect(onCleanup => {
      const name = this.name();
      const table = this.table();
      const viewport = this._verticalViewport().nativeElement;
      const rowActionToolbar = this._rowActionToolbar();

      untracked(() => {
        table.connect(name, {
          viewport: viewport,
          viewportHeight: computed(() => verticalViewportDimension().clientHeight),
          viewportWidth: computed(() => horizontalViewportDimension().clientWidth),
          viewportClientWidth: computed(() => verticalViewportDimension().offsetWidth + 2 * tableInsetSyntheticElement().offsetWidth),
          headerHeight: computed(() => tableHeaderDimension()?.offsetHeight ?? 0),
          cellPadding: computed(() => cellPadding().offsetWidth),
          itemHeight: computed(() => itemSizeDimension().offsetHeight),
          rowActionToolbar,
          scrollToTop: () => viewport.scrollTo({top: 0}),
        });
        onCleanup(() => table.disconnect());
      });
    });
  }

  private scrollActiveRowIntoViewport(): void {
    effect(() => {
      const activeItem = this.table().activeItem();
      if (activeItem === undefined) {
        return;
      }

      untracked(() => {
        const viewport = this._verticalViewport().nativeElement;
        const viewportHeight = this.table().tableViewRef()?.viewportHeight() ?? 0;
        const itemHeight = this.table().tableViewRef()?.itemHeight() ?? 0;
        const activeIndex = this.table().rowIndexById().get(activeItem) ?? -1;

        const activeRowTop = activeIndex * itemHeight;
        const activeRowBottom = activeRowTop + itemHeight;
        const scrollTop = viewport.scrollTop;
        const scrollBottom = scrollTop + viewportHeight;

        if (activeRowTop < scrollTop) {
          viewport.scrollTop = activeRowTop;
        }
        else if (activeRowBottom > scrollBottom) {
          viewport.scrollTop = activeRowBottom - viewportHeight;
        }
      });
    });
  }

  private installContextMenu(): void {
    contributeMenu(this._contextMenuName, menu => this.table().contextMenu?.(menu, this.table().selectedItems(), this.table().activeItem()));
    installMenuAccelerators(this._contextMenuName, {target: this._tableBody});

    // Close context menu when the table is destroyed.
    inject(DestroyRef).onDestroy(() => this._contextMenuRef?.close());

    // Close context menu on scroll.
    effect(() => {
      this.table().scrollTop();
      untracked(() => this._contextMenuRef?.close());
    });
  }

  private openContextMenu(event: PointerEvent): SciMenuRef {
    const openedViaContextMenuKey = event.button === -1;

    if (openedViaContextMenuKey) {
      return this._menuService.open(this._contextMenuName, {anchor: this._host, align: 'center'});
    }

    if (event.target === this._tableBody().nativeElement) {
      this.table().updateSelectedItems(() => new Set());
    }

    return this._menuService.open(this._contextMenuName, {anchor: event});
  }

  private installRowActions(): void {
    contributeMenu(this.rowActionToolbarName, toolbar => {
      const rowActionsFactoryFn = this.table().rowActions;
      if (!rowActionsFactoryFn) {
        return;
      }

      const hoveredRow = this.table().hoveredRow();
      if (!hoveredRow || hoveredRow.id === skeletonRowId) {
        return;
      }

      rowActionsFactoryFn(toolbar, hoveredRow.item, hoveredRow.index);
    });
  }

  private computeRowActionsVisible(): Signal<boolean> {
    const toolbarSize = dimension(this._rowActionToolbarElement);
    const cellPadding = dimension(this._cellPaddingSyntheticElement);

    return computed(() => {
      const toolbarWidth = toolbarSize().offsetWidth;
      const viewportClientWidth = this.table().tableViewRef()?.viewportClientWidth?.() ?? 0;
      const scrolledIntoView = this.table().hoveredRow()?.scrolledIntoView() ?? false;
      // The toolbar initially has a width of 0 until its dimensions have been calculated.
      // Keep it hidden until then to prevent flickering when initially displayed.
      return toolbarWidth !== 0 && toolbarWidth + 2 * cellPadding().offsetWidth <= viewportClientWidth && scrolledIntoView;
    });
  }
}

function provideSciTable(): Provider {
  return {
    provide: ɵSCI_TABLE,
    useFactory: () => inject(SciTableComponent).table,
  };
}
