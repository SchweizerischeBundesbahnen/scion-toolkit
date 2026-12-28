# Theming, Icons & Localization Reference

---

## Theming & Design Tokens (`@scion/components` Sass)

Load the built-in `scion-light` and `scion-dark` themes in `src/styles.scss`:

```scss
@use '@scion/components';
```

### Theme Selection

By default, the theme follows the user's OS `prefers-color-scheme`. To force a theme manually, set `sci-theme` on `<html>`:

```html
<html sci-theme="scion-dark">
```

### Custom Themes

Pass `$themes` when loading `@scion/components`. Unspecified tokens are inherited from the built-in theme matching `color-scheme` (`light` or `dark`):

```scss
@use '@scion/components' with (
  $themes: (
    light: (
      color-scheme: light,
      --sci-color-accent: #0055cc,
    ),
    dark: (
      color-scheme: dark,
      --sci-color-accent: #66aaff,
    ),
  )
);
```

### Key Semantic Tokens

- **Accent & status:** `--sci-color-accent`, `--sci-color-accent-inverse`, `--sci-color-background-accent`, `--sci-color-positive`, `--sci-color-negative`, `--sci-color-notice` (plus `-inverse` and `-background-*` variants).
- **Surfaces:** `--sci-color-background-primary`, `--sci-color-background-secondary` (`-hover`, `-selected`), `--sci-color-background-elevation` (`-hover`), `--sci-color-background-input` (`-disabled`).
- **Borders:** `--sci-color-border`, `--sci-color-border-subtle`, `--sci-color-border-subtlest`, `--sci-color-border-strong`.
- **Text:** `--sci-color-text`, `--sci-color-text-subtle`, `--sci-color-text-subtlest`.
- **Elevation & radii:** `--sci-elevation`, `--sci-corner` (`5px`), `--sci-corner-small` (`4px`).
- **Named palettes:** `--sci-color-gray-50` through `--sci-color-gray-900`, plus named color ramps and static colors (`--sci-static-color-white`, etc.).

---

## Icons (`@scion/components/icon`)

Exports: `SciIconComponent`, `provideIconProvider`, `SciIconProviderFn`, `SciIconFontComponent`.

### Loading SCION Icons

SCION components use built-in icons prefixed with `scion:`. Load via CDN or self-host `@scion/icons`:

```scss
// Option 1: CDN
@import url('https://cdn.jsdelivr.net/npm/@scion/icons/scion-icon-font.css');

// Option 2: Self-hosted (`npm install @scion/icons`)
@use '@scion/icons/scion-icon-font.css';
```

If using a Content Security Policy with the CDN, allow `https://cdn.jsdelivr.net/npm/@scion/icons/` in `font-src` and `style-src`.

### `<sci-icon>` Component

Pass the icon name as plain text slotted content (only a text node is allowed; sets `[attr.icon]` on host). Default size is `1em`; override with `--sci-icon-size` or `font-size`.

```html
<sci-icon>home</sci-icon>
```
```scss
sci-icon { --sci-icon-size: 16px; }
```

### Registering Custom Icon Providers (`provideIconProvider`)

Returns `EnvironmentProviders` (register in `ApplicationConfig.providers` or route `providers`). Providers run in registration order and return a `ComponentType<unknown>`, `SciComponentDescriptor`, or `undefined` to delegate to the next provider. If no provider handles an icon, SCION falls back to Material Symbols / Material Icons font ligatures.

Always return `undefined` for `icon.startsWith('scion:')` unless intentionally overriding built-in SCION icons.

```ts
import {inputBinding} from '@angular/core';
import {provideIconProvider, SciIconFontComponent} from '@scion/components/icon';
import {SciComponentDescriptor} from '@scion/components/common';

// Using a custom icon font via SciIconFontComponent
export const appConfig = {
  providers: [
    provideIconProvider((icon: string): SciComponentDescriptor | undefined => {
      if (icon.startsWith('scion:')) {
        return undefined;
      }
      return {
        component: SciIconFontComponent,
        bindings: [
          inputBinding('fontFamily', () => 'my-icon-font'),
          inputBinding('ligature', () => icon),
        ],
      };
    }),
  ],
};
```

> **Note:** When using `@scion/workbench`, register icon providers via `provideWorkbench(...)` instead of calling `provideIconProvider` directly.

---

## Localization (`@scion/components/text` & `SCI_LOCALE`)

Exports from `@scion/components/text`: `provideTextProvider`, `SciTextProviderFn`, `Translatable`, `text`, `SciTextPipe`.

### Locale (`SCI_LOCALE` from `@scion/components/common`)

`SCI_LOCALE` is a root-provided `WritableSignal<string>` initialized from `LOCALE_ID` (used for number and date formatting). Change it at runtime and register Angular locale data at startup:

```ts
import {inject, provideEnvironmentInitializer} from '@angular/core';
import {registerLocaleData} from '@angular/common';
import localeDeCH from '@angular/common/locales/de-CH';
import {SCI_LOCALE} from '@scion/components/common';

// At bootstrap:
provideEnvironmentInitializer(() => registerLocaleData(localeDeCH));

// At runtime:
inject(SCI_LOCALE).set('de-CH');
```

### Registering a Text Provider (`provideTextProvider`)

Returns `EnvironmentProviders` (register in `ApplicationConfig.providers` or route `providers`).

```ts
import {inject} from '@angular/core';
import {toSignal} from '@angular/core/rxjs-interop';
import {provideTextProvider} from '@scion/components/text';
import {MaybeSignal} from '@scion/components/common';

provideTextProvider((key: string, params: Record<string, string>): MaybeSignal<string> | undefined => {
  if (key.startsWith('scion:')) {
    return undefined; // Keep built-in SCION texts unless overriding them
  }
  return toSignal(inject(MyTranslateService).stream(key, params), {initialValue: ''});
});
```

### `Translatable` Syntax

- `'%key'` — Translation key (`%` stripped before passing to providers).
- `'%key;param1=value1;param2=value2'` — Translation key with matrix interpolation parameters (escape literal semicolons in values with `\\;`).
- `'Plain text'` — Returned verbatim.

### Resolving Text in TypeScript (`text()`) and Templates (`sciText`)

`text(translatable, options?)` returns a `Signal<string>`. Must be called in an injection context (or pass `{injector}`) and outside a reactive context.

```ts
import {text} from '@scion/components/text';

const greeting = text('%greeting', {params: {name: 'Alice'}});
// or: text('%greeting;name=Alice')
```

In templates, `sciText` pipe returns a `Signal<string>`:

```html
@let label = '%save.label' | sciText;
<button>{{label()}}</button>
```

### Built-In SCION Component Translation Keys

| Key | Default English Text |
|---|---|
| `scion:components:clear.tooltip` | `Clear` |
| `scion:components:datasource_error.message` | `Unable to load data.` |
| `scion:components:no.value` | `No` |
| `scion:components:no_items.message` | `No items found.` |
| `scion:components:retry.action` | `Retry` |
| `scion:components:type_to_filter.action` | `Type to filter` |
| `scion:components:yes.value` | `Yes` |
