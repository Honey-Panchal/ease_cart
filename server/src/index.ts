import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import type Stripe from 'stripe';
import { CLIENT_DIST, UPLOADS_DIR, config } from './config';
import { db } from './db';
import { attachUser } from './auth';
import { ApiError, errorHandler, originCheck } from './lib/http';
import { paymentsMode, stripe } from './lib/stripe';
import { finalizeOrder } from './lib/orders';
import { seedDatabase } from './seed-data';
import authRoutes from './routes/auth';
import productRoutes from './routes/products';
import cartRoutes from './routes/cart';
import wishlistRoutes from './routes/wishlist';
import checkoutRoutes from './routes/checkout';
import adminRoutes from './routes/admin';

// Seed an empty database automatically so a fresh start works without db:reset.
const userCount = (db.prepare('SELECT COUNT(*) AS c FROM users').get() as unknown as { c: number }).c;
if (userCount === 0) {
  const summary = seedDatabase(db);
  console.log(`[seed] Empty database seeded: ${summary.products} products, ${summary.users} users, ${summary.orders} orders.`);
}

const app = express();
app.disable('x-powered-by');

// ---------- Stripe webhook (needs the raw request body, so it is registered before express.json) ----------
app.post('/api/webhooks/stripe', express.raw({ type: 'application/json' }), (req, res) => {
  if (!stripe || !config.stripeWebhookSecret) {
    res.status(400).json({ error: 'Stripe webhooks are not configured on this server.' });
    return;
  }
  const signature = req.headers['stripe-signature'];
  if (!signature || typeof signature !== 'string') {
    res.status(400).json({ error: 'Missing Stripe signature.' });
    return;
  }
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(req.body as Buffer, signature, config.stripeWebhookSecret);
  } catch (err) {
    res.status(400).json({ error: `Webhook signature verification failed: ${(err as Error).message}` });
    return;
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session;
    const orderId = Number(session.metadata?.orderId);
    const paymentIntent =
      typeof session.payment_intent === 'string' ? session.payment_intent : (session.payment_intent?.id ?? null);
    if (session.payment_status === 'paid' && Number.isInteger(orderId) && orderId > 0) {
      finalizeOrder(orderId, paymentIntent);
      console.log(`[stripe] Webhook finalized order #${orderId}`);
    }
  }
  res.json({ received: true });
});

// ---------- API middleware ----------
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use('/api', originCheck([config.clientOrigin].filter(Boolean)), attachUser);

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, payments: paymentsMode(), time: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api', productRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api', checkoutRoutes);
app.use('/api/admin', adminRoutes);

// Uploaded product images (public). Files are written by POST /api/admin/uploads.
app.use(
  '/api/uploads',
  express.static(UPLOADS_DIR, {
    index: false,
    dotfiles: 'deny',
    fallthrough: true,
    maxAge: '7d',
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
    },
  }),
);
app.use('/api/uploads', (_req, res) => {
  res.status(404).json({ error: 'Image not found.' });
});

app.use('/api', (_req, _res, next) => next(new ApiError(404, 'API endpoint not found.')));

// ---------- Client (production build, if present) ----------
if (fs.existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST, { index: false, maxAge: '1h' }));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(CLIENT_DIST, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res
      .status(200)
      .type('text/plain')
      .send(
        'EaseCart API is running. Start the client with "npm run dev" (http://localhost:5173), or build it with "npm run build" and restart to serve the app from this port.',
      );
  });
}

app.use(errorHandler);

app.listen(config.port, () => {
  const mode = paymentsMode();
  const modeLabel =
    mode === 'stripe' ? 'Stripe test mode (STRIPE_SECRET_KEY detected)' : mode === 'mock' ? 'Mock payments (MOCK_PAYMENT=true)' : 'NOT CONFIGURED — set STRIPE_SECRET_KEY or MOCK_PAYMENT=true';
  console.log(`\nEaseCart API  → http://localhost:${config.port}`);
  console.log(`Payments      → ${modeLabel}`);
  console.log(`Storefront    → ${fs.existsSync(CLIENT_DIST) ? `http://localhost:${config.port}` : 'http://localhost:5173 (Vite dev server)'}`);
  console.log(`Customer login → ${config.customerEmail} / ${config.customerPassword}`);
  console.log(`Admin login   → ${config.adminEmail} / ${config.adminPassword}\n`);
});
