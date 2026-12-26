import { brand, library, translatedPage } from '@/lib/social';

import Image from 'next/image';
import Link from 'next/link';

import { getCopy } from '@/i18n/server';
import HomeLogo from '@/public/images/homelogo.png';

/** Shows the current Vault wordmark at its natural aspect ratio. */
export default async function Home() {
  const { t, language } = await getCopy();
  const page = translatedPage(library, language);

  return (
    <header className="flex flex-col items-center justify-center text-center">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'WebSite',
            name: brand.name,
            description: page.description,
            inLanguage: language,
            url: 'https://' + brand.host + '/' + language,
          }).replaceAll('<', '\\u003c'),
        }}
      />
      <h1 className="sr-only">{brand.name}</h1>
      <p>{page.description}</p>
      <Image
        src={HomeLogo}
        alt={t('The Coding Vault mit Vaulty')}
        className="my-8 h-auto w-full max-w-[600px]"
        sizes="(max-width: 768px) 90vw, 600px"
        preload
      />
      <Link
        prefetch={false}
        href={`/${language}/vault`}
        className="rounded-sm font-medium text-primary underline underline-offset-4 hover:decoration-2">
        {page.title}
      </Link>
    </header>
  );
}
