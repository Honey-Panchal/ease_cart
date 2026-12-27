import { ZxcvbnFactory } from '@zxcvbn-ts/core';
import * as zxcvbnCommon from '@zxcvbn-ts/language-common';

const zxcvbn = new ZxcvbnFactory({
  graphs: zxcvbnCommon.adjacencyGraphs,
  dictionary: { ...zxcvbnCommon.dictionary },
});

export interface PasswordRule {
  id: string;
  label: string;
  test: (password: string) => boolean;
}

/** Keep in sync with client/src/lib/password.ts */
export const PASSWORD_RULES: PasswordRule[] = [
  { id: 'length', label: 'At least 12 characters', test: (p) => p.length >= 12 && p.length <= 128 },
  { id: 'lower', label: 'One lowercase letter (a–z)', test: (p) => /[a-z]/.test(p) },
  { id: 'upper', label: 'One uppercase letter (A–Z)', test: (p) => /[A-Z]/.test(p) },
  { id: 'number', label: 'One number (0–9)', test: (p) => /\d/.test(p) },
  { id: 'symbol', label: 'One symbol (!@#$%…)', test: (p) => /[^A-Za-z0-9\s]/.test(p) },
  { id: 'strength', label: 'Not easy to guess (no common words or patterns)', test: (p) => scorePassword(p) >= 3 },
];

export function scorePassword(password: string): number {
  if (!password) return 0;
  // zxcvbn-ts can be slow on very long inputs; cap what we score.
  return zxcvbn.check(password.slice(0, 128)).score;
}

export interface PasswordPolicyResult {
  valid: boolean;
  score: number;
  failed: { id: string; label: string }[];
}

export function checkPasswordPolicy(password: string): PasswordPolicyResult {
  const score = scorePassword(password);
  const failed = PASSWORD_RULES.filter((rule) => !rule.test(password)).map(({ id, label }) => ({ id, label }));
  return { valid: failed.length === 0, score, failed };
}
