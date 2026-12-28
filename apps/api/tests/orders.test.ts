import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { SHIPPING_FEE_CENTS } from '../src/services/pricing.js';
import { api, createProduct, newVisitor, resetDatabase } from './helpers.js';

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

const customer = { customerName: 'Gigi', customerEmail: 'gigi@example.com' };

type Visitor = ReturnType<typeof newVisitor>;

async function visitorWithCart(items: { productId: number; quantity: number }[]): Promise<Visitor> {
  const visitor = newVisitor();
  for (const item of items) await visitor.post('/api/cart/items').send(item).expect(200);
  return visitor;
}

const stockOf = async (productId: number) =>
  (await prisma.product.findUniqueOrThrow({ where: { id: productId } })).stock;

async function placeOrder(items: { productId: number; quantity: number }[]) {
  const visitor = await visitorWithCart(items);
  const res = await visitor.post('/api/orders').send(customer).expect(201);
  return res.body.data as { id: string };
}

describe('POST /api/orders (checkout)', () => {
  it('creates the order from the cart, decrements stock and empties the cart', async () => {
    const globe = await createProduct({ name: 'Snow Globe', priceCents: 2999, stock: 5 });
    const socks = await createProduct({ name: 'Socks', priceCents: 999, stock: 10 });
    const visitor = await visitorWithCart([
      { productId: globe.id, quantity: 1 },
      { productId: socks.id, quantity: 2 },
    ]);

    const res = await visitor.post('/api/orders').send(customer).expect(201);

    expect(res.body.data).toMatchObject({
      status: 'PENDING',
      customerName: 'Gigi',
      customerEmail: 'gigi@example.com',
      itemCount: 3,
      subtotalCents: 2999 + 2 * 999,
      shippingCents: SHIPPING_FEE_CENTS,
      totalCents: 2999 + 2 * 999 + SHIPPING_FEE_CENTS,
      items: [
        { productId: globe.id, productName: 'Snow Globe', unitPriceCents: 2999, quantity: 1, lineTotalCents: 2999 },
        { productId: socks.id, productName: 'Socks', unitPriceCents: 999, quantity: 2, lineTotalCents: 1998 },
      ],
    });
    expect(await stockOf(globe.id)).toBe(4);
    expect(await stockOf(socks.id)).toBe(8);
    expect((await visitor.get('/api/cart')).body.data.items).toEqual([]);

    const saved = await prisma.order.findUniqueOrThrow({ where: { id: res.body.data.id }, include: { items: true } });
    expect(saved.items).toHaveLength(2);
  });

  it('normalizes the customer email and trims the name', async () => {
    const product = await createProduct();
    const visitor = await visitorWithCart([{ productId: product.id, quantity: 1 }]);

    const res = await visitor
      .post('/api/orders')
      .send({ customerName: '  Gigi  ', customerEmail: '  Gigi@Example.COM ' })
      .expect(201);

    expect(res.body.data).toMatchObject({ customerName: 'Gigi', customerEmail: 'gigi@example.com' });
  });

  it('returns 400 CART_EMPTY for a visitor without a cart or with an empty cart', async () => {
    expect((await newVisitor().post('/api/orders').send(customer).expect(400)).body.error.code).toBe('CART_EMPTY');

    const product = await createProduct();
    const visitor = await visitorWithCart([{ productId: product.id, quantity: 1 }]);
    await visitor.delete('/api/cart/items').expect(200);
    expect((await visitor.post('/api/orders').send(customer).expect(400)).body.error.code).toBe('CART_EMPTY');

    expect(await prisma.order.count()).toBe(0);
  });

  it.each([
    [{}],
    [{ customerName: '', customerEmail: 'gigi@example.com' }],
    [{ customerName: '   ', customerEmail: 'gigi@example.com' }],
    [{ customerName: 'Gigi', customerEmail: 'not-an-email' }],
    [{ customerName: 'Gigi' }],
  ])('returns 400 for invalid customer details %j and changes nothing', async (body) => {
    const product = await createProduct({ stock: 5 });
    const visitor = await visitorWithCart([{ productId: product.id, quantity: 1 }]);

    const res = await visitor.post('/api/orders').send(body).expect(400);

    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(await stockOf(product.id)).toBe(5);
    expect(await prisma.order.count()).toBe(0);
  });

  it('rolls everything back when one item no longer has enough stock', async () => {
    const plenty = await createProduct({ name: 'Plenty', stock: 10 });
    const scarce = await createProduct({ name: 'Scarce', stock: 3 });
    const visitor = await visitorWithCart([
      { productId: plenty.id, quantity: 2 },
      { productId: scarce.id, quantity: 3 },
    ]);
    await prisma.product.update({ where: { id: scarce.id }, data: { stock: 1 } });

    const res = await visitor.post('/api/orders').send(customer).expect(409);

    expect(res.body.error).toMatchObject({
      code: 'INSUFFICIENT_STOCK',
      details: { items: [{ productId: scarce.id, name: 'Scarce', requested: 3, available: 1 }] },
    });
    expect(await stockOf(plenty.id)).toBe(10);
    expect(await stockOf(scarce.id)).toBe(1);
    expect(await prisma.order.count()).toBe(0);
    expect((await visitor.get('/api/cart')).body.data.items).toHaveLength(2);
  });

  it('charges the current database price, not the price when the item was added', async () => {
    const product = await createProduct({ priceCents: 1000 });
    const visitor = await visitorWithCart([{ productId: product.id, quantity: 1 }]);
    await prisma.product.update({ where: { id: product.id }, data: { priceCents: 1500 } });

    const res = await visitor
      .post('/api/orders')
      .send({ ...customer, totalCents: 1, items: [{ productId: product.id, unitPriceCents: 1 }] })
      .expect(201);

    expect(res.body.data.items[0].unitPriceCents).toBe(1500);
    expect(res.body.data.subtotalCents).toBe(1500);
  });

  it('keeps the price and name snapshot when the product changes later', async () => {
    const product = await createProduct({ name: 'Teddy', priceCents: 2499 });
    const order = await placeOrder([{ productId: product.id, quantity: 1 }]);
    await prisma.product.update({ where: { id: product.id }, data: { name: 'Teddy v2', priceCents: 9999 } });

    const res = await api.get(`/api/orders/${order.id}`).expect(200);

    expect(res.body.data.items[0]).toMatchObject({ productName: 'Teddy', unitPriceCents: 2499 });
    expect(res.body.data.totalCents).toBe(2499 + SHIPPING_FEE_CENTS);
  });
});

