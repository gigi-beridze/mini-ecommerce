import type { Customer } from '../api/types';

export type CustomerErrors = Partial<Record<keyof Customer, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateCustomer({ customerName, customerEmail }: Customer): CustomerErrors {
  const errors: CustomerErrors = {};
  const name = customerName.trim();
  const email = customerEmail.trim();

  if (!name) errors.customerName = 'Please enter your name';
  else if (name.length > 200) errors.customerName = 'Name is too long';

  if (!email) errors.customerEmail = 'Please enter your email';
  else if (!EMAIL_PATTERN.test(email) || email.length > 320) errors.customerEmail = 'Enter a valid email address';

  return errors;
}
