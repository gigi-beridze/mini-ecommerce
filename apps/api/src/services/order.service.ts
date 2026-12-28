import type { Prisma } from '../generated/prisma/client.js';
import { OrderStatus } from '../generated/prisma/enums.js';
import { BadRequestError, ConflictError, NotFoundError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { allowedTransitions, canTransition } from './order-status.js';
import { calculateTotals, lineTotal } from './pricing.js';

const TRANSACTION_OPTIONS = { maxWait: 10_000, timeout: 15_000 };

const orderWithItems = { items: { orderBy: { id: 'asc' } } } satisfies Prisma.OrderInclude;
type OrderWithItems = Prisma.OrderGetPayload<{ include: typeof orderWithItems }>;

export interface Customer {
  name: string;
  email: string;
}

export interface OrderView {
  id: string;
  status: OrderStatus;
  customerName: string;
  customerEmail: string;
  items: {
    productId: number;
    productName: string;
    unitPriceCents: number;
    quantity: number;
    lineTotalCents: number;
  }[];
  itemCount: number;
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  createdAt: Date;
  updatedAt: Date;
}

function toOrderView(order: OrderWithItems): OrderView {
  const items = order.items.map((item) => ({
    productId: item.productId,
    productName: item.productName,
    unitPriceCents: item.unitPriceCents,
    quantity: item.quantity,
    lineTotalCents: item.lineTotalCents,
  }));

  return {
    id: order.id,
    status: order.status,
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    items,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotalCents: order.subtotalCents,
    shippingCents: order.shippingCents,
    totalCents: order.totalCents,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

const cartEmpty = () => new BadRequestError('CART_EMPTY', 'Your cart is empty');

// Checkout. Everything happens in one transaction, so either the whole order is
// placed or nothing changes:
//   1. lock the cart row, so a double-submitted checkout can't order the same cart twice
//   2. decrement stock with a conditional UPDATE (stock >= quantity): atomic, so two
//      buyers can never both get the last item
//   3. price the order from database prices with the same rules as the cart
//   4. save the order with a snapshot of each item, then empty the cart
export async function placeOrder(cartId: string | undefined, customer: Customer): Promise<OrderView> {
  if (!cartId) throw cartEmpty();

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM carts WHERE id = ${cartId}::uuid FOR UPDATE`;

    const cartItems = await tx.cartItem.findMany({
      where: { cartId },
      include: { product: true },
      orderBy: { productId: 'asc' },
    });
    if (cartItems.length === 0) throw cartEmpty();

    const shortages: { productId: number; name: string; requested: number; available: number }[] = [];
    for (const item of cartItems) {
      const { count } = await tx.product.updateMany({
        where: { id: item.productId, stock: { gte: item.quantity } },
        data: { stock: { decrement: item.quantity } },
      });
      if (count === 0) {
        const current = await tx.product.findUniqueOrThrow({ where: { id: item.productId }, select: { stock: true } });
        shortages.push({
          productId: item.productId,
          name: item.product.name,
          requested: item.quantity,
          available: current.stock,
        });
      }
    }
    if (shortages.length > 0) {
      const message =
        shortages.length === 1
          ? `Not enough stock for ${shortages[0]!.name}: only ${shortages[0]!.available} left`
          : 'Some items in your cart are no longer available in the requested quantity';
      throw new ConflictError('INSUFFICIENT_STOCK', message, { items: shortages });
    }

    const lines = cartItems.map((item) => {
      const line = { unitPriceCents: item.product.priceCents, quantity: item.quantity };
      return {
        productId: item.productId,
        productName: item.product.name,
        unitPriceCents: line.unitPriceCents,
        quantity: line.quantity,
        lineTotalCents: lineTotal(line),
      };
    });

    const order = await tx.order.create({
      data: {
        customerName: customer.name,
        customerEmail: customer.email,
        ...calculateTotals(lines),
        items: { create: lines },
      },
      include: orderWithItems,
    });

    await tx.cartItem.deleteMany({ where: { cartId } });
    return toOrderView(order);
  }, TRANSACTION_OPTIONS);
}

export async function getOrder(orderId: string): Promise<OrderView> {
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: orderWithItems });
  if (!order) throw new NotFoundError('Order not found', 'ORDER_NOT_FOUND');
  return toOrderView(order);
}

// Changes the status if the transition is allowed. Cancelling puts the items back in stock.
// The order row is locked, so two simultaneous cancels can't restock twice.
export async function updateOrderStatus(orderId: string, status: OrderStatus): Promise<OrderView> {
  return prisma.$transaction(async (tx) => {
    const [locked] = await tx.$queryRaw<{ status: OrderStatus }[]>`
      SELECT status FROM orders WHERE id = ${orderId}::uuid FOR UPDATE`;
    if (!locked) throw new NotFoundError('Order not found', 'ORDER_NOT_FOUND');

    if (!canTransition(locked.status, status)) {
      throw new ConflictError(
        'INVALID_STATUS_TRANSITION',
        `Can't change an order from ${locked.status} to ${status}`,
        { from: locked.status, to: status, allowed: allowedTransitions(locked.status) },
      );
    }

    if (status === OrderStatus.CANCELLED) {
      const items = await tx.orderItem.findMany({ where: { orderId }, orderBy: { productId: 'asc' } });
      for (const item of items) {
        await tx.product.update({ where: { id: item.productId }, data: { stock: { increment: item.quantity } } });
      }
    }

    const order = await tx.order.update({ where: { id: orderId }, data: { status }, include: orderWithItems });
    return toOrderView(order);
  }, TRANSACTION_OPTIONS);
}
