import { defineConfig } from 'vitest/config';

// Tests use their own database (shop_test) so they never touch dev data.
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://shop:shop@localhost:5432/shop_test?schema=public';

export default defineConfig({
  test: {
    env: { NODE_ENV: 'test', DATABASE_URL: TEST_DATABASE_URL },
    globalSetup: ['tests/global-setup.ts'],
    // Test files share one database, so run them one at a time.
    fileParallelism: false,
  },
});
