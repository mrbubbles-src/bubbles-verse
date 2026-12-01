import type { ComponentProps, ReactNode } from 'react';

import { BubblesAppHeader } from '@bubbles/ui/components/bubbles-app-header';
import { SidebarProvider } from '@bubbles/ui/shadcn/sidebar';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/link', () => ({
  default: ({
    children,
    href,
    ...props
  }: ComponentProps<'a'> & { href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

function renderHeader(component: ReactNode) {
  return render(<SidebarProvider>{component}</SidebarProvider>);
}

describe('BubblesAppHeader', () => {
  it('renders breadcrumbs, subtitle, and subtitle action', () => {
    renderHeader(
      <BubblesAppHeader
        breadcrumbs={[{ label: 'Dashboard', href: '/' }, { label: 'Students' }]}
        subtitle="Choose a workflow to get started."
        subtitleAction={<button type="button">Open page info</button>}
      />
    );

    const breadcrumb = screen.getByLabelText('breadcrumb');

    expect(
      document.querySelector('[data-sidebar="trigger"]')
    ).toBeInTheDocument();
    expect(
      within(breadcrumb).getByRole('link', { name: 'Dashboard' })
    ).toBeInTheDocument();
    expect(screen.getByText('Students')).toHaveClass('text-primary');
    expect(
      screen.getByText('Choose a workflow to get started.')
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Open page info' })
    ).toBeVisible();
  });

  it('marks only the last breadcrumb as current when ancestors have no link', () => {
    renderHeader(
      <BubblesAppHeader
        breadcrumbs={[
          { label: 'Workspace' },
          { label: 'Reports' },
          { label: 'Weekly' },
        ]}
      />
    );

    const trail = screen.getByRole('navigation', { name: 'breadcrumb' });
    expect(within(trail).getByText('Workspace')).toBeVisible();
    expect(within(trail).getByText('Reports')).toBeVisible();
    expect(trail.querySelectorAll('[aria-current]')).toHaveLength(1);
    expect(within(trail).getAllByRole('link')).toEqual([
      within(trail).getByRole('link', { name: 'Weekly', current: 'page' }),
    ]);
  });

  it('renders injected mobile top actions and shared actions', () => {
    renderHeader(
      <BubblesAppHeader
        mobileTopActions={<button type="button">Theme</button>}
        actions={<button type="button">Timer</button>}
      />
    );

    expect(screen.getByRole('button', { name: 'Theme' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Timer' })).toHaveLength(2);
  });

  it('uses responsive-only flex classes for mobile action wrappers', () => {
    renderHeader(
      <BubblesAppHeader
        mobileTopActions={<button type="button">Theme</button>}
        actions={<button type="button">Timer</button>}
        classNames={{
          mobileTopActions: 'header-mobile-top-actions',
          actions: 'header-actions',
        }}
      />
    );

    const mobileTopActions = document.querySelector(
      '.header-mobile-top-actions'
    );
    const actionContainers = document.querySelectorAll('.header-actions');
    const mobileActions = [...actionContainers].find((container) =>
      container.className.includes('max-md:flex')
    );

    expect(mobileTopActions).toHaveClass('max-md:flex', 'md:hidden');
    expect(mobileTopActions).not.toHaveClass('flex');
    expect(mobileActions).toBeDefined();
    expect(mobileActions).toHaveClass('max-md:flex', 'md:hidden');
    expect(mobileActions).not.toHaveClass('flex');
  });

  it('merges header class name hooks onto the expected wrappers', () => {
    renderHeader(
      <BubblesAppHeader
        actions={<button type="button">Timer</button>}
        mobileTopActions={<button type="button">Theme</button>}
        classNames={{
          root: 'header-root',
          inner: 'header-inner',
          leading: 'header-leading',
          triggerGroup: 'header-trigger-group',
          meta: 'header-meta',
          subtitleRow: 'header-subtitle-row',
          subtitle: 'header-subtitle',
          subtitleAction: 'header-subtitle-action',
          mobileTopActions: 'header-mobile-top-actions',
          actions: 'header-actions',
        }}
        subtitle={<span>Subtitle</span>}
        subtitleAction={<button type="button">Info</button>}
      />
    );

    expect(document.querySelector('.header-root')).toBeInTheDocument();
    expect(document.querySelector('.header-inner')).toBeInTheDocument();
    expect(document.querySelector('.header-leading')).toBeInTheDocument();
    expect(document.querySelector('.header-trigger-group')).toBeInTheDocument();
    expect(document.querySelector('.header-meta')).toBeInTheDocument();
    expect(document.querySelector('.header-subtitle-row')).toBeInTheDocument();
    expect(document.querySelector('.header-subtitle')).toBeInTheDocument();
    expect(
      document.querySelector('.header-subtitle-action')
    ).toBeInTheDocument();
    expect(
      document.querySelector('.header-mobile-top-actions')
    ).toBeInTheDocument();
    expect(document.querySelector('.header-actions')).toBeInTheDocument();
  });
});
