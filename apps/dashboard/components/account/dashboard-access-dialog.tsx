'use client';

import type {
  DashboardAccessEntry,
  DashboardAccessRole,
} from '@/lib/account/dashboard-access.shared';

import {
  DASHBOARD_ACCESS_ROLE_VALUES,
  formatDashboardAccessRoleLabel,
  toDashboardAccessRole,
} from '@/lib/account/dashboard-access.shared';

import { useId, useState } from 'react';

import { FormDialog } from '@bubbles/ui/components/form-dialog';
import { Button } from '@bubbles/ui/shadcn/button';
import { DialogFooter } from '@bubbles/ui/shadcn/dialog';
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from '@bubbles/ui/shadcn/field';
import { Input } from '@bubbles/ui/shadcn/input';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@bubbles/ui/shadcn/select';
import { Textarea } from '@bubbles/ui/shadcn/textarea';
import { useFormStatus } from 'react-dom';

import {
  createDashboardAccessEntryAction,
  updateDashboardAccessEntryAction,
} from '@/app/[lang]/(dashboard)/account/actions';
import { useCopy } from '@/i18n/client';

type DashboardAccessDialogProps =
  | {
      mode: 'create';
    }
  | {
      mode: 'edit';
      entry: DashboardAccessEntry;
    };

/**
 * Renders the pending-aware submit button for create and edit access dialogs.
 *
 * @param props Button label for the current mutation.
 * @returns A disabled button while the dialog form is submitting.
 */
function DashboardAccessSubmitButton({ label }: { label: string }) {
  const { t } = useCopy();

  const { pending } = useFormStatus();

  return (
    <Button type="submit" disabled={pending}>
      {pending ? t('Speichern …') : label}
    </Button>
  );
}

/**
 * Renders the shared mutable access fields used in create and edit dialogs.
 *
 * @param props Current default values for role, access state, and note.
 * @returns Shared dashboard access form controls.
 */
