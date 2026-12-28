import { Router } from 'express';
import { z } from 'zod';
import { NotFoundError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { parse } from '../lib/validate.js';

export const productsRouter = Router();

const productSelect = {
  id: true,
  sku: true,
  name: true,
  description: true,
  priceCents: true,
  stock: true,
  imageUrl: true,
} as const;

const productParams = z.object({
  id: z.coerce.number().int().positive('Product id must be a positive integer'),
});

// GET /api/products
productsRouter.get('/', async (_req, res) => {
  const products = await prisma.product.findMany({ select: productSelect, orderBy: { id: 'asc' } });
  res.json({ data: products });
});

// GET /api/products/:id
productsRouter.get('/:id', async (req, res) => {
  const { id } = parse(productParams, req.params);
  const product = await prisma.product.findUnique({ where: { id }, select: productSelect });
  if (!product) throw new NotFoundError('Product not found', 'PRODUCT_NOT_FOUND');
  res.json({ data: product });
});
