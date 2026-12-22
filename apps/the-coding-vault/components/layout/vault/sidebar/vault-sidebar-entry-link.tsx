'use client';

import { Route } from 'next';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { SidebarMenuButton } from '@bubbles/ui/shadcn/sidebar';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@bubbles/ui/shadcn/tooltip';

interface VaultSidebarEntryLinkProps {
  slug: string;
  title: string;
}

const VaultSidebarEntryLink = ({ slug, title }: VaultSidebarEntryLinkProps) => {
  const pathname = usePathname();
  const isActive = pathname.toLowerCase() === `/vault/${slug}`.toLowerCase();

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <SidebarMenuButton
            variant="outline"
            className={`opacity-0 transition-[opacity,scale] duration-300 ease-in-out group-data-open/collapsible:opacity-100 motion-reduce:transition-none ${isActive ? 'scale-105' : ''}`}
            render={
              <Link href={`/vault/${slug}` as Route} prefetch={false}>
                <span className={isActive ? 'font-bold' : ''}>{title}</span>
              </Link>
            }
            isActive={isActive}
          />
        }
      />
      <TooltipContent
        side="right"
        className="TooltipContent z-[1001] max-w-[20rem] font-bold text-pretty md:max-w-full">
        {title}
      </TooltipContent>
    </Tooltip>
  );
};

export default VaultSidebarEntryLink;
