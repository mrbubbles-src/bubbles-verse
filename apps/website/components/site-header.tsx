'use client';

import { useRef, useState } from 'react';

import Image from 'next/image';
import Link from 'next/link';

import { useTheme } from '@bubbles/theme';
import { Button } from '@bubbles/ui/shadcn/button';
import { Menu, Moon, Sun, X } from 'lucide-react';

/** Provides in-page navigation and a persistent choice of Cologne by day or night. */
export function SiteHeader() {
  const { isHydrated, resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const switchLabel = isDark
    ? 'Helle Ansicht einschalten'
    : 'Dunkle Ansicht einschalten';
  const [open, setOpen] = useState(false);
  const menuTrigger = useRef<HTMLButtonElement>(null);

  return (
    <header
      id="oben"
      className="site-header wrap"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          setOpen(false);
          menuTrigger.current?.focus();
        }
      }}>
      <Link className="wordmark" href="/#oben" onClick={() => setOpen(false)}>
        <Image src="/images/bubbles-icon.webp" alt="" width={50} height={47} />
        Manuel Fahrenholz
      </Link>
      <Button
        className="menu-toggle"
        variant="ghost"
        size="icon"
        ref={menuTrigger}
        aria-label={open ? 'Menü schließen' : 'Menü öffnen'}
        aria-controls="navigation"
        aria-expanded={open}
        onClick={() => setOpen(!open)}>
        {open ? <X aria-hidden /> : <Menu aria-hidden />}
      </Button>
      <nav id="navigation" aria-label="Hauptnavigation" data-open={open}>
        <Link href="/#projekte" onClick={() => setOpen(false)}>
          Projekte
        </Link>
        <Link href="/#werdegang" onClick={() => setOpen(false)}>
          Werdegang
        </Link>
        <Link href="/#kontakt" onClick={() => setOpen(false)}>
          Kontakt
        </Link>
      </nav>
      <Button
        className="theme-toggle"
        variant="ghost"
        size="icon"
        aria-label={isHydrated ? switchLabel : 'Farbmodus wechseln'}
        onClick={() => setTheme(isDark ? 'light' : 'dark')}>
        <Sun aria-hidden className="sun" />
        <Moon aria-hidden className="moon" />
      </Button>
    </header>
  );
}
