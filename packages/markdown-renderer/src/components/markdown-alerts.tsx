'use client';

import type { ReactNode } from 'react';

import Image from 'next/image';

import { useLanguage } from '@bubbles/ui/components/language-provider';
import {
  Alert02Icon,
  AlertCircleIcon,
  HugeiconsIcon,
  SkullIcon,
  SmileIcon,
} from '@bubbles/ui/lib/hugeicons';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@bubbles/ui/shadcn/card';

import VaultyIcon from '../assets/vaulty.webp';

export type MarkdownAlertsProps = {
  type?: 'info' | 'success' | 'warning' | 'danger';
  title?: string;
  children: ReactNode;
};

/**
 * Render the reference alert card variants used inside stored MDX content.
 *
 * @param props - Alert styling and body content.
 * @returns Styled alert card with title, body, and footer signature.
 */
export function MarkdownAlerts({
  type = 'info',
  title,
  children,
}: MarkdownAlertsProps) {
  const en = useLanguage('de') === 'en';
  const styles = {
    info: 'bg-ctp-latte-blue/10 dark:bg-ctp-mocha-blue/10',
    success: 'bg-ctp-latte-green/10 dark:bg-ctp-mocha-green/10',
    warning: 'bg-ctp-latte-yellow/15 dark:bg-ctp-mocha-yellow/10',
    danger: 'bg-ctp-latte-red/10 dark:bg-ctp-mocha-red/10',
  };
  const icons = {
    info: AlertCircleIcon,
    success: SmileIcon,
    warning: Alert02Icon,
    danger: SkullIcon,
  };
  const labels = {
    info: en ? 'Did you know?' : 'Wusstest Du schon?',
    success: en ? 'An old favourite!' : 'Ah, der Klassiker!',
    warning: en
      ? 'Better safe than sorry!'
      : 'Vorsicht ist besser als Nachsicht!',
    danger: en
      ? 'Welcome to the danger zone!'
      : 'Willkommen in der Gefahrenzone!',
  };
  return (
    <Card
      className={`${styles[type]} my-6 gap-3 rounded-xs text-pretty text-foreground ring-0`}>
      <CardHeader>
        <CardTitle>
          <h3 className="flex items-start gap-2 text-base leading-6 font-semibold">
            <HugeiconsIcon
              aria-hidden
              icon={icons[type] ?? AlertCircleIcon}
              strokeWidth={2}
              className="mt-0.5 size-5 shrink-0"
            />
            <span>{title ?? labels[type]}</span>
          </h3>
        </CardTitle>
      </CardHeader>
      <CardContent className="text-base/relaxed whitespace-pre-wrap">
        {children}
      </CardContent>
      <CardFooter className="justify-end pr-4">
        <VaultySignature />
      </CardFooter>
    </Card>
  );
}

/** The shared editor and legacy Vault alerts use the same signature. */
export function VaultySignature() {
  const en = useLanguage('de') === 'en';
  return (
    <span className="flex place-items-center gap-1 text-sm font-semibold italic">
      – Vaulty{' '}
      <Image
        src={VaultyIcon}
        alt={
          en
            ? 'A purple safe with a book and a golden key'
            : 'Ein violetter Tresor mit Buch und goldenem Schlüssel'
        }
        width={40}
        height={40}
        className="w-auto motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-in-out motion-safe:hover:scale-110"
      />
    </span>
  );
}
