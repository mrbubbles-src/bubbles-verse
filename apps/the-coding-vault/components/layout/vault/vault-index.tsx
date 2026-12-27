'use client';

import type { Route } from 'next';

import Link from 'next/link';

import type { PublishedLibrary } from './published-library';
import { useCopy } from '@/i18n/client';
import { useSyncSidebar } from './sidebar/vault-sidebar';

export default function VaultIndex({
  sections,
}: {
  sections: PublishedLibrary;
}) {
  useSyncSidebar(sections);
  const { t, href } = useCopy();
  function postLinks(posts: (typeof sections)[number]['posts']) {
    return (
      <ul className="space-y-1">
        {posts.map(({ url, title }) => (
          <li key={url}>
            <Link
              prefetch={false}
              href={href(url) as Route}
              className="block rounded-xs px-2 py-2 text-primary underline-offset-4 hover:bg-muted/50 hover:underline focus-visible:underline">
              {title}
            </Link>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <div className="flex min-w-0 flex-col gap-(--page-gap) wrap-anywhere">
      <h1 className="sr-only">{t('Alle Beiträge')}</h1>
      {sections.length === 0 && (
        <p>{t('Hier gibt es gerade keine veröffentlichten Beiträge.')}</p>
      )}
      {sections.map(({ id, name, icon, posts, groups }) => (
        <section key={id} className="min-w-0 space-y-3">
          <h2 className="flex items-center gap-2 font-heading text-xl font-semibold [&>svg]:size-5 [&>svg]:shrink-0 [&>svg]:text-primary">
            {icon}
            {name || t('Weitere Beiträge')}
          </h2>
          {posts.length > 0 && postLinks(posts)}
          {groups.length > 0 && (
            <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-3">
              {groups.map((group) => (
                <div key={group.id} className="min-w-0">
                  <h3 className="px-2 font-medium">{group.name}</h3>
                  {postLinks(group.posts)}
                </div>
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
