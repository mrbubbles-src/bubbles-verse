# @bubbles/markdown-editor

Wrap the editor in the app’s `LanguageProvider` from `@bubbles/ui/components/language-provider` to localize controls, hints, import warnings and previews. Pass a language as the second argument to `convertMarkdownToEditorJs` for localized warnings outside the component. The language never changes block data, entry IDs, slugs or the draft storage scope.

Shared markdown editor package for bubbles-verse apps.

## Current Scope

This package now ships:

- the standalone `serializeToMdx()` utility
- shared slug helpers for segment and path normalization
- the shared `MarkdownEditor` wrapper around EditorJS plus metadata form hooks
- the portal-ref markdown import modal and markdown-to-EditorJS conversion flow
- a live split-pane MDX preview with block-aware bidirectional scroll sync
- the exported default `EditorForm` fallback for app-agnostic entry metadata
- EditorJS image upload helpers backed by the shared [Cloudinary package](../cloudinary/README.md), with the original API and folder options
- stylesheet exports and the shared EditorJS plugin dependency surface

## Available Imports

Use `@bubbles/markdown-editor/import` for server-side Markdown conversion without loading the editor UI. Use `parseMarkdownForImport` to validate the GFM syntax tree against the application's content policy and `convertParsedMarkdown` to convert that same tree. Check warnings and image placeholders before accepting unreviewed content. The importer alone is not an authorization or sanitization boundary.

```ts
import {
  clearCreateDraft,
  clearEditDraft,
  CREATE_DRAFT_KEY,
  createEditorImageUploader,
  DEFAULT_PLUGIN_KEYS,
  EDIT_DRAFT_KEY,
  EditorForm,
  generateSlug,
  joinSlugSegments,
  loadCreateDraft,
  loadEditDraft,
  MarkdownEditor,
  normalizeSlugPath,
  peekCreateDraft,
  peekEditDraft,
  serializeToMdx,
  slugifySegment,
} from '@bubbles/markdown-editor';

import '@bubbles/markdown-editor/styles/editor';
import '@bubbles/markdown-editor/styles/preview';

import {
  createEditorImageUploadResponse,
  isUploadFile,
  resolveCloudinaryErrorResponse,
  uploadEditorImageToCloudinary,
} from '@bubbles/markdown-editor/cloudinary-upload';
import { createCloudinaryUploadRoute } from '@bubbles/markdown-editor/cloudinary-upload-route';
```

For navigation that only inspects or discards drafts, import `peekCreateDraft`, `peekEditDraft`, `clearCreateDraft` and `clearEditDraft` from `@bubbles/markdown-editor/drafts`. This entry point uses the same storage slots and scopes without importing the editor UI.

## `MarkdownEditor`

Shared client wrapper around the reference EditorJS setup from
`to-be-integrated/`.

- keeps EditorJS mounts stable across React dev lifecycles with explicit teardown/re-init sequencing
- tears down the live EditorJS holder in `useLayoutEffect`, which keeps client-side route transitions from tripping browser `removeChild` errors
- tears down and recreates EditorJS explicitly when real configuration changes require it
- avoids replaying the same initial document back into a freshly mounted EditorJS instance, which prevents DOM teardown races in live app mounts
- enables the full 15-tool surface by default
- accepts `plugins` to subset the toolbar without changing the canonical order
- restores the matching draft after hydration. Changing mode or scope starts a new session. Read-only views show the supplied document without draft restoration or import controls
- autosaves create/edit drafts into one active local slot per mode while storing the owning route scope inside the payload
- accepts optional `draftStorageScope` so apps can detect whether the active slot belongs to the current entity before replacing it
- exports the draft load/clear helpers plus the base storage keys for shells or fullscreen preview routes that need to react to the current local draft state
- imports `.md`, `.mdx`, and `.markdown` files through the portal-ref modal flow
- previews converted block counts, image placeholders, and import warnings. Only the latest file selection is applied. A failed import stays open for retry
- renders the current EditorJS output with the shared stored Markdown renderer
- uses a client-safe preview component registry so markdown image blocks work inside the client-rendered editor preview
- keeps editor and preview scroll positions aligned by shared block ids
- renders a custom metadata form through `renderForm`, or falls back to `EditorForm`
- forwards image uploads through an app-provided `imageUploader`
- forwards saved editor state through `onChange`
- returns serialized submit payloads through `onSuccess`
- lets the default form derive path-like slugs through `slugStrategy`

