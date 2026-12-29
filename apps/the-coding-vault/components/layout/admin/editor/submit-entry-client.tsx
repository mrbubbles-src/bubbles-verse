'use client';

import dynamic from 'next/dynamic';

import type { EditorProps } from './editor';
import { useCopy } from '@/i18n/client';

function EditorLoading() {
  const { t } = useCopy();
  return <p>{t('Lade Editor...')}</p>;
}

const Editor = dynamic<EditorProps>(
  () => import('@/components/layout/admin/editor/editor'),
  {
    ssr: false,
    loading: EditorLoading,
  }
);

export default function SubmitEntryClient(props: EditorProps) {
  const { t } = useCopy();

  return (
    <div>
      <h1>{t('Beitrag einreichen')}</h1>
      <Editor {...props} />
    </div>
  );
}
