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
export function LanguageSwitch() {
  const language = useLanguage();
  const target = language === 'de' ? 'en' : 'de';
  const label = target === 'de' ? 'Auf Deutsch wechseln' : 'Switch to English';
  const pathname = usePathname();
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
                  href={localPath(target, pathname)}
                  onClick={(event) => {
                    event.currentTarget.search = window.location.search;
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
