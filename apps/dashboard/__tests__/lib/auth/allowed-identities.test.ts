import {
  dashboardPrincipal,
  getGithubIdentityUsername,
  isAllowedGithubIdentity,
} from '@/lib/auth/allowed-identities';

import { describe, expect, it } from 'vitest';

import {
  createGithubUser,
  githubClaims,
} from '@/__tests__/mocks/github-session';

describe('isAllowedGithubIdentity', () => {
  it('accepts allowlisted GitHub usernames and rejects everyone else', () => {
    const allowlist = ['mrbubbles', 'another-owner'];

    expect(isAllowedGithubIdentity('mrbubbles', allowlist)).toBe(true);
    expect(isAllowedGithubIdentity('stranger', allowlist)).toBe(false);
  });
});

describe('verified GitHub identity', () => {
  it('uses the single provider identity and ignores edited profile names', () => {
    const user = createGithubUser('Owner');
    expect(getGithubIdentityUsername(user)).toBe('owner');
    user.identities = [];
    expect(getGithubIdentityUsername(user)).toBeNull();
    expect(dashboardPrincipal(user, githubClaims)).toBeNull();
  });

  it('requires a current session belonging to this user', () => {
    const user = createGithubUser('owner');
    expect(dashboardPrincipal(user, undefined)).toBeNull();
    expect(
      dashboardPrincipal(user, {
        ...githubClaims,
        sub: githubClaims.session_id,
      })
    ).toBeNull();
    expect(
      dashboardPrincipal(user, { ...githubClaims, session_id: 'not-a-uuid' })
    ).toBeNull();
  });

  it('rejects mismatched, unconfirmed, missing and additional identities', () => {
    const user = createGithubUser('owner');
    const identity = user.identities![0]!;
    for (const broken of [
      { ...user, email: 'someone@example.test' },
      { ...user, email_confirmed_at: undefined },
      { ...user, identities: [identity, identity] },
      { ...user, identities: [{ ...identity, provider: 'other' }] },
      { ...user, identities: [{ ...identity, id: '98765' }] },
      {
        ...user,
        identities: [{ ...identity, user_id: githubClaims.session_id }],
      },
      {
        ...user,
        identities: [
          {
            ...identity,
            identity_data: { ...identity.identity_data, email_verified: false },
          },
        ],
      },
      { ...user, identities: [{ ...identity, identity_data: undefined }] },
    ])
      expect(dashboardPrincipal(broken, githubClaims)).toBeNull();
  });
});
