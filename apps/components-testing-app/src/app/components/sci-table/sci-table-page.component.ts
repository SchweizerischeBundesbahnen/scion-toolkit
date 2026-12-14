/*
 * Copyright (c) 2018-2026 Swiss Federal Railways
 *
 * This program and the accompanying materials are made
 * available under the terms of the Eclipse Public License 2.0
 * which is available at https://www.eclipse.org/legal/epl-2.0/
 *
 *  SPDX-License-Identifier: EPL-2.0
 */
import {Component, computed, effect, inject, Injector, inputBinding, runInInjectionContext, Signal, signal, TemplateRef, untracked, viewChild, WritableSignal} from '@angular/core';
import {provideTableDatasource, provideTableRowBinding, SciTable, SciTableColumnDescriptor, SciTableColumnType, SciTableComponent, SciTreeTableNode, table, ɵprovideTableDatasource} from '@scion/components/table';
import {FormsModule} from '@angular/forms';
import {FieldTree, form, FormField, FormRoot, hidden, pattern, required} from '@angular/forms/signals';
import {SciTabbarComponent, SciTabDirective} from '@scion/components.internal/tabbar';
import {SCI_LOCALE, ɵcreateDestroyableInjector} from '@scion/components/common';
import {FieldValidationDirective} from '../field-validation.directive';
import {Product, ProductService, simulateError$} from './sci-table-page.data';
import {HttpClient} from '@angular/common/http';
import {mergeWith} from 'rxjs';
import {CustomColumnComponent} from './custom-column.component';
import {SciViewportComponent} from '@scion/components/viewport';
import {CustomInputColumnComponent} from './custom-input-column.component';
import {CustomButtonColumnComponent} from './custom-button-column.component';
import {DatePipe} from '@angular/common';
import {SciFilterFieldComponent} from '@scion/components.internal/filter-field';

@Component({
  selector: 'app-table-page',
  templateUrl: './sci-table-page.component.html',
  styleUrl: './sci-table-page.component.scss',
  imports: [
    SciTableComponent,
    FormsModule,
    FormField,
    SciTabDirective,
    SciTabbarComponent,
    FormRoot,
    FieldValidationDirective,
    CustomColumnComponent,
    SciViewportComponent,
    DatePipe,
    SciFilterFieldComponent,
  ],
  providers: [
    provideTableRowBinding((bindings, _item, index) => {
      // Add row index attribute to locate rows by dataset index.
      bindings.addAttributeBinding('data-row-index', index);
    }),
  ],
  host: {
    '[style.--table-height]': 'layoutForm.tableHeight().value() !== null ? `${layoutForm.tableHeight().value()}px` : null',
    '[style.--table-max-height]': 'layoutForm.tableMaxHeight().value() !== null ? `${layoutForm.tableMaxHeight().value()}px` : null',
    '[style.--table-width]': 'layoutForm.tableWidth().value() !== null ? `${layoutForm.tableWidth().value()}px` : null',
    '[style.--table-grow-to-breakpoint]': 'layoutForm.tableGrowToBreakpoint().value() ? `true` : null',
    '[style.--table-page-height]': 'layoutForm.pageHeight().value() !== null ? `${layoutForm.pageHeight().value()}px` : null',
    '[style.--sci-table-header-height]': 'settingsForm.headerHeight().value() !== null ? `${settingsForm.headerHeight().value()}px` : null',
    '[style.--sci-table-row-height]': 'settingsForm.rowHeight().value() !== null ? `${settingsForm.rowHeight().value()}px` : null',
    '[style.--sci-table-inset]': 'settingsForm.tableInset().value() !== null ? `${settingsForm.tableInset().value()}px` : null',
    '[style.--sci-table-gridline-color]': 'settingsForm.showGridlines().value() ? "var(--sci-color-border)" : null',
  },
})
export default class SciTablePageComponent {

  private readonly _injector = inject(Injector);
  private readonly _productService = inject(ProductService);
  private readonly _httpClient = inject(HttpClient);

  private readonly _customColumnTemplate = viewChild.required<TemplateRef<Product>>('custom_column_template');

