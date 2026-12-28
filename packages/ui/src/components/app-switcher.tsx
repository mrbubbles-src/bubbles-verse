'use client';

import { useState } from 'react';

import Image from 'next/image';

import dashboard from '../assets/favicons/dashboard.png';
import itCounts from '../assets/favicons/it-counts.png';
import teacherBuddy from '../assets/favicons/teacherbuddy.png';
import codingVault from '../assets/favicons/the-coding-vault.png';
import website from '../assets/favicons/website.png';
import { useHydrated } from '../hooks/use-hydrated';
import { appOrigin } from '../lib/app-origins';
import {
  ArrowUpRight01Icon,
  DialpadCircle01Icon,
  HugeiconsIcon,
  Tick02Icon,
} from '../lib/hugeicons';
import { useLanguage } from './language-provider';
import { Button } from './shadcn/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuTrigger,
} from './shadcn/dropdown-menu';
import { SwitchHint } from './switch-hint';

const apps = [
  {
    id: 'teacherbuddy',
    name: 'TeacherBuddy',
    icon: teacherBuddy,
  },
  {
    id: 'the-coding-vault',
    name: 'The Coding Vault',
    icon: codingVault,
  },
  {
    id: 'it-counts',
    name: 'It Counts',
    icon: itCounts,
  },
  {
    id: 'website',
    name: 'MrBubbles',
    icon: website,
  },
  {
    id: 'dashboard',
    name: 'Dashboard',
    icon: dashboard,
  },
] as const;

type App = Exclude<(typeof apps)[number]['id'], 'website'>;

const row = 'flex min-h-11 items-center gap-2.5 rounded-xs px-2.5 py-2 text-sm';

/** Only the language follows a switch. Never forward the current URL or draft. */
export function AppSwitcher({ current }: { current: App }) {
  const hydrated = useHydrated();
  const language = useLanguage();
  const de = language === 'de';
  const label = de ? 'App wechseln' : 'Switch apps';
  const [open, setOpen] = useState(false);

  return (
    <DropdownMenu onOpenChange={setOpen}>
      <SwitchHint label={label} disabled={!hydrated || open}>
        <DropdownMenuTrigger
          disabled={!hydrated}
          aria-label={label}
          data-switch="apps"
          render={<Button variant="ghost" size="icon" className="size-9" />}>
          <HugeiconsIcon
            aria-hidden
            icon={DialpadCircle01Icon}
            className="size-5 fill-current"
            strokeWidth={0.5}
          />
        </DropdownMenuTrigger>
      </SwitchHint>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        aria-label={label}
        className="w-64 max-w-[calc(100vw-1rem)] bg-popover p-1.5">
        {apps.map((app) => {
          const privateApp = app.id === 'dashboard';
          const title = (
            <>
              <Image
                src={app.icon}
                alt=""
                width={24}
                height={24}
                unoptimized
                className="size-6 shrink-0"
              />
              {app.name}
              {privateApp && (
                <span className="text-xs font-normal">
                  {de ? 'Privat' : 'Private'}
                </span>
              )}
            </>
          );

          if (app.id === current) {
            return (
              <DropdownMenuItem
                key={app.id}
                label={app.name}
                disabled
                aria-current="true"
                className={`${row} bg-primary font-semibold text-primary-foreground data-disabled:opacity-100`}>
                {title}
                <HugeiconsIcon
                  aria-hidden
                  icon={Tick02Icon}
                  className="ms-auto size-4 shrink-0"
                />
              </DropdownMenuItem>
            );
          }

          return (
            <DropdownMenuLinkItem
              key={app.id}
              label={app.name}
              closeOnClick
              href={appOrigin(app.id) + '/' + language}
              target="_blank"
              rel={
                privateApp
                  ? 'noopener noreferrer nofollow'
                  : 'noopener noreferrer'
              }
              className={`${row} font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset data-highlighted:bg-foreground/10`}>
              {title}
              <span className="sr-only">
                {de ? 'Öffnet einen neuen Tab' : 'Opens in a new tab'}
              </span>
              <HugeiconsIcon
                aria-hidden
                icon={ArrowUpRight01Icon}
                className="ms-auto size-4 shrink-0"
              />
            </DropdownMenuLinkItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
