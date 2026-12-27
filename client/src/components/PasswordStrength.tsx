import { useMemo } from 'react';
import { CheckCircle2, Circle } from 'lucide-react';
import { evaluatePassword } from '../lib/password';

interface PasswordStrengthProps {
  password: string;
  /** Hide the requirement checklist when only the meter is wanted. */
  showRules?: boolean;
  className?: string;
}

export function PasswordStrength({ password, showRules = true, className = '' }: PasswordStrengthProps) {
  const evaluation = useMemo(() => evaluatePassword(password), [password]);

  return (
    <div className={`space-y-3 ${className}`} aria-live="polite">
      <div>
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-slate-500">Password strength</span>
          <span className={`font-semibold ${password ? evaluation.color : 'text-slate-400'}`}>
            {password ? evaluation.label : 'Enter a password'}
          </span>
        </div>
        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(evaluation.percent)} aria-label="Password strength">
          <div
            className={`h-full rounded-full transition-all duration-300 ${evaluation.barColor}`}
            style={{ width: `${evaluation.percent}%` }}
          />
        </div>
      </div>

      {showRules && (
        <ul className="grid gap-x-4 gap-y-1.5 sm:grid-cols-2">
          {evaluation.rules.map((rule) => (
            <li
              key={rule.id}
              className={`flex items-start gap-1.5 text-xs leading-snug ${rule.met ? 'text-emerald-700' : 'text-slate-500'}`}
            >
              {rule.met ? (
                <CheckCircle2 className="mt-px h-3.5 w-3.5 shrink-0 text-emerald-500" aria-hidden="true" />
              ) : (
                <Circle className="mt-px h-3.5 w-3.5 shrink-0 text-slate-300" aria-hidden="true" />
              )}
              <span>
                {rule.label}
                <span className="sr-only">: {rule.met ? 'met' : 'not met'}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
