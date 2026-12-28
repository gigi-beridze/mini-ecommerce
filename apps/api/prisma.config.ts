import { defineConfig, env } from 'prisma/config';

// Prisma 7 no longer auto-loads .env, so we use Node's built-in loader.
try {
  process.loadEnvFile('.env');
} catch {
  // No .env file (e.g. CI) — rely on real environment variables.
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: env('DATABASE_URL'),
  },
});
