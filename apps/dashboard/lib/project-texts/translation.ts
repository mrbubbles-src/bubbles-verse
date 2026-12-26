import { homeTextLimits } from '@bubbles/website-content/home-copy';
import { projectDescriptionLimits } from '@bubbles/website-content/project-copy';
import { z } from 'zod';

const fields = {
  project: ['featuredDescription', 'shortDescription', 'alt'],
  intro: ['greeting', 'hero', 'family', 'city', 'country'],
  organization: ['periodLabel', 'summary'],
  milestone: ['periodLabel', 'title', 'description'],
  role: ['title', 'description'],
  mascot: ['line', 'story', 'alt'],
} as const;
export type TranslationTopic = keyof typeof fields;
export type TranslationField = (typeof fields)[TranslationTopic][number];
export type TranslatedCopy = Partial<Record<TranslationField, string>>;
export const translationLimits = {
  ...homeTextLimits,
  ...projectDescriptionLimits,
  alt: 240,
  periodLabel: 48,
  summary: 120,
  title: 120,
  description: 1600,
  line: 100,
  story: 600,
} satisfies Record<TranslationField, number>;
export function rawLimit(k: TranslationField) {
  return k === 'featuredDescription'
    ? 600
    : k === 'shortDescription'
      ? 300
      : translationLimits[k];
}
export const translationLabels = {
  featuredDescription: 'Angepinnt',
  shortDescription: 'Weitere Projekte',
  alt: 'Alternativtext',
  greeting: 'Begrüßung',
  city: 'Ort',
  country: 'Land',
  hero: 'Kurzvorstellung',
  family: 'Bubbles-Verse',
  periodLabel: 'Zeitraum',
  summary: 'Kurzfassung',
  title: 'Titel',
  description: 'Beschreibung',
  line: 'Zitat',
  story: 'Geschichte',
} satisfies Record<TranslationField, string>;

export const translationFeature = {
  project: 'translate-project',
  intro: 'translate-home',
  mascot: 'translate-mascot',
  organization: 'translate-career',
  role: 'translate-career',
  milestone: 'translate-career',
} as const;

export const translationInput = z
  .strictObject({
    from: z.enum(['de', 'en']),
    topic: z.enum(Object.keys(fields) as TranslationTopic[]),
    fields: z.partialRecord(
      z.enum(Object.keys(translationLimits) as TranslationField[]),
      z.string().trim().min(1).max(1600)
    ),
    // Visible width in characters only. Keep the two underlying names in the editor.
    mentionLength: z.int().min(1).max(100).optional(),
  })
  .refine(({ topic, fields: input, mentionLength }) => {
    const allowed: readonly string[] = fields[topic];
    const keys = Object.keys(input) as TranslationField[];
    const hasMarker = keys.some((k) => input[k]?.includes('{mascot}'));
    if (hasMarker !== (mentionLength !== undefined)) return false;
    return (
      keys.length > 0 &&
      keys.every((k) => {
        const value = input[k]!;
        if (!allowed.includes(k) || value.length > rawLimit(k)) return false;
        return (
          k === 'featuredDescription' ||
          k === 'shortDescription' ||
          !value.includes('{mascot}')
        );
      })
    );
  });
export type TranslationInput = z.infer<typeof translationInput>;
