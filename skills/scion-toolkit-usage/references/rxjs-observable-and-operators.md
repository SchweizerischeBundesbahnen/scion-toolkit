# RxJS Observables, Operators & Task Executors

Covers `@scion/toolkit/observable`, `@scion/toolkit/operators`, and `@scion/toolkit/common`.

---

## `@scion/toolkit/observable`

DOM-observer wrappers returning RxJS `Observable`s. All four observables never complete and automatically disconnect their underlying native observer on unsubscribe.

| Function | Signature | Behavior & Notes |
| --- | --- | --- |
| `fromResize$` | `fromResize$(element: Element, options?: ResizeObserverOptions): Observable<ResizeObserverEntry[]>` | Wraps `ResizeObserver`. Emits current size on subscribe, then on every resize. |
| `fromIntersection$` | `fromIntersection$(element: Element, options?: IntersectionObserverInit): Observable<IntersectionObserverEntry[]>` | Wraps `IntersectionObserver`. Emits current intersection state on subscribe, then on changes. |
| `fromMutation$` | `fromMutation$(element: Node, options?: MutationObserverInit): Observable<MutationRecord[]>` | Wraps `MutationObserver`. Emits when observed DOM mutations occur. |
| `fromBoundingClientRect$` | `fromBoundingClientRect$(element: HTMLElement): Observable<DOMRect>` | Observes both position (relative to viewport) and size using `IntersectionObserver` + `ResizeObserver`. Emits current `DOMRect` on subscribe, then distinct `DOMRect` changes. |

### `fromBoundingClientRect$` Notes

- Uses a constructable stylesheet (`@layer sci-toolkit`) to position `:root` (`position: absolute; inset: 0;`) and the observed element (`position: relative`) if it is `static`.
- Appends 4 hidden `1px × 1px` vertex `div` elements (`pointer-events: none`) to `element` to detect movement even when partially scrolled out of view; all vertices and attributes are cleaned up on unsubscribe.
- Prefer `fromResize$` if you only need size changes.

```ts
import {fromResize$, fromIntersection$, fromMutation$, fromBoundingClientRect$} from '@scion/toolkit/observable';

const resizeSub = fromResize$(el, {box: 'border-box'}).subscribe(entries => {
  console.log(entries[0]?.borderBoxSize);
});

const intersectSub = fromIntersection$(el, {threshold: 1}).subscribe(entries => {
  console.log('Fully visible:', entries.at(-1)?.isIntersecting);
});

const mutationSub = fromMutation$(el, {attributes: true, childList: true}).subscribe(records => {
  console.log('Mutations:', records.length);
});

const rectSub = fromBoundingClientRect$(el).subscribe(rect => {
  console.log(rect.top, rect.left, rect.width, rect.height);
});
```

---

## `@scion/toolkit/operators`

