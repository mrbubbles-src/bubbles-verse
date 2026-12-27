import { LanguageProvider } from '@bubbles/ui/components/language-provider';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import DashboardErrorPage from '@/app/[lang]/(dashboard)/error';
import { DashboardRouteState } from '@/components/dashboard-route-state';

describe('DashboardRouteState', () => {
  it('retries the route through the stable Next.js error boundary callback', async () => {
    const retry = vi.fn();
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      render(
        <LanguageProvider language="de">
          <DashboardErrorPage
            error={new Error('Loading failed')}
            retry={retry}
          />
        </LanguageProvider>
      );
      await userEvent.click(
        screen.getByRole('button', { name: 'Erneut versuchen' })
      );
      expect(retry).toHaveBeenCalledOnce();
    } finally {
      log.mockRestore();
    }
  });

  it('renders the shared route-state copy, actions, and optional detail panel', () => {
    render(
      <DashboardRouteState
        status="Status"
        title="Alles gut sichtbar"
        description="Die gemeinsame Zustandsfläche rendert Copy und Aktionen."
        visual={<span>V</span>}
        actions={<button type="button">Retry</button>}
        details={<p>Mehr Kontext</p>}
        tone="danger"
      />
    );

    expect(screen.getByText('Status')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Alles gut sichtbar' })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Die gemeinsame Zustandsfläche rendert Copy und Aktionen.'
      )
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    expect(screen.getByText('Mehr Kontext')).toBeInTheDocument();
  });
});