```tsx
<MarkdownEditor />
```

```tsx
<MarkdownEditor
  draftStorageScope="vault-entry:create"
  imageUploader={uploadImage}
  onSuccess={(entry) => saveEntry(entry)}
  plugins={['paragraph', 'header', 'list', 'image']}
  slugStrategy={({ context, title }) => [context?.section, title]}
  slugStrategyContext={{ section: 'vault' }}
/>
```

The editor header includes the same import affordances as `portal-ref`:

- drag a `.md`, `.mdx`, or `.markdown` file onto the dashed drop surface
- or use the import button to open the modal file picker
- review converted block counts and warnings before replacing the current entry

Imported text such as `Use &lt;T&gt; here` displays as `Use <T> here` in the
editor and preview. Formatting and links stay active. The first H1 supplies a
plain-text title, and fenced code and image captions retain their text values.
List items keep a blank line between paragraphs, including in child items.
The preview warns when importing changes the numbering, nesting style, or
order of paragraphs and child lists. If a list item contains a code
block, quote, or table, the import preview names the skipped block types before
you confirm. Move those blocks outside the list in the source to import them.

```tsx
<MarkdownEditor
  draftStorageScope={`vault-entry:${existingEntry.id}`}
  initialData={{
    content: existingEntry.editorContent,
    description: existingEntry.description,
    slug: existingEntry.slug,
    status: existingEntry.status,
    tags: existingEntry.tags,
    title: existingEntry.title,
  }}
  isEditMode
  onSuccess={(entry) => saveEntry(entry)}
  renderForm={({ editorContent, editorOutput, editorReady, initialData }) => (
    <VaultEntryForm
      editorContent={editorContent}
      editorOutput={editorOutput}
      editorReady={editorReady}
      initialData={initialData}
    />
  )}
/>
```

### Default `EditorForm`

`MarkdownEditor` renders `EditorForm` automatically when `renderForm` is not provided.

- field state is managed through `react-hook-form`
- the default package form is composed with shadcn/ui `Field` primitives
- title is derived from the first H1 block in the editor content
- slug auto-follows the derived title until the author edits it manually
- slugs are normalized as paths, so app strategies can safely return `section/title`-style values
- description, tags, and status (`published` | `unpublished`) stay package-level
- by default create mode uses `editor-create-draft` and edit mode uses `editor-edit-draft`
- for concurrent sessions, pass a stable `draftStorage` adapter with `load`, `save` and `clear` and a distinct `draftStorageScope` per document. The adapter owns storage, including empty loads and successful submit cleanup. The editor captures pending typing when focus leaves the document. Failed submits keep the draft.
- `draftStorageScope` is stored alongside the active draft payload so apps can detect foreign drafts and warn before replacing them
- pass `draftMetadata` for app-owned string fields such as a category ID. Scoped draft loaders return those fields alongside the content.
- a saved slug or legacy draft permalink survives reopening. New drafts remember which slugs should still follow the title or slug strategy.
- clearing all tags persists an empty list in the local draft
- the default metadata form opts out of React Compiler memoization so controlled fields reflect each keystroke
- successful submits clear the matching draft and stop stale post-submit rewrites. A failed save keeps the form editable and resumes draft writes. Scoped clear calls leave other owners untouched. Omit the scope only when explicitly discarding the active slot
- loading a new `initialData` session resets form-local overrides instead of relying on a remount key
- apps can shape the default-form slug through `slugStrategy` and optional `slugStrategyContext`
- submit calls `onSuccess` with `{ title, slug, description, tags, status, editorContent, serializedContent, isEditMode }`
- the package TypeScript config also checks `tests/`, so local editor warnings in test files should match `tsc --noEmit`

Use the package form when your app only needs shared entry metadata:

