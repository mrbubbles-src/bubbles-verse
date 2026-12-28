import {
  getDashboardBreadcrumbs,
  getDashboardSidebarData,
} from '@/lib/sidebar';

import { describe, expect, it } from 'vitest';

describe('dashboard sidebar helpers', () => {
  it('uses the same home label as the sidebar without linking to itself', () => {
    expect(getDashboardBreadcrumbs('/')).toEqual([{ label: 'Zentrale' }]);
  });

  it('only offers usage to the server-verified AI owner', () => {
    for (const role of ['owner', 'editor', 'guest_author'] as const) {
      for (const verified of [false, true]) {
        const links = getDashboardSidebarData(
          role,
          [],
          verified
        ).sections.flatMap((s) => s.items.map((i) => i.href));
        expect(links.includes('/ai-usage')).toBe(role === 'owner' && verified);
      }
    }
    expect(getDashboardBreadcrumbs('/ai-usage')).toEqual([
      { label: 'Zentrale', href: '/' },
      { label: 'KI-Verbrauch' },
    ]);
  });

  it('only shows Website editors to the owner', () => {
    for (const role of ['owner', 'editor', 'guest_author'] as const) {
      const links = getDashboardSidebarData(role).sections.flatMap((section) =>
        section.items.map((item) => item.href)
      );
      for (const path of [
        '/website/texts',
        '/website/project-texts',
        '/website/career',
        '/website/mascots',
      ])
        expect(links.includes(path)).toBe(role === 'owner');
    }
    expect(getDashboardBreadcrumbs('/website/project-texts')).toEqual([
      { label: 'Zentrale', href: '/' },
      { label: 'Website' },
      { label: 'Projekte' },
    ]);
  });

  it('keeps profile out of the primary sidebar and renames account access', () => {
    const sidebarData = getDashboardSidebarData('owner');
    const overviewSection = sidebarData.sections.find(
      (section) => section.id === 'overview'
    );

    expect(overviewSection?.items.map((item) => item.title)).toEqual([
      'Zentrale',
      'Zugangsverwaltung',
    ]);
  });

  it('shows only the latest new post and latest edit even when an older one is open', () => {
    const drafts = (['edit', 'edit', 'create', 'create'] as const).map(
      (kind, i) => ({
        key: String(i),
        kind,
        title: 'Post ' + i,
        updatedAt: 50 - i,
        href: '/vault/entries/new' as const,
        navigateHref: '/vault/entries/new?draft=' + i,
      })
    );
    const group = getDashboardSidebarData(
      'editor',
      drafts,
      false,
      'en',
      drafts[3]!.navigateHref
    )
      .sections.flatMap((section) => section.items)
      .find((item) => item.id === 'vault-entry-drafts');
    expect(group?.children?.map((item) => item.title)).toEqual([
      'Post 0',
      'Post 2',
    ]);
    expect(group?.navigateHref).toBe('/en/vault/drafts');
    expect(group?.children?.every((item) => !item.href)).toBe(true);
    expect(drafts).toHaveLength(4);
  });

  it('injects one separate draft group below the Vault entries item', () => {
    const sidebarData = getDashboardSidebarData('editor', [
      {
        key: 'create',
        kind: 'create',
        href: '/vault/entries/new',
        navigateHref: '/vault/entries/new?draft=resume',
      },
      {
        key: 'edit',
        kind: 'edit',
        href: '/vault/entries/entry-123',
        navigateHref: '/vault/entries/entry-123',
      },
    ]);
    const vaultSection = sidebarData.sections.find(
      (section) => section.id === 'coding-vault'
    );
    const entriesItem = vaultSection?.items.find(
      (item) => item.id === 'vault-entries'
    );
    const draftsItem = vaultSection?.items.find(
      (item) => item.id === 'vault-entry-drafts'
    );

    expect(entriesItem?.children).toBeUndefined();
    expect(draftsItem?.title).toBe('Entwürfe');
    expect(draftsItem?.children?.map((item) => item.title)).toEqual([
      'Neuer Eintrag (Entwurf)',
      'Eintrag bearbeiten (Entwurf)',
    ]);
    expect(draftsItem?.children?.every((item) => item.action)).toBe(true);
    expect(draftsItem?.children?.[0]?.action?.className).toContain('ring-0');
    expect(draftsItem?.children?.[0]?.action?.className).toContain(
      'peer-data-active/menu-sub-button:text-sidebar-accent-foreground'
    );
    expect(draftsItem?.children?.[0]?.action?.className).toContain('ring-0');
    expect(draftsItem?.children?.[0]?.action?.className).toContain(
      'peer-hover/menu-sub-button:text-sidebar-accent-foreground'
    );
    expect(draftsItem?.children?.[0]?.action?.className).toContain(
      'peer-data-active/menu-sub-button:text-sidebar-accent-foreground'
    );
  });

  it('builds nested Vault breadcrumbs for entry routes', () => {
    expect(getDashboardBreadcrumbs('/vault/entries/new')).toEqual([
      { label: 'Zentrale', href: '/' },
      { label: 'Coding Vault', href: '/vault' },
      { label: 'Einträge', href: '/vault/entries' },
      { label: 'Neuer Eintrag' },
    ]);
  });

  it('builds entry breadcrumbs for standalone preview routes', () => {
    expect(getDashboardBreadcrumbs('/vault/preview/entry-id')).toEqual([
      { label: 'Zentrale', href: '/' },
      { label: 'Coding Vault', href: '/vault' },
      { label: 'Einträge', href: '/vault/entries' },
      { label: 'Vorschau' },
    ]);
  });
});
