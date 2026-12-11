# Token reference

All design values live in `src/styles/tokens.css` and reach components through the Tailwind names below (`tailwind.config.js`). Components never use raw colours, the old Tailwind palette, arbitrary values or other radii/shadows; `src/__tests__/design-guard.test.ts` enforces it, `src/__tests__/tokens.test.ts` checks the contrast ratios. A page outside the app (an HTML answer of a `+server.ts` route, served without the app's CSS) has no token classes: it declares `<meta name="color-scheme" content="light dark">` and uses only the browser's system colours (`CanvasText`, `ButtonText` …, also in a shorthand such as `border`) or a `var(--x)` in a `<style>` element, never a literal colour (hex, `rgb()`, `oklch()`).

## Colour

| Tailwind | CSS variable | Light | Dark | Use |
|---|---|---|---|---|
| `canvas` | `--color-canvas` | `#F5F7F8` | `#111518` | page background |
| `surface` | `--color-surface` | `#FFFFFF` | `#1A1F23` | panels, inputs, dialogs |
| `sunken` | `--color-sunken` | `#EBEFF2` | `#242B30` | table heads, muted areas, disabled fields |
| `line` | `--color-line` | `#D3DAE0` | `#3A444C` | decorative dividers and panel borders only |
| `line-strong` | `--color-line-strong` | `#68747F` | `#8693A0` | input, checkbox and secondary button borders (≥ 3:1) |
| `ink` | `--color-ink` | `#161C21` | `#ECEFF2` | text |
| `ink-muted` | `--color-ink-muted` | `#3F4A54` | `#B4BEC7` | secondary text, help texts (≥ 7:1) |
| `accent` | `--color-accent` | `#1B5873` | `#86BFDA` | primary buttons, links, active navigation |
| `accent-strong` | `--color-accent-strong` | `#123F54` | `#B3D8EA` | hover, text on `accent-soft` |
| `accent-soft` | `--color-accent-soft` | `#E3EEF3` | `#172C37` | selected and info backgrounds |
| `on-accent` | `--color-on-accent` | `#FFFFFF` | `#0D1A20` | text on `accent`/`critical` |
| `positive`, `positive-soft` | `--color-positive(-soft)` | `#17542E` / `#E3F1E7` | `#8FD1A5` / `#1C3326` | success |
| `caution`, `caution-soft` | `--color-caution(-soft)` | `#663E00` / `#FBF0DC` | `#F0C27A` / `#3A2C14` | warnings, plausibility checks |
| `critical`, `critical-soft` | `--color-critical(-soft)` | `#8A1C24` / `#FAE6E7` | `#F4A3A8` / `#3D1D20` | errors, destructive actions |
| `focus` | `--color-focus` | `#1B5873` | `#F0C27A` | focus outline |
| `scrim` | `--color-scrim` | `rgb(22 28 33 / .6)` | same | behind dialogs and the mobile menu |

Tailwind's colour theme is replaced by these tokens (plus `transparent` and `current`); the default Tailwind palette does not exist. A bare `border` or `divide-y` takes `line`, placeholders take `ink-muted`. Dark mode follows the system setting (`prefers-color-scheme`); the dark values override the same variables. Tailwind opacity modifiers (`bg-accent/10`) do not work with these variables and are not used.

## Type

| Class | Size | Use |
|---|---|---|
| `text-sm` | 14 px | badges and navigation group labels only |
| `text-base` | 16 px | body, inputs, help texts, buttons (default) |
| `text-lg` | 18 px | page purpose, table captions |
| `text-xl` | 20 px | panel and dialog titles |
| `text-2xl` | 24 px | section titles |
| `text-3xl` | 30 px | page title (h1) |

Below the width at which the menu folds in (`md`), titles are one step smaller (#1623): the page title `text-2xl md:text-3xl`, section titles `text-xl md:text-2xl`.

Font: Inter Variable (`@fontsource-variable/inter`, bundled). Line height 1.5 for text (`--leading-text`), `leading-tight` (1.25) for headings. Amounts, dates and tables use `tabular-nums`.

## Space, shape, depth, motion

| Token | Value | Tailwind |
|---|---|---|
| spacing | 8 px grid: steps 1 (4 px, inside controls only), 2, 4, 6, 8, 10, 12, 16, 20, 24 | `p-4`, `gap-6`, … |
| `--size-header` | 64 px | header height `h-16`; `max-h-below-header` (sticky sidebar) |
| `--radius-control` | 6 px | `rounded-control` (controls, badges, small surfaces) |
| `--radius-panel` | 12 px | `rounded-panel` (panels, dialogs, tables) |
| `--shadow-raised` | `0 2px 8px rgb(0 0 0 / .12)` | `shadow-raised` (menus, toasts) |
| `--shadow-overlay` | `0 12px 32px rgb(0 0 0 / .24)` | `shadow-overlay` (dialogs, drawer) |
| `--duration-fast` | 150 ms | `duration-fast`; `prefers-reduced-motion` turns all motion off |
| focus | `3px solid var(--color-focus)`, offset 2 px | global `:focus-visible` |
| `--illu-line`, `--illu-fill`, `--illu-accent` | ink-muted, sunken, accent | illustrations |

Radii and shadows are replaced as well: only `rounded-control`, `rounded-panel`, `shadow-raised`, `shadow-overlay` (and `shadow-none`) exist.

Rows, filters and tables that switch layout do so by the width of their own region, not the window's (#658): `@container` on the page column or the panel, and Tailwind's container sizes (`@lg`, `@2xl`, `@3xl`, `@4xl`, `@5xl`) instead of `md:`/`lg:`/`xl:`. The window breakpoints stay for the app frame (sidebar, menu, header).

## Components (`src/lib/ui`)

| Area | Components |
|---|---|
| Page frame | `Header`, `Navigation`, `MobileNav`, `NavList`, `Footer`, `PageHeader` (breadcrumb, h1, purpose, actions), `Panel`, `Tabs`, `DetailColumns` (the two columns of a detail page: content and lists wide on the left, master data and related links narrow on the right; below 56rem of its region one below the other, the master data first, #1625) |
| Actions | `Button` (primary, secondary, ghost, danger, danger-ghost; busy: `sunken`, `ink-muted`, `line-strong` in every variant, no opacity, #1182), `IconButton`, `EditDeleteActions` («Bearbeiten» and «Löschen» of a record's page header) |
| Forms | `Field` (label, help, example, error, optional; `more`: the rest of a long help behind «Mehr dazu»), `MoreHelp` (the rest of a long help text, closed at first; a `label` names what stands behind it where that must be seen without opening; `splitHelp` in `field.ts` cuts a text after its first sentences, #1627), `TextInput`, `MoneyInput`, `Select`, `EarlySelect` (keeps a choice made before hydration), `Textarea`, `Checkbox`, `RadioGroup`; `focus-error.ts` (focus the first faulty field) |
| Feedback | `Alert`, `Badge`, `EmptyState`, `ToastRegion` (live region, `addToast` in `$lib/stores`), `SaveStatus`, `ProgressBar`, `DraftNotice` |
| Overlays | `Dialog` (focus trap, Escape, inert background), `ActionDialog` (dialog posting a form action) |
| Lists | `Table`, `Pagination`, `ResultList` (the records of a list page: the heading that counts them, the list, its `Pagination`; its `row` holds the classes of a row's parts, the same in every list: name with its addition, context, amount, status, action, on the phone the amount beside the name, #1626), `FilterBar` (the search and filters of a list in one panel: labels on one line, a field's help below it, the buttons after the fields; on the phone the filters beside the search open behind «Filter», #1622) |
| Wizards | `Stepper`, `WizardNav` |
| Data | `HeatingProfileChart` |
| Icons and illustrations | `Icon` with the names of `icons.ts` (Lucide), `Illustration` with 10 motifs in `illustrations/` (building, apartment, contract, receipts, meter, statement, envelope, done, no results, problem) |

The components are covered by DOM tests in `src/__tests__` (`ui-*.dom.test.ts`, `shell.dom.test.ts`, `heating-profile-chart.dom.test.ts`, …); the dev gallery `/gallery` shows the base components in their states.

