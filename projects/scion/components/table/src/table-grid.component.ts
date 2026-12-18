/*
 * Copyright (c) 2018-2026 Swiss Federal Railways
 *
 * This program and the accompanying materials are made
 * available under the terms of the Eclipse Public License 2.0
 * which is available at https://www.eclipse.org/legal/epl-2.0/
 *
 * SPDX-License-Identifier: EPL-2.0
 */

import {Component, ElementRef, inject} from '@angular/core';
import {SciTableColumnService} from './table-column/table-column.service';
import {ɵSCI_TABLE} from './ɵtable.model';

/**
 * Represents a semantic element for the table body provided as slotted content.
 */
@Component({
  selector: 'sci-table-grid',
  template: '<ng-content/>',
  providers: [
    SciTableColumnService,
  ],
  host: {
    '[style.--ɵsci-table-columns]': 'gridTemplateColumns()',
    '[style.--ɵsci-table-virtual-scroll-offset-top]': '`${table().virtualScrollOffset().top}px`',
    '[style.--ɵsci-table-virtual-scroll-offset-bottom]': '`${table().virtualScrollOffset().bottom}px`',
    '[style.--ɵsci-table-viewport-width]': '`${table().tableViewRef()?.viewportWidth() ?? 0}px`',
    '[style.--ɵsci-table-viewport-client-width]': '`${table().tableViewRef()?.viewportClientWidth() ?? 0}px`',
    '[style.--ɵsci-table-header-height]': '`${table().tableViewRef()?.headerHeight() ?? 0}px`',
    '[style.--ɵsci-table-cell-padding-inline]': '`${table().tableViewRef()?.cellPadding() ?? 0}px`',
    '[style.--ɵsci-table-row-height]': '`${table().tableViewRef()?.itemHeight() ?? 0}px`',
    '[style.--ɵsci-table-row-action-menu-open]': `table().tableViewRef()?.rowActionToolbar.menuOpen() ? 'true' : null`,
    '[style.--ɵsci-table-column-count]': `table().columns().length`,
  },
})
export class SciTableGridComponent {

  protected readonly table = inject(ɵSCI_TABLE);
  protected readonly gridTemplateColumns = inject(SciTableColumnService).gridTemplateColumns;

  public readonly host = inject(ElementRef).nativeElement as HTMLElement;
}