- `title`
- `description`
- `slug`
- `status`
- `tags`

Use `renderForm` when your app needs extra domain-specific fields such as:

- category trees
- product- or project-specific metadata
- review or workflow states
- anything beyond the shared metadata contract

`renderForm` only replaces the **Metadatenformular**. It does not replace the shared EditorJS shell, import flow, preview, serializer, or renderer contract.

You can also import and render the default form directly:

```tsx
<EditorForm
  editorContent={editorContent}
  editorOutput={editorOutput}
  editorReady={editorReady}
  initialData={initialData}
  isEditMode={isEditMode}
  onSuccess={(entry) => saveEntry(entry)}
/>
```

## Metadata fields

Pass `slugPrefix` to allow changes only to the last segment. The form submits the full path. Pass `existingSlug` for the current category to preserve an older URL until the last segment changes. Validate the full path on the server.

Pass `tagSuggestions` to enable the multi-select and custom tags. The app supplies and persists the suggestions. Without this option, tags use the standard comma-separated field.

## Slug helpers

Use the exported helpers when an app needs the exact same slug normalization as the package form.

```ts
const slug = generateSlug('Grüß&nbsp;Gott');
// "gruess-gott"
```

```ts
const pathSlug = joinSlugSegments(['2026', '04', 'Grüß Gott']);
// "2026/04/gruess-gott"
```

Typical app-side strategy patterns:

```ts
const blogSlug = ({ context, title }: MarkdownEditorSlugStrategyInput) => [
  String(context?.year ?? ''),
  String(context?.month ?? ''),
  title,
];
```

```ts
const vaultSlug = ({ context, title }: MarkdownEditorSlugStrategyInput) => [
  String(context?.mainCategory ?? ''),
  String(context?.subCategory ?? ''),
  title,
];
```

```ts
const portfolioSlug = ({ title }: MarkdownEditorSlugStrategyInput) => [
  'projects',
  title,
];
```

These strategies stay app-owned. The package only normalizes segments and joins the final path safely.

## Bild-Uploads

Für neue Integrationen ist der Ziel-Schnitt:

- eine app-lokale Next-Route pro App
- ein kleiner Shared-Client-Uploader aus dem Package
- ein kleiner Shared-Cloudinary-Helper aus dem Package

Die Shared-Helper erwarten die Repo-Standard-Env-Variablen:

```env
NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME
NEXT_PUBLIC_CLOUDINARY_API_KEY
CLOUDINARY_API_SECRET
```

### Client-Uploader

```ts
const uploadImage = createEditorImageUploader({
  endpoint: '/api/image-upload',
  imageFolder: 'vault/editor',
});
```

Der Client-Helper normalisiert Blob-basierte EditorJS-Uploads vor dem `fetch` zu echten `File`-Objekten mit stabilem Dateinamen. Das hält den Multipart-Body näher am Referenzpfad und vermeidet Unterschiede zwischen Datei-, Clipboard- und Drag-and-drop-Uploads.

Der Server-Helper nutzt den offiziell signierten Cloudinary Upload-API-Request direkt per `fetch`, statt sich auf den SDK-Streampfad zu verlassen. Das ist im Monorepo wichtig, weil dieselbe Datei unter Bun über den SDK-Streampfad als unsigned fehlklassifiziert werden konnte, während der signierte REST-Upload stabil funktioniert.

Die vollständigen technischen Findings dazu stehen in
[docs/operations/image-upload-findings.md](./docs/operations/image-upload-findings.md).

### App-lokale Route

Minimaler Route-Handler mit app-seitiger Folder-Validierung:

