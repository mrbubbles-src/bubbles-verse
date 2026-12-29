import type { ICategories, TRole } from '@/types/types';

import { canUploadEntryImage } from './roles';

/** Project the legacy editor's options before crossing the client boundary. */
export function submissionOptions(
  categories: ICategories[],
  role: TRole,
  highestOrder: number
) {
  const guest = role === 'GUEST';
  let maxOrder = guest ? 0 : highestOrder;
  const choices = categories.flatMap(({ id, name, vaultEntries }) => {
    if (guest) {
      const visible = vaultEntries?.filter((item) => item.published === true);
      if (!visible?.length) return [];
      for (const item of visible)
        maxOrder = Math.max(maxOrder, item.order ?? 0);
    }
    return [{ id, name }];
  });
  return {
    categories: choices,
    maxOrder,
    allowImageUpload: canUploadEntryImage(role),
  };
}
