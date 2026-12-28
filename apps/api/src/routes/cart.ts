import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { readCartId, writeCartId } from '../lib/cart-cookie.js';
import { parse } from '../lib/validate.js';
import * as cartService from '../services/cart.service.js';
import { MAX_ITEM_QUANTITY } from '../services/cart.service.js';

// Finds the visitor's cart or creates one, and (re)sets the cookie so it stays valid for 30 more days.
async function ensureCartId(req: Request, res: Response): Promise<string> {
  const cartId = await cartService.ensureCart(readCartId(req));
  writeCartId(res, cartId);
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
  res.json({ data: await cartService.getCart(readCartId(req)) });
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
    res.json({ data: await cartService.removeItem(readCartId(req), productId) });
    return;
  }
  const cartId = await ensureCartId(req, res);
  res.json({ data: await cartService.setItemQuantity(cartId, productId, body.quantity) });
});

// DELETE /api/cart/items/:productId: remove one product
cartRouter.delete('/items/:productId', async (req, res) => {
  const { productId } = parse(itemParams, req.params);
  res.json({ data: await cartService.removeItem(readCartId(req), productId) });
});

// DELETE /api/cart/items: empty the cart
cartRouter.delete('/items', async (req, res) => {
  res.json({ data: await cartService.clearCart(readCartId(req)) });
});
