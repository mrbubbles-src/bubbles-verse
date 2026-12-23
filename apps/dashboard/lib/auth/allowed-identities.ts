import type { User } from '@supabase/supabase-js';

import { z } from 'zod';

/**
 * Matches a GitHub username against the configured owner allowlist.
 *
 * Pass the normalized username from the signed-in GitHub identity and the
 * configured allowlist entries. Returns `true` only for exact case-insensitive
 * matches.
 */
export function isAllowedGithubIdentity(
  username: string | null | undefined,
  allowlist: string[]
): boolean {
  if (!username) {
    return false;
  }

  return allowlist.some(
    (candidate) => candidate.trim().toLowerCase() === username.toLowerCase()
  );
}

/**
 * Splits the configured GitHub owner allowlist into individual usernames.
 *
 * The input should be a comma-separated string from the dashboard environment.
 * Empty entries are removed so auth checks only compare real usernames.
 */
export function parseGithubOwnerAllowlist(raw: string): string[] {
  return raw
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
}

/** Read the provider record only. Profile fields are editable by the user. */
export function getGithubIdentityUsername({
  identities,
}: {
  identities?: User['identities'] | null;
}): string | null {
  const identity = identities?.length === 1 ? identities[0] : null;
  const name = identity?.identity_data?.user_name;
  return identity?.provider === 'github' &&
    typeof name === 'string' &&
    name.trim()
    ? name.trim().toLowerCase()
    : null;
}

export type DashboardPrincipal = {
  userId: string;
  sessionId: string;
  githubProviderId: string;
  githubUsername: string;
  email: string;
};

/** Both arguments must come from the server's validated Supabase session. */
export function dashboardPrincipal(
  user: User,
  claims: { sub?: unknown; session_id?: unknown } | undefined
): DashboardPrincipal | null {
  const githubUsername = getGithubIdentityUsername(user);
  const identity = user.identities?.[0];
  const data = identity?.identity_data;
  const email = user.email?.trim().toLowerCase();
  const sessionId = z.uuid().safeParse(claims?.session_id);
  if (
    !githubUsername ||
    !email ||
    !sessionId.success ||
    !z.uuid().safeParse(user.id).success ||
    claims?.sub !== user.id ||
    !user.email_confirmed_at ||
    user.is_anonymous ||
    identity?.user_id !== user.id ||
    data?.email_verified !== true ||
    typeof data.email !== 'string' ||
    data.email.toLowerCase() !== email ||
    typeof data.sub !== 'string' ||
    !/^[1-9][0-9]*$/.test(data.sub) ||
    identity.id !== data.sub
  )
    return null;
  return {
    githubUsername,
    email,
    githubProviderId: data.sub,
    userId: user.id,
    sessionId: sessionId.data,
  };
}
