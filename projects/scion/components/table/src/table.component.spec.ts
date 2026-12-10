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
import {table as sciTable} from './table.factory';
import {assertNotInReactiveContext, Component, computed, DEFAULT_CURRENCY_CODE, DestroyRef, EnvironmentProviders, inject, Injector, input, inputBinding, linkedSignal, LOCALE_ID, signal, TemplateRef, viewChild} from '@angular/core';
import {EnumFilterMenuPO, TablePO} from './table.po';
import {BehaviorSubject, finalize, map, NEVER, noop, of, Subject, take, tap, throwError} from 'rxjs';
import {provideTableRowBinding} from './table-row-binding';
import {provideTableDatasource, SciTableDatasourceQuery, SciTreeTableNode, ɵprovideTableDatasource} from './table-datasource';
import {createSciTableComponent, waitUntilStable} from './testing/testing.util';
import {SciTableCellValuePreloader} from './table-cell-value-preloader';
import {DATE_PIPE_DEFAULT_OPTIONS, DatePipeConfig, registerLocaleData} from '@angular/common';
import localeDeCH from '@angular/common/locales/de-CH';
import localeEnCH from '@angular/common/locales/en-CH';
import {MaybeSignal, provideComponentsStorage, SCI_LOCALE, ɵcreateDestroyableInjector} from '@scion/components/common';
import {Arrays} from '@scion/toolkit/util';
import {provideTextProvider, SciTextProviderFn} from '@scion/components/text';
import {toBeVisibleCustomMatcher} from './testing/jasmine/matcher/to-be-visible.matcher';

