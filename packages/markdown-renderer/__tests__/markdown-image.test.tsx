import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MarkdownImage } from '../src/components/markdown-image/markdown-image';

vi.mock('../src/components/markdown-image/markdown-cld-image', () => ({
  MarkdownCldImage: ({
    alt,
    src,
    blurDataURL,
  }: {
    alt: string;
    src: string;
    blurDataURL?: string;
  }) => <img alt={alt} src={src} data-blur={blurDataURL} />,
}));

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME', 'demo');
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('MarkdownImage', () => {
  it('renders the full-size image link as a plain external anchor', async () => {
    const preview = vi.fn().mockResolvedValue(
      new Response(new Uint8Array([1, 2, 3]), {
        headers: { 'content-type': 'image/jpeg', 'content-length': '3' },
      })
    );
    vi.stubGlobal('fetch', preview);

    render(
      await MarkdownImage({
        url: 'https://images.example/full.png',
        caption: 'Diagram',
        original_filename: 'diagram.png',
        public_id: 'vault/diagram',
        width: 1280,
        height: 720,
      })
    );

    expect(screen.getByRole('link')).toHaveAttribute(
      'href',
      'https://images.example/full.png'
    );
    expect(screen.getByRole('link')).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('img', { name: 'Diagram' })).toHaveAttribute(
      'data-blur',
      'data:image/jpeg;base64,AQID'
    );
    expect(preview).toHaveBeenCalledTimes(1);
    expect(preview).toHaveBeenCalledWith(
      expect.stringContaining(
        '/demo/image/upload/c_fit,w_24,h_24/f_jpg/q_25/v1/vault/diagram'
      ),
      expect.objectContaining({
        redirect: 'error',
        signal: expect.any(AbortSignal),
      })
    );
  });

  it.each([
    [404, 'image/jpeg', '3'],
    [200, 'text/html', '3'],
    [200, 'image/svg+xml', '3'],
    [200, 'image/jpeg', '200000'],
    [200, 'image/jpeg', ''],
  ] as const)(
    'skips unreadable or oversized previews (%s, %s, %s)',
    async (status, type, length) => {
      const response = new Response('abc', {
        status,
        headers: { 'content-type': type, 'content-length': length },
      });
      const read = vi.spyOn(response, 'arrayBuffer');
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));
      render(
        await MarkdownImage({ public_id: 'vault/example', caption: 'Test' })
      );
      expect(screen.getByRole('img')).not.toHaveAttribute('data-blur');
      expect(screen.getByRole('link').getAttribute('href')).toContain(
        'vault/example'
      );
      expect(read).not.toHaveBeenCalled();
    }
  );

  it('renders the original asset even when the preview request times out', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('timeout')));
    render(
      await MarkdownImage({ public_id: 'vault/example', caption: 'Test' })
    );
    expect(screen.getByRole('img')).not.toHaveAttribute('data-blur');
    expect(screen.getByRole('link')).toHaveAttribute(
      'rel',
      'noopener noreferrer'
    );
  });

  it('falls back to a plain img element when only a direct url is available', async () => {
    render(
      await MarkdownImage({
        url: 'https://images.example/plain.png',
        caption: 'Plain image',
      })
    );

    const image = screen.getByRole('img', { name: 'Plain image' });

    expect(image).toHaveAttribute('src', 'https://images.example/plain.png');
    expect(screen.getByRole('link')).toHaveAttribute(
      'href',
      'https://images.example/plain.png'
    );
  });
});