  protected readonly settingsForm: FieldTree<SettingsForm> = this.createSettingsForm();
  protected readonly datasourceForm: FieldTree<DatasourceForm> = this.createDatasourceForm();
  protected readonly layoutForm: FieldTree<LayoutForm> = this.createLayoutForm();
  protected readonly columnForm: FieldTree<ColumnForm> = this.createColumnForm();
  protected readonly methodsForm: FieldTree<MethodsForm> = this.createMethodsForm();
  protected readonly columns = signal<ColumnForm[]>([]);

  protected readonly tables = this.computeTables();
  protected readonly rowCount = inject(ProductService).productCount;
  protected readonly locale = inject(SCI_LOCALE);
  protected readonly activeItemId = computed(() => this.tables()[0]?.activeItem());
  protected readonly selectedItems = computed(() => this.tables()[0]?.selectedItems());
  protected readonly selection = computed(() => this.tables()[0]?.selectedItems().sort((a, b) => a - b).join(' '));
  protected readonly now = new Date();

  constructor() {
    this.bindTableSettings();
  }

  private createTable(options: {datasource: 'array' | 'array-http' | 'loader' | 'loader-delayed' | 'loader-http'; showRowActions: boolean; showContextMenu: boolean; bufferSize: number; pageSize: number; hierarchical: boolean}): SciTable<number> {
    return table<Product, number>({
      datasource: (() => {
        if (options.datasource === 'array-http') {
          this._productService.enableHttpLoader();
        }

        switch (options.datasource) {
          case 'loader':
          case 'loader-delayed': {
            const requestOptions = {slowDatasource: options.datasource === 'loader-delayed', simulateError: this.datasourceForm.simulateError().value, paused: this.datasourceForm.paused().value};
            if (options.hierarchical) {
              return ɵprovideTableDatasource({
                getTreeTableNodes: query => this._productService.getTreeTableNodes$(query, columnDataTypes(this.columns()), requestOptions),
                getItems: ids => this._productService.getProductsById$(ids, requestOptions),
              });
            }
            return ɵprovideTableDatasource({
              getIds: query => this._productService.getProductsIds$(query, columnDataTypes(this.columns()), requestOptions),
              getItems: ids => this._productService.getProductsById$(ids, requestOptions),
            });
          }
          case 'loader-http':
            if (options.hierarchical) {
              return ɵprovideTableDatasource({
                getTreeTableNodes: query => this._httpClient.post<SciTreeTableNode<number>[]>('/sci-table/products/ids', query).pipe(mergeWith(simulateError$(this.datasourceForm.simulateError().value))),
                getItems: ids => this._httpClient.post<Product[]>('/sci-table/products', ids).pipe(mergeWith(simulateError$(this.datasourceForm.simulateError().value))),
              });
            }
            return ɵprovideTableDatasource({
              getIds: query => this._httpClient.post<number[]>('/sci-table/products/ids', query).pipe(mergeWith(simulateError$(this.datasourceForm.simulateError().value))),
              getItems: ids => this._httpClient.post<Product[]>('/sci-table/products', ids).pipe(mergeWith(simulateError$(this.datasourceForm.simulateError().value))),
            });
          default:
            if (options.hierarchical) {
              return provideTableDatasource(this._productService.rootProducts, product => this._productService.childrenByProduct().get(product.id) ?? []);
            }
            return this._productService.products;
        }
      })(),
      rowBindings: (bindings, product) => {
        if (this.settingsForm.customRowStyling().value()) {
          bindings.addPartBinding(product.id % 3 === 0 ? 'row:negative' : undefined);
        }

        if (this.settingsForm.showRowIcon().value()) {
          bindings.addIconBinding('inventory_2');
          bindings.addIconBinding('sell');
        }
      },
      rowActions: options.showRowActions ? (toolbar, product) => toolbar
        .addToolbarButton({icon: 'scion:edit', onSelect: () => console.log(`[SciTablePageComponent] Row action 'Edit': ${product.id}`), attributes: {id: `${product.id}`}})
        .addToolbarButton({icon: 'scion:delete', accelerator: {key: 'Delete'}, onSelect: () => console.log(`[SciTablePageComponent] Row action 'Delete': ${product.id}`)})
        .addToolbarButton({icon: 'scion:pin', onSelect: () => console.log(`[SciTablePageComponent] Row action 'Pin': ${product.id}`)})
        .addToolbarButton({icon: 'scion:search', onSelect: () => console.log(`[SciTablePageComponent] Row action 'Search': ${product.id}`)})
        .addToolbarMenu({icon: 'scion:more_vertical', visualMenuIndicator: false, cssClass: 'e2e-more'}, menu => menu
          .addMenuItem({
            label: 'Cut', icon: 'content_cut', accelerator: {ctrl: true, key: 'X'},
            onSelect: () => console.log(`[SciTablePageComponent] Row action 'Cut': ${product.id}`),
          })
          .addMenuItem({
            label: 'Copy', icon: 'content_copy', accelerator: {ctrl: true, key: 'C'},
            onSelect: () => console.log(`[SciTablePageComponent] Row action 'Copy': ${product.id}`),
          })
          .addMenuItem({
            label: 'Paste', icon: 'content_paste', accelerator: {ctrl: true, key: 'V'},
            onSelect: () => console.log(`[SciTablePageComponent] Row action 'Paste': ${product.id}`),
          }),
        ) : undefined,
      contextMenu: options.showContextMenu ? (menu, selection) => menu
          .addGroup(group => group
            .addMenuItem({
              label: 'Undo', icon: 'undo', accelerator: {ctrl: true, key: 'Z'},
              onSelect: () => console.log(`[SciTablePageComponent] Context menu action 'Undo': ${selection.join(' ')}`),
            })
            .addMenuItem({
              label: 'Redo', icon: 'redo', accelerator: {ctrl: true, key: 'Y'},
              onSelect: () => console.log(`[SciTablePageComponent] Context menu action 'Redo': ${selection.join(' ')}`),
            }),
          )
          .addGroup(group => group
            .addMenuItem({
              label: 'Cut', icon: 'content_cut', accelerator: {ctrl: true, key: 'X'},
              onSelect: () => console.log(`[SciTablePageComponent] Context menu action 'Cut': ${selection.join(' ')}`),
            })
            .addMenuItem({
              label: 'Copy', icon: 'content_copy', accelerator: {ctrl: true, key: 'C'},
              onSelect: () => console.log(`[SciTablePageComponent] Context menu action 'Copy': ${selection.join(' ')}`),
            })
            .addMenuItem({
              label: 'Paste', icon: 'content_paste', accelerator: {ctrl: true, key: 'V'},
              onSelect: () => console.log(`[SciTablePageComponent] Context menu action 'Paste': ${selection.join(' ')}`),
            }),
          )
          .addGroup(group => group
            .addMenuItem({
              label: 'Delete', icon: 'scion:bin', accelerator: {key: 'Delete'},
              onSelect: () => console.log(`[SciTablePageComponent] Context menu action 'Delete': ${selection.join(' ')}`),
            }),
          )
        : undefined,
      trackBy: product => product.id,
      bufferSize: options.bufferSize,
      pageSize: options.pageSize,
      columns: table => this.columns().forEach(columnForm => {
        if (!columnForm.visible()) {
          return;
        }

        const column: SciTableColumnDescriptor = {
          name: columnForm.name || undefined,
          header: columnForm.header.icon || columnForm.header.tooltip ? {
            icon: columnForm.header.icon || undefined,
            label: columnForm.header.label || undefined,
            tooltip: columnForm.header.tooltip || undefined,
          } : columnForm.header.label || columnForm.name || undefined,
          width: columnForm.width || undefined,
          minWidth: columnForm.minWidth ?? undefined,
          resizable: columnForm.resizable === '' ? undefined : columnForm.resizable === 'true',
        };

        switch (columnForm.type) {
          case 'string':
            table.addStringColumn({
              ...column,
              value: product => product.name,
            });
            break;
          case 'number':
            table.addNumberColumn({
              ...column,
              value: product => product.price,
              format: {
                style: columnForm.extras.numberColumn.style || undefined,
                useGrouping: columnForm.extras.numberColumn.useGrouping === '' ? undefined : columnForm.extras.numberColumn.useGrouping === 'true',
                minimumIntegerDigits: columnForm.extras.numberColumn.minimumIntegerDigits ?? undefined,
                minimumFractionDigits: columnForm.extras.numberColumn.minimumFractionDigits ?? undefined,
                maximumFractionDigits: columnForm.extras.numberColumn.maximumFractionDigits ?? undefined,
                currency: columnForm.extras.numberColumn.currency || undefined,
                unit: columnForm.extras.numberColumn.unit || undefined,
              },
              locale: columnForm.extras.numberColumn.locale || undefined,
            });
            break;
          case 'boolean':
            table.addBooleanColumn({
              ...column,
              value: product => product.inStock,
            });
            break;
          case 'date':
            table.addDateColumn({
              ...column,
              value: product => product.expirationDate,
              format: columnForm.extras.dateColumn.format || undefined,
              locale: columnForm.extras.dateColumn.locale || undefined,
              timezone: columnForm.extras.dateColumn.timezone || undefined,
            });
            break;
          case 'enum': {
            const extras = columnForm.extras.enumColumn;
            table.addEnumColumn({
              ...column,
              value: product => product.status,
              values: [
                {value: 'in-stock', icon: 'check_circle', label: 'In Stock'},
                {value: 'low-stock', icon: 'warning', label: 'Low Stock'},
                {value: 'out-of-stock', icon: 'cancel', label: 'Out of Stock'},
                {value: 'backorderable', icon: 'inventory_2', label: 'Backorderable'},
                {value: 'preorder', icon: 'edit_calendar', label: 'Pre-order'},
                {value: 'discontinued', icon: 'block', label: 'Discontinued'},
                {value: 'clearance', icon: 'sell', label: 'Clearance'},
              ].concat(extras.showAllProductStatusOptions ? [
                {value: 'coming-soon', icon: 'schedule', label: 'Coming Soon'},
                {value: 'on-sale', icon: 'local_offer', label: 'On Sale'},
              ] : []),
              format: extras.format.enabled ? {
                icon: extras.format.icon || undefined,
                label: extras.format.label || undefined,
                filter: {
                  icon: extras.format.filter.icon || undefined,
                },
              } : undefined,
              filterable: (() => {
                switch (extras.filterable) {
                  case 'false':
                    return false;
                  case '':
                    return undefined;
                  default:
                    return extras.filterable;
                }
              })(),
            });
            break;
          }
          case 'icon': {
            const extras = columnForm.extras.iconColumn;
            table.addIconColumn({
              ...column,
              value: product => product.status,
              values: [
                {value: 'in-stock', icon: 'check_circle', label: 'In Stock'},
                {value: 'low-stock', icon: 'warning', label: 'Low Stock'},
                {value: 'out-of-stock', icon: 'cancel', label: 'Out of Stock'},
                {value: 'backorderable', icon: 'inventory_2', label: 'Backorderable'},
                {value: 'preorder', icon: 'edit_calendar', label: 'Pre-order'},
                {value: 'discontinued', icon: 'block', label: 'Discontinued'},
                {value: 'clearance', icon: 'sell', label: 'Clearance'},
              ].concat(extras.showAllProductStatusOptions ? [
                {value: 'coming-soon', icon: 'schedule', label: 'Coming Soon'},
                {value: 'on-sale', icon: 'local_offer', label: 'On Sale'},
              ] : []),
              filterable: (() => {
                switch (extras.filterable) {
                  case 'false':
                    return false;
                  case '':
                    return undefined;
                  default:
                    return extras.filterable;
                }
              })(),
            });
            break;
          }
          case 'component':
            table.addComponentColumn({
              ...column,
              padding: columnForm.extras.componentColumn.padding,
              component: product => {
                switch (columnForm.extras.componentColumn.component) {
                  case 'component:custom-input-column':
                    return ({component: CustomInputColumnComponent});
                  case 'component:custom-button-column':
                    return ({component: CustomButtonColumnComponent});
                  default:
                  case 'component:custom-column':
                    return {
                      component: CustomColumnComponent,
                      bindings: [inputBinding('product', () => product)],
                    };
                }
              },
            });
            break;
          case 'template':
            table.addTemplateColumn({
              ...column,
              padding: columnForm.extras.templateColumn.padding,
              template: () => ({
                template: this._customColumnTemplate,
              }),
            });
            break;
        }
      }),
    });
  }

