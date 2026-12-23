'use client';

import Image from 'next/image';
import Link from 'next/link';

import { ThemeToggle } from '@bubbles/theme';
import { LanguageSwitch } from '@bubbles/ui/components/language';

import { useCopy } from '@/i18n/client';
import Logo from '@/public/images/it-counts-logo.webp';
import AboutPageButton from './about-page-button';

const Header = () => {
  const { t, href } = useCopy();

  return (
    <header className="mx-auto flex w-full max-w-md items-center justify-between px-4 py-3">
      <Link href={href()} className="h-8 w-30">
        <Image
          src={Logo}
          alt={t('It Counts Logo')}
          width={1415}
          height={396}
          loading="eager"
        />
      </Link>
      <div className="flex items-center gap-1">
        <AboutPageButton />
        <LanguageSwitch />
        <ThemeToggle />
      </div>
    </header>
  );
};

export default Header;
