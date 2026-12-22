import { getVaultEntryBySlug } from '@/lib/db';

import { Suspense } from 'react';

import { notFound } from 'next/navigation';

import { MdxRenderer } from '@bubbles/markdown-renderer';

import ConvertEditorJsToMDX from '@/components/layout/admin/editor/convert-editor-js-to-mdx';
import VaultAuthor from '@/components/layout/vault/vault-author/vault-author';
import VaultEntrySkeleton from '@/components/ui/loading/vault-entry-skeleton';
import { components } from '@/mdx-components';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  const { slug } = await params;
  const entry = await getVaultEntryBySlug(slug.join('/'));

  if (!entry || !entry.published) {
    return {
      title: 'Eintrag Nicht gefunden | The Coding Vault',
      description: 'Dieser Eintrag existiert nicht in The Coding Vault.',
      openGraph: {
        title: `Eintrag Nicht gefunden | The Coding Vault`,
        description: 'Dieser Eintrag existiert nicht in The Coding Vault.',
        images: [
          {
            url: 'https://thecodingvault.mrbubbles-src.dev/api/og',
            width: 1200,
            height: 630,
            alt: 'The Coding Vault Logo',
          },
        ],
        type: 'website',
        locale: 'de_DE',
      },
      twitter: {
        card: 'summary_large_image',
        title: 'Eintrag Nicht gefunden | The Coding Vault',
        description: 'Dieser Eintrag existiert nicht in The Coding Vault.',
        images: ['https://thecodingvault.mrbubbles-src.dev/api/og'],
        creator: '@_MstrBubbles',
      },
      other: {
        'apple-mobile-web-app-title': 'thecodingvault.mrbubbles-src.dev',
      },
    };
  }

  return {
    title: `${entry.title} | The Coding Vault`,
    description: entry.description || 'Ein Beitrag in The Coding Vault.',
    openGraph: {
      title: `${entry.title} | The Coding Vault`,
      description: entry.description || 'Ein Beitrag in The Coding Vault.',
      images: [
        {
          url: 'https://thecodingvault.mrbubbles-src.dev/api/og',
          width: 1200,
          height: 630,
          alt: 'The Coding Vault Logo',
        },
      ],
      type: 'website',
      locale: 'de_DE',
    },
    twitter: {
      card: 'summary_large_image',
      title: entry.title,
      description: entry.description || 'Ein Beitrag in "The Coding Vault".',
      images: ['https://thecodingvault.mrbubbles-src.dev/api/og'],
      creator: '@_MstrBubbles',
    },
    other: { 'apple-mobile-web-app-title': 'thecodingvault.mrbubbles-src.dev' },
  };
}

export default async function VaultEntryPage({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  const { slug } = await params;
  const entry = await getVaultEntryBySlug(slug.join('/'));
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
