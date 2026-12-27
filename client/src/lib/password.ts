import { ZxcvbnFactory } from '@zxcvbn-ts/core';
import * as zxcvbnCommon from '@zxcvbn-ts/language-common';

const zxcvbn = new ZxcvbnFactory({
  graphs: zxcvbnCommon.adjacencyGraphs,
  dictionary: { ...zxcvbnCommon.dictionary },
});

export interface PasswordRuleState {
  id: string;
  label: string;
  met: boolean;
}

export interface PasswordEvaluation {
  rules: PasswordRuleState[];
  score: number; // 0–4 zxcvbn score
  /** 0–100 strength for the meter (based on the zxcvbn score) */
  percent: number;
  label: string;
  color: string;
  barColor: string;
  valid: boolean;
}

// Keep in sync with server/src/lib/password.ts
const RULES: { id: string; label: string; test: (p: string) => boolean }[] = [
  { id: 'length', label: 'At least 12 characters', test: (p) => p.length >= 12 && p.length <= 128 },
  { id: 'lower', label: 'One lowercase letter (a–z)', test: (p) => /[a-z]/.test(p) },
  { id: 'upper', label: 'One uppercase letter (A–Z)', test: (p) => /[A-Z]/.test(p) },
  { id: 'number', label: 'One number (0–9)', test: (p) => /\d/.test(p) },
  { id: 'symbol', label: 'One symbol (!@#$%…)', test: (p) => /[^A-Za-z0-9\s]/.test(p) },
  { id: 'strength', label: 'Not easy to guess (no common words or patterns)', test: (p) => scorePassword(p) >= 3 },
];

export function scorePassword(password: string): number {
  if (!password) return 0;
  return zxcvbn.check(password.slice(0, 128)).score;
}

const LABELS = ['Too weak', 'Weak', 'Fair', 'Strong', 'Very strong'];
const TEXT_COLORS = ['text-rose-600', 'text-rose-600', 'text-amber-600', 'text-emerald-600', 'text-emerald-600'];
const BAR_COLORS = ['bg-rose-500', 'bg-rose-500', 'bg-amber-500', 'bg-emerald-500', 'bg-emerald-500'];

export function evaluatePassword(password: string): PasswordEvaluation {
  const score = scorePassword(password);
  const rules = RULES.map((rule) => ({ id: rule.id, label: rule.label, met: rule.test(password) }));
  const valid = rules.every((r) => r.met);
  return {
    rules,
    score,
    percent: password ? Math.max(8, (score / 4) * 100) : 0,
    label: LABELS[score] ?? 'Too weak',
    color: TEXT_COLORS[score] ?? 'text-rose-600',
    barColor: BAR_COLORS[score] ?? 'bg-rose-500',
    valid,
  };
}

export const STRONG_PASSWORD_HINT =
  'Use 12+ characters with upper and lowercase letters, a number and a symbol. A passphrase of random words plus a number and symbol works great.';
