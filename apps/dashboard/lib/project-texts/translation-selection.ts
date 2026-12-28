import { mascotMention } from '@bubbles/website-content/project-copy';

import type { ProjectLanguage } from './contract';
import type {
  TranslatedCopy,
  TranslationField,
  TranslationTopic,
} from './translation';
import { translationInput } from './translation';

export type TranslationSource = {
  id: string;
  topic: TranslationTopic;
  copy: Record<ProjectLanguage, TranslatedCopy>;
  mentionLength?: number;
  activeRole?: boolean;
};

/** Selection, validation and preview identity share the same snapshot. */
export function translationSelection<T extends TranslationSource>(
  groups: readonly T[],
  selected: string,
  from: ProjectLanguage,
  omitted: ReadonlySet<TranslationField>
) {
  const group =
    (selected.startsWith('role-') && groups.find((g) => g.activeRole)) ||
    groups.find((g) => g.id === selected) ||
    groups[0]!;
  const to: ProjectLanguage = from === 'de' ? 'en' : 'de';
  const original = group.copy[from];
  const fields = (Object.keys(original) as TranslationField[]).filter((k) =>
    original[k]?.trim()
  );
  const chosen = fields.filter((k) => !omitted.has(k));
  const hasMarker = chosen.some((k) => original[k]?.includes(mascotMention));
  const parsed = translationInput.safeParse({
    from,
    topic: group.topic,
    fields: Object.fromEntries(chosen.map((k) => [k, original[k]])),
    ...(hasMarker && { mentionLength: group.mentionLength }),
  });
  const issue = !fields.length
    ? 'Schreib zuerst einen Text in der ausgewählten Sprache.'
    : !chosen.length
      ? 'Wähle mindestens ein Feld.'
      : hasMarker && !group.mentionLength
        ? 'Wähle für den Platzhalter ein Maskottchen aus.'
        : !parsed.success
          ? 'Prüfe Länge und Platzhalter deiner Texte.'
          : null;
  const input = issue ? undefined : parsed.data;
  const taskKey = JSON.stringify([group.id, from, input, group.copy[to]]);
  return { group, fields, chosen, to, issue, input, taskKey } as const;
}
