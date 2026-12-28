import type { Mascot } from '@/data/mascots';
import type { WebsiteProject } from '@/data/projects';
import type { Dictionary } from '@/i18n/dictionaries';
import type { ReactNode } from 'react';

import { Button } from '@bubbles/ui/shadcn/button';
import { faGithub } from '@fortawesome/free-brands-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { ArrowUpRight, Globe } from 'lucide-react';

import { LogbookSketch } from '@/components/logbook-sketch';
import { SectionSky } from '@/components/sky';
import { mascotAnchors } from '@/data/mascot-anchors';
import { groupProjects, projectDescription, projectUrl } from '@/data/projects';
import { ProjectBand } from './project-band';
import { ProjectImage } from './project-image';

import '@/app/projects.css';

/** Keeps on-site routes in this tab while isolating external project destinations. */
function ProjectLink({
  url,
  label,
  compact,
  copy,
  children,
}: {
  url: { href: string; external: boolean };
  label: string;
  compact: boolean;
  copy: boolean;
  children: ReactNode;
}) {
  const { href, external } = url;
  return (
    <Button
      variant={compact ? 'link' : 'outline'}
      role="link"
      nativeButton={false}
      tabIndex={copy ? -1 : undefined}
      render={
        <a
          href={href}
          aria-label={label}
          target={external ? '_blank' : undefined}
          rel={external ? 'noopener noreferrer' : undefined}>
          {children}
          <ArrowUpRight
            className="arrow-out"
            aria-hidden
            data-icon="inline-end"
          />
        </a>
      }
    />
  );
}

/** Shows optional destinations once in tab order, even during a continuous visual loop. */
function Project({
  labels,
  project,
  mascots,
  anchors,
  compact = false,
  copy = false,
}: {
  labels: Dictionary['projects'];
  project: WebsiteProject;
  mascots: readonly Mascot[];
  anchors: ReadonlyMap<string, string>;
  compact?: boolean;
  copy?: boolean;
}) {
  const live = projectUrl(project.live);
  const github = projectUrl(project.github);
  const { text, link } = projectDescription(
    project,
    compact ? 'shortDescription' : 'featuredDescription',
    mascots
  );
  return (
    <article className={compact ? 'project compact' : 'project'}>
      <div className="project-image">
        <ProjectImage
          fallback={labels.missingImage}
          src={project.image}
          alt={project.alt}
          compact={compact}
        />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <h3>{project.title}</h3>
        <p>
          {link ? (
            <>
              {text.slice(0, link.start)}
              <a
                className="story-link"
                href={`#${anchors.get(link.id)}`}
                tabIndex={copy ? -1 : undefined}>
                {link.name}
              </a>
              {text.slice(link.start + link.name.length)}
            </>
          ) : (
            text
          )}
        </p>
        {(live || github) && (
          <div className="project-links flex flex-wrap">
            {live && (
              <ProjectLink
                url={live}
                compact={compact}
                copy={copy}
                label={labels.visit.replace('{project}', () => project.title)}>
                <Globe aria-hidden data-icon="inline-start" /> {labels.live}
              </ProjectLink>
            )}
            {github && (
              <ProjectLink
                url={github}
                compact={compact}
                copy={copy}
                label={labels.github.replace('{project}', () => project.title)}>
                <FontAwesomeIcon
                  icon={faGithub}
                  aria-hidden
                  data-icon="inline-start"
                />{' '}
                GitHub
              </ProjectLink>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

/** Presents up to four ranked pins and keeps all remaining projects in editorial order. */
export function Projects({
  labels,
  items,
  mascots,
}: {
  labels: Dictionary['projects'];
  items: readonly WebsiteProject[];
  mascots: readonly Mascot[];
}) {
  if (!items.length) return null;

  const { featured, others } = groupProjects(items);
  const anchors = mascotAnchors(mascots);

  const bandOnly = !featured.length && others.length >= 3;
  const compactProjects = (copy = false) =>
    others.map((p) => (
      <Project
        labels={labels}
        key={p.id}
        project={p}
        mascots={mascots}
        anchors={anchors}
        compact
        copy={copy}
      />
    ));

  return (
    <section
      id="projekte"
      tabIndex={-1}
      aria-labelledby={bandOnly ? undefined : 'projects-title'}>
      <SectionSky scene="observatory" />
      {!bandOnly && (
        <div className="wrap">
          <h2 id="projects-title">
            {labels.heading}
            <LogbookSketch motif="comet" />
          </h2>
          {featured.length > 0 && (
            <div className="featured grid" data-count={featured.length}>
              {featured.map((p) => (
                <Project
                  labels={labels}
                  project={p}
                  key={p.id}
                  mascots={mascots}
                  anchors={anchors}
                />
              ))}
            </div>
          )}
        </div>
      )}
      {others.length > 0 && (
        <div className="other-projects">
          {others.length < 3 ? (
            <div className="project-stack wrap">
              {featured.length > 0 && <h3>{labels.more}</h3>}
              {compactProjects()}
            </div>
          ) : (
            <ProjectBand
              labels={labels}
              count={others.length}
              standalone={bandOnly}
              copies={compactProjects(true)}>
              {compactProjects()}
            </ProjectBand>
          )}
        </div>
      )}
    </section>
  );
}
