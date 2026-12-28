---
name: scion-toolkit-usage
description: >-
  Use when working with `@scion/toolkit` secondary entry points: RxJS DOM
  observables, operators, `bean-manager`, `storage` (`WebStorage`), task
  executors, `util`, `types`, `uuid`, and `crypto`. Do NOT use for
  `@scion/components` UI (use `scion-components-usage`), `@scion/workbench`,
  or `@scion/microfrontend-platform`.
license: EPL-2.0
metadata:
  author: SCION contributors
  version: "2.5.0"
---

# SCION Toolkit (`@scion/toolkit`) Usage

`@scion/toolkit` provides framework-agnostic TypeScript utilities with **RxJS (`^7.8.0`) as its only peer dependency** (no Angular dependency).

## Installation

```bash
npm install @scion/toolkit
```

Peer dependency: `rxjs` (`^7.8.0`). Direct dependency: `tslib` (`^2.5.0`).

## Critical Import Rule

The root entry point `@scion/toolkit` exports **nothing** (`export {} from ''`). Always import from the exact secondary entry point:

```ts
// Correct
import {Arrays, Objects, prune} from '@scion/toolkit/util';
import {fromResize$} from '@scion/toolkit/observable';

// Wrong — root entry point has no exports
// import {Arrays} from '@scion/toolkit';
```

## Entry-Point Catalog

| Secondary Entry Point | Primary Exports | When to Use | Reference |
| --- | --- | --- | --- |
| `@scion/toolkit/observable` | `fromResize$`, `fromIntersection$`, `fromMutation$`, `fromBoundingClientRect$` | Observe DOM element size, intersection, mutations, or viewport bounding box as RxJS Observables. | [RxJS Observables, Operators & Executors](references/rxjs-observable-and-operators.md) |
| `@scion/toolkit/operators` | `filterArray`, `mapArray`, `sortArray`, `combineArray`, `distinctArray`, `bufferUntil`, `tapFirst`, `observeIn`, `subscribeIn`, `serializeExecution` | Transform arrays in RxJS streams, buffer until a notifier, control execution context (e.g., Angular zone), or serialize async work. | [RxJS Observables, Operators & Executors](references/rxjs-observable-and-operators.md) |
| `@scion/toolkit/common` | `SingleTaskExecutor`, `LatestTaskExecutor` | Queue and serialize async tasks (`SingleTaskExecutor` FIFO queue; `LatestTaskExecutor` queue size 1 keeping only latest). | [RxJS Observables, Operators & Executors](references/rxjs-observable-and-operators.md) |
| `@scion/toolkit/util` | `Defined`, `Arrays`, `Objects`, `Dictionaries`, `Maps`, `Observables`, `prune`, `clamp`, `isBetween` *(internal: `runSafe`)* | Coerce/manipulate arrays, maps, dictionaries, objects, observables, deep equality, pruning `undefined`, and numeric clamping. | [Utilities, Types, Crypto, UUID & Storage](references/util-types-crypto-uuid-storage.md) |
| `@scion/toolkit/types` | `OneOf`, `RequireOne`, `MaybeArray`, `MaybeObservable`, `MaybeAsync`, `Disposable`, `DisposeFn` | Reusable TypeScript utility types and disposal contracts. | [Utilities, Types, Crypto, UUID & Storage](references/util-types-crypto-uuid-storage.md) |
| `@scion/toolkit/uuid` | `UUID` (`UUID.randomUUID()`) | Generate RFC 4122 v4 pseudo-random UUID strings. | [Utilities, Types, Crypto, UUID & Storage](references/util-types-crypto-uuid-storage.md) |
| `@scion/toolkit/crypto` | `Crypto` (`Crypto.digest(...)`) | Compute SHA-256 / SHA-384 / SHA-512 hex digests via Web Crypto API. | [Utilities, Types, Crypto, UUID & Storage](references/util-types-crypto-uuid-storage.md) |
| `@scion/toolkit/storage` | `WebStorage` | Read, write, and reactively observe JSON-serialized items in `localStorage` or `sessionStorage`. | [Utilities, Types, Crypto, UUID & Storage](references/util-types-crypto-uuid-storage.md) |
| `@scion/toolkit/bean-manager` | `Beans`, `BeanManager`, `PreDestroy`, `BeanDecorator`, `Initializer`, `InitializerFn`, `Registration`, `BeanManagerConfig`, `BeanInstanceConstructInstructions` | Framework-agnostic singleton registry / lightweight IoC container with runlevel-ordered initializers and bean decorators. | [BeanManager](references/bean-manager.md) |
| `@scion/toolkit/testing` | `ObserveCaptor`, `retryOnError` *(internal `@docs-private`)* | Internal test helpers for capturing Observable emissions and retrying assertions. | [Utilities, Types, Crypto, UUID & Storage](references/util-types-crypto-uuid-storage.md) |

