import type { Route } from 'next';

import { getCachedCategories } from '@/lib/cache';
import { libraryGroups } from '@/lib/library';
import { library, vaultMetadata } from '@/lib/social';

import Link from 'next/link';

import { getCopy } from '@/i18n/server';

export async function generateMetadata() {
  const { language } = await getCopy();
  return vaultMetadata(library, [], language);
}

export default async function VaultPage() {
  const [{ t, href }, categories] = await Promise.all([
    getCopy(),
    getCachedCategories(),
  ]);
  const groups = libraryGroups(categories);
  return (
    <div className="mx-auto w-full max-w-3xl space-y-8 px-3 py-6 wrap-anywhere sm:px-6 sm:py-12">
      <h1 className="text-3xl font-semibold">{t('Alle Beiträge')}</h1>
      {groups.length === 0 && (
        <p>{t('Hier gibt es gerade keine veröffentlichten Beiträge.')}</p>
      )}
      {groups.map(({ id, name, posts }) => (
        <section key={id} className="space-y-2">
          <h2 className="text-xl font-medium">{name}</h2>
          <ul className="divide-y divide-border">
            {posts.map(({ url, title }) => (
              <li key={url}>
                <Link
                  prefetch={false}
                  href={href(url) as Route}
                  className="block rounded-sm py-3 text-primary underline-offset-4 hover:underline focus-visible:underline">
                  {title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
