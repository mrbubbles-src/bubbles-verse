import { useRef, useState } from 'react';

import { HugeiconsIcon, Upload01Icon } from '@bubbles/ui/lib/hugeicons';
import { Button } from '@bubbles/ui/shadcn/button';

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
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  async function upload(file: File) {
    if (uploading) return;
    setError('');
    if (file.size > 4 * 1024 * 1024) {
      setError('Dein Bild darf höchstens 4 MB groß sein.');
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
        setError(result.error || 'Das Bild konnte nicht hochgeladen werden.');
        return;
      }
      onChange(result.url);
    } catch {
      setError('Der Upload wurde unterbrochen. Prüfe deine Verbindung.');
    } finally {
      onUploading(false);
    }
  }

  return (
    <div className="space-y-2">
      <input
        ref={input}
        hidden
        type="file"
        aria-label={target === 'mascots' ? 'Maskottchenbild' : 'Projektbild'}
        accept="image/jpeg,image/png,image/webp"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void upload(file);
        }}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          aria-describedby="upload-hint"
          onClick={() => input.current?.click()}
          disabled={uploading}>
          <HugeiconsIcon icon={Upload01Icon} data-icon="inline-start" />
          {uploading
            ? 'Lädt hoch …'
            : image
              ? 'Neues Bild hochladen'
              : 'Bild hochladen'}
        </Button>
        {image && (
          <Button
            type="button"
            variant="ghost"
            disabled={uploading}
            onClick={() => {
              setError('');
              onChange();
            }}>
            Bild entfernen
          </Button>
        )}
      </div>
      <p
        className="text-sm leading-relaxed text-muted-foreground"
        id="upload-hint">
        JPEG, PNG oder WebP bis 4 MB. Die Auswahl lädt das Bild direkt zu
        Cloudinary hoch. Wer den Bildlink kennt, kann es schon im Entwurf sehen.
      </p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