  private computeTables(): Signal<SciTable<number>[]> {
    const tables = signal<SciTable<number>[]>([]);

    effect(onCleanup => {
      const tableCount = this.settingsForm.tableCount().value();
      const datasource = this.datasourceForm.datasource().value();
      const showRowActions = this.settingsForm.showRowActions().value();
      const showContextMenu = this.settingsForm.showContextMenu().value();
      const bufferSize = this.datasourceForm.bufferSize().value();
      const pageSize = this.datasourceForm.pageSize().value();
      const hierarchical = this.settingsForm.hierarchical().value();

      untracked(() => {
        const injector = ɵcreateDestroyableInjector({parent: this._injector});
        onCleanup(() => injector.destroy());
        tables.set(Array.from(Array(tableCount), (_, i) => runInInjectionContext(injector, () => this.createTable({datasource, showRowActions, showContextMenu, bufferSize, pageSize, hierarchical}))));
      });
    });

    return tables;
  }

  private createColumnForm(): FieldTree<ColumnForm> {
    return form(signal<ColumnForm>(defaults()), column => {
      pattern(column.name, /column:.+/);
      required(column.name);
      required(column.type);
      required(column.extras.componentColumn.component);
      required(column.extras.numberColumn.currency);
      required(column.extras.numberColumn.unit);
      hidden(column.extras.componentColumn.component, {when: ({valueOf}) => valueOf(column.type) !== 'component'});
      hidden(column.extras.numberColumn.currency, {when: ({valueOf}) => valueOf(column.extras.numberColumn.style) !== 'currency'});
      hidden(column.extras.numberColumn.unit, {when: ({valueOf}) => valueOf(column.extras.numberColumn.style) !== 'unit'});
    }, {
      submission: {
        action: async form => {
          this.columns.update(columns => columns.concat({
            ...form().value(),
            visible: signal(true),
          }));
          this.columnForm().reset(defaults());
        },
      },
    });

    function defaults(): ColumnForm {
      return {
        name: 'column:',
        type: 'string',
        header: {
          label: '',
          tooltip: '',
          icon: '',
        },
        resizable: '',
        width: '',
        minWidth: null,
        visible: signal(true),
        extras: {
          numberColumn: {
            style: '',
            useGrouping: '',
            maximumFractionDigits: null,
            minimumFractionDigits: null,
            minimumIntegerDigits: null,
            currency: '',
            unit: '',
            locale: '',
          },
          dateColumn: {
            format: '',
            locale: '',
            timezone: '',
          },
          enumColumn: {
            format: {
              enabled: false,
              icon: false,
              label: false,
              filter: {
                icon: false,
              },
            },
            filterable: '',
            showAllProductStatusOptions: true,
          },
          iconColumn: {
            filterable: '',
            showAllProductStatusOptions: true,
          },
          componentColumn: {
            component: 'component:custom-column',
            padding: true,
          },
          templateColumn: {
            padding: true,
          },
        },
      };
    }
  }

