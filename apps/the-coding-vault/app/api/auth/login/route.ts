import { createJWT } from '@/lib/auth';
import {
  isAuthFallbackEnabled,
  isDatabaseFallbackEnabled,
} from '@/lib/runtime-fallbacks';

import { NextResponse } from 'next/server';

import { isLanguage, localPath } from '@bubbles/ui/lib/languages';
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { z } from 'zod';

import { users } from '@/drizzle/db/schema';

const credentials = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

/** Authenticate a login request and keep credentials and session tokens out of logs and response bodies. */
export async function POST(req: Request) {
  if (isDatabaseFallbackEnabled || isAuthFallbackEnabled) {
    // FALLBACK(no-db): Disable login until DB + JWT secrets are available.
    return NextResponse.json(
      { msg: 'Login ist im Monorepo-Fallback aktuell deaktiviert.' },
      { status: 503, statusText: 'Service Unavailable' }
    );
  }

  const parsed = credentials.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ msg: 'Anmeldedaten fehlen.' }, { status: 400 });
  }

  try {
    const { username, password } = parsed.data;
    const { db } = await import('@/drizzle/db');
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.username, username));
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return NextResponse.json(
        { msg: 'Benutzername oder Passwort ist falsch.' },
        { status: 401 }
      );
    }

    const token = await createJWT({
      id: user.id,
      username: user.username,
      role: user.role,
    });

    const language = req.headers.get('x-vault-language');
    const dashboard = '/admin/dashboard';
    const response = NextResponse.redirect(
      new URL(
        isLanguage(language) ? localPath(language, dashboard) : dashboard,
        req.url
      ),
      303
    );

    response.cookies.set({
      name: 'token',
      value: token,
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30, // 30 Tage
    });
    return response;
  } catch {
    return NextResponse.json({ msg: 'Login fehlgeschlagen!' }, { status: 401 });
  }
}
