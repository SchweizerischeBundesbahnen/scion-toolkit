/*
 * Copyright (c) 2018-2026 Swiss Federal Railways
 *
 * This program and the accompanying materials are made
 * available under the terms of the Eclipse Public License 2.0
 * which is available at https://www.eclipse.org/legal/epl-2.0/
 *
 * SPDX-License-Identifier: EPL-2.0
 */

import {Injector, Signal, WritableSignal} from '@angular/core';
import {SciTableDatasourceProvider, SciTableSortCriterion} from './table-datasource';
import {SciComponentDescriptor, SciTemplateDescriptor} from '@scion/components/common';
import {SciMenuFactory, SciToolbarFactory} from '@scion/components/menu';
import {SciTableRowBindingFactoryFn, SciTableRowBindings} from './table-row-binding';
import {SciTableColumnFactoryFn} from './table.factory';
import {SciDateValue} from './table-date-column.model';
import {SciTableColumnFilterMatcherFn, SciTableColumnSortComparatorFn} from './table-column.factory';
import {MaybeArray} from '@scion/toolkit/types';
import {Translatable} from '@scion/components/text';
import {SciEnumValue} from './table-enum-column.model';

/**
 * Represents supported column types of {@link SciTableComponent}.
 */
export type SciTableColumnType = 'string' | 'number' | 'boolean' | 'date' | 'icon' | 'enum' | 'component' | 'template';

/**
 * Represents a descriptor to configure {@link SciTableComponent}.
 *
 * Defines the columns, datasource, and display options. Requires at minimum a datasource and columns.
 */
export interface SciTableDescriptor<T, ID = T> {
  /**
   * Specifies the datasource to provide data to {@link SciTable}.
   *
   * Create a datasource using the {@link provideTableDatasource} function and pass a signal containing the items.
   * For a tree structure, additionally pass a child selector to the datasource.
   *
   * As a convenience for non-hierarchical tables, an array signal can be used directly as the datasource.
   *
   * @example - Usage
   * ```ts
   * import {table} from '@scion/components/table';
   * import {httpResource} from '@angular/common/http';
   *
   * const users = httpResource<User[]>(() => '/api/users', {defaultValue: []});
   *
   * table({
   *   datasource: users.value,
   *   columns: table => table.addStringColumn('Name', user => user.name),
   * });
   * ```
   *
   * @example - Displaying hierarchical data
   * ```ts
   * import {table, provideTableDatasource} from '@scion/components/table';
   * import {httpResource} from '@angular/common/http';
   *
   * const users = httpResource<User[]>(() => '/api/users', {defaultValue: []});
   *
   * table({
   *   datasource: provideTableDatasource(users.value, user => user.children),
   *   columns: table => table.addStringColumn('Name', user => user.name),
   * });
   * ```
   *
   * @see provideTableDatasource
   */
  datasource: Signal<T[]> | SciTableDatasourceProvider<T, ID>;

  /**
   * Configures the table columns.
   *
   * @example
   * ```ts
   * import {table} from '@scion/components/table';
   *
   * table({
   *   datasource: data,
   *   columns: table => table
   *     .addStringColumn('Name', item => item.name)
   *     .addNumberColumn('Age', item => item.age),
   * });
   * ```
   *
   * The function:
   * - Runs in a reactive context and re-evaluates when tracked signals change.
   * - Can call `inject` to get required dependencies.
   */
  columns: SciTableColumnFactoryFn<T>;

  /**
   * Controls whether the user can sort rows by clicking column headers. Defaults to `true`.
   */
  sortable?: boolean;

  /**
   * Controls whether the user can resize columns. Defaults to `true`.
   */
  resizable?: boolean;

  /**
   * Controls whether the column filters are displayed. Defaults to `false`.
   *
   * Does not affect filtering via {@link SciTable.filter}.
   */
  filterable?: boolean;

