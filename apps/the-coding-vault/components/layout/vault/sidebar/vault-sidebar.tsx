'use client';

import type { BubblesSidebarItem } from '@bubbles/ui/lib/bubbles-sidebar';
import type { ReactNode } from 'react';

import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useState,
} from 'react';

import { BubblesSidebarLayout } from '@bubbles/ui/components/bubbles-sidebar-layout';
import { BookOpen01Icon } from '@bubbles/ui/lib/hugeicons';

import type { PublishedLibrary } from '../published-library';
import { useCopy } from '@/i18n/client';
import VaultSidebarFooter from './vault-sidebar-footer';

const UpdateLibrary = createContext<
  ((library: PublishedLibrary) => void) | null
>(null);

// App Router keeps the layout mounted across article visits. Use the list
// already returned by All posts, including an empty one after a withdrawal.
export function useSyncSidebar(library: PublishedLibrary) {
  const update = useContext(UpdateLibrary);
  useLayoutEffect(() => {
    update?.(library);
  }, [library, update]);
}

export default function VaultSidebar({
  initial,
  defaultOpen,
  children,
}: {
  initial: PublishedLibrary;
  defaultOpen: boolean;
  children: ReactNode;
}) {
  const { t, href } = useCopy();
  const [snapshot, setSnapshot] = useState<{
    initial: PublishedLibrary;
    latest: PublishedLibrary;
  }>();
  const update = useCallback(
    (latest: PublishedLibrary) => {
      setSnapshot(latest === initial ? undefined : { initial, latest });
    },
    [initial]
  );
  // A full layout refresh supersedes a list from the previous layout.
  const library = snapshot?.initial === initial ? snapshot.latest : initial;
  const sections = library.map(({ id, name, icon, posts, groups }) => {
    const postLinks = (rows: typeof posts): BubblesSidebarItem[] =>
      rows.map(({ url, title }) => ({
        id: url,
        title,
        href: href(url),
        prefetch: false,
      }));
    return {
      id: `category-${id}`,
      title: name || t('Weitere Beiträge'),
      leading: icon,
      collapsible: true,
      items: [
        ...postLinks(posts),
        ...groups.map((group) => ({
          id: group.id,
          title: group.name,
          count: group.posts.length,
          children: postLinks(group.posts),
        })),
      ],
    };
  });

  return (
    <BubblesSidebarLayout
      defaultOpen={defaultOpen}
      sidebarData={{
        brand: {
          href: href(),
          label: t('Zurück zum Vault-Eingang'),
          prefetch: false,
          compactLogo: { src: '/images/icon.png', alt: 'The Coding Vault' },
          fullLogo: { src: '/images/homelogo.png', alt: 'The Coding Vault' },
        },
        sections: [
          {
            id: 'library',
            title: '',
            items: [
              {
                id: 'all',
                title: t('Alle Beiträge'),
                icon: BookOpen01Icon,
                href: href('/vault'),
                prefetch: false,
              },
            ],
          },
          ...sections,
        ],
      }}
      sidebarFooter={<VaultSidebarFooter />}>
      <UpdateLibrary value={update}>{children}</UpdateLibrary>
    </BubblesSidebarLayout>
  );
}
