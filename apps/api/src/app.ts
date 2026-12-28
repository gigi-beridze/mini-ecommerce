import cookieParser from 'cookie-parser';
import express from 'express';
import { fileURLToPath } from 'node:url';
import { prisma } from './lib/prisma.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { cartRouter } from './routes/cart.js';
import { ordersRouter } from './routes/orders.js';
import { productsRouter } from './routes/products.js';

// apps/api/public: works from both src/ (dev) and dist/ (build), since both sit next to it.
const publicDir = fileURLToPath(new URL('../public', import.meta.url));

// The app is built in a function (not started here) so tests can import it
// with Supertest without opening a real port.
export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  // Product images: files live on the backend, the database stores their URL
  // (e.g. /images/products/snow-globe.jpg). Browsers may cache them for a day.
  app.use('/images', express.static(`${publicDir}/images`, { maxAge: '1d', fallthrough: false }));

  app.get('/health', async (_req, res) => {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok' });
  });

  app.use('/api/products', productsRouter);
  app.use('/api/cart', cartRouter);
  app.use('/api/orders', ordersRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
