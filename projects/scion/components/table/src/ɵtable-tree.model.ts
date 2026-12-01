import {assertNotInReactiveContext, computed, DestroyableInjector, effect, ErrorHandler, inject, Injector, ResourceRef, runInInjectionContext, signal, Signal, untracked} from '@angular/core';
import {SciTableColumnFilter, SciTableDatasourceQuery, SciTableSortCriterion, SciTreeTableDatasource, SciTreeTableNode} from './table-datasource';
import {finalize, firstValueFrom, noop, Observable, of} from 'rxjs';
import {Arrays, Objects, Observables} from '@scion/toolkit/util';
import {rxResource, RxResourceOptions, toObservable} from '@angular/core/rxjs-interop';
import {ɵcreateDestroyableInjector, ɵSingleActiveInjectorFactory} from '@scion/components/common';
import {MaybeArray} from '@scion/toolkit/types';
import {filter, map} from 'rxjs/operators';
import {mapArray} from '@scion/toolkit/operators';
import {SciTableCellLike} from './table.model';
import {coerceTableRowBindings} from './table-row-binding';
import {SciTableTree, SciTableTreeConfig, SciTreeTableRow} from './table-tree.model';

/**
 * Loads and builds the table's hierarchy using item IDs and parent relationships, without loading full items.
 * Only operates on IDs, never full objects and regardless of the viewport / virtual scrolling state.
 * For non-hierarchical datasources, treats each item as a root node and preserves the order from the unfiltered response.
 *
 * Uses two independent requests:
 *  - An unfiltered request loads all nodes initially and whenever the sort criteria change.
 *  - A filtered request loads matching nodes when a filter is present and whenever the filters change.
 *
 * Combines both responses to include matching nodes and their parents and children, preserving the order from the unfiltered response.
 * When no filter is present, uses the unfiltered response directly.
 *
 * @example
 * ```ts
 * const unfilteredNodes = [
 *   {item: 'Downloads'},
 *   {item: 'Desktop'},
 *   {item: 'New Folder', parent: 'Desktop'},
 *   {item: 'notes.txt', parent: 'New Folder'},
 * ];
 *
 * // Filtered by 'notes'
 * const filteredNodes = [{item: 'notes.txt', parent: 'New Folder'}];
 *
 * // Result includes the matching node and its ancestors.
 * const tree = [
 *   {item: 'Desktop'},
 *   {item: 'New Folder', parent: 'Desktop'},
 *   {item: 'notes.txt', parent: 'New Folder'},
 * ];
 * ```
 */
export class ɵSciTableTree<T, ID> implements SciTableTree<T, ID> {

  /**
   * All rows in display order, unfiltered, in any loading state (`loading`, `resolved`, `error`, `absent`), including rows hidden under collapsed parents.
   */
  private readonly _rowList = signal(new Array<SciTreeTableRow<T, ID>>());

  private readonly _rowById = signal(new Map<ID, SciTreeTableRow<T, ID>>());
  private readonly _indexById = computed(() => this.rows().reduce((map, row, index) => map.set(row.id, index), new Map<ID, number>()));
  private readonly _expandedRowIds = signal(new Set<ID>());
  private readonly _hoveredRowId = signal<ID | undefined>(undefined);
  private readonly _requiresLevel = signal(false);

  private readonly _injector: DestroyableInjector;

  /**
   * Resource for querying the tree structure as a flat list of nodes in display order, unfiltered.
   *
   * Root and child nodes are added to the tree in the order they appear in the list.
   * Parent nodes do not need to precede child nodes, and sibling nodes do not need to be consecutive.
   *
   * Each node contains only its ID and optional parent ID; the item itself is loaded lazily when scrolled into view.
   */
  private readonly _nodesResource: ResourceRef<SciTreeTableNode<ID>[]>;

  /**
   * Resource for querying the IDs of nodes matching active filters. Resolves to `null` when no filters are active.
   *
   * Includes only matching nodes, not ancestor nodes of a matching child node.
   */
  private readonly _filteredNodesResource: ResourceRef<Set<ID> | null>;

  /**
   * Resource for loading the items of requested nodes.
   */
  private readonly _itemResources: ItemResources<T, ID>;

