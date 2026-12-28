import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { api, createProduct, resetDatabase } from './helpers.js';

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

describe('GET /api/products', () => {
  it('lists products with public fields only', async () => {
    const product = await createProduct({ name: 'Snow Globe', priceCents: 2999, stock: 5 });

    const res = await api.get('/api/products').expect(200);

    expect(res.body.data).toEqual([
      {
        id: product.id,
        sku: product.sku,
        name: 'Snow Globe',
        description: '',
        priceCents: 2999,
        stock: 5,
        imageUrl: null,
      },
    ]);
  });
});

describe('GET /api/products/:id', () => {
  it('returns one product', async () => {
    const product = await createProduct({ name: 'Teddy' });
    const res = await api.get(`/api/products/${product.id}`).expect(200);
    expect(res.body.data.name).toBe('Teddy');
  });

  it('returns 404 for an unknown product and 400 for an invalid id', async () => {
    expect((await api.get('/api/products/9999').expect(404)).body.error.code).toBe('PRODUCT_NOT_FOUND');
    expect((await api.get('/api/products/abc').expect(400)).body.error.code).toBe('VALIDATION_ERROR');
  });
});
