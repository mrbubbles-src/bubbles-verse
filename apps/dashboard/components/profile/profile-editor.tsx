'use client';

import type { DashboardProfilePageModel } from '@/lib/profile/profile';

import { useState } from 'react';

import { Button } from '@bubbles/ui/shadcn/button';

import { DashboardToolbar } from '@/components/dashboard-toolbar';
import { ProfileEditForm } from '@/components/profile/profile-edit-form';
import { ProfileView } from '@/components/profile/profile-view';
import { useCopy } from '@/i18n/client';

type ProfileEditorProps = {
  model: DashboardProfilePageModel;
};

/**
 * Coordinates the view-first and edit-second profile experience on `/profile`.
 *
 * @param props Profile data resolved on the server for the signed-in user.
 * @returns The read-only profile view or the explicit edit mode.
 */
export function ProfileEditor({ model }: ProfileEditorProps) {
  const { t } = useCopy();

  const [isEditing, setIsEditing] = useState(false);

  if (isEditing) {
    return (
      <ProfileEditForm model={model} onCancel={() => setIsEditing(false)} />
    );
  }

  return (
    <section className="dashboard-collection">
      <DashboardToolbar
        title={t('Autorenprofil')}
        actions={
          <Button
            type="button"
            variant="outline"
            onClick={() => setIsEditing(true)}>
            {t('Bearbeiten')}
          </Button>
        }
      />

      <ProfileView model={model} />
    </section>
  );
}
