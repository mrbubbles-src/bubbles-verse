import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { DashboardAccessDialog } from '@/components/account/dashboard-access-dialog';

vi.mock('@/app/[lang]/(dashboard)/account/actions', () => ({
  createDashboardAccessEntryAction: vi.fn(),
  updateDashboardAccessEntryAction: vi.fn(),
}));

describe('access management', () => {
  it('uses the latest access status, role and note and keeps the identity fixed', async () => {
    const entry = {
      githubUsername: 'test',
      email: 'test@example.com',
      dashboardAccess: true,
      userRole: 'editor',
      note: 'A',
      createdAt: '2026-01-01',
    };
    const user = userEvent.setup();
    const view = render(<DashboardAccessDialog mode="edit" entry={entry} />);
    await user.click(screen.getByRole('button', { name: 'Bearbeiten' }));
    expect(
      await screen.findByRole('combobox', { name: 'Rolle' })
    ).toHaveTextContent('Editor');
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveTextContent(
      'Aktiv'
    );
    view.rerender(
      <DashboardAccessDialog
        mode="edit"
        entry={{
          ...entry,
          userRole: 'guest_author',
          dashboardAccess: false,
          note: 'B',
        }}
      />
    );
    const role = screen.getByRole('combobox', { name: 'Rolle' });
    expect(role).toHaveTextContent('Gastautor');
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveTextContent(
      'Gesperrt'
    );
    expect(screen.getByRole('textbox', { name: 'Notiz' })).toHaveValue('B');
    expect(
      Object.fromEntries(new FormData(role.closest('form') ?? undefined))
    ).toMatchObject({
      userRole: 'guest_author',
      dashboardAccess: 'false',
      githubUsername: 'test',
      email: 'test@example.com',
    });
  });
});
