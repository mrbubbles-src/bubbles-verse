import type { Language } from '@/data/languages';
import type { Mascot } from '@/data/mascots';

import { profile } from '@/data/profile';

export interface WebsiteProject {
  id: string;
  title: string;
  featuredDescription: string;
  shortDescription: string;
  image?: string;
  live?: string;
  github?: string;
  /** A sibling's stable ID. Place {mascot} in either text to link its current name. */
  mascotId?: string;
  /** A lower number places a pinned project earlier in the selection. */
  pin?: number;
}

/** Validate editorial destinations for both renderers. Only HTTPS and local paths are published. */
export function projectUrl(href?: string) {
  if (!href || !(href.startsWith('/') || href.startsWith('https://'))) return;
  const url = URL.parse(href, profile.origin);
  if (!url || url.protocol !== 'https:' || url.username || url.password) return;
  if (href.startsWith('/') && url.origin !== profile.origin) return;
  return { href, absolute: url.href, external: url.origin !== profile.origin };
}

/** Use identical pin ranking, fallback order and description lengths for HTML and Markdown. */
export function groupProjects(items: readonly WebsiteProject[]) {
  const featured = items
    .filter((project) => project.pin !== undefined)
    .sort((a, b) => (a.pin ?? 0) - (b.pin ?? 0))
    .slice(0, 4);
  const pinned = new Set(featured);
  return { featured, others: items.filter((project) => !pinned.has(project)) };
}

/** Visible character limits taken from the longest approved examples in each layout. */
export const projectDescriptionLimits = {
  featuredDescription: 111,
  shortDescription: 47,
} as const;

const characters = new Intl.Segmenter('de', { granularity: 'grapheme' });
const mention = '{mascot}';

/** Resolves editorial copy for display and validation. Missing siblings fall back to the app title. */
export function projectDescription(
  project: WebsiteProject,
  field: keyof typeof projectDescriptionLimits,
  mascots: readonly Mascot[]
) {
  const template = project[field];
  const start = template.indexOf(mention);
  const mascot =
    start < 0 ? undefined : mascots.find(({ id }) => id === project.mascotId);
  const text = template.replaceAll(
    mention,
    () => mascot?.name ?? project.title
  );
  const length = Array.from(characters.segment(text)).length;
  const limit = projectDescriptionLimits[field];

  return {
    text,
    link: mascot ? { start, name: mascot.name, id: mascot.id } : undefined,
    length,
    limit,
    valid: text.trim().length > 0 && length <= limit,
  };
}

type ProjectCopy = Pick<
  WebsiteProject,
  'featuredDescription' | 'shortDescription'
>;
type ProjectEntry = Omit<WebsiteProject, keyof ProjectCopy> & {
  copy: Record<Language, ProjectCopy>;
};