  /**
   * Rows in display order that match active filters (if any), are in `loading` or `resolved` state, and are not hidden under collapsed parents.
   */
  public readonly rows = computed(() => {
    console.time('[TableTree] Computing visible rows');
    try {
      return this._rowList().filter(row => row.visible());
    }
    finally {
      console.timeEnd('[TableTree] Computing visible rows');
    }
  });

  /** @inheritDoc */
  public readonly selectedRowIds = signal(new Set<ID>());
  /** @inheritDoc */
  public readonly activeRowId = signal<ID | undefined>(undefined);
  /** @inheritDoc */
  public readonly isLoading = computed(() => this._nodesResource.isLoading() || this._filteredNodesResource.isLoading() || this._itemResources.isLoading());
  /** @inheritDoc */
  public readonly isError = computed(() => this._nodesResource.status() === 'error' || this._filteredNodesResource.status() === 'error');

  constructor(private config: SciTableTreeConfig<T, ID>) {
    this._injector = ɵcreateDestroyableInjector({parent: config.injector ?? inject(Injector)});
    this._nodesResource = this.computeNodes(config.datasource, {sortCriteria: config.sortCriteria});
    this._filteredNodesResource = this.computeFilteredNodes(config.datasource, {columnFilters: config.columnFilters, tableFilter: config.tableFilter});
    this._itemResources = new ItemResources<T, ID>(this.config.trackBy);

    this.computeTree();
    this.expandRowsOnFilter();
  }

  public computeTree(): void {
    effect(() => {
      const nodes = this._nodesResource.error() ? [] : this._nodesResource.value();

      untracked(() => {
        const newTree = {
          rootRows: new Array<SciTreeTableRow<T, ID>>(),
          rowById: new Map<ID, SciTreeTableRow<T, ID>>(),
          rowList: new Array<SciTreeTableRow<T, ID>>(),
          requiresLevel: false,
        };

        // Materialize tree.
        console.time('[TableTree] Materializing tree');
        for (const node of nodes) {
          const parentRow: SciTreeTableRow<T, ID> | undefined = node.parentId !== undefined ? newTree.rowById.get(node.parentId) ?? this.createTreeTableRow(node.parentId) : undefined;
          const row: SciTreeTableRow<T, ID> = newTree.rowById.get(node.id) ?? this.createTreeTableRow(node.id);
          newTree.rowById.set(row.id, row);

          if (parentRow) {
            parentRow.children.push(row);
            row.parent = parentRow;
            newTree.rowById.set(parentRow.id, parentRow);
            newTree.requiresLevel = true;
          }
          else {
            newTree.rootRows.push(row);
          }
        }
        console.timeEnd('[TableTree] Materializing tree');

        // Compute flat row list.
        console.time('[TableTree] Computing flat row list');
        for (const rootRow of newTree.rootRows) {
          newTree.rowList.push(rootRow);
          rootRow.visitChildren(childRow => newTree.rowList.push(childRow));
        }
        console.timeEnd('[TableTree] Computing flat row list');

        // Update state.
        console.time('[TableTree] Computing tree state');
        this._rowList().forEach(row => row.dispose());
        this._rowList.set(newTree.rowList);
        this._rowById.set(newTree.rowById);
        this._requiresLevel.set(newTree.requiresLevel);

        // Remove stale references.
        this.selectedRowIds.update(previousRowIds => new Set([...previousRowIds].filter(previousRowId => newTree.rowById.has(previousRowId))));
        this.activeRowId.update(previousRowId => previousRowId !== undefined && newTree.rowById.has(previousRowId) ? previousRowId : undefined);
        this._expandedRowIds.update(previousRowIds => new Set([...previousRowIds].filter(previousRowId => newTree.rowById.has(previousRowId))));
        this._hoveredRowId.update(previousRowId => previousRowId !== undefined && newTree.rowById.has(previousRowId) ? previousRowId : undefined);
        // TODO [dwie/etienne] Clenaup items in loader?
        // this._itemById.update(previousItems => new Map([...previousItems.entries()].filter(([id]) => newTree.rowById.has(id))));
        console.timeEnd('[TableTree] Computing tree state');
      });
    }, {injector: this._injector});
  }

