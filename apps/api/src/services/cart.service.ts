import type { Prisma, Product } from '../generated/prisma/client.js';
import { ConflictError, NotFoundError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { calculateTotals, lineTotal } from './pricing.js';

export const MAX_ITEM_QUANTITY = 99;

type Db = Prisma.TransactionClient;

const cartWithItems = {
  items: {
    include: { product: true },
    orderBy: { createdAt: 'asc' },
  },
} satisfies Prisma.CartInclude;

type CartWithItems = Prisma.CartGetPayload<{ include: typeof cartWithItems }>;

export interface CartItemView {
  productId: number;
  sku: string;
  name: string;
  imageUrl: string | null;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
  availableStock: number;
}

export interface CartView {
  id: string | null;
  items: CartItemView[];
  itemCount: number;
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
}

function toCartView(cart: CartWithItems): CartView {
  const items = cart.items.map((item) => {
    const line = { unitPriceCents: item.product.priceCents, quantity: item.quantity };
    return {
      productId: item.productId,
      sku: item.product.sku,
      name: item.product.name,
      imageUrl: item.product.imageUrl,
      unitPriceCents: line.unitPriceCents,
      quantity: item.quantity,
      lineTotalCents: lineTotal(line),
      availableStock: item.product.stock,
    };
  });

  return {
    id: cart.id,
    items,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    ...calculateTotals(items),
  };
}

const EMPTY_CART: CartView = {
  id: null,
  items: [],
  itemCount: 0,
  subtotalCents: 0,
  shippingCents: 0,
  totalCents: 0,
};

async function findProductOrThrow(db: Db, productId: number): Promise<Product> {
  const product = await db.product.findUnique({ where: { id: productId } });
  if (!product) throw new NotFoundError('Product not found', 'PRODUCT_NOT_FOUND');
  return product;
}

function assertQuantityAllowed(product: Product, quantity: number): void {
  if (quantity > MAX_ITEM_QUANTITY) {
    throw new ConflictError('QUANTITY_LIMIT_EXCEEDED', `You can buy at most ${MAX_ITEM_QUANTITY} of one product`, {
      productId: product.id,
      requested: quantity,
      max: MAX_ITEM_QUANTITY,
    });
  }
  if (quantity > product.stock) {
    const message =
      product.stock === 0 ? `${product.name} is out of stock` : `Only ${product.stock} of ${product.name} available`;
    throw new ConflictError('INSUFFICIENT_STOCK', message, {
      productId: product.id,
      requested: quantity,
      available: product.stock,
    });
  }
}

export async function getCart(cartId: string | undefined): Promise<CartView> {
  if (!cartId) return EMPTY_CART;
  const cart = await prisma.cart.findUnique({ where: { id: cartId }, include: cartWithItems });
  return cart ? toCartView(cart) : EMPTY_CART;
}

export async function ensureCart(cartId: string | undefined): Promise<string> {
  if (cartId) {
    const existing = await prisma.cart.findUnique({ where: { id: cartId }, select: { id: true } });
    if (existing) return existing.id;
  }
  const cart = await prisma.cart.create({ data: {}, select: { id: true } });
  return cart.id;
}
export async function addItem(cartId: string, productId: number, quantity: number): Promise<CartView> {
  await prisma.$transaction(async (tx) => {
    const product = await findProductOrThrow(tx, productId);

    const item = await tx.cartItem.upsert({
      where: { cartId_productId: { cartId, productId } },
      create: { cartId, productId, quantity },
      update: { quantity: { increment: quantity } },
    });

    assertQuantityAllowed(product, item.quantity);
  });
  return getCart(cartId);
}

export async function setItemQuantity(cartId: string, productId: number, quantity: number): Promise<CartView> {
  if (quantity === 0) return removeItem(cartId, productId);

  const product = await findProductOrThrow(prisma, productId);
  assertQuantityAllowed(product, quantity);

  await prisma.cartItem.upsert({
    where: { cartId_productId: { cartId, productId } },
    create: { cartId, productId, quantity },
    update: { quantity },
  });
  return getCart(cartId);
}

export async function removeItem(cartId: string | undefined, productId: number): Promise<CartView> {
  if (cartId) await prisma.cartItem.deleteMany({ where: { cartId, productId } });
  return getCart(cartId);
}

export async function clearCart(cartId: string | undefined): Promise<CartView> {
  if (cartId) await prisma.cartItem.deleteMany({ where: { cartId } });
  return getCart(cartId);
}
