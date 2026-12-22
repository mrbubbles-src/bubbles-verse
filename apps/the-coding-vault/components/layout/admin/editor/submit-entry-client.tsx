'use client';

import dynamic from 'next/dynamic';

import { ICategories } from '@/types/types';

const Editor = dynamic<{
  maxOrder: number;
  categories: ICategories[];
}>(() => import('@/components/layout/admin/editor/editor'), {
  ssr: false,
  loading: () => <p>Lade Editor...</p>,
});

export default function SubmitEntryClient({
  maxOrder,
  categories,
}: {
  maxOrder: number;
  categories: ICategories[];
}) {
  return (
    <div>
      <h1>SubmitEntryPage</h1>
      <Editor maxOrder={maxOrder} categories={categories} />
    </div>
  );
}