  private createSettingsForm(): FieldTree<SettingsForm> {
    return form(signal<SettingsForm>({
      filterable: false,
      sortable: true,
      resizable: true,
      selectable: 'multi',
      showHeader: true,
      wrapHeader: false,
      showGridlines: false,
      showRowActions: true,
      showContextMenu: false,
      showRowIcon: false,
      showTableFilter: true,
      customRowStyling: false,
      hierarchical: false,
      headerHeight: 28,
      rowHeight: 28,
      tableInset: 0,
      tableCount: 1,
    }));
  }

  private createDatasourceForm(): FieldTree<DatasourceForm> {
    return form(signal<DatasourceForm>({
      datasource: 'array',
      bufferSize: 10,
      pageSize: 50,
      simulateError: false,
      paused: false,
    }));
  }

  private createMethodsForm(): FieldTree<MethodsForm> {
    return form(signal<MethodsForm>({
      selectId: '',
    }));
  }

  private createLayoutForm(): FieldTree<LayoutForm> {
    return form(signal<LayoutForm>({
      tableHeight: null,
      tableMaxHeight: null,
      tableWidth: null,
      tableGrowToBreakpoint: false,
      pageHeight: null,
    }));
  }

  private bindTableSettings(): void {
    effect(() => {
      this.tables().forEach(table => {
        table.showHeader.set(this.settingsForm.showHeader().value());
        table.wrapHeader.set(this.settingsForm.wrapHeader().value());
        table.sortable.set(this.settingsForm.sortable().value());
        table.filterable.set(this.settingsForm.filterable().value());
        table.resizable.set(this.settingsForm.resizable().value());

        const selectable = this.settingsForm.selectable().value();
        table.selectable.set(selectable === 'false' ? false : selectable);
      });
    });
  }

