import type { CareerEntry } from '@/data/career';
import type { Language } from '@/data/languages';
import type { WebsiteContent } from '@/data/website-content';
import type { Dictionary } from '@/i18n/dictionaries';

import { paths } from '@/data/languages';
import { mascotAnchors } from '@/data/mascot-anchors';
import { profile, profileTitle } from '@/data/profile';
import { groupProjects, projectDescription, projectUrl } from '@/data/projects';

/** Treat editorial strings as prose, never as new headings, links or inline HTML. */
function prose(value: string) {
  return value
    .trim()
    .replace(/\s+/gu, ' ')
    .replace(/[\\`*_{}[\]<>#|~]/gu, '\\$&');
}

/** Keep optional website destinations absolute and unambiguous in Markdown. */
function link(label: string, href?: string) {
  const url = projectUrl(href);
  if (!url) return '';
  const destination = url.absolute
    .replaceAll('(', '%28')
    .replaceAll(')', '%29');
  return `[${prose(label)}](${destination})`;
}

/** Preserve role dates without treating a personal milestone as employment. */
function careerText(entry: CareerEntry, labels: Dictionary['career']) {
  if (!('positions' in entry)) {
    return [
      `### ${prose(entry.title)} (${prose(entry.periodLabel)})`,
      prose(entry.description),
    ];
  }

  const company =
    link(entry.companyName, entry.companyWebsite) || prose(entry.companyName);
  const paragraphs = [`### ${company} (${prose(entry.periodLabel)})`];
  if (entry.summary) paragraphs.push(prose(entry.summary));
  for (const role of entry.positions) {
    const { start, end } = role.employmentPeriod;
    const period = start
      ? ` (${prose(start)} – ${prose(end ?? labels.since)})`
      : '';
    paragraphs.push(`#### ${prose(role.title)}${period}`);
    if (role.employmentType) paragraphs.push(prose(role.employmentType));
    if (role.description) paragraphs.push(prose(role.description));
    if (role.skills?.length) paragraphs.push(role.skills.map(prose).join(', '));
  }
  return paragraphs;
}

/** Render the public records once per language, including stories behind tabs and disclosures. */
export function profileMarkdown(
  language: Language,
  copy: Dictionary,
  content: WebsiteContent
) {
  const pages = paths[language];
  const { featured, others } = groupProjects(content.projects);
  const paragraphs = [
    `# ${profileTitle}`,
    `> ${copy.description}`,
    prose(content.texts?.hero ?? copy.intro.text),
    `${prose(content.texts?.city ?? copy.intro.city)}, ${prose(content.texts?.country ?? copy.intro.country)} · ${link(copy.navigation.back, pages.home)}`,
  ];

  if (content.projects.length) paragraphs.push(`## ${copy.projects.heading}`);
  for (const group of [featured, others]) {
    if (group === others && featured.length && others.length)
      paragraphs.push(`## ${copy.projects.more}`);
    const field =
      group === featured ? 'featuredDescription' : 'shortDescription';
    for (const project of group) {
      const { text } = projectDescription(project, field, content.mascots);
      paragraphs.push(`### ${prose(project.title)}`, prose(text));
      const links = [
        link(copy.projects.live, project.live),
        link('GitHub', project.github),
      ].filter(Boolean);
      if (links.length) paragraphs.push(links.join(' · '));
    }
  }

  if (content.mascots.length) {
    paragraphs.push(
      `## ${copy.mascots.heading}`,
      prose(content.texts?.family ?? copy.mascots.intro)
    );
    const anchors = mascotAnchors(content.mascots);
    for (const mascot of content.mascots) {
      paragraphs.push(
        `### ${link(mascot.name, pages.home + '#' + encodeURIComponent(anchors.get(mascot.id)!))}`,
        `> ${prose(mascot.line)}`,
        prose(mascot.story)
      );
    }
  }

  if (content.career.length) {
    paragraphs.push(`## ${copy.career.heading}`);
    for (const job of content.career)
      paragraphs.push(...careerText(job, copy.career));
  }

  paragraphs.push(
    `## ${copy.contact}`,
    `- [${profile.email}](mailto:${profile.email})\n- ${link('GitHub', profile.github)}\n- ${link('LinkedIn', profile.linkedin)}`,
    `${link(copy.footer.imprint, pages.imprint)} · ${link(copy.footer.privacy, pages.privacy)}`
  );
  return paragraphs.join('\n\n') + '\n';
}
