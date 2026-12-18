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
import {ɵSCI_TABLE} from '../ɵtable.model';
import {SciTableColumnComponent} from '../table-column/table-column.component';

@Component({
  selector: 'sci-table-columns',
  templateUrl: './table-columns.component.html',
  styleUrl: './table-columns.component.scss',
  imports: [
    SciTableColumnComponent,
  ],
})
export class SciTableColumnsComponent<T> {

  protected readonly table = inject(ɵSCI_TABLE);
}
