# Changelog — @bubbles/markdown-renderer

All notable changes to `@bubbles/markdown-renderer` are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

- Preserve relative article links. Resolve preview links on the public Vault and explain missing article paths in both languages.

- Animate disclosure transitions and keep headings clickable across their width.

- Size tables to their reading column. Extra-wide tables scroll independently of the surrounding text.

- Align alert labels with their icons and let long inline code wrap in reading columns.

- Keep Shiki code isolated from editor syntax plugins so importing and reopening a document preserves colors, line numbers and React-owned nodes.

- Sign all four alert types with Vaulty and the current vault illustration in stored documents and editor previews.

- Check the stylesheet directly in the Node test environment.

- Localize controls for alerts, code, images and links with the app language.

- Keep standalone custom blocks out of paragraphs so browser parsing preserves the server markup. Keep text and links inline.

- Limit Cloudinary blur previews to small JPEGs. Keep the image accessible on failed preview requests, preserve duplicate checklist rows on insert and isolate embedded pens from provider storage.

- Preserve line and paragraph breaks in checklist labels and their links.

- Omit parser-generated whitespace between GFM table rows and sections to avoid React hydration errors.

- Display imported editor text verbatim across rich formatting, code and table cells.

- Display HTML entities in checklist labels and link targets as their original characters.
- Preserved paragraphs and inline formatting around older Vault block components during server rendering and hydration.

- Added a browser-only preview entry point and a separate URL helper export for client bundles.

- Render saved Markdown and existing editor component records as data with a shared syntax-tree renderer. Links, media, literal component attributes and block anchors use explicit prop contracts.

- Increase nested markdown list indentation so deeper `ul` and `ol` levels stay visually separated from inline code chips.
- Fix `MarkdownToggle` open and close styling for Base UI collapsibles by using `data-open` selectors and height transitions from `--collapsible-panel-height`.
- Render the `MarkdownCodeBlock` copy action as a direct button trigger instead of an outer wrapper span, avoiding intermittent browser `removeChild` errors in client-rendered edit previews with many code blocks.
- Add visible line numbers to `MarkdownCodeBlock` while preserving Shiki token markup and the repo-standard Catppuccin light/dark themes.
- Add a code block header with language metadata and optional `filename` display.
- Replace the remaining markdown icon dependency with shared Hugeicons.

## [1.0.0] - 2026-04-17

- Initial package scaffold.
- Port default `Markdown*` MDX block components and `defaultComponents`.
- Add runtime `<MdxRenderer>` with package defaults, component overrides, and local compilation error handling.
- Add standalone `renderer.css` with renderer-scoped Shiki token variables and inline-code styling.
- Restore direct-url fallback support in `MarkdownImage`, fix blur placeholder MIME handling, and restrict external markdown links to safe protocols only.
- Add `previewComponents` so client-side MDX preview flows can render markdown images without hitting async server-component restrictions.
- Switch runtime `<MdxRenderer>` defaults to the same client-safe preview registry so saved MDX strings no longer trip async `MarkdownImage` errors in client-rendered preview routes.
- Align `MarkdownCodeBlock` with the repo Catppuccin Shiki themes by using `catppuccin-latte` for light mode and `catppuccin-mocha` for dark mode.
