'use client';

import type { Language, SitePage } from '@/data/languages';
import type { VisibleSections } from '@/data/website-content';
import type { Dictionary } from '@/i18n/dictionaries';
import type { LegalApp } from '@bubbles/footer/legal';
import type { ReactElement } from 'react';

import { useEffect, useRef, useState } from 'react';

import Image from 'next/image';
import Link from 'next/link';

import { privacyPath } from '@bubbles/footer/legal';
import { startVt, useTheme } from '@bubbles/theme';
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
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@bubbles/ui/shadcn/tooltip';
import { Folders, Mail, Menu, Moon, Orbit, Route, Sun, X } from 'lucide-react';
import { flushSync } from 'react-dom';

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

/** Keep the actual link or button as the single focusable tooltip trigger. */
function SwitchHint({
  children,
  label,
  language,
}: {
  children: ReactElement;
  label: string;
  language: Language;
}) {
  return (
    <Tooltip>
      <TooltipTrigger render={children} />
      <TooltipContent
        className="switch-hint"
        side="bottom"
        sideOffset={10}
        lang={language}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

/** Keep explicit links, including mascot IDs. When scrolling without a link,
 * use the section in the upper part of the viewport as the reading position.
 */
function languageFragment(page: SitePage) {
  const { hash } = window.location;
  if (hash || page !== 'home' || window.scrollY === 0) return hash;
  const atEnd =
    Math.ceil(window.scrollY + window.innerHeight) >=
    document.documentElement.scrollHeight;
  const readingLine = window.innerHeight * (atEnd ? 1 : 0.4);
  let fragment = '';
  for (const { id } of sections) {
    const section = document.getElementById(id);
    if (section && section.getBoundingClientRect().top <= readingLine)
      fragment = id;
  }
  return fragment;
}

/** Links to the translated page, retaining the current section or mascot fragment. */
function LanguageLink({
  language,
  page,
  privacyApp,
  emptyPreview,
  label,
}: {
  language: Language;
  page: SitePage;
  privacyApp?: LegalApp;
  emptyPreview?: boolean;
  label: string;
}) {
  const target = language === 'de' ? 'en' : 'de';
  const href =
    page === 'privacy'
      ? privacyPath(target, privacyApp)
      : paths[target][page] + (emptyPreview ? '/empty-preview' : '');

  useEffect(() => {
    // Both documents opt in via CSS. Skip unrelated full-page navigations.
    const filterTransition = (event: PageSwapEvent) => {
      if (!event.viewTransition) return;
      const destination = event.activation?.entry.url;
      if (!destination || new URL(destination).pathname !== href) {
        event.viewTransition.skipTransition();
      }
    };
    window.addEventListener('pageswap', filterTransition);
    return () => window.removeEventListener('pageswap', filterTransition);
  }, [href]);

  return (
    <SwitchHint label={label} language={target}>
      <Button
        variant="ghost"
        nativeButton={false}
        role="link"
        className="language-link"
        aria-label={label}
        lang={target}
        render={
          <a
            href={href}
            hrefLang={target}
            onClick={(event) => {
              // Mascot tabs use replaceState, which doesn't fire hashchange.
              event.currentTarget.hash = languageFragment(page);
            }}>
            <Image
              src="/images/sky/earth.svg"
              alt=""
              width={26}
              height={26}
              unoptimized
            />
            {target.toUpperCase()}
          </a>
        }
      />
    </SwitchHint>
  );
}

/** Provides in-page navigation and a persistent choice of Cologne by day or night. */
export function SiteHeader({
  page = 'home',
  privacyApp,
  ...navigation
}: Navigation & { page?: SitePage; privacyApp?: LegalApp }) {
  const { language, labels } = navigation;
  const header = useRef<HTMLElement>(null);
  const { isHydrated, resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const themeLabel = isHydrated
    ? isDark
      ? labels.light
      : labels.dark
    : labels.theme;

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
            language={language}
            page={page}
            privacyApp={privacyApp}
            emptyPreview={navigation.emptyPreview}
            label={labels.switchLanguage}
          />
          <SwitchHint label={themeLabel} language={language}>
            <Button
              className="theme-toggle"
              variant="ghost"
              size="icon"
              aria-label={themeLabel}
              onClick={(event) => {
                const { left, top, width, height } =
                  event.currentTarget.getBoundingClientRect();
                const origin = event.detail
                  ? event.nativeEvent
                  : { clientX: left + width / 2, clientY: top + height / 2 };
                // Commit the new theme before the browser captures the second frame.
                startVt(
                  () => flushSync(() => setTheme(isDark ? 'light' : 'dark')),
                  origin
                );
              }}>
              <Sun aria-hidden className="sun" />
              <Moon aria-hidden className="moon" />
            </Button>
          </SwitchHint>
        </TooltipProvider>
        <MobileMenu {...navigation} />
      </div>
    </header>
  );
}
