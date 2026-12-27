import { requireDashboardManagerSession } from '@/lib/auth/session';
import { getVaultCategoryPageModel } from '@/lib/vault/categories';

import { CategoryManager } from '@/components/vault/categories/category-manager';
import { VaultSection } from '../vault-section';

export default function VaultCategoriesPage() {
  return (
    <VaultSection>
      {async (notice) => {
        await requireDashboardManagerSession();
        const { tree, parentOptions } = await getVaultCategoryPageModel();
        return (
          <CategoryManager
            notice={notice}
            categories={tree}
            parentOptions={parentOptions}
          />
        );
      }}
    </VaultSection>
  );
}
