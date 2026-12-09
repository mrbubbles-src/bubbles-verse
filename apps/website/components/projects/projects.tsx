import type { WebsiteProject } from '@/data/projects';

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
      <div className={`project-image image-${project.id}`}>
        <ProjectImage src={project.image} compact={compact} />
      </div>
      <div>
        <h3>{project.title}</h3>
        <p>{project.description}</p>
        {(project.live || project.github) && (
          <div className="project-links">
            {project.live && (
              <a
                href={project.live}
                className="secondary"
                aria-label={`Live-Seite von ${project.title}`}>
                Live-Seite <span aria-hidden>↗</span>
              </a>
            )}
            {project.github && (
              <a
                href={project.github}
                className="ghost"
                aria-label={`${project.title} auf GitHub`}>
                GitHub <span aria-hidden>↗</span>
              </a>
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
        <div className="featured">
          {featured.map((p) => (
            <Project project={p} key={p.id} />
          ))}
        </div>
      )}
      {others.length > 0 && (
        <div className="other-projects">
          {featured.length > 0 && <h3>Weitere Projekte</h3>}
          {others.map((p) => (
            <Project key={p.id} project={p} compact />
          ))}
        </div>
      )}
    </section>
  );
}