  /**
   * Controls whether the user can select a single row (`single`), multiple rows (`multi`), or no rows (`false`). Defaults to `multi`.
   *
   * Does not affect selection via {@link SciTable.select}.
   */
  selectable?: 'single' | 'multi' | false;

  /**
   * Controls whether column headers are displayed. Defaults to `true`.
   */
  showHeader?: boolean;

  /**
   * Controls whether column headers are wrapped if they overflow. Defaults to `false`.
   *
   * If not wrapped, the headers are truncated and ellipsis are shown on overflow.
   */
  wrapHeader?: boolean;

  /**
   * @internal Not Public API yet
   *
   * TODO [dwi] Consider renaming to initialSortOrder
   */
  sortBy?: Array<`column:${string}` | SciTableSortCriterion>;

  /**
   * Configures actions to show when hovering over a row.
   *
   * @example
   * ```ts
   * import {table} from '@scion/components/table';
   *
   * table({
   *   datasource: data,
   *   columns: table => ...,
   *   rowActions: (toolbar, item) => toolbar.addToolbarButton({
   *     icon: 'delete',
   *     onSelect: () => ...,
   *   }),
   * });
   * ```
   *
   * Keyboard accelerators are not supported for row actions, as row actions are only available when hovering over a row.
   * To make a row action accessible via keyboard accelerator, register the corresponding action in the {@link SciTableDescriptor.contextMenu} as well.
   *
   * @example
   * ```ts
   * import {table} from '@scion/components/table';
   *
   * table({
   *   datasource: data,
   *   columns: table => ...,
   *   rowActions: (toolbar, item) => toolbar.addToolbarButton({
   *     icon: 'delete',
   *     accelerator: {key: 'Delete'},
   *     onSelect: () => ...,
   *   }),
   *   contextMenu: (menu, selection) => menu.addMenuItem({
   *     label: 'Delete',
   *     accelerator: {key: 'Delete'},
   *     onSelect: () => ...,
   *   }),
   * });
   * ```
   *
   * The function:
   * - Is called per item with a {@link SciToolbarFactory} to contribute actions.
   * - Runs in a reactive context and re-evaluates when tracked signals change.
   * - Can call `inject` to get required dependencies.
   */
  rowActions?: SciTableRowActionFactoryFn<T>;

  /**
   * Configures a context menu displayed when right-clicking selected rows.
   *
   * @example
   * ```ts
   * import {table} from '@scion/components/table';
   *
   * table({
   *   datasource: data,
   *   columns: table => ...,
   *   contextMenu: (menu, selection, activeItem) => menu.addMenuItem({
   *     label: 'Delete',
   *     icon: 'delete',
   *     accelerator: {key: 'Delete'},
   *     onSelect: () => ...,
   *   }),
   * });
   * ```
   *
   * The function:
   * - Is called when selected items change with a {@link SciMenuFactory} to contribute menu items.
   * - Runs in a reactive context and re-evaluates when tracked signals change.
   * - Can call `inject` to get required dependencies.
   */
  contextMenu?: SciTableContextMenuFactoryFn<ID>;

  /**
   * Configures row bindings for table rows.
   *
   * Row bindings enable associating metadata and icons with a row. Metadata includes CSS shadow parts, CSS classes, and HTML attributes.
   *
   * @example
   * ```ts
   * import {table} from '@scion/components/table';
   *
   * table({
   *   datasource: data,
   *   columns: table => ...,
   *   rowBindings: (bindings, item, index) => bindings
   *     .addIconBinding('account_circle')
   *     .addPartBinding(index % 2 === 0 ? 'row:even' : 'row:odd')
   *     .addAttributeBinding('data-id', item.id)
   *     .addClassBinding(item.inactive ? 'inactive' : undefined),
   * });
   * ```
   *
   * Part attribute bindings make a row stylable by associating its cells with one or more HTML part attributes that can be referenced in CSS using the `::part()` CSS pseudo-element selector.
   *
   * ```scss
   * sci-table::part(row\:even row\:not\:selected) {
   *   background-color: lightgray;
   * }
   * ```
   *
   * The function:
   * - Is called per item with a {@link SciTableRowBindingFactory} to register bindings.
   * - Runs in a reactive context and re-evaluates when tracked signals change.
   * - Can call `inject` to get required dependencies.
   *
   * @param bindings - Factory providing methods to register row bindings.
   * @param item - Item associated with the row.
   * @param index - Index of the row, zero-based.
   */
  rowBindings?: SciTableRowBindingFactoryFn<T>;

