import { metadataFor } from '@/lib/social';

import StudentFormSkeleton from '@/components/loading/student-form-skeleton';
import StudentTableSkeleton from '@/components/loading/student-table-skeleton';
import StudentForm from '@/components/students/student-form';
import StudentTable from '@/components/students/student-table';
import { getCopy } from '@/i18n/server';

export async function generateMetadata() {
  return metadataFor('students', (await getCopy()).language);
}

/**
 * Renders the student management route with roster form and table.
 * Use this page to add, import, edit, and review student availability.
 */
export default function Page() {
  return (
    <div className="flex flex-col gap-(--page-gap) lg:grid lg:grid-cols-2 lg:items-start">
      <StudentForm skeleton={<StudentFormSkeleton />} />
      <StudentTable skeleton={<StudentTableSkeleton />} />
    </div>
  );
}