  private createTreeTableRow(id: ID): SciTreeTableRow<T, ID> {
    const rowInjectorFactory = new ɵSingleActiveInjectorFactory({parent: this._injector});

    const resource = this._itemResources.getResource(id);
    const row: SciTreeTableRow<T, ID> = {
      id,
      index: () => this._indexById().get(id)!,
      children: [],
      visible: () => {
        if (row.parent && !row.parent.visible()) {
          return false;
        }
        if (row.parent && !row.parent.expanded()) {
          return false;
        }
        if (!row.matchesFilter()) {
          return false;
        }

        if (row.isError() || row.isNotFound()) {
          return false;
        }

        return true;
      },
      level: () => {
        if (!this._requiresLevel()) {
          return undefined;
        }
        return row.parent ? row.parent.level()! + 1 : 0;
      },
      expanded: () => this._expandedRowIds().has(id),
      selected: () => this.selectedRowIds().has(id),
      active: () => this.activeRowId() === id,
      hovered: () => this._hoveredRowId() === id,
      matchesFilter: computed(() => {
        const filtered = this._filteredNodesResource.error() ? null : this._filteredNodesResource.value();
        return !filtered || filtered.has(id) || row.getPathFromRoot().some(row => filtered.has(row.id)) || row.children.some(child => child.matchesFilter());
      }),
      getPathFromRoot: () => (row.parent?.getPathFromRoot() ?? []).concat(row),
      visitParents: visitor => {
        const parent = row.parent;
        if (parent) {
          visitor(parent);
          parent.visitParents(visitor);
        }
      },
      visitChildren: visitor => row.children.forEach(child => {
        visitor(child);
        child.visitChildren(visitor)
      }),
      expand: (expand: boolean) => {
        this._expandedRowIds.update(rowIds => {
          const copy = new Set(rowIds);
          expand ? copy.add(id) : copy.delete(id);
          return copy;
        });
      },
      bindings: computed(() => {
        if (!row.isResolved()) {
          return undefined;
        }
        return coerceTableRowBindings(this.config.rowBindings, computed(() => row.item()!), computed(() => row.index()));
      }),
      cells: computed(() => {
        if (!row.isResolved()) {
          return undefined;
        }

        const item = row.item()!;
        const columns = this.config.columns();

        return untracked(() => runInInjectionContext(rowInjectorFactory.create(), () => columns.map(column => ({
          value: 'value' in column ? column.value(item) : undefined,
          component: column.type === 'component' ? column.component(item) : undefined,
          template: column.type === 'template' ? column.template(item) : undefined,
          type: column.type,
          column,
        } as SciTableCellLike))));
      }),
      item: computed(() => resource()?.status() === 'resolved' ? resource()!.value().find(item => this.config.trackBy(item) === id) : undefined),
      isLoading: () => resource()?.isLoading() ?? true,
      isResolved: () => resource()?.status() == 'resolved',
      isError: () => this._itemResources.erroredItems().has(id),
      isNotFound: () => this._itemResources.notFoundItems().has(id),
      dispose: () => rowInjectorFactory.dispose(),
    };

    return row;
  }

  private computeNodes(datasource: SciTreeTableDatasource<unknown, ID>, options: {sortCriteria: Signal<SciTableSortCriterion[]>}): ResourceRef<SciTreeTableNode<ID>[]> {
    // Create separate injection context per resource invocation to clean up allocated resources.
    const injectorFactory = new ɵSingleActiveInjectorFactory();

    return rxResourceWithErrorHandler({
      params: () => options.sortCriteria(),
      stream: ({params: sortCriteria}) => this.queryTreeNodes$(datasource, {sortCriteria}, {injector: injectorFactory.create()}),
      defaultValue: [],
      injector: this._injector,
    });
  }

  private computeFilteredNodes(datasource: SciTreeTableDatasource<unknown, ID>, options: {columnFilters: Signal<SciTableColumnFilter[]>; tableFilter: Signal<string | null>}): ResourceRef<Set<ID> | null> {
    // Create separate injection context per resource invocation to clean up allocated resources.
    const injectorFactory = new ɵSingleActiveInjectorFactory();

    return rxResourceWithErrorHandler({
      params: () => ({
        columnFilters: options.columnFilters(),
        tableFilter: options.tableFilter() ?? undefined,
      }),
      stream: ({params}) => {
        const injector = injectorFactory.create();
        if (params.columnFilters.length === 0 && params.tableFilter === undefined) {
          return of(null);
        }
        return this.queryTreeNodes$(datasource, {columnFilters: params.columnFilters, tableFilter: params.tableFilter}, {injector}).pipe(mapArray(node => node.id), map(nodeIds => new Set(nodeIds)));
      },
      defaultValue: null,
      injector: this._injector,
    });
  }

