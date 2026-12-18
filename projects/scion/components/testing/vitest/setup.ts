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
import {elementMatchers} from './matcher/element.matchers';
import {arrayMatchers} from './matcher/array.matchers';

declare module 'vitest' {
  interface Assertion<R extends void | Promise<void> = void> {
    toBeAttached(): R;
    toBeLayoutVisible(): R;
  }

  interface AsymmetricMatchersContaining {
    arrayWithExactContents<T = unknown>(expected: readonly T[]): T[];
  }
}

expect.extend({
  ...elementMatchers,
  ...arrayMatchers,
});
