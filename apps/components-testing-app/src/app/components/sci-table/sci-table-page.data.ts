import {SciTableColumnFilter, SciTableColumnType, SciTableDatasourceQuery, SciTableSortCriterion, SciTreeTableNode} from '@scion/components/table';
import {computed, effect, inject, Injector, linkedSignal, Service, Signal, signal, untracked} from '@angular/core';
import {defer, mergeWith, MonoTypeOperatorFunction, NEVER, Observable, of, tap, timer} from 'rxjs';
import {takeUntilDestroyed, toObservable} from '@angular/core/rxjs-interop';
import {filter, map, switchMap} from 'rxjs/operators';
import {HttpClient} from '@angular/common/http';
import {filterArray, mapArray} from '@scion/toolkit/operators';
import {Maps} from '@scion/toolkit/util';

@Service()
export class ProductService {

  public readonly productCount = signal(10_000);

  public readonly products = linkedSignal(() => {
    const count = this.productCount();
    return untracked(() => {
      console.log('>>> [TablePageData] Generating data');
      console.time('[TablePageData] Generating data');
      const products = Products.generate(count);
      console.timeEnd('[TablePageData] Generating data');
      return products;
    });
  });

  public readonly rootProducts = computed(() => this.products().filter(p => p.parentId === undefined));
  public readonly childrenByProduct = computed(() => this.products().reduce((acc, product) => {
    if (product.parentId === undefined) {
      return acc;
    }
    return Maps.addListValue(acc, product.parentId, product);
  }, new Map<number, Product[]>()));

  private readonly _products$ = toObservable(this.products);
  private readonly _httpClient = inject(HttpClient);

  public getTreeTableNodes$(query: SciTableDatasourceQuery, columnDataTypes: Map<`column:${string}`, SciTableColumnType>, options?: {slowDatasource?: boolean; simulateError?: Signal<boolean>; paused?: Signal<boolean>}): Observable<SciTreeTableNode<number>[]> {
    return this.getProducts$(query, columnDataTypes, options)
      .pipe(mapArray(product => ({id: product.id, parentId: product.parentId})));
  }

  public getProductsIds$(query: SciTableDatasourceQuery, columnDataTypes: Map<`column:${string}`, SciTableColumnType>, options?: {slowDatasource?: boolean; simulateError?: Signal<boolean>; paused?: Signal<boolean>}): Observable<number[]> {
    return this.getProducts$(query, columnDataTypes, options).pipe(mapArray(product => product.id));
  }

  public getProductsById$(ids: number[], options?: {slowDatasource?: boolean; simulateError?: Signal<boolean>; paused?: Signal<boolean>}): Observable<Product[]> {
    return defer(() => options?.slowDatasource ? timer(1000) : of(undefined))
      .pipe(
        mergeWith(simulateError$(options?.simulateError)),
        waitWhilePaused(options?.paused),
        switchMap(() => this._products$),
        filterArray(product => ids.includes(product.id)),
      );
  }

  /**
   * Loads products via HTTP from '/sci-table/products', until the calling injection context is destroyed.
   */
  public enableHttpLoader(): void {
    this._httpClient.post<Product[]>('/sci-table/products', undefined)
      .pipe(
        tap({subscribe: () => this.products.set([])}),
        takeUntilDestroyed(),
      )
      .subscribe(products => this.products.set(products));
  }

  private getProducts$(query: SciTableDatasourceQuery, columnDataTypes: Map<`column:${string}`, SciTableColumnType>, options?: {slowDatasource?: boolean; simulateError?: Signal<boolean>; paused?: Signal<boolean>}): Observable<Product[]> {
    return defer(() => options?.slowDatasource ? timer(1000) : of(undefined))
      .pipe(
        mergeWith(simulateError$(options?.simulateError)),
        waitWhilePaused(options?.paused),
        switchMap(() => this._products$),
        map(products => Products.filter(products, query.columnFilters, query.tableFilter, columnDataTypes)),
        map(products => Products.sort(products, query.sortCriteria, columnDataTypes)),
      );
  }
}

