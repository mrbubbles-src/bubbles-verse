// @vitest-environment node

import { expect, it, vi } from 'vitest';

import { appGuide } from '../src/lib/app-guide';

it('serves localized Markdown with the HTML page as the search target', async () => {
  const response = appGuide(
    'de',
    (language) => '# Einführung (' + language + ')'
  );
  expect(response.headers.get('content-type')).toBe(
    'text/markdown; charset=utf-8'
  );
  expect(response.headers.get('content-language')).toBe('de');
  expect(response.headers.get('x-robots-tag')).toBe('noindex');
  expect(await response.text()).toBe('# Einführung (de)\n');
});
it('rejects unknown languages before looking up copy', () => {
  const render = vi.fn(() => 'No fallback');
  expect(appGuide('fr', render).status).toBe(404);
  expect(render).not.toHaveBeenCalled();
});
