import { multiRoleGuard } from '@/lib/auth';
import { getCategories, getMaxOrder } from '@/lib/db';
import { currentSubmitter } from '@/lib/legacy-submitter';
import { submissionOptions } from '@/lib/submission-options';

import { notFound } from 'next/navigation';

import SubmitEntryClient from '@/components/layout/admin/editor/submit-entry-client';
import { getCopy } from '@/i18n/server';

/** Read independent editor options only after the current session may submit. */
export default async function SubmitEntryPage() {
  const { language } = await getCopy();

  const user = await multiRoleGuard(
    ['SUPERADMIN', 'MODERATOR', 'GUEST'],
    language
  );
  if (!(await currentSubmitter(user))) notFound();
  const [maxOrder, categories] = await Promise.all([
    user.role === 'GUEST' ? 0 : getMaxOrder(),
    getCategories(),
  ]);
  return (
    <SubmitEntryClient
      {...submissionOptions(categories, user.role, maxOrder)}
    />
  );
}
