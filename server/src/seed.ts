// Wipes the SQLite database file and reseeds the sample catalog.
// Usage: npm run db:reset   (from repo root or server/)
import fs from 'node:fs';
import { UPLOADS_DIR, config } from './config';

for (const suffix of ['', '-wal', '-shm']) {
  const file = config.dbPath + suffix;
  if (fs.existsSync(file)) fs.rmSync(file);
}
// Product images are uploaded by the admin; a reset returns the store to a clean, image-free seed.
fs.rmSync(UPLOADS_DIR, { recursive: true, force: true });

const { seedDatabase } = await import('./seed-data');
const { db } = await import('./db');

const summary = seedDatabase(db);
console.log(`[seed] Database reset at ${config.dbPath}`);
console.log(
  `[seed] ${summary.categories} categories · ${summary.products} products · ${summary.users} users · ${summary.reviews} reviews · ${summary.orders} orders · ${summary.coupons} coupons`,
);
console.log(`[seed] Admin login:    ${config.adminEmail} / ${config.adminPassword}`);
console.log(`[seed] Customer login: ${config.customerEmail} / ${config.customerPassword}`);
db.close();
