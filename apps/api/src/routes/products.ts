import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';

export const productsRouter = Router();

// Fields we expose publicly (no internal timestamps).
const productSelect = {
  id: true,
  sku: true,
  name: true,
  description: true,
  priceCents: true,
  stock: true,
  imageUrl: true,
} as const;

// GET /api/products: the whole catalog (small, so no pagination yet)
productsRouter.get('/', async (_req, res) => {
  const products = await prisma.product.findMany({
    select: productSelect,
    orderBy: { id: 'asc' },
  });
  res.json({ data: products });
});

// GET /api/products/:id
const idParam = z.object({ id: z.coerce.number().int().positive() });

productsRouter.get('/:id', async (req, res) => {
  const parsed = idParam.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Product id must be a positive integer' } });
    return;
  }

  const product = await prisma.product.findUnique({
    where: { id: parsed.data.id },
    select: productSelect,
  });
  if (!product) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Product not found' } });
    return;
  }
  res.json({ data: product });
});
