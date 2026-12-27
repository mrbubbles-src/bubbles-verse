import { canManageDashboardVault } from '@/lib/account/dashboard-access.shared';
import { checkDashboardAccess } from '@/lib/auth/session';
import { DASHBOARD_CACHE_TAGS } from '@/lib/cache/tags';
import {
  deleteVaultEntry,
  parseUpdateVaultEntryRequest,
  updateVaultEntry,
} from '@/lib/vault/entries';
import { VaultEntryPathError } from '@/lib/vault/entry-path';

import { revalidateTag } from 'next/cache';
import { NextResponse } from 'next/server';

import { revalidateDashboardPath } from '@/i18n/destination';

type UpdateVaultEntryRouteProps = {
  params: Promise<{
    id: string;
  }>;
};

/**
 * Updates an existing Vault entry for the current authenticated dashboard user.
 *
 * @param request JSON request from the dashboard entry editor.
 * @param context Dynamic route params containing the content item ID.
 * @returns JSON response with the updated entry ID or an error message.
 */
export async function PATCH(
  request: Request,
  context: UpdateVaultEntryRouteProps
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
      { message: 'Dieser User darf keine Vault-Einträge bearbeiten.' },
      { status: 403 }
    );
  }
  const { user, accessEntry } = access.session;

  const { id } = await context.params;
  const requestBody = (await request.json()) as Record<string, unknown>;
  const parsedBody = parseUpdateVaultEntryRequest(requestBody);

  if (!parsedBody.success) {
    return NextResponse.json(
      { message: 'Bitte prüfe die Entry-Daten und versuche es noch einmal.' },
      { status: 400 }
    );
  }

  try {
    const updatedEntry = await updateVaultEntry({
      id,
      payload: parsedBody.data,
      user,
      accessEntry,
    });

    if (!updatedEntry) {
      return NextResponse.json(
        {
          message: 'Der Vault-Eintrag konnte gerade nicht aktualisiert werden.',
        },
        { status: 500 }
      );
    }

    revalidateDashboardPath('/vault/entries');
    revalidateDashboardPath(`/vault/entries/${id}`);
    revalidateTag(DASHBOARD_CACHE_TAGS.home, { expire: 0 });
    revalidateTag(DASHBOARD_CACHE_TAGS.profile(user.id), { expire: 0 });
    revalidateTag(DASHBOARD_CACHE_TAGS.vaultEntries, { expire: 0 });
    revalidateTag(DASHBOARD_CACHE_TAGS.vaultOverview, { expire: 0 });
    revalidateTag(DASHBOARD_CACHE_TAGS.vaultEntry(id), { expire: 0 });

    return NextResponse.json(
      {
        id: updatedEntry.id,
        slug: updatedEntry.slug,
      },
      { status: 200 }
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
        : 'Der Vault-Eintrag konnte gerade nicht aktualisiert werden.';

    return NextResponse.json({ message }, { status: 500 });
  }
}

/**
 * Deletes an existing Vault entry for the current authenticated dashboard user.
 *
 * @param _request Request object for the delete call.
 * @param context Dynamic route params containing the content item ID.
 * @returns Empty success response or a JSON error payload.
 */
export async function DELETE(
  _request: Request,
  context: UpdateVaultEntryRouteProps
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
      { message: 'Dieser User darf keine Vault-Einträge löschen.' },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const deleted = await deleteVaultEntry(id);

  if (!deleted) {
    return NextResponse.json(
      { message: 'Dieser Vault-Eintrag wurde nicht gefunden.' },
      { status: 404 }
    );
  }

  revalidateDashboardPath('/vault');
  revalidateDashboardPath('/vault/entries');
  revalidateDashboardPath(`/vault/entries/${id}`);
  revalidateTag(DASHBOARD_CACHE_TAGS.home, { expire: 0 });
  revalidateTag(DASHBOARD_CACHE_TAGS.vaultEntries, { expire: 0 });
  revalidateTag(DASHBOARD_CACHE_TAGS.vaultOverview, { expire: 0 });
  revalidateTag(DASHBOARD_CACHE_TAGS.vaultEntry(id), { expire: 0 });

  return new NextResponse(null, { status: 204 });
}
