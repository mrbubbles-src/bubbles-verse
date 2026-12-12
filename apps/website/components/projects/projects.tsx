import type { Mascot } from '@/data/mascots';
import type { WebsiteProject } from '@/data/projects';
import type { Dictionary } from '@/i18n/dictionaries';

import { Button } from '@bubbles/ui/shadcn/button';
import { faGithub } from '@fortawesome/free-brands-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { ArrowUpRight, Globe } from 'lucide-react';

import { LogbookSketch } from '@/components/logbook-sketch';
import { projectDescription } from '@/data/projects';
import { ProjectBand } from './project-band';
import { ProjectImage } from './project-image';

import '@/app/projects.css';

/** Keeps on-site routes in this tab while isolating external project destinations. */
function projectLink(href: string) {
  const origin = 'https://mrbubbles-src.dev';
  const external = new URL(href, origin).origin !== origin;
  return external ? (
    <a href={href} target="_blank" rel="noopener noreferrer" />
  ) : (
    <a href={href} />
  );
}

/** Shows optional destinations once in tab order, even during a continuous visual loop. */
function Project({
  labels,
  project,
  mascots,
  compact = false,
  copy = false,
}: {
  labels: Dictionary['projects'];
  project: WebsiteProject;
  mascots: readonly Mascot[];
  compact?: boolean;
  copy?: boolean;
}) {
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
                href={`#${link.id}`}
                tabIndex={copy ? -1 : undefined}>
                {link.name}
              </a>
              {text.slice(link.start + link.name.length)}
            </>
          ) : (
            text
          )}
        </p>
        {(project.live || project.github) && (
          <div className="project-links flex flex-wrap">
            {project.live && (
              <Button
                variant={compact ? 'link' : 'outline'}
                role="link"
                nativeButton={false}
                tabIndex={copy ? -1 : undefined}
                render={projectLink(project.live)}
                aria-label={labels.visit.replace(
                  '{project}',
                  () => project.title
                )}>
                <Globe aria-hidden data-icon="inline-start" /> {labels.live}
                <ArrowUpRight
                  className="arrow-out"
                  aria-hidden
                  data-icon="inline-end"
                />
              </Button>
            )}
            {project.github && (
              <Button
                variant={compact ? 'link' : 'outline'}
                role="link"
                nativeButton={false}
                tabIndex={copy ? -1 : undefined}
                render={projectLink(project.github)}
                aria-label={labels.github.replace(
                  '{project}',
                  () => project.title
                )}>
                <FontAwesomeIcon
                  icon={faGithub}
                  aria-hidden
                  data-icon="inline-start"
                />{' '}
                GitHub
                <ArrowUpRight
                  className="arrow-out"
                  aria-hidden
                  data-icon="inline-end"
                />
              </Button>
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

  const featured = items
    .filter((p) => p.pin !== undefined)
    .sort((a, b) => (a.pin ?? 0) - (b.pin ?? 0))
    .slice(0, 4);
  const others = items.filter((p) => !featured.includes(p));

  const bandOnly = !featured.length && others.length >= 3;
  const compactProjects = (copy = false) =>
    others.map((p) => (
      <Project
        labels={labels}
        key={p.id}
        project={p}
        mascots={mascots}
        compact
        copy={copy}
      />
    ));

  return (
    <section
      id="projekte"
      tabIndex={-1}
      aria-labelledby={bandOnly ? undefined : 'projects-title'}>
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
