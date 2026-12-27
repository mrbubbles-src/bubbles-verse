import type { VaultEntryListFilters } from './entries';

/**
 * Builds one stable list URL while preserving active entry filters.
 *
 * @param filters Current list filter state from the page model.
 * @param overrides Partial state updates for one navigation target.
 * @returns Relative list href with compact query params.
 */
export function buildVaultEntriesHref(
  filters: VaultEntryListFilters,
  overrides: Partial<VaultEntryListFilters>
) {
  const nextFilters = {
    ...filters,
    ...overrides,
  };
  const params = new URLSearchParams();

  if (nextFilters.query) {
    params.set('query', nextFilters.query);
  }

  if (nextFilters.status !== 'all') {
    params.set('status', nextFilters.status);
  }

  if (nextFilters.categoryId) {
    params.set('categoryId', nextFilters.categoryId);
  }

  for (const tag of nextFilters.tags ?? []) {
    params.append('tag', tag);
  }

  if (nextFilters.page > 1) {
    params.set('page', String(nextFilters.page));
  }

  if (nextFilters.pageSize !== 20) {
    params.set('pageSize', String(nextFilters.pageSize));
  }

  const query = params.toString();

  return query ? `/vault/entries?${query}` : '/vault/entries';
}
