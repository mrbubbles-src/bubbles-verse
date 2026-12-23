import { Buffer } from 'node:buffer';

import { getCldImageUrl } from 'next-cloudinary';

import { MarkdownPreviewImage } from './markdown-preview-image';

export type MarkdownImageProps = {
  url?: string;
  caption?: string;
  original_filename?: string;
  public_id?: string;
  width?: number;
  height?: number;
};

const maxBlurBytes = 16 * 1024;

/** Fetch only a tiny, bounded raster preview. The full article remains usable if it fails. */
async function buildCloudinaryBlurDataUrl(
  publicId: string
): Promise<string | undefined> {
  try {
    const preview = getCldImageUrl({
      src: publicId,
      crop: 'fit',
      width: 24,
      height: 24,
      quality: 25,
      format: 'jpg',
    });
    const response = await fetch(preview, {
      signal: AbortSignal.timeout(2500),
      redirect: 'error',
    });
    const bytes = Number(response.headers.get('content-length'));
    const mime = response.headers.get('content-type')?.split(';')[0]?.trim();
    if (
      !response.ok ||
      mime !== 'image/jpeg' ||
      !Number.isSafeInteger(bytes) ||
      bytes < 1 ||
      bytes > maxBlurBytes
    ) {
      await response.body?.cancel();
      return;
    }
    const image = await response.arrayBuffer();
    if (image.byteLength !== bytes) return;
    return `data:image/jpeg;base64,${Buffer.from(image).toString('base64')}`;
  } catch {
    // The preview is optional even when Cloudinary is temporarily unavailable.
    return;
  }
}

/** Render a stored image on the server, adding a Cloudinary placeholder when available. */
export async function MarkdownImage(props: MarkdownImageProps) {
  if (!props.url && !props.public_id) return null;
  const blur = props.public_id
    ? await buildCloudinaryBlurDataUrl(props.public_id)
    : undefined;
  return <MarkdownPreviewImage {...props} blurDataURL={blur} />;
}
