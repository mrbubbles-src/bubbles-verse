import {
  projectAccess,
  projectReply,
  readWebsiteEdit,
  refreshWebsite,
} from '@/lib/website-projects/access';
import { ProjectError } from '@/lib/website-projects/database';
import { editSection } from '@/lib/website-sections/contract';
import { changeSection } from '@/lib/website-sections/store';

export async function POST(request: Request) {
  try {
    const access = await projectAccess(request);
    if (access.status !== 200)
      return projectReply({ error: 'Zugriff verweigert.' }, access.status);
    const parsed = editSection.safeParse(
      await readWebsiteEdit(request, 196608)
    );
    if (!parsed.success)
      return projectReply(
        { error: 'Prüfe deine Eingaben und die Länge der Texte.' },
        400
      );
    const record = await changeSection(
      access.stage,
      access.session,
      parsed.data
    );
    if (parsed.data.action === 'publish' || parsed.data.action === 'withdraw') {
      const refreshPending = await refreshWebsite(access.stage).then(
        () => false,
        () => true
      );
      return projectReply({ record, refreshPending });
    }
    return projectReply({ record });
  } catch (error) {
    if (error instanceof ProjectError)
      return projectReply({ error: error.message }, error.status);
    return projectReply(
      {
        error: 'Speichern gerade nicht möglich. Deine Eingaben bleiben im Tab.',
      },
      503
    );
  }
}
