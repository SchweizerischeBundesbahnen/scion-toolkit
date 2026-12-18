/*
 * Copyright (c) 2018-2026 Swiss Federal Railways
 *
 * This program and the accompanying materials are made
 * available under the terms of the Eclipse Public License 2.0
 * which is available at https://www.eclipse.org/legal/epl-2.0/
 *
 * SPDX-License-Identifier: EPL-2.0
 */

import {DebugElement} from '@angular/core';
import type {MatcherResult} from 'vitest';

function coerceElement(element: unknown): Element | null | undefined {
  if (element instanceof DebugElement) {
    return element.nativeElement as Element;
  }
  if (element instanceof Element) {
    return element;
  }
  return undefined;
}

export const elementMatchers = {
  toBeAttached(actual: unknown): MatcherResult {
    const pass = coerceElement(actual)?.isConnected ?? false;
    return {
      pass,
      message: () => `Expected element ${pass ? 'not to be' : 'to be'} attached.`,
    };
  },
  toBeLayoutVisible(actual: unknown): MatcherResult {
    const pass = coerceElement(actual)?.checkVisibility({visibilityProperty: true}) ?? false;
    return {
      pass,
      message: () => `Expected element ${pass ? 'not to be' : 'to be'} visible.`,
    };
  },
};
