import { ComponentPropsWithoutRef } from 'react';

import { Route } from 'next';
import Link from 'next/link';

import { isSafeMarkdownUrl } from '@bubbles/markdown-renderer/urls';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@bubbles/ui/shadcn/tooltip';

type AnchorProps = ComponentPropsWithoutRef<'a'>;

const VaultLink = ({ href, children, ...props }: AnchorProps) => {
  if (!href || !isSafeMarkdownUrl(href)) return <>{children}</>;
  const className =
    'text-primary hover:text-primary/80 inline-block cursor-pointer font-bold underline underline-offset-4 transition-[color,scale] motion-reduce:transition-none duration-300 ease-in-out active:scale-95';
  if (href?.startsWith('/')) {
    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <Link href={href as Route} className={className} {...props}>
              {children}
            </Link>
          }
        />
        <TooltipContent className="TooltipContent z-[1001] max-w-[20rem] font-bold text-pretty md:max-w-full">
          {href === '/' ? 'Zum Vault-Eingang' : `Navigiere zu ${href}`}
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
          {`Scroll zur ${href} Sektion`}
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
      <TooltipContent className="TooltipContent z-[1001] max-w-[20rem] font-bold text-pretty md:max-w-full">{`Öffne '${href}' in einem neuen Tab`}</TooltipContent>
    </Tooltip>
  );
};

export default VaultLink;
