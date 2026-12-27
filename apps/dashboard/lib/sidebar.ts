import type { DashboardAccessRole } from '@/lib/account/dashboard-access.shared';
import type { LocalDraft } from '@/lib/vault/local-draft-storage';
import type {
  BubblesBreadcrumb,
  BubblesSidebarData,
  BubblesSidebarItem,
} from '@bubbles/ui/lib/bubbles-sidebar';
import type { Language } from '@bubbles/ui/lib/languages';

import { canManageDashboardVault } from '@/lib/account/dashboard-access.shared';
import {
  getDashboardRoutePath,
  ROUTE_PAGE_META_BY_PATH,
} from '@/lib/page-meta';
import { getVaultEntryDraftLabel } from '@/lib/vault/entry-drafts';
import { discardLocalDraft } from '@/lib/vault/local-draft-storage';

import {
  BookOpen01Icon,
  Cancel01Icon,
  ChartColumnIcon,
  DashboardSquare01Icon,
  FavouriteIcon,
  Files02Icon,
  Notebook01Icon,
  PencilEdit01Icon,
  TagsIcon,
  UserGroupIcon,
} from '@bubbles/ui/lib/hugeicons';
import { localPath } from '@bubbles/ui/lib/languages';
import { toast } from '@bubbles/ui/lib/sonner';

import { copy } from '@/i18n/copy';
import Icon from '@/public/images/icon/bubbles-verse-dashboard-icon.webp';
import Logo from '@/public/images/logo/bubbles-verse-dashboard-logo-full.webp';

function getDashboardDraftSidebarItems(
  drafts: LocalDraft[],
  language?: Language,
  activeHref?: string
): BubblesSidebarItem[] {
  const { label } = copy[language ?? 'de'];
  const url = (path: string) => (language ? localPath(language, path) : path);
  // Storage returns newest first. Opening an older draft must not displace a shortcut.
  const newestCreate = drafts.find((draft) => draft.kind === 'create');
  const newestEdit = drafts.find((draft) => draft.kind === 'edit');
  return drafts
    .filter((draft) => draft === newestCreate || draft === newestEdit)
    .map((draft) => {
      return {
        id: `vault-entry-draft-${draft.key}`,
        title: draft.title || label(getVaultEntryDraftLabel(draft.kind)),
        href: draft.navigateHref === activeHref ? url(draft.href) : undefined,
        navigateHref: url(draft.navigateHref),
        action: {
          ariaLabel: label('Entwurf verwerfen'),
          className:
            'ring-0 peer-hover/menu-sub-button:text-sidebar-accent-foreground peer-data-active/menu-sub-button:text-sidebar-accent-foreground aria-expanded:text-sidebar-accent-foreground',
          href: url('/vault/entries'),
          icon: Cancel01Icon,
          navigateOnItemActiveOnly: true,
          confirm: {
            title: label('Entwurf verwerfen?'),
            description: label(
              'Nicht gespeicherte Änderungen an diesem lokalen Entwurf gehen verloren.'
            ),
            confirmLabel: label('Weiter'),
            cancelLabel: label('Behalten'),
            variant: 'destructive',
            size: 'sm',
            secondStep: {
              title: label('Wirklich endgültig verwerfen?'),
              description: label(
                'Der lokale Entwurf wird sofort entfernt und lässt sich nicht wiederherstellen.'
              ),
              confirmLabel: label('Ja, verwerfen'),
              cancelLabel: label('Zurück'),
            },
          },
          onSelect: () => {
            if (!discardLocalDraft(draft)) {
              toast.error(
                label(
                  'Dieser Entwurf hat sich geändert oder ist nicht mehr verfügbar.'
                )
              );
              return false;
            }
          },
          showOnHover: false,
        },
      };
    });
}

/**
 * Builds the current dashboard sidebar data from the active route.
 *
 * The shared shell keeps the primary navigation intentionally small and only
 * shows the most recently changed new post and edit in the sidebar.
 *
 * @param role - The current dashboard user's allowlist role.
 * @param drafts - Optional temporary entry drafts from local storage.
 * @param showUsage - Whether the server verified the configured AI owner.
 * @returns Sidebar structure for the current shell render.
 */
