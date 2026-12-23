import { multiRoleGuard } from '@/lib/auth';
import { getCategories, getMaxOrder } from '@/lib/db';

import SubmitEntryClient from '@/components/layout/admin/editor/submit-entry-client';
import { getCopy } from '@/i18n/server';

/** Read independent editor options only after the current session may submit. */
export default async function SubmitEntryPage() {
  const { language } = await getCopy();

  await multiRoleGuard(['SUPERADMIN', 'MODERATOR', 'GUEST'], language);
  const [maxOrder, categories] = await Promise.all([
    getMaxOrder(),
    getCategories(),
  ]);
  return <SubmitEntryClient maxOrder={maxOrder} categories={categories} />;
}
