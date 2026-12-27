import { z } from 'zod';

import type { ProjectLocale, ProjectStage } from './projects';
import { homeCopy, publicHomeCopy } from './home-copy';
import {
  projectId,
  projectLanguages,
  publicProject,
  validProjectImage,
  validWebsiteAsset,
  webDestination,
} from './projects';

export const section = z.enum(['career', 'mascots', 'texts']);
export type Section = z.infer<typeof section>;

export const mascotFolder = (stage: ProjectStage) =>
  'bubbles-verse/' + stage + '/website/mascots';
export function validMascotImage(
  src: string,
  stage: ProjectStage,
  cloud?: string
) {
  return (
    /^\/images\/mascots\/(?:buddy|vaulty|dotty|dashboard|shellby)\.webp$/.test(
      src
    ) || validWebsiteAsset(src, mascotFolder(stage), cloud)
  );
}

const order = z.int().min(1).max(9999);
const title = z.string().trim().max(120);
const periodLabel = z.string().trim().max(48);
const description = z.string().trim().max(1600);
const roleCopy = z.strictObject({ title, description });
const milestoneCopy = roleCopy.extend({ periodLabel });
const organizationCopy = z.strictObject({ summary: title, periodLabel });
const mascotCopy = z.strictObject({
  alt: z.string().trim().max(240).optional(),
  line: z.string().trim().max(100),
  story: z.string().trim().max(600),
});
const date = z.string().regex(/^(?:(?:0[1-9]|1[0-2])\.)?(?:19|20)\d\d$/);
const period = z.strictObject({ start: date.optional(), end: date.optional() });
const position = z.strictObject({
  id: projectId,
  employmentPeriod: period,
  isExpanded: z.boolean().optional(),
});
const organization = z.strictObject({
  companyName: title.min(1),
  companyWebsite: z
    .string()
    .max(1500)
    .refine((v) => webDestination(v))
    .optional(),
  marker: z.enum(['startup', 'education']).optional(),
  isCurrentEmployer: z.boolean().optional(),
});
const mascot = z.strictObject({
  name: z.string().trim().min(1).max(32),
  image: z.string().min(1).max(512).optional(),
});
function bilingual<T extends z.ZodType>(schema: T) {
  return z.strictObject({ de: schema, en: schema });
}

function uniqueIds(entries: readonly { id: string }[]) {
  return new Set(entries.map(({ id }) => id)).size === entries.length;
}

export const roleDraft = position.extend({ copy: bilingual(roleCopy) });
export const sectionDraft = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('intro'),
    order: z.literal(1),
    copy: bilingual(homeCopy),
  }),
  organization.extend({
    kind: z.literal('organization'),
    order,
    copy: bilingual(organizationCopy),
    positions: z.array(roleDraft).min(1).max(12).refine(uniqueIds),
  }),
  z.strictObject({
    kind: z.literal('milestone'),
    order,
    copy: bilingual(milestoneCopy),
  }),
  mascot.extend({
    kind: z.literal('mascot'),
    order,
    copy: bilingual(mascotCopy),
  }),
]);
export type SectionDraft = z.infer<typeof sectionDraft>;
export type CareerDraft = Extract<
  SectionDraft,
  { kind: 'milestone' | 'organization' }
>;
export type MascotDraft = Extract<SectionDraft, { kind: 'mascot' }>;
export type PositionDraft = z.infer<typeof roleDraft>;

export const publicMascot = mascot.extend({
  id: projectId,
  image: z.string().min(1).max(512),
  alt: mascotCopy.shape.alt,
  line: mascotCopy.shape.line.min(1),
  story: mascotCopy.shape.story.min(1),
});
export const publicCareer = z.union([
  organization.extend({
    id: projectId,
    summary: title,
    periodLabel: periodLabel.min(1),
    positions: z
      .array(
        position.extend({
          title: title.min(1),
          description: description.min(1),
        })
      )
      .min(1)
      .max(12)
      .refine(uniqueIds),
  }),
  z.strictObject({
    id: projectId,
    title: title.min(1),
    description: description.min(1),
    periodLabel: periodLabel.min(1),
  }),
]);

