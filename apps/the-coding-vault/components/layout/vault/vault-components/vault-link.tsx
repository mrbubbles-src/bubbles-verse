'use client';

import { ComponentPropsWithoutRef } from 'react';

import { Route } from 'next';
import Link from 'next/link';

import { isSafeMarkdownUrl } from '@bubbles/markdown-renderer/urls';
import { localPath } from '@bubbles/ui/lib/languages';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@bubbles/ui/shadcn/tooltip';

import { useCopy } from '@/i18n/client';

type AnchorProps = ComponentPropsWithoutRef<'a'>;

const VaultLink = ({ href, children, ...props }: AnchorProps) => {
  const { t, language } = useCopy();

  if (!href || !isSafeMarkdownUrl(href)) return <>{children}</>;
  const className =
    'text-primary hover:text-primary/80 inline-block cursor-pointer font-bold underline underline-offset-4 transition-[color,scale] motion-reduce:transition-none duration-300 ease-in-out active:scale-95';
  if (href?.startsWith('/')) {
    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <Link
              href={
                (/^(?:\/(?:admin|vault)(?:[/?#]|$)|\/(?:[?#]|$))/.test(href)
                  ? localPath(language, href)
                  : href) as Route
              }
              className={className}
              {...props}>
              {children}
            </Link>
          }
        />
        <TooltipContent className="TooltipContent z-[1001] max-w-[20rem] font-bold text-pretty md:max-w-full">
          {href === '/' ? t('Zum Vault-Eingang') : t('Navigiere zu {0}', href)}
        </TooltipContent>
      </Tooltip>
    );
  }
  if (href?.startsWith('#')) {
    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <a href={href} className={className} {...props}>
              {children}
            </a>
          }
        />
        <TooltipContent className="TooltipContent z-[1001] max-w-[20rem] font-bold text-pretty md:max-w-full">
          {t('Scroll zur {0} Sektion', href)}
        </TooltipContent>
      </Tooltip>
    );
  }
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className={className}
            {...props}>
            {children}
          </a>
        }
      />
      <TooltipContent className="TooltipContent z-[1001] max-w-[20rem] font-bold text-pretty md:max-w-full">
        {t("Öffne '{0}' in einem neuen Tab", href)}
      </TooltipContent>
    </Tooltip>
  );
};

export default VaultLink;
