# @bubbles/markdown-renderer

Wrap the article or preview in the shared `LanguageProvider` to select German or English for its controls. Author text, image captions and code stay as written.

Shared MDX building blocks, runtime rendering, and renderer-only CSS for bubbles-verse apps.

The package now prefers explicit safety and reference parity for:

- markdown images backed by Cloudinary or direct `url` fallbacks
- external links limited to safe protocols
- editor preview integration that can reuse the shared default component map
- code blocks highlighted with the repo-standard Catppuccin light/dark themes

## Current Scope

Stories 2.1 to 2.3 port the default `Markdown*` components, the typed `defaultComponents` map, the runtime `<MdxRenderer>` component, and the standalone `renderer.css` stylesheet export.

## Available Imports

```ts
import {
  defaultComponents,
  MarkdownAlerts,
  MarkdownChecklist,
  MarkdownCodeBlock,
  MarkdownEmbed,
  MarkdownImage,
  MarkdownLink,
  MarkdownToggle,
  MdxRenderer,
  previewComponents,
} from '@bubbles/markdown-renderer';

import '@bubbles/markdown-renderer/styles/renderer';
```

The stylesheet export defines the renderer syntax-highlighting variables and inline-code treatment without importing any editor toolbar or split-pane CSS.

## Runtime Rendering

```tsx
import { MdxRenderer } from '@bubbles/markdown-renderer';

export function ArticleBody({ content }: { content: string }) {
  return <MdxRenderer content={content} />;
}
```

For cross-app previews, pass `articlePreview={{ origin, path }}` to `MdxRenderer` from `@bubbles/markdown-renderer/preview`. Use the public Vault origin and a localized path such as `/de/vault/css/grid`. Missing paths produce a visible explanation for relative links. Root links still use the configured origin. Fragments stay on the preview page. Without this option, browsers resolve relative links against the article itself.

`MarkdownImage` supports both Cloudinary-backed payloads (`public_id`) and
plain external image URLs. Server rendering requests a JPEG that fits inside 24 × 24 pixels and ignores responses over 16 KiB, missing lengths, errors and timeouts. Client previews reuse the figure without a blur request. `MarkdownLink` keeps internal/hash behavior from the
references, but only renders external anchors for safe schemes such as
`https:`, `mailto:`, and `tel:`. `MarkdownCodeBlock` renders through Shiki with
`catppuccin-latte` in light mode and `catppuccin-mocha` in dark mode so the
syntax palette matches the rest of the repo. Its copy action uses the button
itself as the tooltip trigger. Highlighted blocks render one numbered row per
code line, show the detected language in a compact header, and can display an
optional `filename` such as `app/layout.tsx`. Markdown links, alerts, toggles,
and copy actions use the shared Hugeicons exports from `@bubbles/ui`.
Nested markdown lists add extra inline spacing per level so bullets, ordered
markers, and inline-code chips remain readable in dense technical content.
`MarkdownToggle` is backed by the shared Base UI collapsible wrapper and styles
its open state from Base UI `data-open` attributes. Its panel height transitions
from Base UI's `--collapsible-panel-height` CSS variable so closed toggles do
not leave invisible layout space behind.

Only allowlisted HTTPS player hosts and paths can create an iframe. CodePen runs scripts with an opaque origin. Provider-operated players keep access to their own origin for playback. The frame gets no clipboard permission and loads lazily.

Stored articles are parsed into a Markdown/GFM tree and rendered as React elements. The renderer accepts standard formatting, editor block anchors, registered components and their supported literal props. Inside marked editor import blocks, quoted string literals supply the original text. Other document expressions display verbatim. Component attributes can carry JSON strings, numbers and checklist data. Runtime JavaScript, imports, raw frames and arbitrary DOM properties are excluded from the format. Checklist labels and links preserve EditorJS line breaks and decode HTML entities once. GFM tables preserve whitespace inside cells and render structural elements directly for browser hydration.

`renderStoredMarkdown(content, components?)` exposes the same rendering path to the live editor. Client components import `MdxRenderer` or `renderStoredMarkdown` from `@bubbles/markdown-renderer/preview` so their bundles use the browser image component. Server pages can override individual components through the registry.

A registered extension such as `<Callout>Note</Callout>` on its own in a paragraph renders without an enclosing `<p>`. This keeps block elements such as `<aside>` valid on the server and in the browser. Within a sentence, custom components should render inline content. `MarkdownLink` and `VaultLink` stay inline even on a line of their own.

Override or extend the default MDX registry per render:

```tsx
import { MdxRenderer } from '@bubbles/markdown-renderer';

export function ArticleBody({ content }: { content: string }) {
  return (
    <MdxRenderer
      content={content}
      components={{
        h1: (props) => <h1 className="text-5xl text-balance" {...props} />,
        Callout: ({ children }) => <aside>{children}</aside>,
      }}
    />
  );
}
```

## Next.js MDX Usage

```tsx
import { defaultComponents } from '@bubbles/markdown-renderer';

export function useMDXComponents() {
  return defaultComponents;
}
```