  /**
   * Specifies the number of items to render before and after the viewport. Defaults to 10.
   */
  bufferSize?: number;

  /**
   * Specifies the number of items to load per page. Defaults to 50.
   */
  pageSize?: number;
  /**
   * Computes a unique and stable identity for items in the table.
   *
   * Defaults to the item object reference. Used to identify items when loading data from the datasource and when tracking table selection.
   */
  trackBy?: (item: T) => ID;

  /**
   * Specifies an injector used to create the table. Defaults to the current injection context.
   * The table is disposed when the passed injector is destroyed.
   */
  injector?: Injector;
}

/**
 * Represents a table for {@link SciTableComponent}.
 *
 * Can be constructed using the {@link table} function.
 * Use to bind to `<sci-table>` and interact with the table.
 *
 * @see table
 * @see SciTableComponent
 */
export interface SciTable<ID = unknown> {
  /**
   * Provides the active item, if any.
   *
   * The active item may differ from the selected items and is used as the target for keyboard navigation.
   */
  readonly activeItem: Signal<ID | undefined>;

  /**
   * Provides the selected items.
   */
  readonly selectedItems: Signal<Array<ID>>;

  /**
   * Controls whether the column filters are displayed.
   *
   * Initialized from {@link SciTableDescriptor.filterable}. Defaults to `false`.
   * Does not affect filtering via {@link SciTable.filter}.
   */
  readonly filterable: WritableSignal<boolean>;

  /**
   * Controls whether column headers are displayed.
   *
   * Initialized from {@link SciTableDescriptor.showHeader}. Defaults to `true`.
   */
  readonly showHeader: WritableSignal<boolean>;

  /**
   * Controls whether column headers are wrapped if they overflow.
   *
   * If not wrapped, the headers are truncated with an ellipsis on overflow.
   * Initialized from {@link SciTableDescriptor.wrapHeader}. Defaults to `false`.
   */
  readonly wrapHeader: WritableSignal<boolean>;

  /**
   * Controls whether the user can sort rows by clicking column headers.
   *
   * Initialized from {@link SciTableDescriptor.sortable}. Defaults to `true`.
   */
  readonly sortable: WritableSignal<boolean>;

  /**
   * Controls whether the user can resize columns.
   *
   * Initialized from {@link SciTableDescriptor.resizable}. Defaults to `true`.
   */
  readonly resizable: WritableSignal<boolean>;

  /**
   * Controls whether the user can select a single row (`single`), multiple rows (`multi`), or no rows (`false`).
   *
   * Initialized from {@link SciTableDescriptor.selectable}. Defaults to `multi`.
   * Does not affect selection via {@link SciTable.select}.
   */
  readonly selectable: WritableSignal<'single' | 'multi' | false>;

  /**
   * Filters items cross-column, ignoring {@link SciTableDescriptor.filterable} and {@link SciTableColumnDescriptor.filterable} settings.
   */
  filter(text: string | null): void;

  /**
   * Selects the specified rows, replacing the current selection.
   *
   * Expands parent rows for table tree (hierarchical) datasource.
   *
   * @param id - ID or IDs of the rows to select, or an empty array to clear the selection.
   */
  select(id: MaybeArray<ID>): void;

  /**
   * Expands all rows in the tree. Only for table tree (hierarchical) datasource.
   */
  expandAll(): void;

  /**
   * Collapses all rows in the tree. Only for table tree (hierarchical) datasource.
   */
  collapseAll(): void;
}

