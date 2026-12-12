import { isDatabaseFallbackEnabled } from '@/lib/runtime-fallbacks';

import { NextResponse } from 'next/server';

import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { z } from 'zod';

import { users } from '@/drizzle/db/schema';

const registration = z.object({
  username: z.string().min(1),
  email: z.email(),
  password: z.string().min(1),
});

/** Accept only public sign-up fields. The database assigns the default guest role. */
export async function POST(req: Request) {
  if (isDatabaseFallbackEnabled) {
    // FALLBACK(no-db): Registration stays unavailable until the DB is wired up.
    return NextResponse.json(
      { msg: 'Registrierung ist im Monorepo-Fallback aktuell deaktiviert.' },
      { status: 503, statusText: 'Service Unavailable' }
    );
  }

  const parsed = registration.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json(
      { msg: 'Ungültige Registrierungsdaten.' },
      { status: 400 }
    );
  const { username, email, password } = parsed.data;
  try {
    const { db } = await import('@/drizzle/db');
    const [[usernameTaken], [emailTaken]] = await Promise.all([
      db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.username, username)),
      db.select({ id: users.id }).from(users).where(eq(users.email, email)),
    ]);
    if (usernameTaken || emailTaken)
      return NextResponse.json(
        { msg: 'Benutzername oder E-Mail ist bereits vergeben.' },
        { status: 400 }
      );
    const hashedPw = await bcrypt.hash(password, 10);
    await db.insert(users).values({
      username,
      password: hashedPw,
      email,
    });
    return NextResponse.json(
      { msg: 'Neuer User erstellt.' },
      { status: 201, statusText: 'Created' }
    );
  } catch {
    return NextResponse.json(
      {
        msg: 'Registrierung fehlgeschlagen.',
      },
      { status: 422, statusText: 'Unprocessable Content' }
    );
  }
}
