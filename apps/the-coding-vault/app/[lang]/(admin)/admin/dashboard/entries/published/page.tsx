import { multiRoleGuard } from '@/lib/auth';

import { getCopy } from '@/i18n/server';

const PublishedEntriesPage = async () => {
  const { t, language } = await getCopy();

  await multiRoleGuard(['SUPERADMIN', 'MODERATOR', 'GUEST'], language);

  return (
    <section className="space-y-2">
      <h1 className="text-xl font-bold">{t('Veröffentlichte Beiträge')}</h1>
      <p>{t('Dieser Bereich ist noch in Arbeit.')}</p>
    </section>
  );
};

export default PublishedEntriesPage;
