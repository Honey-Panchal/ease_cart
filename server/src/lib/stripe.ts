import Stripe from 'stripe';
import { config } from '../config';

export const stripe = config.stripeSecretKey ? new Stripe(config.stripeSecretKey) : null;

export type PaymentsMode = 'stripe' | 'mock' | 'none';

/** Which payment backend is active. MOCK_PAYMENT=true forces mock mode even if a key is present. */
export function paymentsMode(): PaymentsMode {
  if (config.mockPayment) return 'mock';
  if (stripe) return 'stripe';
  return 'none';
}

/** Public origin of the storefront for redirect URLs. */
export function clientOrigin(req: { get(name: string): string | undefined; protocol: string }): string {
  if (config.clientOrigin) return config.clientOrigin;
  const origin = req.get('origin');
  if (origin) return origin.replace(/\/$/, '');
  return `${req.protocol}://${req.get('host')}`;
}
