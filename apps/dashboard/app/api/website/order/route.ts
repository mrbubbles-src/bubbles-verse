import { websiteOrder } from '@/lib/website-order/contract';
import { publishOrder } from '@/lib/website-order/store';
import {
  projectAccess,
  projectReply,
  readWebsiteEdit,
  refreshWebsite,
} from '@/lib/website-projects/access';
import { ProjectError } from '@/lib/website-projects/database';

export async function POST(request: Request) {
  try {
    const access = await projectAccess(request);
    if (access.status !== 200)
      return projectReply({ error: 'Zugriff verweigert.' }, access.status);
    const order = websiteOrder.safeParse(
      await readWebsiteEdit(request, 196608)
    );
    if (!order.success)
      return projectReply({ error: 'Ungültige Reihenfolge.' }, 400);
    const changes = await publishOrder(
      access.stage,
      access.session,
      order.data
    );
    const refreshPending =
      changes.length > 0 &&
      (await refreshWebsite(access.stage).then(
        () => false,
        () => true
      ));
    return projectReply({ changes, refreshPending });
  } catch (error) {
    if (error instanceof ProjectError)
      return projectReply({ error: error.message }, error.status);
    return projectReply(
      { error: 'Die Reihenfolge konnte nicht bestätigt werden.' },
      503
    );
  }
}
