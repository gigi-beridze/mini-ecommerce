import express from 'express';
import { prisma } from './lib/prisma.js';

// The app is built in a function (not started here) so tests can import it
// with Supertest without opening a real port.
export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  app.get('/health', async (_req, res) => {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok' });
  });

  return app;
}
