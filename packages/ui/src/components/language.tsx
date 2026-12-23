'use client';

import { usePathname } from 'next/navigation';

import { GlobeIcon, HugeiconsIcon } from '../lib/hugeicons';
import { localPath } from '../lib/languages';
import { useLanguage } from './language-provider';
import { Button } from './shadcn/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from './shadcn/tooltip';

/** An explicit route change keeps the current subpage, filters and deep link.
 * Read the query only on activation so cached layouts can render without request data. */
export function LanguageSwitch({
  query,
}: { query?: Record<string, string> } = {}) {
  const language = useLanguage();
  const target = language === 'de' ? 'en' : 'de';
  const label = target === 'de' ? 'Auf Deutsch wechseln' : 'Switch to English';
  const pathname = usePathname();
  const destination = localPath(target, pathname);
  const extra = new URLSearchParams(query);
  const href = extra.size ? destination + '?' + extra : destination;
  return (
    <TooltipProvider delay={520}>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              nativeButton={false}
              role="link"
              variant="ghost"
              size="sm"
              className="shrink-0 gap-1 px-2 tabular-nums"
              render={
                <a
                  aria-label={label}
                  lang={target}
                  hrefLang={target}
                  href={href}
                  onClick={(event) => {
                    const search = new URLSearchParams(window.location.search);
                    for (const [name, value] of extra) search.set(name, value);
                    event.currentTarget.search = extra.size
                      ? search.toString()
                      : window.location.search;
                    event.currentTarget.hash = window.location.hash;
                  }}
                />
              }>
              <HugeiconsIcon
                icon={GlobeIcon}
                className="size-4"
                aria-hidden="true"
              />
              {target.toUpperCase()}
            </Button>
          }
        />
        <TooltipContent>
          <span lang={target}>{label}</span>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
