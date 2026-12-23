'use client';

import { Route } from 'next';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { SidebarMenuButton, useSidebar } from '@bubbles/ui/shadcn/sidebar';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@bubbles/ui/shadcn/tooltip';

import { useCopy } from '@/i18n/client';

interface VaultSidebarEntryLinkProps {
  slug: string;
  title: string;
}

const VaultSidebarEntryLink = ({ slug, title }: VaultSidebarEntryLinkProps) => {
  const { href } = useCopy();

  const { isMobile, setOpenMobile } = useSidebar();
  const pathname = usePathname();
  const url = href(`/vault/${slug}`);
  const isActive = pathname.toLowerCase() === url.toLowerCase();

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <SidebarMenuButton
            variant="outline"
            className={`opacity-0 transition-[opacity,scale] duration-300 ease-in-out group-data-open/collapsible:opacity-100 motion-reduce:transition-none max-md:h-auto max-md:min-h-9 max-md:[&>span:last-child]:wrap-anywhere max-md:[&>span:last-child]:whitespace-normal ${isActive ? 'scale-105' : ''}`}
            render={
              <Link
                href={url as Route}
                prefetch={false}
                onNavigate={() => {
                  if (isMobile) setOpenMobile(false);
                }}>
                <span className={isActive ? 'font-bold' : ''}>{title}</span>
              </Link>
            }
            isActive={isActive}
          />
        }
      />
      <TooltipContent
        hidden={isMobile}
        side="right"
        className="TooltipContent z-[1001] max-w-[20rem] font-bold text-pretty md:max-w-full">
        {title}
      </TooltipContent>
    </Tooltip>
  );
};

export default VaultSidebarEntryLink;
