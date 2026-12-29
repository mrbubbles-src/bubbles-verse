import { getCurrentUser } from '@/lib/auth';
import { canUploadEntryImage } from '@/lib/roles';
import {
  isAuthFallbackEnabled,
  isDatabaseFallbackEnabled,
} from '@/lib/runtime-fallbacks';

import { randomUUID } from 'node:crypto';

import { ImageInputError, readImage } from '@bubbles/cloudinary/images';
import { uploadImage } from '@bubbles/cloudinary/upload';
import { eq } from 'drizzle-orm';

import { users } from '@/drizzle/db/schema';

const headers = { 'Cache-Control': 'private, no-store' };

function reject(status: number, message = 'Zugriff verweigert.') {
  return Response.json({ success: 0, message }, { status, headers });
}

/** Only the isolated legacy editor may create public assets. */
export async function POST(request: Request) {
  if (isDatabaseFallbackEnabled || isAuthFallbackEnabled) {
    return reject(503, 'Bild-Uploads sind deaktiviert.');
  }
  const site = request.headers.get('sec-fetch-site');
  if (
    (site && site !== 'same-origin') ||
    request.headers.get('origin') !== new URL(request.url).origin
  )
    return reject(403);

  const session = await getCurrentUser();
  if ('error' in session) return reject(401, 'Bitte melde dich erneut an.');
  if (!canUploadEntryImage(session.user.role)) return reject(403);

  try {
    // The role in a legacy session can outlive a demotion or account removal.
    const { db } = await import('@/drizzle/db');
    const [current] = await db
      .select({ role: users.role })
      .from(users)
      .where(eq(users.id, session.user.id));
    if (!current || !canUploadEntryImage(current.role)) return reject(403);
  } catch {
    return reject(503, 'Zugriff konnte nicht geprüft werden.');
  }

  try {
    const file = await readImage(request);
    const folder = 'vault-uploads';
    const publicId = randomUUID();
    const image = await uploadImage(file, { folder, publicId });
    if (image.public_id !== folder + '/' + publicId)
      return reject(502, 'Unerwartetes Upload-Ziel.');
    return Response.json(
      {
        success: 1,
        file: {
          url: image.secure_url,
          original_filename: image.original_filename,
          display_name: image.original_filename,
          public_id: image.public_id,
          width: image.width,
          height: image.height,
        },
      },
      { headers }
    );
  } catch (error) {
    if (error instanceof ImageInputError)
      return reject(error.status, error.message);
    return reject(502, 'Das Bild konnte nicht gespeichert werden.');
  }
}
