// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '@/app/api/editor-image-upload/route';

const stage = vi.hoisted(() => vi.fn());
vi.mock('@bubbles/database-access/environment', () => ({
  applicationStage: stage,
}));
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

  it('rejects preview uploads without reading any image', async () => {
    checkAccess.mockResolvedValue({
      status: 200,
      session: { accessEntry: { userRole: 'owner' } },
    });
    stage.mockReturnValue(null);
    const req = new Request('http://localhost/api/editor-image-upload', {
      method: 'POST',
    });
    const read = vi.spyOn(req, 'formData');
    expect((await POST(req)).status).toBe(403);
    expect(read).not.toHaveBeenCalled();
    expect(upload).not.toHaveBeenCalled();
  });
  it.each([
    ['editor', 'development'],
    ['owner', 'development'],
    ['editor', 'production'],
    ['owner', 'production'],
  ])(
    'uses the scoped Vault folder for an active %s in %s',
    async (userRole, environment) => {
      stage.mockReturnValue(environment);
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
          folder: `bubbles-verse/${environment}/coding-vault/entries`,
        }
      );
    }
  );
});
