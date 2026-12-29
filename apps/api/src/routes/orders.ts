import { Router } from 'express';
import { z } from 'zod';
import { OrderStatus } from '../generated/prisma/enums.js';
import { readCartId } from '../lib/cart-cookie.js';
import { parse } from '../lib/validate.js';
import * as orderService from '../services/order.service.js';

export const ordersRouter = Router();

const placeOrderBody = z.object({
  customerName: z.string().trim().min(1, 'Name is required').max(200),
  customerEmail: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address').max(320)),
});
const orderParams = z.object({ orderId: z.uuid('Order id must be a valid UUID') });
const statusBody = z.object({ status: z.enum(OrderStatus) });

ordersRouter.post('/', async (req, res) => {
  const body = parse(placeOrderBody, req.body);
  const order = await orderService.placeOrder(readCartId(req), {
    name: body.customerName,
    email: body.customerEmail,
  });
  res.status(201).json({ data: order });
});

ordersRouter.get('/:orderId', async (req, res) => {
  const { orderId } = parse(orderParams, req.params);
  res.json({ data: await orderService.getOrder(orderId) });
});

ordersRouter.patch('/:orderId/status', async (req, res) => {
  const { orderId } = parse(orderParams, req.params);
  const { status } = parse(statusBody, req.body);
  res.json({ data: await orderService.updateOrderStatus(orderId, status) });
});
