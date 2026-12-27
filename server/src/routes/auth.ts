import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { db, nowIso } from '../db';
import { config } from '../config';
import {
  SESSION_COOKIE,
  clearSessionCookie,
  getUserById,
  hashPassword,
  requireAuth,
  sha256,
  startSession,
  toPublicUser,
  verifyPassword,
} from '../auth';
import { ApiError, parseBody } from '../lib/http';
import { checkPasswordPolicy } from '../lib/password';
import { clearLoginFailures, loginLockRemaining, recordLoginFailure } from '../lib/rateLimit';
import { clientOrigin } from '../lib/stripe';

const router = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const emailSchema = z
  .string()
  .trim()
  .max(254, 'Email is too long')
  .regex(EMAIL_RE, 'Enter a valid email address')
  .transform((v) => v.toLowerCase());

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60, 'Name is too long'),
  email: emailSchema,
  password: z.string().min(1, 'Password is required').max(128, 'Password must be 128 characters or fewer'),
  remember: z.boolean().optional(),
});

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required').max(128),
  remember: z.boolean().optional(),
});

interface UserRow {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  password_hash: string;
  role: 'customer' | 'admin';
  created_at: string;
}

function policyError(password: string): ApiError {
  const policy = checkPasswordPolicy(password);
  if (policy.valid) return new ApiError(400, 'Password does not meet the security requirements.');
  const first = policy.failed[0];
  return new ApiError(400, `Password is too weak: ${first ? first.label.toLowerCase() : 'requirements not met'}.`, {
    policy,
  });
}

// POST /api/auth/register
router.post('/register', (req, res) => {
  const { name, email, password, remember } = parseBody(registerSchema, req.body);

  const policy = checkPasswordPolicy(password);
  if (!policy.valid) throw policyError(password);

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) throw new ApiError(409, 'An account with this email already exists. Try logging in instead.');

  const info = db
    .prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)')
    .run(name, email, hashPassword(password), 'customer');
  const userId = Number(info.lastInsertRowid);
  const days = remember === false ? config.defaultSessionDays : config.rememberSessionDays;
  startSession(res, userId, days);
  res.status(201).json({ user: getUserById(userId) });
});

// POST /api/auth/login
router.post('/login', (req, res) => {
  const { email, password, remember } = parseBody(loginSchema, req.body);
  const key = `${req.ip ?? 'unknown'}|${email}`;

  const wait = loginLockRemaining(key);
  if (wait > 0) {
    throw new ApiError(429, `Too many failed attempts. Please try again in ${Math.ceil(wait / 60)} minute(s).`, {
      retryAfter: wait,
    });
  }

  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as unknown as UserRow | undefined;
  if (!row || !verifyPassword(password, row.password_hash)) {
    recordLoginFailure(key);
    throw new ApiError(401, 'Incorrect email or password.');
  }

  clearLoginFailures(key);
  const days = remember ? config.rememberSessionDays : config.defaultSessionDays;
  startSession(res, row.id, days);
  res.json({ user: toPublicUser(row) });
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  const token = req.cookies?.[SESSION_COOKIE] as string | undefined;
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
  clearSessionCookie(res);
  res.json({ ok: true });
});

// GET /api/auth/me
router.get('/me', (req, res) => {
  res.json({ user: req.user ?? null });
});

// POST /api/auth/forgot-password — generates a reset link; dev returns it directly since email is stubbed.
router.post('/forgot-password', (req, res) => {
  const { email } = parseBody(z.object({ email: emailSchema }), req.body);
  const row = db.prepare('SELECT id, name FROM users WHERE email = ?').get(email) as unknown as
    | { id: number; name: string }
    | undefined;

  let devResetUrl: string | undefined;
  if (row) {
    const token = crypto.randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    db.prepare('DELETE FROM password_resets WHERE user_id = ? AND used_at IS NULL').run(row.id);
    db.prepare('INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, ?)').run(
      row.id,
      sha256(token),
      expiresAt,
    );
    const url = `${clientOrigin(req)}/reset-password?token=${token}`;
    console.log(`[password reset] Link for ${email} (valid 30 min): ${url}`);
    if (config.nodeEnv !== 'production') devResetUrl = url;
  }

  res.json({
    ok: true,
    message: 'If an account exists for that email, a password reset link has been sent.',
    ...(devResetUrl
      ? { devResetUrl, devNote: 'Use the secure link below to choose a new password. It expires in 30 minutes.' }
      : {}),
  });
});

// POST /api/auth/reset-password
router.post('/reset-password', (req, res) => {
  const { token, password } = parseBody(
    z.object({ token: z.string().min(10, 'Reset token is missing'), password: z.string().min(1, 'Password is required').max(128) }),
    req.body,
  );

  const policy = checkPasswordPolicy(password);
  if (!policy.valid) throw policyError(password);

  const reset = db.prepare('SELECT * FROM password_resets WHERE token_hash = ?').get(sha256(token)) as unknown as
    | { id: number; user_id: number; expires_at: string; used_at: string | null }
    | undefined;

  if (!reset || reset.used_at || reset.expires_at <= nowIso()) {
    throw new ApiError(400, 'This reset link is invalid or has expired. Please request a new one.');
  }

  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(password), reset.user_id);
  db.prepare('UPDATE password_resets SET used_at = ? WHERE id = ?').run(nowIso(), reset.id);
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(reset.user_id);
  res.json({ ok: true, message: 'Your password has been updated. You can now log in.' });
});

// PATCH /api/auth/account — update profile
router.patch('/account', requireAuth, (req, res) => {
  const { name, phone } = parseBody(
    z.object({
      name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60, 'Name is too long'),
      phone: z
        .string()
        .trim()
        .max(30, 'Phone number is too long')
        .regex(/^[0-9+().\-\s]*$/, 'Enter a valid phone number')
        .optional(),
    }),
    req.body,
  );
  const cleanPhone = phone ? phone : null;
  db.prepare('UPDATE users SET name = ?, phone = ? WHERE id = ?').run(name, cleanPhone, req.user!.id);
  res.json({ user: getUserById(req.user!.id) });
});

// POST /api/auth/account/password — change password
router.post('/account/password', requireAuth, (req, res) => {
  const { currentPassword, newPassword } = parseBody(
    z.object({
      currentPassword: z.string().min(1, 'Current password is required').max(128),
      newPassword: z.string().min(1, 'New password is required').max(128),
    }),
    req.body,
  );

  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.id) as unknown as UserRow;
  if (!verifyPassword(currentPassword, row.password_hash)) {
    throw new ApiError(400, 'Your current password is incorrect.');
  }
  if (currentPassword === newPassword) {
    throw new ApiError(400, 'Choose a new password that is different from your current one.');
  }
  const policy = checkPasswordPolicy(newPassword);
  if (!policy.valid) throw policyError(newPassword);

  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(newPassword), row.id);
  // Sign out every other session, keep the current one.
  db.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?').run(row.id, req.sessionTokenHash ?? '');
  res.json({ ok: true, message: 'Password updated. Other devices have been signed out.' });
});

export default router;
