import type { WebsiteProject } from '@/data/projects';

import { Button } from '@bubbles/ui/shadcn/button';
import { faGithub } from '@fortawesome/free-brands-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { ArrowUpRight, Globe } from 'lucide-react';

import { projects } from '@/data/projects';
import { ProjectImage } from './project-image';

/** Renders one project with the links and image available for that entry. */
function Project({
  project,
  compact = false,
}: {
  project: WebsiteProject;
  compact?: boolean;
}) {
  return (
    <article className={compact ? 'project compact' : 'project'}>
      <div className="project-image">
        <ProjectImage src={project.image} compact={compact} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <h3>{project.title}</h3>
        <p>{project.description}</p>
        {(project.live || project.github) && (
          <div className="project-links flex flex-wrap">
            {project.live && (
              <Button
                variant={compact ? 'link' : 'outline'}
                role="link"
                nativeButton={false}
                render={<a href={project.live} />}
                aria-label={`Live-Seite von ${project.title}`}>
                <Globe aria-hidden /> Live-Seite <ArrowUpRight aria-hidden />
              </Button>
            )}
            {project.github && (
              <Button
                variant={compact ? 'link' : 'outline'}
                role="link"
                nativeButton={false}
                render={<a href={project.github} />}
                aria-label={`${project.title} auf GitHub`}>
                <FontAwesomeIcon icon={faGithub} aria-hidden /> GitHub{' '}
                <ArrowUpRight aria-hidden />
              </Button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

/** Groups pinned projects by their configured rank and leaves the rest in editorial order. */
export function Projects({ items = projects }: { items?: WebsiteProject[] }) {
  const featured = items
    .filter((p) => p.pin !== undefined)
    .sort((a, b) => (a.pin ?? 0) - (b.pin ?? 0));
  const others = items.filter((p) => p.pin === undefined);
  return (
    <section id="projekte" aria-labelledby="projects-title">
      <h2 id="projects-title">Projekte</h2>
      {featured.length > 0 && (
        <div className="featured grid md:grid-cols-2">
          {featured.map((p) => (
            <Project project={p} key={p.id} />
          ))}
        </div>
      )}
      {others.length > 0 && (
        <div className="other-projects grid lg:grid-cols-2">
          {featured.length > 0 && others.length > 1 && (
            <h3 className="col-span-full">Weitere Projekte</h3>
          )}
          {others.map((p) => (
            <Project key={p.id} project={p} compact />
          ))}
        </div>
      )}
    </section>
  );
}
