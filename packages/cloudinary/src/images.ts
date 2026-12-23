import { randomUUID } from 'node:crypto';

import sharp from 'sharp';

import { isUploadFile, uploadImage } from './upload';

const types = new Map([
  ['image/jpeg', 'jpeg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);
export const maxImageBytes = 4 * 1024 * 1024;

export class ImageInputError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 413 | 415 = 400
  ) {
    super(message);
  }
}

function detect(bytes: Buffer) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    return 'jpeg';
  if (bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')))
    return 'png';
  if (
    bytes.toString('latin1', 0, 4) === 'RIFF' &&
    bytes.toString('latin1', 8, 12) === 'WEBP'
  )
    return 'webp';
}

/** Reject oversized bodies before buffering. Decode a single raster frame, normalize
 * orientation and strip EXIF before the file leaves the app. */
export async function readImage(request: Request) {
  if (
    request.headers.get('content-type')?.split(';')[0]?.trim() !==
    'multipart/form-data'
  )
    throw new ImageInputError('Bitte wähle eine Bilddatei aus.', 415);
  const maxBody = maxImageBytes + 64 * 1024;
  const tooLarge = () =>
    new ImageInputError('Dein Bild darf höchstens 4 MB groß sein.', 413);
  if (Number(request.headers.get('content-length')) > maxBody) throw tooLarge();
  if (!request.body) throw new ImageInputError('Das Bild fehlt.');
  let count = 0;
  const stream = request.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        count += chunk.byteLength;
        if (count > maxBody) throw tooLarge();
        controller.enqueue(chunk);
      },
    })
  );
  const form = await new Response(stream, {
    headers: { 'content-type': request.headers.get('content-type')! },
  })
    .formData()
    .catch(() => {
      if (count > maxBody) throw tooLarge();
      throw new ImageInputError('Die Bilddatei konnte nicht gelesen werden.');
    });
  const image = form.get('image');
  if (
    !isUploadFile(image) ||
    image.size === 0 ||
    Array.from(form.keys()).length !== 1
  )
    throw new ImageInputError('Bitte wähle genau ein Bild aus.');
  if (image.size > maxImageBytes) throw tooLarge();
  const bytes = Buffer.from(await image.arrayBuffer());
  const format = detect(bytes);
  if (!format || types.get(image.type) !== format)
    throw new ImageInputError(
      'Bitte wähle ein JPEG-, PNG- oder WebP-Bild aus.',
      415
    );
  try {
    const decoded = sharp(bytes, {
      limitInputPixels: 24_000_000,
      failOn: 'error',
    });
    const info = await decoded.metadata();
    if (info.format !== format || (info.pages ?? 1) !== 1)
      throw new ImageInputError('Animationen werden nicht unterstützt.', 415);
    const normalized = await decoded
      .autoOrient()
      .resize({
        width: 2400,
        height: 2400,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: 90 })
      .toBuffer();
    if (normalized.byteLength > maxImageBytes) throw tooLarge();
    return new File([new Uint8Array(normalized)], 'cover.webp', {
      type: 'image/webp',
    });
  } catch (error) {
    if (error instanceof ImageInputError) throw error;
    throw new ImageInputError(
      'Das Bild ist beschädigt oder größer als 24 Megapixel.',
      415
    );
  }
}

/** Authorize first. Folder and filename are chosen on the server, never by the client. */
export async function uploadCover(request: Request, folder: string) {
  if (!/^[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(folder))
    throw new Error('Invalid image destination');
  const file = await readImage(request);
  const publicId = randomUUID();
  const asset = await uploadImage(file, { folder, publicId });
  if (asset.public_id !== folder + '/' + publicId)
    throw new Error('Unexpected image destination');
  return { url: asset.secure_url, width: asset.width, height: asset.height };
}
