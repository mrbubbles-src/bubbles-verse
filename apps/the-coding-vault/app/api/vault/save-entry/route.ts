import { getCurrentUser } from '@/lib/auth';
import { canSubmitEntry } from '@/lib/roles';
import {
  isAuthFallbackEnabled,
  isDatabaseFallbackEnabled,
} from '@/lib/runtime-fallbacks';

import { NextResponse } from 'next/server';

import { z } from 'zod';

import { vaultEntries } from '@/drizzle/db/schema';

const requiredText = z.string().trim().min(1);
const document = z.object({
  time: z.number().optional(),
  version: z.string().optional(),
  blocks: z
    .array(
      z.looseObject({
        type: requiredText,
        data: z.record(z.string(), z.unknown()),
      })
    )
    .min(1),
});
const entry = z.object({
  title: requiredText,
  slug: requiredText,
  categoryId: requiredText,
  description: requiredText,
  order: z
    .union([z.number(), z.string().regex(/^\d+$/).transform(Number)])
    .pipe(z.number().int().positive().max(2147483647)),
  content: z
    .string()
    .transform((serialized): unknown => {
      try {
        return JSON.parse(serialized);
      } catch {
        return null;
      }
    })
    .pipe(document),
});

/** Store a new unpublished entry for the authenticated author using only supported EditorJS fields. */
export async function POST(req: Request) {
  if (isDatabaseFallbackEnabled || isAuthFallbackEnabled) {
    return NextResponse.json(
      { message: 'Speichern ist im Monorepo-Fallback aktuell deaktiviert.' },
      { status: 503 }
    );
  }

  const site = req.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') {
    return NextResponse.json(
      { message: 'Zugriff verweigert.' },
      { status: 403 }
    );
  }
  const session = await getCurrentUser();
  if ('error' in session) {
    return NextResponse.json(
      { message: 'Bitte melde dich erneut an.' },
      { status: 401 }
    );
  }
  if (!canSubmitEntry(session.user.role)) {
    return NextResponse.json(
      { message: 'Zugriff verweigert.' },
      { status: 403 }
    );
  }

  if (
    req.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !==
    'application/json'
  ) {
    return NextResponse.json({ message: 'JSON erwartet.' }, { status: 415 });
  }
  const parsed = entry.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { message: 'Bitte prüfe deine Angaben und den Inhalt.' },
      { status: 400 }
    );
  }

  try {
    const { db } = await import('@/drizzle/db');
    await db
      .insert(vaultEntries)
      .values({ ...parsed.data, authorId: session.user.id });
    return NextResponse.json({ message: 'Eintrag gespeichert.' });
  } catch {
    return NextResponse.json(
      { message: 'Der Eintrag konnte nicht gespeichert werden.' },
      { status: 500 }
    );
  }
}
