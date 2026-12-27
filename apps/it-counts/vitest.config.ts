import path from 'path';

import react from '@vitejs/plugin-react';
import { configDefaults, defineConfig } from 'vitest/config';

const nodeTests = [
  '__tests__/lib/{create-entry-id,dates,levels,messages,sitemap,sum-level-xp,xp}.test.ts',
  '__tests__/pwa/{manifest,service-worker}.test.ts',
  '__tests__/lib/app-guide.test.ts',
];

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    projects: [
      { test: { name: 'node', environment: 'node', include: nodeTests } },
      {
        test: {
          name: 'dom',
          environment: 'jsdom',
          setupFiles: ['./vitest.setup.ts'],
          include: ['**/*.test.{ts,tsx}'],
          exclude: [...configDefaults.exclude, ...nodeTests],
        },
      },
    ],
    coverage: {
      reporter: ['text', 'html'],
      include: ['lib/**'],
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './'),
    },
  },
});
