import type { VaultEntryCategoryOption } from './category-tree';

export class VaultEntryPathError extends Error {}

export function vaultEntryPrefix({
  topLevelSlug,
  childSlug,
}: Pick<VaultEntryCategoryOption, 'topLevelSlug' | 'childSlug'>) {
  return childSlug ? `${topLevelSlug}/${childSlug}` : topLevelSlug;
}

type EntryPath = { primaryCategoryId: string; slug: string };

/** Older posts can keep their URL. A new path must have exactly one leaf below the selected category. */
export function validateVaultEntryPath(
  entry: EntryPath,
  category:
    | {
        slug: string;
        parentId: string | null;
        parentSlug: string | null;
        grandparentId: string | null;
      }
    | undefined,
  existing?: EntryPath
) {
  const sameCategory = entry.primaryCategoryId === existing?.primaryCategoryId;
  if (
    !category ||
    category.grandparentId ||
    (category.parentId && !category.parentSlug)
  ) {
    throw new VaultEntryPathError('Bitte wähle eine gültige Vault-Kategorie.');
  }
  if (sameCategory && existing?.slug === entry.slug) return;
  if (!category.parentSlug && !sameCategory) {
    throw new VaultEntryPathError(
      'Bitte wähle eine Ober- und eine Unterkategorie.'
    );
  }

  const prefix = vaultEntryPrefix({
    topLevelSlug: category.parentSlug ?? category.slug,
    childSlug: category.parentSlug ? category.slug : null,
  });
  const leaf = entry.slug.slice(prefix.length + 1);
  if (
    !entry.slug.startsWith(prefix + '/') ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(leaf)
  ) {
    throw new VaultEntryPathError(
      'Der Slug passt nicht zur Kategorie. Bitte prüfe die Adresse.'
    );
  }
}
