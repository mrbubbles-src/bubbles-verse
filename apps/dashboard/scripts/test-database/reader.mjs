import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';

import { withLocalApp } from './local-app.mjs';

const reader = new URL('../../../the-coding-vault/', import.meta.url);

// A streamed Next page can commit its headers before notFound() is raised.
// Check the not-found semantics in both representations.
export function assertMissingArticle(html, rsc) {
  assert.ok([200, 404].includes(html.status));
  assert.match(html.text, /name="robots" content="noindex"/);
  assert.match(rsc.text, /NEXT_HTTP_ERROR_FALLBACK;404/);
}

/** Run the real build on loopback with only the disposable reader grant. */
export async function withLocalReader(db, dbPort, run) {
  const secret = randomBytes(32).toString('hex');
  await db.unsafe(
    "create role fixture_reader login noinherit password '" + secret + "'"
  );
  await db`grant bv_vault_prod_reader to fixture_reader with inherit false, set true`;
  return withLocalApp(
    reader,
    {
      NEXT_PUBLIC_APP_URL: 'https://vault.example.invalid',
      VAULT_CONTENT_ENABLED: '1',
      THE_CODING_VAULT_ENABLE_NO_DB_FALLBACK: 'false',
      DATABASE_URL:
        'postgres://fixture_reader:' +
        secret +
        '@127.0.0.1:' +
        dbPort +
        '/postgres',
    },
    run
  );
}
