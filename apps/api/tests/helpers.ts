import supertest from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';

const app = createApp();

export const api = supertest(app);

export const newVisitor = () => supertest.agent(app);

export async function resetDatabase() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE order_items, orders, cart_items, carts, products RESTART IDENTITY CASCADE',
  );
}

let skuCounter = 0;

export function createProduct(overrides: Partial<{ name: string; priceCents: number; stock: number }> = {}) {
  skuCounter += 1;
  return prisma.product.create({
    data: {
      sku: `TEST-${skuCounter}`,
      name: overrides.name ?? `Test product ${skuCounter}`,
      priceCents: overrides.priceCents ?? 1000,
      stock: overrides.stock ?? 10,
    },
  });
}
