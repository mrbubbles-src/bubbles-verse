/** Stable identifiers for the two Vault apps. Stored values are never import paths. */
export const categoryIconLabels = {
  folder: 'Ordner',
  frontend: 'Frontend',
  backend: 'Backend',
  database: 'Datenbank',
  tools: 'Werkzeuge',
  code: 'Code',
  book: 'Grundlagen',
  terminal: 'Terminal',
  testing: 'Tests',
  api: 'API',
  git: 'Git',
  github: 'GitHub',
  node: 'Node.js',
  html: 'HTML',
  css: 'CSS',
  js: 'JavaScript',
  react: 'React',
  python: 'Python',
  docker: 'Docker',
  npm: 'npm',
} as const;

export type CategoryIconKey = keyof typeof categoryIconLabels;

export function isCategoryIconKey(value: unknown): value is CategoryIconKey {
  return typeof value === 'string' && Object.hasOwn(categoryIconLabels, value);
}

const aliases = new Map<string, CategoryIconKey>([
  ['basics', 'book'],
  ['grundlagen', 'book'],
  ['datenbanken', 'database'],
  ['test', 'testing'],
  ['nodejs', 'node'],
  ['javascript', 'js'],
  ['rest', 'api'],
] as const);

export function categoryIconKey(key: unknown, slug: string): CategoryIconKey {
  if (isCategoryIconKey(key)) return key;
  const word = slug.toLowerCase().split('-')[0] ?? '';
  if (isCategoryIconKey(word)) return word;
  return aliases.get(word) ?? 'folder';
}
