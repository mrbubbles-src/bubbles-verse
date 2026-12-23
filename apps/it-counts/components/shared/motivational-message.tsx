'use client';

import { cn } from '@bubbles/ui/lib/utils';

import { useCopy } from '@/i18n/client';

type MotivationalMessageProps = {
  message: string;
  className?: string;
};

/**
 * Renders the calm text-only encouragement used on the dashboard and
 * inside the logging flow without introducing card-like chrome.
 */
export function MotivationalMessage({
  message,
  className,
}: MotivationalMessageProps) {
  const { label } = useCopy();

  return (
    <p
      className={cn(
        'max-w-sm text-center text-sm/6 text-balance text-muted-foreground',
        className
      )}>
      {label(message)}
    </p>
  );
}