export function getDashboardSidebarData(
  role: DashboardAccessRole,
  drafts: LocalDraft[] = [],
  showUsage = false,
  language?: Language,
  activeHref?: string
): BubblesSidebarData {
  const { label } = copy[language ?? 'de'];
  const url = (path: string) => (language ? localPath(language, path) : path);
  const overviewItems: BubblesSidebarItem[] = [
    {
      id: 'dashboard',
      title: label('Zentrale'),
      href: url('/'),
      icon: DashboardSquare01Icon,
    },
  ];
  if (role === 'owner') {
    overviewItems.push({
      id: 'account',
      title: label('Zugangsverwaltung'),
      href: url('/account'),
      icon: UserGroupIcon,
    });
  }
  if (role === 'owner' && showUsage) {
    overviewItems.push({
      id: 'ai-usage',
      title: label('KI-Verbrauch'),
      href: url('/ai-usage'),
      icon: ChartColumnIcon,
    });
  }
  const sections: BubblesSidebarData['sections'] = [
    {
      id: 'overview',
      collapsible: true,
      title: label('Übersicht'),
      items: overviewItems,
    },
  ];
  if (role === 'owner') {
    sections.push({
      id: 'website',
      collapsible: true,
      title: label('Website'),
      items: [
        {
          id: 'website-texts',
          title: label('Startseitentexte'),
          href: url('/website/texts'),
          icon: Files02Icon,
        },
        {
          id: 'website-project-texts',
          title: label('Projekte'),
          href: url('/website/project-texts'),
          icon: PencilEdit01Icon,
        },
        {
          id: 'website-career',
          title: label('Werdegang'),
          href: url('/website/career'),
          icon: Notebook01Icon,
        },
        {
          id: 'website-mascots',
          title: label('Maskottchen'),
          href: url('/website/mascots'),
          icon: FavouriteIcon,
        },
      ],
    });
  }
  if (canManageDashboardVault(role)) {
    const draftItems = getDashboardDraftSidebarItems(
      drafts,
      language,
      activeHref
    );
    sections.push({
      id: 'coding-vault',
      collapsible: true,
      title: label('Coding Vault'),
      items: [
        {
          id: 'vault-overview',
          title: label('Übersicht'),
          href: url('/vault'),
          icon: BookOpen01Icon,
        },
        {
          id: 'vault-entries',
          title: label('Einträge'),
          href: url('/vault/entries'),
          match: draftItems.some((item) => item.href) ? 'exact' : 'prefix',
          icon: Files02Icon,
        },
        ...(draftItems.length > 0
          ? [
              {
                id: 'vault-entry-drafts',
                title: label('Entwürfe'),
                icon: Notebook01Icon,
                href: url('/vault/drafts'),
                navigateHref:
                  drafts.length === 1 && drafts[0]
                    ? url(drafts[0].navigateHref)
                    : url('/vault/drafts'),
                children: draftItems,
              } satisfies BubblesSidebarItem,
            ]
          : []),
        {
          id: 'vault-categories',
          title: label('Kategorien'),
          href: url('/vault/categories'),
          icon: TagsIcon,
        },
      ],
    });
  }

  return {
    brand: {
      href: url('/'),
      compactLogo: {
        src: Icon.src,
        alt: 'BubblesVerse Dashboard icon',
      },
      fullLogo: {
        src: Logo.src,
        alt: 'BubblesVerse Dashboard logo',
      },
    },
    sections,
  };
}

/**
 * Builds the breadcrumb trail for the dashboard shell header.
 *
 * Vault routes include the module label plus the concrete child page so the
 * shared shell gives context without repeating large in-page headings.
 *
 * @param pathname - Active dashboard pathname.
 * @returns Ordered breadcrumb segments for the shared app header.
 */
export function getDashboardBreadcrumbs(pathname: string): BubblesBreadcrumb[] {
  const routePath = getDashboardRoutePath(pathname);
  const currentPage = ROUTE_PAGE_META_BY_PATH[routePath];

  if (routePath === '/') {
    return [{ label: 'Dashboard' }];
  }

  if (
    routePath === '/profile' ||
    routePath === '/account' ||
    routePath === '/ai-usage'
  ) {
    return [{ label: 'Dashboard', href: '/' }, { label: currentPage.title }];
  }

  if (routePath.startsWith('/website/')) {
    return [
      { label: 'Dashboard', href: '/' },
      { label: 'Website' },
      { label: currentPage.title },
    ];
  }

  const vaultBreadcrumbs: BubblesBreadcrumb[] = [
    { label: 'Dashboard', href: '/' },
    { label: 'Coding Vault', href: '/vault' },
  ];

  if (routePath === '/vault') {
    return vaultBreadcrumbs;
  }

  if (routePath === '/vault/categories' || routePath === '/vault/drafts') {
    return [...vaultBreadcrumbs, { label: currentPage.title }];
  }

  const entryBreadcrumbs = [
    ...vaultBreadcrumbs,
    {
      label: ROUTE_PAGE_META_BY_PATH['/vault/entries'].title,
      href: '/vault/entries',
    },
  ];

  if (routePath === '/vault/entries') {
    return entryBreadcrumbs;
  }

  if (
    routePath === '/vault/preview/new' ||
    routePath === '/vault/preview/[id]'
  ) {
    return [...entryBreadcrumbs, { label: currentPage.title }];
  }

  return [...entryBreadcrumbs, { label: currentPage.title }];
}