| Operator | Signature | Behavior |
| --- | --- | --- |
| `filterArray` | `filterArray<T, S extends T>(predicate?: (item: T) => item is S): OperatorFunction<T[] \| readonly T[], S[]>`<br>`filterArray<T>(predicate?: (item: T) => Observable<boolean> \| Promise<boolean> \| boolean): OperatorFunction<T[] \| readonly T[], T[]>` | Filters elements in an emitted array. Supports sync booleans, `Promise<boolean>`, and `Observable<boolean>`. Passing `undefined` matches all items. For async predicates, waits for all predicates to emit or complete; errored or empty-completed predicates evaluate to `false` without erroring the outer stream. |
| `mapArray` | `mapArray<I, P>(projectFn: (item: I) => P): OperatorFunction<I[] \| readonly I[], P[]>` | Maps each item in the emitted array via `projectFn`. |
| `sortArray` | `sortArray<T>(comparator: (item1: T, item2: T) => number): OperatorFunction<T[] \| readonly T[], T[]>` | Returns a **new** sorted copy (`[...items].sort(comparator)`) without mutating the source array. |
| `combineArray` | `combineArray<T>(): OperatorFunction<Array<Observable<T[]>>, T[]>` | Switches to `combineLatest` over the most recently emitted array of `Observable<T[]>` and flattens the resulting arrays into `T[]`. Emits `[]` when source emits an empty array. |
| `distinctArray` | `distinctArray<T>(keySelector?: (item: T) => any): OperatorFunction<T[] \| readonly T[], T[]>` | Removes duplicates from each emitted array using `Arrays.distinct(items, keySelector)` (defaults to `identity`). |
| `bufferUntil` | `bufferUntil<T>(closingNotifier$: Observable<any> \| Promise<any>): MonoTypeOperatorFunction<T>` | Buffers source emissions until `closingNotifier$` resolves, emits, or completes. Replays buffered values individually in order, then mirrors source directly. Never re-opens once closed. |
| `tapFirst` | `tapFirst<T>(tapFn: (value?: T) => void, scheduler?: SchedulerLike): MonoTypeOperatorFunction<T>` | Invokes `tapFn` only for the first emitted item (`index === 0`), optionally scheduled on `scheduler` (note: when `scheduler` is provided, `tapFn` is invoked without the emitted `value`). |
| `observeIn` | `observeIn<T>(fn: (doContinue: () => void) => void): MonoTypeOperatorFunction<T>` | Runs downstream operators and subscriber callbacks (`next`, `error`, `complete`) inside `fn`. `fn` **must** invoke `doContinue()`. Ideal for entering/leaving Angular `NgZone` or `requestAnimationFrame`. |
| `subscribeIn` | `subscribeIn<T>(fn: (doSubscribe: () => void) => void): MonoTypeOperatorFunction<T>` | Runs subscription to the upstream source inside `fn`. `fn` **must** invoke `doSubscribe()`. |
| `serializeExecution` | `serializeExecution<IN, OUT>(fn: (value: IN) => Observable<OUT> \| Promise<OUT>): OperatorFunction<IN, OUT>` | Equivalent to `mergeMap(fn, 1)`: executes `fn` sequentially, processing the next source emission only after the previous Promise/Observable settles. |

### Examples

```ts
import {bufferUntil, filterArray, mapArray, observeIn, serializeExecution, subscribeIn} from '@scion/toolkit/operators';
import {startWith, skip} from 'rxjs/operators';

// Async filterArray emitting incrementally as predicates resolve:
items$
  .pipe(
    filterArray(item => isVisible$(item).pipe(startWith(false))),
    skip(1),
    mapArray(item => item.id),
  )
  .subscribe(ids => console.log(ids));

// Buffer events until initialization Promise completes:
events$
  .pipe(bufferUntil(appInitializedPromise))
  .subscribe(event => handleEvent(event));

// Serialize async saves in strict arrival order:
saveRequests$
  .pipe(serializeExecution(req => saveToServer(req)))
  .subscribe(result => console.log('Saved:', result));

// Subscribe outside Angular zone, observe emissions back inside Angular zone:
source$
  .pipe(
    subscribeIn(fn => ngZone.runOutsideAngular(fn)),
    observeIn(fn => ngZone.run(fn)),
  )
  .subscribe(value => updateView(value));
```

---

## `@scion/toolkit/common`

Serial async task executors.

| Class | Methods | Behavior |
| --- | --- | --- |
| `SingleTaskExecutor` | `submit<T>(task: () => Promise<T>): Promise<T>`<br>`destroy(): void` | Executes tasks sequentially (FIFO). Only one task runs at a time; concurrent submissions are queued. Schedules via `asapScheduler` so tasks submitted right before `destroy()` in the same call stack are discarded. Errors reject only that task's Promise and do not break subsequent tasks. |
| `LatestTaskExecutor` | `submit(task: () => Promise<void>): void`<br>`destroy(): void` | Executes at most one task at a time with a **queue size of 1**. Submitting a new task while one is running replaces any previously queued (not yet started) task. `destroy()` discards any pending task. |

### Example

```ts
import {SingleTaskExecutor, LatestTaskExecutor} from '@scion/toolkit/common';

// FIFO queue returning results:
const serialExecutor = new SingleTaskExecutor();
const result = await serialExecutor.submit(() => writeRecord(data));
serialExecutor.destroy();

// Keep only the most recent pending refresh while one is in flight:
const refreshExecutor = new LatestTaskExecutor();
refreshExecutor.submit(() => reloadView());
refreshExecutor.destroy();
```
