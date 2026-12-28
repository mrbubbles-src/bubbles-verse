import { createElement } from 'react';

import { LanguageProvider } from '@bubbles/ui/components/language-provider';
import { expect, spyOn, test } from 'bun:test';
import { renderToReadableStream, renderToStaticMarkup } from 'react-dom/server';

import { getPublishedLibrary } from '../components/layout/vault/published-library';
import VaultSidebar from '../components/layout/vault/sidebar/vault-sidebar';
import VaultIndex from '../components/layout/vault/vault-index';
import * as categories from '../lib/cache';

test('streams the entrance and All posts link before categories, even when the sidebar read fails', async () => {
  const { promise, resolve } = Promise.withResolvers();
  const stream = await renderToReadableStream(
    createElement(
      LanguageProvider,
      { language: 'en' },
      createElement(
        VaultSidebar,
        { initial: promise, defaultOpen: true, sidebarFooter: null },
        createElement('main', null, 'Welcome to the library')
      )
    )
  );
  const reader = stream.pipeThrough(new TextDecoderStream()).getReader();
  let html = '';
  try {
    while (!html.includes('Welcome to the library')) {
      const { done, value } = await reader.read();
      if (done) break;
      html += value;
    }
    expect(html).toContain('Welcome to the library');
    expect(html).toContain('href="/en/vault"');
    expect(html).toContain('All posts');
    expect(html).not.toContain('Categories couldn’t load.');
  } finally {
    resolve(null);
  }
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    html += value;
  }
  expect(html).toContain('Categories couldn’t load.');
});

test('the initial HTML includes the published branch and its parent icon without relying on hydration', async () => {
  const child = {
    id: 'api',
    name: 'APIs',
    slug: 'api',
    parentId: 'services',
    parent: { name: 'Backend', icon: 'node' },
    vaultEntries: [
      { title: 'Private', slug: 'services/api/private', published: false },
      { title: 'Public', slug: 'services/api/public', published: true },
    ],
  };
  const read = spyOn(categories, 'getCachedCategories');
  try {
    read
      .mockResolvedValueOnce([child])
      .mockResolvedValueOnce([
        { ...child, vaultEntries: child.vaultEntries.slice(0, 1) },
      ]);
    const render = async () =>
      renderToStaticMarkup(
        createElement(
          LanguageProvider,
          { language: 'en' },
          createElement(VaultIndex, { sections: await getPublishedLibrary() })
        )
      );
    const html = await render();
    expect(html).toContain('All posts');
    expect(html).toContain('Backend');
    expect(html).toContain('APIs');
    expect(html).toContain('href="/en/vault/services/api/public"');
    expect(html).not.toContain('Private');
    expect(html.match(/<svg /g)).toHaveLength(1);
    expect(html).toContain('data-icon="node-js"');

    const withdrawn = await render();
    expect(withdrawn).toContain('There are no published posts right now.');
    expect(withdrawn).not.toMatch(/Backend|APIs|Public|Private|<svg |href=/);
    expect(read).toHaveBeenCalledTimes(2);
  } finally {
    read.mockRestore();
  }
});
