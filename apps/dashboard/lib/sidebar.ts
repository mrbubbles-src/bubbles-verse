import type { DashboardAccessRole } from '@/lib/account/dashboard-access.shared';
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
import {
  clearVaultEntryDraft,
  getVaultEntryDraftLabel,
} from '@/lib/vault/entry-drafts';

import {
  BookOpen01Icon,
  Cancel01Icon,
  DashboardSquare01Icon,
  FavouriteIcon,
  Files02Icon,
  Notebook01Icon,
  PencilEdit01Icon,
  SparklesIcon,
  TagsIcon,
  UserGroupIcon,
} from '@bubbles/ui/lib/hugeicons';
import { localPath } from '@bubbles/ui/lib/languages';

import { copy } from '@/i18n/copy';
import Icon from '@/public/images/icon/bubbles-verse-dashboard-icon.webp';
import Logo from '@/public/images/logo/bubbles-verse-dashboard-logo-full.webp';

export type DashboardDraftNavigationItem = {
  key: string;
  kind: 'create' | 'edit';
  href: '/vault/entries/new' | `/vault/entries/${string}`;
  navigateHref?: string;
};

/**
 * Converts temporary editor drafts into recursive sidebar child items.
 *
 * @param drafts - Draft routes currently known to the shell.
 * @returns Sidebar child items inserted below `Einträge`.
 */
function getDashboardDraftSidebarItems(
  drafts: DashboardDraftNavigationItem[],
  language?: Language
): BubblesSidebarItem[] {
  const { label } = copy[language ?? 'de'];
  const url = (path: string) => (language ? localPath(language, path) : path);
  return drafts.map((draft) => ({
    id: `vault-entry-draft-${draft.key}`,
    title: label(getVaultEntryDraftLabel(draft.kind)),
    href: url(draft.href),
    navigateHref: draft.navigateHref ? url(draft.navigateHref) : undefined,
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
        clearVaultEntryDraft({
          id:
            draft.kind === 'edit'
              ? draft.href.replace('/vault/entries/', '')
              : undefined,
          mode: draft.kind,
        });
      },
      showOnHover: false,
    },
  }));
}

/**
 * Builds the current dashboard sidebar data from the active route.
 *
 * The shared shell keeps the primary navigation intentionally small and only
 * injects temporary draft children below `Einträge` while draft work exists.
 *
 * @param role - The current dashboard user's allowlist role.
 * @param drafts - Optional temporary entry drafts from local storage.
 * @param showUsage - Whether the server verified the configured AI owner.
 * @returns Sidebar structure for the current shell render.
 */
export function getDashboardSidebarData(
  role: DashboardAccessRole,
  drafts: DashboardDraftNavigationItem[] = [],
  showUsage = false,
  language?: Language
): BubblesSidebarData {
  const { label } = copy[language ?? 'de'];
  const url = (path: string) => (language ? localPath(language, path) : path);
  const overviewItems: BubblesSidebarItem[] = [
    {
      id: 'dashboard',
      title: label('Dashboard'),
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
      icon: SparklesIcon,
    });
  }
  const sections: BubblesSidebarData['sections'] = [
    { id: 'overview', title: label('Übersicht'), items: overviewItems },
  ];
  if (role === 'owner') {
    sections.push({
      id: 'website',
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
    const draftItems = getDashboardDraftSidebarItems(drafts, language);
    sections.push({
      id: 'coding-vault',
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
          match: 'prefix',
          icon: Files02Icon,
        },
        ...(draftItems.length > 0
          ? [
              {
                id: 'vault-entry-drafts',
                title: label('Entwürfe'),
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

  if (routePath === '/vault/categories') {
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

/**
 * Returns whether one pathname points to a concrete Vault entry edit screen.
 *
 * @param pathname - Active dashboard pathname.
 * @returns `true` when the pathname targets `/vault/entries/[id]`.
 */
export function isDashboardVaultEntryEditPath(pathname: string): boolean {
  return (
    pathname.startsWith('/vault/entries/') && pathname !== '/vault/entries/new'
  );
}

/**
 * Builds one draft-navigation descriptor for the current edit route.
 *
 * @param pathname - Active dashboard pathname.
 * @returns Draft item for the edit route or `null`.
 */
export function getDashboardCurrentDraftItem(
  pathname: string
): DashboardDraftNavigationItem | null {
  if (pathname === '/vault/entries/new') {
    return {
      key: 'current-create',
      kind: 'create',
      href: '/vault/entries/new',
      navigateHref: '/vault/entries/new?draft=resume',
    };
  }

  if (isDashboardVaultEntryEditPath(pathname)) {
    return {
      key: `current-edit:${pathname}`,
      kind: 'edit',
      href: pathname as `/vault/entries/${string}`,
    };
  }

  return null;
}
