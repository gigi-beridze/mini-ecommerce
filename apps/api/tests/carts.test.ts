import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { SHIPPING_FEE_CENTS } from '../src/services/pricing.js';
import { api, createCart, createProduct, resetDatabase } from './helpers.js';

const UNKNOWN_CART = '00000000-0000-4000-8000-000000000000';

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

describe('POST /api/carts', () => {
  it('creates an empty cart with zero totals', async () => {
    const res = await api.post('/api/carts').expect(201);
    expect(res.body.data).toMatchObject({
      items: [],
      itemCount: 0,
      subtotalCents: 0,
      shippingCents: 0,
      totalCents: 0,
    });
    expect(res.body.data.id).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe('GET /api/carts/:cartId', () => {
  it('returns 404 for an unknown cart', async () => {
    const res = await api.get(`/api/carts/${UNKNOWN_CART}`).expect(404);
    expect(res.body.error.code).toBe('CART_NOT_FOUND');
  });

  it('returns 400 for a malformed cart id', async () => {
    const res = await api.get('/api/carts/not-a-uuid').expect(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('POST /api/carts/:cartId/items (add to cart)', () => {
  it('adds a product and calculates line total, subtotal, shipping and total', async () => {
    const product = await createProduct({ priceCents: 1250, stock: 10 });
    const cartId = await createCart();

    const res = await api.post(`/api/carts/${cartId}/items`).send({ productId: product.id, quantity: 2 }).expect(200);

    expect(res.body.data.items).toEqual([
      expect.objectContaining({ productId: product.id, quantity: 2, unitPriceCents: 1250, lineTotalCents: 2500 }),
    ]);
    expect(res.body.data).toMatchObject({
      itemCount: 2,
      subtotalCents: 2500,
      shippingCents: SHIPPING_FEE_CENTS,
      totalCents: 2500 + SHIPPING_FEE_CENTS,
    });
  });

  it('defaults quantity to 1 and increments when the same product is added again', async () => {
    const product = await createProduct();
    const cartId = await createCart();

    await api.post(`/api/carts/${cartId}/items`).send({ productId: product.id }).expect(200);
    const res = await api.post(`/api/carts/${cartId}/items`).send({ productId: product.id, quantity: 2 }).expect(200);

    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].quantity).toBe(3);
  });

  it('rejects adding more than the available stock and leaves the cart unchanged', async () => {
    const product = await createProduct({ stock: 3 });
    const cartId = await createCart();
    await api.post(`/api/carts/${cartId}/items`).send({ productId: product.id, quantity: 2 }).expect(200);

    const res = await api.post(`/api/carts/${cartId}/items`).send({ productId: product.id, quantity: 2 }).expect(409);

    expect(res.body.error).toMatchObject({
      code: 'INSUFFICIENT_STOCK',
      details: { productId: product.id, requested: 4, available: 3 },
    });
    const cart = await api.get(`/api/carts/${cartId}`).expect(200);
    expect(cart.body.data.items[0].quantity).toBe(2);
  });

  it('rejects an out-of-stock product', async () => {
    const product = await createProduct({ stock: 0 });
    const cartId = await createCart();

    const res = await api.post(`/api/carts/${cartId}/items`).send({ productId: product.id }).expect(409);
    expect(res.body.error.code).toBe('INSUFFICIENT_STOCK');
  });

  it('ignores a price sent by the client and uses the database price', async () => {
    const product = await createProduct({ priceCents: 5000 });
    const cartId = await createCart();

    const res = await api
      .post(`/api/carts/${cartId}/items`)
      .send({ productId: product.id, quantity: 1, priceCents: 1 })
      .expect(200);

    expect(res.body.data.items[0].unitPriceCents).toBe(5000);
    expect(res.body.data.subtotalCents).toBe(5000);
  });

  it('returns 404 for an unknown product or cart', async () => {
    const product = await createProduct();
    const cartId = await createCart();

    const noProduct = await api.post(`/api/carts/${cartId}/items`).send({ productId: 9999 }).expect(404);
    expect(noProduct.body.error.code).toBe('PRODUCT_NOT_FOUND');

    const noCart = await api.post(`/api/carts/${UNKNOWN_CART}/items`).send({ productId: product.id }).expect(404);
    expect(noCart.body.error.code).toBe('CART_NOT_FOUND');
  });

  it.each([
    [{ productId: 1, quantity: 0 }],
    [{ productId: 1, quantity: -1 }],
    [{ productId: 1, quantity: 1.5 }],
    [{ productId: 1, quantity: 'two' }],
    [{ productId: 'abc' }],
    [{}],
  ])('returns 400 for invalid body %j', async (body) => {
    const cartId = await createCart();
    const res = await api.post(`/api/carts/${cartId}/items`).send(body).expect(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('PUT /api/carts/:cartId/items/:productId (update quantity)', () => {
  it('sets the exact quantity and recalculates totals', async () => {
    const product = await createProduct({ priceCents: 1000, stock: 10 });
    const cartId = await createCart();
    await api.post(`/api/carts/${cartId}/items`).send({ productId: product.id, quantity: 1 });

    const res = await api.put(`/api/carts/${cartId}/items/${product.id}`).send({ quantity: 6 }).expect(200);

    expect(res.body.data.items[0].quantity).toBe(6);
    expect(res.body.data).toMatchObject({ subtotalCents: 6000, shippingCents: 0, totalCents: 6000 });
  });

  it('removes the item when quantity is 0', async () => {
    const product = await createProduct();
    const cartId = await createCart();
    await api.post(`/api/carts/${cartId}/items`).send({ productId: product.id });

    const res = await api.put(`/api/carts/${cartId}/items/${product.id}`).send({ quantity: 0 }).expect(200);
    expect(res.body.data.items).toEqual([]);
  });

  it('rejects a quantity above the stock', async () => {
    const product = await createProduct({ stock: 2 });
    const cartId = await createCart();

    const res = await api.put(`/api/carts/${cartId}/items/${product.id}`).send({ quantity: 3 }).expect(409);
    expect(res.body.error.code).toBe('INSUFFICIENT_STOCK');
  });
});

describe('DELETE /api/carts/:cartId/items/:productId (remove item)', () => {
  it('removes only that product, and is safe to repeat', async () => {
    const keep = await createProduct();
    const remove = await createProduct();
    const cartId = await createCart();
    await api.post(`/api/carts/${cartId}/items`).send({ productId: keep.id });
    await api.post(`/api/carts/${cartId}/items`).send({ productId: remove.id });

    const res = await api.delete(`/api/carts/${cartId}/items/${remove.id}`).expect(200);
    expect(res.body.data.items.map((i: { productId: number }) => i.productId)).toEqual([keep.id]);

    await api.delete(`/api/carts/${cartId}/items/${remove.id}`).expect(200);
  });
});

describe('DELETE /api/carts/:cartId/items (clear cart)', () => {
  it('empties the cart', async () => {
    const product = await createProduct();
    const cartId = await createCart();
    await api.post(`/api/carts/${cartId}/items`).send({ productId: product.id, quantity: 2 });

    const res = await api.delete(`/api/carts/${cartId}/items`).expect(200);
    expect(res.body.data).toMatchObject({ items: [], itemCount: 0, totalCents: 0 });
  });
});
