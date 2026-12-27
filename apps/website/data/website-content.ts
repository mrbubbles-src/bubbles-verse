import 'server-only';

import type { CareerEntry } from '@/data/career';
import type { Language } from '@/data/languages';
import type { Mascot } from '@/data/mascots';
import type { WebsiteProject } from '@/data/projects';
import type { HomeCopy } from '@bubbles/website-content/home-copy';

import { cacheLife, cacheTag } from 'next/cache';

import { careerFor } from '@/data/career';
import { mascotsFor } from '@/data/mascots';
import { projectsFor } from '@/data/projects';
import { publishedContent } from '@/data/published-content';

/** Public, ordered records in one language. Never pass draft or editor data to the page. */
export interface WebsiteContent {
  texts?: HomeCopy;
  projects: WebsiteProject[];
  mascots: Mascot[];
  career: CareerEntry[];
}

/** Reads the three editorial lists together, independently from the UI dictionaries.
 * An enabled feed is authoritative and can intentionally return an empty list.
 */
export async function getWebsiteContent(
  language: Language,
  includeSamples = false
): Promise<WebsiteContent> {
  'use cache';
  const { content, life } = await loadWebsiteContent(language, includeSamples);
  cacheLife(life);
  return content;
}

/** Reuse the public feed across Markdown requests without nesting the HTML cache. */
export async function getMarkdownContent(
  language: Language
): Promise<WebsiteContent> {
  'use cache: remote';
  const { content, life } = await loadWebsiteContent(language, false);
  // Block on the next read at the retry boundary instead of serving stale data.
  cacheLife({ stale: life.stale, expire: life.revalidate });
  return content;
}

async function loadWebsiteContent(language: Language, includeSamples: boolean) {
  cacheTag('website:content', `website:content:${language}`);

  const managed = await publishedContent(language).catch(() => null);
  // A transient outage must not resurrect withdrawn content or hide the list for five minutes.
  const life =
    managed === null
      ? { stale: 0, revalidate: 10, expire: 30 }
      : { stale: 60, revalidate: 300, expire: 3600 };
  if (managed !== undefined)
    return {
      life,
      content: managed ?? { projects: [], mascots: [], career: [] },
    };
  const projects = projectsFor(language);
  if (includeSamples && process.env.NODE_ENV === 'development')
    projects.push(...projectsFor(language, 'preview'));
  return {
    life,
    content: {
      projects,
      mascots: mascotsFor(language),
      career: careerFor(language),
    },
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
