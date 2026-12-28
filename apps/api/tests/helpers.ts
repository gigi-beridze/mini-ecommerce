import supertest from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';

export const api = supertest(createApp());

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

export async function createCart(): Promise<string> {
  const res = await api.post('/api/carts').expect(201);
  return res.body.data.id;
}
