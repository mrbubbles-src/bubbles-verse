import type { DashboardAccessEntry } from '@/lib/account/dashboard-access';
import type { User } from '@supabase/supabase-js';

import {
  getDashboardAccessEntryByIdentity,
  normalizeDashboardEmail,
  normalizeGithubUsername,
} from '@/lib/account/dashboard-access';
import { canManageDashboardVault } from '@/lib/account/dashboard-access.shared';
import { getGithubIdentityUsername } from '@/lib/auth/allowed-identities';
import { createDashboardServerSupabaseClient } from '@/lib/supabase/server';

import { cache } from 'react';

import { redirect } from 'next/navigation';

export type DashboardSession = {
  user: User;
  accessEntry: DashboardAccessEntry;
  githubUsername: string;
};

export type DashboardManagerSession = DashboardSession;

type DashboardAccessResult =
  | { session: DashboardSession; status: 200 }
  | { status: 401 | 403 };

/**
 * Checks the signed-in user and current allowlist row for pages and API routes.
 * Returns the session or the HTTP status that explains why access was denied.
 */
export async function checkDashboardAccess(): Promise<DashboardAccessResult> {
  const supabase = await createDashboardServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { status: 401 };
  }

  const githubUsername = normalizeGithubUsername(
    getGithubIdentityUsername({
      identities: user.identities,
      userMetadata:
        user.user_metadata && typeof user.user_metadata === 'object'
          ? user.user_metadata
          : null,
    })
  );
  const email = normalizeDashboardEmail(user.email);

  if (!githubUsername || !email) {
    return { status: 403 };
  }

  const accessEntry = await getDashboardAccessEntryByIdentity({
    githubUsername,
    email,
  });

  if (!accessEntry?.dashboardAccess) {
    return { status: 403 };
  }

  return { session: { user, accessEntry, githubUsername }, status: 200 };
}

/** Redirects protected page requests to login or logout when access is denied. */
const getDashboardSession = cache(async () => {
  const result = await checkDashboardAccess();

  if (result.status !== 200) {
    redirect(result.status === 401 ? '/login' : '/auth/logout?next=/login');
  }

  return result.session;
});

/**
 * Returns the signed-in dashboard user plus the matching access row.
 *
 * Use this in protected Server Components, Route Handlers, and Server Actions
 * whenever a valid dashboard session is required, regardless of the specific
 * dashboard role.
 */
export async function requireDashboardSession() {
  return getDashboardSession();
}

/**
 * Returns the current dashboard session for editorial management routes.
 *
 * Owner and Editor roles may manage shared editorial structures like Vault
 * categories, while more limited roles should be redirected away.
 */
export async function requireDashboardManagerSession() {
  const session = await getDashboardSession();

  if (!canManageDashboardVault(session.accessEntry.userRole)) {
    redirect('/');
    throw new Error('Dashboard manager access required.');
  }

  return session;
}

/**
 * Returns the current dashboard session only for Owner-level routes/actions.
 *
 * Keep destructive account-management actions behind this helper so Editors and
 * Guest Authors can use the dashboard without inheriting owner-only controls.
 */
export async function requireOwnerSession() {
  const session = await getDashboardSession();

  if (session.accessEntry.userRole !== 'owner') {
    redirect('/');
    throw new Error('Owner access required.');
  }

  return session;
}
