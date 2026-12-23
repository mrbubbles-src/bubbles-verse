import { multiRoleGuard } from '@/lib/auth';

import { getCopy } from '@/i18n/server';

const DeleteUserPage = async () => {
  const { t, language } = await getCopy();

  await multiRoleGuard(['SUPERADMIN'], language);

  return (
    <section className="space-y-2">
      <h1 className="text-xl font-bold">{t('Benutzer löschen')}</h1>
      <p>{t('Dieser Bereich ist noch in Arbeit.')}</p>
    </section>
  );
};

export default DeleteUserPage;
