import { multiRoleGuard } from '@/lib/auth';

import { getCopy } from '@/i18n/server';

const UnpublishedEntriesPage = async () => {
  const { t, language } = await getCopy();

  await multiRoleGuard(['SUPERADMIN', 'MODERATOR'], language);

  return (
    <section className="space-y-2">
      <h1 className="text-xl font-bold">{t('Entwürfe')}</h1>
      <p>{t('Dieser Bereich ist noch in Arbeit.')}</p>
    </section>
  );
};

export default UnpublishedEntriesPage;
