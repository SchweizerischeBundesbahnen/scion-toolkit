# BeanManager (`@scion/toolkit/bean-manager`)

`BeanManager` provides a framework-agnostic singleton registry / lightweight IoC container. The default global instance is exported as `Beans`.

```ts
import {
  Beans,
  BeanManager,
  type AbstractType,
  type BeanDecorator,
  type BeanInstanceConstructInstructions,
  type BeanManagerConfig,
  type Initializer,
  type InitializerFn,
  type PreDestroy,
  type Registration,
  type Type,
} from '@scion/toolkit/bean-manager';
```

## Registration Strategies

A bean symbol can be a class (`Type<T>`), abstract class (`AbstractType<T>`), or JavaScript `symbol`.

| Strategy | Example | Notes |
| --- | --- | --- |
| Shorthand class | `Beans.register(ConsoleLogger)` | Symbol and class are identical. |
| `useClass` | `Beans.register(Logger, {useClass: ConsoleLogger})` | Instantiates via `new ConsoleLogger()`. |
| `useValue` | `Beans.register(CONFIG, {useValue: {debug: true}})` | Static value. Passing `undefined` throws `[BeanRegisterError]`. |
| `useFactory` | `Beans.register(Logger, {useFactory: () => new ConsoleLogger()})` | Calls factory function on construction. |
| `useExisting` | `Beans.register(Logger, {useExisting: ConsoleLogger})` | Aliases another registered bean. |

### `BeanInstanceConstructInstructions<T>` Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `useClass` / `useValue` / `useFactory` / `useExisting` | *(one required unless shorthand)* | `useClass: symbol` | Exactly one strategy may be specified. |
| `eager` | `boolean` | `false` | Construct eagerly during `start()` (or immediately if registered after eager construction). Default is lazy on first lookup. |
| `multi` | `boolean` | `false` | Allow multiple beans under the same symbol (returned in registration order by `all()`). Cannot mix `multi` and non-`multi` on the same symbol. |
| `destroyOrder` | `number` | `0` | Lower values are destroyed first on `destroy()`. Ties are broken in reverse construction order. |

- `Beans.register(symbol, instructions?)`: Registers a bean and returns `Registration` (`{unregister(): void}`). For non-`multi` beans, replaces and disposes any existing bean under the same symbol.
- `Beans.registerIfAbsent(symbol, instructions?)`: Registers only if no bean is currently registered under `symbol`.

## Looking Up Beans

| Method | Signature | Behavior |
| --- | --- | --- |
| `Beans.get` | `get<T>(symbol, orElse?: {orElseGet?: T; orElseSupply?: () => T}): T` | Returns the single bean. Throws `[NullBeanError]` if absent (unless `orElse` provided) or `[MultiBeanError]` if multiple beans are registered. |
| `Beans.opt` | `opt<T>(symbol): T \| undefined` | Returns the bean if present, or `undefined`. Throws `[MultiBeanError]` if multiple beans are registered. |
| `Beans.all` | `all<T>(symbol): T[]` | Returns all beans registered under `symbol` (or `[]` if none). Detects circular construction (`[BeanConstructError]`). |

## Decorating Beans

Intercept bean methods/properties by registering a `BeanDecorator<T>` **before** `Beans.start()`:

```ts
import {Beans, type BeanDecorator} from '@scion/toolkit/bean-manager';

class LoggerDecorator implements BeanDecorator<Logger> {
  public decorate(bean: Logger): Logger {
    return {
      log: (msg: string) => bean.log(`[DECORATED] ${msg}`),
    };
  }
}

Beans.register(Logger, {useClass: ConsoleLogger});
Beans.registerDecorator(Logger, {useClass: LoggerDecorator});
```

Multiple decorators on the same symbol are applied in registration order. Supports `{useValue}`, `{useClass}`, or `{useFactory}`.

## Initializers & Runlevels

Register startup tasks (`InitializerFn = () => Promise<void>` or classes implementing `Initializer`) **before** `Beans.start()`. Lower runlevels (`>= 0`) execute before higher runlevels; initializers in the same runlevel run in parallel (`Promise.all`).

```ts
// Function initializer (default runlevel 0)
Beans.registerInitializer(async () => {
  await loadConfig();
});

// Explicit runlevel with function, class implementing Initializer, or existing bean
Beans.registerInitializer({useFunction: async () => connect(), runlevel: 1});
Beans.registerInitializer({useClass: MigrationInitializer, runlevel: 2});
Beans.registerInitializer({useExisting: AuthService, runlevel: 3});

// React when a specific runlevel is entered (do NOT await before Beans.start() in the same flow)
void Beans.whenRunlevel(2).then(() => console.log('Entered runlevel 2'));

// Start the BeanManager (eager beans run after all initializers by default)
await Beans.start({
  initializerDefaultRunlevel: 0,
  eagerBeanConstructRunlevel: 4, // optional override
});
```

## Cleanup & `PreDestroy`

Beans created with `useClass` or `useFactory` that implement `PreDestroy` have `preDestroy()` invoked when unregistered, replaced, or when `Beans.destroy()` is called:

```ts
import {Beans, type PreDestroy} from '@scion/toolkit/bean-manager';

class SocketService implements PreDestroy {
  public preDestroy(): void {
    this.close();
  }
}

const reg = Beans.register(SocketService, {destroyOrder: -10});
// Later:
reg.unregister(); // calls preDestroy()
// Or shut down everything (clears beans, decorators, initializers, resets started state):
Beans.destroy();
```
