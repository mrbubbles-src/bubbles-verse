import type { ReactNode } from 'react';

/**
 * Describes one breadcrumb segment in the shared header.
 */
export type BubblesBreadcrumb = {
  label: string;
  href?: string;
};

/**
 * Defines override class hooks for the shared injected app header.
 */
export type BubblesAppHeaderClassNames = {
  root?: string;
  inner?: string;
  leading?: string;
  triggerGroup?: string;
  meta?: string;
  breadcrumbs?: string;
  subtitleRow?: string;
  subtitle?: string;
  subtitleAction?: string;
  mobileTopActions?: string;
  actions?: string;
};

/**
 * Defines the public props contract for the injected shared app header.
 */
export type BubblesAppHeaderProps = {
  breadcrumbs?: BubblesBreadcrumb[];
  subtitle?: ReactNode;
  subtitleAction?: ReactNode;
  mobileTopActions?: ReactNode;
  actions?: ReactNode;
  classNames?: BubblesAppHeaderClassNames;
};
