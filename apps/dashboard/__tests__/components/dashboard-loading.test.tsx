import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { DashboardRouteLoadingDetails } from '@/components/dashboard-route-loading-details';

it.each(['shell', 'projects', 'list', 'profile', 'usage', 'website'] as const)(
  'announces the %s load once without focusable or private controls',
  (layout) => {
    const { container } = render(
      <DashboardRouteLoadingDetails layout={layout} message="Wird geladen" />
    );
    expect(screen.getByRole('status')).toHaveTextContent('Wird geladen');
    expect(container.textContent).toBe('Wird geladen');
    expect(container.querySelector('button,a,input,[tabindex]')).toBeNull();
    expect(container.querySelectorAll('img[alt=""]')).toHaveLength(
      layout === 'shell' ? 1 : 0
    );
    const shapes = container.querySelectorAll('[data-slot="skeleton"]');
    expect(shapes.length).toBeGreaterThan(1);
    for (const shape of shapes) {
      expect(shape.closest('[aria-hidden="true"]')).not.toBeNull();
      expect(shape).toHaveClass('motion-reduce:animate-none');
    }
  }
);
