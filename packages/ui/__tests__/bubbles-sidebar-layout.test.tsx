import type { ComponentProps } from 'react';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { BubblesSidebarData } from '../src/lib/bubbles-sidebar';
import { BubblesSidebarLayout } from '../src/components/bubbles-sidebar/bubbles-sidebar-layout';
import { LanguageProvider } from '../src/components/language-provider';
import { Cancel01Icon } from '../src/lib/hugeicons';

const usePathnameMock = vi.fn();
const pushMock = vi.fn();

vi.mock('next/navigation', () => ({
  usePathname: () => usePathnameMock(),
  useRouter: () => ({
    push: pushMock,
  }),
}));

vi.mock('next/link', () => ({
  default: ({
    children,
    href,
    prefetch,
    onNavigate,
    ...props
  }: ComponentProps<'a'> & {
    href: string;
    prefetch?: boolean;
    onNavigate?: () => void;
  }) => (
    <a href={href} data-prefetch={prefetch} onClick={onNavigate} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('next/image', () => ({
  default: (
    props: ComponentProps<'img'> & {
      src: string;
      alt: string;
      priority?: boolean;
    }
  ) => {
    const { priority, ...imageProps } = props;

    void priority;

    return <img {...imageProps} />;
  },
}));

const sidebarData: BubblesSidebarData = {
  brand: {
    href: '/',
    compactLogo: {
      src: '/compact-logo.png',
      alt: 'Compact logo',
    },
    fullLogo: {
      src: '/full-logo.png',
      alt: 'Full logo',
    },
  },
  sections: [
    {
      id: 'workspace',
      title: 'Workspace',
      items: [
        {
          id: 'dashboard',
          title: 'Dashboard',
          href: '/',
        },
        {
          id: 'docs',
          title: 'Docs',
          match: 'prefix',
          children: [
            {
              id: 'guides',
              title: 'Guides',
              children: [
                {
                  id: 'intro',
                  title: 'Intro',
                  href: '/docs/guides/intro',
                  navigateHref: '/docs/guides/intro?draft=resume',
                  action: {
                    ariaLabel: 'Dismiss intro',
                    icon: Cancel01Icon,
                    showOnHover: false,
                  },
                },
              ],
            },
          ],
        },
      ],
    },
  ],
};

describe('BubblesSidebarLayout', () => {
  beforeEach(() => {
    usePathnameMock.mockReturnValue('/');
    pushMock.mockReset();
  });

  it('renders the layout shell without an injected header', () => {
    render(
      <BubblesSidebarLayout sidebarData={sidebarData}>
        <div>Body content</div>
      </BubblesSidebarLayout>
    );

    expect(
      document.querySelector('[data-sidebar="trigger"]')
    ).not.toBeInTheDocument();
    expect(screen.getByText('Body content')).toBeInTheDocument();
  });

  it('renders an injected header node above the content', () => {
    render(
      <BubblesSidebarLayout
        sidebarData={sidebarData}
        header={<header>Header</header>}>
        <div>Body content</div>
      </BubblesSidebarLayout>
    );

    expect(screen.getByText('Header')).toBeInTheDocument();
    expect(screen.getByText('Body content')).toBeInTheDocument();
  });

  it('does not rely on a browser title tooltip for the sidebar rail', () => {
    render(
      <BubblesSidebarLayout sidebarData={sidebarData}>
        <div>Body content</div>
      </BubblesSidebarLayout>
    );

    expect(
      document.querySelector('[data-slot="sidebar-rail"]')
    ).not.toHaveAttribute('title');
  });

  it('shows the active subtree on route changes while respecting manual toggles within it', async () => {
    const user = userEvent.setup();
    const layout = () => (
      <BubblesSidebarLayout sidebarData={sidebarData}>
        <div>Body</div>
      </BubblesSidebarLayout>
    );
    const { rerender } = render(layout());
    expect(screen.queryByRole('link', { name: 'Intro' })).toBeNull();
    usePathnameMock.mockReturnValue('/docs/guides/intro');
    rerender(layout());
    expect(screen.getByRole('link', { name: 'Intro' })).toBeVisible();
    const docs = screen.getByRole('button', { name: 'Docs' });
    const group = docs.closest('[data-slot="collapsible"]');
    expect(group).toHaveAttribute('data-open');
    expect(
      group?.querySelector('[data-slot="collapsible-content"]')
    ).toHaveClass('motion-reduce:transition-none');
    await user.click(docs);
    rerender(layout());
    expect(docs).toHaveAttribute('aria-expanded', 'false');
    usePathnameMock.mockReturnValue('/');
    rerender(layout());
    usePathnameMock.mockReturnValue('/docs/guides/intro');
    rerender(layout());
    expect(screen.getByRole('link', { name: 'Intro' })).toBeVisible();
  });

  it('uses the parent icon in the rail, opens only the active children and keeps the groups independent', async () => {
    usePathnameMock.mockReturnValue('/a/react/intro');
    const user = userEvent.setup();
    const data: BubblesSidebarData = {
      brand: sidebarData.brand,
      sections: ['a', 'b'].map((id) => ({
        id,
        title: 'Branch ' + id,
        leading: <span aria-hidden data-testid={'icon-' + id} />,
        collapsible: true,
        items: [
          {
            id: 'react-' + id,
            title: 'React ' + id,
            count: 1,
            children: [
              {
                id: 'post-' + id,
                title: 'Intro ' + id,
                href: '/' + id + '/react/intro',
                prefetch: false,
              },
            ],
          },
        ],
      })),
    };
    render(
      <BubblesSidebarLayout sidebarData={data} defaultOpen={false}>
        <div>Body</div>
      </BubblesSidebarLayout>
    );
    const button = (name: string) => screen.getByRole('button', { name });
    expect(screen.queryByRole('button', { name: 'React a' })).toBeNull();
    expect(button('Branch a')).toContainElement(screen.getByTestId('icon-a'));
    await user.click(button('Branch a'));
    expect(button('React a')).toHaveAttribute('aria-expanded', 'true');
    const link = screen.getByRole('link', { name: 'Intro a' });
    expect(link).toHaveAttribute('aria-current', 'page');
    expect(link).toHaveAttribute('data-prefetch', 'false');
    expect(link.closest('[data-sidebar="menu-sub"]')).toHaveClass(
      'mr-0',
      'pr-0',
      'translate-x-0'
    );
    expect(button('React b')).toHaveAttribute('aria-expanded', 'false');
    await user.click(button('Branch b'));
    expect(button('Branch b')).toHaveAttribute('aria-expanded', 'false');
    expect(link).toBeVisible();
  });
  it('auto-expands recursive groups for an active descendant', () => {
    usePathnameMock.mockReturnValue('/docs/guides/intro');

    render(
      <BubblesSidebarLayout sidebarData={sidebarData}>
        <div>Body content</div>
      </BubblesSidebarLayout>
    );

    expect(screen.getByRole('link', { name: 'Intro' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Intro' })).toHaveClass('w-full');
    expect(screen.getByRole('link', { name: 'Intro' })).toHaveAttribute(
      'href',
      '/docs/guides/intro?draft=resume'
    );
    expect(document.querySelector('[data-sidebar="menu-sub"]')).not.toHaveClass(
      'w-full'
    );
    expect(screen.getByRole('link', { name: 'Intro' })).toHaveClass(
      'group-has-data-[sidebar=menu-action]/menu-sub-item:pr-12'
    );
    expect(screen.getByRole('link', { name: 'Intro' })).toHaveClass(
      'peer/menu-sub-button'
    );
    expect(screen.getByRole('link', { name: 'Intro' })).toHaveClass(
      'group-hover/menu-sub-item:bg-sidebar-accent'
    );
    expect(screen.getByRole('link', { name: 'Intro' })).toHaveClass(
      'duration-150'
    );
    expect(
      screen.getByRole('button', { name: 'Dismiss intro' })
    ).toHaveAttribute('data-sidebar', 'menu-action');
    expect(screen.getByRole('button', { name: 'Dismiss intro' })).toHaveClass(
      '-translate-y-1/2'
    );
    expect(
      document.querySelector('[data-sidebar="menu-sub-item"]')
    ).toHaveClass('w-full');
  });

  it('supports prefix route matching for parent items', () => {
    usePathnameMock.mockReturnValue('/docs/guides/intro');

    render(
      <BubblesSidebarLayout sidebarData={sidebarData}>
        <div>Body content</div>
      </BubblesSidebarLayout>
    );

    expect(screen.getByRole('button', { name: /^docs$/i })).toHaveAttribute(
      'data-active'
    );
  });

  it('does not render the user footer menu without a user', () => {
    render(
      <BubblesSidebarLayout sidebarData={sidebarData}>
        <div>Body content</div>
      </BubblesSidebarLayout>
    );

    expect(screen.queryByText('jane@example.com')).not.toBeInTheDocument();
    expect(
      screen.queryByText('Autorenprofil bearbeiten')
    ).not.toBeInTheDocument();
  });

  it('renders the user footer menu and its entries', async () => {
    const user = userEvent.setup();

    render(
      <BubblesSidebarLayout
        sidebarData={sidebarData}
        user={{
          name: 'Jane Doe',
          email: 'jane@example.com',
          dashboardHref: '/dashboard',
          settingsHref: '/settings',
          logoutHref: '/logout',
        }}>
        <div>Body content</div>
      </BubblesSidebarLayout>
    );

    await user.click(screen.getByRole('button', { name: /jane doe/i }));

    expect(
      await screen.findByText('Autorenprofil bearbeiten')
    ).toBeInTheDocument();
    expect(screen.getByText('Abmelden')).toBeInTheDocument();
    expect(screen.getAllByText('Dashboard').length).toBeGreaterThan(1);
  });

  it.each(['de', 'en'] as const)(
    'submits logout explicitly and returns to the %s sign-in page',
    async (language) => {
      const user = userEvent.setup();
      render(
        <LanguageProvider language={language}>
          <BubblesSidebarLayout
            sidebarData={sidebarData}
            user={{
              name: 'Jane Doe',
              email: 'jane@example.com',
              dashboardHref: '/dashboard',
              settingsHref: '/settings',
              logoutHref: '/auth/logout',
              logoutMethod: 'post',
              afterLogoutHref: '/' + language + '/login',
            }}>
            <div>Body content</div>
          </BubblesSidebarLayout>
        </LanguageProvider>
      );
      await user.click(screen.getByRole('button', { name: /jane doe/i }));
      expect(
        await screen.findByText(
          language === 'de' ? 'Autorenprofil bearbeiten' : 'Edit author profile'
        )
      ).toBeInTheDocument();
      const button = await screen.findByRole('menuitem', {
        name: language === 'de' ? 'Abmelden' : 'Sign out',
      });
      const form = button.closest('form');
      expect(form).toHaveAttribute('method', 'post');
      expect(form).toHaveAttribute('action', '/auth/logout');
      expect(new FormData(form!).get('next')).toBe('/' + language + '/login');
      const submit = vi.fn((event: Event) => event.preventDefault());
      form?.addEventListener('submit', submit);
      expect(submit).not.toHaveBeenCalled();
      await user.click(button);
      expect(submit).toHaveBeenCalledOnce();
    }
  );

  it('merges layout class name hooks onto the expected shell wrappers', () => {
    render(
      <BubblesSidebarLayout
        sidebarData={sidebarData}
        classNames={{
          root: 'layout-root',
          sidebar: 'layout-sidebar',
          sidebarHeader: 'layout-sidebar-header',
          sidebarContent: 'layout-sidebar-content',
          sidebarInset: 'layout-sidebar-inset',
          content: 'layout-content',
        }}>
        <div>Body content</div>
      </BubblesSidebarLayout>
    );

    expect(document.querySelector('.layout-root')).toBeInTheDocument();
    expect(document.querySelector('.layout-sidebar')).toBeInTheDocument();
    expect(
      document.querySelector('.layout-sidebar-header')
    ).toBeInTheDocument();
    expect(
      document.querySelector('.layout-sidebar-content')
    ).toBeInTheDocument();
    expect(document.querySelector('.layout-sidebar-inset')).toBeInTheDocument();
    expect(document.querySelector('.layout-content')).toBeInTheDocument();
    expect(document.querySelector('.layout-sidebar-inset')).toHaveClass(
      'min-w-0'
    );
  });
});
