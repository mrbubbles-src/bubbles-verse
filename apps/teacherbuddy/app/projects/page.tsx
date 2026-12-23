import { metadataFor } from '@/lib/social';

import ProjectListBuilder from '@/components/projects/project-list-builder';
import ProjectListView from '@/components/projects/project-list-view';

export const metadata = metadataFor('projects');
/**
 * Renders the project list management route.
 * Includes both list creation and saved list management sections.
 */
export default function Page() {
  return (
    <div className="flex flex-col gap-4">
      <ProjectListView />
      <ProjectListBuilder />
    </div>
  );
}
