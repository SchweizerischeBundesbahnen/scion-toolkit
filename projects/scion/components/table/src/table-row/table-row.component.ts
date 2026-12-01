/*
 * Copyright (c) 2018-2026 Swiss Federal Railways
 *
 * This program and the accompanying materials are made
 * available under the terms of the Eclipse Public License 2.0
 * which is available at https://www.eclipse.org/legal/epl-2.0/
 *
 * SPDX-License-Identifier: EPL-2.0
 */

import {Component, inject, input, output, Signal, viewChild} from '@angular/core';
import {SciTableEvent} from '../table.model';
import {SciTableCellComponent} from '../table-cell/table-cell.component';
import {ɵSCI_TABLE, ɵSciTable} from '../ɵtable.model';
import {SciTableSelectionService} from '../table-selection.service';
import {contributeMenu, SciToolbarComponent} from '@scion/components/menu';
import {UUID} from '@scion/toolkit/uuid';
import {SciIconComponent} from '@scion/components/icon';
import {ɵisEventFromButton, ɵisEventFromInput} from '@scion/components/common';
import {SciTreeTableRow} from '../table-tree.model';

@Component({
  selector: 'sci-table-row',
  templateUrl: './table-row.component.html',
  styleUrl: './table-row.component.scss',
  imports: [
    SciTableCellComponent,
    SciToolbarComponent,
    SciIconComponent,
  ],
  host: {
    '[attr.data-active]': `row().active() ? '' : null`,
    '[attr.data-selected]': `row().selected() ? '' : null`,
    '[attr.data-hovered]': `row().hovered() ? '' : null`,
    '[attr.data-level]': 'row().level()',
    '[attr.data-state]': `row().level() !== undefined && row().children.length ? (row().expanded() ? 'expanded' : 'collapsed') : null`,
    '[style.--ɵsci-table-row-level]': 'row().level()', // only set if hierarchical
    '(click)': 'onRowClick($event)',
    '(contextmenu)': 'onRowClick($event)',
    '(dblclick)': 'onRowDblClick($event)',
    '(mouseenter)': 'onRowMouseEnter()',
    '(mouseleave)': 'onRowMouseLeave($event)',
  },
})
export class SciTableRowComponent<T, ID> {

  public readonly row = input.required<SciTreeTableRow<T, ID>>();
  public readonly primaryAction = output<SciTableEvent<ID>>();

  protected readonly table = inject<Signal<ɵSciTable<T, ID>>>(ɵSCI_TABLE);
  private readonly _selectionService = inject(SciTableSelectionService);

  protected readonly rowActionToolbar = viewChild(SciToolbarComponent);
  protected readonly rowActionsToolbarName = `toolbar:${UUID.randomUUID()}` as const;

  constructor() {
    this.contributeRowActions();
  }

  protected onRowClick(event: PointerEvent): void {
    if (this.row().isLoading()) {
      return;
    }
    void this._selectionService.onRowClick(this.row(), event);
  }

  protected onRowDblClick(event: MouseEvent): void {
    if (this.row().isLoading() || ɵisEventFromInput(event) || ɵisEventFromButton(event)) {
      return;
    }
    this.primaryAction.emit({sourceEvent: event, items: [this.row().id]});
  }

  protected onRowMouseEnter(): void {
    if (this.row().isLoading()) {
      return;
    }
    this.table().setHoveredItem(this.row().id);
  }

  protected onRowMouseLeave(event: MouseEvent): void {
    const next = event.relatedTarget;
    // Do not unset hovered row when hovering a column resize splitter.
    if (next instanceof Element && next.closest('sci-splitter')) {
      return;
    }

    this.table().setHoveredItem(undefined);
  }

  protected onActionToolbarClick(event: PointerEvent): void {
    if (this.row().isLoading()) {
      return;
    }
    event.stopPropagation(); // prevent selecting the row
    this.table().setActiveItem(this.row().id);
  }

  protected onTreeNodeHandle(event: PointerEvent): void {
    if (this.row().isLoading()) {
      return;
    }
    event.stopPropagation(); // prevent selecting the row
    this.table().toggleRow(this.row().id);
  }

  private contributeRowActions(): void {
    contributeMenu(this.rowActionsToolbarName, toolbar => {
      const item = this.row().item()!;
      if (!this.row().isLoading()) {
        this.table().rowActions?.(toolbar, item, this.row().index());
      }
    });
  }
}