export interface SciTableColumn<T = unknown, VALUE = unknown, FILTER = VALUE> {
  type: SciTableColumnType;
  name: `column:${string}`;
  header: {
    icon: string | undefined;
    label: Signal<string> | undefined;
    tooltip: Signal<string> | undefined;
  };
  sortable: Signal<boolean>;
  filterable: Signal<boolean>;
  resizable: Signal<boolean>;
  padding: boolean;
  width: Signal<string>;
  minWidth: number;
  resizing: WritableSignal<boolean>;
  hoveringSplitter: WritableSignal<boolean>;
  location: {x: number; width: number};
  compare: SciTableColumnSortComparatorFn<T, VALUE>;
  matches: SciTableColumnFilterMatcherFn<T, VALUE, FILTER>;
}

export interface SciStringColumn<T = unknown> extends SciTableColumn<T, string> {
  type: 'string';
  value: (item: T) => Signal<string | undefined>;
}

export interface SciNumberColumn<T = unknown> extends SciTableColumn<T, number> {
  type: 'number';
  value: (item: T) => Signal<number | undefined>;
  format: Signal<Intl.NumberFormat>;
}

export interface SciDateColumn<T = unknown> extends SciTableColumn<T, SciDateValue, string> {
  type: 'date';
  value: (item: T) => Signal<SciDateValue | undefined>;
}

export interface SciEnumColumn<T = unknown> extends Omit<SciTableColumn<T, SciEnumValue, SciEnumValueLike[] | string>, 'filterable'> { // `string` for table filter
  type: 'enum';
  value: (item: T) => Signal<SciEnumValue | undefined>;
  filterable: Signal<'single' | 'multi' | false>;
  enumeration: Signal<SciEnumColumnValues>;
  format: {
    icon: boolean;
    label: boolean;
    filter: {
      icon: boolean;
    };
  };
  referenceType: SciTableColumnType | undefined;
}

export interface SciComponentColumn<T = unknown> extends SciTableColumn<T, void, string> {
  type: 'component';
  component: (item: T) => SciComponentDescriptor;
}

export interface SciTemplateColumn<T = unknown> extends SciTableColumn<T, void, string> {
  type: 'template';
  template: (item: T) => SciTemplateDescriptor;
}

export type SciTableColumnLike<T = unknown> = SciStringColumn<T> | SciNumberColumn<T> | SciDateColumn<T> | SciEnumColumn<T> | SciComponentColumn<T> | SciTemplateColumn<T>;

export const skeletonRowId = Symbol('SKELETON_ROW');

/**
 * Mapped row, used as display state.
 */
export interface SciTableRow<T, ID> {
  index: number;
  item: T;
  id: ID | typeof skeletonRowId;
  level?: number;
  parentId?: ID;
  cells: SciTableCellLike[];
  bindings: SciTableRowBindings;
  active: Signal<boolean>;
  selected: Signal<boolean>;
  hovered: Signal<boolean>;
  expanded: Signal<boolean>;
  hasChildren: Signal<boolean>;
  scrolledIntoView: Signal<boolean>;
}

export interface SciStringCell {
  type: 'string';
  column: SciStringColumn;
  value: Signal<string | undefined>;
}

export interface SciNumberCell {
  type: 'number';
  column: SciNumberColumn;
  value: Signal<number | undefined>;
}

export interface SciDateCell {
  type: 'date';
  column: SciDateColumn;
  value: Signal<SciDateValue | undefined>;
}

export interface SciEnumCell {
  type: 'enum';
  column: SciEnumColumn;
  value: Signal<SciEnumValue | undefined>;
}

export interface SciComponentCell {
  type: 'component';
  column: SciComponentColumn;
  component: SciComponentDescriptor;
}

export interface SciTemplateCell {
  type: 'template';
  column: SciTemplateColumn;
  template: SciTemplateDescriptor;
}

export type SciTableCellLike = SciStringCell | SciNumberCell | SciDateCell | SciEnumCell | SciComponentCell | SciTemplateCell;

