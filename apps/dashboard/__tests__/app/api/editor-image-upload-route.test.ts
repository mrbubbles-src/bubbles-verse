// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '@/app/api/editor-image-upload/route';

const { checkAccess, upload } = vi.hoisted(() => ({
  checkAccess: vi.fn(),
  upload: vi.fn(),
}));

vi.mock('@/lib/auth/session', () => ({ checkDashboardAccess: checkAccess }));
vi.mock(
  '@bubbles/markdown-editor/cloudinary-upload',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('@bubbles/markdown-editor/cloudinary-upload')
    >()),
    uploadEditorImageToCloudinary: upload,
  })
);

describe('dashboard image uploads', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it.each([
    [{ status: 401 }, 401],
    [{ status: 403 }, 403],
    [
      { status: 200, session: { accessEntry: { userRole: 'guest_author' } } },
      403,
    ],
  ] as const)(
    'checks access before reading the image',
    async (access, status) => {
      checkAccess.mockResolvedValue(access);
      const request = new Request('http://localhost/api/editor-image-upload', {
        method: 'POST',
      });
      const readBody = vi.spyOn(request, 'formData');

      expect((await POST(request)).status).toBe(status);
      expect(readBody).not.toHaveBeenCalled();
      expect(upload).not.toHaveBeenCalled();
    }
  );

  it.each(['editor', 'owner'])(
    'uses the dashboard folder for an active %s',
    async (userRole) => {
      checkAccess.mockResolvedValue({
        status: 200,
        session: { accessEntry: { userRole } },
      });
      upload.mockResolvedValue({
        secure_url: 'https://example.test/editor/image.png',
      });
      const form = new FormData();
      form.set(
        'image',
        new Blob(['image'], { type: 'image/png' }),
        'image.png'
      );
      form.set('imageFolder', 'client-folder');

      const response = await POST(
        new Request('http://localhost/api/editor-image-upload', {
          method: 'POST',
          body: form,
        })
      );

      expect(await response.json()).toMatchObject({ success: 1 });
      expect(upload).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'image.png' }),
        {
          folder: 'dashboard/editor',
        }
      );
    }
  );
});
