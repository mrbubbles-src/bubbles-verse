import LoginForm from '@/components/layout/auth/login-form';
import { getCopy } from '@/i18n/server';

const AdminLoginPage = async () => {
  const { t } = await getCopy();

  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-(--page-gap)">
      <h1 className="text-3xl font-semibold">{t('Anmelden')}</h1>
      <LoginForm />
    </section>
  );
};

export default AdminLoginPage;
