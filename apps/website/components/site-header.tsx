'use client';

import type { Language, SitePage } from '@/data/languages';
import type { VisibleSections } from '@/data/website-content';
import type { Dictionary } from '@/i18n/dictionaries';
import type { LegalApp } from '@bubbles/footer/legal';

import { useEffect, useRef, useState } from 'react';

import Image from 'next/image';
import Link from 'next/link';

import { privacyPath } from '@bubbles/footer/legal';
import { ThemeToggle, useTheme } from '@bubbles/theme';
import { LanguageLink } from '@bubbles/ui/components/language';
import { Button } from '@bubbles/ui/shadcn/button';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@bubbles/ui/shadcn/sheet';
import { TooltipProvider } from '@bubbles/ui/shadcn/tooltip';
import { Folders, Mail, Menu, Orbit, Route, X } from 'lucide-react';

import { paths } from '@/data/languages';
import { useMovingUnderline } from './use-moving-underline';
import { subscribeToPageScroll } from './use-page-scroll';
import { Wordmark } from './wordmark';

import '@/app/navigation.css';

type Navigation = {
  language: Language;
  labels: Dictionary['navigation'];
  available: VisibleSections;
  emptyPreview?: boolean;
};

const sections = [
  { id: 'projekte', key: 'projects', icon: Folders },
  { id: 'bubbles-verse', key: 'mascots', icon: Orbit },
  { id: 'werdegang', key: 'career', icon: Route },
  { id: 'kontakt', key: 'contact', icon: Mail },
] as const;

/** Keeps desktop and sheet destinations, hover effects and keyboard behavior in sync. */
function SectionLinks({
  language,
  labels,
  available,
  emptyPreview,
  onNavigate,
}: Navigation & {
  onNavigate?: (id: string) => void;
}) {
  const underline = useMovingUnderline();

  return (
    <nav aria-label={labels.main} {...underline.groupProps}>
      {sections
        .filter(({ key }) => available[key])
        .map(({ id, icon: Icon, key }) => (
          <Link
            key={id}
            href={`${paths[language].home}${emptyPreview ? '/empty-preview' : ''}#${id}`}
            onClick={() => onNavigate?.(id)}
            {...underline.itemProps(id)}>
            {onNavigate && <Icon aria-hidden />}
            {underline.label(id, labels[key])}
          </Link>
        ))}
    </nav>
  );
}

/** Opens a modal menu and hands focus to the selected section or back to the trigger. */
function MobileMenu(navigation: Navigation) {
  const { labels } = navigation;
  const [open, setOpen] = useState(false);
  const destination = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia('(min-width: 56rem)');
    const closeMenu = () => setOpen(false);
    desktop.addEventListener('change', closeMenu);
    return () => desktop.removeEventListener('change', closeMenu);
  }, [open]);

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (next) destination.current = null;
        setOpen(next);
      }}>
      <SheetTrigger
        className="menu-toggle"
        aria-label={labels.open}
        render={<Button variant="ghost" size="icon" />}>
        <Menu aria-hidden />
      </SheetTrigger>
      <SheetContent
        className="site-menu"
        showCloseButton={false}
        finalFocus={() => destination.current ?? true}>
        <SheetHeader>
          <SheetTitle>{labels.menu}</SheetTitle>
          <SheetDescription>mrbubbles-src.dev</SheetDescription>
          <SheetClose
            aria-label={labels.close}
            render={<Button size="icon" variant="ghost" />}>
            <X aria-hidden />
          </SheetClose>
        </SheetHeader>
        <SectionLinks
          {...navigation}
          onNavigate={(id) => {
            destination.current = document.getElementById(id);
            setOpen(false);
          }}
        />
      </SheetContent>
    </Sheet>
  );
}

/** Keep explicit fragments. Otherwise follow the reading order, including
 * sections like The Crew without their own entry in the main menu. */
function languageFragment(page: SitePage) {
  const { hash } = window.location;
  if (hash || page !== 'home' || window.scrollY === 0) return hash;
  const atEnd =
    Math.ceil(window.scrollY + window.innerHeight) >=
    document.documentElement.scrollHeight;
  const readingLine = window.innerHeight * (atEnd ? 1 : 0.4);
  let fragment = '';
  for (const section of document.querySelectorAll('section[id]')) {
    // A cached language may still have its sections mounted but hidden.
    const { top, height } = section.getBoundingClientRect();
    if (height > 0 && top <= readingLine) fragment = section.id;
  }
  return fragment;
}

/** Provides in-page navigation and a persistent choice of Cologne by day or night. */
export function SiteHeader({
  page = 'home',
  privacyApp,
  ...navigation
}: Navigation & { page?: SitePage; privacyApp?: LegalApp }) {
  const { language, labels } = navigation;
  const target = language === 'de' ? 'en' : 'de';
  const translation =
    page === 'privacy'
      ? privacyPath(target, privacyApp)
      : paths[target][page] + (navigation.emptyPreview ? '/empty-preview' : '');
  const header = useRef<HTMLElement>(null);
  const { isHydrated } = useTheme();

  useEffect(() => {
    const bar = header.current;
    if (!bar || page !== 'home') return;

    // Reach full contrast before the greeting passes under the navigation.
    let previous = -1;
    const blend = () => {
      const opacity = Math.max(0, Math.min(1, window.scrollY / 64));
      if (opacity === previous) return;
      previous = opacity;
      bar.style.setProperty('--header-glass', String(opacity));
    };
    blend();
    const unsubscribe = subscribeToPageScroll(blend);
    return () => {
      unsubscribe();
      bar.style.removeProperty('--header-glass');
    };
  }, [page]);

  return (
    <header
      ref={header}
      id="site-header"
      className="site-header"
      data-page={page}
      data-hydrated={isHydrated || undefined}>
      <div className="wrap">
        <Link
          className="wordmark"
          href={paths[language].home}
          aria-label={`MrBubbles – ${labels.home}`}>
          <Image
            src="/images/bubbles-icon.webp"
            alt=""
            width={54}
            height={50}
          />
          <Wordmark />
        </Link>
        <SectionLinks {...navigation} />
        <TooltipProvider delay={520} timeout={180}>
          <LanguageLink
            className="language-link"
            target={target}
            href={translation}
            fragment={() => languageFragment(page)}
            label={labels.switchLanguage}
          />
          <ThemeToggle labels={labels} language={language} />
        </TooltipProvider>
        <MobileMenu {...navigation} />
      </div>
    </header>
  );
}
