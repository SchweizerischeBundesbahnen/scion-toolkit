/*
 * Copyright (c) 2018-2026 Swiss Federal Railways
 *
 * This program and the accompanying materials are made
 * available under the terms of the Eclipse Public License 2.0
 * which is available at https://www.eclipse.org/legal/epl-2.0/
 *
 * SPDX-License-Identifier: EPL-2.0
 */

import {TestBed} from '@angular/core/testing';
import {DestroyRef, effect, inject, Injector, runInInjectionContext, signal} from '@angular/core';
import {SciComponentDescriptor, SciTemplateDescriptor} from '@scion/components/common';
import {createSciTableComponent} from './testing/testing.util';
import {table, table as sciTable} from './table.factory';
import {TablePO} from './table.po';
import {provideTableDatasource, SciTreeTableNode, ɵprovideTableDatasource} from './table-datasource';
import {SciTable} from './table.model';

describe('Table Factory', () => {

  it('should create table by passing a column factory function', async () => {
    const data = signal([
      {col1: 'row1/col1', col2: 'row1/col2', col3: 'row1/col3'},
      {col1: 'row2/col1', col2: 'row2/col2', col3: 'row2/col3'},
      {col1: 'row3/col1', col2: 'row3/col2', col3: 'row3/col3'},
    ]);

    const {fixture} = runInInjectionContext(TestBed.inject(Injector), () => createSciTableComponent(sciTable(data, table => table
      .addStringColumn('Header', value => value.col1)
      .addStringColumn(value => value.col2)
      .addStringColumn({value: value => value.col3}),
    )));

    const table = new TablePO(fixture);
    await table.waitUntilStable();

    expect(table.rows[0]!.cells.map(cell => cell.value)).toEqual(['row1/col1', 'row1/col2', 'row1/col3']);
    expect(table.rows[1]!.cells.map(cell => cell.value)).toEqual(['row2/col1', 'row2/col2', 'row2/col3']);
    expect(table.rows[2]!.cells.map(cell => cell.value)).toEqual(['row3/col1', 'row3/col2', 'row3/col3']);
  });

  it('should create table by passing a descriptor (calling injection context)', async () => {
    const data = signal([
      {col1: 'row1/col1', col2: 'row1/col2', col3: 'row1/col3'},
      {col1: 'row2/col1', col2: 'row2/col2', col3: 'row2/col3'},
      {col1: 'row3/col1', col2: 'row3/col2', col3: 'row3/col3'},
    ]);

    const {fixture} = runInInjectionContext(TestBed.inject(Injector), () => createSciTableComponent(sciTable({
      datasource: data,
      columns: table => table
        .addStringColumn('Header', value => value.col1)
        .addStringColumn(value => value.col2)
        .addStringColumn({value: value => value.col3}),
    })));

    const table = new TablePO(fixture);
    await table.waitUntilStable();

    expect(table.rows[0]!.cells.map(cell => cell.value)).toEqual(['row1/col1', 'row1/col2', 'row1/col3']);
    expect(table.rows[1]!.cells.map(cell => cell.value)).toEqual(['row2/col1', 'row2/col2', 'row2/col3']);
    expect(table.rows[2]!.cells.map(cell => cell.value)).toEqual(['row3/col1', 'row3/col2', 'row3/col3']);
  });

  it('should create table by passing a descriptor (manual injector)', async () => {
    const data = signal([
      {col1: 'row1/col1', col2: 'row1/col2', col3: 'row1/col3'},
      {col1: 'row2/col1', col2: 'row2/col2', col3: 'row2/col3'},
      {col1: 'row3/col1', col2: 'row3/col2', col3: 'row3/col3'},
    ]);

    const {fixture} = createSciTableComponent(sciTable({
      datasource: data,
      columns: table => table
        .addStringColumn('Header', value => value.col1)
        .addStringColumn(value => value.col2)
        .addStringColumn({value: value => value.col3}),
      injector: TestBed.inject(Injector),
    }));

    const table = new TablePO(fixture);
    await table.waitUntilStable();

    expect(table.rows[0]!.cells.map(cell => cell.value)).toEqual(['row1/col1', 'row1/col2', 'row1/col3']);
    expect(table.rows[1]!.cells.map(cell => cell.value)).toEqual(['row2/col1', 'row2/col2', 'row2/col3']);
    expect(table.rows[2]!.cells.map(cell => cell.value)).toEqual(['row3/col1', 'row3/col2', 'row3/col3']);
  });

  it('should call column factory function in reactive context', async () => {
    const flag = signal(false);
    const {fixture, model} = createSciTableComponent(table({
      datasource: signal([]),
      columns: table => {
        if (flag()) {
          table.addStringColumn(() => 'test');
        }
        table.addStringColumn(() => 'test2');
      },
      injector: TestBed.inject(Injector),
    }));

    await fixture.whenStable();
    expect(model.columns()).toHaveLength(1);

    flag.set(true);
    await fixture.whenStable();
    expect(model.columns()).toHaveLength(2);
  });

  it('should call column factory function in injection context', async () => {
    let injector: Injector | undefined;

    const {fixture} = createSciTableComponent(table({
      datasource: signal([]),
      columns: () => {
        injector = inject(Injector);
      },
      injector: TestBed.inject(Injector),
    }));

    await fixture.whenStable();
    expect(injector).toBeDefined();
  });

  it('should destroy previous column factory function injection context', async () => {
    const destroyRefs = new Array<DestroyRef>();
    const flag = signal(false);

    const {fixture} = createSciTableComponent(table({
      datasource: signal([]),
      columns: () => {
        flag();
        destroyRefs.push(inject(DestroyRef));
      },
      injector: TestBed.inject(Injector),
    }));

    await fixture.whenStable();
    expect(destroyRefs).toHaveLength(1);
    expect(destroyRefs[0]!.destroyed).toBe(false);

    // Invalidate reactive context.
    flag.set(true);
    await fixture.whenStable();
    expect(destroyRefs).toHaveLength(2);
    expect(destroyRefs[0]!.destroyed).toBe(true);
    expect(destroyRefs[1]!.destroyed).toBe(false);

    // Invalidate reactive context.
    flag.set(false);
    await fixture.whenStable();
    expect(destroyRefs).toHaveLength(3);
    expect(destroyRefs[0]!.destroyed).toBe(true);
    expect(destroyRefs[1]!.destroyed).toBe(true);
    expect(destroyRefs[2]!.destroyed).toBe(false);
  });

  it('should infer data types for in-memory datasource (no type error)', () => {
    interface Item {
      id: number;
    }
    const data = signal<Item[]>([]);

    // Without descriptor, infer ID generic from data signal.
    expect(() => table(
      data,
      table => table.addNumberColumn(item => item.id),
      {injector: TestBed.inject(Injector)},
    ) satisfies SciTable<Item>).not.toThrow();

    // With descriptor, infer ID generic from data signal.
    expect(() => table({
      datasource: data,
      columns: table => table.addNumberColumn(item => item.id),
      injector: TestBed.inject(Injector),
    }) satisfies SciTable<Item>).not.toThrow();

    // With descriptor, infer ID generic from trackBy.
    expect(() => table({
      datasource: data,
      columns: table => table.addNumberColumn(item => item.id),
      trackBy: item => item.id,
      injector: TestBed.inject(Injector),
    }) satisfies SciTable<number>).not.toThrow();

    // With descriptor and datasource, infer ID generic from datasource.
    expect(() => table({
      datasource: provideTableDatasource(data),
      columns: table => table.addNumberColumn(item => item.id),
      injector: TestBed.inject(Injector),
    }) satisfies SciTable<Item>).not.toThrow();

    // With descriptor and datasource, infer ID generic from trackBy.
    expect(() => table({
      datasource: provideTableDatasource(data),
      columns: table => table.addNumberColumn(item => item.id),
      trackBy: item => item.id,
      injector: TestBed.inject(Injector),
    }) satisfies SciTable<number>).not.toThrow();
  });

  it('should infer data types for datasource (no type error)', () => {
    interface Item {
      id: number;
    }

    // Infer ID generic from datasource.
    expect(() => table({
      datasource: ɵprovideTableDatasource({getIds: () => new Array<Item>(), getItems: () => new Array<Item>()}),
      columns: table => table.addNumberColumn(item => item.id),
      injector: TestBed.inject(Injector),
    }) satisfies SciTable<Item>).not.toThrow();

    // Infer ID generic from datasource with trackBy.
    expect(() => table({
      datasource: ɵprovideTableDatasource({getIds: () => new Array<number>(), getItems: () => new Array<Item>()}),
      columns: table => table.addNumberColumn(item => item.id),
      trackBy: item => item.id,
      injector: TestBed.inject(Injector),
    }) satisfies SciTable<number>).not.toThrow();

    // Tree datasource, infer ID generic from datasource.
    expect(() => table({
      datasource: ɵprovideTableDatasource({getTreeTableNodes: () => new Array<SciTreeTableNode<Item>>(), getItems: () => new Array<Item>()}),
      columns: table => table.addNumberColumn(item => item.id),
      injector: TestBed.inject(Injector),
    }) satisfies SciTable<Item>).not.toThrow();

    // Tree datasource, infer ID generic from datasource with trackBy.
    expect(() => table({
      datasource: ɵprovideTableDatasource({getTreeTableNodes: () => new Array<SciTreeTableNode<number>>(), getItems: () => new Array<Item>()}),
      columns: table => table.addNumberColumn(item => item.id),
      trackBy: item => item.id,
      injector: TestBed.inject(Injector),
    }) satisfies SciTable<number>).not.toThrow();
  });

  describe('Validation', () => {

    it('should throw error if not called in injection context', () => {
      expect(() => table(signal([]), table => table)).toThrow(/NG0203:/i);
    });

    it('should error if called in reactive context', async () => {
      await new Promise<void>(resolve => {
        effect(() => {
          expect(() => table({
            datasource: signal([]),
            columns: table => table,
            injector: TestBed.inject(Injector),
          })).toThrow(/NG0602:/i);
          resolve();
        }, {injector: TestBed.inject(Injector)});
      });
    });

    it('should disallow sort comparator if using custom datasource', async () => {
      await new Promise<void>(resolve => {
        createSciTableComponent(table({
          datasource: ɵprovideTableDatasource({getIds: () => [], getItems: () => []}),
          columns: table => {
            expect(() => table.addStringColumn({
              value: () => 'test',
              sortable: {comparator: () => 0},
            })).toThrow('[ColumnDefinitionError] Configuring a sort comparator is not supported for tables using a datasource. Sorting must be done by the datasource.');
            resolve();
          },
          injector: TestBed.inject(Injector),
        }));
      });
    });

    it('should disallow filter matcher if using custom datasource', async () => {
      await new Promise<void>(resolve => {
        createSciTableComponent(table({
          datasource: ɵprovideTableDatasource({getIds: () => [], getItems: () => []}),
          columns: table => {
            expect(() => table.addStringColumn({
              value: () => 'test',
              filterable: {matcher: () => true},
            })).toThrow('[ColumnDefinitionError] Configuring a filter matcher is not supported for tables using a datasource. Filtering must be done by the datasource.');
            resolve();
          },
          injector: TestBed.inject(Injector),
        }));
      });
    });

    it('should require filter matcher for component column', async () => {
      await new Promise<void>(resolve => {
        createSciTableComponent(table({
          datasource: signal([]),
          columns: table => {
            expect(() => table.addComponentColumn({
              component: () => ({}) as SciComponentDescriptor,
              filterable: true,
            })).toThrow('[ColumnDefinitionError] Component column requires a filter matcher in order to be filterable.');
            resolve();
          },
          injector: TestBed.inject(Injector),
        }));
      });
    });

    it('should require sort comparator for component column', async () => {
      await new Promise<void>(resolve => {
        createSciTableComponent(table({
          datasource: signal([]),
          columns: table => {
            expect(() => table.addComponentColumn({
              component: () => ({}) as SciComponentDescriptor,
              sortable: true,
            })).toThrow('[ColumnDefinitionError] Component column requires a sort comparator in order to be sortable.');
            resolve();
          },
          injector: TestBed.inject(Injector),
        }));
      });
    });

    it('should require filter matcher for template column', async () => {
      await new Promise<void>(resolve => {
        createSciTableComponent(table({
          datasource: signal([]),
          columns: table => {
            expect(() => table.addTemplateColumn({
              template: () => ({}) as SciTemplateDescriptor,
              filterable: true,
            })).toThrow('[ColumnDefinitionError] Template column requires a filter matcher in order to be filterable.');
            resolve();
          },
          injector: TestBed.inject(Injector),
        }));
      });
    });

    it('should require sort comparator for template column', async () => {
      await new Promise<void>(resolve => {
        createSciTableComponent(table({
          datasource: signal([]),
          columns: table => {
            expect(() => table.addTemplateColumn({
              template: () => ({}) as SciTemplateDescriptor,
              sortable: true,
            })).toThrow('[ColumnDefinitionError] Template column requires a sort comparator in order to be sortable.');
            resolve();
          },
          injector: TestBed.inject(Injector),
        }));
      });
    });

    it('should require unique column name', async () => {
      await new Promise<void>(resolve => {
        createSciTableComponent(table({
          datasource: signal([]),
          columns: table => {
            expect(() => table
              .addStringColumn({name: 'column:test', value: () => ''})
              .addStringColumn({name: 'column:test', value: () => ''}),
            ).toThrow('[ColumnDefinitionError] Column names must be unique. "column:test" is defined more than once.');
            resolve();
          },
          injector: TestBed.inject(Injector),
        }));
      });
    });

    it('should require unique generated column name', async () => {
      await new Promise<void>(resolve => {
        createSciTableComponent(table({
          datasource: signal([]),
          columns: table => {
            expect(() => table
              .addStringColumn('Test', () => '')
              .addStringColumn({name: 'column:0', value: () => ''}),
            ).toThrow('[ColumnDefinitionError] Column names must be unique. "column:0" is defined more than once.');
            resolve();
          },
          injector: TestBed.inject(Injector),
        }));
      });
    });

    it('should not require a column name', async () => {
      await new Promise<void>(resolve => {
        createSciTableComponent(table({
          datasource: signal([]),
          columns: table => {
            expect(() => table
              .addStringColumn({value: () => ''})
              .addStringColumn('Test', () => ''),
            ).not.toThrow();
            resolve();
          },
          injector: TestBed.inject(Injector),
        }));
      });
    });
  });
});