export interface SciTableCellContext<T = unknown, VALUE = unknown> {
  item: T;
  value: VALUE;
}

/**
 * Signature of a function to contribute row actions.
 *
 * Called per item with a {@link SciToolbarFactory} to contribute actions.
 *
 * The function:
 * - Runs in a reactive context and re-evaluates when tracked signals change.
 * - Can call `inject` to get required dependencies.
 */
export type SciTableRowActionFactoryFn<T> = (toolbar: SciToolbarFactory, item: T, index: number) => void;

/**
 * Signature of a function to contribute menu items to a context menu.
 *
 * Called on selection change with a {@link SciMenuFactory} to contribute menu items to the context menu.
 *
 * The function:
 * - Runs in a reactive context and re-evaluates when tracked signals change.
 * - Can call `inject` to get required dependencies.
 */
export type SciTableContextMenuFactoryFn<ID> = (menu: SciMenuFactory, selection: ID[], activeItem: ID | undefined) => void;

/**
 * Represents an event emitted by {@link SciTableComponent}.
 */
export interface SciTableEvent<ID> {
  /**
   * The native browser event (`MouseEvent` or `KeyboardEvent`) that triggered the action.
   */
  sourceEvent: MouseEvent | KeyboardEvent;
  /**
   * The items associated with the action.
   */
  items: ID[];
}

/**
 * Represents the header of a table column, defined as a {@link Translatable} or an object with an optional icon, label, and tooltip.
 *
 * The label can be text or a translation key. A translation key starts with the percent symbol (`%`) and may include parameters in matrix notation for text interpolation.
 * SCION uses text providers to resolve translation keys. A text provider can be registered using {@link provideTextProvider}.
 *
 * SCION uses icon providers to render icons. An icon provider can be registered using {@link provideIconProvider}.
 *
 * Defaults to a Material icon provider if the application has not registered an icon provider, interpreting the icon as a Material Icon font ligature.
 * Refer to https://fonts.google.com/icons for available Material icons and instructions on including the Material icon font.
 */
export type SciColumnHeaderLike = Translatable | {icon?: string; label?: Translatable; tooltip?: Translatable};

/**
 * An ISO 8601 date/time string, milliseconds since the UTC epoch, or a {@link Date} object.
 */
export type SciDateLike = string | number | Date;

/**
 * Supported data types for enumeration values used in an enum column.
 */
export type SciEnumValueLike = string | number | boolean;

/**
 * Defines the enumeration entries of an enum column.
 *
 * The array order determines the sort order of the enumeration.
 *
 * A label can be text or a translation key. A translation key starts with the percent symbol (`%`) and may include parameters in matrix notation for text interpolation.
 * SCION uses text providers to resolve translation keys. A text provider can be registered using {@link provideTextProvider}.
 *
 * SCION uses icon providers to render icons. An icon provider can be registered using {@link provideIconProvider}.
 * Defaults to a Material icon provider if the application has not registered an icon provider, interpreting the icon as a Material Icon font ligature.
 * Refer to https://fonts.google.com/icons for available Material icons and instructions on including the Material icon font.
 */
export type SciEnumColumnValues = {value: SciEnumValueLike; label: Translatable; icon?: string; tooltip?: Translatable | null}[];

/**
 * Defines icons of an icon column.
 *
 * The array order determines the sort order.
 *
 * A label can be text or a translation key. A translation key starts with the percent symbol (`%`) and may include parameters in matrix notation for text interpolation.
 * SCION uses text providers to resolve translation keys. A text provider can be registered using {@link provideTextProvider}.
 *
 * SCION uses icon providers to render icons. An icon provider can be registered using {@link provideIconProvider}.
 * Defaults to a Material icon provider if the application has not registered an icon provider, interpreting the icon as a Material Icon font ligature.
 * Refer to https://fonts.google.com/icons for available Material icons and instructions on including the Material icon font.
 */
export type SciIconColumnValues = {value: string | number | boolean; label: Translatable; icon: string; tooltip?: Translatable | null}[];
