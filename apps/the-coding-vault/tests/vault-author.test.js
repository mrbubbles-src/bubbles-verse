import { createElement } from 'react';

import { expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';

import VaultAuthor from '../components/layout/vault/vault-author/vault-author';

const createdAt = new Date('2026-07-14T23:15:00Z');

test('authors without a profile have a plain name and a single local timestamp', () => {
  const html = renderToStaticMarkup(
    createElement(VaultAuthor, {
      author: 'Beispiel',
      dates: { createdAt, updatedAt: new Date(createdAt) },
    })
  );
  expect(html).toContain('Beispiel');
  expect(html).not.toContain('<button');
  expect(html).toContain(createdAt.toISOString());
  expect(html).toContain('15.07.2026, 01:15 Uhr');
  expect(html).not.toContain('Aktualisiert');
});

test('published profiles expose a dialog button and distinguish later revisions', () => {
  const updatedAt = new Date('2026-12-10T09:30:00Z');
  const html = renderToStaticMarkup(
    createElement(VaultAuthor, {
      author: { name: 'Beispiel' },
      dates: { createdAt, updatedAt },
    })
  );
  expect(html).toMatch(
    /<button[^>]*aria-haspopup="dialog"[^>]*>Beispiel<\/button>/
  );
  expect(html).toContain('Aktualisiert');
  expect(html).toContain(updatedAt.toISOString());
  expect(html).toContain('10.12.2026, 10:30 Uhr');
});
