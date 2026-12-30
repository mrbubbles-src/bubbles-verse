import type { DashboardAccessEntry } from '@/lib/account/dashboard-access';
import type { User } from '@supabase/supabase-js';

import { getDashboardAccessForSession } from '@/lib/account/dashboard-access';
import { canManageDashboardVault } from '@/lib/account/dashboard-access.shared';
import { dashboardPrincipal } from '@/lib/auth/allowed-identities';
import { createDashboardServerSupabaseClient } from '@/lib/supabase/server';

import { cache } from 'react';

import { redirect } from 'next/navigation';

import { dashboardDestination } from '@/i18n/destination';

export type DashboardSession = {
  user: User;
  accessEntry: DashboardAccessEntry;
  githubUsername: string;
};

export type DashboardManagerSession = DashboardSession;

type DashboardAccessResult =
  { session: DashboardSession; status: 200 } | { status: 401 | 403 };

/** Verified identity only. Each consumer still needs its own live authorization check. */
export async function verifiedDashboardIdentity() {
  const supabase = await createDashboardServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return { status: 401 } as const;

  const claims = await supabase.auth.getClaims();
  if (claims.error) return { status: 401 } as const;
  const principal = dashboardPrincipal(user, claims.data?.claims);
  if (!principal) return { status: 403 } as const;
  return { status: 200, principal, user } as const;
}

/** Checks the signed-in user and current allowlist row for pages and API routes. */
export async function checkDashboardAccess(): Promise<DashboardAccessResult> {
  const identity = await verifiedDashboardIdentity();
  if (identity.status !== 200) return identity;
  const { principal, user } = identity;

  const { githubUsername } = principal;
  const accessEntry = await getDashboardAccessForSession(principal);
  if (!accessEntry?.dashboardAccess) {
    return { status: 403 };
  }

  return { session: { user, accessEntry, githubUsername }, status: 200 };
}

/** Redirects protected page requests to login or logout when access is denied. */
const getDashboardSession = cache(async () => {
  const result = await checkDashboardAccess();

  if (result.status !== 200) {
    redirect(
      await dashboardDestination(
        result.status === 401 ? '/login' : '/auth/logout'
      )
    );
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
    redirect(await dashboardDestination('/'));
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
    redirect(await dashboardDestination('/'));
    throw new Error('Owner access required.');
  }

  return session;
}