```ts
import { NextResponse } from 'next/server';

import {
  createEditorImageUploadResponse,
  isUploadFile,
  resolveCloudinaryErrorResponse,
  uploadEditorImageToCloudinary,
} from '@bubbles/markdown-editor/cloudinary-upload';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('image');
    const folder = formData.get('imageFolder');

    if (!isUploadFile(file)) {
      return NextResponse.json(
        { message: 'No file uploaded.', success: 0 },
        { status: 400 }
      );
    }

    if (typeof folder !== 'string' || !folder.trim()) {
      return NextResponse.json(
        { message: 'Missing imageFolder field.', success: 0 },
        { status: 400 }
      );
    }

    const uploadResult = await uploadEditorImageToCloudinary(file, {
      folder,
    });

    return NextResponse.json(createEditorImageUploadResponse(uploadResult));
  } catch (error) {
    const { message, status } = resolveCloudinaryErrorResponse(error);
    return NextResponse.json({ message, success: 0 }, { status });
  }
}
```

`createCloudinaryUploadRoute` stays available as a convenience wrapper when an app wants the same behavior with even less route code, but die bevorzugte Richtung ist die app-lokale dünne Route plus Shared-Helper.

## `serializeToMdx`

Converts EditorJS `OutputData` into the MDX dialect consumed by
`@bubbles/markdown-renderer`.

Server code can import `serializeToMdx` from
`@bubbles/markdown-editor/serialize-to-mdx` without loading the editor UI.

The split-pane preview renders the serialized content synchronously with `renderStoredMarkdown` and the client-side preview components. After each edit, scroll sync uses the new content and its block IDs while the pane stays mounted. Each sync reads the current preview blocks once, matches the first occurrence of each ID in editor order and falls back to relative scroll position for missing targets.

New Markdown imports record their origin in the EditorJS block tunes. Saving or reopening an imported paragraph, heading, list or table preserves escaped punctuation as literal text. The import dialog and rich-text tools supply actual formatting and links. Existing blocks and new manually created blocks continue to accept Markdown shortcuts such as backticks and bare URLs.

Toggle blocks group the following `data.items` positions in the saved block list. Inner toggles consume their own portion of that range, so collapsing an inner toggle hides its children and leaves following siblings visible.

The serializer preserves the current security boundary from the reference implementation:

- escapes `{` and `}` before MDX serialization
- only expands explicitly allowlisted inline component shortcodes
- rejects malformed shortcode JSON props and falls back to plain text
- normalizes rich-text HTML line breaks to `<br />` and preserves literal text in code samples and component props such as captions, filenames, and checklist data
- rewrites raw inline HTML `class="..."` attributes to `className="..."` so the compiled MDX does not emit React DOM warnings
- optionally accepts `headingAnchorIdsByBlockId` so heading wrapper elements expose stable hash targets for TOC links
- forwards optional code block `filename` metadata to `MarkdownCodeBlock`
- extracts first-line code metadata such as `// @filename app/layout.tsx` before rendering the code block

Legacy demo shortcodes such as `FormBeispiel` are intentionally not part of the shared package contract.

String props for embedded MDX components are serialized as MDX expressions so quotes in captions, embed URLs, and image metadata do not break the generated output. Table cells are normalized before GFM row construction so pipes and newlines cannot corrupt the table shape.

Serializer regression coverage lives in `tests/serializer/` with shared block fixtures in `tests/serializer/fixtures/blocks.ts`.

```ts
const mdx = serializeToMdx({
  blocks: [
    {
      id: 'intro',
      type: 'paragraph',
      data: { text: 'Hello <span class="inline-code">world</span>' },
    },
  ],
});
```

```ts
const mdxWithAnchors = serializeToMdx(
  {
    blocks: [
      {
        id: 'intro-heading',
        type: 'header',
        data: { level: 2, text: 'Intro' },
      },
    ],
  },
  {
    headingAnchorIdsByBlockId: {
      'intro-heading': 'intro-heading-anchor',
    },
  }
);
```

## Tests

Run the package suite directly:

```bash
bun run --cwd packages/markdown-editor test
```

Type-check and lint the package directly:

```bash
bun run --cwd packages/markdown-editor typecheck
bun run --cwd packages/markdown-editor lint src tests --max-warnings=0
```

Draft persistence now keeps exactly one active create draft and one active edit draft. The package stores those in the simplified localStorage keys `editor-create-draft` and `editor-edit-draft`. Each save replaces the active slot before removing legacy keys. If storage is full, the previous draft remains available to restore.

Or from the monorepo root:

```bash
bun run test
```
