import react from '@vitejs/plugin-react';
import { configDefaults, defineConfig } from 'vitest/config';

const nodeTests = [
  'tests/server/**/*.test.ts',
  'tests/editor/{create-image-uploader,generate-slug}.test.ts',
  'tests/serializer/security.test.ts',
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
          include: ['tests/**/*.test.{ts,tsx}'],
          exclude: [...configDefaults.exclude, ...nodeTests],
        },
      },
    ],
  },
});
