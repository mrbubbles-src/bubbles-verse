import { metadataFor } from '@/lib/social';

import ClassSelector from '@/components/classes/class-selector';
import ProjectListBuilder from '@/components/projects/project-list-builder';
import ProjectListView from '@/components/projects/project-list-view';
import { getCopy } from '@/i18n/server';

export async function generateMetadata() {
  return metadataFor('projects', (await getCopy()).language);
}
/**
 * Renders the project list management route.
 * Includes both list creation and saved list management sections.
 */
export default async function Page() {
  const { t } = await getCopy();
  return (
    <div className="flex flex-col gap-(--page-gap)">
      <h1 className="sr-only">{t('Project Lists')}</h1>
      <ClassSelector compact />
      <ProjectListView />
      <ProjectListBuilder />
    </div>
  );
}
