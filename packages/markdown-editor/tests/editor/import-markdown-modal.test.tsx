import type { OutputData } from '@editorjs/editorjs';

import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ImportMarkdownModal } from '../../src/components/import-markdown-modal';

describe('ImportMarkdownModal', () => {
  it('names the dialog and lets the keyboard open the drop target', () => {
    render(
      <ImportMarkdownModal hasExistingContent={false} onImport={vi.fn()} />
    );
    const button = screen.getByRole('button', { name: /hier ablegen/ });
    expect(button.tagName).toBe('BUTTON');
    expect(button).toHaveAttribute('aria-haspopup', 'dialog');
    fireEvent.click(button);
    expect(
      screen.getByRole('dialog', { name: 'Markdown importieren' })
    ).toBeVisible();
  });

  it('accepts a drop inside the dialog but never imports an earlier file after rejecting a replacement', async () => {
    const onImport = vi.fn();
    render(
      <ImportMarkdownModal hasExistingContent={false} onImport={onImport} />
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Markdown importieren' })
    );
    const input = screen.getByLabelText('Markdown-Datei auswählen');
    const file = new File(['# Markdown'], 'datei.md');
    fireEvent.drop(input, { dataTransfer: { files: [file] } });
    expect(await screen.findByText('datei.md')).toBeVisible();
    fireEvent.drop(input, { dataTransfer: { files: [file, file] } });
    expect(await screen.findByRole('alert')).toBeVisible();
    expect(screen.queryByText('datei.md')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Importieren' })
    ).not.toBeInTheDocument();
    expect(onImport).not.toHaveBeenCalled();
  });

  it('ignores a late file read after a new selection', async () => {
    const onImport = vi.fn();
    const first = new File(['# Old'], 'slow.md');
    let resolveRead!: (text: string) => void;
    const delayedRead = new Promise<string>((resolve) => {
      resolveRead = resolve;
    });
    vi.spyOn(first, 'text').mockReturnValue(delayedRead);
    render(
      <ImportMarkdownModal hasExistingContent={false} onImport={onImport} />
    );
    fireEvent.drop(screen.getByRole('button', { name: /hier ablegen/ }), {
      dataTransfer: { files: [first] },
    });
    const input = screen.getByLabelText('Markdown-Datei auswählen');
    fireEvent.change(input, {
      target: { files: [new File(['# New'], 'new.md')] },
    });
    expect(await screen.findByText('new.md')).toBeInTheDocument();
    await act(async () => {
      resolveRead('# Old');
      await delayedRead;
    });
    fireEvent.click(screen.getByRole('button', { name: 'Importieren' }));
    expect(onImport).toHaveBeenCalledWith(
      expect.objectContaining({
        blocks: [
          expect.objectContaining({
            data: expect.objectContaining({ text: 'New' }),
          }),
        ],
      })
    );
  });

  it('allows another attempt when applying converted blocks fails', async () => {
    const onImport = vi
      .fn()
      .mockRejectedValueOnce(new Error('unavailable'))
      .mockResolvedValueOnce(undefined);
    render(
      <ImportMarkdownModal hasExistingContent={false} onImport={onImport} />
    );
    fireEvent.drop(screen.getByRole('button', { name: /hier ablegen/ }), {
      dataTransfer: { files: [new File(['body'], 'entry.md')] },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Importieren' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'fehlgeschlagen'
    );
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Importieren' }));
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onImport).toHaveBeenCalledTimes(2);
  });

  it.each(['Abbrechen', 'Trotzdem importieren'])(
    'shows a skipped list block before the author chooses %s',
    async (decision) => {
      const onImport = vi.fn<(data: OutputData) => void>();
      const file = new File(
        ['- Install dependencies\n\n  ```sh\n  bun install\n  ```'],
        'setup.md',
        { type: 'text/markdown' }
      );
      render(<ImportMarkdownModal hasExistingContent onImport={onImport} />);

      fireEvent.click(
        screen.getByRole('button', { name: 'Markdown importieren' })
      );
      fireEvent.change(screen.getByLabelText('Markdown-Datei auswählen'), {
        target: { files: [file] },
      });

      const warning = await screen.findByRole('listitem');
      expect(warning).toBeVisible();
      expect(warning).toHaveTextContent(/code/i);
      expect(onImport).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole('button', { name: 'Importieren' }));
      expect(warning).toBeVisible();
      expect(onImport).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole('button', { name: decision }));

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      if (decision === 'Abbrechen') {
        expect(onImport).not.toHaveBeenCalled();
      } else {
        expect(onImport).toHaveBeenCalledOnce();
        expect(onImport.mock.calls[0]?.[0].blocks).toMatchObject([
          {
            type: 'list',
            data: { items: [{ content: 'Install dependencies' }] },
          },
        ]);
      }
    }
  );
});
