import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  out: './drizzle',
  schema: [
    './drizzle/db/schema.ts',
    './drizzle/db/editorial.ts',
    './drizzle/db/knowledge/index.ts',
  ],
  dialect: 'postgresql',
  migrations: { schema: 'drizzle', table: '__dashboard_migrations' },
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
  schemaFilter: [
    'public',
    'coding_vault_dev',
    'coding_vault_prod',
    'blog_dev',
    'blog_prod',
  ],
});
