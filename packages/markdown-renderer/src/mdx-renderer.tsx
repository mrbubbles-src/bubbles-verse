import type { ArticlePreview } from './components/markdown-link';
import type { MdxRendererComponents } from './types/mdx-components';
import { ArticlePreviewContext } from './components/markdown-link';
import { renderStoredMarkdown } from './lib/render-stored-markdown';

export type MdxRendererProps = {
  content: string;
  articlePreview?: ArticlePreview;
  components?: MdxRendererComponents;
};

/** Render a stored Markdown document with the editor's literal component format and optional trusted components. */
export function MdxRenderer({
  content,
  components,
  articlePreview,
}: MdxRendererProps) {
  let rendered;
  try {
    rendered = renderStoredMarkdown(content, components);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Invalid Markdown document.';
    return (
      <section data-state="error" role="status">
        <p>{`Failed to render markdown: ${message}`}</p>
      </section>
    );
  }
  return articlePreview ? (
    <ArticlePreviewContext.Provider value={articlePreview}>
      {rendered}
    </ArticlePreviewContext.Provider>
  ) : (
    rendered
  );
}