describe('Table', () => {

  beforeEach(() => {
    jasmine.addAsyncMatchers(toBeVisibleCustomMatcher);
  });

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideNullTableStorage(),
        provideTableRowBinding((bindings, _item, index) => {
          // Add row index attribute to locate rows by dataset index.
          bindings.addAttributeBinding('data-row-index', index);
        }),
      ],
    });
  });

  describe('Columns', () => {

    describe('String Column', () => {

      it('should display value', async () => {
        TestBed.configureTestingModule({
          providers: [
            provideTextProvider(() => 'Translated'),
          ],
        });

        const data = signal([{string: 'Text'}, {string: '%text'}, {string: undefined}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table.addStringColumn(item => item.string),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.data))).toEqual([
          [jasmine.objectContaining({value: 'Text', label: 'Text'})],
          [jasmine.objectContaining({value: 'Translated', label: 'Translated'})],
          [jasmine.objectContaining({value: null, label: ''})],
        ]);
      });

      it('should have empty cell for `undefined` value', async () => {
        const data = signal([{string: undefined}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table.addStringColumn(item => item.string),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([['']]);
      });

      it('should accept signal as value', async () => {
        const value = signal('a');
        const {fixture} = createSciTableComponent(sciTable({
          datasource: signal([undefined, undefined, undefined]),
          filterable: true,
          columns: table => table.addStringColumn(() => value),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([['a']]);

        // Update value.
        value.set('b');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([['b']]);
      });

      it('should translate and cache texts', async () => {
        const texts = {
          'key1': signal('Text 1'),
          'key2': signal('Text 2'),
        };

        const textProviderFn = jasmine.createSpy<SciTextProviderFn>().and.callFake(key => {
          return texts[key as keyof typeof texts];
        });

        TestBed.configureTestingModule({
          providers: [
            provideTextProvider(textProviderFn),
          ],
        });

        const data = signal([{string: '%key1'}, {string: '%key2'}, {string: '%key1'}, {string: '%key2'}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table.addStringColumn(item => item.string),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        expect(textProviderFn).toHaveBeenCalledWith('key1', {});
        expect(textProviderFn).toHaveBeenCalledWith('key2', {});
        expect(textProviderFn).toHaveBeenCalledTimes(2);
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['Text 1'],
          ['Text 2'],
          ['Text 1'],
          ['Text 2'],
        ]);
        textProviderFn.calls.reset();

        texts.key1.set('Text 1 (changed)');
        await table.waitUntilStable();
        expect(textProviderFn).not.toHaveBeenCalled();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['Text 1 (changed)'],
          ['Text 2'],
          ['Text 1 (changed)'],
          ['Text 2'],
        ]);
        textProviderFn.calls.reset();

        texts.key2.set('Text 2 (changed)');
        await table.waitUntilStable();
        expect(textProviderFn).not.toHaveBeenCalled();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['Text 1 (changed)'],
          ['Text 2 (changed)'],
          ['Text 1 (changed)'],
          ['Text 2 (changed)'],
        ]);
        textProviderFn.calls.reset();
      });
    });

    describe('Number Column', () => {

      it('should display value', async () => {
        const data = signal([{number: 123}, {number: undefined}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table.addNumberColumn(item => item.number),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.data))).toEqual([
          [jasmine.objectContaining({value: '123', label: '123'})],
          [jasmine.objectContaining({value: null, label: ''})],
        ]);
      });

      it('should have empty cell for `undefined` value', async () => {
        const data = signal([{number: undefined}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table.addNumberColumn(item => item.number),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([['']]);
      });

      it('should accept signal as value', async () => {
        const value = signal(1);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: signal([undefined]),
          filterable: true,
          columns: table => table.addNumberColumn(() => value),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([['1']]);

        // Update value.
        value.set(2);
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([['2']]);
      });

      it('should display number in specified format', async () => {
        const data = signal([{number: 12345.6789}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table
            .addNumberColumn(item => item.number)
            .addNumberColumn({
              value: item => item.number,
              format: {maximumFractionDigits: 2},
            })
            .addNumberColumn({
              value: item => item.number,
              format: {useGrouping: false},
            })
            .addNumberColumn({
              value: item => item.number,
              format: {style: 'currency'},
            })
            .addNumberColumn({
              value: item => item.number,
              format: {style: 'currency', currency: 'CHF'},
            })
            .addNumberColumn({
              value: item => item.number,
              format: {style: 'unit', unit: 'kilogram'},
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['12,345.679', '12,345.68', '12345.679', '$12,345.68', 'CHF 12,345.68', '12,345.679 kg'],
        ]);
      });

      it('should localize number', async () => {
        TestBed.overrideProvider(LOCALE_ID, {useValue: 'de-CH'});
        registerLocaleData(localeDeCH);
        registerLocaleData(localeEnCH);

        const locale = TestBed.inject(SCI_LOCALE);
        const columnLocale = linkedSignal(locale);

        const data = signal([{number: 12345.6789}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table
            .addNumberColumn(item => item.number)
            .addNumberColumn({
              value: item => item.number,
              format: {style: 'currency'},
            })
            .addNumberColumn({
              value: item => item.number,
              format: {style: 'currency', currency: 'CHF'},
              locale: columnLocale,
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['12\'345.679', '$ 12\'345.68', 'CHF 12\'345.68'],
        ]);

        // Expect global locale to be 'de-CH'.
        expect(locale()).toEqual('de-CH');

        // Change global locale to 'en-US'.
        locale.set('en-US');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['12,345.679', '$12,345.68', 'CHF 12,345.68'],
        ]);

        // Change column locale to 'en-CH'.
        columnLocale.set('en-CH');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['12,345.679', '$12,345.68', 'CHF 12\'345.68'],
        ]);
      });

      it('should default to DEFAULT_CURRENCY_CODE', async () => {
        TestBed.overrideProvider(DEFAULT_CURRENCY_CODE, {useValue: 'GBP'});

        const data = signal([{number: 12345.6789}]);

        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table
            .addNumberColumn({
              value: item => item.number,
              format: {style: 'currency'},
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['£12,345.68'],
        ]);
      });

      it('should have tabular (monospaced) figures', async () => {
        const data = signal([{number: 1}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table.addNumberColumn(item => item.number),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        expect(getComputedStyle(table.row({nth: 0}).cells[0]!.element).fontVariantNumeric).toEqual('tabular-nums');
      });

      it('should disable tabular (monospaced) figures via CSS', async () => {
        const data = signal([{number: 1}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table.addNumberColumn(item => item.number),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        // Disable tabular figures via CSS.
        const styleSheet = new CSSStyleSheet();
        styleSheet.insertRule(`
          sci-table::part(column\\:number) {
            font-variant-numeric: normal;
          }
        `);
        document.adoptedStyleSheets.push(styleSheet);
        TestBed.inject(DestroyRef).onDestroy(() => Arrays.remove(document.adoptedStyleSheets, styleSheet));

        expect(getComputedStyle(table.row({nth: 0}).cells[0]!.element).fontVariantNumeric).toEqual('normal');
      });
    });

    describe('Boolean Column', () => {

      it('should display value', async () => {
        const data = signal([{boolean: true}, {boolean: false}, {boolean: undefined}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table.addBooleanColumn({
            name: 'column:boolean',
            value: item => item.boolean,
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.data))).toEqual([
          [jasmine.objectContaining({value: 'true', label: '', icon: 'scion:true', iconTooltip: null})],
          [jasmine.objectContaining({value: 'false', icon: 'scion:false', iconTooltip: null})],
          [jasmine.objectContaining({value: null, icon: null, iconTooltip: null})],
        ]);

        // Assert filter menu.
        const menu = new EnumFilterMenuPO(table);
        const column = table.column({name: 'column:boolean'})!;
        column.filterInput!.click();
        await menu.waitForMenu();
        expect(menu.menuItems()).toEqual([
          {value: 'true', label: 'Yes', icon: null},
          {value: 'false', label: 'No', icon: null},
        ]);
      });

      it('should have empty cell for `undefined` value', async () => {
        const data = signal([{boolean: undefined}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table.addBooleanColumn(item => item.boolean),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([['']]);
      });

      it('should accept signal as value', async () => {
        const value = signal(true);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: signal([undefined]),
          filterable: true,
          columns: table => table.addBooleanColumn(() => value),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([['true']]);

        // Update value.
        value.set(false);
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([['false']]);
      });
    });

    describe('Date Column', () => {

      it('should display value', async () => {
        const data = signal([{date: '2026-02-17'}, {number: undefined}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table.addDateColumn({
            value: item => item.date,
            format: 'dd.MM.yyyy',
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.data))).toEqual([
          [jasmine.objectContaining({value: '2026-02-17', label: '17.02.2026'})],
          [jasmine.objectContaining({value: null, label: ''})],
        ]);
      });

      it('should have empty cell for `undefined` value', async () => {
        const data = signal([{date: undefined}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table.addDateColumn(item => item.date),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([['']]);
      });

      it('should accept signal as value', async () => {
        const value = signal('2026-02-17');
        const {fixture} = createSciTableComponent(sciTable({
          datasource: signal([undefined]),
          filterable: true,
          columns: table => table.addDateColumn({
            value: () => value,
            format: 'dd.MM.yyyy',
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([['17.02.2026']]);

        // Update value.
        value.set('2026-02-18');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([['18.02.2026']]);
      });

      it('should support different date input formats', async () => {
        const data = signal([
          {
            date1: '2026-02-17',
            date2: new Date('2026-02-17'),
            date3: new Date('2026-02-17').getTime(),
            date4: '2026-02-17T20:00:00.000Z',
          },
        ]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table
            .addDateColumn({
              value: item => item.date1,
              format: 'dd.MM.yyyy',
            })
            .addDateColumn({
              value: item => item.date2,
              format: 'dd.MM.yyyy',
            })
            .addDateColumn({
              value: item => item.date3,
              format: 'dd.MM.yyyy',
            })
            .addDateColumn({
              value: item => item.date4,
              format: 'dd.MM.yyyy',
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['17.02.2026', '17.02.2026', '17.02.2026', '17.02.2026'],
        ]);
      });

      it('should display date in specified format', async () => {
        const data = signal([{date: '2026-02-17'}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table
            .addDateColumn(item => item.date)
            .addDateColumn({
              value: item => item.date,
              format: 'dd.MM.yyyy',
            })
            .addDateColumn({
              value: item => item.date,
              format: 'yyyy-MM-dd',
            })
            .addDateColumn({
              value: item => item.date,
              format: 'longDate',
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['Feb 17, 2026', '17.02.2026', '2026-02-17', 'February 17, 2026'],
        ]);
      });

      it('should localize date', async () => {
        TestBed.overrideProvider(LOCALE_ID, {useValue: 'de-CH'});
        registerLocaleData(localeDeCH);
        registerLocaleData(localeEnCH);

        const locale = TestBed.inject(SCI_LOCALE);
        const columnLocale = linkedSignal(locale);

        const data = signal([{date: '2026-02-17'}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table
            .addDateColumn({
              value: item => item.date,
              format: 'longDate',
            })
            .addDateColumn({
              value: item => item.date,
              format: 'fullDate',
              locale: columnLocale,
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['17. Februar 2026', 'Dienstag, 17. Februar 2026'],
        ]);

        // Expect global locale to be 'de-CH'.
        expect(locale()).toEqual('de-CH');

        // Change global locale to 'en-US'.
        locale.set('en-US');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['February 17, 2026', 'Tuesday, February 17, 2026'],
        ]);

        // Change column locale to 'en-CH'.
        columnLocale.set('en-CH');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['February 17, 2026', 'Tuesday, 17 February 2026'],
        ]);
      });

      it('should default to DATE_PIPE_DEFAULT_OPTIONS.dateFormat', async () => {
        TestBed.overrideProvider(DATE_PIPE_DEFAULT_OPTIONS, {useValue: {dateFormat: 'dd.MM.yyyy'} satisfies DatePipeConfig});

        const data = signal([{date: '2026-02-17'}]);

        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table.addDateColumn(item => item.date),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['17.02.2026'],
        ]);
      });

      it('should have tabular (monospaced) figures', async () => {
        const data = signal([{date: '2026-02-17'}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table.addDateColumn(item => item.date),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        expect(getComputedStyle(table.row({nth: 0}).cells[0]!.element).fontVariantNumeric).toEqual('tabular-nums');
      });

      it('should disable tabular (monospaced) figures via CSS', async () => {
        const data = signal([{date: '2026-02-17'}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table.addDateColumn(item => item.date),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        // Disable tabular figures via CSS.
        const styleSheet = new CSSStyleSheet();
        styleSheet.insertRule(`
          sci-table::part(column\\:date) {
            font-variant-numeric: normal;
          }
        `);
        document.adoptedStyleSheets.push(styleSheet);
        TestBed.inject(DestroyRef).onDestroy(() => Arrays.remove(document.adoptedStyleSheets, styleSheet));

        expect(getComputedStyle(table.row({nth: 0}).cells[0]!.element).fontVariantNumeric).toEqual('normal');
      });
    });

    describe('Date Column (Time)', () => {

      it('should display value', async () => {
        const data = signal([{time: 'T16:20:45Z'}, {number: undefined}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table.addDateColumn({
            value: item => item.time,
            format: 'HH:mm:ss',
            timezone: 'UTC',
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.data))).toEqual([
          [jasmine.objectContaining({value: '1970-01-01T16:20:45Z', label: '16:20:45'})],
          [jasmine.objectContaining({value: null, label: ''})],
        ]);
      });

      it('should support different time input formats', async () => {
        const data = signal([
          {
            time1: '16:20:45Z',
            time2: 'T16:20:45Z',
            time3: '2026-02-17T16:20:45Z',
            time4: new Date('2026-02-17T16:20:45Z'),
            time5: new Date('2026-02-17T16:20:45Z').getTime(),
          },
        ]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table
            .addDateColumn({
              value: item => item.time1,
              format: 'HH:mm:ss',
              timezone: 'UTC',
            })
            .addDateColumn({
              value: item => item.time2,
              format: 'HH:mm:ss',
              timezone: 'UTC',
            })
            .addDateColumn({
              value: item => item.time3,
              format: 'HH:mm:ss',
              timezone: 'UTC',
            })
            .addDateColumn({
              value: item => item.time4,
              format: 'HH:mm:ss',
              timezone: 'UTC',
            })
            .addDateColumn({
              value: item => item.time5,
              format: 'HH:mm:ss',
              timezone: 'UTC',
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['16:20:45', '16:20:45', '16:20:45', '16:20:45', '16:20:45'],
        ]);
      });

      it('should display time in specified format', async () => {
        const data = signal([{time: 'T16:20:45Z'}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table
            .addDateColumn({
              value: item => item.time,
              format: 'HH:mm',
              timezone: 'UTC',
            })
            .addDateColumn({
              value: item => item.time,
              format: 'HH:mm:ss',
              timezone: 'UTC',
            })
            .addDateColumn({
              value: item => item.time,
              format: 'shortTime',
              timezone: 'UTC',
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['16:20', '16:20:45', '4:20 PM'],
        ]);
      });

      it('should localize time', async () => {
        TestBed.overrideProvider(LOCALE_ID, {useValue: 'de-CH'});
        registerLocaleData(localeDeCH);
        registerLocaleData(localeEnCH);

        const locale = TestBed.inject(SCI_LOCALE);
        const columnLocale = linkedSignal(locale);

        const data = signal([{time: 'T16:20:45Z'}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table
            .addDateColumn({
              value: item => item.time,
              format: 'longTime',
              timezone: 'UTC',
            })
            .addDateColumn({
              value: item => item.time,
              format: 'fullTime',
              locale: columnLocale,
              timezone: 'UTC',
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['16:20:45 GMT+0', '16:20:45 GMT+00:00'],
        ]);

        // Expect global locale to be 'de-CH'.
        expect(locale()).toEqual('de-CH');

        // Change global locale to 'en-US'.
        locale.set('en-US');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['4:20:45 PM GMT+0', '4:20:45 PM GMT+00:00'],
        ]);

        // Change column locale to 'en-CH'.
        columnLocale.set('en-CH');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['4:20:45 PM GMT+0', '16:20:45 GMT+00:00'],
        ]);
      });

      it('should display time in specified timezone', async () => {
        const data = signal([{time: 'T16:20:45Z'}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table
            .addDateColumn({
              value: item => item.time,
              format: 'HH:mm:ss',
              timezone: '+0000',
            })
            .addDateColumn({
              value: item => item.time,
              format: 'HH:mm:ss',
              timezone: '+0100',
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['16:20:45', '17:20:45'],
        ]);
      });

      it('should default to DATE_PIPE_DEFAULT_OPTIONS.timezone', async () => {
        TestBed.overrideProvider(DATE_PIPE_DEFAULT_OPTIONS, {useValue: {timezone: '+0500'} satisfies DatePipeConfig});

        const data = signal([{time: 'T16:20:45Z'}]);

        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table.addDateColumn({
            value: item => item.time,
            format: 'HH:mm:ss',
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['21:20:45'],
        ]);
      });

      it('should have tabular (monospaced) figures', async () => {
        const data = signal([{time: 'T16:20:45Z'}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table.addDateColumn(item => item.time),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        expect(getComputedStyle(table.row({nth: 0}).cells[0]!.element).fontVariantNumeric).toEqual('tabular-nums');
      });

      it('should disable tabular (monospaced) figures via CSS', async () => {
        const data = signal([{time: 'T16:20:45Z'}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table.addDateColumn(item => item.time),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        // Disable tabular figures via CSS.
        const styleSheet = new CSSStyleSheet();
        styleSheet.insertRule(`
          sci-table::part(column\\:date) {
            font-variant-numeric: normal;
          }
        `);
        document.adoptedStyleSheets.push(styleSheet);
        TestBed.inject(DestroyRef).onDestroy(() => Arrays.remove(document.adoptedStyleSheets, styleSheet));

        expect(getComputedStyle(table.row({nth: 0}).cells[0]!.element).fontVariantNumeric).toEqual('normal');
      });
    });

    describe('Enum Column', () => {

      it('should display value', async () => {
        const data = signal([{value: '1'}, {value: undefined}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table.addEnumColumn({
            value: item => item.value,
            values: [
              {value: '1', label: 'Entry'},
            ],
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.data))).toEqual([
          [jasmine.objectContaining({value: '1', label: 'Entry'})],
          [jasmine.objectContaining({value: null, label: ''})],
        ]);
      });

      it('should have empty cell for `undefined` value', async () => {
        const data = signal([{value: undefined}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table.addEnumColumn({
            value: item => item.value,
            values: [
              {value: '1', label: 'Entry'},
            ],
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([['']]);
      });

      it('should accept signal as value', async () => {
        const value = signal('2');
        const {fixture} = createSciTableComponent(sciTable({
          datasource: signal([undefined]),
          filterable: true,
          columns: table => table.addEnumColumn({
            value: () => value,
            values: [
              {value: '1', label: 'Entry 1'},
              {value: '2', label: 'Entry 2'},
              {value: '3', label: 'Entry 3'},
            ],
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([['Entry 2']]);

        // Update value.
        value.set('3');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([['Entry 3']]);
      });

      it('should support different enum value types', async () => {
        const data = signal([
          {
            value1: '0',
            value2: 0,
            value3: false,
          },
          {
            value1: '1',
            value2: 1,
            value3: true,
          },
          {
            value1: '2',
            value2: 2,
            value3: undefined,
          },
        ]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table
            .addEnumColumn({
              value: item => item.value1,
              values: [
                {value: '0', label: 'Entry "0"'},
                {value: '1', label: 'Entry "1"'},
                {value: '2', label: 'Entry "2"'},
              ],
            })
            .addEnumColumn({
              value: item => item.value2,
              values: [
                {value: 0, label: 'Entry 0'},
                {value: 1, label: 'Entry 1'},
                {value: 2, label: 'Entry 2'},
              ],
            })
            .addEnumColumn({
              value: item => item.value3,
              values: [
                {value: true, label: 'True'},
                {value: false, label: 'False'},
              ],
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['Entry "0"', 'Entry 0', 'False'],
          ['Entry "1"', 'Entry 1', 'True'],
          ['Entry "2"', 'Entry 2', ''],
        ]);
      });

      it('should display enum in specified format', async () => {
        const data = signal([{value: 1}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table
            .addEnumColumn({
              value: item => item.value,
              values: [
                {value: 1, label: 'Label', icon: 'Icon'},
              ],
            })
            .addEnumColumn({
              value: item => item.value,
              values: [
                {value: 1, label: 'Label', icon: 'Icon'},
              ],
              format: {label: true},
            })
            .addEnumColumn({
              value: item => item.value,
              values: [
                {value: 1, label: 'Label', icon: 'Icon'},
              ],
              format: {icon: true},
            })
            .addEnumColumn({
              value: item => item.value,
              values: [
                {value: 1, label: 'Label', icon: 'Icon'},
              ],
              format: {label: true, icon: true},
            })
            .addEnumColumn({
              value: item => item.value,
              values: [
                {value: 1, label: 'Label', icon: 'Icon'},
              ],
              format: {},
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        expect(table.rows.map(row => row.cells.map(cell => cell.data))).toEqual([
          [
            jasmine.objectContaining({label: 'Label', icon: null}), // format: default
            jasmine.objectContaining({label: 'Label', icon: null}), // format: {label: true}
            jasmine.objectContaining({label: '', icon: 'Icon'}), // format: {icon: true}
            jasmine.objectContaining({label: 'Label', icon: 'Icon'}), // format: {label: true, icon: true}
            jasmine.objectContaining({label: '', icon: null}), // format: {}
          ],
        ]);
      });

      it('should ignore unkown enum values', async () => {
        const data = signal([{value: 1}, {value: 999}, {value: 3}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table
            .addEnumColumn({
              value: item => item.value,
              values: [
                {value: 1, label: 'Label 1'},
                {value: 2, label: 'Label 2'},
                {value: 3, label: 'Label 3'},
              ],
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['Label 1'],
          [''],
          ['Label 3'],
        ]);
      });

      it('should display icon tooltip', async () => {
        const data = signal([{value: 1}, {value: 2}, {value: 3}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table
            .addEnumColumn({
              value: item => item.value,
              values: [
                {value: 1, label: 'Label', icon: 'Icon', tooltip: 'Tooltip'},
                {value: 2, label: 'Label', icon: 'Icon', tooltip: null},
                {value: 3, label: 'Label', icon: 'Icon'},
              ],
            })
            .addEnumColumn({
              value: item => item.value,
              values: [
                {value: 1, label: 'Label', icon: 'Icon', tooltip: 'Tooltip'},
                {value: 2, label: 'Label', icon: 'Icon', tooltip: null},
                {value: 3, label: 'Label', icon: 'Icon'},
              ],
              format: {icon: true},
            })
            .addEnumColumn({
              value: item => item.value,
              values: [
                {value: 1, label: 'Label', icon: 'Icon', tooltip: 'Tooltip'},
                {value: 2, label: 'Label', icon: 'Icon', tooltip: null},
                {value: 3, label: 'Label', icon: 'Icon'},
              ],
              format: {label: true, icon: true},
            })
            .addEnumColumn({
              value: item => item.value,
              values: [
                {value: 1, label: 'Label', icon: 'Icon', tooltip: 'Tooltip'},
                {value: 2, label: 'Label', icon: 'Icon', tooltip: null},
                {value: 3, label: 'Label', icon: 'Icon'},
              ],
              format: {label: true},
            })
            .addEnumColumn({
              value: item => item.value,
              values: [
                {value: 1, label: 'Label', icon: 'Icon', tooltip: 'Tooltip'},
                {value: 2, label: 'Label', icon: 'Icon', tooltip: null},
                {value: 3, label: 'Label', icon: 'Icon'},
              ],
              format: {},
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        expect(table.rows.map(row => row.cells.map(cell => cell.data))).toEqual([
          [
            jasmine.objectContaining({label: 'Label', icon: null, iconTooltip: null}), // format: default
            jasmine.objectContaining({label: '', icon: 'Icon', iconTooltip: 'Tooltip'}), // format: {icon: true}
            jasmine.objectContaining({label: 'Label', icon: 'Icon', iconTooltip: 'Tooltip'}), // format: {label: true, icon: true}
            jasmine.objectContaining({label: 'Label', iconTooltip: null}), // format: {label: true}
            jasmine.objectContaining({label: '', icon: null, iconTooltip: null}), // format: {}
          ],
          [
            jasmine.objectContaining({label: 'Label', icon: null, iconTooltip: null}), // format: default
            jasmine.objectContaining({label: '', icon: 'Icon', iconTooltip: null}), // format: {icon: true}
            jasmine.objectContaining({label: 'Label', icon: 'Icon', iconTooltip: null}), // format: {label: true, icon: true}
            jasmine.objectContaining({label: 'Label', iconTooltip: null}), // format: {label: true}
            jasmine.objectContaining({label: '', icon: null, iconTooltip: null}), // format: {}
          ],
          [
            jasmine.objectContaining({label: 'Label', icon: null, iconTooltip: null}), // format: default
            jasmine.objectContaining({label: '', icon: 'Icon', iconTooltip: 'Label'}), // format: {icon: true}
            jasmine.objectContaining({label: 'Label', icon: 'Icon', iconTooltip: null}), // format: {label: true, icon: true}
            jasmine.objectContaining({label: 'Label', iconTooltip: null}), // format: {label: true}
            jasmine.objectContaining({label: '', icon: null, iconTooltip: null}), // format: {}
          ],
        ]);
      });

      it('should sort enum in filter menu', async () => {
        const data = signal([{value: '1'}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table.addEnumColumn({
            name: 'column:enum',
            value: item => item.value,
            values: [
              {value: '2', label: 'Entry 2'},
              {value: '1', label: 'Entry 1'},
              {value: '3', label: 'Entry 3'},
            ],
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['Entry 1'],
        ]);

        // Assert filter menu.
        const menu = new EnumFilterMenuPO(table);
        const column = table.column({name: 'column:enum'})!;
        column.filterInput!.click();
        await menu.waitForMenu();
        expect(menu.menuItems()).toEqual([
          {value: '2', label: 'Entry 2', icon: null},
          {value: '1', label: 'Entry 1', icon: null},
          {value: '3', label: 'Entry 3', icon: null},
        ]);
      });

      it('should localize enum', async () => {
        TestBed.configureTestingModule({
          providers: [
            provideTextProvider(key => {
              switch (key) {
                case 'text':
                  return 'Text';
                case 'tooltip':
                  return 'Tooltip';
                default:
                  return undefined;
              }
            }),
          ],
        });

        const data = signal([{value: 1}, {value: 2}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table
            .addEnumColumn({
              value: item => item.value,
              values: [
                {value: 1, label: '%text', icon: 'icon'},
                {value: 2, label: '%text', tooltip: '%tooltip', icon: 'icon'},
              ],
            })
            .addEnumColumn({
              value: item => item.value,
              values: [
                {value: 1, label: '%text', icon: 'icon'},
                {value: 2, label: '%text', tooltip: '%tooltip', icon: 'icon'},
              ],
              format: {icon: true},
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        expect(table.rows.map(row => row.cells.map(cell => cell.data))).toEqual([
          [
            jasmine.objectContaining({value: '1', label: 'Text', icon: null, iconTooltip: null}), // format: default
            jasmine.objectContaining({value: '1', label: '', icon: 'icon', iconTooltip: 'Text'}), // format: {icon: true}
          ],
          [
            jasmine.objectContaining({value: '2', label: 'Text', icon: null, iconTooltip: null}), // format: default
            jasmine.objectContaining({value: '2', label: '', icon: 'icon', iconTooltip: 'Tooltip'}), // format: {icon: true}
          ],
        ]);
      });

      it('should localize filter menu', async () => {
        TestBed.configureTestingModule({
          providers: [
            provideTextProvider(() => 'Translated'),
          ],
        });

        const data = signal([{value: '1'}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table
            .addEnumColumn({
              name: 'column:enum',
              value: item => item.value,
              values: [
                {value: '1', label: '%label'},
              ],
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const menu = new EnumFilterMenuPO(table);

        const column = table.column({name: 'column:enum'})!;
        column.filterInput!.click();
        await menu.waitForMenu();
        expect(menu.menuItems()).toEqual([
          {value: '1', label: 'Translated', icon: null},
        ]);
      });

      it('should configure display of filter menu', async () => {
        const data = signal([{value: '1'}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table
            .addEnumColumn({
              name: 'column:enum1',
              value: item => item.value,
              values: [
                {value: '1', label: 'Label', icon: 'Icon'},
              ],
            })
            .addEnumColumn({
              name: 'column:enum2',
              value: item => item.value,
              values: [
                {value: '1', label: 'Label', icon: 'Icon'},
              ],
              format: {label: true},
            })
            .addEnumColumn({
              name: 'column:enum3',
              value: item => item.value,
              values: [
                {value: '1', label: 'Label', icon: 'Icon'},
              ],
              format: {
                label: true,
                filter: {icon: true},
              },
            })
            .addEnumColumn({
              name: 'column:enum4',
              value: item => item.value,
              values: [
                {value: '1', label: 'Label'},
              ],
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const menu = new EnumFilterMenuPO(table);

        // Format: Default
        const column1 = table.column({name: 'column:enum1'})!;
        column1.filterInput!.click();
        await menu.waitForMenu();
        expect(menu.menuItems()).toEqual([
          {value: '1', label: 'Label', icon: 'Icon'},
        ]);

        // Format: {label: true}
        const column2 = table.column({name: 'column:enum2'})!;
        column2.filterInput!.click();
        await menu.waitForMenu();
        expect(menu.menuItems()).toEqual([
          {value: '1', label: 'Label', icon: null},
        ]);

        // Format: {label: true, filter: {icon: true}}
        const column3 = table.column({name: 'column:enum3'})!;
        column3.filterInput!.click();
        await menu.waitForMenu();
        expect(menu.menuItems()).toEqual([
          {value: '1', label: 'Label', icon: 'Icon'},
        ]);

        // Enum without icon
        const column4 = table.column({name: 'column:enum4'})!;
        column4.filterInput!.click();
        await menu.waitForMenu();
        expect(menu.menuItems()).toEqual([
          {value: '1', label: 'Label', icon: null},
        ]);
      });
    });

    describe('Icon Column', () => {

      it('should display icon', async () => {
        const data = signal([{value: '1'}, {value: undefined}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table.addIconColumn({
            value: item => item.value,
            values: [
              {value: '0', icon: 'info', label: 'Info'},
              {value: '1', icon: 'warning', label: 'Warning'},
              {value: '2', icon: 'error', label: 'Error'},
            ],
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.data))).toEqual([
          [jasmine.objectContaining({value: '1', icon: 'warning', label: ''})],
          [jasmine.objectContaining({value: null, icon: null, label: ''})],
        ]);
      });

      it('should have empty cell for `undefined` value', async () => {
        const data = signal([{value: undefined}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table.addIconColumn({
            value: item => item.value,
            values: [
              {value: '0', icon: 'info', label: 'Info'},
              {value: '1', icon: 'warning', label: 'Warning'},
              {value: '2', icon: 'error', label: 'Error'},
            ],
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.data))).toEqual([
          [jasmine.objectContaining({value: null, icon: null, label: ''})],
        ]);
      });

      it('should accept signal as value', async () => {
        const value = signal('1');
        const {fixture} = createSciTableComponent(sciTable({
          datasource: signal([undefined]),
          filterable: true,
          columns: table => table.addIconColumn({
            value: () => value,
            values: [
              {value: '0', icon: 'info', label: 'Info'},
              {value: '1', icon: 'warning', label: 'Warning'},
              {value: '2', icon: 'error', label: 'Error'},
            ],
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.data))).toEqual([
          [jasmine.objectContaining({value: '1', icon: 'warning', label: ''})],
        ]);

        // Update value.
        value.set('2');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.data))).toEqual([
          [jasmine.objectContaining({value: '2', icon: 'error', label: ''})],
        ]);
      });

      it('should support different enum value types', async () => {
        const data = signal([
          {
            value1: '0',
            value2: 0,
            value3: false,
          },
          {
            value1: '1',
            value2: 1,
            value3: true,
          },
          {
            value1: '2',
            value2: 2,
            value3: undefined,
          },
        ]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table
            .addIconColumn({
              value: item => item.value1,
              values: [
                {value: '0', icon: 'info', label: 'Info'},
                {value: '1', icon: 'warning', label: 'Warning'},
                {value: '2', icon: 'error', label: 'Error'},
              ],
            })
            .addIconColumn({
              value: item => item.value2,
              values: [
                {value: 0, icon: 'info', label: 'Info'},
                {value: 1, icon: 'warning', label: 'Warning'},
                {value: 2, icon: 'error', label: 'Error'},
              ],
            })
            .addIconColumn({
              value: item => item.value3,
              values: [
                {value: true, icon: 'yes', label: 'Yes'},
                {value: false, icon: 'no', label: 'No'},
              ],
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        expect(table.rows.map(row => row.cells.map(cell => cell.data))).toEqual([
          [
            jasmine.objectContaining({value: '0', icon: 'info', label: ''}),
            jasmine.objectContaining({value: '0', icon: 'info', label: ''}),
            jasmine.objectContaining({value: 'false', icon: 'no', label: ''}),
          ],
          [
            jasmine.objectContaining({value: '1', icon: 'warning', label: ''}),
            jasmine.objectContaining({value: '1', icon: 'warning', label: ''}),
            jasmine.objectContaining({value: 'true', icon: 'yes', label: ''}),
          ],
          [
            jasmine.objectContaining({value: '2', icon: 'error', label: ''}),
            jasmine.objectContaining({value: '2', icon: 'error', label: ''}),
            jasmine.objectContaining({value: null, icon: null, label: ''}),
          ],
        ]);
      });

      it('should ignore unkown icon values', async () => {
        const data = signal([{value: '0'}, {value: 999}, {value: '2'}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table
            .addIconColumn({
              value: item => item.value,
              values: [
                {value: '0', icon: 'info', label: 'Info'},
                {value: '1', icon: 'warning', label: 'Warning'},
                {value: '2', icon: 'error', label: 'Error'},
              ],
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        expect(table.rows.map(row => row.cells.map(cell => cell.data))).toEqual([
          [jasmine.objectContaining({value: '0', icon: 'info', label: ''})],
          [jasmine.objectContaining({value: null, icon: null, label: ''})],
          [jasmine.objectContaining({value: '2', icon: 'error', label: ''})],
        ]);
      });

      it('should display icon tooltip', async () => {
        const data = signal([{value: '0'}, {value: '1'}, {value: '2'}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table
            .addIconColumn({
              value: item => item.value,
              values: [
                {value: '0', icon: 'info', label: 'Info', tooltip: 'Tooltip'},
                {value: '1', icon: 'warning', label: 'Warning', tooltip: null},
                {value: '2', icon: 'error', label: 'Error'},
              ],
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        expect(table.rows.map(row => row.cells.map(cell => cell.data))).toEqual([
          [jasmine.objectContaining({value: '0', icon: 'info', label: '', iconTooltip: 'Tooltip'})],
          [jasmine.objectContaining({value: '1', icon: 'warning', label: '', iconTooltip: null})],
          [jasmine.objectContaining({value: '2', icon: 'error', label: '', iconTooltip: 'Error'})],
        ]);
      });

      it('should sort icons in filter menu', async () => {
        const data = signal([{value: '1'}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table.addIconColumn({
            name: 'column:icon',
            value: item => item.value,
            values: [
              {value: '1', icon: 'warning', label: 'Warning'},
              {value: '0', icon: 'info', label: 'Info'},
              {value: '2', icon: 'error', label: 'Error'},
            ],
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.data))).toEqual([
          [jasmine.objectContaining({value: '1', icon: 'warning', label: ''})],
        ]);

        // Assert filter menu.
        const menu = new EnumFilterMenuPO(table);
        const column = table.column({name: 'column:icon'})!;
        column.filterInput!.click();
        await menu.waitForMenu();
        expect(menu.menuItems()).toEqual([
          {value: '1', icon: 'warning', label: 'Warning'},
          {value: '0', icon: 'info', label: 'Info'},
          {value: '2', icon: 'error', label: 'Error'},
        ]);
      });

      it('should localize icon tooltip', async () => {
        TestBed.configureTestingModule({
          providers: [
            provideTextProvider(key => {
              switch (key) {
                case 'info.label':
                  return 'Info (Label)';
                case 'info.tooltip':
                  return 'Info (Tooltip)';
                case 'warning.label':
                  return 'Warning (Label)';
                case 'warning.tooltip':
                  return 'warning (Tooltip)';
                default:
                  return undefined;
              }
            }),
          ],
        });

        const data = signal([{value: '0'}, {value: '1'}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table
            .addIconColumn({
              value: item => item.value,
              values: [
                {value: '0', icon: 'info', label: '%info.label', tooltip: '%info.tooltip'},
                {value: '1', icon: 'warning', label: '%warning.label'},
              ],
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        expect(table.rows.map(row => row.cells.map(cell => cell.data))).toEqual([
          [jasmine.objectContaining({value: '0', label: '', icon: 'info', iconTooltip: 'Info (Tooltip)'})],
          [jasmine.objectContaining({value: '1', label: '', icon: 'warning', iconTooltip: 'Warning (Label)'})],
        ]);
      });

      it('should localize filter menu', async () => {
        TestBed.configureTestingModule({
          providers: [
            provideTextProvider(() => 'Translated'),
          ],
        });

        const data = signal([{value: '1'}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table
            .addIconColumn({
              name: 'column:icon',
              value: item => item.value,
              values: [
                {value: '0', icon: 'info', label: '%info'},
              ],
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const menu = new EnumFilterMenuPO(table);

        const column = table.column({name: 'column:icon'})!;
        column.filterInput!.click();
        await menu.waitForMenu();
        expect(menu.menuItems()).toEqual([
          {value: '0', icon: 'info', label: 'Translated'},
        ]);
      });
    });

    describe('Component Column', () => {

      it('should render custom component column', async () => {
        const data = signal(['1', '2', '3']);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table.addComponentColumn({
            name: 'column:component',
            component: item => ({
              component: CustomColumnComponent,
              bindings: [inputBinding('value', () => item)],
            }),
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        expect(await table.column({name: 'column:component'})!.values()).toEqual(['1', '2', '3']);
      });
    });

    describe('Template Column', () => {

      it('should render custom template column', async () => {
        const template = TestBed.createComponent(CustomColumnTemplateProviderComponent).componentInstance.template();

        const data = signal([1, 2, 3]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table.addTemplateColumn({
            name: 'column:template',
            template: () => ({template}),
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        expect(await table.column({name: 'column:template'})?.values()).toEqual(['1', '2', '3']);
      });

      it('should pass context to template', async () => {
        const template = TestBed.createComponent(CustomColumnTemplateProviderComponent).componentInstance.template();

        const data = signal([1, 2, 3]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table.addTemplateColumn({
            name: 'column:template',
            template: item => ({
              template: template,
              context: {context: `[context="${item}"]`},
            }),
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        expect(await table.column({name: 'column:template'})!.values()).toEqual([
          '1 [context="1"]',
          '2 [context="2"]',
          '3 [context="3"]',
        ]);
      });

      it('should pass context to template as signal', async () => {
        const template = TestBed.createComponent(CustomColumnTemplateProviderComponent).componentInstance.template();
        const context = signal('a');

        const data = signal([1, 2, 3]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table.addTemplateColumn({
            name: 'column:template',
            template: item => ({
              template: template,
              context: {context: computed(() => `[context="${context()}", item="${item}"]`)},
            }),
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        expect(await table.column({name: 'column:template'})!.values()).toEqual([
          '1 [context="a", item="1"]',
          '2 [context="a", item="2"]',
          '3 [context="a", item="3"]',
        ]);

        // Change context signal.
        context.set('b');
        await table.waitUntilStable();
        expect(await table.column({name: 'column:template'})!.values()).toEqual([
          '1 [context="b", item="1"]',
          '2 [context="b", item="2"]',
          '3 [context="b", item="3"]',
        ]);
      });

      it('should not fail if context value is undefined', async () => {
        const template = TestBed.createComponent(CustomColumnTemplateProviderComponent).componentInstance.template();

        const data = signal([1, 2, 3]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table.addTemplateColumn({
            name: 'column:template',
            template: () => ({
              template: template,
              context: {context: undefined},
            }),
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        expect(await table.column({name: 'column:template'})!.values()).toEqual(['1', '2', '3']);
      });
    });
  });

  describe('Column Resize', () => {

    it('should pack column', async () => {
      const data = signal([{id: 1, name: 'test-1'}, {id: 2, name: 'test-2'}, {id: 3, name: 'test-2'}]);
      const {fixture} = createSciTableComponent(sciTable({
        datasource: data,
        columns: table => table
          .addNumberColumn(item => item.id)
          .addStringColumn(item => item.name),
        injector: TestBed.inject(Injector),
      }), {width: '400px'});

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      expect(table.columns[0]!.width).toBe(200);
      expect(table.columns[1]!.width).toBe(200);

      await table.column({index: 1})!.pack();
      expect(table.columns[0]!.width).toBe(200);
      expect(table.columns[1]!.width).toBe(100);

      await table.column({index: 0})!.pack();
      expect(table.columns[0]!.width).toBe(100);
      expect(table.columns[1]!.width).toBe(100);
    });

    it('should store column widths to storage', async () => {
      const storeFn = jasmine.createSpy();

      TestBed.configureTestingModule({
        providers: [
          provideComponentsStorage(class {
            public load(): null {
              return null;
            }

            public store(key: string, value: string): void {
              storeFn(key, value);
            }
          }),
        ],
      });

      const data = signal([{id: 1, name: 'test-1'}, {id: 2, name: 'test-2'}, {id: 3, name: 'test-2'}]);
      const {fixture} = createSciTableComponent(sciTable({
        datasource: data,
        columns: table => table
          .addNumberColumn(item => item.id)
          .addStringColumn(item => item.name),
        injector: TestBed.inject(Injector),
      }), {name: 'table:testee', width: '400px'});

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      await table.column({index: 0})!.pack();

      expect(storeFn).toHaveBeenCalledWith('scion.components:table:testee', '{"columns":[{"name":"column:0","width":100}]}');
    });

    it('should load column widths from storage', async () => {
      TestBed.configureTestingModule({
        providers: [
          provideComponentsStorage(class {
            public load(key: string): string {
              return key === 'scion.components:table:testee' ? JSON.stringify({columns: [{name: 'column:0', width: 100}, {name: 'column:1'}]}) : '';
            }

            public store(): void {
              // NOOP
            }
          }),
        ],
      });

      const data = signal([{id: 1, name: 'test-1'}, {id: 2, name: 'test-2'}, {id: 3, name: 'test-2'}]);
      const {fixture} = createSciTableComponent(sciTable({
        datasource: data,
        columns: table => table
          .addNumberColumn(item => item.id)
          .addStringColumn(item => item.name),
        injector: TestBed.inject(Injector),
      }), {name: 'table:testee', width: '400px'});

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      expect(table.columns[0]!.width).toBe(100);
      expect(table.columns[1]!.width).toBe(300);
    });
  });

  describe('Column Header', () => {

    it('should translate header', async () => {
      const texts = {
        'header': signal('Header'),
        'tooltip': signal('Tooltip'),
      };

      TestBed.configureTestingModule({
        providers: [
          provideTextProvider(key => texts[key as keyof typeof texts]),
        ],
      });

      const {fixture} = createSciTableComponent(sciTable({
        datasource: signal<string[]>([]),
        columns: table => table
          .addStringColumn('Header', item => item)
          .addStringColumn('%header', item => item)
          .addStringColumn({label: 'Header', tooltip: 'Tooltip'}, item => item)
          .addStringColumn({label: '%header', tooltip: '%tooltip'}, item => item),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();
      expect(table.column({name: 'column:0'})!.header!.label).toEqual('Header');
      expect(table.column({name: 'column:1'})!.header!.label).toEqual('Header');
      expect(table.column({name: 'column:2'})!.header!.label).toEqual('Header');
      expect(table.column({name: 'column:3'})!.header!.label).toEqual('Header');

      expect(table.column({name: 'column:0'})!.header!.tooltip).toBeNull();
      expect(table.column({name: 'column:1'})!.header!.tooltip).toBeNull();
      expect(table.column({name: 'column:2'})!.header!.tooltip).toEqual('Tooltip');
      expect(table.column({name: 'column:3'})!.header!.tooltip).toEqual('Tooltip');

      // Change texts.
      texts.header.set('Header (changed)');
      texts.tooltip.set('Tooltip (changed)');
      await table.waitUntilStable();

      expect(table.column({name: 'column:0'})!.header!.label).toEqual('Header');
      expect(table.column({name: 'column:1'})!.header!.label).toEqual('Header (changed)');
      expect(table.column({name: 'column:2'})!.header!.label).toEqual('Header');
      expect(table.column({name: 'column:3'})!.header!.label).toEqual('Header (changed)');

      expect(table.column({name: 'column:0'})!.header!.tooltip).toBeNull();
      expect(table.column({name: 'column:1'})!.header!.tooltip).toBeNull();
      expect(table.column({name: 'column:2'})!.header!.tooltip).toEqual('Tooltip');
      expect(table.column({name: 'column:3'})!.header!.tooltip).toEqual('Tooltip (changed)');
    });
  });

  describe('Column Value Function', () => {

    it('should call column value function in injection context', async () => {
      const data = signal(['value']);

      let injector: Injector | undefined;
      const valueFn = (item: string): MaybeSignal<string | undefined> => {
        injector = inject(Injector);
        return item;
      };

      const {fixture} = createSciTableComponent(sciTable({
        datasource: data,
        columns: table => table.addStringColumn(valueFn),
        injector: TestBed.inject(Injector),
      }));

      await fixture.whenStable();
      expect(injector).toBeDefined();
    });

    it('should not call column value function in reactive context', async () => {
      const data = signal(['value']);
      const valueFn = (item: string): MaybeSignal<string | undefined> => {
        assertNotInReactiveContext(valueFn);
        return item;
      };

      const {fixture, model} = createSciTableComponent(sciTable({
        datasource: data,
        columns: table => table.addStringColumn(valueFn),
        injector: TestBed.inject(Injector),
      }));

      await fixture.whenStable();
      expect(model.error()).toBeFalse();
    });

    it('should destroy previous column value function injection context', async () => {
      const data = signal(['value 1']);

      const destroyRefs = new Array<DestroyRef>();
      const valueFn = (item: string): MaybeSignal<string | undefined> => {
        destroyRefs.push(inject(DestroyRef));
        return item;
      };

      const {fixture} = createSciTableComponent(sciTable({
        datasource: data,
        columns: table => table.addStringColumn(valueFn),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();
      await waitUntilStable(() => destroyRefs.length === 2);
      expect(destroyRefs).toHaveSize(2);
      expect(destroyRefs[0]!.destroyed).toBeFalse(); // pageloader
      expect(destroyRefs[1]!.destroyed).toBeFalse(); // array datasource (after pageloader because preloader is async)

      // Force reload in page loader.
      await table.column({name: 'column:0'})!.toggleSort();
      await table.waitUntilStable();
      await waitUntilStable(() => destroyRefs.length === 3);
      expect(destroyRefs).toHaveSize(3);
      expect(destroyRefs[0]!.destroyed).toBeTrue(); // pageloader
      expect(destroyRefs[1]!.destroyed).toBeFalse(); // array datasource
      expect(destroyRefs[2]!.destroyed).toBeFalse(); // pageloader

      // Force reload in page loader.
      await table.column({name: 'column:0'})!.toggleSort();
      await table.waitUntilStable();
      await waitUntilStable(() => destroyRefs.length === 4);
      expect(destroyRefs).toHaveSize(4);
      expect(destroyRefs[0]!.destroyed).toBeTrue(); // pageloader
      expect(destroyRefs[1]!.destroyed).toBeFalse(); // array datasource
      expect(destroyRefs[2]!.destroyed).toBeTrue(); // pageloader
      expect(destroyRefs[3]!.destroyed).toBeFalse(); // pageloader

      // Force reload in array datasource and pageloader.
      data.set(['value 2']);
      await table.waitUntilStable();
      await waitUntilStable(() => destroyRefs.length === 6);
      expect(destroyRefs).toHaveSize(6);
      expect(destroyRefs[0]!.destroyed).toBeTrue(); // pageloader
      expect(destroyRefs[1]!.destroyed).toBeTrue(); // array datasource
      expect(destroyRefs[2]!.destroyed).toBeTrue(); // pageloader
      expect(destroyRefs[3]!.destroyed).toBeTrue(); // pageloader
      expect(destroyRefs[4]!.destroyed).toBeFalse(); // pageloader
      expect(destroyRefs[5]!.destroyed).toBeFalse(); // array datasource
    });
  });

  describe('Array Datasource', () => {

    it('should update table on data change', async () => {
      const data = signal([{id: 1}, {id: 2}, {id: 3}]);

      const {fixture} = createSciTableComponent(sciTable({
        datasource: data,
        columns: table => table.addNumberColumn(item => item.id),
        injector: TestBed.inject(Injector),
      }));
      const table = new TablePO(fixture);
      await table.waitUntilStable();
      expect(table.rows.length).toEqual(3);

      data.update(d => d.concat({id: 4}));
      await table.waitUntilStable();
      expect(table.rows.length).toEqual(4);
    });

    it('should update table on columns change', async () => {
      const data = signal([{id: 1, name: 'a'}, {id: 2, name: 'b'}, {id: 3, name: 'c'}]);
      const columns = signal(['id']);

      const {fixture} = createSciTableComponent(sciTable({
        datasource: data,
        columns: table => {
          for (const column of columns()) {
            table.addStringColumn(column, item => item[column as 'id' | 'name'].toString());
          }
        },
        injector: TestBed.inject(Injector),
      }));
      const table = new TablePO(fixture);
      await table.waitUntilStable();
      expect(table.columns).toHaveSize(1);

      columns.update(c => c.concat(['name']));
      await table.waitUntilStable();
      expect(table.columns).toHaveSize(2);
    });

    it('should refresh cached items', async () => {
      const data = signal<{id: number; name: string}[]>([{id: 1, name: 'before'}]);
      const {fixture} = createSciTableComponent(sciTable({
        datasource: data,
        trackBy: item => item.id,
        columns: columns => columns.addStringColumn(item => item.name),
        injector: TestBed.inject(Injector),
      }));
      const table = new TablePO(fixture);
      await table.waitUntilStable();
      expect(await table.column({index: 0})!.values()).toEqual(['before']);

      data.set([{id: 1, name: 'after'}]);
      await table.waitUntilStable();
      expect(await table.column({index: 0})!.values()).toEqual(['after']);
    });

    it('should be in state loading while preloading cell values', async () => {
      const preloader = new class implements SciTableCellValuePreloader {
        public readonly loading = signal(false);
        public readonly queue = noop;
        public readonly clear = noop;
      }();
      TestBed.overrideProvider(SciTableCellValuePreloader, {useValue: preloader});

      const {fixture, model} = createSciTableComponent(sciTable({
        datasource: signal([]),
        columns: table => table,
        injector: TestBed.inject(Injector),
      }));
      const table = new TablePO(fixture);

      // Simulate preloading cell values.
      preloader.loading.set(true);
      await fixture.whenStable();
      expect(model.loading()).toEqual(true);
      expect(table.loadingIndicator).toBeDefined();

      // Simulate completed preloading cell values.
      preloader.loading.set(false);
      await fixture.whenStable();

      expect(model.loading()).toEqual(false);
      expect(table.loadingIndicator).toBeNull();
    });

    describe('Sorting', () => {

      it('should be sortable (defaults)', async () => {
        const data = signal(new Array<{string: string; number: number; boolean: boolean; date: string}>());
        const templateFixture = TestBed.createComponent(CustomColumnTemplateProviderComponent);

        const {fixture, model} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table
            .addStringColumn({
              name: 'column:string',
              value: item => item.string,
            })
            .addNumberColumn({
              name: 'column:number',
              value: item => item.number,
            })
            .addBooleanColumn({
              name: 'column:boolean',
              value: item => item.boolean,
            })
            .addDateColumn({
              name: 'column:date',
              value: item => item.date,
            })
            .addComponentColumn({
              name: 'column:component',
              component: item => ({
                component: CustomColumnComponent,
                bindings: [inputBinding('value', () => item)],
              }),
            })
            .addTemplateColumn({
              name: 'column:template',
              template: () => ({
                template: templateFixture.componentInstance.template(),
              }),
            })
            .addComponentColumn({
              name: 'column:component-sortable',
              component: item => ({
                component: CustomColumnComponent,
                bindings: [inputBinding('value', () => item)],
              }),
              sortable: {comparator: () => 0},
            })
            .addTemplateColumn({
              name: 'column:template-sortable',
              template: () => ({
                template: templateFixture.componentInstance.template(),
              }),
              sortable: {comparator: () => 0},
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        expect(table.column({name: 'column:string'})!.sortable).toBeTrue();
        expect(table.column({name: 'column:number'})!.sortable).toBeTrue();
        expect(table.column({name: 'column:boolean'})!.sortable).toBeTrue();
        expect(table.column({name: 'column:date'})!.sortable).toBeTrue();
        expect(table.column({name: 'column:component'})!.sortable).toBeFalse();
        expect(table.column({name: 'column:template'})!.sortable).toBeFalse();
        expect(table.column({name: 'column:component-sortable'})!.sortable).toBeTrue();
        expect(table.column({name: 'column:template-sortable'})!.sortable).toBeTrue();

        // Disable 'sortable' at table-level.
        model.sortable.set(false);
        await table.waitUntilStable();

        expect(table.column({name: 'column:string'})!.sortable).toBeFalse();
        expect(table.column({name: 'column:number'})!.sortable).toBeFalse();
        expect(table.column({name: 'column:boolean'})!.sortable).toBeFalse();
        expect(table.column({name: 'column:date'})!.sortable).toBeFalse();
        expect(table.column({name: 'column:component'})!.sortable).toBeFalse();
        expect(table.column({name: 'column:template'})!.sortable).toBeFalse();
        expect(table.column({name: 'column:component-sortable'})!.sortable).toBeFalse();
        expect(table.column({name: 'column:template-sortable'})!.sortable).toBeFalse();
      });

      it('should sort string column', async () => {
        const data = signal([{string: 'b'}, {string: 'c'}, {string: undefined}, {string: undefined}, {string: 'a'}]);

        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table.addStringColumn({
            name: 'column:string',
            value: item => item.string,
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:string'})!;

        await column.toggleSort();
        expect(await column.values()).toEqual(['a', 'b', 'c', '', '']);

        await column.toggleSort();
        expect(await column.values()).toEqual(['c', 'b', 'a', '', '']);

        await column.toggleSort();
        expect(await column.values()).toEqual(['b', 'c', '', '', 'a']);
      });

      it('should sort number column', async () => {
        const data = signal([{number: 1}, {number: 3}, {number: undefined}, {number: undefined}, {number: 2}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table.addNumberColumn({
            name: 'column:number',
            value: item => item.number,
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:number'})!;

        await column.toggleSort();
        expect(await column.values()).toEqual(['1', '2', '3', '', '']);

        await column.toggleSort();
        expect(await column.values()).toEqual(['3', '2', '1', '', '']);

        await column.toggleSort();
        expect(await column.values()).toEqual(['1', '3', '', '', '2']);
      });

      it('should sort boolean column', async () => {
        const data = signal([{boolean: true}, {boolean: false}, {boolean: undefined}, {boolean: undefined}, {boolean: true}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table.addBooleanColumn({
            name: 'column:boolean',
            value: item => item.boolean,
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:boolean'})!;

        await column.toggleSort();
        expect(await column.values()).toEqual(['true', 'true', 'false', '', '']);

        await column.toggleSort();
        expect(await column.values()).toEqual(['false', 'true', 'true', '', '']);

        await column.toggleSort();
        expect(await column.values()).toEqual(['true', 'false', '', '', 'true']);
      });

      it('should sort enum column', async () => {
        const data = signal([{value: '1'}, {value: '3'}, {value: undefined}, {value: undefined}, {value: '2'}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table.addEnumColumn({
            name: 'column:enum',
            value: item => item.value,
            values: [
              {value: '1', label: 'Entry 1'},
              {value: '2', label: 'Entry 2'},
              {value: '3', label: 'Entry 3'},
            ],
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:enum'})!;

        await column.toggleSort();
        expect(await column.values()).toEqual(['Entry 1', 'Entry 2', 'Entry 3', '', '']);

        await column.toggleSort();
        expect(await column.values()).toEqual(['Entry 3', 'Entry 2', 'Entry 1', '', '']);

        await column.toggleSort();
        expect(await column.values()).toEqual(['Entry 1', 'Entry 3', '', '', 'Entry 2']);
      });

      it('should sort icon column', async () => {
        const data = signal([{value: '0'}, {value: '2'}, {value: undefined}, {value: undefined}, {value: '1'}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table.addIconColumn({
            name: 'column:icon',
            value: item => item.value,
            values: [
              {value: '0', icon: 'info', label: 'Info'},
              {value: '1', icon: 'warning', label: 'Warning'},
              {value: '2', icon: 'error', label: 'Error'},
            ],
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:icon'})!;

        await column.toggleSort();
        expect(table.rows.map(row => row.cells.map(cell => cell.data))).toEqual([
          [jasmine.objectContaining({value: '0', icon: 'info', label: ''})],
          [jasmine.objectContaining({value: '1', icon: 'warning', label: ''})],
          [jasmine.objectContaining({value: '2', icon: 'error', label: ''})],
          [jasmine.objectContaining({value: null, icon: null, label: ''})],
          [jasmine.objectContaining({value: null, icon: null, label: ''})],
        ]);

        await column.toggleSort();
        expect(table.rows.map(row => row.cells.map(cell => cell.data))).toEqual([
          [jasmine.objectContaining({value: '2', icon: 'error', label: ''})],
          [jasmine.objectContaining({value: '1', icon: 'warning', label: ''})],
          [jasmine.objectContaining({value: '0', icon: 'info', label: ''})],
          [jasmine.objectContaining({value: null, icon: null, label: ''})],
          [jasmine.objectContaining({value: null, icon: null, label: ''})],
        ]);

        await column.toggleSort();
        expect(table.rows.map(row => row.cells.map(cell => cell.data))).toEqual([
          [jasmine.objectContaining({value: '0', icon: 'info', label: ''})],
          [jasmine.objectContaining({value: '2', icon: 'error', label: ''})],
          [jasmine.objectContaining({value: null, icon: null, label: ''})],
          [jasmine.objectContaining({value: null, icon: null, label: ''})],
          [jasmine.objectContaining({value: '1', icon: 'warning', label: ''})],
        ]);
      });

      it('should sort date column', async () => {
        const date1 = new Date('2026-05-30').getTime();
        const date2 = new Date('2026-06-15');
        const date3 = '2025-04-15';
        const date4 = '2026-02-17T08:16:00.000Z';
        const date5 = '2026-10-04T11:54:43+02:00';

        const data = signal([{date: date1}, {date: date2}, {date: date3}, {date: date4}, {date: undefined}, {date: undefined}, {date: date5}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table.addDateColumn({
            name: 'column:date',
            value: item => item.date,
            format: 'dd.MM.yyyy',
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:date'})!;
        expect(await column.values()).toEqual(['30.05.2026', '15.06.2026', '15.04.2025', '17.02.2026', '', '', '04.10.2026']);

        await column.toggleSort();
        expect(await column.values()).toEqual(['15.04.2025', '17.02.2026', '30.05.2026', '15.06.2026', '04.10.2026', '', '']);

        await column.toggleSort();
        expect(await column.values()).toEqual(['04.10.2026', '15.06.2026', '30.05.2026', '17.02.2026', '15.04.2025', '', '']);

        await column.toggleSort();
        expect(await column.values()).toEqual(['30.05.2026', '15.06.2026', '15.04.2025', '17.02.2026', '', '', '04.10.2026']);
      });

      it('should sort time column', async () => {
        const data = signal([
          {row: '1', time: '2025-02-20T08:16:43Z'},
          {row: '2', time: 'T11:55:29+02:00'},
          {row: '3', time: '15:15:08Z'},
          {row: '4', time: 'T15:15:08Z'},
          {row: '5', time: '2025-02-17T10:16:43Z'},
          {row: '6', time: '2025-02-17T09:16:43Z'},
          {row: '7', time: '2025-02-17T09:16:43.000Z'},
          {row: '8', time: '2025-02-17T09:15:43Z'},
          {row: '9', time: '2024-02-17T09:15:43Z'},
          {row: '10', time: undefined},
          {row: '11', time: undefined},
          {row: '12', time: '2024-10-13:20:00+02:00'},
        ]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table
            .addStringColumn({
              name: 'column:row',
              value: item => item.row,
            })
            .addDateColumn({
              name: 'column:time',
              value: item => item.time,
              format: 'HH:mm:ss',
              timezone: 'UTC',
            })
            .addStringColumn({
              name: 'column:string',
              value: item => item.time,
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:time'})!;

        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['1', '08:16:43', '2025-02-20T08:16:43Z'],
          ['2', '09:55:29', 'T11:55:29+02:00'],
          ['3', '15:15:08', '15:15:08Z'],
          ['4', '15:15:08', 'T15:15:08Z'],
          ['5', '10:16:43', '2025-02-17T10:16:43Z'],
          ['6', '09:16:43', '2025-02-17T09:16:43Z'],
          ['7', '09:16:43', '2025-02-17T09:16:43.000Z'],
          ['8', '09:15:43', '2025-02-17T09:15:43Z'],
          ['9', '09:15:43', '2024-02-17T09:15:43Z'],
          ['10', '', ''],
          ['11', '', ''],
          ['12', '18:00:00', '2024-10-13:20:00+02:00'],
        ]);

        await column.toggleSort();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['2', '09:55:29', 'T11:55:29+02:00'],
          ['3', '15:15:08', '15:15:08Z'],
          ['4', '15:15:08', 'T15:15:08Z'],
          ['9', '09:15:43', '2024-02-17T09:15:43Z'],
          ['12', '18:00:00', '2024-10-13:20:00+02:00'],
          ['8', '09:15:43', '2025-02-17T09:15:43Z'],
          ['6', '09:16:43', '2025-02-17T09:16:43Z'],
          ['7', '09:16:43', '2025-02-17T09:16:43.000Z'],
          ['5', '10:16:43', '2025-02-17T10:16:43Z'],
          ['1', '08:16:43', '2025-02-20T08:16:43Z'],
          ['10', '', ''],
          ['11', '', ''],
        ]);

        await column.toggleSort();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['1', '08:16:43', '2025-02-20T08:16:43Z'],
          ['5', '10:16:43', '2025-02-17T10:16:43Z'],
          ['6', '09:16:43', '2025-02-17T09:16:43Z'],
          ['7', '09:16:43', '2025-02-17T09:16:43.000Z'],
          ['8', '09:15:43', '2025-02-17T09:15:43Z'],
          ['12', '18:00:00', '2024-10-13:20:00+02:00'],
          ['9', '09:15:43', '2024-02-17T09:15:43Z'],
          ['3', '15:15:08', '15:15:08Z'],
          ['4', '15:15:08', 'T15:15:08Z'],
          ['2', '09:55:29', 'T11:55:29+02:00'],
          ['10', '', ''],
          ['11', '', ''],
        ]);

        await column.toggleSort();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['1', '08:16:43', '2025-02-20T08:16:43Z'],
          ['2', '09:55:29', 'T11:55:29+02:00'],
          ['3', '15:15:08', '15:15:08Z'],
          ['4', '15:15:08', 'T15:15:08Z'],
          ['5', '10:16:43', '2025-02-17T10:16:43Z'],
          ['6', '09:16:43', '2025-02-17T09:16:43Z'],
          ['7', '09:16:43', '2025-02-17T09:16:43.000Z'],
          ['8', '09:15:43', '2025-02-17T09:15:43Z'],
          ['9', '09:15:43', '2024-02-17T09:15:43Z'],
          ['10', '', ''],
          ['11', '', ''],
          ['12', '18:00:00', '2024-10-13:20:00+02:00'],
        ]);
      });

      it('should sort string column with custom sort comparator', async () => {
        const data = signal([{string: '1'}, {string: '3'}, {string: undefined}, {string: undefined}, {string: '2'}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table.addStringColumn({
            name: 'column:string',
            value: item => item.string,
            sortable: {comparator: (a, b) => Number(b.item.string) - Number(a.item.string)},
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:string'})!;

        expect(await column.values()).toEqual(['1', '3', '', '', '2']);

        await column.toggleSort();
        expect(await column.values()).toEqual(['3', '2', '1', '', '']);

        await column.toggleSort();
        expect(await column.values()).toEqual(['1', '2', '3', '', '']);

        await column.toggleSort();
        expect(await column.values()).toEqual(['1', '3', '', '', '2']);
      });

      it('should sort component column with custom sort comparator', async () => {
        const data = signal([1, 3, 2]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table.addComponentColumn({
            name: 'column:component',
            component: item => ({
              component: CustomColumnComponent,
              bindings: [inputBinding('value', () => item)],
            }),
            sortable: {comparator: (a, b) => a.item - b.item},
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:component'})!;

        expect(await column.values()).toEqual(['1', '3', '2']);

        await column.toggleSort();
        expect(await column.values()).toEqual(['1', '2', '3']);

        await column.toggleSort();
        expect(await column.values()).toEqual(['3', '2', '1']);

        await column.toggleSort();
        expect(await column.values()).toEqual(['1', '3', '2']);
      });

      it('should sort template column with custom sort comparator', async () => {
        const templateFixture = TestBed.createComponent(CustomColumnTemplateProviderComponent);

        const data = signal([1, 3, 2]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table.addTemplateColumn({
            name: 'column:template',
            template: () => ({
              template: templateFixture.componentInstance.template(),
            }),
            sortable: {comparator: (a, b) => a.item - b.item},
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:template'})!;

        expect(await column.values()).toEqual(['1', '3', '2']);

        await column.toggleSort();
        expect(await column.values()).toEqual(['1', '2', '3']);

        await column.toggleSort();
        expect(await column.values()).toEqual(['3', '2', '1']);

        await column.toggleSort();
        expect(await column.values()).toEqual(['1', '3', '2']);
      });
    });

    describe('Filtering (per Column)', () => {

      it('should be filterable (defaults)', async () => {
        const data = signal(new Array<{string: string; number: number; boolean: boolean; date: string}>());
        const templateFixture = TestBed.createComponent(CustomColumnTemplateProviderComponent);

        const {fixture, model} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table
            .addStringColumn({
              name: 'column:string',
              value: item => item.string,
            })
            .addNumberColumn({
              name: 'column:number',
              value: item => item.number,
            })
            .addBooleanColumn({
              name: 'column:boolean',
              value: item => item.boolean,
            })
            .addDateColumn({
              name: 'column:date',
              value: item => item.date,
            })
            .addComponentColumn({
              name: 'column:component',
              component: item => ({
                component: CustomColumnComponent,
                bindings: [inputBinding('value', () => item)],
              }),
            })
            .addTemplateColumn({
              name: 'column:template',
              template: () => ({
                template: templateFixture.componentInstance.template(),
              }),
            })
            .addComponentColumn({
              name: 'column:component-filterable',
              component: item => ({
                component: CustomColumnComponent,
                bindings: [inputBinding('value', () => item)],
              }),
              filterable: {matcher: () => false},
            })
            .addTemplateColumn({
              name: 'column:template-filterable',
              template: () => ({
                template: templateFixture.componentInstance.template(),
              }),
              filterable: {matcher: () => false},
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        expect(table.column({name: 'column:string'})!.filterable).toBeFalse();
        expect(table.column({name: 'column:number'})!.filterable).toBeFalse();
        expect(table.column({name: 'column:boolean'})!.filterable).toBeFalse();
        expect(table.column({name: 'column:date'})!.filterable).toBeFalse();
        expect(table.column({name: 'column:component'})!.filterable).toBeFalse();
        expect(table.column({name: 'column:template'})!.filterable).toBeFalse();
        expect(table.column({name: 'column:component-filterable'})!.filterable).toBeFalse();
        expect(table.column({name: 'column:template-filterable'})!.filterable).toBeFalse();

        // Enable 'filterable' at table-level.
        model.filterable.set(true);
        await table.waitUntilStable();

        expect(table.column({name: 'column:string'})!.filterable).toBeTrue();
        expect(table.column({name: 'column:number'})!.filterable).toBeTrue();
        expect(table.column({name: 'column:boolean'})!.filterable).toBeTrue();
        expect(table.column({name: 'column:date'})!.filterable).toBeTrue();
        expect(table.column({name: 'column:component'})!.filterable).toBeTrue();
        expect(table.column({name: 'column:template'})!.filterable).toBeTrue();
        expect(table.column({name: 'column:component-filterable'})!.filterable).toBeTrue();
        expect(table.column({name: 'column:template-filterable'})!.filterable).toBeTrue();
      });

      it('should filter string column', async () => {
        const data = signal([{string: 'a'}, {string: 'c'}, {string: undefined}, {string: 'b'}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table.addStringColumn({
            name: 'column:string',
            value: item => item.string,
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:string'})!;

        await column.filter('c');
        expect(await column.values()).toEqual(['c']);

        await column.filter('');
        expect(await column.values()).toEqual(['a', 'c', '', 'b']);
      });

      it('should filter number column', async () => {
        const data = signal([{number: 1}, {number: 3}, {number: undefined}, {number: 2}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table.addNumberColumn({
            name: 'column:number',
            value: item => item.number,
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:number'})!;

        await column.filter('3');
        expect(await column.values()).toEqual(['3']);

        await column.filter('');
        expect(await column.values()).toEqual(['1', '3', '', '2']);
      });

      it('should filter boolean column', async () => {
        const data = signal([{boolean: true}, {boolean: false}, {boolean: undefined}, {boolean: true}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table.addBooleanColumn({
            name: 'column:boolean',
            value: item => item.boolean,
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:boolean'})!;

        await column.filter(true);
        expect(await column.values()).toEqual(['true', 'true']);

        await column.filter(null);
        expect(await column.values()).toEqual(['true', 'false', '', 'true']);
      });

      it('should filter date column', async () => {
        const date1 = new Date('2026-05-30').getTime();
        const date2 = new Date('2026-06-15');
        const date3 = '2025-04-15';
        const date4 = '2026-02-17T08:16:00.000Z';
        const date5 = '2026-10-04T11:54:43+02:00';

        const data = signal([{date: date1}, {date: date2}, {date: date3}, {date: date4}, {date: undefined}, {date: date5}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table.addDateColumn({
            name: 'column:date',
            value: item => item.date,
            format: 'dd.MM.yyyy',
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:date'})!;
        expect(await column.values()).toEqual(['30.05.2026', '15.06.2026', '15.04.2025', '17.02.2026', '', '04.10.2026']);

        await column.filter('2026');
        expect(await column.values()).toEqual(['30.05.2026', '15.06.2026', '17.02.2026', '04.10.2026']);

        await column.filter('2025');
        expect(await column.values()).toEqual(['15.04.2025']);

        await column.filter('15.06.2026');
        expect(await column.values()).toEqual(['15.06.2026']);

        await column.filter('11:54:43'); // Time of date 5 (not displayed)
        expect(await column.values()).toEqual([]);

        await column.filter('06');
        expect(await column.values()).toEqual(['15.06.2026']);

        await column.filter('15');
        expect(await column.values()).toEqual(['15.06.2026', '15.04.2025']);

        await column.filter('');
        expect(await column.values()).toEqual(['30.05.2026', '15.06.2026', '15.04.2025', '17.02.2026', '', '04.10.2026']);
      });

      it('should filter enum column (single)', async () => {
        const data = signal([{value: '1'}, {value: '3'}, {value: undefined}, {value: undefined}, {value: '2'}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table.addEnumColumn({
            name: 'column:enum',
            value: item => item.value,
            values: [
              {value: '1', label: 'Entry 1'},
              {value: '2', label: 'Entry 2'},
              {value: '3', label: 'Entry 3'},
            ],
            filterable: 'single',
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:enum'})!;

        await column.filter('1');
        expect(await column.values()).toEqual(['Entry 1']);

        await column.filter('3');
        expect(await column.values()).toEqual(['Entry 3']);

        await column.filter(null);
        expect(await column.values()).toEqual(['Entry 1', 'Entry 3', '', '', 'Entry 2']);
      });

      it('should filter enum column (multi)', async () => {
        const data = signal([{value: '1'}, {value: '3'}, {value: undefined}, {value: undefined}, {value: '2'}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table.addEnumColumn({
            name: 'column:enum',
            value: item => item.value,
            values: [
              {value: '1', label: 'Entry 1'},
              {value: '2', label: 'Entry 2'},
              {value: '3', label: 'Entry 3'},
            ],
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:enum'})!;

        await column.filter(['1']);
        expect(await column.values()).toEqual(['Entry 1']);

        await column.filter(['3']);
        expect(await column.values()).toEqual(['Entry 1', 'Entry 3']);

        await column.filter(['1']);
        expect(await column.values()).toEqual(['Entry 3']);

        await column.filter(null);
        expect(await column.values()).toEqual(['Entry 1', 'Entry 3', '', '', 'Entry 2']);

        await column.filter(['1', '3']);
        expect(await column.values()).toEqual(['Entry 1', 'Entry 3']);
      });

      it('should filter icon column (single)', async () => {
        const data = signal([{value: '0'}, {value: '2'}, {value: undefined}, {value: undefined}, {value: '1'}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table.addIconColumn({
            name: 'column:icon',
            value: item => item.value,
            values: [
              {value: '0', icon: 'info', label: 'Info'},
              {value: '1', icon: 'warning', label: 'Warning'},
              {value: '2', icon: 'error', label: 'Error'},
            ],
            filterable: 'single',
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:icon'})!;

        await column.filter('0');
        expect(table.rows.map(row => row.cells.map(cell => cell.data))).toEqual([
          [jasmine.objectContaining({value: '0', icon: 'info', label: ''})],
        ]);

        await column.filter('2');
        expect(table.rows.map(row => row.cells.map(cell => cell.data))).toEqual([
          [jasmine.objectContaining({value: '2', icon: 'error', label: ''})],
        ]);

        await column.filter(null);
        expect(table.rows.map(row => row.cells.map(cell => cell.data))).toEqual([
          [jasmine.objectContaining({value: '0', icon: 'info', label: ''})],
          [jasmine.objectContaining({value: '2', icon: 'error', label: ''})],
          [jasmine.objectContaining({value: null, icon: null, label: ''})],
          [jasmine.objectContaining({value: null, icon: null, label: ''})],
          [jasmine.objectContaining({value: '1', icon: 'warning', label: ''})],
        ]);
      });

      it('should filter icon column (multi)', async () => {
        const data = signal([{value: '0'}, {value: '2'}, {value: undefined}, {value: undefined}, {value: '1'}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table.addIconColumn({
            name: 'column:icon',
            value: item => item.value,
            values: [
              {value: '0', icon: 'info', label: 'Info'},
              {value: '1', icon: 'warning', label: 'Warning'},
              {value: '2', icon: 'error', label: 'Error'},
            ],
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:icon'})!;

        await column.filter(['0']);
        expect(table.rows.map(row => row.cells.map(cell => cell.data))).toEqual([
          [jasmine.objectContaining({value: '0', icon: 'info', label: ''})],
        ]);

        await column.filter(['2']);
        expect(table.rows.map(row => row.cells.map(cell => cell.data))).toEqual([
          [jasmine.objectContaining({value: '0', icon: 'info', label: ''})],
          [jasmine.objectContaining({value: '2', icon: 'error', label: ''})],
        ]);

        await column.filter(['0']);
        expect(table.rows.map(row => row.cells.map(cell => cell.data))).toEqual([
          [jasmine.objectContaining({value: '2', icon: 'error', label: ''})],
        ]);

        await column.filter(null);
        expect(table.rows.map(row => row.cells.map(cell => cell.data))).toEqual([
          [jasmine.objectContaining({value: '0', icon: 'info', label: ''})],
          [jasmine.objectContaining({value: '2', icon: 'error', label: ''})],
          [jasmine.objectContaining({value: null, icon: null, label: ''})],
          [jasmine.objectContaining({value: null, icon: null, label: ''})],
          [jasmine.objectContaining({value: '1', icon: 'warning', label: ''})],
        ]);

        await column.filter(['0', '2']);
        expect(table.rows.map(row => row.cells.map(cell => cell.data))).toEqual([
          [jasmine.objectContaining({value: '0', icon: 'info', label: ''})],
          [jasmine.objectContaining({value: '2', icon: 'error', label: ''})],
        ]);
      });

      it('should filter string column with custom filter matcher', async () => {
        const data = signal([{name: 'alpha'}, {name: 'beta'}, {name: undefined}, {name: 'gamma'}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table.addStringColumn({
            name: 'column:string',
            value: item => item.name,
            filterable: {matcher: (text, context) => context.value.length === text.length},
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:string'})!;

        await column.filter('abcd');
        expect(await column.values()).toEqual(['beta']);

        await column.filter('');
        expect(await column.values()).toEqual(['alpha', 'beta', '', 'gamma']);
      });

      it('should filter component column with custom filter matcher', async () => {
        const data = signal(['alpha', 'beta', 'gamma']);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table.addComponentColumn({
            name: 'column:component',
            component: item => ({
              component: CustomColumnComponent,
              bindings: [inputBinding('value', () => item)],
            }),
            filterable: {matcher: (text, context) => context.item.length === text.length},
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:component'})!;

        await column.filter('abcd');
        expect(await column.values()).toEqual(['beta']);

        await column.filter('');
        expect(await column.values()).toEqual(['alpha', 'beta', 'gamma']);
      });

      it('should filter template column with custom filter matcher', async () => {
        const template = TestBed.createComponent(CustomColumnTemplateProviderComponent).componentInstance.template();

        const data = signal(['alpha', 'beta', 'gamma']);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table.addTemplateColumn({
            name: 'column:template',
            template: () => ({template: template}),
            filterable: {matcher: (text, context) => context.item.length === text.length},
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:template'})!;

        await column.filter('abcd');
        expect(await column.values()).toEqual(['beta']);

        await column.filter('');
        expect(await column.values()).toEqual(['alpha', 'beta', 'gamma']);
      });

      it('should ignore invalid number input', async () => {
        const data = signal([{number: 1}, {number: 3}, {number: 2}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table.addNumberColumn({
            name: 'column:number',
            value: item => item.number,
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:number'})!;

        await column.filter('invalid');
        expect(await column.values()).toEqual(['1', '3', '2']);
      });

      it('should trim string filter input', async () => {
        const data = signal([{string: 'alpha'}, {string: 'beta'}, {string: 'gamma'}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table.addStringColumn({
            name: 'column:string',
            value: item => item.string,
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:string'})!;

        await column.filter(' beta ');
        expect(await column.values()).toEqual(['beta']);
      });

      it('should filter string column case-insensitively', async () => {
        const data = signal([{string: 'Alpha'}, {string: 'beta'}, {string: 'gamma'}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table.addStringColumn({
            name: 'column:string',
            value: item => item.string,
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:string'})!;

        await column.filter('ALPHA');
        expect(await column.values()).toEqual(['Alpha']);
      });

      it('should filter by multiple column filters', async () => {
        const data = signal([
          {value1: '1', value2: 'a'},
          {value1: '1', value2: undefined},
          {value1: '3', value2: 'c'},
        ]);

        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table
            .addStringColumn({
              name: 'column:1',
              value: item => item.value1,
            })
            .addStringColumn({
              name: 'column:2',
              value: item => item.value2,
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column1 = table.column({name: 'column:1'})!;
        const column2 = table.column({name: 'column:2'})!;

        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['1', 'a'],
          ['1', ''],
          ['3', 'c'],
        ]);

        await column1.filter('1');
        await column2.filter('a');
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['1', 'a'],
        ]);

        await column1.filter('1');
        await column2.filter(null);
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['1', 'a'],
          ['1', ''],
        ]);

        await column1.filter(null);
        await column2.filter('a');
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['1', 'a'],
        ]);
      });
    });

    describe('Filtering (per Table)', () => {

      it('should filter string column using a global filter', async () => {
        const data = signal([{row: '1', string: 'alpha'}, {row: '2', string: 'beta'}, {row: '3', string: 'gamma'}, {row: '4', string: undefined}]);
        const {fixture, model} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table
            .addStringColumn({
              name: 'column:row',
              value: item => item.row,
              filterable: {matcher: () => false}, // exclude from filtering
            })
            .addStringColumn({
              name: 'column:string',
              value: item => item.string,
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        model.filter('alpha');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['1', 'alpha'],
        ]);

        model.filter('a');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['1', 'alpha'],
          ['2', 'beta'],
          ['3', 'gamma'],
        ]);

        model.filter('m');
        await table.waitUntilStable();
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['3', 'gamma'],
        ]);

        model.filter(null);
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['1', 'alpha'],
          ['2', 'beta'],
          ['3', 'gamma'],
          ['4', ''],
        ]);
      });

      it('should filter number column using a global filter', async () => {
        const data = signal([{row: '1', number: 0}, {row: '2', number: 1}, {row: '3', number: 10}, {row: '4', number: 11}, {row: '5', number: undefined}]);
        const {fixture, model} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table
            .addStringColumn({
              name: 'column:row',
              value: item => item.row,
              filterable: {matcher: () => false}, // exclude from filtering
            })
            .addNumberColumn({
              name: 'column:number',
              value: item => item.number,
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        model.filter('0');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['1', '0'],
        ]);

        model.filter('1');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['2', '1'],
        ]);

        model.filter('2');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([]);

        model.filter('10');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['3', '10'],
        ]);

        model.filter('11');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['4', '11'],
        ]);

        model.filter('12');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([]);

        model.filter(null);
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['1', '0'],
          ['2', '1'],
          ['3', '10'],
          ['4', '11'],
          ['5', ''],
        ]);
      });

      it('should filter boolean column using a global filter', async () => {
        const data = signal([{row: '1', boolean: true}, {row: '2', boolean: false}, {row: '3', boolean: true}, {row: '4', boolean: false}, {row: '5', boolean: undefined}]);
        const {fixture, model} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table
            .addStringColumn({
              name: 'column:row',
              value: item => item.row,
              filterable: {matcher: () => false}, // exclude from filtering
            })
            .addBooleanColumn({
              name: 'column:boolean',
              value: item => item.boolean,
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        model.filter('yes');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['1', 'true'],
          ['3', 'true'],
        ]);

        model.filter('no');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['2', 'false'],
          ['4', 'false'],
        ]);

        model.filter('true'); // not supported
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([]);

        model.filter('false'); // not supported
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([]);

        model.filter('0'); // not supported
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([]);

        model.filter('1'); // not supported
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([]);

        model.filter(null);
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['1', 'true'],
          ['2', 'false'],
          ['3', 'true'],
          ['4', 'false'],
          ['5', ''],
        ]);
      });

      it('should filter date column using a global filter', async () => {
        const date1 = new Date('2026-05-30').getTime();
        const date2 = new Date('2026-06-15');
        const date3 = '2025-04-15';
        const date4 = '2026-02-17T08:16:00.000Z';
        const date5 = '2026-10-04T11:54:43+02:00';

        const data = signal([{row: '1', date: date1}, {row: '2', date: date2}, {row: '3', date: date3}, {row: '4', date: date4}, {row: '5', date: date5}, {row: '6', date: undefined}]);
        const {fixture, model} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table
            .addStringColumn({
              name: 'column:row',
              value: item => item.row,
              filterable: {matcher: () => false}, // exclude from filtering
            })
            .addDateColumn({
              name: 'column:date',
              value: item => item.date,
              format: 'dd.MM.yyyy',
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['1', '30.05.2026'],
          ['2', '15.06.2026'],
          ['3', '15.04.2025'],
          ['4', '17.02.2026'],
          ['5', '04.10.2026'],
          ['6', ''],
        ]);

        model.filter('2026');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['1', '30.05.2026'],
          ['2', '15.06.2026'],
          ['4', '17.02.2026'],
          ['5', '04.10.2026'],
        ]);

        model.filter('2025');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['3', '15.04.2025'],
        ]);

        model.filter('15.06.2026');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['2', '15.06.2026'],
        ]);

        model.filter('11:54:43');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([]);

        model.filter('06');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['2', '15.06.2026'],
        ]);

        model.filter('15');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['2', '15.06.2026'],
          ['3', '15.04.2025'],
        ]);

        model.filter('');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['1', '30.05.2026'],
          ['2', '15.06.2026'],
          ['3', '15.04.2025'],
          ['4', '17.02.2026'],
          ['5', '04.10.2026'],
          ['6', ''],
        ]);
      });

      it('should filter enum column using a global filter', async () => {
        const data = signal([{row: '1', value: '1'}, {row: '2', value: '3'}, {row: '3', value: '2'}, {row: '4', value: undefined}]);
        const {fixture, model} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table
            .addStringColumn({
              name: 'column:row',
              value: item => item.row,
              filterable: {matcher: () => false}, // exclude from filtering
            })
            .addEnumColumn({
              name: 'column:enum',
              value: item => item.value,
              values: [
                {value: '1', label: 'Entry 1 (x)'},
                {value: '2', label: 'Entry 2 (y)'},
                {value: '3', label: 'Entry 3 (x)'},
              ],
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        model.filter('Entry 1');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['1', 'Entry 1 (x)'],
        ]);

        model.filter('Entry 2');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['3', 'Entry 2 (y)'],
        ]);

        model.filter('x');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['1', 'Entry 1 (x)'],
          ['2', 'Entry 3 (x)'],
        ]);

        model.filter(null);
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['1', 'Entry 1 (x)'],
          ['2', 'Entry 3 (x)'],
          ['3', 'Entry 2 (y)'],
          ['4', ''],
        ]);
      });

      it('should filter icon column using a global filter', async () => {
        const data = signal([{row: '1', value: '0'}, {row: '2', value: '2'}, {row: '3', value: '1'}, {row: '4', value: undefined}]);

        const {fixture, model} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table
            .addStringColumn({
              name: 'column:row',
              value: item => item.row,
              filterable: {matcher: () => false}, // exclude from filtering
            })
            .addIconColumn({
              name: 'column:icon',
              value: item => item.value,
              values: [
                {value: '0', icon: 'info', label: 'Info (x)'},
                {value: '1', icon: 'warning', label: 'Warning (y)'},
                {value: '2', icon: 'error', label: 'Error (x)'},
              ],
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        model.filter('Info');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['1', '0'],
        ]);

        model.filter('warn');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['3', '1'],
        ]);

        model.filter('x');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['1', '0'],
          ['2', '2'],
        ]);

        model.filter(null);
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['1', '0'],
          ['2', '2'],
          ['3', '1'],
          ['4', ''],
        ]);
      });

      it('should filter component column using a global filter (without comparator)', async () => {
        const data = signal([{row: '1', string: 'alpha'}, {row: '2', string: 'beta'}, {row: '3', string: 'gamma'}, {row: '4', string: undefined}]);
        const {fixture, model} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table
            .addStringColumn({
              name: 'column:row',
              value: item => item.row,
              filterable: {matcher: () => false}, // exclude from filtering
            })
            .addComponentColumn({
              name: 'column:component',
              component: item => ({
                component: CustomColumnComponent,
                bindings: [inputBinding('value', () => item.string)],
              }),
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        model.filter('no match');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([]);
      });

      it('should filter component column using a global filter (with comparator)', async () => {
        const data = signal([{row: '1', string: 'alpha'}, {row: '2', string: 'beta'}, {row: '3', string: 'gamma'}]);
        const {fixture, model} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table
            .addStringColumn({
              name: 'column:row',
              value: item => item.row,
              filterable: {matcher: () => false}, // exclude from filtering
            })
            .addComponentColumn({
              name: 'column:component',
              component: item => ({
                component: CustomColumnComponent,
                bindings: [inputBinding('value', () => item.string)],
              }),
              filterable: {matcher: (text, context) => context.item.string === text},
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        model.filter('beta');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['2', 'beta'],
        ]);

        model.filter('no match');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([]);
      });

      it('should filter template column using a global filter (without comparator)', async () => {
        const template = TestBed.createComponent(CustomColumnTemplateProviderComponent).componentInstance.template();

        const data = signal([{row: '1', string: 'alpha'}, {row: '2', string: 'beta'}, {row: '3', string: 'gamma'}, {row: '4', string: undefined}]);
        const {fixture, model} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table
            .addStringColumn({
              name: 'column:row',
              value: item => item.row,
              filterable: {matcher: () => false}, // exclude from filtering
            })
            .addTemplateColumn({
              name: 'column:template',
              template: item => ({template: template, context: {$implicit: item.string}}),
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        model.filter('no match');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([]);
      });

      it('should filter template column using a global filter (with comparator)', async () => {
        const template = TestBed.createComponent(CustomColumnTemplateProviderComponent).componentInstance.template();

        const data = signal([{row: '1', string: 'alpha'}, {row: '2', string: 'beta'}, {row: '3', string: 'gamma'}]);
        const {fixture, model} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table
            .addStringColumn({
              name: 'column:row',
              value: item => item.row,
              filterable: {matcher: () => false}, // exclude from filtering
            })
            .addTemplateColumn({
              name: 'column:template',
              template: item => ({template: template, context: {$implicit: item.string}}),
              filterable: {matcher: (text, context) => context.item.string === text},
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        model.filter('beta');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['2', 'beta'],
        ]);

        model.filter('no match');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([]);
      });

      it('should filter cross-column using a global filter', async () => {
        const template = TestBed.createComponent(CustomColumnTemplateProviderComponent).componentInstance.template();
        const data = signal([
          {row: '1', string: 'alpha', number: 2, boolean: true, date: '2026-07-01', enumValue: 'enum-1', iconValue: 'icon-1', undefined: undefined},
          {row: '2', string: 'beta', number: 1, boolean: false, date: '2026-07-02', enumValue: 'enum-1', iconValue: 'icon-1', undefined: undefined},
          {row: '3', string: 'gamma', number: 0, boolean: true, date: '2026-07-03', enumValue: 'enum-2', iconValue: 'icon-2', undefined: undefined},
          {row: '4', string: 'delta', number: 10, boolean: false, date: '2026-07-04', enumValue: 'enum-2', iconValue: 'icon-2', undefined: undefined},
        ]);
        const {fixture, model} = createSciTableComponent(sciTable({
          datasource: data,
          columns: table => table
            .addStringColumn({
              name: 'column:row',
              value: item => item.row,
              filterable: {matcher: () => false}, // exclude from filtering
            })
            .addStringColumn({
              name: 'column:string',
              value: item => item.string,
            })
            .addNumberColumn({
              name: 'column:number',
              value: item => item.number,
            })
            .addBooleanColumn({
              name: 'column:boolean',
              value: item => item.boolean,
            })
            .addDateColumn({
              name: 'column:date',
              value: item => item.date,
              format: 'dd.MM.yyyy',
            })
            .addEnumColumn({
              name: 'column:enum',
              value: item => item.enumValue,
              values: [
                {value: 'enum-1', label: 'x'},
                {value: 'enum-2', label: 'y'},
              ],
            })
            .addIconColumn({
              name: 'column:icon',
              value: item => item.iconValue,
              values: [
                {value: 'icon-1', icon: 'icon-1', label: 'y'},
                {value: 'icon-2', icon: 'icon-2', label: 'z'},
              ],
            })
            .addStringColumn({
              name: 'column:undefined',
              value: item => item.undefined,
            })
            // Component and template columns should not influence filtering.
            .addComponentColumn({
              name: 'column:component',
              component: item => ({
                component: CustomColumnComponent,
                bindings: [inputBinding('value', () => item.undefined)],
              }),
            })
            .addTemplateColumn({
              name: 'column:template',
              template: item => ({
                template,
                context: {$implicit: item.undefined},
              }),
            }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();

        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['1', 'alpha', '2', 'true', '01.07.2026', 'x', 'icon-1', '', '', ''],
          ['2', 'beta', '1', 'false', '02.07.2026', 'x', 'icon-1', '', '', ''],
          ['3', 'gamma', '0', 'true', '03.07.2026', 'y', 'icon-2', '', '', ''],
          ['4', 'delta', '10', 'false', '04.07.2026', 'y', 'icon-2', '', '', ''],
        ]);

        model.filter('alpha');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['1', 'alpha', '2', 'true', '01.07.2026', 'x', 'icon-1', '', '', ''],
        ]);

        model.filter('a');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['1', 'alpha', '2', 'true', '01.07.2026', 'x', 'icon-1', '', '', ''],
          ['2', 'beta', '1', 'false', '02.07.2026', 'x', 'icon-1', '', '', ''],
          ['3', 'gamma', '0', 'true', '03.07.2026', 'y', 'icon-2', '', '', ''],
          ['4', 'delta', '10', 'false', '04.07.2026', 'y', 'icon-2', '', '', ''],
        ]);

        model.filter('b');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['2', 'beta', '1', 'false', '02.07.2026', 'x', 'icon-1', '', '', ''],
        ]);

        model.filter('yes');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['1', 'alpha', '2', 'true', '01.07.2026', 'x', 'icon-1', '', '', ''],
          ['3', 'gamma', '0', 'true', '03.07.2026', 'y', 'icon-2', '', '', ''],
        ]);

        model.filter('no');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['2', 'beta', '1', 'false', '02.07.2026', 'x', 'icon-1', '', '', ''],
          ['4', 'delta', '10', 'false', '04.07.2026', 'y', 'icon-2', '', '', ''],
        ]);

        model.filter('0');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['1', 'alpha', '2', 'true', '01.07.2026', 'x', 'icon-1', '', '', ''],
          ['2', 'beta', '1', 'false', '02.07.2026', 'x', 'icon-1', '', '', ''],
          ['3', 'gamma', '0', 'true', '03.07.2026', 'y', 'icon-2', '', '', ''],
          ['4', 'delta', '10', 'false', '04.07.2026', 'y', 'icon-2', '', '', ''],
        ]);

        model.filter('1');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['1', 'alpha', '2', 'true', '01.07.2026', 'x', 'icon-1', '', '', ''],
          ['2', 'beta', '1', 'false', '02.07.2026', 'x', 'icon-1', '', '', ''],
        ]);

        model.filter('2');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['1', 'alpha', '2', 'true', '01.07.2026', 'x', 'icon-1', '', '', ''],
          ['2', 'beta', '1', 'false', '02.07.2026', 'x', 'icon-1', '', '', ''],
          ['3', 'gamma', '0', 'true', '03.07.2026', 'y', 'icon-2', '', '', ''],
          ['4', 'delta', '10', 'false', '04.07.2026', 'y', 'icon-2', '', '', ''],
        ]);

        model.filter('10');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['4', 'delta', '10', 'false', '04.07.2026', 'y', 'icon-2', '', '', ''],
        ]);

        model.filter('X');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['1', 'alpha', '2', 'true', '01.07.2026', 'x', 'icon-1', '', '', ''],
          ['2', 'beta', '1', 'false', '02.07.2026', 'x', 'icon-1', '', '', ''],
        ]);

        model.filter('Z');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([
          ['3', 'gamma', '0', 'true', '03.07.2026', 'y', 'icon-2', '', '', ''],
          ['4', 'delta', '10', 'false', '04.07.2026', 'y', 'icon-2', '', '', ''],
        ]);

        model.filter('11');
        await table.waitUntilStable();
        expect(table.rows.map(row => row.cells.map(cell => cell.value))).toEqual([]);
      });

      it('should call custom column filter matcher using a global filter', async () => {
        const data = signal([{string: 'alpha'}, {string: 'beta'}, {string: 'gamma'}, {string: undefined}]);
        const {fixture} = createSciTableComponent(sciTable({
          datasource: data,
          filterable: true,
          columns: table => table.addStringColumn({
            name: 'column:string',
            value: item => item.string,
            filterable: {matcher: (text, context) => context.value.length === text.length},
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:string'})!;

        await column.filter('abcd');
        await table.waitUntilStable();
        expect(await column.values()).toEqual(['beta']);

        await column.filter(null);
        await table.waitUntilStable();
        expect(await column.values()).toEqual(['alpha', 'beta', 'gamma', '']);
      });
    });
  });

  describe('Hierarchical Datasource', () => {

    it('should refresh cached items', async () => {
      interface Item {
        id: number;
        name: string;
        children: Item[];
      }

      const data = signal<Item[]>([{id: 1, name: 'before', children: [{id: 2, name: 'child before', children: []}]}]);

      const {fixture, model} = createSciTableComponent(sciTable({
        datasource: provideTableDatasource(data, item => item.children),
        trackBy: (item): number => item.id,
        columns: columns => columns.addStringColumn(item => item.name),
        injector: TestBed.inject(Injector),
      }));
      const table = new TablePO(fixture);
      await table.waitUntilStable();
      model.expandAll();
      await table.waitUntilStable();
      expect(await table.column({index: 0})!.values()).toEqual(['before', 'child before']);

      data.set([{id: 1, name: 'after', children: [{id: 2, name: 'child after', children: []}]}]);
      await table.waitUntilStable();
      expect(await table.column({index: 0})!.values()).toEqual(['after', 'child after']);
    });

    it('should show chevron on collapsible rows', async () => {
      const {fixture} = createSciTableComponent(sciTable({
        datasource: provideTableDatasource(signal(['parent', 'leaf']), item => item === 'parent' ? ['child'] : []),
        columns: table => table
          .addStringColumn(item => item)
          .addStringColumn(item => item),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      await expectAsync(() => table.row({nth: 0}).element.querySelector('button.e2e-tree-node-handle')).toBeVisible();
      await expectAsync(() => table.row({nth: 1}).element.querySelector('button.e2e-tree-node-handle')).not.toBeVisible();
    });

    it('should toggle collapsible row on chevron click', async () => {
      const {fixture} = createSciTableComponent(sciTable({
        datasource: provideTableDatasource(signal(['parent']), id => id === 'parent' ? ['child'] : []),
        columns: table => table
          .addStringColumn(item => item)
          .addStringColumn({value: item => item}),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      const handle = table.row({nth: 0}).element.querySelector<HTMLButtonElement>('button.e2e-tree-node-handle');
      await expectAsync(() => handle).toBeVisible();

      handle!.click();
      await table.waitUntilStable();
      expect(table.rows).toHaveSize(2);
      await expectAsync(() => table.row({nth: 0}).element.querySelector('sci-icon.e2e-expanded')).toBeVisible();
    });

    it('should expand and collapse nested rows', async () => {
      const children = new Map([
        ['1', ['1.1', '1.2']],
        ['1.1', ['1.1.1']],
      ]);
      const {fixture, model} = createSciTableComponent(sciTable({
        datasource: provideTableDatasource(signal(['1', '2', '3']), item => children.get(item) ?? []),
        columns: table => table.addStringColumn(item => item),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();
      const column = table.column({index: 0});
      expect(await column?.values()).toEqual(['1', '2', '3']);

      model.expand('1');
      await table.waitUntilStable();
      expect(await column?.values()).toEqual(['1', '1.1', '1.2', '2', '3']);

      model.expand('1.1');
      await table.waitUntilStable();
      expect(await column?.values()).toEqual(['1', '1.1', '1.1.1', '1.2', '2', '3']);

      model.collapse('1');
      await table.waitUntilStable();
      expect(await column?.values()).toEqual(['1', '2', '3']);

      model.expand('1');
      await table.waitUntilStable();
      expect(await column?.values()).toEqual(['1', '1.1', '1.1.1', '1.2', '2', '3']);

      model.collapse('1.1');
      await table.waitUntilStable();
      expect(await column?.values()).toEqual(['1', '1.1', '1.2', '2', '3']);
    });

    it('should retain selected descendants when collapsing', async () => {
      const children = new Map([
        ['parent', ['child', 'sibling']],
        ['child', ['grandchild']],
      ]);
      const {fixture, model} = createSciTableComponent(sciTable({
        datasource: provideTableDatasource(signal(['parent', 'leaf']), item => children.get(item) ?? []),
        columns: table => table.addStringColumn(item => item),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();
      const column = table.column({index: 0})!;

      model.select('grandchild');
      await table.waitUntilStable();
      expect(await column.values()).toEqual(['parent', 'child', 'grandchild', 'sibling', 'leaf']);
      expect(table.row({index: 2}).isSelected()).toBeTrue();
      expect(model.selectedItems()).toEqual(['grandchild']);

      table.row({index: 0}).toggle();
      await table.waitUntilStable();
      expect(await column.values()).toEqual(['parent', 'leaf']);
      expect(model.selectedItems()).toEqual(['grandchild']);
      expect(table.rows.some(row => row.isSelected())).toBeFalse();

      table.row({index: 0}).toggle();
      await table.waitUntilStable();
      expect(await column.values()).toEqual(['parent', 'child', 'grandchild', 'sibling', 'leaf']);
      expect(model.selectedItems()).toEqual(['grandchild']);
      expect(table.row({nth: 2}).isSelected()).toBeTrue();
    });

    it('should clean up expanded nodes removed from the datasource', async () => {
      const data = signal(['1', '2']);
      const children = new Map([
        ['1', ['1.1']],
        ['2', ['2.1']],
      ]);
      const {fixture, model} = createSciTableComponent(sciTable({
        datasource: provideTableDatasource(data, item => children.get(item) ?? []),
        columns: table => table.addStringColumn(item => item),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();
      const column = table.column({index: 0})!;

      model.expand(['1', '2']);
      await table.waitUntilStable();
      expect(await column.values()).toEqual(['1', '1.1', '2', '2.1']);

      // Remove an expanded branch, preserving the expansion of nodes still in the datasource.
      data.set(['2']);
      await table.waitUntilStable();
      expect(await column.values()).toEqual(['2', '2.1']);

      // Re-added nodes must no longer be expanded.
      data.set(['1', '2']);
      await table.waitUntilStable();
      expect(await column.values()).toEqual(['1', '2', '2.1']);
    });

    it('should expand and collapse descendants with falsy parents', async () => {
      interface TestItem {
        id: string | number;
        children: TestItem[];
      }

      const data: TestItem[] = [{
        id: '',
        children: [{id: 'child', children: []}],
      }, {
        id: 0,
        children: [{id: 'other child', children: []}],
      }];

      const {fixture, model} = createSciTableComponent(sciTable({
        datasource: provideTableDatasource(signal(data), item => item.children),
        trackBy: item => item.id,
        columns: table => table.addStringColumn(item => String(item.id)),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();
      const column = table.column({index: 0})!;
      expect(await column.values()).toEqual(['', '0']);

      model.expand('');
      await table.waitUntilStable();
      expect(await column.values()).toEqual(['', 'child', '0']);

      model.expand(0);
      await table.waitUntilStable();
      expect(await column.values()).toEqual(['', 'child', '0', 'other child']);
      expect(table.rows.map(row => row.element.getAttribute('data-level'))).toEqual(['0', '1', '0', '1']);

      model.collapse('');
      await table.waitUntilStable();
      expect(await column.values()).toEqual(['', '0', 'other child']);

      model.collapse(0);
      await table.waitUntilStable();
      expect(await column.values()).toEqual(['', '0']);
    });

    it('should expand and collapse the last row at the viewport boundary', async () => {
      const {fixture, model} = createSciTableComponent(sciTable({
        datasource: provideTableDatasource(signal(generateData(10, i => i)), item => item === 9 ? [10, 11] : []),
        showHeader: false,
        bufferSize: 0,
        columns: table => table.addNumberColumn(item => item),
        injector: TestBed.inject(Injector),
      }), {height: '300px', designTokens: {'--sci-table-row-height': '30px'}});

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      model.expand(9);
      await table.waitUntilStable();
      await table.scrollY({y: 2 * 30});
      expect(table.row({nth: table.rows.length - 2}).cells[0]!.value).toBe('10');
      expect(table.row({nth: table.rows.length - 1}).cells[0]!.value).toBe('11');

      model.collapse(9);
      await table.waitUntilStable();
      expect(table.scrollTop).toBe(0);
    });

    it('should expand the last row when the table is shorter than the viewport', async () => {
      const {fixture, model} = createSciTableComponent(sciTable({
        datasource: provideTableDatasource(signal(['1', '2']), item => item === '2' ? ['2.1'] : []),
        columns: table => table.addStringColumn(item => item),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();
      expect(table.rows).toHaveSize(2);

      model.expand('2');
      await table.waitUntilStable();
      expect(table.rows).toHaveSize(3);
      expect(table.row({nth: 2}).cells[0]!.value).toBe('2.1');

      model.collapse('2');
      await table.waitUntilStable();
      expect(table.rows).toHaveSize(2);
    });

    it('should expand path to selected item', async () => {
      interface TestItem {
        item: string;
        children: TestItem[];
      }

      const items: TestItem[] = [
        {
          item: '', // Falsy parent should also expand
          children: [
            {item: '1.1', children: []},
            {item: '1.2', children: [{item: '1.2.1', children: []}]},
          ],
        },
        {item: '2', children: [{item: '2.1', children: []}]},
        {item: '3', children: []},
      ];

      const {fixture, model} = createSciTableComponent(sciTable({
        datasource: provideTableDatasource(signal(items), item => item.children),
        trackBy: item => item.item,
        columns: table => table.addStringColumn(({item}) => item),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();
      expect(await table.column({index: 0})?.values()).toEqual(['', '2', '3']);

      model.select('1.2.1');
      await table.waitUntilStable();
      expect(await table.column({index: 0})?.values()).toEqual(['', '1.1', '1.2', '1.2.1', '2', '3']);
    });

    it('should expand all items on filter', async () => {
      interface TestItem {
        item: string;
        children: TestItem[];
      }

      const items: TestItem[] = [
        {
          item: '1',
          children: [
            {item: '1.1', children: []},
            {item: '1.2', children: [{item: '1.2.1', children: []}]},
          ],
        },
        {item: '2', children: [{item: '2.1', children: []}]},
        {item: '3', children: []},
      ];

      const {fixture, model} = createSciTableComponent(sciTable({
        datasource: provideTableDatasource(signal(items), item => item.children),
        trackBy: item => item.item,
        columns: table => table.addStringColumn(({item}) => item),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();
      expect(await table.column({index: 0})?.values()).toEqual(['1', '2', '3']);

      model.filter('1');
      await table.waitUntilStable();
      expect(await table.column({index: 0})?.values()).toEqual(['1', '1.1', '1.2', '1.2.1', '2', '2.1']);
    });

    it('should expand all items on falsy filter', async () => {
      interface TestItem {
        number: number;
        children: TestItem[];
      }

      const items: TestItem[] = [
        {
          number: 1,
          children: [
            {number: 1.1, children: []},
            {number: 1.2, children: [{number: 0, children: []}]},
          ],
        },
        {number: 2, children: [{number: 2.1, children: []}]},
        {number: 3, children: []},
      ];

      const {fixture, model} = createSciTableComponent(sciTable({
        datasource: provideTableDatasource(signal(items), item => item.children),
        trackBy: item => item.number,
        columns: table => table.addNumberColumn(({number}) => number),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();
      expect(await table.column({index: 0})?.values()).toEqual(['1', '2', '3']);

      model.filter(0, {columnName: 'column:0'});
      await table.waitUntilStable();
      expect(await table.column({index: 0})?.values()).toEqual(['1', '1.2', '0']);
    });
  });

  describe('Pageable Hierarchical Datasource', () => {

    it('should expand and collapse nested rows', async () => {
      const roots = ['1', '2', '3'];
      const getTreeTableNodes = jasmine.createSpy().and.returnValue([
        ...roots.map(id => ({id})),
        {id: '1.1', parentId: '1'},
        {id: '1.2', parentId: '1'},
        {id: '1.1.1', parentId: '1.1'},
      ] satisfies SciTreeTableNode<string>[]);
      const getItems = jasmine.createSpy().and.callFake((ids: string[]) => ids);
      const {fixture, model} = createSciTableComponent(sciTable<string>({
        datasource: ɵprovideTableDatasource({getTreeTableNodes, getItems}),
        columns: table => table.addStringColumn(item => item),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();
      const column = table.column({index: 0});
      expect(await column?.values()).toEqual(roots);
      expect(getTreeTableNodes).toHaveBeenCalledOnceWith({sortCriteria: [], columnFilters: [], tableFilter: undefined});
      expect(getItems).toHaveBeenCalledOnceWith(roots);

      model.expand('1');
      await table.waitUntilStable();
      expect(await column?.values()).toEqual(['1', '1.1', '1.2', '2', '3']);
      expect(getItems).toHaveBeenCalledWith(['1.1', '1.2']);
      expect(getItems).toHaveBeenCalledTimes(2);

      model.expand('1.1');
      await table.waitUntilStable();
      expect(await column?.values()).toEqual(['1', '1.1', '1.1.1', '1.2', '2', '3']);
      expect(getItems).toHaveBeenCalledWith(['1.1.1']);
      expect(getItems).toHaveBeenCalledTimes(3);

      model.collapse('1');
      await table.waitUntilStable();
      expect(await column?.values()).toEqual(roots);
      expect(getItems).toHaveBeenCalledTimes(3);

      model.expand('1');
      await table.waitUntilStable();
      expect(await column?.values()).toEqual(['1', '1.1', '1.1.1', '1.2', '2', '3']);
      expect(getItems).toHaveBeenCalledTimes(3);

      model.collapse('1.1');
      await table.waitUntilStable();
      expect(await column?.values()).toEqual(['1', '1.1', '1.2', '2', '3']);
      expect(getTreeTableNodes).toHaveBeenCalledTimes(1);
      expect(getItems).toHaveBeenCalledTimes(3);
    });

    it('should allow only returning matched elements not their ancestors', async () => {
      const items = [
        {id: '1'},
        {id: '1.1', parentId: '1'},
        {id: '1.2', parentId: '1'},
        {id: '1.1.1', parentId: '1.1'},
      ];
      const {fixture, model} = createSciTableComponent(sciTable({
        datasource: ɵprovideTableDatasource({
          getTreeTableNodes: query => query.columnFilters.length > 0 ? [{id: '1.1.1', parentId: '1.1'}] : items,
          getItems: ids => ids,
        }),
        columns: table => table.addStringColumn(item => item),
        filterable: true,
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      model.expandAll();
      await table.waitUntilStable();
      expect(await table.column({index: 0})!.values()).toEqual(['1', '1.1', '1.1.1', '1.2']);

      await table.column({index: 0})!.filter('test');
      await table.waitUntilStable();
      // should display ancestors of the leaf node as well
      expect(await table.column({index: 0})!.values()).toEqual(['1', '1.1', '1.1.1']);
    });

    it('should allow only returning matched elements not their children', async () => {
      const items = [
        {id: '1'},
        {id: '1.1', parentId: '1'},
        {id: '1.2', parentId: '1'},
        {id: '1.1.1', parentId: '1.1'},
      ];
      const {fixture, model} = createSciTableComponent(sciTable({
        datasource: ɵprovideTableDatasource({
          getTreeTableNodes: query => query.columnFilters.length > 0 ? [{id: '1.1', parentId: '1'}] : items,
          getItems: ids => ids,
        }),
        columns: table => table.addStringColumn(item => item),
        filterable: true,
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      model.expandAll();
      await table.waitUntilStable();
      expect(await table.column({index: 0})!.values()).toEqual(['1', '1.1', '1.1.1', '1.2']);

      await table.column({index: 0})!.filter('test');
      await table.waitUntilStable();
      // should display children of the intermediate node as well.
      expect(await table.column({index: 0})!.values()).toEqual(['1', '1.1', '1.1.1']);
    });

    it('should show child errors on the table and reload on retry', async () => {
      const getTreeTableNodes = jasmine.createSpy().and.returnValue([{id: 'parent'}, {id: 'child', parentId: 'parent'}] satisfies SciTreeTableNode<string>[]);
      const getItems = jasmine.createSpy().and.callFake((ids: string[]) => ids.includes('child') ? throwError(() => new Error('Child load failed')) : of(ids));
      const {fixture, model} = createSciTableComponent(sciTable<string>({
        datasource: ɵprovideTableDatasource({getTreeTableNodes, getItems}),
        columns: table => table.addStringColumn(item => item),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();
      model.expand('parent');
      await table.waitUntilStable();
      expect(model.error()).toBeTrue();
      fixture.detectChanges();
      expect(table.retryButton).not.toBeNull();

      getItems.and.callFake((ids: string[]) => of(ids));
      getItems.calls.reset();
      table.retryButton!.click();
      await table.waitUntilStable();
      expect(getTreeTableNodes).toHaveBeenCalledTimes(1);
      expect(getItems).toHaveBeenCalledOnceWith(['child']);
      expect(model.error()).toBeFalse();
      expect(await table.column({index: 0})!.values()).toEqual(['parent', 'child']);
    });

    it('should show error on getIds and reload on retry', async () => {
      const getTreeTableNodes = jasmine.createSpy().and.callFake(() => throwError(() => new Error('load failed')));
      const {fixture, model} = createSciTableComponent(sciTable<string>({
        datasource: ɵprovideTableDatasource({getTreeTableNodes, getItems: ids => ids}),
        columns: table => table.addStringColumn(item => item),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();
      expect(model.error()).toBeTrue();
      fixture.detectChanges();
      expect(table.retryButton).not.toBeNull();

      getTreeTableNodes.and.returnValue([{id: 'test'}]);
      table.retryButton!.click();
      await table.waitUntilStable();
      expect(getTreeTableNodes).toHaveBeenCalledTimes(2);
      expect(model.error()).toBeFalse();
      expect(await table.column({index: 0})!.values()).toEqual(['test']);
    });

    it('should show skeletons for expanded children until their items load', async () => {
      const children$ = new Subject<string[]>();
      const getItems = jasmine.createSpy().and.callFake((ids: string[]) => ids.includes('child') ? children$ : of(ids));
      const {fixture, model} = createSciTableComponent(sciTable<string>({
        datasource: ɵprovideTableDatasource({
          getTreeTableNodes: () => [{id: 'parent'}, {id: 'child', parentId: 'parent'}, {id: 'sibling'}],
          getItems,
        }),
        pageSize: 1,
        columns: table => table.addStringColumn(item => item),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();
      expect(getItems.calls.allArgs()).toEqual([[['parent']], [['sibling']]]);
      getItems.calls.reset();
      model.expand('parent');
      await table.waitUntilStable();

      expect(getItems).toHaveBeenCalledOnceWith(['child']);
      expect(model.visibleRowCount()).toBe(3);
      expect(table.rows).toHaveSize(3);
      expect(table.row({nth: 0}).cells[0]!.value).toContain('parent');
      expect(table.row({nth: 1}).isLoading()).toBeTrue();
      expect(table.row({nth: 2}).cells[0]!.value).toBe('sibling');

      children$.next(['child']);
      await table.waitUntilStable();

      expect(model.visibleRowCount()).toBe(3);
      expect(table.rows).toHaveSize(3);
      expect(table.row({nth: 1}).cells[0]!.value).toBe('child');
      expect(table.row({nth: 2}).cells[0]!.value).toBe('sibling');
      expect(getItems).toHaveBeenCalledTimes(1);
    });

    it('should load children in batches and reuse loaded items when re-expanding', async () => {
      const children = ['1.1', '1.2', '1.3', '1.4'];
      const getTreeTableNodes = jasmine.createSpy().and.returnValue([{id: '1'}, ...children.map(id => ({id, parentId: '1'}))] satisfies SciTreeTableNode<string>[]);
      const getItems = jasmine.createSpy().and.callFake((ids: string[]) => ids);
      const {fixture, model} = createSciTableComponent(sciTable<string>({
        datasource: ɵprovideTableDatasource({getTreeTableNodes, getItems}),
        pageSize: 2,
        columns: table => table.addStringColumn(item => item),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();
      expect(getTreeTableNodes).toHaveBeenCalledTimes(1);
      expect(getItems).toHaveBeenCalledOnceWith(['1']);
      getItems.calls.reset();

      model.expand('1');
      await table.waitUntilStable();
      const column = table.column({index: 0});
      expect(await column?.values()).toEqual(['1', ...children]);
      expect(getItems.calls.allArgs()).toEqual([
        [['1.1']],
        [['1.2', '1.3']],
        [['1.4']],
      ]);
      getItems.calls.reset();

      model.collapse('1');
      await table.waitUntilStable();
      model.expand('1');
      await table.waitUntilStable();
      expect(await column?.values()).toEqual(['1', ...children]);
      expect(getTreeTableNodes).toHaveBeenCalledTimes(1);
      expect(getItems).not.toHaveBeenCalled();
    });

    it('should retain child items across row remapping', async () => {
      const columns = signal(['first']);
      const getTreeTableNodes = jasmine.createSpy().and.returnValue(of([{id: 'parent'}, {id: 'child', parentId: 'parent'}] satisfies SciTreeTableNode<string>[]));
      const getItems = jasmine.createSpy().and.callFake((ids: unknown[]) => of(ids));
      const {fixture, model} = createSciTableComponent(sciTable<string>({
        datasource: ɵprovideTableDatasource({getTreeTableNodes, getItems}),
        columns: table => {
          for (const column of columns()) {
            table.addStringColumn(column, item => item);
          }
        },
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();
      model.expand('parent');
      await table.waitUntilStable();
      expect(table.rows).toHaveSize(2);
      expect(getItems).toHaveBeenCalledWith(['child']);
      expect(getItems).toHaveBeenCalledTimes(2);

      columns.set(['first', 'second']);
      await table.waitUntilStable();
      expect(table.rows).toHaveSize(2);
      expect(table.row({nth: 1}).cells).toHaveSize(2);
      expect(table.row({nth: 1}).cells.map(cell => cell.value)).toEqual(['child', 'child']);
      expect(getTreeTableNodes).toHaveBeenCalledTimes(1);
      expect(getItems).toHaveBeenCalledTimes(2);
    });

    it('should load children when expanding the last row at the viewport boundary', async () => {
      const roots = generateData(10, i => i);
      const getTreeTableNodes = jasmine.createSpy().and.returnValue([
        ...roots.map(id => ({id})),
        {id: 10, parentId: 9},
        {id: 11, parentId: 9},
      ] satisfies SciTreeTableNode<number>[]);
      const getItems = jasmine.createSpy().and.callFake((ids: number[]) => ids);
      const {fixture, model} = createSciTableComponent(sciTable<number>({
        datasource: ɵprovideTableDatasource({getTreeTableNodes, getItems}),
        showHeader: false,
        bufferSize: 0,
        columns: table => table.addNumberColumn(item => item),
        injector: TestBed.inject(Injector),
      }), {height: '300px', designTokens: {'--sci-table-row-height': '30px'}});

      const table = new TablePO(fixture);
      await table.waitUntilStable();
      expect(model.visibleRowCount()).toBe(10);
      expect(getTreeTableNodes).toHaveBeenCalledTimes(1);
      expect(getItems).toHaveBeenCalledOnceWith(roots);

      model.expand(9);
      await table.waitUntilStable();
      expect(getItems).toHaveBeenCalledWith([10, 11]);
      expect(getItems).toHaveBeenCalledTimes(2);
      expect(model.visibleRowCount()).toBe(12);
      await table.scrollY({y: 2 * 30});
      expect(table.row({nth: table.rows.length - 1}).cells[0]!.value).toBe('11');
      expect(getItems).toHaveBeenCalledTimes(2);

      model.collapse(9);
      await table.waitUntilStable();
      expect(model.visibleRowCount()).toBe(10);
      expect(table.scrollTop).toBe(0);
      expect(getTreeTableNodes).toHaveBeenCalledTimes(1);
      expect(getItems).toHaveBeenCalledTimes(2);

      model.expand(9);
      await table.waitUntilStable();
      expect(model.visibleRowCount()).toBe(12);
      expect(getTreeTableNodes).toHaveBeenCalledTimes(1);
      expect(getItems).toHaveBeenCalledTimes(2);
    });

    it('should load children when expanding the last row of a table shorter than the viewport', async () => {
      const getTreeTableNodes = jasmine.createSpy().and.returnValue([{id: '1'}, {id: '2'}, {id: '2.1', parentId: '2'}] satisfies SciTreeTableNode<string>[]);
      const getItems = jasmine.createSpy().and.callFake((ids: string[]) => ids);
      const {fixture, model} = createSciTableComponent(sciTable<string>({
        datasource: ɵprovideTableDatasource({getTreeTableNodes, getItems}),
        columns: table => table.addStringColumn(item => item),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();
      expect(table.rows).toHaveSize(2);
      expect(getTreeTableNodes).toHaveBeenCalledTimes(1);
      expect(getItems).toHaveBeenCalledOnceWith(['1', '2']);

      model.expand('2');
      await table.waitUntilStable();
      expect(getItems).toHaveBeenCalledWith(['2.1']);
      expect(getItems).toHaveBeenCalledTimes(2);
      expect(table.rows).toHaveSize(3);
      expect(table.row({nth: 2}).cells[0]!.value).toBe('2.1');

      model.collapse('2');
      await table.waitUntilStable();
      expect(table.rows).toHaveSize(2);
      expect(getTreeTableNodes).toHaveBeenCalledTimes(1);
      expect(getItems).toHaveBeenCalledTimes(2);
    });

    it('should expand all items on filter', async () => {
      const ids$ = new Subject<SciTreeTableNode<string>[]>();

      const {fixture, model} = createSciTableComponent(sciTable({
        datasource: ɵprovideTableDatasource({
          getTreeTableNodes: ({tableFilter}) => tableFilter ? [{id: '2', parentId: '1'}] : ids$,
          getItems: ids => ids,
        }),
        columns: table => table.addStringColumn(item => item),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();
      expect(table.loadingIndicator).toBeDefined();
      expect(model.loading()).toBeTrue();

      model.filter('test');
      await table.waitUntilStable();
      expect(model.loading()).toBeTrue();

      ids$.next([{id: '1'}, {id: '2', parentId: '1'}, {id: '3', parentId: '2'}]);
      await table.waitUntilStable();
      expect(model.loading()).toBeFalse();
      expect(await table.column({index: 0})?.values()).toEqual(['1', '2', '3']);
    });
  });

  describe('Pageable Datasource', () => {

    it('should remap columns without loading the page again', async () => {
      const columns = signal(['id']);
      const getIds = jasmine.createSpy().and.returnValue(['1']);
      const getItems = jasmine.createSpy().and.returnValue([{id: '1', name: 'one'}]);
      const {fixture} = createSciTableComponent(sciTable<{id: string; name: string}, string>({
        datasource: ɵprovideTableDatasource({getIds, getItems}),
        trackBy: item => item.id,
        columns: table => {
          for (const column of columns()) {
            table.addStringColumn(column, item => item[column as 'id' | 'name']);
          }
        },
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();
      expect(table.rows[0]?.cells).toHaveSize(1);
      expect(getIds).toHaveBeenCalledTimes(1);
      expect(getItems).toHaveBeenCalledOnceWith(['1']);

      columns.set(['id', 'name']);
      await table.waitUntilStable();
      expect(table.rows[0]?.cells).toHaveSize(2);
      expect(getIds).toHaveBeenCalledTimes(1);
      expect(getItems).toHaveBeenCalledTimes(1);
    });

    it('should derive the count from the most recent IDs', async () => {
      const ids$ = new BehaviorSubject([0, 1, 2, 3, 4]);
      const getIds = jasmine.createSpy().and.returnValue(ids$);
      const getItems = jasmine.createSpy().and.callFake((ids: number[]) => ids);
      const {fixture, model} = createSciTableComponent(sciTable<number>({
        datasource: ɵprovideTableDatasource({getIds, getItems}),
        pageSize: 2,
        bufferSize: 0,
        showHeader: false,
        columns: table => table.addNumberColumn(item => item),
        injector: TestBed.inject(Injector),
      }), {height: '30px', designTokens: {'--sci-table-row-height': '30px'}});

      const table = new TablePO(fixture);
      await table.waitUntilStable();
      expect(model.visibleRowCount()).toBe(5);
      expect(getItems).toHaveBeenCalledOnceWith([0, 1]);

      ids$.next([0, 1, 2, 3]);
      await table.waitUntilStable();
      expect(model.visibleRowCount()).toBe(4);
      expect(getIds).toHaveBeenCalledTimes(1);
      expect(getItems).toHaveBeenCalledTimes(1);
    });

    it('should cache pages', async () => {
      const getIds = jasmine.createSpy().and.returnValue(generateData(1_000, i => i));
      const getItems = jasmine.createSpy().and.callFake((ids: number[]) => ids);

      const {fixture} = createSciTableComponent(sciTable<number>({
        datasource: ɵprovideTableDatasource({getIds, getItems}),
        pageSize: 5,
        bufferSize: 0,
        showHeader: false,
        columns: table => table.addNumberColumn(item => item),
        injector: TestBed.inject(Injector),
      }), {
        height: '300px',
        designTokens: {'--sci-table-row-height': '30px'},
      });

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      expect(await table.column({index: 0})?.values({rows: 'dom'})).toEqual(generateData({start: 0, end: 10}, i => `${i}`));
      expect(getIds).toHaveBeenCalledTimes(1);
      expect(getItems).toHaveBeenCalledWith([0, 1, 2, 3, 4]);
      expect(getItems).toHaveBeenCalledWith([5, 6, 7, 8, 9]);
      getItems.calls.reset();

      // Scroll down to row 20
      await table.scrollY({y: 20 * 30});
      expect(await table.column({index: 0})?.values({rows: 'dom'})).toEqual(generateData({start: 20, end: 30}, i => `${i}`));
      expect(getItems).toHaveBeenCalledWith([20, 21, 22, 23, 24]);
      expect(getItems).toHaveBeenCalledWith([25, 26, 27, 28, 29]);
      expect(getItems).toHaveBeenCalledTimes(2);
      getItems.calls.reset();

      // Scroll up to row 0
      await table.scrollY({y: 0});
      expect(await table.column({index: 0})?.values({rows: 'dom'})).toEqual(generateData({start: 0, end: 10}, i => `${i}`));

      // Expect page not to be loaded again.
      expect(getIds).toHaveBeenCalledTimes(1);
      expect(getItems).not.toHaveBeenCalled();
    });

    it('should load pages based on pageSize [pageSize=5]', async () => {
      const getIds = jasmine.createSpy().and.returnValue(generateData(1_000, i => i));
      const getItems = jasmine.createSpy().and.callFake((ids: number[]) => ids);

      const {fixture} = createSciTableComponent(sciTable<number>({
        bufferSize: 3,
        pageSize: 5,
        datasource: ɵprovideTableDatasource({getIds, getItems}),
        showHeader: false,
        columns: table => table.addNumberColumn(item => item),
        injector: TestBed.inject(Injector),
      }), {
        height: '300px',
        designTokens: {'--sci-table-row-height': '30px'},
      });

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      // Buffer before:    []
      // Rows in Viewport: [0,..,9]
      // Buffer after:     [10,11,12]
      expect(await table.column({index: 0})?.values({rows: 'dom'})).toEqual(generateData({start: 0, end: 13}, i => `${i}`));
      expect(getItems).toHaveBeenCalledWith([0, 1, 2, 3, 4]);
      expect(getItems).toHaveBeenCalledWith([5, 6, 7, 8, 9]);
      expect(getItems).toHaveBeenCalledWith([10, 11, 12, 13, 14]);
      expect(getItems).toHaveBeenCalledTimes(3);
      getItems.calls.reset();

      // Scroll down to row 4
      // Buffer before:    [1,2,3]
      // Rows in Viewport: [4,..,13]
      // Buffer after:     [14,15,16]
      await table.scrollY({y: 4 * 30});
      expect(await table.column({index: 0})?.values({rows: 'dom'})).toEqual(generateData({start: 1, end: 17}, i => `${i}`));
      expect(getItems).toHaveBeenCalledOnceWith([15, 16, 17, 18, 19]);
      getItems.calls.reset();

      // Scroll down to row 40
      // Buffer before:    [37,38,39]
      // Rows in Viewport: [40,..,49]
      // Buffer after:     [50,51,52]
      await table.scrollY({y: 40 * 30});
      expect(await table.column({index: 0})?.values({rows: 'dom'})).toEqual(generateData({start: 37, end: 53}, i => `${i}`));
      expect(getItems).toHaveBeenCalledWith([35, 36, 37, 38, 39]);
      expect(getItems).toHaveBeenCalledWith([40, 41, 42, 43, 44]);
      expect(getItems).toHaveBeenCalledWith([45, 46, 47, 48, 49]);
      expect(getItems).toHaveBeenCalledWith([50, 51, 52, 53, 54]);
      expect(getItems).toHaveBeenCalledTimes(4);
      expect(getIds).toHaveBeenCalledTimes(1);
    });

    it('should load pages based on pageSize [pageSize=50]', async () => {
      const getIds = jasmine.createSpy().and.returnValue(generateData(1_000, i => i));
      const getItems = jasmine.createSpy().and.callFake((ids: number[]) => ids);

      const {fixture} = createSciTableComponent(sciTable<number>({
        bufferSize: 3,
        pageSize: 50,
        datasource: ɵprovideTableDatasource({getIds, getItems}),
        showHeader: false,
        columns: table => table.addNumberColumn(item => item),
        injector: TestBed.inject(Injector),
      }), {
        height: '300px',
        designTokens: {'--sci-table-row-height': '30px'},
      });

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      // Buffer before:    []
      // Rows in Viewport: [0,..,9]
      // Buffer after:     [10,11,12]
      expect(await table.column({index: 0})?.values({rows: 'dom'})).toEqual(generateData({start: 0, end: 13}, i => `${i}`));
      expect(getItems).toHaveBeenCalledOnceWith(generateData(50, i => i));
      getItems.calls.reset();

      // Scroll down to row 4
      // Buffer before:    [1,2,3]
      // Rows in Viewport: [4,..,13]
      // Buffer after:     [14,15,16]
      await table.scrollY({y: 4 * 30});
      expect(await table.column({index: 0})?.values({rows: 'dom'})).toEqual(generateData({start: 1, end: 17}, i => `${i}`));
      expect(getItems).not.toHaveBeenCalled();

      // Scroll down to row 40
      // Buffer before:    [37,38,39]
      // Rows in Viewport: [40,..,49]
      // Buffer after:     [50,51,52]
      await table.scrollY({y: 40 * 30});
      expect(await table.column({index: 0})?.values({rows: 'dom'})).toEqual(generateData({start: 37, end: 53}, i => `${i}`));
      expect(getItems).toHaveBeenCalledOnceWith(generateData({start: 50, end: 100}, i => i));
      expect(getIds).toHaveBeenCalledTimes(1);
    });

    it('should allow global filtering', async () => {
      const data = generateData(100, i => i);
      const getIds = jasmine.createSpy().and.callFake((query: SciTableDatasourceQuery) => data.filter(item => !query.tableFilter || `${item}` === query.tableFilter));
      const getItems = jasmine.createSpy().and.callFake((ids: number[]) => ids);

      const {fixture, model} = createSciTableComponent(sciTable<number>({
        datasource: ɵprovideTableDatasource({getIds, getItems}),
        columns: table => table.addNumberColumn({
          name: 'column:1',
          value: item => item,
        }),
        injector: TestBed.inject(Injector),
      }), {height: '500px'});

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      expect(table.row({nth: 0}).cells[0]!.value).toEqual('0');

      getIds.calls.reset();
      getItems.calls.reset();
      model.filter('50');
      await table.waitUntilStable();
      expect(getIds).toHaveBeenCalledOnceWith(jasmine.objectContaining<SciTableDatasourceQuery>({
        tableFilter: '50',
        columnFilters: [],
      }));
      expect(getItems).toHaveBeenCalledOnceWith([50]);
      expect(await table.column({name: 'column:1'})!.values()).toEqual(['50']);
    });

    it('should filter', async () => {
      const data = generateData(100, i => ({id: `ID: ${i}`, name: `Name: ${i}`}));
      const getIds = jasmine.createSpy().and.callFake((query: SciTableDatasourceQuery) => {
        const filtered = data.filter(item => {
          const idFilter = query.columnFilters.find(filter => filter.columnName === 'column:id');
          if (idFilter && item.id !== idFilter.text) {
            return false;
          }
          const nameFilter = query.columnFilters.find(filter => filter.columnName === 'column:name');
          if (nameFilter && item.name !== nameFilter.text) {
            return false;
          }
          return true;
        });
        return filtered.map(item => item.id);
      });
      const getItems = jasmine.createSpy().and.callFake((ids: unknown[]) => ids.map(id => data.find(item => item.id === id)!));

      const {fixture, model} = createSciTableComponent(sciTable<{id: string; name: string}, string>({
        datasource: ɵprovideTableDatasource({getIds, getItems}),
        trackBy: item => item.id,
        bufferSize: 0,
        pageSize: 20,
        columns: table => table
          .addStringColumn({
            name: 'column:id',
            value: item => item.id,
          })
          .addStringColumn({
            name: 'column:name',
            value: item => item.name,
          }),
        injector: TestBed.inject(Injector),
      }), {height: '500px'});

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      expect(await table.column({name: 'column:id'})!.values({rows: 'all'})).toEqual(generateData(100, i => `ID: ${i}`));
      expect(await table.column({name: 'column:name'})!.values({rows: 'all'})).toEqual(generateData(100, i => `Name: ${i}`));
      getIds.calls.reset();
      getItems.calls.reset();

      // Filter by 'column:id'.
      model.filter('ID: 5', {columnName: 'column:id'});
      await table.waitUntilStable();

      expect(getIds).toHaveBeenCalledOnceWith(jasmine.objectContaining<SciTableDatasourceQuery>({
        columnFilters: [
          {columnName: 'column:id', text: 'ID: 5'},
        ],
      }));
      expect(getItems).not.toHaveBeenCalled();
      expect(await table.column({name: 'column:id'})!.values()).toEqual(['ID: 5']);
      expect(await table.column({name: 'column:name'})!.values()).toEqual(['Name: 5']);
      getIds.calls.reset();
      getItems.calls.reset();

      // Clear column filter.
      model.filter(null, {columnName: 'column:id'});
      await table.waitUntilStable();

      // Clearing the filter reuses the unfiltered IDs and reloads the visible items.
      expect(getIds).not.toHaveBeenCalled();
      expect(getItems).not.toHaveBeenCalled();
      expect(await table.column({name: 'column:id'})!.values({rows: 'all'})).toEqual(generateData(100, i => `ID: ${i}`));
      expect(await table.column({name: 'column:name'})!.values({rows: 'all'})).toEqual(generateData(100, i => `Name: ${i}`));
      getIds.calls.reset();
      getItems.calls.reset();

      // Filter by 'column:name'.
      model.filter('Name: 10', {columnName: 'column:name'});
      await table.waitUntilStable();
      expect(getIds).toHaveBeenCalledOnceWith(jasmine.objectContaining<SciTableDatasourceQuery>({
        columnFilters: [
          {columnName: 'column:name', text: 'Name: 10'},
        ],
      }));
      expect(getItems).not.toHaveBeenCalled();
      expect(await table.column({name: 'column:id'})!.values()).toEqual(['ID: 10']);
      expect(await table.column({name: 'column:name'})!.values()).toEqual(['Name: 10']);
      getIds.calls.reset();
      getItems.calls.reset();

      // Filter by 'column:id' (no match).
      model.filter('ID: 11', {columnName: 'column:id'});
      await table.waitUntilStable();
      expect(getIds).toHaveBeenCalledOnceWith(jasmine.objectContaining<SciTableDatasourceQuery>({
        columnFilters: [
          {columnName: 'column:name', text: 'Name: 10'},
          {columnName: 'column:id', text: 'ID: 11'},
        ],
      }));
      expect(getItems).not.toHaveBeenCalled();
      expect(await table.column({name: 'column:id'})!.values()).toEqual([]);
      expect(await table.column({name: 'column:name'})!.values()).toEqual([]);
      getIds.calls.reset();
      getItems.calls.reset();

      // Filter by 'column:id' (match).
      model.filter('ID: 10', {columnName: 'column:id'});
      await table.waitUntilStable();
      expect(getIds).toHaveBeenCalledOnceWith(jasmine.objectContaining<SciTableDatasourceQuery>({
        columnFilters: [
          {columnName: 'column:name', text: 'Name: 10'},
          {columnName: 'column:id', text: 'ID: 10'},
        ],
      }));
      expect(getItems).not.toHaveBeenCalled();
      expect(await table.column({name: 'column:id'})!.values()).toEqual(['ID: 10']);
      expect(await table.column({name: 'column:name'})!.values()).toEqual(['Name: 10']);
    });

    it('should scroll to top on filter', async () => {
      const data = generateData(100, i => ({id: `ID: ${i}`, name: `Name: ${i}`}));
      const getIds = jasmine.createSpy().and.callFake((query: SciTableDatasourceQuery) => {
        const filtered = data.filter(item => {
          const idFilter = query.columnFilters.find(filter => filter.columnName === 'column:id');
          if (idFilter && item.id !== idFilter.text) {
            return false;
          }
          const nameFilter = query.columnFilters.find(filter => filter.columnName === 'column:name');
          if (nameFilter && item.name !== nameFilter.text) {
            return false;
          }
          return true;
        });
        return filtered.map(item => item.id);
      });
      const getItems = jasmine.createSpy().and.callFake((ids: unknown[]) => ids.map(id => data.find(item => item.id === id)!));

      const {fixture, model} = createSciTableComponent(sciTable<{id: string; name: string}, string>({
        datasource: ɵprovideTableDatasource({getIds, getItems}),
        trackBy: item => item.id,
        bufferSize: 0,
        pageSize: 20,
        columns: table => table
          .addStringColumn({
            name: 'column:id',
            value: item => item.id,
          })
          .addStringColumn({
            name: 'column:name',
            value: item => item.name,
          }),
        injector: TestBed.inject(Injector),
      }), {height: '500px'});

      const table = new TablePO(fixture);
      await table.waitUntilStable();
      await table.scrollY({deltaY: 300});
      await table.waitUntilStable();

      expect(table.scrollTop).toBeGreaterThan(0);
      expect(getItems).toHaveBeenCalledWith(generateData({start: 20, end: 40}, i => `ID: ${i}`));
      getIds.calls.reset();
      getItems.calls.reset();

      // Filter by 'column:id'.
      model.filter('ID: 5', {columnName: 'column:id'});
      await table.waitUntilStable();

      expect(getIds).toHaveBeenCalledOnceWith(jasmine.objectContaining<SciTableDatasourceQuery>({
        columnFilters: [
          {columnName: 'column:id', text: 'ID: 5'},
        ],
      }));
      expect(getItems).not.toHaveBeenCalled();
      expect(await table.column({name: 'column:id'})!.values()).toEqual(['ID: 5']);
      expect(await table.column({name: 'column:name'})!.values()).toEqual(['Name: 5']);
      expect(table.scrollTop).toBe(0);
    });

    it('should sort', async () => {
      const data = generateData(100, i => i);
      const getIds = jasmine.createSpy().and.callFake((query: SciTableDatasourceQuery) => {
        const sortCriterion = query.sortCriteria.find(criterion => criterion.columnName === 'column:1');
        return sortCriterion?.direction === 'asc' ? [...data] : [...data].reverse();
      });
      const getItems = jasmine.createSpy().and.callFake((ids: number[]) => ids);

      const {fixture} = createSciTableComponent(sciTable<number>({
        datasource: ɵprovideTableDatasource({getIds, getItems}),
        bufferSize: 0,
        pageSize: 20,
        columns: table => table.addNumberColumn({
          name: 'column:1',
          value: item => item,
        }),
        injector: TestBed.inject(Injector),
      }), {height: '500px'});

      const table = new TablePO(fixture);
      await table.waitUntilStable();
      getIds.calls.reset();
      getItems.calls.reset();

      // Sort 'column:1' in ascending order.
      await table.column({name: 'column:1'})!.toggleSort();
      await table.waitUntilStable();

      expect(getIds).toHaveBeenCalledOnceWith(jasmine.objectContaining<SciTableDatasourceQuery>({
        sortCriteria: [{columnName: 'column:1', direction: 'asc'}],
      }));
      expect(getItems).toHaveBeenCalledOnceWith(generateData(20, i => i));
      expect(await table.column({name: 'column:1'})!.values({rows: 'all'})).toEqual(generateData(100, i => i).map(i => `${i}`));
      getIds.calls.reset();
      getItems.calls.reset();

      // Sort 'column:1' in descending order.
      await table.column({name: 'column:1'})!.toggleSort();
      await table.waitUntilStable();

      expect(getIds).toHaveBeenCalledOnceWith(jasmine.objectContaining<SciTableDatasourceQuery>({
        sortCriteria: [{columnName: 'column:1', direction: 'desc'}],
      }));
      expect(getItems).not.toHaveBeenCalled();
      expect(await table.column({name: 'column:1'})!.values({rows: 'all'})).toEqual(generateData(100, i => i).map(i => `${i}`).reverse());
      getIds.calls.reset();
      getItems.calls.reset();

      // Reset sort for 'column:1'.
      await table.column({name: 'column:1'})!.toggleSort();
      await table.waitUntilStable();
      expect(getIds).toHaveBeenCalledOnceWith(jasmine.objectContaining<SciTableDatasourceQuery>({sortCriteria: []}));
      expect(getItems).not.toHaveBeenCalled();
    });

    it('should scroll to top on sort', async () => {
      const data = generateData(100, i => i);
      const getIds = jasmine.createSpy().and.callFake((query: SciTableDatasourceQuery) => {
        const sortCriterion = query.sortCriteria.find(criterion => criterion.columnName === 'column:1');
        return sortCriterion?.direction === 'asc' ? [...data] : [...data].reverse();
      });
      const getItems = jasmine.createSpy().and.callFake((ids: number[]) => ids);

      const {fixture} = createSciTableComponent(sciTable<number>({
        datasource: ɵprovideTableDatasource({getIds, getItems}),
        bufferSize: 0,
        pageSize: 20,
        columns: table => table.addNumberColumn({
          name: 'column:1',
          value: item => item,
        }),
        injector: TestBed.inject(Injector),
      }), {height: '500px'});

      const table = new TablePO(fixture);
      await table.waitUntilStable();
      await table.scrollY({deltaY: 300});
      await table.waitUntilStable();

      expect(table.scrollTop).toBeGreaterThan(0);
      expect(getItems).toHaveBeenCalledWith(generateData({start: 20, end: 40}, i => 99 - i));
      getIds.calls.reset();
      getItems.calls.reset();

      // Sort 'column:1' in ascending order.
      await table.column({name: 'column:1'})!.toggleSort();
      await table.waitUntilStable();

      expect(getIds).toHaveBeenCalledOnceWith(jasmine.objectContaining<SciTableDatasourceQuery>({
        sortCriteria: [{columnName: 'column:1', direction: 'asc'}],
      }));
      expect(getItems).toHaveBeenCalledOnceWith(generateData(20, i => i));
      expect(table.scrollTop).toBe(0);
    });

    it('should load data from observable', async () => {
      const data$ = new BehaviorSubject<{id: number; name: string}[]>([]);
      const getIds = jasmine.createSpy().and.returnValue(of(generateData(20, i => i)));
      const getItems = jasmine.createSpy().and.callFake((ids: unknown[]) => data$.pipe(map(data => data.filter(item => ids.includes(item.id)))));

      const {fixture} = createSciTableComponent(sciTable<{id: number; name: string}, number>({
        datasource: ɵprovideTableDatasource({getIds, getItems}),
        trackBy: item => item.id,
        columns: table => table.addStringColumn({
          name: 'column:1',
          value: item => item.name,
        }),
        injector: TestBed.inject(Injector),
      }), {height: '300px'});

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      // Trigger initial load.
      data$.next(generateData(20, i => ({id: i, name: `${i} (initial)`})));
      await table.waitUntilStable();
      expect(await table.column({name: 'column:1'})!.values({rows: 'all'})).toEqual(generateData(20, i => `${i} (initial)`));
      expect(getItems).toHaveBeenCalledOnceWith(generateData(20, i => i));

      // Trigger update.
      data$.next(generateData(20, i => ({id: i, name: `${i} (updated)`})));
      await table.waitUntilStable();
      expect(await table.column({name: 'column:1'})!.values({rows: 'all'})).toEqual(generateData(20, i => `${i} (updated)`));

      // Expect loader not to be called again.
      expect(getIds).toHaveBeenCalledTimes(1);
      expect(getItems).toHaveBeenCalledTimes(1);
    });

    it('should cancel load', async () => {
      const loaded = new Array<number[]>();
      const onLoad$ = new Subject<void>();
      const getIds = jasmine.createSpy().and.returnValue(generateData(100, i => i));
      const getItems = jasmine.createSpy().and.callFake((ids: number[]) => onLoad$
        .pipe(
          take(1),
          map(() => ids),
          tap(() => loaded.push(ids)),
        ));

      const {fixture} = createSciTableComponent(sciTable<number>({
        pageSize: 10,
        bufferSize: 0,
        datasource: ɵprovideTableDatasource({getIds, getItems}),
        showHeader: false,
        columns: table => table.addNumberColumn(item => item),
        injector: TestBed.inject(Injector),
      }), {
        height: '270px',
        designTokens: {'--sci-table-row-height': '30px'},
      });

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      // Complete the initial item load.
      onLoad$.next();
      await table.waitUntilStable();
      expect(getItems).toHaveBeenCalledOnceWith(generateData(10, i => i));
      getItems.calls.reset();

      // Scroll one page.
      await table.scrollY({deltaY: 300});
      expect(getItems).toHaveBeenCalledOnceWith(generateData({start: 10, end: 20}, i => i));
      getItems.calls.reset();

      // Scroll again before loader response.
      await table.scrollY({deltaY: 300});
      expect(getItems).toHaveBeenCalledOnceWith(generateData({start: 20, end: 30}, i => i));
      getItems.calls.reset();

      onLoad$.next();
      await table.waitUntilStable();

      // Expect to only have loaded the initial page and the last.
      expect(loaded).toEqual([
        generateData(10, i => i),
        generateData({start: 20, end: 30}, i => i),
      ]);
      expect(getIds).toHaveBeenCalledTimes(1);
    });

    it('should select all rows on Ctrl+a', async () => {
      const getIds = jasmine.createSpy().and.returnValue(generateData(100, i => i));
      const getItems = jasmine.createSpy().and.callFake((ids: number[]) => ids);

      const {fixture, model} = createSciTableComponent(sciTable<number>({
        datasource: ɵprovideTableDatasource({getIds, getItems}),
        columns: table => table.addNumberColumn(item => item),
        injector: TestBed.inject(Injector),
      }), {height: '500px'});

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      table.body.dispatchEvent(new KeyboardEvent('keydown', {key: 'a', ctrlKey: true}));
      await table.waitUntilStable();

      expect(model.selectedItems()).toEqual(generateData(100, i => i));
    });

    it('should display rows in range [bufferSize=0]', async () => {
      const getIds = jasmine.createSpy().and.returnValue(generateData(11, i => i));
      const getItems = jasmine.createSpy().and.callFake((ids: number[]) => ids);

      const {fixture} = createSciTableComponent(sciTable<number>({
        datasource: ɵprovideTableDatasource({getIds, getItems}),
        bufferSize: 0,
        pageSize: 50,
        filterable: true,
        columns: table => table.addNumberColumn(item => item),
        injector: TestBed.inject(Injector),
      }), {
        height: '300px',
        designTokens: {'--sci-table-row-height': '30px'},
      });

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      expect(getItems).toHaveBeenCalledOnceWith(generateData(11, i => i));
      expect(await table.column({index: 0})?.values({rows: 'dom'})).toEqual(generateData({start: 0, end: 8}, i => `${i}`));
      getItems.calls.reset();

      // Scroll one row down.
      await table.scrollY({deltaY: 30});
      expect(getItems).not.toHaveBeenCalled();
      expect(await table.column({index: 0})!.values({rows: 'dom'})).toEqual(generateData({start: 1, end: 9}, i => `${i}`));
      getItems.calls.reset();

      // Scroll one row down.
      await table.scrollY({deltaY: 30});
      expect(getItems).not.toHaveBeenCalled();
      expect(await table.column({index: 0})!.values({rows: 'dom'})).toEqual(generateData({start: 2, end: 10}, i => `${i}`));
      getItems.calls.reset();

      // Scroll one row down.
      await table.scrollY({deltaY: 30});
      expect(getItems).not.toHaveBeenCalled();
      expect(await table.column({index: 0})!.values({rows: 'dom'})).toEqual(generateData({start: 3, end: 11}, i => `${i}`));
      getItems.calls.reset();

      // Scroll one row down (beyond end)
      await table.scrollY({deltaY: 30});
      expect(getItems).not.toHaveBeenCalled();
      expect(await table.column({index: 0})!.values({rows: 'dom'})).toEqual(generateData({start: 3, end: 11}, i => `${i}`));
    });

    it('should display rows in range [bufferSize=1]', async () => {
      const getIds = jasmine.createSpy().and.returnValue(generateData(11, i => i));
      const getItems = jasmine.createSpy().and.callFake((ids: number[]) => ids);

      const {fixture} = createSciTableComponent(sciTable<number>({
        datasource: ɵprovideTableDatasource({getIds, getItems}),
        bufferSize: 1,
        pageSize: 50,
        filterable: true,
        columns: table => table.addNumberColumn(item => item),
        injector: TestBed.inject(Injector),
      }), {
        height: '300px',
        designTokens: {'--sci-table-row-height': '30px'},
      });

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      expect(getItems).toHaveBeenCalledOnceWith(generateData(11, i => i));
      expect(await table.column({index: 0})?.values({rows: 'dom'})).toEqual(generateData({start: 0, end: 9}, i => `${i}`));
      getItems.calls.reset();

      // Scroll one row down.
      await table.scrollY({deltaY: 30});
      expect(getItems).not.toHaveBeenCalled();
      expect(await table.column({index: 0})!.values({rows: 'dom'})).toEqual(generateData({start: 0, end: 10}, i => `${i}`));
      getItems.calls.reset();

      // Scroll one row down.
      await table.scrollY({deltaY: 30});
      expect(getItems).not.toHaveBeenCalled();
      expect(await table.column({index: 0})!.values({rows: 'dom'})).toEqual(generateData({start: 1, end: 11}, i => `${i}`));
      getItems.calls.reset();

      // Scroll one row down.
      await table.scrollY({deltaY: 30});
      expect(getItems).not.toHaveBeenCalled();
      expect(await table.column({index: 0})!.values({rows: 'dom'})).toEqual(generateData({start: 2, end: 11}, i => `${i}`));
      getItems.calls.reset();

      // Scroll one row down (beyond end)
      await table.scrollY({deltaY: 30});
      expect(getItems).not.toHaveBeenCalled();
      expect(await table.column({index: 0})!.values({rows: 'dom'})).toEqual(generateData({start: 2, end: 11}, i => `${i}`));
    });

    it('should display skeletons until IDs are available', async () => {
      const getIds = jasmine.createSpy().and.returnValue(NEVER);
      const getItems = jasmine.createSpy().and.callFake((ids: number[]) => ids);

      const {fixture} = createSciTableComponent(sciTable<number>({
        datasource: ɵprovideTableDatasource({getIds, getItems}),
        showHeader: false,
        columns: table => table.addNumberColumn(item => item),
        injector: TestBed.inject(Injector),
      }), {
        height: '300px',
        designTokens: {'--sci-table-row-height': '30px'},
      });

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      // Expect 10 rows displaying a skeleton.
      expect(table.rows.length).toEqual(10);
      for (const row of table.rows) {
        expect(row.isLoading()).toBeTrue();
      }
      expect(getIds).toHaveBeenCalledTimes(1);
      expect(getItems).not.toHaveBeenCalled();

      // Expect no vertical overflow.
      expect(table.viewport.scrollHeight).toEqual(table.viewport.clientHeight);
    });

    it('should call data provider functions in injection context', async () => {
      let idsInjector: Injector | undefined;
      let itemsInjector: Injector | undefined;

      const getIds = (): number[] => {
        idsInjector = inject(Injector);
        return [1, 2, 3];
      };
      const getItems = (ids: number[]): number[] => {
        itemsInjector = inject(Injector);
        return ids;
      };

      const {fixture} = createSciTableComponent(sciTable({
        datasource: ɵprovideTableDatasource({getIds, getItems}),
        columns: table => table,
        injector: TestBed.inject(Injector),
      }));

      await fixture.whenStable();
      expect(idsInjector).toBeDefined();
      expect(itemsInjector).toBeDefined();
    });

    it('should not call data provider functions in reactive context', async () => {
      const getIds = (): number[] => {
        assertNotInReactiveContext(getIds);
        return [1, 2, 3];
      };
      const getItems = (ids: number[]): number[] => {
        assertNotInReactiveContext(getItems);
        return ids;
      };

      const {fixture, model} = createSciTableComponent(sciTable({
        datasource: ɵprovideTableDatasource({getIds, getItems}),
        columns: table => table,
        injector: TestBed.inject(Injector),
      }));

      await fixture.whenStable();
      expect(model.error()).toBeFalse();
    });

    it('should destroy previous getIds function injection context', async () => {
      const destroyRefs = new Array<DestroyRef>();

      const getIds = (): number[] => {
        destroyRefs.push(inject(DestroyRef));
        return [1, 2, 3];
      };

      const {fixture, model} = createSciTableComponent(sciTable({
        datasource: ɵprovideTableDatasource({getIds, getItems: ids => ids}),
        columns: table => table.addNumberColumn({name: 'column:number', value: item => item}),
        injector: TestBed.inject(Injector),
      }));

      await fixture.whenStable();
      await waitUntilStable(() => destroyRefs.length === 1);
      expect(destroyRefs).toHaveSize(1);
      expect(destroyRefs[0]!.destroyed).toBeFalse();

      // Sort items, to force unfiltered getIds call.
      model.sort('column:number', false);
      await fixture.whenStable();
      await waitUntilStable(() => destroyRefs.length === 2);
      expect(destroyRefs).toHaveSize(2);
      expect(destroyRefs[0]!.destroyed).toBeTrue();
      expect(destroyRefs[1]!.destroyed).toBeFalse();

      // Filter items, to force filtered getIds call.
      model.filter('test');
      await fixture.whenStable();
      await waitUntilStable(() => destroyRefs.length === 3);
      expect(destroyRefs).toHaveSize(3);
      expect(destroyRefs[0]!.destroyed).toBeTrue();
      expect(destroyRefs[1]!.destroyed).toBeFalse(); // All items ref is still active.
      expect(destroyRefs[2]!.destroyed).toBeFalse(); // New filter ref is still active.

      // Force another reload of the items.
      model.filter(null);
      await fixture.whenStable();
      await waitUntilStable(() => destroyRefs.length === 3);
      expect(destroyRefs).toHaveSize(3);
      expect(destroyRefs[0]!.destroyed).toBeTrue();
      expect(destroyRefs[1]!.destroyed).toBeFalse(); // All items ref is still active.
      expect(destroyRefs[2]!.destroyed).toBeTrue(); // Filter ref is destroyed.
    });

    it('should destroy previous getItems function injection context', async () => {
      const destroyRefs = new Array<DestroyRef>();

      const getItems = (ids: number[]): number[] => {
        destroyRefs.push(inject(DestroyRef));
        return ids;
      };

      const {fixture, model} = createSciTableComponent(sciTable({
        datasource: ɵprovideTableDatasource({getIds: () => [1, 2, 3], getItems}),
        columns: table => table,
        injector: TestBed.inject(Injector),
      }));

      await fixture.whenStable();
      await waitUntilStable(() => destroyRefs.length === 1);
      expect(destroyRefs).toHaveSize(1);
      expect(destroyRefs[0]!.destroyed).toBeFalse();

      // Force reload of the items.
      model.reload();
      await fixture.whenStable();

      await waitUntilStable(() => destroyRefs.length === 2);
      expect(destroyRefs).toHaveSize(2);
      expect(destroyRefs[0]!.destroyed).toBeTrue();
      expect(destroyRefs[1]!.destroyed).toBeFalse();

      // Force another reload of the items.
      model.reload();
      await fixture.whenStable();
      await waitUntilStable(() => destroyRefs.length === 3);
      expect(destroyRefs).toHaveSize(3);
      expect(destroyRefs[0]!.destroyed).toBeTrue();
      expect(destroyRefs[1]!.destroyed).toBeTrue();
      expect(destroyRefs[2]!.destroyed).toBeFalse();
    });

    it('should destroy open getIds and getItems streams on injection context destroy', async () => {
      const destroyGetIds = jasmine.createSpy<() => void>();
      const destroyGetItems = jasmine.createSpy<() => void>();
      const getIds$ = new BehaviorSubject<number[]>([1, 2, 3]);
      const getItems$ = new BehaviorSubject<number[]>([1, 2, 3]);

      const injector = ɵcreateDestroyableInjector({parent: TestBed.inject(Injector)});

      const {fixture} = createSciTableComponent(sciTable({
        datasource: ɵprovideTableDatasource({
          getIds: () => getIds$.pipe(finalize(() => destroyGetIds())),
          getItems: () => getItems$.pipe(finalize(() => destroyGetItems())),
        }),
        filterable: true,
        columns: table => table.addNumberColumn({name: 'column:number', value: item => item}),
        injector,
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();
      expect(await table.column({name: 'column:number'})?.values()).toEqual(['1', '2', '3']);
      destroyGetIds.calls.reset();
      destroyGetItems.calls.reset();

      await table.column({name: 'column:number'})?.filter('2');

      injector.destroy();
      await table.waitUntilStable();

      expect(destroyGetIds).toHaveBeenCalledTimes(2); // Once for unfiltered and once for filtered.
      expect(destroyGetItems).toHaveBeenCalledTimes(1);
    });

    it('should remove stale column filter when removing column', async () => {
      const getIds = jasmine.createSpy().and.returnValue(generateData(10, i => i));
      const getItems = jasmine.createSpy().and.callFake((ids: number[]) => ids);

      const visibleColumns = signal(new Set<`column:${string}`>(['column:1', 'column:2']));

      const {fixture} = createSciTableComponent(sciTable<number>({
        datasource: ɵprovideTableDatasource({getIds, getItems}),
        filterable: true,
        columns: table => visibleColumns().forEach(column => table.addNumberColumn({
          name: column,
          value: item => item,
        })),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      expect(getIds).toHaveBeenCalledWith(jasmine.objectContaining<SciTableDatasourceQuery>({columnFilters: []}));
      getIds.calls.reset();

      // Filter by 'column:1'.
      await table.column({name: 'column:1'})!.filter(1);
      expect(getIds).toHaveBeenCalledWith(jasmine.objectContaining<SciTableDatasourceQuery>({
        columnFilters: [
          {columnName: 'column:1', text: 1},
        ],
      }));
      getIds.calls.reset();

      // Filter by 'column:2'.
      await table.column({name: 'column:2'})!.filter(2);
      expect(getIds).toHaveBeenCalledWith(jasmine.objectContaining<SciTableDatasourceQuery>({
        columnFilters: [
          {columnName: 'column:1', text: 1},
          {columnName: 'column:2', text: 2},
        ],
      }));
      getIds.calls.reset();

      // Remove 'column:1'.
      visibleColumns.update(columns => deleteFromSet(columns, 'column:1'));
      await table.waitUntilStable();
      expect(getIds).toHaveBeenCalledWith(jasmine.objectContaining<SciTableDatasourceQuery>({
        columnFilters: [
          {columnName: 'column:2', text: 2},
        ],
      }));
      getIds.calls.reset();

      // Remove 'column:2'.
      visibleColumns.update(columns => deleteFromSet(columns, 'column:2'));
      await table.waitUntilStable();
      expect(getIds).not.toHaveBeenCalled(); // Reuse the unfiltered IDs.

      // Add a new filter and verify the removed columns are not part of the request.
      visibleColumns.set(new Set(['column:3']));
      await table.waitUntilStable();
      await table.column({name: 'column:3'})!.filter(3);
      expect(getIds).toHaveBeenCalledOnceWith(jasmine.objectContaining<SciTableDatasourceQuery>({
        columnFilters: [{columnName: 'column:3', text: 3}],
      }));
    });

    it('should remove stale column sort criteria when removing column', async () => {
      const getIds = jasmine.createSpy().and.returnValue(generateData(10, i => i));
      const getItems = jasmine.createSpy().and.callFake((ids: number[]) => ids);

      const visibleColumns = signal(new Set<`column:${string}`>(['column:1', 'column:2']));

      const {fixture} = createSciTableComponent(sciTable<number>({
        datasource: ɵprovideTableDatasource({getIds, getItems}),
        columns: table => visibleColumns().forEach(column => table.addNumberColumn({
          name: column,
          value: item => item,
        })),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      expect(getIds).toHaveBeenCalledWith(jasmine.objectContaining<SciTableDatasourceQuery>({sortCriteria: []}));
      getIds.calls.reset();

      // Sort by 'column:1'.
      await table.column({name: 'column:1'})!.toggleSort();
      expect(getIds).toHaveBeenCalledWith(jasmine.objectContaining<SciTableDatasourceQuery>({
        sortCriteria: [
          {columnName: 'column:1', direction: 'asc'},
        ],
      }));
      getIds.calls.reset();

      // Sort by 'column:2'.
      await table.column({name: 'column:2'})!.toggleSort({ctrl: true});
      expect(getIds).toHaveBeenCalledWith(jasmine.objectContaining<SciTableDatasourceQuery>({
        sortCriteria: [
          {columnName: 'column:1', direction: 'asc'},
          {columnName: 'column:2', direction: 'asc'},
        ],
      }));
      getIds.calls.reset();

      // Sort by 'column:2'.
      await table.column({name: 'column:2'})!.toggleSort({ctrl: true});
      expect(getIds).toHaveBeenCalledWith(jasmine.objectContaining<SciTableDatasourceQuery>({
        sortCriteria: [
          {columnName: 'column:1', direction: 'asc'},
          {columnName: 'column:2', direction: 'desc'},
        ],
      }));
      getIds.calls.reset();

      // Remove 'column:1'.
      visibleColumns.update(columns => deleteFromSet(columns, 'column:1'));
      await table.waitUntilStable();
      expect(getIds).toHaveBeenCalledWith(jasmine.objectContaining<SciTableDatasourceQuery>({
        sortCriteria: [
          {columnName: 'column:2', direction: 'desc'},
        ],
      }));
      getIds.calls.reset();

      // Remove 'column:2'.
      visibleColumns.update(columns => deleteFromSet(columns, 'column:2'));
      await table.waitUntilStable();
      expect(getIds).toHaveBeenCalledWith(jasmine.objectContaining<SciTableDatasourceQuery>({sortCriteria: []}));
    });

    it('should preserve selected items while loading', async () => {
      const getIds = jasmine.createSpy().and.returnValue([1, 2, 3]);
      const ids$ = new Subject<number[]>();
      const {fixture, model} = createSciTableComponent(sciTable<number>({
        datasource: ɵprovideTableDatasource({getIds, getItems: (ids: number[]) => ids}),
        columns: table => table.addNumberColumn({name: 'column:number', value: item => item}),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      model.select([1, 2]);
      await table.waitUntilStable();
      expect(model.selectedItems()).toEqual([1, 2]);

      getIds.and.returnValue(ids$);
      model.reload();
      await table.waitUntilStable();
      expect(model.loading()).toBeTrue();
      expect(model.selectedItems()).toEqual([1, 2]);

      ids$.next([1, 2, 3, 4]);
      await table.waitUntilStable();

      expect(model.loading()).toBeFalse();
      expect(model.selectedItems()).toEqual([1, 2]);
      expect(table.rows.map(row => row.isSelected())).toEqual([true, true, false, false]);
    });

    it('should preserve the active item while loading', async () => {
      const ids$ = new Subject<number[]>();
      const getIds = jasmine.createSpy().and.returnValue([1, 2, 3]);
      const {fixture, model} = createSciTableComponent(sciTable({
        datasource: ɵprovideTableDatasource({getIds, getItems: (ids: number[]) => ids}),
        columns: table => table.addNumberColumn({name: 'column:number', value: item => item}),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      model.select(1);
      await table.waitUntilStable();
      expect(model.activeItem()).toBe(1);

      getIds.and.returnValue(ids$);
      model.reload();
      await table.waitUntilStable();
      expect(model.loading()).toBeTrue();
      expect(model.activeItem()).toBe(1);

      ids$.next([1, 2, 3, 4]);
      await table.waitUntilStable();
      expect(model.loading()).toBeFalse();
      expect(model.activeItem()).toBe(1);
      expect(table.rows.map(row => row.isActive())).toEqual([true, false, false, false]);
    });

    it('should keep the retry button in view when loading a scrolled page fails', async () => {
      const getIds = jasmine.createSpy().and.returnValue(generateData(100, i => i));
      const getItems = jasmine.createSpy().and.callFake((ids: number[]) => ids);
      const {fixture, model} = createSciTableComponent(sciTable<number>({
        datasource: ɵprovideTableDatasource({getIds, getItems}),
        pageSize: 50,
        bufferSize: 10,
        showHeader: false,
        columns: table => table.addNumberColumn(item => item),
        injector: TestBed.inject(Injector),
      }), {
        height: '300px',
        designTokens: {'--sci-table-row-height': '30px'},
      });

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      getItems.and.returnValue(throwError(() => new Error('Page load failed')));
      await table.scrollY({y: 60 * 30});
      expect(model.error()).toBeTrue();

      // The error and retry button must be visible.
      const retryBounds = table.retryButton!.getBoundingClientRect();
      const viewportBounds = table.viewport.getBoundingClientRect();
      expect(retryBounds.height).toBeGreaterThan(0);
      expect(retryBounds.top).toBeGreaterThanOrEqual(viewportBounds.top);
      expect(retryBounds.bottom).toBeLessThanOrEqual(viewportBounds.bottom);

      getItems.and.callFake((ids: number[]) => ids);
      table.retryButton!.click();
      await table.waitUntilStable();
      expect(model.error()).toBeFalse();

      // Verify scrolling works after retry.
      await table.scrollY({y: 60 * 30});
      expect(table.scrollTop).toBe(60 * 30);
      expect(table.row({index: 60}).cells[0]!.value).toBe('60');
    });

    describe('Filtering', () => {

      it('should filter string column', async () => {
        const getIds = jasmine.createSpy().and.callFake(() => []);
        const getItems = jasmine.createSpy().and.callFake(() => []);

        const {fixture} = createSciTableComponent(sciTable<{string: string}>({
          datasource: ɵprovideTableDatasource({getIds, getItems}),
          filterable: true,
          columns: table => table.addStringColumn({
            name: 'column:string',
            value: item => item.string,
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:string'})!;
        getIds.calls.reset();

        await column.filter('abc');
        expect(getIds).toHaveBeenCalledWith(jasmine.objectContaining<SciTableDatasourceQuery>({
          columnFilters: [
            {columnName: 'column:string', text: 'abc'},
          ],
        }));
        getIds.calls.reset();

        await column.filter('');
        expect(getIds).not.toHaveBeenCalled(); // Reuse the unfiltered IDs.
      });

      it('should filter number column', async () => {
        const getIds = jasmine.createSpy().and.callFake(() => []);
        const getItems = jasmine.createSpy().and.callFake(() => []);

        const {fixture} = createSciTableComponent(sciTable<{number: number}>({
          datasource: ɵprovideTableDatasource({getIds, getItems}),
          filterable: true,
          columns: table => table.addNumberColumn({
            name: 'column:number',
            value: item => item.number,
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:number'})!;
        getIds.calls.reset();

        await column.filter(123);
        expect(getIds).toHaveBeenCalledWith(jasmine.objectContaining<SciTableDatasourceQuery>({
          columnFilters: [
            {columnName: 'column:number', text: 123},
          ],
        }));
        getIds.calls.reset();

        await column.filter(null);
        expect(getIds).not.toHaveBeenCalled(); // Reuse the unfiltered IDs.
      });

      it('should filter boolean column', async () => {
        const getIds = jasmine.createSpy().and.callFake(() => []);
        const getItems = jasmine.createSpy().and.callFake(() => []);

        const {fixture} = createSciTableComponent(sciTable<{boolean: boolean}>({
          datasource: ɵprovideTableDatasource({getIds, getItems}),
          filterable: true,
          columns: table => table.addBooleanColumn({
            name: 'column:boolean',
            value: item => item.boolean,
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:boolean'})!;
        getIds.calls.reset();

        await column.filter(true);
        expect(getIds).toHaveBeenCalledWith(jasmine.objectContaining<SciTableDatasourceQuery>({
          columnFilters: [
            {columnName: 'column:boolean', text: true},
          ],
        }));
        getIds.calls.reset();

        await column.filter(null);
        expect(getIds).not.toHaveBeenCalled(); // Reuse the unfiltered IDs.
      });

      it('should filter date column', async () => {
        const getIds = jasmine.createSpy().and.callFake(() => []);
        const getItems = jasmine.createSpy().and.callFake(() => []);

        const {fixture} = createSciTableComponent(sciTable<{date: Date}>({
          datasource: ɵprovideTableDatasource({getIds, getItems}),
          filterable: true,
          columns: table => table.addDateColumn({
            name: 'column:date',
            value: item => item.date,
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:date'})!;
        getIds.calls.reset();

        await column.filter('04.10.2026');
        expect(getIds).toHaveBeenCalledWith(jasmine.objectContaining<SciTableDatasourceQuery>({
          columnFilters: [
            {columnName: 'column:date', text: '04.10.2026'},
          ],
        }));
        getIds.calls.reset();

        await column.filter(null);
        expect(getIds).not.toHaveBeenCalled(); // Reuse the unfiltered IDs.
      });

      it('should filter enum column (single)', async () => {
        const getIds = jasmine.createSpy().and.callFake(() => []);
        const getItems = jasmine.createSpy().and.callFake(() => []);

        const {fixture} = createSciTableComponent(sciTable<{enumValue: string}>({
          datasource: ɵprovideTableDatasource({getIds, getItems}),
          filterable: true,
          columns: table => table.addEnumColumn({
            name: 'column:enum',
            value: item => item.enumValue,
            filterable: 'single',
            values: [
              {value: 'enum-1', label: 'Entry 1'},
              {value: 'enum-2', label: 'Entry 2'},
              {value: 'enum-3', label: 'Entry 3'},
            ],
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:enum'})!;
        getIds.calls.reset();

        await column.filter('enum-1');
        expect(getIds).toHaveBeenCalledWith(jasmine.objectContaining<SciTableDatasourceQuery>({
          columnFilters: [
            {columnName: 'column:enum', text: 'enum-1'},
          ],
        }));
        getIds.calls.reset();

        await column.filter('enum-2');
        expect(getIds).toHaveBeenCalledWith(jasmine.objectContaining<SciTableDatasourceQuery>({
          columnFilters: [
            {columnName: 'column:enum', text: 'enum-2'},
          ],
        }));
      });

      it('should filter enum column (multi)', async () => {
        const getIds = jasmine.createSpy().and.callFake(() => []);
        const getItems = jasmine.createSpy().and.callFake(() => []);

        const {fixture} = createSciTableComponent(sciTable<{enumValue: string}>({
          datasource: ɵprovideTableDatasource({getIds, getItems}),
          filterable: true,
          columns: table => table.addEnumColumn({
            name: 'column:enum',
            value: item => item.enumValue,
            values: [
              {value: 'enum-1', label: 'Entry 1'},
              {value: 'enum-2', label: 'Entry 2'},
              {value: 'enum-3', label: 'Entry 3'},
            ],
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:enum'})!;
        getIds.calls.reset();

        await column.filter(['enum-1']);
        expect(getIds).toHaveBeenCalledWith(jasmine.objectContaining<SciTableDatasourceQuery>({
          columnFilters: [
            {columnName: 'column:enum', text: ['enum-1']},
          ],
        }));
        getIds.calls.reset();

        await column.filter(null);
        expect(getIds).not.toHaveBeenCalled(); // loader connection with no filter stays always open.
        getIds.calls.reset();

        await column.filter(['enum-1', 'enum-2']);
        expect(getIds).toHaveBeenCalledWith(jasmine.objectContaining<SciTableDatasourceQuery>({
          columnFilters: [
            {columnName: 'column:enum', text: ['enum-1', 'enum-2']},
          ],
        }));
      });

      it('should filter icon column (single)', async () => {
        const getIds = jasmine.createSpy().and.callFake(() => []);

        const {fixture} = createSciTableComponent(sciTable<{iconValue: string}>({
          datasource: ɵprovideTableDatasource({getIds, getItems: ids => ids}),
          filterable: true,
          columns: table => table.addIconColumn({
            name: 'column:icon',
            value: item => item.iconValue,
            filterable: 'single',
            values: [
              {value: '0', icon: 'info', label: 'Info'},
              {value: '1', icon: 'warning', label: 'Warning'},
              {value: '2', icon: 'error', label: 'Error'},
            ],
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:icon'})!;
        getIds.calls.reset();

        await column.filter('0');
        expect(getIds).toHaveBeenCalledWith(jasmine.objectContaining<SciTableDatasourceQuery>({
          columnFilters: [
            {columnName: 'column:icon', text: '0'},
          ],
        }));
        getIds.calls.reset();

        await column.filter('2');
        expect(getIds).toHaveBeenCalledWith(jasmine.objectContaining<SciTableDatasourceQuery>({
          columnFilters: [
            {columnName: 'column:icon', text: '2'},
          ],
        }));
      });

      it('should filter icon column (multi)', async () => {
        const getIds = jasmine.createSpy().and.callFake(() => []);

        const {fixture} = createSciTableComponent(sciTable<{enumValue: string}>({
          datasource: ɵprovideTableDatasource({getIds, getItems: ids => ids}),
          filterable: true,
          columns: table => table.addIconColumn({
            name: 'column:icon',
            value: item => item.enumValue,
            values: [
              {value: '0', icon: 'info', label: 'Info'},
              {value: '1', icon: 'warning', label: 'Warning'},
              {value: '2', icon: 'error', label: 'Error'},
            ],
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:icon'})!;
        getIds.calls.reset();

        await column.filter(['0']);
        expect(getIds).toHaveBeenCalledWith(jasmine.objectContaining<SciTableDatasourceQuery>({
          columnFilters: [
            {columnName: 'column:icon', text: ['0']},
          ],
        }));
        getIds.calls.reset();

        await column.filter(null);
        await column.filter(['1', '2']);
        expect(getIds).toHaveBeenCalledWith(jasmine.objectContaining<SciTableDatasourceQuery>({
          columnFilters: [
            {columnName: 'column:icon', text: ['1', '2']},
          ],
        }));
      });

      it('should filter component column', async () => {
        const getIds = jasmine.createSpy().and.callFake(() => []);
        const getItems = jasmine.createSpy().and.callFake(() => []);

        const {fixture} = createSciTableComponent<string>(sciTable({
          datasource: ɵprovideTableDatasource({getIds, getItems}),
          filterable: true,
          columns: table => table.addComponentColumn({
            name: 'column:component',
            filterable: true,
            component: item => ({
              component: CustomColumnComponent,
              bindings: [inputBinding('value', () => item)],
            }),
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:component'})!;
        getIds.calls.reset();

        await column.filter('abc');
        expect(getIds).toHaveBeenCalledWith(jasmine.objectContaining<SciTableDatasourceQuery>({
          columnFilters: [
            {columnName: 'column:component', text: 'abc'},
          ],
        }));
        getIds.calls.reset();

        await column.filter(null);
        expect(getIds).not.toHaveBeenCalled(); // Reuse the unfiltered IDs.
      });

      it('should filter template column', async () => {
        const template = TestBed.createComponent(CustomColumnTemplateProviderComponent).componentInstance.template();
        const getIds = jasmine.createSpy().and.callFake(() => []);
        const getItems = jasmine.createSpy().and.callFake(() => []);

        const {fixture} = createSciTableComponent<string>(sciTable({
          datasource: ɵprovideTableDatasource({getIds, getItems}),
          filterable: true,
          columns: table => table.addTemplateColumn({
            name: 'column:template',
            filterable: true,
            template: () => ({template}),
          }),
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        const column = table.column({name: 'column:template'})!;
        getIds.calls.reset();

        await column.filter('abc');
        expect(getIds).toHaveBeenCalledWith(jasmine.objectContaining<SciTableDatasourceQuery>({
          columnFilters: [
            {columnName: 'column:template', text: 'abc'},
          ],
        }));
        getIds.calls.reset();

        await column.filter(null);
        expect(getIds).not.toHaveBeenCalled(); // Reuse the unfiltered IDs.
      });

      it('should pass global filter', async () => {
        const getIds = jasmine.createSpy().and.callFake(() => []);
        const getItems = jasmine.createSpy().and.callFake(() => []);

        const {fixture, model} = createSciTableComponent(sciTable({
          datasource: ɵprovideTableDatasource({getIds, getItems}),
          filterable: true,
          columns: table => table,
          injector: TestBed.inject(Injector),
        }));

        const table = new TablePO(fixture);
        await table.waitUntilStable();
        getIds.calls.reset();

        model.filter('abc');
        await table.waitUntilStable();

        expect(getIds).toHaveBeenCalledWith(jasmine.objectContaining<SciTableDatasourceQuery>({
          tableFilter: 'abc',
        }));
        getIds.calls.reset();

        model.filter(null);
        await table.waitUntilStable();
        expect(getIds).not.toHaveBeenCalled(); // Reuse the unfiltered IDs.
      });
    });
  });

  describe('Row Actions', () => {

    it('should trigger primary action on dbl click', async () => {
      const onPrimaryAction = jasmine.createSpy();
      const data = signal([{id: 1}, {id: 2}, {id: 3}]);
      const {fixture} = createSciTableComponent(sciTable({
        datasource: data,
        columns: table => table.addNumberColumn(item => item.id),
        injector: TestBed.inject(Injector),
      }));
      fixture.componentInstance.primaryAction.subscribe(onPrimaryAction);

      const table = new TablePO(fixture);
      await table.waitUntilStable();
      table.row({nth: 1}).dblClick();

      expect(onPrimaryAction).toHaveBeenCalledWith(jasmine.objectContaining({items: [{id: 2}], sourceEvent: jasmine.anything()}));
    });

    xit('should trigger primary action on enter', async () => {
      const onPrimaryAction = jasmine.createSpy();
      const data = signal([{id: 1}, {id: 2}, {id: 3}]);
      const {fixture} = createSciTableComponent(sciTable({
        datasource: data,
        columns: table => table.addNumberColumn(item => item.id),
        injector: TestBed.inject(Injector),
      }));

      fixture.componentInstance.primaryAction.subscribe(onPrimaryAction);

      const table = new TablePO(fixture);
      await table.waitUntilStable();
      table.row({nth: 1}).enter();

      expect(onPrimaryAction).toHaveBeenCalledWith(jasmine.objectContaining({items: [{id: 1}], sourceEvent: jasmine.anything()}));
    });

    it('should show actions', async () => {
      const onSelect = jasmine.createSpy();
      const data = signal([{id: 1}, {id: 2}, {id: 3}]);
      const {fixture} = createSciTableComponent(sciTable({
        datasource: data,
        rowActions: (toolbar, item) => {
          toolbar.addToolbarButton({
            icon: 'delete',
            cssClass: 'testee',
            onSelect: () => {
              onSelect(item);
            },
          });
        },
        columns: table => table.addNumberColumn(item => item.id),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();
      table.row({nth: 1}).hover();
      await table.waitUntilStable();
      table.row({nth: 1}).rowAction({cssClass: 'testee'}).click();
      await table.waitUntilStable();

      expect(onSelect).toHaveBeenCalledOnceWith({id: 2});
    });

    /**
     * Regression where closing a menu with groups removed application styles.
     *
     * Angular removed application styles only if used inside `sci-table`, likely due to Shadow DOM.
     */
    it('should not remove styles when closing menu with groups', async () => {
      const data = signal([{id: '1'}, {id: '2'}, {id: '3'}]);
      const {fixture} = createSciTableComponent(sciTable({
        datasource: data,
        rowActions: toolbar => toolbar
          .addToolbarMenu({icon: 'scion:more_vertical', visualMenuIndicator: false, cssClass: 'testee'}, menu => menu
            .addGroup(group => group.addMenuItem({
              icon: 'scion:folder',
              label: 'Menu item 1',
              cssClass: 'testee',
              onSelect: noop,
            }))
            .addGroup(group => group.addMenuItem({
              icon: 'scion:folder',
              label: 'Menu item 2',
              onSelect: noop,
            })),
          ),
        columns: table => table
          .addStringColumn(item => item.id)
          .addStringColumn(item => item.id)
          .addStringColumn(item => item.id),
        injector: TestBed.inject(Injector),
      }), {width: '600px'});

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      // Hover row to display row actions.
      const row = table.row({nth: 1});
      row.hover();
      await table.waitUntilStable();

      // Open menu.
      row.rowAction({cssClass: 'testee'}).click();
      expect(await waitUntilStable(() => row.element.querySelector('sci-menu.testee'))).not.toBeNull();

      // Close the menu.
      const menuItemn = row.element.querySelector<HTMLElement>('sci-menu.testee button.e2e-menu-item.testee')!;
      menuItemn.click();

      // Expect menu to be closed.
      expect(await waitUntilStable(() => row.element.querySelector('sci-menu.testee'))).toBeNull();

      // Expect correct rendering of columns, verifying that styles have not been removed.
      expect(table.column({index: 0})!.width).toBe(200);
      expect(table.column({index: 1})!.width).toBe(200);
      expect(table.column({index: 2})!.width).toBe(200);
    });
  });

  describe('Context Menu', () => {

    it('should center keyboard-opened menus on the table viewport', async () => {
      const {fixture} = createSciTableComponent(sciTable<number>({
        datasource: signal([1, 2, 3]),
        columns: table => table.addNumberColumn(item => item),
        contextMenu: menu => menu.addMenuItem({label: 'Delete', onSelect: noop}),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      table.body.dispatchEvent(new PointerEvent('contextmenu', {button: -1}));
      const menu = document.querySelector<HTMLElement>('sci-menu')!;
      expect(menu).not.toBeNull();

      const menuRect = menu.getBoundingClientRect();
      const viewportRect = table.viewport.getBoundingClientRect();
      expect(menuRect.left + menuRect.width / 2).toBeCloseTo(viewportRect.left + viewportRect.width / 2, 0);
      expect(menuRect.top + menuRect.height / 2).toBeCloseTo(viewportRect.top + viewportRect.height / 2, 0);
    });

    it('should open at the pointer position', async () => {
      // Synthetic contextmenu events don't register an active browser pointer.
      spyOn(Element.prototype, 'setPointerCapture').and.stub();

      const onSelect = jasmine.createSpy<(items: number[]) => void>();
      const {fixture, model} = createSciTableComponent(sciTable<{id: number}, number>({
        datasource: signal([{id: 1}, {id: 2}, {id: 3}]),
        trackBy: item => item.id,
        columns: table => table.addNumberColumn(item => item.id),
        contextMenu: (menu, selectedItems) => menu.addMenuItem({
          label: 'Delete',
          cssClass: 'testee',
          onSelect: () => onSelect(selectedItems),
        }),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      table.row({index: 1}).cells[0]!.element.dispatchEvent(new PointerEvent('contextmenu', {button: 2, buttons: 0, clientX: 100, clientY: 150, bubbles: true}));
      await table.waitUntilStable();

      const menu = document.querySelector('sci-menu');
      expect(menu).not.toBeNull();
      expect(menu!.getBoundingClientRect().x).toBeCloseTo(100, 0);
      expect(menu!.getBoundingClientRect().y).toBeCloseTo(150, 0);
      expect(model.selectedItems()).toEqual([2]);
      expect(model.activeItem()).toBe(2);

      menu!.querySelector<HTMLButtonElement>('button.testee')!.click();
      expect(onSelect).toHaveBeenCalledOnceWith([2]);
    });

    it('should not show table context menu when not configured', async () => {
      const {fixture} = createSciTableComponent(sciTable<number>({
        datasource: signal([1, 2, 3]),
        columns: table => table.addNumberColumn(item => item),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      const event = new PointerEvent('contextmenu', {button: 2, buttons: 0, bubbles: true});
      table.row({index: 1}).element.dispatchEvent(event);
      await table.waitUntilStable();

      expect(document.querySelector<HTMLElement>('sci-menu')).toBeNull();
    });

    it('should not show native context menu (sci-table contextMenu configured)', async () => {
      // Synthetic contextmenu events don't register an active browser pointer.
      spyOn(Element.prototype, 'setPointerCapture').and.stub();

      const {fixture} = createSciTableComponent(sciTable<number>({
        datasource: signal([1, 2, 3]),
        columns: table => table.addNumberColumn(item => item),
        contextMenu: menu => menu.addMenuItem({
          label: 'Delete',
          cssClass: 'testee',
          // eslint-disable-next-line @typescript-eslint/no-empty-function
          onSelect: () => {
          },
        }),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      const event = new PointerEvent('contextmenu', {button: 2, buttons: 0, bubbles: true, cancelable: true});
      table.row({index: 1}).element.dispatchEvent(event);
      await table.waitUntilStable();

      expect(event.defaultPrevented).toBeTrue();
    });

    it('should not show native context menu (sci-table contextMenu not configured)', async () => {
      const {fixture} = createSciTableComponent(sciTable<number>({
        datasource: signal([1, 2, 3]),
        columns: table => table.addNumberColumn(item => item),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      const event = new PointerEvent('contextmenu', {button: 2, buttons: 0, bubbles: true, cancelable: true});
      table.row({index: 1}).element.dispatchEvent(event);
      await table.waitUntilStable();

      expect(event.defaultPrevented).toBeTrue();
    });

    it('should show native context menu when text is selected (sci-table contextMenu configured)', async () => {
      // Synthetic contextmenu events don't register an active browser pointer.
      spyOn(Element.prototype, 'setPointerCapture').and.stub();

      const {fixture} = createSciTableComponent(sciTable<number>({
        datasource: signal([1, 2, 3]),
        columns: table => table.addNumberColumn(item => item),
        contextMenu: menu => menu.addMenuItem({
          label: 'Delete',
          cssClass: 'testee',
          // eslint-disable-next-line @typescript-eslint/no-empty-function
          onSelect: () => {
          },
        }),
        rowBindings: bindings => bindings.addPartBinding('row:selectable'),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      // Make content selectable.
      const styleSheet = new CSSStyleSheet();
      styleSheet.insertRule(`
        sci-table::part(row\\:selectable) {
          user-select: text;
        }
      `);
      document.adoptedStyleSheets.push(styleSheet);
      TestBed.inject(DestroyRef).onDestroy(() => Arrays.remove(document.adoptedStyleSheets, styleSheet));

      // Select some text.
      const cell = table.row({index: 1}).cells[0]!.element;
      const selection = cell.ownerDocument.getSelection()!;
      const range = cell.ownerDocument.createRange();
      range.selectNodeContents(cell);
      selection.removeAllRanges();
      selection.addRange(range);

      expect(selection.toString().trim()).toBe('2');

      const event = new PointerEvent('contextmenu', {button: 2, buttons: 0, bubbles: true, cancelable: true});
      table.row({index: 1}).element.dispatchEvent(event);
      await table.waitUntilStable();

      expect(event.defaultPrevented).toBeFalse();
    });

    it('should show native context menu when text is selected (sci-table contextMenu not configured)', async () => {
      // Synthetic contextmenu events don't register an active browser pointer.
      spyOn(Element.prototype, 'setPointerCapture').and.stub();

      const {fixture} = createSciTableComponent(sciTable<number>({
        datasource: signal([1, 2, 3]),
        columns: table => table.addNumberColumn(item => item),
        rowBindings: bindings => bindings.addPartBinding('row:selectable'),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      // Make content selectable.
      const styleSheet = new CSSStyleSheet();
      styleSheet.insertRule(`
        sci-table::part(row\\:selectable) {
          user-select: text;
        }
      `);
      document.adoptedStyleSheets.push(styleSheet);
      TestBed.inject(DestroyRef).onDestroy(() => Arrays.remove(document.adoptedStyleSheets, styleSheet));

      // Select some text.
      const cell = table.row({index: 1}).cells[0]!.element;
      const selection = cell.ownerDocument.getSelection()!;
      const range = cell.ownerDocument.createRange();
      range.selectNodeContents(cell);
      selection.removeAllRanges();
      selection.addRange(range);

      expect(selection.toString().trim()).toBe('2');

      const event = new PointerEvent('contextmenu', {button: 2, buttons: 0, bubbles: true, cancelable: true});
      table.row({index: 1}).element.dispatchEvent(event);
      await table.waitUntilStable();

      expect(event.defaultPrevented).toBeFalse();
    });

    it('should preserve the selection when right-clicking a selected row', async () => {
      // Synthetic contextmenu events don't register an active browser pointer.
      spyOn(Element.prototype, 'setPointerCapture').and.stub();

      const onSelect = jasmine.createSpy<(items: number[]) => void>();
      const {fixture, model} = createSciTableComponent(sciTable<number>({
        datasource: signal([1, 2, 3]),
        columns: table => table.addNumberColumn(item => item),
        contextMenu: (menu, selectedItems) => menu.addMenuItem({
          label: 'Delete',
          cssClass: 'testee',
          onSelect: () => onSelect(selectedItems),
        }),
        injector: TestBed.inject(Injector),
      }));
      const table = new TablePO(fixture);
      await table.waitUntilStable();

      model.select([1, 2]);
      await table.waitUntilStable();
      expect(table.rows.map(row => row.isSelected())).toEqual([true, true, false]);

      table.row({index: 0}).element.dispatchEvent(new PointerEvent('contextmenu', {button: 2, buttons: 0, bubbles: true}));

      const menu = document.querySelector<HTMLElement>('sci-menu');
      expect(model.selectedItems()).toEqual([1, 2]);
      expect(model.activeItem()).toBe(1);
      expect(table.rows.map(row => row.isSelected())).toEqual([true, true, false]);

      menu!.querySelector<HTMLButtonElement>('button.testee')!.click();
      expect(onSelect).toHaveBeenCalledOnceWith([1, 2]);
    });

    it('should replace the selection when right-clicking an unselected row', async () => {
      // Synthetic contextmenu events don't register an active browser pointer.
      spyOn(Element.prototype, 'setPointerCapture').and.stub();

      const onSelect = jasmine.createSpy<(selection: number[], activeItem: number | undefined) => void>();
      const {fixture, model} = createSciTableComponent(sciTable<number>({
        datasource: signal([1, 2, 3]),
        columns: table => table.addNumberColumn(item => item),
        contextMenu: (menu, selection, activeItem) => menu.addMenuItem({
          label: 'Delete',
          cssClass: 'testee',
          onSelect: () => onSelect(selection, activeItem),
        }),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      model.select([1, 2]);
      await table.waitUntilStable();
      table.row({index: 2}).element.dispatchEvent(new PointerEvent('contextmenu', {button: 2, bubbles: true}));
      await table.waitUntilStable();

      const menu = document.querySelector<HTMLElement>('sci-menu');
      expect(table.rows.map(row => row.isSelected())).toEqual([false, false, true]);
      menu!.querySelector<HTMLButtonElement>('button.testee')!.click();
      expect(onSelect).toHaveBeenCalledOnceWith([3], 3);
    });

    it('should clear selection when opening from body', async () => {
      // Synthetic contextmenu events don't register an active browser pointer.
      spyOn(Element.prototype, 'setPointerCapture').and.stub();

      const onSelect = jasmine.createSpy<(items: number[]) => void>();
      const {fixture, model} = createSciTableComponent(sciTable<number>({
        datasource: signal([1, 2, 3]),
        columns: table => table.addNumberColumn(item => item),
        contextMenu: (menu, selectedItems) => menu.addMenuItem({
          label: 'Delete',
          cssClass: 'testee',
          onSelect: () => onSelect(selectedItems),
        }),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      model.select([1, 2]);
      await table.waitUntilStable();
      table.element.querySelector('sci-table-body')!.dispatchEvent(new PointerEvent('contextmenu', {button: 2, buttons: 0, bubbles: true}));
      await table.waitUntilStable();

      const menu = document.querySelector<HTMLElement>('sci-menu');
      menu!.querySelector<HTMLButtonElement>('button.testee')!.click();
      expect(table.rows.map(row => row.isSelected())).toEqual([false, false, false]);
      expect(onSelect).toHaveBeenCalledOnceWith([]);
    });

    it('should invoke accelerators with the current selection without opening the menu', async () => {
      const onSelect = jasmine.createSpy<(items: number[]) => void>();
      const {fixture, model} = createSciTableComponent(sciTable<number>({
        datasource: signal([1, 2, 3]),
        columns: table => table.addNumberColumn(item => item),
        contextMenu: (menu, selectedItems) => menu.addMenuItem({
          label: 'Delete',
          accelerator: {key: 'Delete'},
          onSelect: () => onSelect(selectedItems),
        }),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();
      model.select([1, 2]);
      await table.waitUntilStable();

      // Move the active row outside the selection without changing the selection.
      table.body.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowDown', ctrlKey: true}));
      await table.waitUntilStable();

      table.body.dispatchEvent(new KeyboardEvent('keydown', {key: 'Delete'}));
      expect(table.rows.map(row => row.isSelected())).toEqual([true, true, false]);
      expect(onSelect).toHaveBeenCalledOnceWith([1, 2]);
      expect(document.querySelector('sci-menu')).toBeNull();
    });

    it('should use the current selection when opening from column splitter', async () => {
      // Synthetic contextmenu events don't register an active browser pointer.
      spyOn(Element.prototype, 'setPointerCapture').and.stub();

      const onSelect = jasmine.createSpy<(items: number[]) => void>();
      const {fixture, model} = createSciTableComponent(sciTable<number>({
        datasource: signal([1, 2, 3]),
        columns: table => table.addNumberColumn(item => item).addNumberColumn(item => item),
        contextMenu: (menu, selectedItems) => menu.addMenuItem({
          label: 'Delete',
          cssClass: 'testee',
          onSelect: () => onSelect(selectedItems),
        }),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();
      model.select([1, 2]);
      await table.waitUntilStable();

      table.element.querySelector('sci-splitter')!.dispatchEvent(new PointerEvent('contextmenu', {button: 2, buttons: 0, bubbles: true}));

      const menu = document.querySelector<HTMLElement>('sci-menu');

      menu!.querySelector<HTMLButtonElement>('button.testee')!.click();
      expect(table.rows.map(row => row.isSelected())).toEqual([true, true, false]);
      expect(onSelect).toHaveBeenCalledOnceWith([1, 2]);
    });
  });

  describe('Row Bindings', () => {

    it('should call row binding function in a reactive context', async () => {
      const data = signal([undefined]);
      const flag = signal(true);

      const {fixture} = createSciTableComponent(sciTable({
        datasource: data,
        rowBindings: bindings => {
          if (flag()) {
            bindings.addAttributeBinding('data-attribute', 'value');
          }
        },
        columns: table => table.addNumberColumn(item => item),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      expect(table.row({nth: 0}).element.getAttribute('data-attribute')).toEqual('value');

      flag.set(false);
      await table.waitUntilStable();
      expect(table.row({nth: 0}).element.getAttribute('data-attribute')).toBeNull();

      flag.set(true);
      await table.waitUntilStable();
      expect(table.row({nth: 0}).element.getAttribute('data-attribute')).toEqual('value');
    });

    it('should pass index to row binding function', async () => {
      const data = signal(generateData(100, i => `Row ${i}`));

      const {fixture} = createSciTableComponent(sciTable({
        datasource: data,
        filterable: true,
        rowBindings: (bindings, _item, index) => bindings
          .addAttributeBinding('data-spec-index', index)
          .addPartBinding(`row:spec-index-${index}`)
          .addClassBinding(`spec-index-${index}`),
        columns: table => table.addStringColumn(item => item),
        injector: TestBed.inject(Injector),
      }), {
        height: '300px',
        designTokens: {'--sci-table-row-height': '30px'},
      });

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      expect(table.row({nth: 0}).element.getAttribute('data-spec-index')).toEqual('0');
      expect(table.row({nth: 0}).element).toHaveClass('spec-index-0');
      expect(table.row({nth: 0}).cells[0]!.element.getAttribute('part')).toContain('row:spec-index-0');

      expect(table.row({nth: 1}).element.getAttribute('data-spec-index')).toEqual('1');
      expect(table.row({nth: 1}).element).toHaveClass('spec-index-1');
      expect(table.row({nth: 1}).cells[0]!.element.getAttribute('part')).toContain('row:spec-index-1');

      // Scroll down to load another page.
      await table.scrollY({y: 50 * 30});

      // Expect index to be in ascending order without gaps.
      const rowIndex = table.rows.findIndex(row => row.cells[0]!.value === 'Row 50');

      expect(table.row({nth: rowIndex}).element.getAttribute('data-spec-index')).toEqual('50');
      expect(table.row({nth: rowIndex}).element).toHaveClass('spec-index-50');
      expect(table.row({nth: rowIndex}).cells[0]!.element.getAttribute('part')).toContain('row:spec-index-50');

      expect(table.row({nth: rowIndex + 1}).element.getAttribute('data-spec-index')).toEqual('51');
      expect(table.row({nth: rowIndex + 1}).element).toHaveClass('spec-index-51');
      expect(table.row({nth: rowIndex + 1}).cells[0]!.element.getAttribute('part')).toContain('row:spec-index-51');

      // Filter table.
      await table.column({index: 0})?.filter('1');

      // Expect index to start at 0 in ascending order without gaps.
      expect(table.row({nth: 0}).element.getAttribute('data-spec-index')).toEqual('0');
      expect(table.row({nth: 0}).element).toHaveClass('spec-index-0');
      expect(table.row({nth: 0}).cells[0]!.element.getAttribute('part')).toContain('row:spec-index-0');

      expect(table.row({nth: 1}).element.getAttribute('data-spec-index')).toEqual('1');
      expect(table.row({nth: 1}).element).toHaveClass('spec-index-1');
      expect(table.row({nth: 1}).cells[0]!.element.getAttribute('part')).toContain('row:spec-index-1');

      expect(table.row({nth: 2}).element.getAttribute('data-spec-index')).toEqual('2');
      expect(table.row({nth: 2}).element).toHaveClass('spec-index-2');
      expect(table.row({nth: 2}).cells[0]!.element.getAttribute('part')).toContain('row:spec-index-2');

      expect(table.row({nth: 3}).element.getAttribute('data-spec-index')).toEqual('3');
      expect(table.row({nth: 3}).element).toHaveClass('spec-index-3');
      expect(table.row({nth: 3}).cells[0]!.element.getAttribute('part')).toContain('row:spec-index-3');
    });

    it('should bind attribute to row', async () => {
      const data = signal([{id: 1}, {id: 2}, {id: 3}]);

      const {fixture} = createSciTableComponent<{id: number}>(sciTable({
        datasource: data,
        rowBindings: (bindings, item) => bindings.addAttributeBinding('data-spec-id', item.id),
        columns: table => table.addNumberColumn(item => item.id),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      expect(table.row({nth: 0}).element.getAttribute('data-spec-id')).toEqual('1');
      expect(table.row({nth: 1}).element.getAttribute('data-spec-id')).toEqual('2');
      expect(table.row({nth: 2}).element.getAttribute('data-spec-id')).toEqual('3');
    });

    it('should bind class to row', async () => {
      const data = signal([{id: 1}, {id: 2}, {id: 3}]);

      const {fixture} = createSciTableComponent<{id: number}>(sciTable({
        datasource: data,
        rowBindings: (bindings, item) => bindings.addClassBinding(`spec-${item.id}`),
        columns: table => table.addNumberColumn(item => item.id),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      expect(table.row({nth: 0}).element).toHaveClass('spec-1');
      expect(table.row({nth: 1}).element).toHaveClass('spec-2');
      expect(table.row({nth: 2}).element).toHaveClass('spec-3');
    });

    it('should bind icon to row', async () => {
      const data = signal([{id: 1}, {id: 2}, {id: 3}]);

      const {fixture} = createSciTableComponent<{id: number}>(sciTable({
        datasource: data,
        rowBindings: (bindings, item, index) => {
          switch (index) {
            case 0:
              bindings.addIconBinding(`icon-${item.id}`);
              break;
            case 2:
              bindings.addIconBinding(`icon-${item.id}-a`);
              bindings.addIconBinding(`icon-${item.id}-b`);
              break;
          }
        },
        columns: table => table.addNumberColumn(item => item.id),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      expect(table.row({nth: 0}).icon()).toEqual(['icon-1']);
      expect(table.row({nth: 1}).icon()).toEqual([]);
      expect(table.row({nth: 2}).icon()).toEqual(['icon-3-a', 'icon-3-b']);
    });

    it('should bind part-attribute to cell', async () => {
      const data = signal([{id: 1}, {id: 2}, {id: 3}]);

      const {fixture} = createSciTableComponent<{id: number}>(sciTable({
        datasource: data,
        rowBindings: (bindings, item) => bindings.addPartBinding(`row:${item.id}`),
        columns: table => table.addNumberColumn(item => item.id),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      expect(table.row({nth: 0}).cells[0]!.element.getAttribute('part')).toContain('row:1');
      expect(table.row({nth: 1}).cells[0]!.element.getAttribute('part')).toContain('row:2');
      expect(table.row({nth: 2}).cells[0]!.element.getAttribute('part')).toContain('row:3');
    });

    it('should style rows based on row state (selected/unselected, active/inactive)', async () => {
      const data = signal(['1', '2', '3']);
      const {fixture} = createSciTableComponent(sciTable({
        datasource: data,
        columns: table => table.addStringColumn({name: 'column:column-name', value: item => item}),
        rowBindings: bindings => bindings.addPartBinding('row:row-binding'),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      // Expect state of row 1.
      expect(table.row({nth: 0}).cells[0]!.element.getAttribute('part')).not.toContain('row:selected');
      expect(table.row({nth: 0}).cells[0]!.element.getAttribute('part')).not.toContain('row:active');
      expect(table.row({nth: 0}).cells[0]!.element.getAttribute('part')).toContain('row:not:selected');
      expect(table.row({nth: 0}).cells[0]!.element.getAttribute('part')).toContain('row:not:active');
      expect(table.row({nth: 0}).cells[0]!.element.getAttribute('part')).toContain('row:row-binding');
      expect(table.row({nth: 0}).cells[0]!.element.getAttribute('part')).toContain('column:column-name');
      expect(table.row({nth: 0}).cells[0]!.element.getAttribute('part')).toContain('column:string');

      // Expect state of row 2.
      expect(table.row({nth: 1}).cells[0]!.element.getAttribute('part')).not.toContain('row:selected');
      expect(table.row({nth: 1}).cells[0]!.element.getAttribute('part')).not.toContain('row:active');
      expect(table.row({nth: 1}).cells[0]!.element.getAttribute('part')).toContain('row:not:selected');
      expect(table.row({nth: 1}).cells[0]!.element.getAttribute('part')).toContain('row:not:active');
      expect(table.row({nth: 1}).cells[0]!.element.getAttribute('part')).toContain('row:row-binding');
      expect(table.row({nth: 1}).cells[0]!.element.getAttribute('part')).toContain('column:column-name');
      expect(table.row({nth: 1}).cells[0]!.element.getAttribute('part')).toContain('column:string');

      // Expect state of row 3.
      expect(table.row({nth: 2}).cells[0]!.element.getAttribute('part')).not.toContain('row:selected');
      expect(table.row({nth: 2}).cells[0]!.element.getAttribute('part')).not.toContain('row:active');
      expect(table.row({nth: 2}).cells[0]!.element.getAttribute('part')).toContain('row:not:selected');
      expect(table.row({nth: 2}).cells[0]!.element.getAttribute('part')).toContain('row:not:active');
      expect(table.row({nth: 2}).cells[0]!.element.getAttribute('part')).toContain('row:row-binding');
      expect(table.row({nth: 2}).cells[0]!.element.getAttribute('part')).toContain('column:column-name');
      expect(table.row({nth: 2}).cells[0]!.element.getAttribute('part')).toContain('column:string');

      // Select row 2.
      table.row({nth: 1}).select();
      await table.waitUntilStable();
      expect(table.row({nth: 1}).isSelected()).toBeTrue();
      expect(table.row({nth: 1}).isActive()).toBeTrue();

      // Expect state of row 1.
      expect(table.row({nth: 0}).cells[0]!.element.getAttribute('part')).not.toContain('row:selected');
      expect(table.row({nth: 0}).cells[0]!.element.getAttribute('part')).not.toContain('row:active');
      expect(table.row({nth: 0}).cells[0]!.element.getAttribute('part')).toContain('row:not:selected');
      expect(table.row({nth: 0}).cells[0]!.element.getAttribute('part')).toContain('row:not:active');
      expect(table.row({nth: 0}).cells[0]!.element.getAttribute('part')).toContain('row:row-binding');
      expect(table.row({nth: 0}).cells[0]!.element.getAttribute('part')).toContain('column:column-name');
      expect(table.row({nth: 0}).cells[0]!.element.getAttribute('part')).toContain('column:string');

      // Expect state of row 2 (selected, active).
      expect(table.row({nth: 1}).cells[0]!.element.getAttribute('part')).toContain('row:selected');
      expect(table.row({nth: 1}).cells[0]!.element.getAttribute('part')).toContain('row:active');
      expect(table.row({nth: 1}).cells[0]!.element.getAttribute('part')).not.toContain('row:not:selected');
      expect(table.row({nth: 1}).cells[0]!.element.getAttribute('part')).not.toContain('row:not:active');
      expect(table.row({nth: 1}).cells[0]!.element.getAttribute('part')).toContain('row:row-binding');
      expect(table.row({nth: 1}).cells[0]!.element.getAttribute('part')).toContain('column:column-name');
      expect(table.row({nth: 1}).cells[0]!.element.getAttribute('part')).toContain('column:string');

      // Expect state of row 3.
      expect(table.row({nth: 2}).cells[0]!.element.getAttribute('part')).not.toContain('row:selected');
      expect(table.row({nth: 2}).cells[0]!.element.getAttribute('part')).not.toContain('row:active');
      expect(table.row({nth: 2}).cells[0]!.element.getAttribute('part')).toContain('row:not:selected');
      expect(table.row({nth: 2}).cells[0]!.element.getAttribute('part')).toContain('row:not:active');
      expect(table.row({nth: 2}).cells[0]!.element.getAttribute('part')).toContain('row:row-binding');
      expect(table.row({nth: 2}).cells[0]!.element.getAttribute('part')).toContain('column:column-name');
      expect(table.row({nth: 2}).cells[0]!.element.getAttribute('part')).toContain('column:string');

      // Activate row 3.
      table.body.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowDown', ctrlKey: true}));
      await table.waitUntilStable();
      expect(table.row({nth: 1}).isSelected()).toBeTrue();
      expect(table.row({nth: 1}).isActive()).toBeFalse();
      expect(table.row({nth: 2}).isSelected()).toBeFalse();
      expect(table.row({nth: 2}).isActive()).toBeTrue();

      // Expect state of row 1.
      expect(table.row({nth: 0}).cells[0]!.element.getAttribute('part')).not.toContain('row:selected');
      expect(table.row({nth: 0}).cells[0]!.element.getAttribute('part')).not.toContain('row:active');
      expect(table.row({nth: 0}).cells[0]!.element.getAttribute('part')).toContain('row:not:selected');
      expect(table.row({nth: 0}).cells[0]!.element.getAttribute('part')).toContain('row:not:active');
      expect(table.row({nth: 0}).cells[0]!.element.getAttribute('part')).toContain('row:row-binding');
      expect(table.row({nth: 0}).cells[0]!.element.getAttribute('part')).toContain('column:column-name');
      expect(table.row({nth: 0}).cells[0]!.element.getAttribute('part')).toContain('column:string');

      // Expect state of row 2 (selected).
      expect(table.row({nth: 1}).cells[0]!.element.getAttribute('part')).toContain('row:selected');
      expect(table.row({nth: 1}).cells[0]!.element.getAttribute('part')).not.toContain('row:active');
      expect(table.row({nth: 1}).cells[0]!.element.getAttribute('part')).not.toContain('row:not:selected');
      expect(table.row({nth: 1}).cells[0]!.element.getAttribute('part')).toContain('row:not:active');
      expect(table.row({nth: 1}).cells[0]!.element.getAttribute('part')).toContain('row:row-binding');
      expect(table.row({nth: 1}).cells[0]!.element.getAttribute('part')).toContain('column:column-name');
      expect(table.row({nth: 1}).cells[0]!.element.getAttribute('part')).toContain('column:string');

      // Expect state of row 3 (active).
      expect(table.row({nth: 2}).cells[0]!.element.getAttribute('part')).not.toContain('row:selected');
      expect(table.row({nth: 2}).cells[0]!.element.getAttribute('part')).toContain('row:active');
      expect(table.row({nth: 2}).cells[0]!.element.getAttribute('part')).toContain('row:not:selected');
      expect(table.row({nth: 2}).cells[0]!.element.getAttribute('part')).not.toContain('row:not:active');
      expect(table.row({nth: 2}).cells[0]!.element.getAttribute('part')).toContain('row:row-binding');
      expect(table.row({nth: 2}).cells[0]!.element.getAttribute('part')).toContain('column:column-name');
      expect(table.row({nth: 2}).cells[0]!.element.getAttribute('part')).toContain('column:string');
    });

    it('should apply row bindings registered in injector hierarchy', async () => {
      const injector1 = Injector.create({
        parent: TestBed.inject(Injector),
        providers: [
          provideTableRowBinding(row => row.addAttributeBinding('data-attribute-1', 'value-1')),
        ],
      });
      const injector2 = Injector.create({
        parent: injector1,
        providers: [
          provideTableRowBinding(row => row.addAttributeBinding('data-attribute-2', 'value-2')),
        ],
      });
      const injector3 = Injector.create({
        parent: injector2,
        providers: [
          provideTableRowBinding(row => row.addAttributeBinding('data-attribute-3', 'value-3')),
        ],
      });

      const data = signal([1]);

      const {fixture} = createSciTableComponent(sciTable({
        datasource: data,
        rowBindings: row => row.addAttributeBinding('data-attribute-4', 'value-4'),
        columns: table => table.addNumberColumn(item => item),
        injector: injector3,
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      expect(table.row({nth: 0}).element.getAttribute('data-attribute-1')).toEqual('value-1');
      expect(table.row({nth: 0}).element.getAttribute('data-attribute-2')).toEqual('value-2');
      expect(table.row({nth: 0}).element.getAttribute('data-attribute-3')).toEqual('value-3');
      expect(table.row({nth: 0}).element.getAttribute('data-attribute-4')).toEqual('value-4');
    });
  });

  describe('Column Bindings', () => {

    it('should style column based on the column name', async () => {
      const data = signal([{string: 'abc'}]);
      const {fixture} = createSciTableComponent(sciTable({
        datasource: data,
        columns: table => table
          .addStringColumn({
            name: 'column:column-name',
            value: item => item.string,
          }),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      expect(table.row({nth: 0}).cells[0]!.element.getAttribute('part')).toContain('column:column-name');
    });

    it('should style column based on the column data type', async () => {
      const template = TestBed.createComponent(CustomColumnTemplateProviderComponent).componentInstance.template();

      const data = signal([{string: 'abc', number: 123, boolean: true, date: '2026-10-06', enumValue: '1', iconValue: '1'}]);
      const {fixture} = createSciTableComponent(sciTable({
        datasource: data,
        columns: table => table
          .addStringColumn(item => item.string)
          .addNumberColumn(item => item.number)
          .addBooleanColumn(item => item.boolean)
          .addDateColumn(item => item.date)
          .addEnumColumn({
            value: item => item.enumValue,
            values: [{value: '1', label: 'Entry'}],
          })
          .addIconColumn({
            value: item => item.iconValue,
            values: [{value: '1', icon: 'info', label: 'Info'}],
          })
          .addComponentColumn({component: item => ({component: CustomColumnComponent, bindings: [inputBinding('value', () => item)]})})
          .addTemplateColumn({template: () => ({template})}),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      expect(table.row({nth: 0}).cells[0]!.element.getAttribute('part')).toContain('column:string');
      expect(table.row({nth: 0}).cells[1]!.element.getAttribute('part')).toContain('column:number');
      expect(table.row({nth: 0}).cells[2]!.element.getAttribute('part')).toContain('column:boolean');
      expect(table.row({nth: 0}).cells[3]!.element.getAttribute('part')).toContain('column:date');
      expect(table.row({nth: 0}).cells[4]!.element.getAttribute('part')).toContain('column:enum');
      expect(table.row({nth: 0}).cells[5]!.element.getAttribute('part')).toContain('column:icon');
      expect(table.row({nth: 0}).cells[6]!.element.getAttribute('part')).toContain('column:component');
      expect(table.row({nth: 0}).cells[7]!.element.getAttribute('part')).toContain('column:template');
    });
  });

  describe('Selection', () => {

    it('should remove selected items no longer available in the datasource', async () => {
      const ids = signal([1, 2, 3]);
      const {fixture, model} = createSciTableComponent(sciTable({
        datasource: ids,
        columns: table => table.addNumberColumn(item => item),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      model.select([1, 2]);
      await table.waitUntilStable();
      expect(model.selectedItems()).toEqual([1, 2]);

      ids.set([2, 3]);
      await table.waitUntilStable();
      expect(model.selectedItems()).toEqual([2]);
      expect(table.rows.map(row => row.isSelected())).toEqual([true, false]);
    });

    it('should clear the active item when no longer available in the datasource', async () => {
      const ids = signal([1, 2, 3]);
      const {fixture, model} = createSciTableComponent(sciTable({
        datasource: ids,
        columns: table => table.addNumberColumn(item => item),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      table.row({index: 1}).select();
      await table.waitUntilStable();
      expect(model.activeItem()).toEqual(2);

      ids.set([1, 3]);
      await table.waitUntilStable();
      expect(model.activeItem()).toBeUndefined();
      expect(table.rows.map(row => row.isActive())).toEqual([false, false]);
    });

    it('should select item', async () => {
      const data = generateData(100, i => i);
      const {fixture, model} = createSciTableComponent(sciTable({
        datasource: signal<number[]>(data),
        columns: table => table.addNumberColumn(item => item),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      model.select(55);
      await table.waitUntilStable();

      expect(table.row({index: 55}).isSelected()).toBeTrue();
      expect(table.row({index: 55}).isActive()).toBeTrue();
    });

    it('should select multiple items', async () => {
      const data = generateData(100, i => i);
      const {fixture, model} = createSciTableComponent(sciTable({
        datasource: signal<number[]>(data),
        columns: table => table.addNumberColumn(item => item),
        injector: TestBed.inject(Injector),
        bufferSize: 100,
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      model.select([11, 33, 64, 65, 66]);
      await table.waitUntilStable();

      expect(model.selectedItems().length).toBe(5);
      expect(model.selectedItems()).toEqual(jasmine.arrayContaining([11, 33, 64, 65, 66]));

      expect(table.row({index: 11}).isSelected()).toBeTrue();
      expect(table.row({index: 33}).isSelected()).toBeTrue();
      expect(table.row({index: 64}).isSelected()).toBeTrue();
      expect(table.row({index: 65}).isSelected()).toBeTrue();
      expect(table.row({index: 66}).isSelected()).toBeTrue();
      expect(table.row({index: 66}).isActive()).toBeTrue(); // last item should be active.
    });

    it('should clear selection on body click', async () => {
      const data = generateData(10, i => i);
      const {fixture, model} = createSciTableComponent(sciTable({
        datasource: signal<number[]>(data),
        columns: table => table.addNumberColumn(item => item),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      model.select([1, 2, 3]);
      await table.waitUntilStable();

      table.body.click();
      expect(model.selectedItems().length).toBe(0);
    });

    it('should select unknown item', async () => {
      const {fixture, model} = createSciTableComponent(sciTable({
        datasource: signal<number[]>([1, 2, 3]),
        columns: table => table.addNumberColumn(item => item),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      // Select known item.
      model.select([1]);
      await table.waitUntilStable();
      expect(model.selectedItems()).toEqual([1]);

      // Select unknown item.
      model.select(99);
      await table.waitUntilStable();
      expect(model.selectedItems()).toEqual([99]);
    });

    it('should select filtered out item', async () => {
      const {fixture, model} = createSciTableComponent(sciTable({
        datasource: signal<number[]>([1, 2, 3]),
        columns: table => table.addNumberColumn({
          name: 'column:number',
          value: item => item,
        }),
        filterable: true,
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      await table.column({name: 'column:number'})?.filter(1);

      // Select filtered out item.
      model.select([3]);
      await table.waitUntilStable();
      expect(model.selectedItems()).toEqual([3]);

      // Row should be selected when it's back in the filter.
      await table.column({name: 'column:number'})?.filter(null);
      expect(table.row({index: 2}).isSelected()).toBeTrue();
    });

    it('should set empty selection with disabled selection', async () => {
      const {fixture, model} = createSciTableComponent(sciTable<number>({
        datasource: signal([1, 2, 3]),
        columns: table => table.addNumberColumn(value => value),
        selectable: false,
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      model.select([1]);
      expect(model.selectedItems()).toEqual([]);

      model.select([]);
      expect(model.selectedItems()).toEqual([]);
    });

    it('should set empty selection with single selection', async () => {
      const {fixture, model} = createSciTableComponent(sciTable<number>({
        datasource: signal([1, 2, 3]),
        columns: table => table.addNumberColumn(value => value),
        selectable: 'single',
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      model.select([1]);
      expect(model.selectedItems()).toEqual([1]);

      model.select([]);
      expect(model.selectedItems()).toEqual([]);
    });

    it('should set empty selection with multi selection', async () => {
      const {fixture, model} = createSciTableComponent(sciTable<number>({
        datasource: signal([1, 2, 3]),
        columns: table => table.addNumberColumn(value => value),
        selectable: 'multi',
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      model.select([1, 2]);
      expect(model.selectedItems()).toEqual([1, 2]);

      model.select([]);
      expect(model.selectedItems()).toEqual([]);
    });

    it('should not select elements with disabled selection', async () => {
      const items: Record<string, string[]> = {
        ['1']: ['1.1', '1.2'],
        ['2']: ['2.1'],
        ['3']: [],
      };
      const {fixture, model} = createSciTableComponent(sciTable({
        datasource: provideTableDatasource(signal<string[]>(Object.keys(items)), item => items[item] ?? []),
        columns: table => table.addStringColumn({
          name: 'column:number',
          value: item => item,
        }),
        selectable: false,
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      model.select(['1.1']);
      await table.waitUntilStable();
      expect(model.selectedItems()).toEqual([]);
      expect(table.rows.length).toBe(5);
      expect(table.rows.at(0)!.isExpanded()).toEqual(true);
      expect(table.rows.at(1)!.isActive()).toEqual(true);
    });

    it('should select last element with single selection', async () => {
      const items: Record<string, string[]> = {
        ['1']: ['1.1', '1.2'],
        ['2']: ['2.1'],
        ['3']: [],
        ['4']: ['4.1'],
      };
      const {fixture, model} = createSciTableComponent(sciTable({
        datasource: provideTableDatasource(signal<string[]>(Object.keys(items)), item => items[item] ?? []),
        columns: table => table.addStringColumn({
          name: 'column:number',
          value: item => item,
        }),
        selectable: 'single',
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      model.select(['1.1', '2.1', '4.1']);
      await table.waitUntilStable();
      expect(model.selectedItems()).toEqual(['4.1']);
      expect(table.rows.length).toBe(5);
      expect(table.rows.at(3)!.isExpanded()).toEqual(true);
      expect(table.rows.at(4)!.isActive()).toEqual(true);
    });

    it('should activate last element with multi selection', async () => {
      const items: Record<string, string[]> = {
        ['1']: ['1.1', '1.2'],
        ['2']: ['2.1'],
        ['3']: [],
        ['4']: ['4.1'],
      };
      const {fixture, model} = createSciTableComponent(sciTable({
        datasource: provideTableDatasource(signal<string[]>(Object.keys(items)), item => items[item] ?? []),
        columns: table => table.addStringColumn({
          name: 'column:number',
          value: item => item,
        }),
        injector: TestBed.inject(Injector),
      }));

      const table = new TablePO(fixture);
      await table.waitUntilStable();

      model.select(['1.1', '2.1', '4.1']);
      await table.waitUntilStable();
      expect(model.selectedItems()).toEqual(['1.1', '2.1', '4.1']);
      expect(table.rows.length).toBe(8);
      expect(table.rows.at(7)!.isActive()).toEqual(true);
    });
  });

  describe('Miscellaneous', () => {

    /**
     * Tests that the application becomes stable if using <sci-table>, i.e., that resources used by the table finish loading.
     */
    it('should become stable', async () => {
      const data = signal([1, 2, 3]);

      const {fixture} = createSciTableComponent(sciTable({
        datasource: data,
        columns: table => table.addNumberColumn(item => item),
        injector: TestBed.inject(Injector),
      }));
      await expectAsync(fixture.whenStable()).toBeResolved();
    });
  });
});

@Component({
  selector: 'spec-custom-column',
  template: `{{value()}}`,
})
class CustomColumnComponent {
  public readonly value = input.required<unknown>();
}

@Component({
  selector: 'spec-custom-column-template-provider',
  template: `
    <ng-template let-item let-context="context">
      {{item}} {{context}}
    </ng-template>
  `,
})
class CustomColumnTemplateProviderComponent {
  public readonly template = viewChild.required<TemplateRef<unknown>>(TemplateRef);
}

function provideNullTableStorage(): EnvironmentProviders {
  return provideComponentsStorage(class {
    public load(): null {
      return null;
    }

    public store(): void {
      // NOOP
    }
  });
}

/**
 * Generates an array of items using a factory function, either by count or for a given range.
 */
export function generateData<T>(countOrRange: number | {start: number/* inclusive */; end: number/* exclusive */}, factoryFn: (index: number) => T): T[] {
  if (typeof countOrRange === 'number') {
    return generateData({start: 0, end: countOrRange}, factoryFn);
  }
  else {
    return Array.from({length: countOrRange.end - countOrRange.start}, (_, index) => factoryFn(index + countOrRange.start));
  }
}

function deleteFromSet<T>(set: Set<T>, element: T): Set<T> {
  const copy = new Set<T>(set);
  copy.delete(element);
  return copy;
}