function DashboardAccessMutableFields({
  idPrefix,
  note,
  dashboardAccess,
  userRole,
}: {
  idPrefix: string;
  note: string;
  dashboardAccess: boolean;
  userRole: DashboardAccessRole;
}) {
  const { t, label } = useCopy();
  const roleItems = DASHBOARD_ACCESS_ROLE_VALUES.map((value) => ({
    value,
    label: label(formatDashboardAccessRoleLabel(value)),
  }));
  const accessItems = { true: t('Aktiv'), false: t('Gesperrt') };
  return (
    <FieldGroup className="grid gap-4 sm:grid-cols-2">
      <Field>
        <FieldLabel htmlFor={`${idPrefix}-role`}>{t('Rolle')}</FieldLabel>
        <FieldContent>
          <Select defaultValue={userRole} name="userRole" items={roleItems}>
            <SelectTrigger id={`${idPrefix}-role`} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="start">
              <SelectGroup>
                {roleItems.map(({ label, value }) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </FieldContent>
      </Field>

      <Field>
        <FieldLabel htmlFor={`${idPrefix}-status`}>Status</FieldLabel>
        <FieldContent>
          <Select
            defaultValue={dashboardAccess ? 'true' : 'false'}
            name="dashboardAccess"
            items={accessItems}>
            <SelectTrigger id={`${idPrefix}-status`} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="start">
              <SelectGroup>
                <SelectItem value="true">{t('Aktiv')}</SelectItem>
                <SelectItem value="false">{t('Gesperrt')}</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </FieldContent>
      </Field>

      <Field className="sm:col-span-2">
        <FieldLabel htmlFor={`${idPrefix}-note`}>{t('Notiz')}</FieldLabel>
        <FieldContent>
          <Textarea
            id={`${idPrefix}-note`}
            name="note"
            defaultValue={note}
            placeholder={t('Optionaler Kontext für dich oder andere Owner.')}
            rows={4}
            className="min-h-28"
          />
          <FieldDescription>
            {t(
              'Praktisch für redaktionelle Rollen, befristete Zugänge oder interne Hinweise.'
            )}
          </FieldDescription>
        </FieldContent>
      </Field>
    </FieldGroup>
  );
}

/** Collect the account identity once, then display it read-only when editing access. */
function AccessIdentity({
  entry,
  idPrefix,
}: {
  entry?: DashboardAccessEntry;
  idPrefix: string;
}) {
  const { t } = useCopy();

  if (entry)
    return (
      <>
        <input
          type="hidden"
          name="githubUsername"
          value={entry.githubUsername}
        />
        <input type="hidden" name="email" value={entry.email} />

        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <dt className="text-xs font-semibold tracking-[0.24em] text-muted-foreground uppercase">
              {t('GitHub-Name')}
            </dt>
            <dd className="font-medium">@{entry.githubUsername}</dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-xs font-semibold tracking-[0.24em] text-muted-foreground uppercase">
              {t('E-Mail')}
            </dt>
            <dd className="wrap-anywhere">{entry.email}</dd>
          </div>
        </dl>
      </>
    );
  return (
    <FieldGroup className="grid gap-4 sm:grid-cols-2">
      <Field>
        <FieldLabel htmlFor={`${idPrefix}-github-username`}>
          {t('GitHub-Name')}
        </FieldLabel>
        <FieldContent>
          <Input
            id={`${idPrefix}-github-username`}
            name="githubUsername"
            placeholder="mrbubbles-src"
            autoComplete="off"
          />
        </FieldContent>
      </Field>

      <Field>
        <FieldLabel htmlFor={`${idPrefix}-email`}>{t('E-Mail')}</FieldLabel>
        <FieldContent>
          <Input
            id={`${idPrefix}-email`}
            type="email"
            name="email"
            placeholder="name@example.com"
            autoComplete="off"
          />
        </FieldContent>
      </Field>
    </FieldGroup>
  );
}

/**
 * Opens either the create or edit dialog for dashboard access rows.
 *
 * @param props Determines whether a new row is created or an existing one is edited.
 * @returns The action trigger plus the corresponding modal dialog.
 */
export function DashboardAccessDialog(props: DashboardAccessDialogProps) {
  const { t } = useCopy();

  const [open, setOpen] = useState(false);
  const isCreateDialog = props.mode === 'create';
  const editEntry = props.mode === 'edit' ? props.entry : undefined;
  const submitLabel = isCreateDialog
    ? t('Zugang freigeben')
    : t('Änderungen speichern');
  const idPrefix = useId();
  return (
    <FormDialog
      open={open}
      onOpenChange={setOpen}
      size="md"
      title={isCreateDialog ? t('Zugang freigeben') : t('Zugang bearbeiten')}
      description={
        isCreateDialog
          ? t(
              'Lege genau die GitHub-Identität an, die Supabase beim Login liefern soll.'
            )
          : t(
              'GitHub-Name und E-Mail bleiben stabil. Rolle, Status und Notiz kannst du hier anpassen.'
            )
      }
      trigger={
        isCreateDialog ? (
          <Button type="button">{t('Zugang freigeben')}</Button>
        ) : (
          <Button type="button" variant="ghost" size="sm">
            {t('Bearbeiten')}
          </Button>
        )
      }>
      <form
        action={
          isCreateDialog
            ? createDashboardAccessEntryAction
            : updateDashboardAccessEntryAction
        }
        className="flex flex-col gap-6">
        <AccessIdentity idPrefix={idPrefix} entry={editEntry} />
        <DashboardAccessMutableFields
          key={JSON.stringify([
            editEntry?.userRole,
            editEntry?.dashboardAccess,
            editEntry?.note,
          ])}
          idPrefix={idPrefix}
          note={editEntry?.note ?? ''}
          dashboardAccess={editEntry?.dashboardAccess ?? true}
          userRole={toDashboardAccessRole(editEntry?.userRole ?? 'editor')}
        />

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => setOpen(false)}>
            {t('Abbrechen')}
          </Button>
          <DashboardAccessSubmitButton label={submitLabel} />
        </DialogFooter>
      </form>
    </FormDialog>
  );
}
