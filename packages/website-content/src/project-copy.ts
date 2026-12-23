/** Limits established by the two public project layouts, in user-visible characters. */
export const projectDescriptionLimits = {
  featuredDescription: 111,
  shortDescription: 47,
} as const;

export type ProjectCopyField = keyof typeof projectDescriptionLimits;
export type ProjectCopy = Record<ProjectCopyField, string>;

const characters = new Intl.Segmenter('de', { granularity: 'grapheme' });
export const mascotMention = '{mascot}';

/** Measure the rendered copy so an emoji or a mascot mention counts the same in both apps. */
export function measureProjectCopy(
  field: ProjectCopyField,
  template: string,
  mascotName: string
) {
  const text = template.replaceAll(mascotMention, () => mascotName);
  const length = Array.from(characters.segment(text)).length;
  const limit = projectDescriptionLimits[field];

  return {
    text,
    length,
    limit,
    valid: text.trim().length > 0 && length <= limit,
  };
}
