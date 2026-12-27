import { canManageDashboardVault } from '@/lib/account/dashboard-access.shared';
import { checkDashboardAccess } from '@/lib/auth/session';
import { DASHBOARD_CACHE_TAGS } from '@/lib/cache/tags';
import { duplicateVaultEntry } from '@/lib/vault/entries';
import { VaultEntryPathError } from '@/lib/vault/entry-path';

import { revalidateTag } from 'next/cache';
import { NextResponse } from 'next/server';

import { revalidateDashboardPath } from '@/i18n/destination';

type DuplicateVaultEntryRouteProps = {
  params: Promise<{
    id: string;
  }>;
};

/**
 * Creates a draft duplicate of one existing Vault entry.
 *
 * @param _request Request object for the duplicate call.
 * @param context Dynamic route params containing the source content item ID.
 * @returns JSON response with the newly created duplicate entry.
 */
export async function POST(
  _request: Request,
  context: DuplicateVaultEntryRouteProps
) {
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
      { message: 'Dieser User darf keine Vault-Einträge duplizieren.' },
      { status: 403 }
    );
  }
  const { user, accessEntry } = access.session;

  const { id } = await context.params;

  try {
    const duplicatedEntry = await duplicateVaultEntry({
      id,
      user,
      accessEntry,
    });

    if (!duplicatedEntry) {
      return NextResponse.json(
        { message: 'Dieser Vault-Eintrag wurde nicht gefunden.' },
        { status: 404 }
      );
    }

    revalidateDashboardPath('/vault');
    revalidateDashboardPath('/vault/entries');
    revalidateDashboardPath(`/vault/entries/${id}`);
    revalidateDashboardPath(`/vault/entries/${duplicatedEntry.id}`);
    revalidateTag(DASHBOARD_CACHE_TAGS.home, { expire: 0 });
    revalidateTag(DASHBOARD_CACHE_TAGS.profile(user.id), { expire: 0 });
    revalidateTag(DASHBOARD_CACHE_TAGS.vaultEntries, { expire: 0 });
    revalidateTag(DASHBOARD_CACHE_TAGS.vaultOverview, { expire: 0 });
    revalidateTag(DASHBOARD_CACHE_TAGS.vaultEntry(id), { expire: 0 });
    revalidateTag(DASHBOARD_CACHE_TAGS.vaultEntry(duplicatedEntry.id), {
      expire: 0,
    });

    return NextResponse.json(
      {
        id: duplicatedEntry.id,
        slug: duplicatedEntry.slug,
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
        { message: 'Für die Kopie konnte kein freier Slug erzeugt werden.' },
        { status: 409 }
      );
    }

    const message =
      error instanceof Error
        ? error.message
        : 'Der Vault-Eintrag konnte gerade nicht dupliziert werden.';

    return NextResponse.json({ message }, { status: 500 });
  }
}
