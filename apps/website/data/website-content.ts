import 'server-only';

import type { CareerEntry } from '@/data/career';
import type { Language } from '@/data/languages';
import type { Mascot } from '@/data/mascots';
import type { WebsiteProject } from '@/data/projects';

import { cacheLife, cacheTag } from 'next/cache';

import { careerFor } from '@/data/career';
import { mascotsFor } from '@/data/mascots';
import { projectsFor } from '@/data/projects';

/** Public, ordered records in one language. Never pass draft or editor data to the page. */
export interface WebsiteContent {
  projects: WebsiteProject[];
  mascots: Mascot[];
  career: CareerEntry[];
}

/** Reads the three editorial lists together, independently from the UI dictionaries.
 * The local lists stand in for the dashboard's published records until its editor exists.
 */
export async function getWebsiteContent(
  language: Language,
  includeSamples = false
): Promise<WebsiteContent> {
  'use cache';
  cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
  cacheTag('website:content', `website:content:${language}`);

  const projects = projectsFor(language);
  if (includeSamples && process.env.NODE_ENV === 'development') {
    projects.push(...projectsFor(language, 'preview'));
  }
  return {
    projects,
    mascots: mascotsFor(language),
    career: careerFor(language),
  };
}

/** Keeps navigation in sync with what can be published independently in each language. */
export function visibleSections(content: WebsiteContent) {
  return {
    projects: content.projects.length > 0,
    mascots: content.mascots.length > 0,
    career: content.career.length > 0,
    contact: true,
  };
}

export type VisibleSections = ReturnType<typeof visibleSections>;
