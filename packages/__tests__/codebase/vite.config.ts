import { fileURLToPath } from 'node:url';

import { defineProject } from 'vite-plus';

const helpers = fileURLToPath(
  new URL('../../codebase/src/helpers.ts', import.meta.url),
);

export default defineProject({
  resolve: { tsconfigPaths: true, alias: { '#helpers': helpers } },

  test: {
    name: 'codebase',
    bail: 100,
    maxConcurrency: 100,
    env: { NODE_ENV: 'test' },
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
  },
});
