import { getVaultEntryBySlug } from '@/lib/db';
import { articlePageSlug } from '@/lib/library';
import { articleCopy, vaultMetadata } from '@/lib/social';

import { Suspense } from 'react';

import { notFound } from 'next/navigation';

import { MdxRenderer } from '@bubbles/markdown-renderer';

import ConvertEditorJsToMDX from '@/components/layout/admin/editor/convert-editor-js-to-mdx';
import VaultAuthor from '@/components/layout/vault/vault-author/vault-author';
import VaultEntrySkeleton from '@/components/ui/loading/vault-entry-skeleton';
import { getCopy } from '@/i18n/server';
import { components } from '@/mdx-components';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  const { slug } = await params;
  const [entry, { language }] = await Promise.all([
    getVaultEntryBySlug(slug.join('/')),
    getCopy(),
  ]);
  const copy = articleCopy(entry, language);
  if (!copy) notFound();
  return vaultMetadata(copy, slug, language);
}

export default async function VaultEntryPage({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  const { slug } = await params;
  const path = articlePageSlug(slug);
  if (!path) notFound();
  const entry = await getVaultEntryBySlug(path);
  if (!entry || !entry.published) {
    return notFound();
  }

  const mdx =
    'serializedContent' in entry
      ? entry.serializedContent
      : ConvertEditorJsToMDX({ blocks: entry.content.blocks });

  return (
    <section className="container mx-auto flex min-w-0 flex-col gap-4 p-2 text-pretty [&_h1]:text-[clamp(1.5rem,7.5vw,2.25rem)] [&_h1]:wrap-anywhere [&_h2]:wrap-anywhere">
      <Suspense fallback={<VaultEntrySkeleton />}>
        <VaultAuthor
          author={entry.author}
          dates={{ createdAt: entry.createdAt, updatedAt: entry.updatedAt }}
        />
        <hr className="rounded-md border-muted-foreground/15" />
        <MdxRenderer content={mdx} components={components} />
      </Suspense>
    </section>
  );
}
