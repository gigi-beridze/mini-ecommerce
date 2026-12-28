import type { CookieOptions, Request, Response } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';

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

const cartId = z.uuid();

export function readCartId(req: Request): string | undefined {
  const result = cartId.safeParse(req.cookies?.[CART_COOKIE]);
  return result.success ? result.data : undefined;
}

export function writeCartId(res: Response, id: string): void {
  res.cookie(CART_COOKIE, id, cookieOptions);
}
