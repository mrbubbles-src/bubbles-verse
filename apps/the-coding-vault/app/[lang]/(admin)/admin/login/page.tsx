import LoginForm from '@/components/layout/auth/login-form';
import { getCopy } from '@/i18n/server';

const AdminLoginPage = async () => {
  const { t } = await getCopy();

  return (
    <section className="flex flex-col items-center justify-center gap-8 lg:min-h-screen">
      <h1 className="text-4xl">{t('Anmelden')}</h1>
      <LoginForm />
    </section>
  );
};

export default AdminLoginPage;
