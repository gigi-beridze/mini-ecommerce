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
  id: string;
  items: CartItemView[];
  itemCount: number;
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
}

// Totals are computed on every read from current product prices,
// so the cart always reflects what checkout would charge.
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

async function assertCartExists(db: Db, cartId: string): Promise<void> {
  const cart = await db.cart.findUnique({ where: { id: cartId }, select: { id: true } });
  if (!cart) throw new NotFoundError('Cart not found', 'CART_NOT_FOUND');
}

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

export async function createCart(): Promise<CartView> {
  const cart = await prisma.cart.create({ data: {}, include: cartWithItems });
  return toCartView(cart);
}

export async function getCart(cartId: string): Promise<CartView> {
  const cart = await prisma.cart.findUnique({ where: { id: cartId }, include: cartWithItems });
  if (!cart) throw new NotFoundError('Cart not found', 'CART_NOT_FOUND');
  return toCartView(cart);
}

// "Add to cart": increases the quantity (or adds the product if it isn't there yet).
// The increment and the stock check run in one transaction: if the new total
// exceeds the stock, the increment is rolled back.
export async function addItem(cartId: string, productId: number, quantity: number): Promise<CartView> {
  await prisma.$transaction(async (tx) => {
    await assertCartExists(tx, cartId);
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

// Sets the exact quantity. 0 removes the item.
export async function setItemQuantity(cartId: string, productId: number, quantity: number): Promise<CartView> {
  if (quantity === 0) return removeItem(cartId, productId);

  await assertCartExists(prisma, cartId);
  const product = await findProductOrThrow(prisma, productId);
  assertQuantityAllowed(product, quantity);

  await prisma.cartItem.upsert({
    where: { cartId_productId: { cartId, productId } },
    create: { cartId, productId, quantity },
    update: { quantity },
  });
  return getCart(cartId);
}

// Idempotent: removing a product that isn't in the cart is not an error.
export async function removeItem(cartId: string, productId: number): Promise<CartView> {
  await assertCartExists(prisma, cartId);
  await prisma.cartItem.deleteMany({ where: { cartId, productId } });
  return getCart(cartId);
}

export async function clearCart(cartId: string): Promise<CartView> {
  await assertCartExists(prisma, cartId);
  await prisma.cartItem.deleteMany({ where: { cartId } });
  return getCart(cartId);
}
