# Utilities, Types, Crypto, UUID, Storage & Internal Testing

Covers `@scion/toolkit/util`, `@scion/toolkit/types`, `@scion/toolkit/uuid`, `@scion/toolkit/crypto`, `@scion/toolkit/storage`, and internal `@scion/toolkit/testing`.

---

## `@scion/toolkit/util`

### `Defined`

Works specifically with `undefined` (treating `null` as a defined value, unlike `??`).

| Function | Signature | Description |
| --- | --- | --- |
| `Defined.orElse` | `orElse<T>(value: T \| undefined, orElseValue: T \| (() => T)): T` | Returns `value` if `!== undefined`, otherwise `orElseValue` (invoked if a function). |
| `Defined.orElseThrow` | `orElseThrow<T>(value: T \| undefined, orElseThrowFn: () => Error): T` | Returns `value` if `!== undefined`, otherwise throws `orElseThrowFn()`. |

### `Arrays`

| Function | Signature | Description |
| --- | --- | --- |
| `Arrays.coerce` | `coerce<T>(value: T \| T[] \| readonly T[] \| null \| undefined, options?: {coerceNullOrUndefined: true}): NonNullable<T[]>`<br>`coerce<T>(value: T \| T[] \| readonly T[] \| null \| undefined, options: {coerceNullOrUndefined: false}): T[] \| null \| undefined` | Wraps non-array values in `[value]`. Returns `[]` for `null`/`undefined` by default, or preserves `null`/`undefined` when `{coerceNullOrUndefined: false}`. Overloads accept literal `true` or `false`. |
| `Arrays.remove` | `remove<T>(array: T[], element: T \| ((element: T) => boolean), options?: {firstOnly: boolean}): T[]` | **Mutates** `array` in place, removing all matching elements (or first only if `{firstOnly: true}`). Returns the removed elements. |
| `Arrays.distinct` | `distinct<T>(items: T[] \| readonly T[], keySelector?: (item: T) => any): T[]` | Returns a new array with duplicates removed (preserving first occurrence). |
| `Arrays.intersect` | `intersect<T>(...arrays: Array<T[] \| readonly T[] \| undefined \| null>): T[]` | Returns a new array of elements present in every non-null/non-undefined input array. |
| `Arrays.last` | `last<T>(array: T[] \| readonly T[] \| null \| undefined, predicate?: (item: T) => boolean): T \| undefined` | Returns the last element, or the last element matching `predicate`. |
| `Arrays.isEqual` | *(deprecated since 2.1.0)* | **Deprecated** — use `Objects.isEqual` instead. |

### `Objects`

| Function | Signature | Description |
| --- | --- | --- |
| `Objects.isEqual` | `isEqual(a: unknown, b: unknown, options?: {ignoreArrayOrder?: true}): boolean` | Deep equality across `Record`, `Array`, `Map`, `Set`, and primitives. Ignores property order on objects; compares array order strictly unless `{ignoreArrayOrder: true}`. |
| `Objects.toMatrixNotation` | `toMatrixNotation(object: Record<string, unknown> \| Map<string, unknown> \| null \| undefined): string` | Serializes entries as `a=b;c=d;e=f`. |
| `Objects.keys` | `keys<T, P extends keyof T>(object: T): P[]` | Typed `Object.keys`. |
| `Objects.values` | `values<T, P extends keyof T>(object: T): Array<T[P]>` | Typed `Object.values`. |
| `Objects.entries` | `entries<T, P extends keyof T>(object: T): Array<[P, T[P]]>` | Typed `Object.entries`. |

### `Dictionaries` & `Dictionary<T>`

`export interface Dictionary<T = unknown> { [key: string]: T; }`

