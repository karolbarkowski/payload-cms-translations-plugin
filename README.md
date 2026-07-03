# payload-translations-plugin

A [Payload CMS](https://payloadcms.com) 3.x plugin that adds a **Translations** view to the admin panel: a matrix of localized fields across all locales, with inline editing, auto-save, copy-between-locales and a pluggable auto-translate hook (stubbed for now).

## Usage

```ts
import { buildConfig } from 'payload'
import { translationsPlugin } from 'payload-translations-plugin'

export default buildConfig({
  localization: {
    locales: ['en', 'es', 'de'],
    defaultLocale: 'en',
  },
  plugins: [translationsPlugin()],
})
```

### Options

| Option        | Default                                                              | Description                                                        |
| ------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `collections` | all collections with translatable fields                             | Restrict the view to specific collection slugs                     |
| `fieldTypes`  | `['text', 'textarea', 'email', 'number', 'radio', 'select', 'richText']` | Field types treated as translatable (must also be `localized: true`) |
| `limit`       | `100`                                                                 | Max documents fetched per collection                               |
| `enabled`     | `true`                                                                | Disable without uninstalling                                       |

## The view

Two ways to edit translations, both URL-driven:

- **Per collection** — `/admin/translations?collection=posts` shows every document of the collection with one row per translatable field and one column per locale. The sidebar nav lists all collections that have translatable fields.
- **Per field** — `/admin/translations?collection=posts&field=title` (via the field filter pills) focuses on a single field: one row per document, so a translator can sweep one field across all content.

### Option labels (radio / select)

Radio and select fields translate on two levels:

- **Per-document values** appear as dropdown rows like any other field — the field is localized, so each locale stores its own selected option.
- **Option labels** are the part that actually needs translating for most use cases — but they are defined in the collection config (code), which can't be written back at runtime. The plugin therefore renders each radio/select field **once per collection** as an additional "options" table — one row per option, one text input per locale — with the config-defined label prefilled as the default-locale value, and persists the translations in a hidden storage collection it adds to your config (`translations-plugin-options`): one document per `(collection, fieldPath, optionValue)` with a localized `label`. Saving an empty input removes that locale's translation.

Focusing the view on a radio/select field (`?field=...`) shows **only** its options table — per-document values are hidden there, since translating labels is the point of that mode.

Your frontend can resolve translated option labels by querying the storage collection, e.g. `payload.find({ collection: 'translations-plugin-options', locale, where: { collection: { equals: 'posts' } } })`. Note the collection uses Payload's default access control (authenticated) — override it in your config if the frontend needs public reads.

### Saving model

Saves go through a plugin endpoint (`POST /api/translations-plugin/update`) that uses the Local API with `overrideAccess: false` — the collection's access control, hooks and validation apply exactly as in the document edit view.

Edits are batched **per document + locale**, not per cell, and only *dirty* fields are sent (the server merges stored values for the rest). This matters for two reasons:

1. Payload validates the whole locale on update. With per-cell saves, a document with two required localized fields could never save its first translation — each save would fail because the *other* field is still empty. With dirty-field batching, failed values stay dirty and ride along with the next save, so filling the last required field persists them all.
2. Sending only edited fields guarantees the plugin never overwrites content the user didn't touch (see the rich text notes below).

Validation failures surface per cell: the status dot turns red and its tooltip shows the server's actual error message.

## Rich text (Lexical) integration

`richText` cells embed **the real Lexical editor configured in your Payload config** — not a lookalike. Details and design decisions:

- **How the editor is resolved.** Each cell renders `RenderLexical` from `@payloadcms/richtext-lexical/client`, passing a `schemaPath` like `collection.posts.sampleRichText`. The field config — including its editor features and toolbar, whether from the config-level default editor or a field-level override — is resolved **server-side** through Payload's render-field server function. Note that `RenderLexical` is officially exported but marked `@experimental` by Payload ("may break in minor releases").
- **Peer dependency.** The plugin imports `@payloadcms/richtext-lexical` in its client bundle, so it is declared as a `peerDependency`. Slate-based projects can't use the rich text support (exclude `richText` via the `fieldTypes` option in that case).
- **Controlled value, remount on programmatic change.** The editor runs as a controlled component (`value`/`setValue`), but Lexical only reads its value on mount. Programmatic value changes — the "⧉ copy from locale" and "auto" buttons — therefore bump a per-cell nonce that remounts the editor.
- **Debounced auto-save.** Rich text cells save ~1.2 s after the last edit instead of on blur: Lexical toolbars, link drawers and slash menus constantly steal focus, which makes blur-based saving misfire. Editor initialization (which normalizes an empty/`null` value into an empty editor state) is explicitly *not* treated as an edit, so loading the page never triggers spurious saves.
- **Formatting is preserved end-to-end.** The update endpoint accepts the raw Lexical editor state (JSON) for `richText` fields, so bold/links/etc. survive save → database → reload. The endpoint *also* accepts a plain string for rich text as a fallback — it rebuilds a minimal Lexical document (one paragraph per line). That path is **lossy** and is only used by the auto-translate stub.
- **Plain-text projection.** For search, the "missing translation" counters and the copy-button availability, each rich text value is flattened to plain text (`lexicalToPlainText`). Only the projection is used for bookkeeping — never written back.
- **No accidental data loss.** Because saves only include dirty fields, an untouched rich text value is never round-tripped (and therefore never flattened or re-normalized) by edits to sibling fields.
- **Hidden field label.** The embedded field would render its own label suffixed with the *admin UI* locale (e.g. "— es" in every column), which is wrong in a matrix whose columns are locales — the label is disabled (`field: { label: false }`); the row and column headers identify the cell.
- **Performance.** Every rich text cell makes one server-function round-trip to render its editor (documents × locales calls per page). Fine at moderate scale; for large document sets prefer the focused-field view. Lazy-rendering editors on click is the natural next step if this becomes a bottleneck.

## Architecture

```
src/
├── index.ts                       # plugin: registers the view, nav link, endpoints, storage
├── types.ts                       # plugin options + serialized view data types
├── utils.ts                       # field collection, lexical <-> plain text, path helpers
├── translate.ts                   # auto-translate stub (ONNX/Transformers.js seam)
├── collections/
│   └── TranslationsOptions.ts     # hidden storage for translated option labels
├── endpoints/
│   ├── update.ts                  # batch document update (type-aware value conversion)
│   └── updateOption.ts            # option-label upsert (radio/select)
├── views/TranslationsView.tsx     # RSC: builds the matrix server-side, reads query params
└── components/
    ├── TranslationsNavLink.tsx    # sidebar nav (overview + per-collection links)
    ├── TranslationsTable.tsx      # thin composer: provider + filters + sections
    ├── AutoTranslateButton.tsx    # shared auto-translate action (field-type agnostic)
    ├── FieldsFilter.tsx           # field pills (?field= query param)
    ├── state/
    │   ├── TranslationsProvider.tsx  # store: draft/saved state, batching, save transport, status
    │   ├── keys.ts                   # cell coordinate types + state-map keys
    │   ├── useFieldCell.ts           # connects a document-field × locale cell to the store
    │   ├── useOptionCell.ts          # connects an option-label × locale cell to the store
    │   └── useVisibleCollections.ts  # search / missing-only filters + summary counts
    ├── table/
    │   ├── CollectionSection.tsx  # heading + documents matrix + option-label tables
    │   ├── DocumentsTable.tsx     # documents × locales rows (overview + focused modes)
    │   ├── OptionLabelsTable.tsx  # option labels × locales rows
    │   ├── TranslationsToolbar.tsx # search box, missing-only toggle, counts
    │   ├── EditDocLink.tsx        # row link to the document's edit view
    │   └── styles.ts              # table layout styles
    └── cells/
        ├── editors.ts             # field type → editor cell registry
        ├── LocaleCell.tsx         # cell chrome: editor dispatch + status dot + actions
        ├── OptionLabelCell.tsx    # option × locale cell: label input + status
        ├── StatusDot.tsx          # save-state indicator
        ├── TextCell.tsx           # text, email — drafts while typing, saves on blur
        ├── TextareaCell.tsx       # textarea — drafts while typing, saves on blur
        ├── NumberCell.tsx         # number — drafts while typing, saves on blur
        ├── OptionsCell.tsx        # radio/select value dropdown — saves on change
        ├── RichTextCell.tsx       # embedded Lexical editor — debounced saves (see above)
        └── shared.ts              # editor props, cell styling, status types
```

State and persistence live in `TranslationsProvider`; each cell connects to it through `useFieldCell` / `useOptionCell` and owns the save policy of its field type (blur-save for flat inputs, immediate save for selects, debounced save for rich text). The table components only compose rows and columns. Adding a new field type means writing one editor cell and registering it in `cells/editors.ts`.

## Known limitations

- Fields inside `array` / `blocks`, and groups/tabs that are `localized` as a whole, are skipped — their values aren't one flat value per locale.
- `hasMany` selects and numbers are skipped for the same reason.
- `upload` fields are not supported yet.
- The auto-translate button is a stub (`translate.ts`) that appends the locale code — it's the seam for a real machine-translation integration later.
