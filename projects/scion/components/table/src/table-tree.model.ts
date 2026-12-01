import {Injector, Signal, WritableSignal} from '@angular/core';
import {SciTableColumnFilter, SciTableSortCriterion, SciTreeTableDatasource} from './table-datasource';
import {MaybeArray} from '@scion/toolkit/types';
import {SciTableCellLike, SciTableColumnLike} from './table.model';
import {SciTableRowBindingFactoryFn, SciTableRowBindings} from './table-row-binding';

export interface SciTableTreeConfig<T, ID> {
  datasource: SciTreeTableDatasource<T, ID>;
  sortCriteria: Signal<SciTableSortCriterion[]>;
  columnFilters: Signal<SciTableColumnFilter[]>;
  tableFilter: Signal<string | null>;
  trackBy: (item: T) => ID;
  columns: Signal<SciTableColumnLike<T>[]>;
  rowBindings: SciTableRowBindingFactoryFn<T>[];
  injector?: Injector;
}

export interface SciTableTree<T, ID> {
  /**
   * Rows in display order that match active filters (if any), are in `loading` or `resolved` state, and are not hidden under collapsed parents.
   */
  rows: Signal<SciTreeTableRow<T, ID>[]>;
  selectedRowIds: WritableSignal<Set<ID>>;
  activeRowId: WritableSignal<ID | undefined>;
  isLoading: Signal<boolean>;
  isError: Signal<boolean>;

  /** This function is reactive. */
  getRow(id: ID | undefined): SciTreeTableRow<T, ID> | undefined;

  reload(): void;

  reloadFailed(): void;

  expand(id: MaybeArray<ID>, options?: {self?: boolean; parents?: boolean}): Promise<void>;

  expandAll(): void;

  collapse(id: MaybeArray<ID>): void;

  collapseAll(): void;

  toggleExpand(id: ID): void;

  setActiveRow(id: ID | undefined): void;

  setHoveredRow(id: ID | undefined): void;

  setSelectedRows(ids: ID[] | ((ids: Set<ID>) => Set<ID>)): void;

  loadItems(ids: ID[]): {cancel: () => void};

  dispose(): void;
}

export interface SciTreeTableRow<T, ID> {
  id: ID;
  // This function is reactive.
  index: () => number;
  parent?: SciTreeTableRow<T, ID>;
  getPathFromRoot: () => SciTreeTableRow<T, ID>[];
  visitParents: (visitor: (row: SciTreeTableRow<T, ID>) => void) => void;
  visitChildren: (visitor: (row: SciTreeTableRow<T, ID>) => void) => void;
  children: SciTreeTableRow<T, ID>[];
  // This function is reactive.
  visible: () => boolean;
  // This function is reactive.
  level: () => number | undefined;
  // This function is reactive.
  expanded: () => boolean;
  // This function is reactive.
  selected: () => boolean;
  // This function is reactive.
  active: () => boolean;
  // This function is reactive.
  hovered: () => boolean;
  expand: (expand: boolean) => void;
  matchesFilter: Signal<boolean>;
  // This function is reactive.
  bindings: () => SciTableRowBindings | undefined;
  // This function is reactive.
  cells: () => SciTableCellLike[] | undefined;
  item: Signal<T | undefined>;
  // This function is reactive.
  isLoading: () => boolean;
  // This function is reactive.
  isError: () => boolean;
  // This function is reactive.
  isResolved: () => boolean;
  // This function is reactive.
  isNotFound: () => boolean;
  dispose: () => void;
}
