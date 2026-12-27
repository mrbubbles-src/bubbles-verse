'use client';

import type { DashboardAccessEntry } from '@/lib/account/dashboard-access.shared';

import {
  formatDashboardAccessRoleLabel,
  summarizeDashboardAccessEntries,
} from '@/lib/account/dashboard-access.shared';
import { formatDashboardDate } from '@/lib/dashboard/dates';

import {
  ManagementTable,
  ManagementTableBody,
  ManagementTableCell,
  ManagementTableHead,
  ManagementTableHeader,
  ManagementTableHeaderRow,
  ManagementTableRow,
} from '@bubbles/ui/components/management-table';
import { OverflowTooltip } from '@bubbles/ui/components/text-hint';
import { Badge } from '@bubbles/ui/shadcn/badge';
import { Button } from '@bubbles/ui/shadcn/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@bubbles/ui/shadcn/tooltip';

import { DashboardAccessDialog } from '@/components/account/dashboard-access-dialog';
import { DashboardAccessRevokeDialog } from '@/components/account/dashboard-access-revoke-dialog';
import { DashboardToolbar } from '@/components/dashboard-toolbar';
import { useCopy } from '@/i18n/client';

type DashboardAccessManagementProps = {
  accessEntries: DashboardAccessEntry[];
  currentIdentity: {
    githubUsername: string;
    email: string;
  };
};

/**
 * Renders the owner-facing access management table with create/edit/revoke flows.
 *
 * @param props Current allowlist rows and the signed-in owner identity.
 * @returns The flat table-based access management experience for `/account`.
 */
export function DashboardAccessManagement({
  accessEntries,
  currentIdentity,
}: DashboardAccessManagementProps) {
  const { t, label, language } = useCopy();

  const summary = summarizeDashboardAccessEntries(accessEntries);

  return (
    <TooltipProvider delay={120}>
      <section className="dashboard-collection">
        <DashboardToolbar
          title={t('Zugangsverwaltung')}
          actions={<DashboardAccessDialog mode="create" />}>
          {summary.total} {t('Zugänge ·')} {summary.active} {t('aktiv ·')}{' '}
          {summary.owners} Owner
        </DashboardToolbar>

        <div className="@container/access">
          <ManagementTable className="dashboard-access-table border-separate border-spacing-0">
            <ManagementTableHeader className="sr-only @5xl/access:not-sr-only">
              <ManagementTableHeaderRow>
                <ManagementTableHead>{t('GitHub-Name')}</ManagementTableHead>
                <ManagementTableHead>{t('E-Mail')}</ManagementTableHead>
                <ManagementTableHead>{t('Rolle')}</ManagementTableHead>
                <ManagementTableHead>{t('Notiz')}</ManagementTableHead>
                <ManagementTableHead>{t('Hinzugefügt')}</ManagementTableHead>
                <ManagementTableHead>Status</ManagementTableHead>
                <ManagementTableHead className="text-right">
                  {t('Aktionen')}
                </ManagementTableHead>
              </ManagementTableHeaderRow>
            </ManagementTableHeader>
            <ManagementTableBody>
              {accessEntries.map((entry) => {
                const isCurrentOwner =
                  entry.githubUsername === currentIdentity.githubUsername &&
                  entry.email === currentIdentity.email;

                return (
                  <ManagementTableRow
                    key={`${entry.githubUsername}:${entry.email}`}>
                    <ManagementTableCell>
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="font-medium">
                          @{entry.githubUsername}
                        </span>
                        {isCurrentOwner ? (
                          <Badge variant="secondary">{t('Du')}</Badge>
                        ) : null}
                      </div>
                    </ManagementTableCell>
                    <ManagementTableCell className="text-muted-foreground">
                      <OverflowTooltip text={entry.email}>
                        <button
                          type="button"
                          className="block w-full max-w-72 truncate text-left">
                          {entry.email}
                        </button>
                      </OverflowTooltip>
                    </ManagementTableCell>
                    <ManagementTableCell>
                      {label(formatDashboardAccessRoleLabel(entry.userRole))}
                    </ManagementTableCell>
                    <ManagementTableCell className="text-muted-foreground">
                      {entry.note ? (
                        <Tooltip>
                          <TooltipTrigger
                            render={
                              <button
                                type="button"
                                className="block w-full max-w-64 truncate text-left underline decoration-border underline-offset-4"
                              />
                            }>
                            {entry.note}
                          </TooltipTrigger>
                          <TooltipContent className="max-w-64 text-pretty">
                            {entry.note}
                          </TooltipContent>
                        </Tooltip>
                      ) : (
                        '—'
                      )}
                    </ManagementTableCell>
                    <ManagementTableCell className="text-muted-foreground">
                      {formatDashboardDate(entry.createdAt, 'date', language)}
                    </ManagementTableCell>
                    <ManagementTableCell>
                      <Badge
                        variant={
                          entry.dashboardAccess ? 'secondary' : 'outline'
                        }>
                        {entry.dashboardAccess ? t('Aktiv') : t('Gesperrt')}
                      </Badge>
                    </ManagementTableCell>
                    <ManagementTableCell>
                      <div className="flex justify-end gap-2">
                        {isCurrentOwner ? (
                          <>
                            <Tooltip>
                              <TooltipTrigger
                                render={<span className="inline-flex" />}>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  disabled>
                                  {t('Bearbeiten')}
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>
                                {t(
                                  'Deinen eigenen Owner-Zugang kannst du hier nicht ändern.'
                                )}
                              </TooltipContent>
                            </Tooltip>
                            <Tooltip>
                              <TooltipTrigger
                                render={<span className="inline-flex" />}>
                                <Button
                                  type="button"
                                  variant="destructive"
                                  size="sm"
                                  disabled>
                                  {t('Zugang entziehen')}
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>
                                {t(
                                  'Deinen eigenen Owner-Zugang kannst du hier nicht entziehen.'
                                )}
                              </TooltipContent>
                            </Tooltip>
                          </>
                        ) : (
                          <>
                            <DashboardAccessDialog mode="edit" entry={entry} />
                            <DashboardAccessRevokeDialog entry={entry} />
                          </>
                        )}
                      </div>
                    </ManagementTableCell>
                  </ManagementTableRow>
                );
              })}
            </ManagementTableBody>
          </ManagementTable>
        </div>
      </section>
    </TooltipProvider>
  );
}