## Quick-Start Examples

### Observe Element Resize Outside Angular Zone

```ts
import {fromResize$} from '@scion/toolkit/observable';
import {observeIn, subscribeIn} from '@scion/toolkit/operators';

fromResize$(element)
  .pipe(
    subscribeIn(fn => zone.runOutsideAngular(fn)),
    observeIn(fn => zone.run(fn)),
  )
  .subscribe(entries => console.log(entries[0]?.contentRect));
```

### Filter & Sort an Array Stream with Async Predicates

```ts
import {filterArray, sortArray} from '@scion/toolkit/operators';

users$
  .pipe(
    filterArray(user => isAuthorized$(user)),
    sortArray((a, b) => a.name.localeCompare(b.name)),
  )
  .subscribe(authorizedUsers => console.log(authorizedUsers));
```

### Reactive Local Storage

```ts
import {WebStorage} from '@scion/toolkit/storage';

const storage = new WebStorage(window.localStorage);
storage.observe$<string | undefined>('theme', {emitIfAbsent: true}).subscribe(theme => {
  console.log('Active theme:', theme);
});
storage.put('theme', 'dark'); // Emits to same-document and cross-tab observers
```

### Deep Equality & Pruning `undefined`

```ts
import {Objects, prune} from '@scion/toolkit/util';

const equal = Objects.isEqual({a: [1, 2]}, {a: [2, 1]}, {ignoreArrayOrder: true});
const cleaned = prune({a: 1, b: undefined, c: {d: undefined}}, {recursive: true, pruneIfEmpty: true});
// cleaned => {a: 1}
```

## Key Caveats & Deprecations

- **Deprecated APIs (planned removal in v3.0.0)**:
  - `Arrays.isEqual(...)` -> use `Objects.isEqual(...)` instead.
  - `Dictionaries.withoutUndefinedEntries(...)` -> use `prune(...)` instead.
- **Internal (`@docs-private`) APIs**: `@scion/toolkit/testing` (`ObserveCaptor`, `retryOnError`) and `runSafe` in `@scion/toolkit/util` are marked `@docs-private` for internal SCION use and are not guaranteed public API.
- **`Crypto.digest` requires a secure context**: Only works over HTTPS or `localhost` (`isSecureContext === true`); throws an `Error` otherwise.
- **`fromBoundingClientRect$` layout side effects**: Appends 4 hidden `1px` vertex `div` elements to the target element and uses a constructable `@layer sci-toolkit` stylesheet to ensure the element and `:root` are positioned (`relative` / `absolute`). If you only need size changes, use `fromResize$` instead.
- **`WebStorage` same-document notifications**: Native browser `storage` events only fire across *other* documents/tabs. Always use `storage.put(...)` and `storage.remove(...)` (not `localStorage.setItem` directly) so same-document `observe$` subscribers are notified.
- **`BeanManager` lifecycle constraints**: `registerDecorator(...)` and `registerInitializer(...)` must be called **before** `Beans.start()`. Registering `useValue: undefined` throws `[BeanRegisterError]`.

## Reference Files

Read the detailed reference files as needed:

- [references/rxjs-observable-and-operators.md](references/rxjs-observable-and-operators.md) — Read when using DOM observables (`@scion/toolkit/observable`), RxJS operators (`@scion/toolkit/operators`), or task executors (`@scion/toolkit/common`).
- [references/util-types-crypto-uuid-storage.md](references/util-types-crypto-uuid-storage.md) — Read when using collection/object/math utilities (`@scion/toolkit/util`), utility types (`@scion/toolkit/types`), `UUID`, `Crypto`, `WebStorage`, or internal testing helpers.
- [references/bean-manager.md](references/bean-manager.md) — Read when registering, looking up, decorating, initializing, or destroying singletons with `@scion/toolkit/bean-manager`.
