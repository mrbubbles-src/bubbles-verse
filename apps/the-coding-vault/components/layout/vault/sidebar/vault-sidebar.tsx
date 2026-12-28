'use client';

import type { BubblesSidebarItem } from '@bubbles/ui/lib/bubbles-sidebar';
import type { ReactNode } from 'react';

import {
  createContext,
  Suspense,
  use,
  useCallback,
  useContext,
  useLayoutEffect,
  useState,
} from 'react';

import { BubblesSidebarLayout } from '@bubbles/ui/components/bubbles-sidebar-layout';
import { BubblesSidebarNav } from '@bubbles/ui/components/bubbles-sidebar/bubbles-sidebar-nav';
import { BookOpen01Icon } from '@bubbles/ui/lib/hugeicons';
import { Skeleton } from '@bubbles/ui/shadcn/skeleton';

import type { PublishedLibrary } from '../published-library';
import { useCopy } from '@/i18n/client';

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

type LibraryRequest = Promise<PublishedLibrary | null>;

/** Suspend only the dynamic branches, keeping navigation and the page usable. */
function LibraryNavigation({
  initial,
  latest,
}: {
  initial: LibraryRequest;
  latest?: PublishedLibrary;
}) {
  const { t, href } = useCopy();
  const library = latest ?? use(initial);
  if (!library)
    return (
      <p
        role="status"
        className="px-4 text-sm text-muted-foreground group-data-[collapsible=icon]:hidden">
        {t('Kategorien konnten nicht geladen werden.')}
      </p>
    );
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
  return <BubblesSidebarNav sections={sections} />;
}

export default function VaultSidebar({
  initial,
  defaultOpen,
  sidebarFooter,
  children,
}: {
  initial: LibraryRequest;
  defaultOpen: boolean;
  sidebarFooter: ReactNode;
  children: ReactNode;
}) {
  const { t, href } = useCopy();
  const [snapshot, setSnapshot] = useState<{
    initial: LibraryRequest;
    latest: PublishedLibrary;
  }>();
  const update = useCallback(
    (latest: PublishedLibrary) => setSnapshot({ initial, latest }),
    [initial]
  );
  // An index visit wins over a late initial read, even after the last
  // withdrawal. A full layout refresh starts a new request.
  const latest = snapshot?.initial === initial ? snapshot.latest : undefined;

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
        ],
      }}
      additionalNavigation={
        <Suspense fallback={<Skeleton aria-hidden className="mx-3 h-6" />}>
          <LibraryNavigation initial={initial} latest={latest} />
        </Suspense>
      }
      sidebarFooter={sidebarFooter}>
      <UpdateLibrary value={update}>{children}</UpdateLibrary>
    </BubblesSidebarLayout>
  );
}
