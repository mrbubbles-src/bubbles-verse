import { getCurrentUser } from '@/lib/auth';
import { currentSubmitter } from '@/lib/legacy-submitter';
import { canSubmitEntry } from '@/lib/roles';
import {
  isAuthFallbackEnabled,
  isDatabaseFallbackEnabled,
} from '@/lib/runtime-fallbacks';

import { randomUUID } from 'node:crypto';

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
    const author = await currentSubmitter(session.user);
    if (!author)
      return NextResponse.json(
        { message: 'Zugriff verweigert.' },
        { status: 403 }
      );
    const { db } = await import('@/drizzle/db');
    const submission = { ...parsed.data, authorId: author.id };
    if (author.role === 'GUEST') {
      const visible = await db.query.vaultEntries.findFirst({
        columns: { id: true },
        where: (entries, { and, eq }) =>
          and(
            eq(entries.categoryId, parsed.data.categoryId),
            eq(entries.published, true)
          ),
      });
      if (!visible)
        return NextResponse.json(
          { message: 'Zugriff verweigert.' },
          { status: 403 }
        );
      // Guest slugs are proposals. Keep the requested value when free and
      // save a separate draft on collision without identifying another entry.
      const [created] = await db
        .insert(vaultEntries)
        .values(submission)
        .onConflictDoNothing({ target: vaultEntries.slug })
        .returning({ id: vaultEntries.id });
      if (!created) {
        const prefix = Array.from(submission.slug).slice(0, 150).join('');
        await db.insert(vaultEntries).values({
          ...submission,
          slug: prefix + '-' + randomUUID(),
        });
      }
    } else await db.insert(vaultEntries).values(submission);
    return NextResponse.json({ message: 'Eintrag gespeichert.' });
  } catch {
    return NextResponse.json(
      { message: 'Der Eintrag konnte nicht gespeichert werden.' },
      { status: 500 }
    );
  }
}
