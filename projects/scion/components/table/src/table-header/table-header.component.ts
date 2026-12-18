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
import {SciColumnHeaderComponent} from '../column-header/column-header.component';
import {SciColumnFilterComponent} from '../column-filter/column-filter.component';
import {SciTableColumnSplittersComponent} from '../table-column-splitters/table-column-splitters.component';

@Component({
  selector: 'sci-table-header',
  templateUrl: './table-header.component.html',
  styleUrl: './table-header.component.scss',
  imports: [
    SciColumnHeaderComponent,
    SciColumnFilterComponent,
    SciTableColumnSplittersComponent,
  ],
})
export class SciTableHeaderComponent {

  protected readonly table = inject(ɵSCI_TABLE);
}
