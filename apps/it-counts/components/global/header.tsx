'use client';

import Image from 'next/image';
import Link from 'next/link';

import { ThemeToggle } from '@bubbles/theme';
import { AppSwitcher } from '@bubbles/ui/components/app-switcher';
import { LanguageSwitch } from '@bubbles/ui/components/language';

import { useCopy } from '@/i18n/client';
import Logo from '@/public/images/it-counts-logo.webp';
import AboutPageButton from './about-page-button';

const Header = () => {
  const { t, href } = useCopy();

  return (
    <header className="app-header bubbles-frame flex max-w-md items-center justify-between gap-1 py-3">
      <Link href={href()} className="max-w-30 min-w-0">
        <Image
          src={Logo}
          alt={t('It Counts Logo')}
          width={1415}
          height={396}
          loading="eager"
        />
      </Link>
      <div className="flex shrink-0 items-center gap-0.5 min-[23rem]:gap-1">
        <AboutPageButton />
        <LanguageSwitch />
        <ThemeToggle />
        <AppSwitcher current="it-counts" />
      </div>
    </header>
  );
};

export default Header;