  protected onTableFilter(table: SciTable<number>, filter: string): void {
    table.filter(filter);
  }

  protected onExpandAll(): void {
    this.tables().forEach(table => table.expandAll());
  }

  protected onCollapseAll(): void {
    this.tables().forEach(table => table.collapseAll());
  }

  protected onSelect(): void {
    const ids = this.methodsForm.selectId().value().split(' ').map(Number);
    this.tables().forEach(table => table.select(ids));
    this.methodsForm.selectId().reset('');
  }
}

interface ColumnForm {
  name: `column:${string}` | '';
  type: SciTableColumnType;
  header: {
    label: string;
    tooltip: string;
    icon: string;
  };
  resizable: 'true' | 'false' | '';
  width: string;
  minWidth: number | null;
  visible: WritableSignal<boolean>;
  extras: {
    numberColumn: {
      style: 'decimal' | 'currency' | 'unit' | 'percent' | '';
      useGrouping: 'true' | 'false' | '';
      minimumIntegerDigits: number | null;
      minimumFractionDigits: number | null;
      maximumFractionDigits: number | null;
      currency: string | '';
      unit: string | '';
      locale: string | '';
    };
    dateColumn: {
      format: string | '';
      locale: string | '';
      timezone: string | '';
    };
    enumColumn: {
      format: {
        enabled: boolean;
        icon: boolean;
        label: boolean;
        filter: {
          icon: boolean;
        };
      };
      filterable: 'single' | 'multi' | 'false' | '';
      showAllProductStatusOptions: boolean;
    };
    iconColumn: {
      filterable: 'single' | 'multi' | 'false' | '';
      showAllProductStatusOptions: boolean;
    };
    componentColumn: {
      component: 'component:custom-column' | 'component:custom-input-column' | 'component:custom-button-column' | '';
      padding: boolean;
    };
    templateColumn: {
      padding: boolean;
    };
  };
}

