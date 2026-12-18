/*
 * Copyright (c) 2018-2026 Swiss Federal Railways
 *
 * This program and the accompanying materials are made
 * available under the terms of the Eclipse Public License 2.0
 * which is available at https://www.eclipse.org/legal/epl-2.0/
 *
 * SPDX-License-Identifier: EPL-2.0
 */

import type {MatcherResult, MatcherState} from 'vitest';

export const arrayMatchers = {
  arrayWithExactContents(this: MatcherState, received: unknown, expected: readonly unknown[]): MatcherResult {
    if (!Array.isArray(received)) {
      return {
        pass: false,
        message: () => `Expected ${this.utils.printReceived(received)} to be an array`,
      };
    }
    const unmatched = [...expected];
    const pass = received.length === expected.length && received.every(actualItem => {
      const index = unmatched.findIndex(expectedItem => this.equals(actualItem, expectedItem));
      if (index === -1) {
        return false;
      }
      unmatched.splice(index, 1);
      return true;
    });
    return {
      pass,
      message: () => `Expected ${this.utils.printReceived(received)} ${this.isNot ? 'not ' : ''}to have exact contents ${this.utils.printExpected(expected)}`,
    };
  },
};
