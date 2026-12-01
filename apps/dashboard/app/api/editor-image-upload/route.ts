import { canManageDashboardVault } from '@/lib/account/dashboard-access.shared';
import { checkDashboardAccess } from '@/lib/auth/session';

import { NextResponse } from 'next/server';

import {
  createEditorImageUploadResponse,
  isUploadFile,
  resolveCloudinaryErrorResponse,
  uploadEditorImageToCloudinary,
} from '@bubbles/markdown-editor/cloudinary-upload';

/**
 * Accepts editor image uploads and stores them in the dashboard Cloudinary
 * folder configured by the shared markdown-editor helpers.
 *
 * @param request Multipart request from the shared markdown editor image tool.
 * @returns EditorJS-compatible upload response JSON.
 */
export async function POST(request: Request) {
  const access = await checkDashboardAccess();
  if (access.status !== 200) {
    return NextResponse.json(
      {
        message: 'Für diesen Upload ist Dashboard-Zugriff erforderlich.',
        success: 0,
      },
      { status: access.status }
    );
  }

  if (!canManageDashboardVault(access.session.accessEntry.userRole)) {
    return NextResponse.json(
      { message: 'Für diesen Upload fehlen die Redaktionsrechte.', success: 0 },
      { status: 403 }
    );
  }

  try {
    const formData = await request.formData();
    const image = formData.get('image');

    if (!isUploadFile(image)) {
      return NextResponse.json(
        {
          message: 'Kein gültiges Bild hochgeladen.',
          success: 0,
        },
        { status: 400 }
      );
    }

    const uploadResult = await uploadEditorImageToCloudinary(image, {
      folder: 'dashboard/editor',
    });

    return NextResponse.json(createEditorImageUploadResponse(uploadResult));
  } catch (error) {
    const { message, status } = resolveCloudinaryErrorResponse(error);

    return NextResponse.json(
      {
        message,
        success: 0,
      },
      { status }
    );
  }
}
