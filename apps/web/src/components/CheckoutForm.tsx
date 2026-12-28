import { useRef, useState, type FormEvent } from 'react';
import type { Customer } from '../api/types';
import { formatMoney } from '../lib/money';
import { validateCustomer, type CustomerErrors } from '../lib/validation';
import { Spinner } from './Spinner';

interface CheckoutFormProps {
  totalCents: number;
  submitting: boolean;
  disabled: boolean;
  serverErrors: CustomerErrors;
  onSubmit: (customer: Customer) => void;
}

const FIELDS = [
  { name: 'customerName', label: 'Full name', type: 'text', autoComplete: 'name', placeholder: 'Santa Claus' },
  { name: 'customerEmail', label: 'Email', type: 'email', autoComplete: 'email', placeholder: 'santa@northpole.com' },
] as const;

export function CheckoutForm({ totalCents, submitting, disabled, serverErrors, onSubmit }: CheckoutFormProps) {
  const [values, setValues] = useState<Customer>({ customerName: '', customerEmail: '' });
  const [errors, setErrors] = useState<CustomerErrors>({});
  const [submitted, setSubmitted] = useState(false);
  const inputs = useRef<Partial<Record<keyof Customer, HTMLInputElement | null>>>({});

  const shownErrors: CustomerErrors = { ...serverErrors, ...errors };

  const handleChange = (field: keyof Customer, value: string) => {
    const next = { ...values, [field]: value };
    setValues(next);
    if (submitted) setErrors(validateCustomer(next));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    const found = validateCustomer(values);
    setErrors(found);

    const firstInvalid = FIELDS.find((field) => found[field.name]);
    if (firstInvalid) {
      inputs.current[firstInvalid.name]?.focus();
      return;
    }
    onSubmit({ customerName: values.customerName.trim(), customerEmail: values.customerEmail.trim() });
  };

  return (
    <form className="checkout-form" noValidate onSubmit={handleSubmit}>
      <h2 className="checkout-heading">Contact details</h2>

      {FIELDS.map((field) => {
        const error = shownErrors[field.name];
        const errorId = `${field.name}-error`;
        return (
          <div key={field.name} className={`field ${error ? 'has-error' : ''}`}>
            <label htmlFor={field.name}>{field.label}</label>
            <input
              ref={(element) => {
                inputs.current[field.name] = element;
              }}
              id={field.name}
              name={field.name}
              type={field.type}
              autoComplete={field.autoComplete}
              placeholder={field.placeholder}
              value={values[field.name]}
              disabled={submitting}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? errorId : undefined}
              onChange={(event) => handleChange(field.name, event.target.value)}
            />
            {error && (
              <p id={errorId} className="inline-error">
                {error}
              </p>
            )}
          </div>
        );
      })}

      <button
        type="submit"
        className="button button-large"
        disabled={disabled || submitting}
        aria-busy={submitting}
      >
        {submitting ? (
          <span className="button-loading">
            <Spinner />
            Placing order…
          </span>
        ) : (
          `Place order · ${formatMoney(totalCents)}`
        )}
      </button>
      <p className="checkout-note">No payment needed — this is a demo shop.</p>
    </form>
  );
}
