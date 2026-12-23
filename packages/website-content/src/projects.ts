import { z } from 'zod';

import { mascotMention, measureProjectCopy } from './project-copy';

export type ProjectStage = 'development' | 'production';
export type MascotOptions = readonly { id: string; name: string }[];
export const projectLanguages = ['de', 'en'] as const;
export type ProjectLocale = (typeof projectLanguages)[number];
export const projectId = z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/);
export const projectFolder = (stage: ProjectStage) =>
  'bubbles-verse/' + stage + '/website/projects';

export function webDestination(raw: string, github = false) {
  if (!/^https:\/\//.test(raw) || /[\s\\]/u.test(raw)) return false;
  const url = URL.parse(raw);
  if (!url || url.protocol !== 'https:' || url.username || url.password)
    return false;
  return (
    !github ||
    (url.host === 'github.com' &&
      /^\/[\w.-]+\/[\w.-]+(?:\/|$)/.test(url.pathname))
  );
}

const imagePaths = new Set([
  '/images/vaulty-am-schreibtisch.webp',
  '/images/teacherbuddy.webp',
  '/images/it-counts.webp',
  '/images/faverelay.webp',
  '/images/bubbles-express.png',
]);

export function validProjectImage(
  src: string,
  stage: ProjectStage,
  cloud?: string
) {
  if (imagePaths.has(src)) return true;
  return validWebsiteAsset(src, projectFolder(stage), cloud);
}

export function validWebsiteAsset(src: string, folder: string, cloud?: string) {
  if (!cloud || !/^[-\w]+$/.test(cloud)) return false;
  const base = 'https://res.cloudinary.com/' + cloud + '/image/upload/';
  if (!src.startsWith(base)) return false;
  const versioned = src.slice(base.length);
  if (!/^v[1-9]\d*\//.test(versioned)) return false;
  const path = versioned.slice(versioned.indexOf('/') + 1);
  const prefix = folder + '/';
  return (
    path.startsWith(prefix) &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\.webp$/.test(
      path.slice(prefix.length)
    )
  );
}

const copy = z.strictObject({
  featuredDescription: z.string().max(600),
  shortDescription: z.string().max(300),
});
const fields = z.strictObject({
  title: z.string().trim().min(1).max(100),
  image: z.string().max(512).optional(),
  live: z
    .string()
    .trim()
    .max(1500)
    .refine((v) => webDestination(v))
    .optional(),
  github: z
    .string()
    .trim()
    .max(1500)
    .refine((v) => webDestination(v, true))
    .optional(),
  pin: z.int().min(1).max(4).optional(),
  mascotId: projectId.optional(),
});

export const projectDraft = fields.extend({
  copy: z.strictObject({ de: copy, en: copy }),
  alt: z.strictObject({ de: z.string().max(240), en: z.string().max(240) }),
  order: z.int().min(1).max(9999),
});
export type ProjectDraft = z.infer<typeof projectDraft>;
export const publicProject = fields.extend({
  id: projectId,
  alt: z.string().max(240),
  ...copy.shape,
});
export type PublicProject = z.infer<typeof publicProject>;

export function projectIssue(
  project: ProjectDraft,
  mascots: MascotOptions = []
) {
  const sibling = mascots.find(({ id }) => id === project.mascotId);
  if (project.mascotId && !sibling)
    return 'Wähle ein veröffentlichtes Maskottchen aus oder löse die Verknüpfung.';
  const name = sibling?.name ?? project.title;
  for (const lang of projectLanguages) {
    const label = lang === 'de' ? 'Deutsch' : 'Englisch';
    for (const field of ['featuredDescription', 'shortDescription'] as const) {
      const raw = project.copy[lang][field];
      if (raw.includes(mascotMention) && !project.mascotId)
        return 'Wähle für den Platzhalter ein Maskottchen aus.';
      if (
        !measureProjectCopy(field, raw, name).valid ||
        !measureProjectCopy(field, raw, project.title).valid
      )
        return (
          'Bitte prüfe den ' +
          (field === 'shortDescription' ? 'Kurztext' : 'langen Text') +
          ' auf ' +
          label +
          '.'
        );
    }
    if (project.image?.startsWith('https://') && !project.alt[lang].trim())
      return 'Ergänze den Alternativtext auf ' + label + '.';
  }
}

export function localizeProject(
  id: string,
  project: ProjectDraft,
  language: ProjectLocale
): PublicProject {
  const { title, image, live, github, pin, mascotId } = project;
  return {
    id,
    title,
    image,
    live,
    github,
    pin,
    mascotId,
    alt: project.alt[language].trim(),
    ...project.copy[language],
  };
}
