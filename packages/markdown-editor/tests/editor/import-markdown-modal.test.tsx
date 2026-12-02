import type { OutputData } from '@editorjs/editorjs';

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ImportMarkdownModal } from '../../src/components/import-markdown-modal';

describe('ImportMarkdownModal', () => {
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
          { type: 'list', data: { items: [{ content: 'Install dependencies' }] } },
        ]);
      }
    }
  );
});
