import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';

import { faCss3Alt } from '@fortawesome/free-brands-svg-icons/faCss3Alt';
import { faDocker } from '@fortawesome/free-brands-svg-icons/faDocker';
import { faGit } from '@fortawesome/free-brands-svg-icons/faGit';
import { faGithub } from '@fortawesome/free-brands-svg-icons/faGithub';
import { faHtml5 } from '@fortawesome/free-brands-svg-icons/faHtml5';
import { faJs } from '@fortawesome/free-brands-svg-icons/faJs';
import { faNodeJs } from '@fortawesome/free-brands-svg-icons/faNodeJs';
import { faNpm } from '@fortawesome/free-brands-svg-icons/faNpm';
import { faPython } from '@fortawesome/free-brands-svg-icons/faPython';
import { faReact } from '@fortawesome/free-brands-svg-icons/faReact';
import { faBookOpen } from '@fortawesome/free-solid-svg-icons/faBookOpen';
import { faCode } from '@fortawesome/free-solid-svg-icons/faCode';
import { faDatabase } from '@fortawesome/free-solid-svg-icons/faDatabase';
import { faDisplay } from '@fortawesome/free-solid-svg-icons/faDisplay';
import { faFlask } from '@fortawesome/free-solid-svg-icons/faFlask';
import { faFolder } from '@fortawesome/free-solid-svg-icons/faFolder';
import { faNetworkWired } from '@fortawesome/free-solid-svg-icons/faNetworkWired';
import { faScrewdriverWrench } from '@fortawesome/free-solid-svg-icons/faScrewdriverWrench';
import { faServer } from '@fortawesome/free-solid-svg-icons/faServer';
import { faTerminal } from '@fortawesome/free-solid-svg-icons/faTerminal';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';

import type { CategoryIconKey } from '../lib/category-icons';

const icons: Record<CategoryIconKey, IconDefinition> = {
  folder: faFolder,
  frontend: faDisplay,
  backend: faServer,
  database: faDatabase,
  tools: faScrewdriverWrench,
  code: faCode,
  book: faBookOpen,
  terminal: faTerminal,
  testing: faFlask,
  api: faNetworkWired,
  git: faGit,
  github: faGithub,
  node: faNodeJs,
  html: faHtml5,
  css: faCss3Alt,
  js: faJs,
  react: faReact,
  python: faPython,
  docker: faDocker,
  npm: faNpm,
};

export function CategoryIcon({
  name,
  className,
}: {
  name: CategoryIconKey;
  className?: string;
}) {
  return (
    <FontAwesomeIcon
      aria-hidden
      icon={icons[name]}
      width="1em"
      height="1em"
      className={className}
    />
  );
}
