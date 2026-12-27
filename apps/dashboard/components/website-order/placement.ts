import type { OrderChange } from '@/lib/website-order/contract';
import type { ProjectRecord } from '@/lib/website-projects/contract';
import type { SectionRecord } from '@/lib/website-sections/contract';
import type { ProjectLocale } from '@bubbles/website-content/projects';

type EditorialRow = ProjectRecord | SectionRecord;

export function byPublication(a: EditorialRow, b: EditorialRow) {
  return (
    (a.publishedOrder ?? a.draft.order) - (b.publishedOrder ?? b.draft.order) ||
    a.id.localeCompare(b.id)
  );
}

export function orderItem(record: EditorialRow, language: ProjectLocale) {
  const { id, revision, draft, publishedLabel } = record;
  const label =
    publishedLabel?.[language] ??
    ('title' in draft
      ? draft.title
      : draft.kind === 'mascot'
        ? draft.name
        : draft.kind === 'organization'
          ? draft.companyName
          : draft.kind === 'milestone'
            ? draft.copy[language].title
            : '');
  return { id, revision, label };
}

export function applyOrder<T extends EditorialRow>(
  rows: T[],
  changes: OrderChange[]
): T[] {
  const updated = new Map(changes.map((item) => [item.id, item]));
  return rows.map((row) => {
    const change = updated.get(row.id);
    if (!change) return row;
    const {
      revision,
      publishedRevision,
      publishedOrder,
      publishedPin,
      draftOrder,
      draftPin,
    } = change;
    const project = 'publishedPin' in row;
    return {
      ...row,
      revision,
      publishedRevision,
      publishedOrder,
      ...(project && { publishedPin }),
      draft: {
        ...row.draft,
        order: draftOrder,
        ...(project && { pin: draftPin ?? undefined }),
      },
    };
  });
}
