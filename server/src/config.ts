import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const SERVER_ROOT = path.resolve(__dirname, '..');
export const REPO_ROOT = path.resolve(SERVER_ROOT, '..');
export const CLIENT_DIST = path.join(REPO_ROOT, 'client', 'dist');
export const DATA_DIR = path.join(SERVER_ROOT, 'data');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
export const PRODUCT_UPLOADS_DIR = path.join(UPLOADS_DIR, 'products');

// Load server/.env if present (Node's built-in loader, no dotenv noise).
const envPath = path.join(SERVER_ROOT, '.env');
if (fs.existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

const num = (value: string | undefined, fallback: number) => {
  if (value === undefined || value.trim() === '') return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

const bool = (value: string | undefined, fallback = false) => {
  if (value === undefined) return fallback;
  return ['1', 'true', 'yes', 'on'].includes(value.trim().toLowerCase());
};

const stripeSecretKey = (process.env.STRIPE_SECRET_KEY ?? '').trim();
const mockPaymentEnv = (process.env.MOCK_PAYMENT ?? '').trim();

export const config = {
  port: num(process.env.PORT, 4000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  clientOrigin: (process.env.CLIENT_ORIGIN ?? '').trim().replace(/\/$/, ''),
  dbPath: process.env.DB_PATH
    ? path.resolve(SERVER_ROOT, process.env.DB_PATH)
    : path.join(DATA_DIR, 'easecart.db'),

  stripeSecretKey,
  stripeWebhookSecret: (process.env.STRIPE_WEBHOOK_SECRET ?? '').trim(),
  // With no Stripe key the storefront falls back to simulated (mock) payments automatically,
  // so checkout works without any env file. Set MOCK_PAYMENT=false explicitly to
  // simulate "payments not configured" (503), or MOCK_PAYMENT=true to force mock mode.
  mockPayment: mockPaymentEnv === '' ? stripeSecretKey === '' : bool(mockPaymentEnv, false),
  cookieSecure: bool(process.env.COOKIE_SECURE, false),

  adminEmail: (process.env.ADMIN_EMAIL ?? 'admin@easecart.in').trim().toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD ?? 'Admin#EaseCart2026!',

  // Store rules (INR defaults)
  currency: 'inr',
  shippingFlatCents: 9900,
  freeShippingThresholdCents: 1000000,
  taxRate: 0.08,

  // Sessions
  defaultSessionDays: 1,
  rememberSessionDays: 30,

  // Seeded customer accounts (credentials documented in the README)
  customerEmail: 'aarav.mehta@easecart.in',
  customerPassword: 'Aarav#Shopper2026!',
  mayaEmail: 'maya.iyer@easecart.in',
  mayaPassword: 'Maya#Shopping2026!',
} as const;