describe('concurrent checkouts', () => {
  it('never oversells: 10 buyers, 5 in stock, exactly 5 orders', async () => {
    const product = await createProduct({ name: 'Last Teddy Bears', stock: 5 });
    const buyers = await Promise.all(
      Array.from({ length: 10 }, () => visitorWithCart([{ productId: product.id, quantity: 1 }])),
    );

    const results = await Promise.all(buyers.map((buyer) => buyer.post('/api/orders').send(customer)));

    const statuses = results.map((res) => res.status).sort();
    expect(statuses).toEqual([201, 201, 201, 201, 201, 409, 409, 409, 409, 409]);
    expect(await stockOf(product.id)).toBe(0);
    expect(await prisma.order.count()).toBe(5);
    expect(await prisma.orderItem.aggregate({ _sum: { quantity: true } })).toEqual({ _sum: { quantity: 5 } });
  });

  it('places only one order when the same cart is submitted twice at once', async () => {
    const product = await createProduct({ stock: 10 });
    const visitor = await visitorWithCart([{ productId: product.id, quantity: 2 }]);

    const [a, b] = await Promise.all([
      visitor.post('/api/orders').send(customer),
      visitor.post('/api/orders').send(customer),
    ]);

    expect([a.status, b.status].sort()).toEqual([201, 400]);
    expect([a, b].find((res) => res.status === 400)?.body.error.code).toBe('CART_EMPTY');
    expect(await prisma.order.count()).toBe(1);
    expect(await stockOf(product.id)).toBe(8);
  });
});

describe('GET /api/orders/:orderId', () => {
  it('returns the order', async () => {
    const product = await createProduct({ name: 'Wreath' });
    const order = await placeOrder([{ productId: product.id, quantity: 1 }]);

    const res = await api.get(`/api/orders/${order.id}`).expect(200);
    expect(res.body.data).toMatchObject({ id: order.id, status: 'PENDING', items: [{ productName: 'Wreath' }] });
  });

  it('returns 404 for an unknown order and 400 for a malformed id', async () => {
    const unknown = '00000000-0000-4000-8000-000000000000';
    expect((await api.get(`/api/orders/${unknown}`).expect(404)).body.error.code).toBe('ORDER_NOT_FOUND');
    expect((await api.get('/api/orders/abc').expect(400)).body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('PATCH /api/orders/:orderId/status', () => {
  it('moves an order through PENDING → PAID → SHIPPED', async () => {
    const product = await createProduct();
    const order = await placeOrder([{ productId: product.id, quantity: 1 }]);

    await api.patch(`/api/orders/${order.id}/status`).send({ status: 'PAID' }).expect(200);
    const res = await api.patch(`/api/orders/${order.id}/status`).send({ status: 'SHIPPED' }).expect(200);

    expect(res.body.data.status).toBe('SHIPPED');
  });

  it('rejects invalid transitions', async () => {
    const product = await createProduct();
    const order = await placeOrder([{ productId: product.id, quantity: 1 }]);

    const res = await api.patch(`/api/orders/${order.id}/status`).send({ status: 'SHIPPED' }).expect(409);

    expect(res.body.error).toMatchObject({
      code: 'INVALID_STATUS_TRANSITION',
      details: { from: 'PENDING', to: 'SHIPPED', allowed: ['PAID', 'CANCELLED'] },
    });
  });

  it('puts the stock back when an order is cancelled, and only once', async () => {
    const product = await createProduct({ stock: 5 });
    const order = await placeOrder([{ productId: product.id, quantity: 3 }]);
    expect(await stockOf(product.id)).toBe(2);

    const [a, b] = await Promise.all([
      api.patch(`/api/orders/${order.id}/status`).send({ status: 'CANCELLED' }),
      api.patch(`/api/orders/${order.id}/status`).send({ status: 'CANCELLED' }),
    ]);

    expect([a.status, b.status].sort()).toEqual([200, 409]);
    expect(await stockOf(product.id)).toBe(5);
  });

  it('does not restock when a shipped order is (wrongly) cancelled', async () => {
    const product = await createProduct({ stock: 5 });
    const order = await placeOrder([{ productId: product.id, quantity: 2 }]);
    await api.patch(`/api/orders/${order.id}/status`).send({ status: 'PAID' }).expect(200);
    await api.patch(`/api/orders/${order.id}/status`).send({ status: 'SHIPPED' }).expect(200);

    await api.patch(`/api/orders/${order.id}/status`).send({ status: 'CANCELLED' }).expect(409);
    expect(await stockOf(product.id)).toBe(3);
  });

  it('returns 400 for an unknown status and 404 for an unknown order', async () => {
    const product = await createProduct();
    const order = await placeOrder([{ productId: product.id, quantity: 1 }]);

    await api.patch(`/api/orders/${order.id}/status`).send({ status: 'LOST' }).expect(400);
    await api
      .patch('/api/orders/00000000-0000-4000-8000-000000000000/status')
      .send({ status: 'PAID' })
      .expect(404);
  });
});
