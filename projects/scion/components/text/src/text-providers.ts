/*
 * Copyright (c) 2018-2026 Swiss Federal Railways
 *
 * This program and the accompanying materials are made
 * available under the terms of the Eclipse Public License 2.0
 * which is available at https://www.eclipse.org/legal/epl-2.0/
 *
 * SPDX-License-Identifier: EPL-2.0
 */

import {assertNotInReactiveContext, computed, inject, Injectable, InjectionToken, Injector, isSignal, Signal, signal} from '@angular/core';
import {SciTextProviderFn, Translatable} from './text.provider';
import {scionComponentsTextProvider} from './scion-components-text-provider';
import {Maps, Objects, runSafe} from '@scion/toolkit/util';
import {TextCache} from './text-cache';

/**
 * Provides texts based on registered text providers.
 */
@Injectable({providedIn: 'root'})
export class TextProviders {

  private readonly _cache = new TextCache();

  private readonly _textProviders: SciTextProviderFn[] = [
    // Provide app-specific texts.
    ...inject(SCI_TEXT_PROVIDER, {optional: true}) ?? [],
    // Provide built-in texts of @scion/components.
    scionComponentsTextProvider,
  ];

  /**
   * Provides the text for the given {@link Translatable} based on text providers registered under the {@link SCI_TEXT_PROVIDER} DI token.
   *
   * Text providers are called in registration order. If a provider does not provide the text, the next provider is called, and so on.
   *
   * This function must be called within an injection context, or an explicit {@link Injector} passed. Text providers may allocate resources
   * that are released only when the injector is destroyed. Destroy the injector when the text is no longer needed.
   */
  public provide(translatable: Translatable | undefined | null, options?: {params?: Record<string, unknown> | Map<string, unknown>; injector?: Injector}): Signal<string | undefined | null> {
    assertNotInReactiveContext(this.provide, 'Call TextProviders.provide() in a non-reactive (non-tracking) context.');

    if (!translatable?.startsWith('%') || translatable === '%' || !this._textProviders.length) {
      return signal(translatable);
    }

    // Parse translatable into key and params.
    const {key, params} = parseTranslatable(translatable as `%${string}`, {params: options?.params});
    const cacheKey = `${key};${Objects.toMatrixNotation(params)}`;

    return this._cache.computeIfAbsent(cacheKey, () => {
      const errorHandler = (error: unknown): string => {
        // Prefix the key with an additional `%` character to escape the leading `%` character. See console formatting rules: https://developer.mozilla.org/en-US/docs/Web/API/console
        console.error(`[TextProviderError] Failed to get text for '%${translatable}'. Caused by:`, error);
        return translatable;
      };

      for (const textProvider of this._textProviders) {
        // If `textProvider` throws an error, `runSafe` catches it and delegates execution to the error handler, logging the error and returning the translatable.
        const text = runSafe(() => textProvider(key, Object.fromEntries(params)), errorHandler);
        if (text !== undefined) {
          // If signal, wrap it in `computed` to handle errors.
          return isSignal(text) ? computed(() => runSafe(() => text(), errorHandler)) : signal(text);
        }
      }
      return signal(translatable);
    }, {injector: options?.injector});
  }
}

/**
 * Parses a translation key into its key and parameters, if any.
 *
 * Examples:
 * - `%key`: translation key
 * - `%key;param=value`: translation key with a single interpolation parameter
 * - `%key;param1=value1;param2=value2`: translation key with multiple interpolation parameters
 */
function parseTranslatable(translationKey: `%${string}`, options?: {params?: Record<string, unknown> | Map<string, unknown>}): {key: string; params: Map<string, string>} {
  // s-flag allows newline characters to be included.
  const {key, params} = /^%(?<key>[^;]+)(;(?<params>.*))?$/s.exec(translationKey)!.groups!;
  return {
    key: key!,
    params: new Map<string, string>([
      // Append parsed params from translatable.
      ...parseMatrixParams(params),
      // Append params from options.
      ...[...Maps.coerce(options?.params)].map(([key, value]) => [key, `${value}`] satisfies [string, string]),
    ]),
  };
}

/**
 * Parses params in matrix notation.
 *
 * Format: `param1=value1;param2=value2`
 */
function parseMatrixParams(matrixParams: string | undefined): Map<string, string> {
  if (!matrixParams?.length) {
    return new Map();
  }

  const params = new Map<string, string>();
  for (const match of encodeEscapedSemicolons(matrixParams).matchAll(/(?<paramName>[^=;]+)=(?<paramValue>[^;]*)/g)) {
    const {paramName, paramValue} = match.groups as {paramName: string; paramValue: string};
    params.set(paramName, decodeSemicolons(paramValue));
  }
  return params;

  /**
   * Encodes escaped semicolons (`\\;`) as `&#x3b` (Unicode) to prevent interpretation as interpolation parameter separators.
   */
  function encodeEscapedSemicolons(value: string): string {
    return value.replaceAll('\\;', '&#x3b');
  }

  /**
   * Decodes encoded semicolons (`&#x3b`) back to semicolons (`;`).
   */
  function decodeSemicolons(value: string): string {
    return value.replaceAll('&#x3b', ';');
  }
}

/**
 * Multi-DI token for injecting text providers.
 *
 * @see provideTextProvider
 * @see SciTextProviderFn
 */
export const SCI_TEXT_PROVIDER = new InjectionToken<SciTextProviderFn[]>('SCI_TEXT_PROVIDER');
