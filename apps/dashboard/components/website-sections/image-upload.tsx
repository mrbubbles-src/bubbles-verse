'use client';

import { useId, useState } from 'react';

import { FileDropInput } from '@bubbles/ui/components/file-drop-input';
import { Button } from '@bubbles/ui/shadcn/button';

import { useCopy } from '@/i18n/client';

type Props = {
  target: 'projects' | 'mascots';
  image?: string;
  onChange: (url?: string) => void;
  uploading: boolean;
  onUploading: (value: boolean) => void;
};

export function WebsiteImageUpload({
  target,
  image,
  onChange,
  uploading,
  onUploading,
}: Props) {
  const { t, label } = useCopy();

  const uploadHint = useId();
  const [error, setError] = useState('');
  async function upload(file: File) {
    if (uploading) return;
    setError('');
    if (file.size > 4 * 1024 * 1024) {
      setError(t('Dein Bild darf höchstens 4 MB groß sein.'));
      return;
    }
    onUploading(true);
    try {
      const body = new FormData();
      body.set('image', file);
      const response = await fetch(
        '/api/website/projects/image' +
          (target === 'mascots' ? '?target=mascots' : ''),
        {
          method: 'POST',
          body,
          redirect: 'error',
        }
      );
      const result = await response.json();
      if (!response.ok || !result.url) {
        setError(
          result.error
            ? label(result.error)
            : t('Das Bild konnte nicht hochgeladen werden.')
        );
        return;
      }
      onChange(result.url);
    } catch {
      setError(t('Der Upload wurde unterbrochen. Prüfe deine Verbindung.'));
    } finally {
      onUploading(false);
    }
  }

  return (
    <div className="space-y-2">
      <FileDropInput
        aria-label={
          target === 'mascots' ? t('Maskottchenbild') : t('Projektbild')
        }
        aria-describedby={uploadHint}
        accept="image/jpeg,image/png,image/webp"
        disabled={uploading}
        action={
          uploading
            ? t('Lädt hoch …')
            : image
              ? t('Neues Bild hochladen')
              : t('Bild hochladen')
        }
        onFile={upload}
        onReject={setError}
      />
      {image && (
        <Button
          type="button"
          variant="ghost"
          disabled={uploading}
          onClick={() => {
            setError('');
            onChange();
          }}>
          {t('Bild entfernen')}
        </Button>
      )}
      <p
        className="text-sm leading-relaxed text-muted-foreground"
        id={uploadHint}>
        {t(
          'JPEG, PNG oder WebP bis 4 MB. Die Auswahl lädt das Bild direkt zu Cloudinary hoch. Wer den Bildlink kennt, kann es schon im Entwurf sehen.'
        )}
      </p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
