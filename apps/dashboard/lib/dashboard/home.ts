import type { DashboardAccessRole } from '@/lib/account/dashboard-access';
import type { DashboardSession } from '@/lib/auth/session';
import type { VaultEntryListItem } from '@/lib/vault/entries';

import {
  canManageDashboardVault,
  toDashboardAccessRole,
} from '@/lib/account/dashboard-access.shared';
import {
  DASHBOARD_CACHE_PROFILE,
  DASHBOARD_CACHE_TAGS,
} from '@/lib/cache/tags';
import { getDashboardProfileByAuthUserId } from '@/lib/profile/profile';
import { getRecentVaultActivity } from '@/lib/vault/recent-activity';

import { cacheLife, cacheTag } from 'next/cache';

import { applicationStage } from '@bubbles/database-access/environment';
import { count, eq } from 'drizzle-orm';

import { db } from '@/drizzle/db';
import { profileSocialLinks } from '@/drizzle/db/schema';

export type DashboardHomeRecentItem = {
  id: string;
  title: string;
  appSlug: string;
  status: 'draft' | 'published';
  updatedAt: string;
};

export type DashboardHomeSummary = {
  appSlug: string;
  appName: string;
  draftCount: number;
  publishedCount: number;
};

export type DashboardHomeQuickAction = {
  label: string;
  href: string;
};

export type DashboardHomeStat = {
  label: string;
  value: string;
};

export type DashboardHomeIdentity = {
  displayName: string;
  githubUsername: string;
  email: string;
  role: DashboardAccessRole;
  roleLabel: string;
};

export type DashboardHomeProfileStatus = {
  isComplete: boolean;
  completedFields: number;
  totalFields: number;
  summary: string;
  nextStepLabel: string;
  nextStepHref: string;
};

type DashboardHomeInput = {
  showUsage?: boolean;
  identity: DashboardHomeIdentity;
  recentDrafts: DashboardHomeRecentItem[];
  recentUpdates: DashboardHomeRecentItem[];
  appSummaries: DashboardHomeSummary[];
  profileStatus: {
    slug: string | null;
    bioComplete: boolean;
    avatarComplete: boolean;
    socialLinkCount: number;
  };
};

export type DashboardHomeModel = {
  greetingName: string;
  canManageVault: boolean;
  quickActions: DashboardHomeQuickAction[];
  profileStatus: DashboardHomeProfileStatus;
  recentDrafts: DashboardHomeRecentItem[];
  recentUpdates: DashboardHomeRecentItem[];
  appSummaries: DashboardHomeSummary[];
};

/**
 * Extracts the short greeting name for the dashboard home headline.
 *
 * Use the first non-empty token so the home only greets with a Vorname and
 * still falls back gracefully for usernames or single-word identities.
 *
 * @param displayName Full display name or fallback username.
 * @returns Short greeting name for `Hallo, …`.
 */
function getGreetingName(displayName: string) {
  const [firstToken] = displayName.trim().split(/\s+/);

  return firstToken && firstToken.length > 0 ? firstToken : displayName.trim();
}

/**
 * Maps dashboard access roles to short German UI labels.
 *
 * @param role Access role from the private allowlist.
 * @returns Human-readable label for the dashboard home.
 */
export function getDashboardRoleLabel(role: DashboardAccessRole) {
  switch (role) {
    case 'owner':
      return 'Owner';
    case 'editor':
      return 'Editor';
    case 'guest_author':
      return 'Gastautor';
  }
}

/**
 * Counts saved social links for one shared author profile.
 *
 * @param profileId Shared `profiles.id` value.
 * @returns Number of stored social links.
 */
async function countProfileSocialLinks(profileId: string) {
  'use cache';

  cacheLife(DASHBOARD_CACHE_PROFILE);
  cacheTag(DASHBOARD_CACHE_TAGS.home);

  const [result] = await db
    .select({ total: count() })
    .from(profileSocialLinks)
    .where(eq(profileSocialLinks.profileId, profileId));

  return result?.total ?? 0;
}

/**
 * Builds quick actions from the current dashboard role and profile state.
 *
 * @param input Minimal role/profile context for first-click actions.
 * @returns Ordered action list for the dashboard home hero.
 */