interface SettingsForm {
  filterable: boolean;
  sortable: boolean;
  resizable: boolean;
  selectable: 'false' | 'single' | 'multi';
  showHeader: boolean;
  wrapHeader: boolean;
  showGridlines: boolean;
  showRowActions: boolean;
  showContextMenu: boolean;
  showRowIcon: boolean;
  showTableFilter: boolean;
  customRowStyling: boolean;
  hierarchical: boolean;
  headerHeight: number | null;
  rowHeight: number | null;
  tableInset: number | null;
  tableCount: number;
}

interface DatasourceForm {
  datasource: 'array' | 'array-http' | 'loader' | 'loader-delayed' | 'loader-http';
  bufferSize: number;
  pageSize: number;
  simulateError: boolean;
  paused: boolean;
}

interface MethodsForm {
  selectId: string;
}

interface LayoutForm {
  tableHeight: number | null;
  tableMaxHeight: number | null;
  tableWidth: number | null;
  tableGrowToBreakpoint: boolean;
  pageHeight: number | null;
}

function columnDataTypes(columns: ColumnForm[]): Map<`column:${string}`, SciTableColumnType> {
  return columns.reduce((map, column) => map.set(column.name as `column:${string}`, column.type), new Map<`column:${string}`, SciTableColumnType>());
}
