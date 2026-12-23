import { library, vaultMetadata } from '@/lib/social';

import { getCopy } from '@/i18n/server';

export async function generateMetadata() {
  const { language } = await getCopy();
  return vaultMetadata(library, [], language);
}

const VaultPage = async () => {
  const { t } = await getCopy();

  return (
    <div>
      <h1>
        {t('Wähle einen Beitrag aus den Kategorien in der Seitenleiste.')}
      </h1>
    </div>
  );
};

export default VaultPage;
