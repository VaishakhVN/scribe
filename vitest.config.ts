import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    // Test files share one database, so they must not run concurrently.
    fileParallelism: false,
  },
});
