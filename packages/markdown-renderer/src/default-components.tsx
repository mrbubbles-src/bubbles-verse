import { Suspense } from 'react';

import type { MarkdownImageProps } from './components/markdown-image/markdown-image';
import { MarkdownImage } from './components/markdown-image/markdown-image';
import { previewComponents } from './preview-components';

export { previewComponents } from './preview-components';

/** Server-rendered documents can resolve Cloudinary blur placeholders. */
export const defaultComponents = {
  ...previewComponents,
  MarkdownImage: (props: MarkdownImageProps) => (
    <Suspense
      fallback={
        <div className="mx-auto my-4 h-48 w-full max-w-3xl animate-pulse rounded-md bg-muted" />
      }>
      <MarkdownImage {...props} />
    </Suspense>
  ),
};

/**
 * Return the package-provided MDX component registry for Next.js
 * `mdx-components.tsx` files.
 */
export function useMDXComponents() {
  return defaultComponents;
}
