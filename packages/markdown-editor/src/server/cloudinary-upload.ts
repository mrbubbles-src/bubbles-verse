import type { CloudinaryUploadApiResponse } from '@bubbles/cloudinary/upload';

import type { MarkdownEditorImageUploadResponse } from '../types/editor';

export {
  type CloudinaryUploadApiResponse,
  type UploadImageOptions as UploadEditorImageToCloudinaryOptions,
  isUploadFile,
  resolveCloudinaryConfig,
  resolveCloudinaryErrorResponse,
  uploadImage as uploadEditorImageToCloudinary,
} from '@bubbles/cloudinary/upload';

/**
 * Format a Cloudinary upload result for the EditorJS image tool contract.
 *
 * @param uploadResult - Successful Cloudinary upload payload.
 * @returns EditorJS image-tool response body.
 */
export function createEditorImageUploadResponse(
  uploadResult: CloudinaryUploadApiResponse
): MarkdownEditorImageUploadResponse {
  return {
    file: {
      height: uploadResult.height,
      original_filename: uploadResult.original_filename,
      public_id: uploadResult.public_id,
      url: uploadResult.secure_url,
      width: uploadResult.width,
    },
    success: 1,
  };
}