| Function | Signature | Description |
| --- | --- | --- |
| `Dictionaries.coerce` | `coerce<T = unknown>(dictionaryLike: Dictionary<T> \| Map<string, T> \| Iterable<[string, T]> \| undefined \| null, options?: {coerceNullOrUndefined: true}): NonNullable<Dictionary<T>>`<br>`coerce<T = unknown>(dictionaryLike: Dictionary<T> \| Map<string, T> \| Iterable<[string, T]> \| undefined \| null, options: {coerceNullOrUndefined: false}): Dictionary<T> \| null \| undefined` | Converts a `Map`, entry iterable, or `Dictionary` into a `Dictionary`. Returns `{}` for `null`/`undefined` unless `{coerceNullOrUndefined: false}`. Overloads accept literal `true` or `false`. |
| `Dictionaries.withoutUndefinedEntries` | *(deprecated since 2.2.0)* | **Deprecated** — use `prune` instead. |

### `Maps` & `PredicateFn<T>`

`export type PredicateFn<T> = (value: T) => boolean;`

| Function | Signature | Description |
| --- | --- | --- |
| `Maps.coerce` | `coerce<T = unknown>(mapLike: Map<string, T> \| Dictionary<T> \| Iterable<[string, T]> \| undefined \| null, options?: {coerceNullOrUndefined: true}): NonNullable<Map<string, T>>`<br>`coerce<T = unknown>(mapLike: Map<string, T> \| Dictionary<T> \| Iterable<[string, T]> \| undefined \| null, options: {coerceNullOrUndefined: false}): Map<string, T> \| null \| undefined` | Converts a `Dictionary`, iterable, or `Map` to a `Map`. Returns empty `Map` for `null`/`undefined` unless `{coerceNullOrUndefined: false}`. Overloads accept literal `true` or `false`. |
| `Maps.addSetValue` | `addSetValue<K, V>(multiValueMap: Map<K, Set<V>>, key: K, value: V): Map<K, Set<V>>` | Adds `value` into the `Set` stored under `key` (creating the `Set` if absent). |
| `Maps.removeSetValue` | `removeSetValue<K, V>(multiValueMap: Map<K, Set<V>>, key: K, value: V \| PredicateFn<V>): boolean` | Removes matching value(s) from the `Set` under `key`; deletes `key` if the `Set` becomes empty. |
| `Maps.addListValue` | `addListValue<K, V>(map: Map<K, V[]>, key: K, value: V): Map<K, V[]>` | Appends `value` to the array stored under `key` (creating the array if absent). |
| `Maps.removeListValue` | `removeListValue<K, V>(multiValueMap: Map<K, V[]>, key: K, value: V \| PredicateFn<V>): boolean` | Removes matching value(s) from the array under `key`; deletes `key` if the array becomes empty. |

### `Observables`, `prune`, `clamp`, `isBetween`, `runSafe`

| Export | Signature | Description |
| --- | --- | --- |
| `Observables.coerce` | `coerce<T>(value: T \| Observable<T> \| Promise<T>): Observable<T>` | Returns `value` if already an `Observable`, wraps `Promise` with `from(...)`, or wraps plain value with `of(value)`. |
| `prune` | `prune<T>(object: T \| undefined, options?: {pruneIfEmpty?: true; recursive?: true}): T \| undefined` | **Mutates** object literal, `Map`, `Set`, or `Array` in place, removing `undefined` entries. Supports `recursive: true` and `pruneIfEmpty: true` (returns `undefined` if empty after pruning; returns `T` when input is non-`undefined` and `pruneIfEmpty` is not set). |
| `clamp` | `clamp(value: number, minmax: {min?: number; max?: number}): number` | Clamps `value` to `[min, max]` (inclusive). Throws `[ClampError]` if `min > max`. |
| `isBetween` | `isBetween(value: number, range: {from: number; to: number}): boolean` | Returns `value >= range.from && value <= range.to`. |
| `runSafe` | *(internal `@docs-private`)* `runSafe<T>(fn: () => T, onErrorFn?: (error: unknown) => T)` | Internal helper: runs `fn`, catching and logging errors or delegating to `onErrorFn`. |

