import { multiRoleGuard } from '@/lib/auth';
import { getCategories, getMaxOrder } from '@/lib/db';

import SubmitEntryClient from '@/components/layout/admin/editor/submit-entry-client';

/** Read independent editor options only after the current session may submit. */
export default async function SubmitEntryPage() {
  await multiRoleGuard(['SUPERADMIN', 'MODERATOR', 'GUEST']);
  const [maxOrder, categories] = await Promise.all([
    getMaxOrder(),
    getCategories(),
  ]);
  return <SubmitEntryClient maxOrder={maxOrder} categories={categories} />;
}
