'use client';

import type { Route } from 'next';

import { useLayoutEffect, useRef, ViewTransition } from 'react';

import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';

import type { Language } from '../lib/languages';
import Earth from '../assets/earth.svg';
import { localPath } from '../lib/languages';
import { useLanguage, useLanguageTransition } from './language-provider';
import { Button } from './shadcn/button';
import { SwitchHint } from './switch-hint';

/** Match the control to the same globe when the translated route streams a shell. */
export function LanguageGlobe() {
  return (
    <ViewTransition
      name="language-earth"
      default={{ language: 'language-turn', default: 'none' }}>
      <Image
        src={Earth}
        loading="eager"
        width={26}
        height={26}
        alt=""
        unoptimized
        className="size-6 shrink-0"
      />
    </ViewTransition>
  );
}

type LinkProps = {
  target: Language;
  label: string;
  href: string;
  query?: Record<string, string>;
  fragment?: () => string;
  className?: string;
};

/** Keep a real translation link for new tabs and no-script visits. The active
 * tab uses the App Router, including filters and fragments changed via history. */
export function LanguageLink({
  target,
  label,
  href,
  query,
  fragment,
  className = 'h-9 shrink-0 gap-1 px-1.5 tabular-nums',
}: LinkProps) {
  const router = useRouter();
  const [pending, navigate] = useLanguageTransition();
  const destination = useRef('');
  useLayoutEffect(() => {
    if (!pending) return;
    const url = destination.current;
    const top = window.scrollY;
    // On a cold route a streamed segment can still scroll a fragment to
    // the top despite scroll: false. Finish after the router's layout effects,
    // before the browser snapshots the translation. Ignore other navigations.
    return () => {
      queueMicrotask(() => {
        if (window.location.href === url && window.scrollY !== top)
          window.scrollTo({ top, behavior: 'instant' });
      });
    };
  }, [pending]);
  const extra = new URLSearchParams(query);
  return (
    <SwitchHint label={label} language={target}>
      <Button
        data-switch="language"
        nativeButton={false}
        role="link"
        variant="ghost"
        size="sm"
        className={className}
        render={
          <a
            aria-label={label}
            lang={target}
            hrefLang={target}
            href={extra.size ? href + '?' + extra : href}
            onClick={(event) => {
              const link = event.currentTarget;
              const search = new URLSearchParams(window.location.search);
              for (const [name, value] of extra) search.set(name, value);
              link.search = extra.size
                ? search.toString()
                : window.location.search;
              link.hash = fragment?.() ?? window.location.hash;

              if (
                event.defaultPrevented ||
                event.button !== 0 ||
                event.metaKey ||
                event.ctrlKey ||
                event.shiftKey ||
                event.altKey
              )
                return;
              event.preventDefault();
              destination.current = link.href;
              const route = (link.pathname + link.search + link.hash) as Route;
              const reduce = window.matchMedia?.(
                '(prefers-reduced-motion: reduce)'
              ).matches;
              navigate(() =>
                router.push(route, {
                  scroll: false,
                  transitionTypes: reduce ? [] : ['language'],
                })
              );
            }}
          />
        }>
        <LanguageGlobe />
        {target.toUpperCase()}
      </Button>
    </SwitchHint>
  );
}

/** Apps with matching slugs need only the other locale prefix. */
export function LanguageSwitch({
  query,
}: { query?: Record<string, string> } = {}) {
  const target = useLanguage() === 'de' ? 'en' : 'de';
  const pathname = usePathname();
  return (
    <LanguageLink
      target={target}
      label={target === 'de' ? 'Auf Deutsch wechseln' : 'Switch to English'}
      href={localPath(target, pathname)}
      query={query}
    />
  );
}
