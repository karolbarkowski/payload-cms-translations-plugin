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
├── index.ts                       # plugin: registers the view, nav link and update endpoint
├── types.ts                       # plugin options + serialized view data types
├── utils.ts                       # field collection, lexical <-> plain text, path helpers
├── translate.ts                   # auto-translate stub (ONNX/Transformers.js seam)
├── endpoints/update.ts            # batch update endpoint (type-aware value conversion)
├── views/TranslationsView.tsx     # RSC: builds the matrix server-side, reads query params
└── components/
    ├── TranslationsNavLink.tsx    # sidebar nav (overview + per-collection links)
    ├── TranslationsTable.tsx      # client table: state, saving, filtering, editor dispatch
    ├── FieldsFilter.tsx           # field pills (?field= query param)
    └── cells/                     # one editor component per field type
        ├── TextCell.tsx           # text, email
        ├── TextareaCell.tsx
        ├── NumberCell.tsx
        ├── OptionsCell.tsx        # radio, select
        ├── RichTextCell.tsx       # embedded Lexical editor (see above)
        └── shared.ts              # shared editor props + input styling
```

The table itself only decides *which* editor component to render per field type; each cell component owns its editor markup.

## Known limitations

- Fields inside `array` / `blocks`, and groups/tabs that are `localized` as a whole, are skipped — their values aren't one flat value per locale.
- `hasMany` selects and numbers are skipped for the same reason.
- `upload` fields are not supported yet.
- The auto-translate button is a stub (`translate.ts`) that appends the locale code — it's the seam for a real machine-translation integration later.