  private queryTreeNodes$(datasource: SciTreeTableDatasource<unknown, ID>, query: Partial<SciTableDatasourceQuery>, options: {injector: Injector}): Observable<SciTreeTableNode<ID>[]> {
    return runInInjectionContext(options.injector, () => Observables.coerce(datasource.getTreeTableNodes({
      columnFilters: query.columnFilters ?? [],
      sortCriteria: query.sortCriteria ?? [],
      tableFilter: query.tableFilter,
    })));
  }

  public getRow(id: ID | undefined): SciTreeTableRow<T, ID> | undefined {
    return id !== undefined ? this._rowById().get(id) : undefined;
  }

  public loadItems(ids: ID[]): {cancel: () => void} {
    assertNotInReactiveContext(this.loadItems);

    const idsToLoad = ids.filter(id => !this._itemResources.has(id));
    if (!idsToLoad.length) {
      return {cancel: noop};
    }

    const resourceInjector = ɵcreateDestroyableInjector({parent: this._injector});
    const page = rxResourceWithErrorHandler({
      stream: () => {
        // Injector for the datasource call; destroyed on stream completion to clean up allocated resources.
        const datasourceInjector = ɵcreateDestroyableInjector({parent: resourceInjector});
        return runInInjectionContext(datasourceInjector, () => Observables.coerce(this.config.datasource.getItems(idsToLoad))).pipe(
          finalize(() => datasourceInjector.destroy()),
        );
      },
      injector: resourceInjector,
      defaultValue: [],
    });

    this._itemResources.register(page, idsToLoad);

    return {
      cancel: () => untracked(() => {
        if (page.isLoading()) {
          resourceInjector.destroy();
          this._itemResources.unregister(page);
        }
      }),
    };
  }

  public reload(): void {
    assertNotInReactiveContext(this.reload);

    this._nodesResource.reload();
    this._filteredNodesResource.reload();
    this._itemResources.clear();
  }

  public reloadFailed(): void {
    assertNotInReactiveContext(this.reloadFailed);

    if (this._nodesResource.status() === 'error') {
      this._nodesResource.reload();
    }
    if (this._filteredNodesResource.status() === 'error') {
      this._filteredNodesResource.reload();
    }
    this._itemResources.resources.filter(resource => resource.status() === 'error').forEach(resource => {
      resource.reload();
    });
  }

  public async expand(id: MaybeArray<ID>, options?: {self?: boolean; parents?: boolean}): Promise<void> {
    assertNotInReactiveContext(this.expand);

    // Wait until tree nodes are loaded, required to expand parent nodes.
    if (options?.parents && this._nodesResource.isLoading()) {
      await this.waitUntilLoaded();
    }

    this._expandedRowIds.update(previous => Arrays.coerce(id).reduce((acc, id) => {
      if (options?.self ?? true) {
        acc.add(id);
      }
      if (options?.parents) {
        this._rowById().get(id)?.visitParents(parent => acc.add(parent.id));
      }
      return acc;
    }, new Set(previous)));
  }

  public expandAll(): void {
    assertNotInReactiveContext(this.expandAll);

    this._expandedRowIds.set(new Set(this._rowById().keys()));
  }

  public collapse(id: MaybeArray<ID>): void {
    assertNotInReactiveContext(this.collapse);

    this._expandedRowIds.update(previous => {
      const copy = new Set(previous);
      Arrays.coerce(id).forEach(id => copy.delete(id));
      return copy;
    });
  }

  public collapseAll(): void {
    assertNotInReactiveContext(this.collapseAll);

    this._expandedRowIds.set(new Set());
  }

  public toggleExpand(id: ID): void {
    assertNotInReactiveContext(this.collapseAll);

    const row = this._rowById().get(id);
    row?.expand(!row.expanded());
  }

  public setActiveRow(id: ID | undefined): void {
    assertNotInReactiveContext(this.setActiveRow);
    this.activeRowId.set(id);
  }

  public setHoveredRow(id: ID | undefined): void {
    assertNotInReactiveContext(this.setHoveredRow);
    this._hoveredRowId.set(id);
  }

