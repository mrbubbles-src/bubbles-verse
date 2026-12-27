import { canManageDashboardVault } from '@/lib/account/dashboard-access.shared';
import { checkDashboardAccess } from '@/lib/auth/session';
import { DASHBOARD_CACHE_TAGS } from '@/lib/cache/tags';
import {
  createVaultEntry,
  parseCreateVaultEntryRequest,
} from '@/lib/vault/entries';
import { VaultEntryPathError } from '@/lib/vault/entry-path';

import { revalidateTag } from 'next/cache';
import { NextResponse } from 'next/server';

import { revalidateDashboardPath } from '@/i18n/destination';

/**
 * Persists a new Vault entry for the current authenticated dashboard editor.
 *
 * The route validates the current Supabase session, checks the DB-backed
 * dashboard access row, and bootstraps the shared profile/app-module data on
 * the first successful save.
 *
 * @param request JSON request from the dashboard entry editor.
 * @returns JSON response with the newly created entry ID or an error message.
 */
export async function POST(request: Request) {
  const access = await checkDashboardAccess();
  if (access.status === 401) {
    return NextResponse.json(
      { message: 'Bitte melde dich zuerst im Dashboard an.' },
      { status: 401 }
    );
  }
  if (
    access.status !== 200 ||
    !canManageDashboardVault(access.session.accessEntry.userRole)
  ) {
    return NextResponse.json(
      { message: 'Dieser User darf keine Vault-Einträge speichern.' },
      { status: 403 }
    );
  }
  const { user, accessEntry } = access.session;

  const requestBody = (await request.json()) as Record<string, unknown>;
  const parsedBody = parseCreateVaultEntryRequest(requestBody);

  if (!parsedBody.success) {
    return NextResponse.json(
      { message: 'Bitte prüfe die Entry-Daten und versuche es noch einmal.' },
      { status: 400 }
    );
  }

  try {
    const createdEntry = await createVaultEntry({
      payload: parsedBody.data,
      user,
      accessEntry,
    });

    if (!createdEntry) {
      return NextResponse.json(
        {
          message: 'Der Vault-Eintrag konnte gerade nicht gespeichert werden.',
        },
        { status: 500 }
      );
    }

    revalidateDashboardPath('/vault/entries');
    revalidateDashboardPath('/vault/entries/new');
    revalidateTag(DASHBOARD_CACHE_TAGS.home, { expire: 0 });
    revalidateTag(DASHBOARD_CACHE_TAGS.profile(user.id), { expire: 0 });
    revalidateTag(DASHBOARD_CACHE_TAGS.vaultEntries, { expire: 0 });
    revalidateTag(DASHBOARD_CACHE_TAGS.vaultOverview, { expire: 0 });
    revalidateTag(DASHBOARD_CACHE_TAGS.vaultEntry(createdEntry.id), {
      expire: 0,
    });

    return NextResponse.json(
      {
        id: createdEntry.id,
        slug: createdEntry.slug,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof VaultEntryPathError)
      return NextResponse.json({ message: error.message }, { status: 400 });
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === '23505'
    ) {
      return NextResponse.json(
        { message: 'Dieser Slug ist bereits im Vault belegt.' },
        { status: 409 }
      );
    }

    const message =
      error instanceof Error
        ? error.message
        : 'Der Vault-Eintrag konnte gerade nicht gespeichert werden.';

    return NextResponse.json({ message }, { status: 500 });
  }
}
