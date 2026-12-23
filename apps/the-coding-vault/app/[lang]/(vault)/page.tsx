import Image from 'next/image';

import { getCopy } from '@/i18n/server';
import HomeLogo from '@/public/images/homelogo.png';

/** Shows the current Vault wordmark at its natural aspect ratio. */
export default async function Home() {
  const { t } = await getCopy();

  return (
    <header className="flex flex-col items-center justify-center">
      <h1>{t('Der Vault wächst noch. Schau bald wieder vorbei!')}</h1>
      <Image
        src={HomeLogo}
        alt={t('The Coding Vault mit Vaulty')}
        className="my-8 h-auto w-full max-w-[600px]"
        sizes="(max-width: 768px) 90vw, 600px"
        preload
      />
    </header>
  );
}