function buildDashboardQuickActions(input: {
  role: DashboardAccessRole;
  profileComplete: boolean;
  showUsage?: boolean;
}) {
  const actions: DashboardHomeQuickAction[] = [];

  if (input.role === 'owner') {
    actions.push(
      {
        label: 'Startseitentexte',
        href: '/website/texts',
      },
      {
        label: 'Projekte',
        href: '/website/project-texts',
      },
      {
        label: 'Werdegang',
        href: '/website/career',
      },
      {
        label: 'Maskottchen',
        href: '/website/mascots',
      },
      {
        label: 'Zugangsverwaltung',
        href: '/account',
      }
    );
    if (input.showUsage)
      actions.push({
        label: 'KI-Verbrauch',
        href: '/ai-usage',
      });
  }

  if (canManageDashboardVault(input.role)) {
    actions.push(
      {
        label: 'Neuer Eintrag',
        href: '/vault/entries/new',
      },
      {
        label: 'Einträge öffnen',
        href: '/vault/entries',
      },
      {
        label: 'Kategorien',
        href: '/vault/categories',
      },
      {
        label: 'Lokale Entwürfe',
        href: '/vault/drafts',
      }
    );
  }

  if (!input.profileComplete || !canManageDashboardVault(input.role)) {
    actions.push({
      label: input.profileComplete
        ? 'Profil bearbeiten'
        : 'Profil vervollständigen',
      href: '/profile',
    });
  }

  return actions;
}

/**
 * Shapes the dashboard landing page from live auth, profile, and Vault data.
 *
 * @param input Aggregated dashboard data for the landing page.
 * @returns UI-ready model with identity, actions, stats, and recents.
 */
export function buildDashboardHomeModel(
  input: DashboardHomeInput
): DashboardHomeModel {
  const profileChecklist = [
    {
      label: 'Slug gesetzt',
      done: Boolean(input.profileStatus.slug),
    },
    {
      label: 'Avatar hinterlegt',
      done: input.profileStatus.avatarComplete,
    },
    {
      label: 'Bio gepflegt',
      done: input.profileStatus.bioComplete,
    },
    {
      label: 'Mindestens ein Social Link',
      done: input.profileStatus.socialLinkCount > 0,
    },
  ];
  const completedProfileFields = profileChecklist.filter(
    (item) => item.done
  ).length;
  const totalProfileFields = profileChecklist.length;
  const profileComplete = completedProfileFields === totalProfileFields;

  return {
    greetingName: getGreetingName(input.identity.displayName),
    canManageVault: canManageDashboardVault(input.identity.role),
    quickActions: buildDashboardQuickActions({
      role: input.identity.role,
      profileComplete,
      showUsage: input.showUsage,
    }),
    profileStatus: {
      isComplete: profileComplete,
      completedFields: completedProfileFields,
      totalFields: totalProfileFields,
      summary: profileComplete
        ? 'Dein Profil ist vollständig und muss hier nicht mehr auftauchen.'
        : `Noch ${totalProfileFields - completedProfileFields} Bereich(e) offen, bis dein Autorenprofil vollständig ist.`,
      nextStepLabel: 'Profil vervollständigen',
      nextStepHref: '/profile',
    },
    recentDrafts: input.recentDrafts.slice(0, 5),
    recentUpdates: input.recentUpdates.slice(0, 5),
    appSummaries: input.appSummaries,
  };
}

/** Projects a Vault list row into the cross-app home activity list. */
function toHomeRecentItem({
  id,
  title,
  status,
  updatedAt,
}: VaultEntryListItem): DashboardHomeRecentItem {
  return { id, title, appSlug: 'vault', status, updatedAt };
}

/** Loads the two work queues and summary counts for Vault managers. */
async function getHomeVaultData() {
  const { recentDrafts, recentUpdates, draftCount, publishedCount } =
    await getRecentVaultActivity();
  return {
    recentDrafts: recentDrafts.map(toHomeRecentItem),
    recentUpdates: recentUpdates.map(toHomeRecentItem),
    appSummaries: [
      {
        appSlug: 'vault',
        appName: 'Coding Vault',
        draftCount,
        publishedCount,
      },
    ],
  };
}

/**
 * Loads the live dashboard home model for the authenticated user.
 *
 * @param session Authenticated dashboard session from the server layout.
 * @returns Home model with live Vault data and current profile readiness.
 */
export async function getDashboardHomeModel(
  session: DashboardSession,
  showUsage = false
): Promise<DashboardHomeModel> {
  const role = toDashboardAccessRole(session.accessEntry.userRole);
  const [profile, vault] = await Promise.all([
    getDashboardProfileByAuthUserId(session.user.id),
    canManageDashboardVault(role) && applicationStage(process.env)
      ? getHomeVaultData()
      : null,
  ]);
  const socialLinkCount = profile
    ? await countProfileSocialLinks(profile.id)
    : 0;

  return buildDashboardHomeModel({
    showUsage,
    identity: {
      displayName: profile?.displayName ?? session.githubUsername,
      githubUsername: session.githubUsername,
      email: session.user.email ?? session.accessEntry.email,
      role,
      roleLabel: getDashboardRoleLabel(role),
    },
    recentDrafts: vault?.recentDrafts ?? [],
    recentUpdates: vault?.recentUpdates ?? [],
    appSummaries: vault?.appSummaries ?? [],
    profileStatus: {
      slug: profile?.slug ?? null,
      bioComplete: Boolean(profile?.bio.trim()),
      avatarComplete: Boolean(profile?.avatarUrl),
      socialLinkCount,
    },
  });
}
