import path from 'path';

import react from '@vitejs/plugin-react';
import { configDefaults, defineConfig } from 'vitest/config';

const nodeTests = [
  'lib/__tests__/{app-guide,classes,students,local-date,site-url,type-guards,uuid}.test.ts',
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
      include: ['lib/**', 'hooks/**', 'context/**'],
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './'),
    },
  },
});
