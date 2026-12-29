import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { readCartId, writeCartId } from '../lib/cart-cookie.js';
import { parse } from '../lib/validate.js';
import * as cartService from '../services/cart.service.js';
import { MAX_ITEM_QUANTITY } from '../services/cart.service.js';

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

const addItemBody = z.object({
  productId: z.number().int().positive(),
  quantity: quantity.min(1).max(MAX_ITEM_QUANTITY).default(1),
});
const setQuantityBody = z.object({
  quantity: quantity.min(0).max(MAX_ITEM_QUANTITY),
});

cartRouter.get('/', async (req, res) => {
  res.json({ data: await cartService.getCart(readCartId(req)) });
});

cartRouter.post('/items', async (req, res) => {
  const body = parse(addItemBody, req.body);
  const cartId = await ensureCartId(req, res);
  res.json({ data: await cartService.addItem(cartId, body.productId, body.quantity) });
});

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

cartRouter.delete('/items/:productId', async (req, res) => {
  const { productId } = parse(itemParams, req.params);
  res.json({ data: await cartService.removeItem(readCartId(req), productId) });
});

cartRouter.delete('/items', async (req, res) => {
  res.json({ data: await cartService.clearCart(readCartId(req)) });
});
