'use client';

import dynamic from 'next/dynamic';

import { useCopy } from '@/i18n/client';
import { ICategories } from '@/types/types';

function EditorLoading() {
  const { t } = useCopy();
  return <p>{t('Lade Editor...')}</p>;
}

const Editor = dynamic<{
  maxOrder: number;
  categories: ICategories[];
}>(() => import('@/components/layout/admin/editor/editor'), {
  ssr: false,
  loading: EditorLoading,
});

export default function SubmitEntryClient({
  maxOrder,
  categories,
}: {
  maxOrder: number;
  categories: ICategories[];
}) {
  const { t } = useCopy();

  return (
    <div>
      <h1>{t('Beitrag einreichen')}</h1>
      <Editor maxOrder={maxOrder} categories={categories} />
    </div>
  );
}
