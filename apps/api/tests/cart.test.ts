import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { SHIPPING_FEE_CENTS } from '../src/services/pricing.js';
import { createProduct, newVisitor, resetDatabase } from './helpers.js';

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

const cartCount = () => prisma.cart.count();

describe('cart cookie', () => {
  it('returns an empty cart without creating one for a new visitor', async () => {
    const res = await newVisitor().get('/api/cart').expect(200);

    expect(res.body.data).toEqual({
      id: null,
      items: [],
      itemCount: 0,
      subtotalCents: 0,
      shippingCents: 0,
      totalCents: 0,
    });
    expect(res.headers['set-cookie']).toBeUndefined();
    expect(await cartCount()).toBe(0);
  });

  it('creates the cart on the first add and sets an httpOnly cookie', async () => {
    const product = await createProduct();

    const res = await newVisitor().post('/api/cart/items').send({ productId: product.id }).expect(200);

    const cookie = res.headers['set-cookie']?.[0] ?? '';
    expect(cookie).toContain(`cart_id=${res.body.data.id}`);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(await cartCount()).toBe(1);
  });

  it('keeps using the same cart for the same visitor', async () => {
    const product = await createProduct();
    const visitor = newVisitor();

    const first = await visitor.post('/api/cart/items').send({ productId: product.id }).expect(200);
    const second = await visitor.post('/api/cart/items').send({ productId: product.id }).expect(200);

    expect(second.body.data.id).toBe(first.body.data.id);
    expect(second.body.data.items[0].quantity).toBe(2);
    expect(await cartCount()).toBe(1);
  });

  it('gives different visitors different carts', async () => {
    const product = await createProduct();

    const a = await newVisitor().post('/api/cart/items').send({ productId: product.id }).expect(200);
    const b = await newVisitor().post('/api/cart/items').send({ productId: product.id }).expect(200);

    expect(a.body.data.id).not.toBe(b.body.data.id);
  });

  it('replaces a cookie that points to a missing cart', async () => {
    const product = await createProduct();
    const staleId = '00000000-0000-4000-8000-000000000000';
    const visitor = newVisitor();

    await visitor.get('/api/cart').set('Cookie', `cart_id=${staleId}`).expect(200);
    const res = await visitor
      .post('/api/cart/items')
      .set('Cookie', `cart_id=${staleId}`)
      .send({ productId: product.id })
      .expect(200);

    expect(res.body.data.id).not.toBe(staleId);
    expect(res.headers['set-cookie']?.[0]).toContain(`cart_id=${res.body.data.id}`);
  });

  it('ignores a malformed cookie', async () => {
    const res = await newVisitor().get('/api/cart').set('Cookie', 'cart_id=not-a-uuid').expect(200);
    expect(res.body.data.id).toBeNull();
  });
});

describe('POST /api/cart/items (add to cart)', () => {
  it('adds a product and calculates line total, subtotal, shipping and total', async () => {
    const product = await createProduct({ priceCents: 1250, stock: 10 });

    const res = await newVisitor().post('/api/cart/items').send({ productId: product.id, quantity: 2 }).expect(200);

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

  it('rejects adding more than the available stock and leaves the cart unchanged', async () => {
    const product = await createProduct({ stock: 3 });
    const visitor = newVisitor();
    await visitor.post('/api/cart/items').send({ productId: product.id, quantity: 2 }).expect(200);

    const res = await visitor.post('/api/cart/items').send({ productId: product.id, quantity: 2 }).expect(409);

    expect(res.body.error).toMatchObject({
      code: 'INSUFFICIENT_STOCK',
      details: { productId: product.id, requested: 4, available: 3 },
    });
    const cart = await visitor.get('/api/cart').expect(200);
    expect(cart.body.data.items[0].quantity).toBe(2);
  });

  it('rejects an out-of-stock product', async () => {
    const product = await createProduct({ stock: 0 });

    const res = await newVisitor().post('/api/cart/items').send({ productId: product.id }).expect(409);
    expect(res.body.error.code).toBe('INSUFFICIENT_STOCK');
  });

  it('ignores a price sent by the client and uses the database price', async () => {
    const product = await createProduct({ priceCents: 5000 });

    const res = await newVisitor()
      .post('/api/cart/items')
      .send({ productId: product.id, quantity: 1, priceCents: 1 })
      .expect(200);

    expect(res.body.data.items[0].unitPriceCents).toBe(5000);
    expect(res.body.data.subtotalCents).toBe(5000);
  });

  it('returns 404 for an unknown product', async () => {
    const res = await newVisitor().post('/api/cart/items').send({ productId: 9999 }).expect(404);
    expect(res.body.error.code).toBe('PRODUCT_NOT_FOUND');
  });

  it.each([
    [{ productId: 1, quantity: 0 }],
    [{ productId: 1, quantity: -1 }],
    [{ productId: 1, quantity: 1.5 }],
    [{ productId: 1, quantity: 'two' }],
    [{ productId: 'abc' }],
    [{}],
  ])('returns 400 for invalid body %j without creating a cart', async (body) => {
    const res = await newVisitor().post('/api/cart/items').send(body).expect(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(await cartCount()).toBe(0);
  });
});

describe('PUT /api/cart/items/:productId (update quantity)', () => {
  it('sets the exact quantity and recalculates totals', async () => {
    const product = await createProduct({ priceCents: 1000, stock: 10 });
    const visitor = newVisitor();
    await visitor.post('/api/cart/items').send({ productId: product.id });

    const res = await visitor.put(`/api/cart/items/${product.id}`).send({ quantity: 6 }).expect(200);

    expect(res.body.data.items[0].quantity).toBe(6);
    expect(res.body.data).toMatchObject({ subtotalCents: 6000, shippingCents: 0, totalCents: 6000 });
  });

  it('removes the item when quantity is 0', async () => {
    const product = await createProduct();
    const visitor = newVisitor();
    await visitor.post('/api/cart/items').send({ productId: product.id });

    const res = await visitor.put(`/api/cart/items/${product.id}`).send({ quantity: 0 }).expect(200);
    expect(res.body.data.items).toEqual([]);
  });

  it('rejects a quantity above the stock', async () => {
    const product = await createProduct({ stock: 2 });

    const res = await newVisitor().put(`/api/cart/items/${product.id}`).send({ quantity: 3 }).expect(409);
    expect(res.body.error.code).toBe('INSUFFICIENT_STOCK');
  });
});

describe('DELETE /api/cart/items/:productId (remove item)', () => {
  it('removes only that product, and is safe to repeat', async () => {
    const keep = await createProduct();
    const remove = await createProduct();
    const visitor = newVisitor();
    await visitor.post('/api/cart/items').send({ productId: keep.id });
    await visitor.post('/api/cart/items').send({ productId: remove.id });

    const res = await visitor.delete(`/api/cart/items/${remove.id}`).expect(200);
    expect(res.body.data.items.map((i: { productId: number }) => i.productId)).toEqual([keep.id]);

    await visitor.delete(`/api/cart/items/${remove.id}`).expect(200);
  });

  it('does not create a cart for a visitor without one', async () => {
    await newVisitor().delete('/api/cart/items/1').expect(200);
    expect(await cartCount()).toBe(0);
  });
});

describe('DELETE /api/cart/items (clear cart)', () => {
  it('empties the cart', async () => {
    const product = await createProduct();
    const visitor = newVisitor();
    await visitor.post('/api/cart/items').send({ productId: product.id, quantity: 2 });

    const res = await visitor.delete('/api/cart/items').expect(200);
    expect(res.body.data).toMatchObject({ items: [], itemCount: 0, totalCents: 0 });
  });
});