const published: ProjectEntry[] = [
  {
    id: 'vault',
    title: 'The Coding Vault',
    copy: {
      de: {
        featuredDescription:
          'Mit {mascot} sammle ich Codebeispiele, die mir geholfen haben. Vielleicht helfen sie dir ja auch!',
        shortDescription: 'Codebeispiele von {mascot}.',
      },
      en: {
        featuredDescription:
          '{mascot} and I keep the code snippets that got me unstuck. Maybe one of them will help you, too!',
        shortDescription: 'Code snippets collected by {mascot}.',
      },
    },
    mascotId: 'vaulty',
    image: '/images/vaulty-am-schreibtisch.webp',
    live: 'https://thecodingvault.mrbubbles-src.dev',
    github:
      'https://github.com/mrbubbles-src/bubbles-verse/tree/main/apps/the-coding-vault',
    pin: 1,
  },
  {
    id: 'teacherbuddy',
    title: 'TeacherBuddy',
    copy: {
      de: {
        featuredDescription:
          'Du willst deine Klasse in Gruppen einteilen oder jemanden auslosen? Dafür habe ich {mascot} entwickelt.',
        shortDescription: 'Mit {mascot} losen und Gruppen bilden.',
      },
      en: {
        featuredDescription:
          'Need to split your class into groups or pick someone at random? That’s why I built {mascot}.',
        shortDescription: 'Pick names and form groups with {mascot}.',
      },
    },
    mascotId: 'buddy',
    image: '/images/teacherbuddy.webp',
    live: 'https://teacherbuddy.mrbubbles-src.dev',
    github: 'https://github.com/mrbubbles-src/teacherbuddy',
    pin: 2,
  },
  {
    id: 'it-counts',
    title: 'It Counts',
    copy: {
      de: {
        featuredDescription:
          'Mit {mascot} sammelst du Punkte für deine Spaziergänge. Die kleine Runde um den Block zählt übrigens auch!',
        shortDescription: 'Mit {mascot} zählt auch die kleinste Runde.',
      },
      en: {
        featuredDescription:
          'With {mascot}, you get points for going for a walk. And yes, that quick lap around the block counts!',
        shortDescription: 'Even a short walk counts with {mascot}.',
      },
    },
    mascotId: 'dotty',
    image: '/images/it-counts.webp',
    live: 'https://it-counts.mrbubbles-src.dev',
    github:
      'https://github.com/mrbubbles-src/bubbles-verse/tree/main/apps/it-counts',
    pin: 3,
  },
  {
    id: 'faverelay',
    title: 'Faverelay',
    copy: {
      de: {
        featuredDescription:
          'Ich hab mir den Link doch gespeichert! Nur wo? Mit Faverelay gleiche ich meine Lesezeichen auf dem Mac ab.',
        shortDescription: 'Lesezeichen auf dem Mac abgleichen.',
      },
      en: {
        featuredDescription:
          'I know I bookmarked that link. But where? I made Faverelay to keep my bookmarks in sync on my Mac.',
        shortDescription: 'Sync bookmarks on your Mac.',
      },
    },
    image: '/images/faverelay.webp',
    pin: 4,
  },
  {
    id: 'generator',
    title: 'Bubbles Express Generator',
    copy: {
      de: {
        featuredDescription:
          'Um Node.js und Express besser kennenzulernen, habe ich mir einen eigenen Generator für Express-Projekte gebaut.',
        shortDescription: 'Ein Express-Projekt direkt im Terminal starten.',
      },
      en: {
        featuredDescription:
          'I built my own Express project generator to get to know Node.js and Express a little better.',
        shortDescription: 'Start an Express project from the terminal.',
      },
    },
    image: '/images/bubbles-express.png',
    github: 'https://github.com/mrbubbles-src/bubbles-express-generator',
  },
];

/** Sample entries for checking the moving strip locally without publishing fictional work. */
const samples: ProjectEntry[] = [
  {
    id: 'rheinblick',
    title: 'Rheinblick',
    copy: {
      de: {
        featuredDescription:
          'Du willst früh raus? Hier siehst du, wann in Köln die Sonne aufgeht.',
        shortDescription: 'Wann geht heute in Köln die Sonne auf?',
      },
      en: {
        featuredDescription:
          'Up early? Find out what time the sun rises in Cologne.',
        shortDescription: 'When does the sun rise in Cologne today?',
      },
    },
    image: '/images/koeln-morgen.webp',
  },
  {
    id: 'abendrunde',
    title: 'Abendrunde',
    copy: {
      de: {
        featuredDescription:
          'Eine Runde am Rhein geht eigentlich immer. Hier findest du kurze Spaziergänge für den Feierabend.',
        shortDescription: 'Kurze Spaziergänge am Rhein für den Feierabend.',
      },
      en: {
        featuredDescription:
          'I’m always up for a walk by the Rhine. Here are a few short routes for the evening.',
        shortDescription: 'Short evening walks along the Rhine.',
      },
    },
    image: '/images/koeln-abend.webp',
  },
];

/** Resolves both text lengths before pins are ranked, keeping links and IDs language independent. */
export function projectsFor(
  language: Language,
  source: 'published' | 'preview' = 'published'
): WebsiteProject[] {
  return (source === 'preview' ? samples : published).map(
    ({ copy, ...project }) => ({
      ...project,
      ...copy[language],
    })
  );
}