export interface Product {
  id: number;
  name: string;
  price: number;
  inStock: boolean;
  expirationDate: string;
  status: 'in-stock' | 'low-stock' | 'out-of-stock' | 'backorderable' | 'preorder' | 'discontinued' | 'clearance' | 'coming-soon' | 'on-sale';
  parentId?: number;
}

export namespace Products {

  export function generate(count: number): Product[] {
    const statusEnumeration = ['in-stock', 'low-stock', 'out-of-stock', 'backorderable', 'preorder', 'discontinued', 'clearance', 'coming-soon', 'on-sale'] as const;

    return Array.from(Array(count), (_, i) => ({
      id: i + 1,
      name: `Product ${i + 1}`,
      price: randomNumber({integerDigits: 4, fractionDigits: 2}),
      inStock: Math.random() > 0.5,
      expirationDate: randomDate().toISOString(),
      status: statusEnumeration[Math.floor(Math.random() * statusEnumeration.length)]!,
      parentId: Math.random() > 0.75 && i > 1 ? Math.floor(Math.random() * i) + 1 : undefined,
    }));
  }

  export function sort(companies: Product[], sortCriteria: SciTableSortCriterion[], columnDataTypes: Map<`column:${string}`, SciTableColumnType>): Product[] {
    return [...companies].sort((a, b) => {
      for (const sortCriterion of sortCriteria) {
        const ascendingComparison = (() => {
          switch (columnDataTypes.get(sortCriterion.columnName)) {
            case 'string':
              return a.name.localeCompare(b.name);
            case 'number':
              return a.price - b.price;
            case 'boolean':
              return Number(a.inStock) - Number(b.inStock);
            default:
              return 0;
          }
        })();

        if (ascendingComparison !== 0) {
          return sortCriterion.direction === 'desc' ? -ascendingComparison : ascendingComparison;
        }
      }

      return 0;
    });
  }

  export function filter(companies: Product[], filterCriteria: SciTableColumnFilter[], tableFilter: string | undefined, columnDataTypes: Map<`column:${string}`, SciTableColumnType>): Product[] {
    let copy = [...companies];
    for (const filterCriterion of filterCriteria) {
      const filterText = `${filterCriterion.text}`.toLocaleLowerCase();
      copy = copy.filter(company => {
        switch (columnDataTypes.get(filterCriterion.columnName)) {
          case 'string':
            return company.name.toLocaleLowerCase().includes(filterText);
          case 'number':
            return company.price.toString().includes(filterText);
          case 'boolean':
            return filterCriterion.text === company.inStock;
          default:
            return true;
        }
      });
    }

    if (tableFilter) {
      copy = copy.filter(company => {
        return Object.values(company).some(value => `${value}`.toLocaleLowerCase().includes(tableFilter.toLocaleLowerCase()));
      });
    }

    return copy;
  }
}

export function simulateError$(simulateError: Signal<boolean> | undefined, options?: {injector?: Injector}): Observable<never> {
  const injector = options?.injector ?? inject(Injector);

  if (!simulateError) {
    return NEVER;
  }

  return new Observable<never>(observer => {
    const effectRef = effect(() => {
      if (simulateError()) {
        observer.error(new Error('[DatasourceError]'));
      }
    }, {injector});

    return () => effectRef.destroy();
  });
}

function waitWhilePaused<T>(paused: Signal<boolean> | undefined, options?: {injector?: Injector}): MonoTypeOperatorFunction<T> {
  const injector = options?.injector ?? inject(Injector);
  const paused$ = paused ? toObservable(paused, {injector}) : of(false);

  return source => paused$.pipe(filter(paused => !paused), switchMap(() => source));
}

function randomDate(): Date {
  const from = new Date();
  const to = new Date();
  to.setFullYear(to.getFullYear() + 15);
  return new Date(from.getTime() + Math.random() * (to.getTime() - from.getTime()));
}

function randomNumber(options?: {integerDigits?: number; fractionDigits?: number}): number {
  const integerDigits = options?.integerDigits ?? 2;
  const fractionDigits = options?.fractionDigits ?? 0;
  return Math.trunc(Math.random() * Math.pow(10, integerDigits + fractionDigits)) / Math.pow(10, fractionDigits);
}