export function belongsTo(section: Section, draft: SectionDraft) {
  if (draft.kind === 'intro') return section === 'texts';
  if (draft.kind === 'mascot') return section === 'mascots';
  return section === 'career';
}

function dateKey(value: string, end = false) {
  const [first, year] = value.split('.');
  return year ? year + first : value + (end ? '12' : '01');
}

/** Partial translations are fine in a draft. Both languages ship together. */
export function sectionIssue(draft: SectionDraft) {
  if (draft.kind === 'mascot' && !draft.image)
    return 'Ergänze ein Bild für dein Maskottchen.';
  if (draft.kind === 'organization') {
    for (const [index, role] of draft.positions.entries()) {
      const { start, end } = role.employmentPeriod;
      if (end && (!start || dateKey(end, true) < dateKey(start)))
        return 'Prüfe den Zeitraum der Rolle ' + (index + 1) + '.';
    }
  }
  for (const language of projectLanguages) {
    const locale = language === 'de' ? 'Deutsch' : 'Englisch';
    if (draft.kind === 'intro') {
      if (!publicHomeCopy.safeParse(draft.copy[language]).success)
        return 'Ergänze die Startseitentexte auf ' + locale + '.';
    } else if (draft.kind === 'mascot') {
      const { line, story } = draft.copy[language];
      if (!line || !story)
        return 'Ergänze Zitat und Geschichte auf ' + locale + '.';
    } else {
      if (!draft.copy[language].periodLabel)
        return 'Ergänze den Zeitraum auf ' + locale + '.';
      if (draft.kind === 'milestone') {
        const { title, description } = draft.copy[language];
        if (!title || !description)
          return 'Ergänze Titel und Beschreibung auf ' + locale + '.';
      } else {
        const index = draft.positions.findIndex(
          (p) => !p.copy[language].title || !p.copy[language].description
        );
        if (index !== -1)
          return (
            'Ergänze Titel und Beschreibung für Rolle ' +
            (index + 1) +
            ' auf ' +
            locale +
            '.'
          );
      }
    }
  }
}

export function localizeMascot(
  id: string,
  draft: MascotDraft,
  language: ProjectLocale
) {
  return publicMascot.parse({
    id,
    name: draft.name,
    image: draft.image,
    ...draft.copy[language],
  });
}
export function localizeCareer(
  id: string,
  draft: CareerDraft,
  language: ProjectLocale
) {
  if (draft.kind === 'milestone') return { id, ...draft.copy[language] };
  const { companyName, companyWebsite, marker, isCurrentEmployer } = draft;
  return {
    id,
    companyName,
    companyWebsite,
    marker,
    isCurrentEmployer,
    ...draft.copy[language],
    positions: draft.positions.map(({ copy, ...position }) => ({
      ...position,
      ...copy[language],
    })),
  };
}

/** Accept only the requested public snapshot. Never let a draft field reach either renderer. */
export function parsePublication(
  data: unknown,
  stage: ProjectStage,
  language: ProjectLocale,
  cloud?: string
) {
  const { projects, career, mascots, texts } = z
    .strictObject({
      language: z.literal(language),
      stage: z.literal(stage),
      projects: publicProject.array(),
      texts: publicHomeCopy.optional(),
      career: publicCareer.array(),
      mascots: publicMascot.array(),
    })
    .parse(data);
  if (
    mascots.some((m) => !validMascotImage(m.image, stage, cloud)) ||
    ![career, mascots, projects].every(uniqueIds) ||
    projects.some(
      (p) => p.mascotId && !mascots.some((m) => m.id === p.mascotId)
    )
  )
    throw new Error('Invalid editorial data');
  if (
    projects.some((p) => p.image && !validProjectImage(p.image, stage, cloud))
  )
    throw new Error('Unexpected image host or project area');
  return { projects, career, mascots, ...(texts && { texts }) };
}
