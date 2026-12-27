'use server';

import type { VaultCategoryFeedbackStatus } from '@/lib/vault/category-feedback';
import type { CategoryOrder } from '@/lib/vault/category-order';

import { requireDashboardManagerSession } from '@/lib/auth/session';
import { DASHBOARD_CACHE_TAGS } from '@/lib/cache/tags';
import {
  countVaultCategoryChildren,
  countVaultCategoryEntries,
  parseCreateVaultCategory,
  parseUpdateVaultCategory,
} from '@/lib/vault/categories';
import { getVaultCategoryFeedbackHref } from '@/lib/vault/category-feedback';
import { saveCategoryOrder } from '@/lib/vault/category-order';
import { writeCategory } from '@/lib/vault/category-writes';
import { withVault } from '@/lib/vault/database';

import { updateTag } from 'next/cache';
import { redirect } from 'next/navigation';

import { eq } from 'drizzle-orm';

import {
  dashboardDestination,
  revalidateDashboardPath,
} from '@/i18n/destination';

function refreshCategories() {
  updateTag(DASHBOARD_CACHE_TAGS.home);
  updateTag(DASHBOARD_CACHE_TAGS.vaultCategories);
  updateTag(DASHBOARD_CACHE_TAGS.vaultEntries);
  updateTag(DASHBOARD_CACHE_TAGS.vaultOverview);
  revalidateDashboardPath('/vault/categories');
}

export async function saveCategoryOrderAction(input: CategoryOrder) {
  await requireDashboardManagerSession();
  const result = await saveCategoryOrder(input);
  if (result === 'saved') refreshCategories();
  return result;
}

/**
 * Redirects back to the categories page after a finished mutation.
 *
 * @param status Short status code for the category feedback toast.
 */
async function redirectToVaultCategoryFeedback(
  status: VaultCategoryFeedbackStatus
): Promise<never> {
  refreshCategories();
  redirect(await dashboardDestination(getVaultCategoryFeedbackHref(status)));
}

export async function createVaultCategoryAction(formData: FormData) {
  await requireDashboardManagerSession();
  const parsed = parseCreateVaultCategory(formData);
  return redirectToVaultCategoryFeedback(
    parsed.success ? await writeCategory(parsed.data) : 'invalid'
  );
}

export async function updateVaultCategoryAction(formData: FormData) {
  await requireDashboardManagerSession();
  const parsed = parseUpdateVaultCategory(formData);
  return redirectToVaultCategoryFeedback(
    parsed.success
      ? await writeCategory(parsed.data, {
          updatedAt: String(formData.get('updatedAt') ?? ''),
          sortOrder: String(formData.get('previousOrder') ?? ''),
        })
      : 'invalid'
  );
}

/**
 * Deletes a Vault category when it is not referenced by children or entries.
 *
 * @param formData Submitted delete payload containing the category ID.
 */
export async function deleteVaultCategoryAction(formData: FormData) {
  await requireDashboardManagerSession();

  const categoryId = String(formData.get('id') ?? '').trim();

  if (!categoryId) {
    return redirectToVaultCategoryFeedback('invalid');
  }

  const [childCount, entryCount] = await Promise.all([
    countVaultCategoryChildren(categoryId),
    countVaultCategoryEntries(categoryId),
  ]);

  if (childCount > 0 || entryCount > 0) {
    return redirectToVaultCategoryFeedback('protected');
  }

  try {
    await withVault((db, { vaultCategories }) =>
      db.delete(vaultCategories).where(eq(vaultCategories.id, categoryId))
    );
  } catch (error) {
    console.error('Failed to delete Vault category.', error);
    return redirectToVaultCategoryFeedback('error');
  }

  return redirectToVaultCategoryFeedback('deleted');
}
