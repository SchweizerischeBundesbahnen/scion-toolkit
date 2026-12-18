/*
 * Copyright (c) 2018-2026 Swiss Federal Railways
 *
 * This program and the accompanying materials are made
 * available under the terms of the Eclipse Public License 2.0
 * which is available at https://www.eclipse.org/legal/epl-2.0/
 *
 * SPDX-License-Identifier: EPL-2.0
 */

import {Component, inject} from '@angular/core';
import {SciSplitterComponent, SplitterMoveEvent} from '@scion/components/splitter';
import {ɵSCI_TABLE} from '../ɵtable.model';
import {SciTableColumnLike} from '../table.model';
import {SciTableColumnService} from '../table-column/table-column.service';

@Component({
  selector: 'sci-table-column-splitters',
  templateUrl: './table-column-splitters.component.html',
  styleUrl: './table-column-splitters.component.scss',
  imports: [
    SciSplitterComponent,
  ],
})
export class SciTableColumnSplittersComponent<T> {

  protected readonly table = inject(ɵSCI_TABLE);

  private readonly _columnService = inject(SciTableColumnService);

  protected onResizeStart(column: SciTableColumnLike): void {
    this._columnService.startResize(column);
  }

  protected onResize(column: SciTableColumnLike<T>, event: SplitterMoveEvent): void {
    const pointerPosition = event.position.clientPos; // TODO [dwi] Change to screen coordinates to work with microfrontends
    const columnStart = column.location.x - 1; // -1 because splitters are positioned at the end of cell content
    const newColumnWidth = pointerPosition - columnStart;
    this._columnService.resize(newColumnWidth);
  }

  protected onResizeEnd(column: SciTableColumnLike): void {
    this._columnService.endResize();

    // Clear the hovered row when resizing ends outside the splitter (for example, above or below it).
    if (!column.hoveringSplitter()) {
      this.table().hoveredIndex.set(-1);
    }
  }

  /**
   * Resizes the column to its preferred size.
   */
  protected onPack(column: SciTableColumnLike): void {
    this._columnService.startResize(column);
    this._columnService.resize('min-content');
    this._columnService.endResize();
  }

  protected onMouseEnter(column: SciTableColumnLike): void {
    column.hoveringSplitter.set(true);
  }

  protected onMouseLeave(event: MouseEvent, column: SciTableColumnLike): void {
    const next = event.relatedTarget;
    column.hoveringSplitter.set(false);

    // Do not clear the hovered row while dragging the resize handle, or quick movements will accidentally clear it.
    // If the mouse leaves the splitter during drag (above or below), the hovered row is unset when resizing ends.
    if (this.table().resizing()) {
      return;
    }

    // Do not unset hovered row when hovering row actions.
    if (next instanceof Element && next.closest('sci-toolbar.row-actions')) {
      return;
    }

    this.table().hoveredIndex.set(-1);
  }
}