  public setSelectedRows(ids: ID[] | ((ids: Set<ID>) => Set<ID>)): void {
    if (typeof ids === 'function') {
      this.selectedRowIds.update(ids);
    }
    else {
      this.selectedRowIds.set(new Set(Arrays.coerce(ids)));
    }
  }

  private expandRowsOnFilter(): void {
    effect(() => {
      if (this._filteredNodesResource.status() === 'error') {
        return;
      }

      // Expand all nodes on filter
      if (this._filteredNodesResource.value() !== null) {
        untracked(() => this._expandedRowIds.set(new Set(this._rowById().keys())));
      }
    }, {injector: this._injector});
  }

  private async waitUntilLoaded(): Promise<void> {
    const loading$ = toObservable(this._nodesResource.isLoading, {injector: this._injector});
    await firstValueFrom(loading$.pipe(filter(loading => !loading)), {defaultValue: undefined});
  }

  public clear(): void {
    this._rowById.set(new Map());
    this._rowList.set([]);
    this._requiresLevel.set(false);
    this.selectedRowIds.set(new Set());
    this.activeRowId.set(undefined);
    this._expandedRowIds.set(new Set());
    this._hoveredRowId.set(undefined);
  }

  public dispose(): void {
    this._injector.destroy();
    this.clear();
    this._itemResources.clear();
  }
}

class ItemResources<T, ID> {

  private readonly _idsByResource = signal(new Map<ResourceRef<T[]>, ID[]>());
  private readonly _resourceById = signal(new Map<ID, ResourceRef<T[]> | undefined>());

  public readonly isLoading = computed(() => this.resources.some(resource => resource.isLoading()));
  public readonly erroredItems = this.filterBy({error: true});
  public readonly notFoundItems = this.filterBy({notFound: true});

  constructor(private _trackBy: (item: T) => ID) {
  }

  /** This function is reactive. */
  public has(id: ID): boolean {
    return this._resourceById().has(id);
  }

  /** This function is reactive. */
  public get resources(): ResourceRef<T[]>[] {
    return [...this._idsByResource().keys()];
  }

  public getResource(id: ID): Signal<ResourceRef<T[]> | undefined> {
    return computed(() => this._resourceById().get(id));
  }

  public register(resource: ResourceRef<T[]>, ids: ID[]): void {
    assertNotInReactiveContext(this.register);

    this._idsByResource.update(map => new Map(map).set(resource, ids));
    this._resourceById.update(map => ids.reduce((newMap, id) => newMap.set(id, resource), new Map(map)));
  }

  public unregister(resource: ResourceRef<T[]>): void {
    assertNotInReactiveContext(this.unregister);

    const ids = this._idsByResource().get(resource) ?? [];
    this._resourceById.update(map => {
      const newMap = new Map(map);
      ids.forEach(id => newMap.delete(id));
      return newMap;
    });
    this._idsByResource.update(map => {
      const newMap = new Map(map);
      newMap.delete(resource);
      return newMap;
    });
  }

  public clear(): void {
    assertNotInReactiveContext(this.clear);

    this._resourceById.set(new Map());
    this._idsByResource.set(new Map());
  }

  private filterBy(filterBy: {error?: true; notFound?: true}): Signal<Set<ID>> {
    return computed(() => {
      const filtered = new Set<ID>();
      for (const [resource, ids] of this._idsByResource()) {
        if (filterBy.error && resource.status() === 'error') {
          ids.forEach(id => filtered.add(id));
        }
        if (filterBy.notFound && resource.status() === 'resolved') {
          const resolvedIds = resource.value().reduce((acc, item) => acc.add(this._trackBy(item)), new Set<ID>());
          ids.filter(id => !resolvedIds.has(id)).forEach(id => filtered.add(id));
        }
      }
      return filtered;
    }, {equal: Objects.isEqual});
  }
}

/**
 * Like {@link rxResource} but propagates resource errors to the application error handler.
 */
function rxResourceWithErrorHandler<T, R>(options: RxResourceOptions<T, R> & {defaultValue: NoInfer<T>}): ResourceRef<T> {
  const injector = options?.injector ?? inject(Injector);
  const errorHandler = injector.get(ErrorHandler);
  const resource = rxResource(options);

  // Report errors to {@link ErrorHandler}.
  effect(() => {
    const error = resource.error();
    if (error) {
      untracked(() => errorHandler.handleError(error));
    }
  }, {injector});

  return resource;
}
