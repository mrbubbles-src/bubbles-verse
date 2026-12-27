import { requireDashboardSession } from '@/lib/auth/session';
import { getDashboardProfilePageModel } from '@/lib/profile/profile';

import { Suspense } from 'react';

import { DashboardRouteLoadingDetails } from '@/components/dashboard-route-loading-details';
import { ProfileEditor } from '@/components/profile/profile-editor';
import { getCopy } from '@/i18n/server';

/**
 * Renders the current dashboard user's editable author profile.
 *
 * This page is available to every authenticated dashboard user and keeps
 * profile data separate from owner-only access management.
 */
export default async function ProfilePage() {
  const { t } = await getCopy();

  return (
    <Suspense
      fallback={
        <DashboardRouteLoadingDetails
          layout="profile"
          message={t('Profil wird geladen …')}
        />
      }>
      <CurrentProfile />
    </Suspense>
  );
}

async function CurrentProfile() {
  const session = await requireDashboardSession();
  const profileModel = await getDashboardProfilePageModel({
    user: session.user,
    accessEntry: session.accessEntry,
    githubUsername: session.githubUsername,
  });

  return <ProfileEditor model={profileModel} />;
}
