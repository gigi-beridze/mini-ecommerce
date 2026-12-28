import { Router, type CookieOptions, type Request, type Response } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { parse } from '../lib/validate.js';
import * as cartService from '../services/cart.service.js';
import { MAX_ITEM_QUANTITY } from '../services/cart.service.js';

// The visitor's cart is identified by an httpOnly cookie: the browser sends it
// automatically, and page scripts can't read or change it.
export const CART_COOKIE = 'cart_id';

const cookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: env.NODE_ENV === 'production',
  maxAge: 30 * 24 * 60 * 60 * 1000,
  path: '/',
};

const cartIdCookie = z.uuid();

function cartIdFrom(req: Request): string | undefined {
  const result = cartIdCookie.safeParse(req.cookies?.[CART_COOKIE]);
  return result.success ? result.data : undefined;
}

// Finds the visitor's cart or creates one, and (re)sets the cookie so it stays valid for 30 more days.
async function ensureCartId(req: Request, res: Response): Promise<string> {
  const cartId = await cartService.ensureCart(cartIdFrom(req));
  res.cookie(CART_COOKIE, cartId, cookieOptions);
  return cartId;
}

export const cartRouter = Router();

const itemParams = z.object({
  productId: z.coerce.number().int().positive('Product id must be a positive integer'),
});
const quantity = z.number().int('Quantity must be a whole number');

// The client only sends ids and quantities. Prices are never accepted from the client.
const addItemBody = z.object({
  productId: z.number().int().positive(),
  quantity: quantity.min(1).max(MAX_ITEM_QUANTITY).default(1),
});
const setQuantityBody = z.object({
  quantity: quantity.min(0).max(MAX_ITEM_QUANTITY),
});

// GET /api/cart: the visitor's cart (an empty cart if they don't have one yet)
cartRouter.get('/', async (req, res) => {
  res.json({ data: await cartService.getCart(cartIdFrom(req)) });
});

// POST /api/cart/items { productId, quantity? }: add to cart (increments). Creates the cart if needed.
cartRouter.post('/items', async (req, res) => {
  const body = parse(addItemBody, req.body);
  const cartId = await ensureCartId(req, res);
  res.json({ data: await cartService.addItem(cartId, body.productId, body.quantity) });
});

// PUT /api/cart/items/:productId { quantity }: set exact quantity (0 removes)
cartRouter.put('/items/:productId', async (req, res) => {
  const { productId } = parse(itemParams, req.params);
  const body = parse(setQuantityBody, req.body);
  if (body.quantity === 0) {
    res.json({ data: await cartService.removeItem(cartIdFrom(req), productId) });
    return;
  }
  const cartId = await ensureCartId(req, res);
  res.json({ data: await cartService.setItemQuantity(cartId, productId, body.quantity) });
});

// DELETE /api/cart/items/:productId: remove one product
cartRouter.delete('/items/:productId', async (req, res) => {
  const { productId } = parse(itemParams, req.params);
  res.json({ data: await cartService.removeItem(cartIdFrom(req), productId) });
});

// DELETE /api/cart/items: empty the cart
cartRouter.delete('/items', async (req, res) => {
  res.json({ data: await cartService.clearCart(cartIdFrom(req)) });
});
