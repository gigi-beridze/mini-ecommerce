import { Router } from 'express';
import { z } from 'zod';
import { parse } from '../lib/validate.js';
import * as cartService from '../services/cart.service.js';
import { MAX_ITEM_QUANTITY } from '../services/cart.service.js';

export const cartsRouter = Router();

const cartParams = z.object({ cartId: z.uuid('Cart id must be a valid UUID') });
const itemParams = cartParams.extend({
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

// POST /api/carts: create an empty cart
cartsRouter.post('/', async (_req, res) => {
  res.status(201).json({ data: await cartService.createCart() });
});

// GET /api/carts/:cartId: items + subtotal, shipping and total
cartsRouter.get('/:cartId', async (req, res) => {
  const { cartId } = parse(cartParams, req.params);
  res.json({ data: await cartService.getCart(cartId) });
});

// POST /api/carts/:cartId/items { productId, quantity? }: add to cart (increments)
cartsRouter.post('/:cartId/items', async (req, res) => {
  const { cartId } = parse(cartParams, req.params);
  const body = parse(addItemBody, req.body);
  res.json({ data: await cartService.addItem(cartId, body.productId, body.quantity) });
});

// PUT /api/carts/:cartId/items/:productId { quantity }: set exact quantity (0 removes)
cartsRouter.put('/:cartId/items/:productId', async (req, res) => {
  const { cartId, productId } = parse(itemParams, req.params);
  const body = parse(setQuantityBody, req.body);
  res.json({ data: await cartService.setItemQuantity(cartId, productId, body.quantity) });
});

// DELETE /api/carts/:cartId/items/:productId: remove one product
cartsRouter.delete('/:cartId/items/:productId', async (req, res) => {
  const { cartId, productId } = parse(itemParams, req.params);
  res.json({ data: await cartService.removeItem(cartId, productId) });
});

// DELETE /api/carts/:cartId/items: empty the cart
cartsRouter.delete('/:cartId/items', async (req, res) => {
  const { cartId } = parse(cartParams, req.params);
  res.json({ data: await cartService.clearCart(cartId) });
});
