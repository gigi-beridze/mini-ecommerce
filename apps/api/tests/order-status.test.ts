import { describe, expect, it } from 'vitest';
import { OrderStatus } from '../src/generated/prisma/enums.js';
import { canTransition } from '../src/services/order-status.js';

const { PENDING, PAID, SHIPPED, CANCELLED } = OrderStatus;

describe('canTransition', () => {
  it.each([
    [PENDING, PAID],
    [PENDING, CANCELLED],
    [PAID, SHIPPED],
    [PAID, CANCELLED],
  ])('allows %s → %s', (from, to) => {
    expect(canTransition(from, to)).toBe(true);
  });

  it.each([
    [PENDING, SHIPPED],
    [PENDING, PENDING],
    [PAID, PENDING],
    [SHIPPED, CANCELLED],
    [SHIPPED, PAID],
    [CANCELLED, PENDING],
    [CANCELLED, PAID],
  ])('rejects %s → %s', (from, to) => {
    expect(canTransition(from, to)).toBe(false);
  });
});
