/*
 * Copyright (c) 2018-2026 Swiss Federal Railways
 *
 * This program and the accompanying materials are made
 * available under the terms of the Eclipse Public License 2.0
 * which is available at https://www.eclipse.org/legal/epl-2.0/
 *
 * SPDX-License-Identifier: EPL-2.0
 */

import {expect} from 'vitest';
import {elementMatchers} from './element.matchers';
import {arrayMatchers} from './array.matchers';
import {type ExpectedIcon, toEqualIcon} from '../icon/src/testing/vitest/matcher/to-equal-icon.matcher';
import {toEqualMenu} from '../menu/src/testing/vitest/matcher/to-equal-menu.matcher';
import {toEqualMenubar} from '../menu/src/testing/vitest/matcher/to-equal-menubar.matcher';
import {toEqualToolbar} from '../menu/src/testing/vitest/matcher/to-equal-toolbar.matcher';
import {type ExpectedMenuPosition, toHaveMenuPosition} from '../menu/src/testing/vitest/matcher/to-have-menu-position.matcher';
import type {ExpectedSciMenuItemLike} from '../menu/src/testing/vitest/matcher/custom-matcher.model';

declare module 'vitest' {
  interface Assertion<R extends void | Promise<void> = void> {
    toBeAttached(): R;
    toBeLayoutVisible(): R;
    toEqualIcon(expected: ExpectedIcon): Promise<void>;
    toEqualMenu(expected: ExpectedSciMenuItemLike[]): Promise<void>;
    toEqualMenubar(expected: ExpectedSciMenuItemLike[]): Promise<void>;
    toEqualToolbar(expected: ExpectedSciMenuItemLike[]): Promise<void>;
    toHaveMenuPosition(expected: ExpectedMenuPosition): Promise<void>;
  }

  interface AsymmetricMatchersContaining {
    arrayWithExactContents<T = unknown>(expected: readonly T[]): T[];
  }
}

expect.extend({
  ...elementMatchers,
  ...arrayMatchers,
  toEqualIcon,
  toEqualMenu,
  toEqualMenubar,
  toEqualToolbar,
  toHaveMenuPosition,
});