---

## `@scion/toolkit/types`

| Type | Definition | Use Case |
| --- | --- | --- |
| `RequireOne<T>` | At least one key of `T` required, remaining keys optional | Config objects needing at least one option |
| `OneOf<T>` | Allows at most one property of `T` (mutually exclusive; other keys `never`) | Mutually exclusive option unions |
| `MaybeArray<T>` | `T \| T[]` | Accept single item or array |
| `MaybeObservable<T>` | `T \| Observable<T>` | Accept sync value or Observable |
| `MaybeAsync<T>` | `T \| Promise<T> \| Observable<T>` | Accept sync value, Promise, or Observable |
| `Disposable` | `interface Disposable { dispose(): void; }` | Standard resource cleanup handle |
| `DisposeFn` | `() => void` | Cleanup callback signature |

---

## `@scion/toolkit/uuid`

```ts
import {UUID} from '@scion/toolkit/uuid';

const id: string = UUID.randomUUID(); // RFC 4122 version 4 UUID
```

---

## `@scion/toolkit/crypto`

```ts
import {Crypto} from '@scion/toolkit/crypto';

// Requires a secure context (HTTPS or localhost); defaults to 'SHA-256'.
const hash: string = await Crypto.digest('hello world', {algorithm: 'SHA-256'});
// Supported algorithms: 'SHA-256' | 'SHA-384' | 'SHA-512'
// Accepts string | BufferSource, returns lowercase hex string.
```

---

## `@scion/toolkit/storage`

Reactive JSON wrapper around `window.localStorage` or `window.sessionStorage`.

```ts
import {WebStorage} from '@scion/toolkit/storage';

const local = new WebStorage(window.localStorage);
const session = new WebStorage(window.sessionStorage);
```

| Method | Signature | Behavior |
| --- | --- | --- |
| `put` | `put(key: string, value: unknown): void` | Serializes `value` as JSON (preserving `null` and `undefined` strings) and notifies same-document `observe$` subscribers. |
| `putIfAbsent` | `putIfAbsent(key: string, value: unknown \| (() => unknown)): void` | Calls `put` only if `!isPresent(key)`. Accepts a lazy provider function. |
| `get` | `get<T>(key: string): T \| null \| undefined` | Parses JSON value, returning `undefined` if absent or stored as `'undefined'`, `null` if stored as `'null'`. Throws on invalid JSON. |
| `remove` | `remove(key: string): void` | Removes `key` and notifies same-document subscribers. |
| `isPresent` | `isPresent(key: string): boolean` | `true` if `storage.getItem(key) !== null` (including stored `null`/`undefined`). |
| `observe$` | `observe$<T>(key: string, options?: {emitIfAbsent?: boolean}): Observable<T>` | Emits current value on subscribe (only if present unless `emitIfAbsent: true`), then emits distinct changes from both same-document `put`/`remove` and cross-document `window` `storage` events. Removing an item only emits (`undefined`) when `emitIfAbsent: true`. Invalid JSON logs a warning and is skipped. Never completes. |
| `absent$` | `absent$(key: string): Observable<void>` | Emits `undefined` whenever no item is present for `key`. Never completes. |

---

## `@scion/toolkit/testing` *(Internal `@docs-private`)*

Marked `@docs-private` (not public API; intended for internal SCION tests):

- `ObserveCaptor<T = any, R = T>`: Implements RxJS `Observer<T>` to capture emissions (`getValues()`, `getLastValue()`, `getError()`, `hasCompleted()`, `hasErrored()`, `reset(options?)`, `waitUntilEmitCount(count, timeoutMs = 5000)`, `waitUntilCompletedOrErrored()`).
- `retryOnError<T>(fn: () => Promise<T> | T, options?: {timeout?: number; interval?: number}): Promise<T>`: Polls `fn` (default `timeout: 2000`, `interval: 100`) until it succeeds or re-throws the last error.
