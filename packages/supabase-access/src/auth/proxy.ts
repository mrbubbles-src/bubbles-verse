import type { NextRequest } from 'next/server';

import { NextResponse } from 'next/server';

type SupabaseCookieLike = {
  name: string;
};

// Supabase SSR uses a plain key or a canonical decimal chunk number.
const sessionCookieName = /^sb-[a-zA-Z0-9-]+-auth-token(?:\.(?:0|[1-9]\d*))?$/;

/**
 * Checks whether cookie names include a Supabase SSR auth session cookie.
 *
 * @param cookies Request cookies or lightweight test doubles with a `name`.
 * @returns `true` when an auth-token cookie is present.
 */
export function hasSupabaseAuthSessionCookie(
  cookies: readonly SupabaseCookieLike[]
) {
  return cookies.some(({ name }) => sessionCookieName.test(name));
}

/**
 * Performs the shared optimistic session check used by app proxies.
 *
 * This is intentionally network-free and checks only cookie presence. Apps
 * still need their own authoritative session and authorization validation.
 *
 * @param request Incoming Next.js proxy request.
 * @returns The unchanged Next response plus a session-cookie presence flag.
 */
export function getOptimisticSupabaseSession(request: NextRequest) {
  return {
    hasSession: hasSupabaseAuthSessionCookie(request.cookies.getAll()),
    response: NextResponse.next({
      request,
    }),
  };
}
