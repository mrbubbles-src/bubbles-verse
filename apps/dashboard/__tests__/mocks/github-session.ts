import type { User } from '@supabase/supabase-js';

export const githubClaims = {
  sub: '10000000-0000-4000-8000-000000000001',
  session_id: '20000000-0000-4000-8000-000000000002',
};

export function createGithubUser(username: string): User {
  const email = username + '@example.test';
  return {
    id: githubClaims.sub,
    app_metadata: { provider: 'github', providers: ['github'] },
    user_metadata: { user_name: 'editable-profile' },
    aud: 'authenticated',
    email,
    email_confirmed_at: '2026-04-18T00:00:00.000Z',
    created_at: '2026-04-18T00:00:00.000Z',
    identities: [
      {
        provider: 'github',
        identity_data: {
          user_name: username,
          email,
          email_verified: true,
          sub: '12345',
        },
        id: '12345',
        user_id: githubClaims.sub,
        identity_id: '30000000-0000-4000-8000-000000000003',
        created_at: '2026-04-18T00:00:00.000Z',
        updated_at: '2026-04-18T00:00:00.000Z',
        last_sign_in_at: '2026-04-18T00:00:00.000Z',
      },
    ],
    is_anonymous: false,
    phone: '',
    role: 'authenticated',
    updated_at: '2026-04-18T00:00:00.000Z',
  };
}
