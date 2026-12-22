import { projectAccess, projectReply } from '@/lib/website-projects/access';

import { ImageInputError, uploadCover } from '@bubbles/cloudinary/images';
import {
  projectFolder,
  validProjectImage,
} from '@bubbles/website-content/projects';

export async function POST(request: Request) {
  try {
    const access = await projectAccess(request);
    if (access.status !== 200)
      return projectReply({ error: 'Zugriff verweigert.' }, access.status);
    const image = await uploadCover(request, projectFolder(access.stage));
    if (
      !validProjectImage(
        image.url,
        access.stage,
        process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME
      )
    )
      return projectReply(
        { error: 'Das Bild konnte nicht zugeordnet werden.' },
        502
      );
    return projectReply(image);
  } catch (error) {
    if (error instanceof ImageInputError)
      return projectReply({ error: error.message }, error.status);
    return projectReply(
      { error: 'Cloudinary konnte das Bild nicht speichern.' },
      502
    );
  }
}
